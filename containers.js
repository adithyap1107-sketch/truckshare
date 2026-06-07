// routes/containers.js
const router = require('express').Router();
const { v4: uuid } = require('uuid');
const { body, param, validationResult } = require('express-validator');
const { getDb } = require('../db/database');
const { authRequired, adminOnly } = require('../middleware/auth');

// ── GET /api/containers ───────────────────────────────────────────────────────
// Query params: status, from_city, to_city, type
router.get('/', (req, res) => {
  const db = getDb();
  const { status, from_city, to_city, type } = req.query;

  let query  = 'SELECT * FROM containers WHERE 1=1';
  const args = [];

  if (status)    { query += ' AND status = ?';      args.push(status); }
  if (from_city) { query += ' AND from_city LIKE ?'; args.push(`%${from_city}%`); }
  if (to_city)   { query += ' AND to_city LIKE ?';   args.push(`%${to_city}%`); }
  if (type)      { query += ' AND container_type = ?'; args.push(type); }

  query += ' ORDER BY departure_date ASC';

  const rows = db.prepare(query).all(...args);
  return res.json({ count: rows.length, data: rows });
});

// ── GET /api/containers/:id ───────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM containers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Container not found.' });
  return res.json(row);
});

// ── POST /api/containers ──────────────────────────────────────────────────────
// Admin only – add a new container listing
router.post('/', authRequired, adminOnly, [
  body('container_no').notEmpty(),
  body('vessel_name').notEmpty(),
  body('vessel_imo').notEmpty(),
  body('from_city').notEmpty(),
  body('from_port').notEmpty(),
  body('from_maps_url').isURL(),
  body('to_city').notEmpty(),
  body('to_port').notEmpty(),
  body('to_maps_url').isURL(),
  body('route').notEmpty(),
  body('container_type').notEmpty(),
  body('total_cbm').isFloat({ gt: 0 }),
  body('available_cbm').isFloat({ gt: 0 }),
  body('price_per_cbm').isFloat({ gt: 0 }),
  body('departure_date').isISO8601(),
  body('eta').isISO8601(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const id = uuid();
  const c  = { id, ...req.body, status: req.body.status || 'available' };

  db.prepare(`
    INSERT INTO containers
      (id, container_no, vessel_name, vessel_imo, vessel_grt, vessel_speed, vessel_flag,
       from_city, from_port, from_maps_url, to_city, to_port, to_maps_url,
       route, container_type, total_cbm, available_cbm, price_per_cbm,
       departure_date, eta, status, image_url)
    VALUES
      (@id, @container_no, @vessel_name, @vessel_imo, @vessel_grt, @vessel_speed, @vessel_flag,
       @from_city, @from_port, @from_maps_url, @to_city, @to_port, @to_maps_url,
       @route, @container_type, @total_cbm, @available_cbm, @price_per_cbm,
       @departure_date, @eta, @status, @image_url)
  `).run(c);

  return res.status(201).json({ message: 'Container added.', id });
});

// ── PATCH /api/containers/:id ─────────────────────────────────────────────────
router.patch('/:id', authRequired, adminOnly, (req, res) => {
  const db  = getDb();
  const row = db.prepare('SELECT id FROM containers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Container not found.' });

  const allowed = ['status','available_cbm','price_per_cbm','departure_date','eta','image_url'];
  const updates = Object.entries(req.body)
    .filter(([k]) => allowed.includes(k))
    .map(([k, v]) => ({ col: k, val: v }));

  if (!updates.length) return res.status(400).json({ error: 'No valid fields to update.' });

  const set = updates.map(u => `${u.col} = ?`).join(', ');
  db.prepare(`UPDATE containers SET ${set} WHERE id = ?`)
    .run(...updates.map(u => u.val), req.params.id);

  return res.json({ message: 'Container updated.' });
});

// ── DELETE /api/containers/:id ────────────────────────────────────────────────
router.delete('/:id', authRequired, adminOnly, (req, res) => {
  const db = getDb();
  const info = db.prepare('DELETE FROM containers WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Container not found.' });
  return res.json({ message: 'Container deleted.' });
});

// ── POST /api/containers/:id/book ─────────────────────────────────────────────
router.post('/:id/book', authRequired, [
  body('cbm_booked').isFloat({ gt: 0 }).withMessage('CBM must be a positive number'),
  body('payment_method').isIn(['card','upi','netbanking']),
  body('cargo_desc').optional().isString(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db        = getDb();
  const container = db.prepare('SELECT * FROM containers WHERE id = ?').get(req.params.id);
  if (!container) return res.status(404).json({ error: 'Container not found.' });

  const { cbm_booked, payment_method, cargo_desc } = req.body;

  if (cbm_booked > container.available_cbm) {
    return res.status(400).json({ error: `Only ${container.available_cbm} CBM available.` });
  }

  const amount_paid  = parseFloat((cbm_booked * container.price_per_cbm).toFixed(2));
  const bookingId    = uuid();
  const paymentId    = uuid();
  const newAvailCBM  = parseFloat((container.available_cbm - cbm_booked).toFixed(2));
  const newStatus    = newAvailCBM <= 0 ? 'full' : newAvailCBM < container.total_cbm * 0.3 ? 'filling' : container.status;

  const doBooking = db.transaction(() => {
    db.prepare(`
      INSERT INTO container_bookings
        (id, container_id, user_id, cbm_booked, cargo_desc, amount_paid, payment_method, payment_status, booking_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'paid', 'confirmed')
    `).run(bookingId, container.id, req.user.id, cbm_booked, cargo_desc || null, amount_paid, payment_method);

    db.prepare('UPDATE containers SET available_cbm = ?, status = ? WHERE id = ?')
      .run(newAvailCBM, newStatus, container.id);

    db.prepare(`
      INSERT INTO payments (id, user_id, booking_type, booking_id, amount, method, status, transaction_ref)
      VALUES (?, ?, 'container', ?, ?, ?, 'paid', ?)
    `).run(paymentId, req.user.id, bookingId, amount_paid, payment_method, `TXN-${Date.now()}`);
  });

  doBooking();

  return res.status(201).json({
    message: 'Booking confirmed!',
    booking_id: bookingId,
    amount_paid,
    container_no: container.container_no,
    route: `${container.from_city} → ${container.to_city}`,
    departure: container.departure_date,
    eta: container.eta,
  });
});

// ── GET /api/containers/:id/bookings ─────────────────────────────────────────
router.get('/:id/bookings', authRequired, adminOnly, (req, res) => {
  const db   = getDb();
  const rows = db.prepare(`
    SELECT cb.*, u.name AS user_name, u.email AS user_email
    FROM container_bookings cb
    JOIN users u ON cb.user_id = u.id
    WHERE cb.container_id = ?
    ORDER BY cb.booked_at DESC
  `).all(req.params.id);
  return res.json({ count: rows.length, data: rows });
});

module.exports = router;
