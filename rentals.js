// routes/rentals.js
const router = require('express').Router();
const { v4: uuid } = require('uuid');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../db/database');
const { authRequired, ownerOrAdmin } = require('../middleware/auth');

// ── GET /api/rentals ──────────────────────────────────────────────────────────
// Query: type, status, city
router.get('/', (req, res) => {
  const db = getDb();
  const { type, status, city } = req.query;

  let query  = 'SELECT rt.*, u.name AS owner_name, u.phone AS owner_phone FROM rental_trucks rt JOIN users u ON rt.owner_id = u.id WHERE 1=1';
  const args = [];

  if (type)   { query += ' AND rt.type = ?';         args.push(type); }
  if (status) { query += ' AND rt.status = ?';       args.push(status); }
  if (city)   { query += ' AND rt.home_city LIKE ?'; args.push(`%${city}%`); }

  query += ' ORDER BY rt.created_at DESC';

  const rows = db.prepare(query).all(...args);
  return res.json({ count: rows.length, data: rows.map(formatRental) });
});

// ── GET /api/rentals/:id ──────────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const db  = getDb();
  const row = db.prepare(`
    SELECT rt.*, u.name AS owner_name, u.phone AS owner_phone
    FROM rental_trucks rt JOIN users u ON rt.owner_id = u.id
    WHERE rt.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Rental truck not found.' });
  return res.json(formatRental(row));
});

// ── POST /api/rentals ─────────────────────────────────────────────────────────
// Owner lists a truck for rent
router.post('/', authRequired, ownerOrAdmin, [
  body('name').notEmpty().withMessage('Truck name required'),
  body('registration').notEmpty().withMessage('Registration required'),
  body('type').isIn(['Heavy','Medium','Light','Container','Reefer']),
  body('capacity_ton').isFloat({ gt: 0 }),
  body('length_ft').notEmpty(),
  body('daily_rate').isFloat({ gt: 0 }),
  body('home_city').notEmpty(),
  body('routes').notEmpty(),
  body('features').isArray({ min: 1 }).withMessage('At least one feature required'),
  body('year').isInt({ min: 2000, max: 2026 }),
  body('payout_bank').notEmpty().withMessage('Payout bank details required'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { name, registration, type, capacity_ton, length_ft, axle_config,
          engine_cc, horsepower, year, daily_rate, home_city, routes,
          features, notes, image_url, payout_bank } = req.body;

  const existing = db.prepare('SELECT id FROM rental_trucks WHERE registration = ?').get(registration);
  if (existing) return res.status(409).json({ error: 'A truck with this registration already exists.' });

  const id = uuid();
  db.prepare(`
    INSERT INTO rental_trucks
      (id, owner_id, name, registration, type, capacity_ton, length_ft, axle_config,
       engine_cc, horsepower, year, daily_rate, home_city, routes, features, notes, image_url, payout_bank)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, req.user.id, name, registration, type, capacity_ton, length_ft || '', axle_config || '',
    engine_cc || '', horsepower || '', year, daily_rate, home_city, routes,
    JSON.stringify(features), notes || null, image_url || null, JSON.stringify(payout_bank)
  );

  return res.status(201).json({ message: 'Truck listed successfully. Payouts are now active.', id });
});

// ── PATCH /api/rentals/:id/status ────────────────────────────────────────────
router.patch('/:id/status', authRequired, (req, res) => {
  const db  = getDb();
  const row = db.prepare('SELECT * FROM rental_trucks WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Rental truck not found.' });

  if (row.owner_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only update your own trucks.' });
  }

  const { status } = req.body;
  if (!['available','inactive'].includes(status)) {
    return res.status(400).json({ error: 'Status must be available or inactive.' });
  }

  db.prepare('UPDATE rental_trucks SET status = ? WHERE id = ?').run(status, req.params.id);
  return res.json({ message: 'Status updated.' });
});

// ── POST /api/rentals/:id/book ────────────────────────────────────────────────
router.post('/:id/book', authRequired, [
  body('start_date').isISO8601(),
  body('end_date').isISO8601(),
  body('payment_method').isIn(['card','upi','netbanking']),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db    = getDb();
  const truck = db.prepare('SELECT * FROM rental_trucks WHERE id = ?').get(req.params.id);
  if (!truck) return res.status(404).json({ error: 'Rental truck not found.' });
  if (truck.status !== 'available') return res.status(400).json({ error: 'Truck is not available.' });
  if (truck.owner_id === req.user.id) return res.status(400).json({ error: 'You cannot rent your own truck.' });

  const { start_date, end_date, payment_method } = req.body;
  const start = new Date(start_date);
  const end   = new Date(end_date);
  const days  = Math.ceil((end - start) / (1000 * 60 * 60 * 24));

  if (days < 1) return res.status(400).json({ error: 'End date must be after start date.' });

  const platform_fee   = parseFloat((truck.daily_rate * days * 0.05).toFixed(2));
  const total_amount   = parseFloat((truck.daily_rate * days + platform_fee).toFixed(2));
  const bookingId      = uuid();
  const paymentId      = uuid();

  const doBooking = db.transaction(() => {
    db.prepare(`
      INSERT INTO rental_bookings
        (id, rental_truck_id, renter_id, start_date, end_date, days, daily_rate, platform_fee, total_amount, payment_method, payment_status, booking_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', 'confirmed')
    `).run(bookingId, truck.id, req.user.id, start_date, end_date, days, truck.daily_rate, platform_fee, total_amount, payment_method);

    db.prepare("UPDATE rental_trucks SET status = 'rented' WHERE id = ?").run(truck.id);

    db.prepare(`
      INSERT INTO payments (id, user_id, booking_type, booking_id, amount, method, status, transaction_ref)
      VALUES (?, ?, 'rental', ?, ?, ?, 'paid', ?)
    `).run(paymentId, req.user.id, bookingId, total_amount, payment_method, `TXN-${Date.now()}`);
  });

  doBooking();

  return res.status(201).json({
    message: 'Rental booked successfully!',
    booking_id: bookingId,
    truck: truck.name,
    registration: truck.registration,
    start_date, end_date, days,
    daily_rate: truck.daily_rate,
    platform_fee,
    total_amount,
  });
});

// ── GET /api/rentals/my/listings ──────────────────────────────────────────────
router.get('/my/listings', authRequired, (req, res) => {
  const db   = getDb();
  const rows = db.prepare(`
    SELECT rt.*,
      (SELECT COUNT(*) FROM rental_bookings rb WHERE rb.rental_truck_id = rt.id) AS total_bookings,
      (SELECT COALESCE(SUM(rb.total_amount * 0.95), 0) FROM rental_bookings rb WHERE rb.rental_truck_id = rt.id AND rb.payment_status = 'paid') AS total_earned
    FROM rental_trucks rt
    WHERE rt.owner_id = ?
    ORDER BY rt.created_at DESC
  `).all(req.user.id);
  return res.json({ count: rows.length, data: rows.map(formatRental) });
});

// ── Helper ────────────────────────────────────────────────────────────────────
function formatRental(r) {
  return {
    ...r,
    features: tryParse(r.features, []),
    payout_bank: tryParse(r.payout_bank, null),
  };
}
function tryParse(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

module.exports = router;
