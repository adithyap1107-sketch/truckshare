// routes/users.js
const router = require('express').Router();
const { getDb } = require('../db/database');
const { authRequired, adminOnly } = require('../middleware/auth');

// ── GET /api/users  (admin) ───────────────────────────────────────────────────
router.get('/', authRequired, adminOnly, (req, res) => {
  const db   = getDb();
  const { role } = req.query;

  let query  = 'SELECT id, name, email, phone, role, created_at FROM users WHERE 1=1';
  const args = [];
  if (role) { query += ' AND role = ?'; args.push(role); }
  query += ' ORDER BY created_at DESC';

  const rows = db.prepare(query).all(...args);
  return res.json({ count: rows.length, data: rows });
});

// ── GET /api/users/:id  (admin) ───────────────────────────────────────────────
router.get('/:id', authRequired, adminOnly, (req, res) => {
  const db  = getDb();
  const row = db.prepare(
    'SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?'
  ).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'User not found.' });

  // Fetch all their bookings summary
  const containerCount = db.prepare('SELECT COUNT(*) AS c FROM container_bookings WHERE user_id = ?').get(req.params.id).c;
  const truckCount     = db.prepare('SELECT COUNT(*) AS c FROM truck_bookings WHERE user_id = ?').get(req.params.id).c;
  const rentalCount    = db.prepare('SELECT COUNT(*) AS c FROM rental_bookings WHERE renter_id = ?').get(req.params.id).c;
  const totalSpent     = db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM payments WHERE user_id = ? AND status='paid'").get(req.params.id).t;

  return res.json({ ...row, stats: { containerCount, truckCount, rentalCount, totalSpent } });
});

// ── PATCH /api/users/:id/role  (admin) ────────────────────────────────────────
router.patch('/:id/role', authRequired, adminOnly, (req, res) => {
  const { role } = req.body;
  if (!['customer','owner','admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role. Must be customer, owner, or admin.' });
  }

  const db   = getDb();
  const info = db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'User not found.' });
  return res.json({ message: `User role updated to ${role}.` });
});

// ── DELETE /api/users/:id  (admin) ───────────────────────────────────────────
router.delete('/:id', authRequired, adminOnly, (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }

  const db   = getDb();
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'User not found.' });
  return res.json({ message: 'User deleted.' });
});

module.exports = router;
