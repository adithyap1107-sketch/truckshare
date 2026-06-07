// routes/trucks.js
const router = require('express').Router();
const { v4: uuid } = require('uuid');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../db/database');
const { authRequired, adminOnly } = require('../middleware/auth');

// ── GET /api/trucks ───────────────────────────────────────────────────────────
// Query: type, status, city
router.get('/', (req, res) => {
  const db = getDb();
  const { type, status, city } = req.query;

  let query  = 'SELECT * FROM trucks WHERE 1=1';
  const args = [];

  if (type)   { query += ' AND type = ?';        args.push(type); }
  if (status) { query += ' AND status = ?';      args.push(status); }
  if (city)   { query += ' AND routes LIKE ?';   args.push(`%${city}%`); }

  query += ' ORDER BY rating DESC';

  const rows = db.prepare(query).all(...args);
  return res.json({ count: rows.length, data: rows.map(formatTruck) });
});

// ── GET /api/trucks/:id ───────────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const db  = getDb();
  const row = db.prepare('SELECT * FROM trucks WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Truck not found.' });
  return res.json(formatTruck(row));
});

// ── POST /api/trucks/:id/book ─────────────────────────────────────────────────
router.post('/:id/book', authRequired, [
  body('pickup_city').notEmpty().withMessage('Pickup city required'),
  body('drop_city').notEmpty().withMessage('Drop city required'),
  body('weight_kg').isFloat({ gt: 0 }).withMessage('Weight must be positive kg'),
  body('payment_method').isIn(['card','upi','netbanking']),
  body('pickup_date').optional().isISO8601(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db    = getDb();
  const truck = db.prepare('SELECT * FROM trucks WHERE id = ?').get(req.params.id);
  if (!truck) return res.status(404).json({ error: 'Truck not found.' });

  const slotsLeft = truck.available_slots - truck.booked_slots;
  if (slotsLeft <= 0 || truck.status === 'full') {
    return res.status(400).json({ error: 'This truck is fully booked.' });
  }

  const { pickup_city, drop_city, weight_kg, payment_method, pickup_date } = req.body;
  const amount_paid = parseFloat((weight_kg * truck.price_per_kg).toFixed(2));
  const bookingId   = uuid();
  const paymentId   = uuid();
  const newBooked   = truck.booked_slots + 1;
  const newStatus   = newBooked >= truck.available_slots ? 'full' : 'available';

  const doBooking = db.transaction(() => {
    db.prepare(`
      INSERT INTO truck_bookings
        (id, truck_id, user_id, pickup_city, drop_city, weight_kg, amount_paid, payment_method, payment_status, booking_status, pickup_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', 'confirmed', ?)
    `).run(bookingId, truck.id, req.user.id, pickup_city, drop_city, weight_kg, amount_paid, payment_method, pickup_date || null);

    db.prepare('UPDATE trucks SET booked_slots = ?, status = ? WHERE id = ?')
      .run(newBooked, newStatus, truck.id);

    db.prepare(`
      INSERT INTO payments (id, user_id, booking_type, booking_id, amount, method, status, transaction_ref)
      VALUES (?, ?, 'truck', ?, ?, ?, 'paid', ?)
    `).run(paymentId, req.user.id, bookingId, amount_paid, payment_method, `TXN-${Date.now()}`);
  });

  doBooking();

  return res.status(201).json({
    message: 'Truck slot booked!',
    booking_id: bookingId,
    truck_name: truck.name,
    driver: truck.driver_name,
    driver_phone: truck.driver_phone,
    route: `${pickup_city} → ${drop_city}`,
    weight_kg,
    amount_paid,
  });
});

// ── GET /api/trucks/:id/bookings (admin) ──────────────────────────────────────
router.get('/:id/bookings', authRequired, adminOnly, (req, res) => {
  const db   = getDb();
  const rows = db.prepare(`
    SELECT tb.*, u.name AS user_name, u.email AS user_email
    FROM truck_bookings tb
    JOIN users u ON tb.user_id = u.id
    WHERE tb.truck_id = ?
    ORDER BY tb.booked_at DESC
  `).all(req.params.id);
  return res.json({ count: rows.length, data: rows });
});

// ── GET /api/trucks/my/bookings ───────────────────────────────────────────────
router.get('/my/bookings', authRequired, (req, res) => {
  const db   = getDb();
  const rows = db.prepare(`
    SELECT tb.*, t.name AS truck_name, t.registration, t.driver_name, t.driver_phone
    FROM truck_bookings tb
    JOIN trucks t ON tb.truck_id = t.id
    WHERE tb.user_id = ?
    ORDER BY tb.booked_at DESC
  `).all(req.user.id);
  return res.json({ count: rows.length, data: rows });
});

// ── Helper ────────────────────────────────────────────────────────────────────
function formatTruck(t) {
  return { ...t, routes: t.routes.split(',').map(r => r.trim()) };
}

module.exports = router;
