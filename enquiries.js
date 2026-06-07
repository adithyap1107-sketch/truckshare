// routes/enquiries.js
const router = require('express').Router();
const { v4: uuid } = require('uuid');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../db/database');
const { authRequired, adminOnly } = require('../middleware/auth');

// ── POST /api/enquiries ───────────────────────────────────────────────────────
// Public – anyone can submit a support enquiry
router.post('/', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('phone').optional().isMobilePhone(),
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('message').trim().isLength({ min: 10 }).withMessage('Message must be at least 10 characters'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { name, email, phone, subject, message } = req.body;
  const id = uuid();

  db.prepare(`
    INSERT INTO enquiries (id, name, email, phone, subject, message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, name, email, phone || null, subject, message);

  return res.status(201).json({
    message: 'Your enquiry has been received. Our support team will contact you within 24 hours.',
    enquiry_id: id,
    support_email: process.env.SUPPORT_EMAIL || 'support@logisticsshare.in',
    support_phone: process.env.SUPPORT_PHONE || '+91 800 123 4567',
  });
});

// ── GET /api/enquiries  (admin) ───────────────────────────────────────────────
router.get('/', authRequired, adminOnly, (req, res) => {
  const db   = getDb();
  const { status } = req.query;

  let query  = 'SELECT * FROM enquiries WHERE 1=1';
  const args = [];
  if (status) { query += ' AND status = ?'; args.push(status); }
  query += ' ORDER BY created_at DESC';

  const rows = db.prepare(query).all(...args);
  return res.json({ count: rows.length, data: rows });
});

// ── PATCH /api/enquiries/:id/resolve  (admin) ─────────────────────────────────
router.patch('/:id/resolve', authRequired, adminOnly, (req, res) => {
  const db   = getDb();
  const info = db.prepare("UPDATE enquiries SET status = 'resolved' WHERE id = ?").run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Enquiry not found.' });
  return res.json({ message: 'Enquiry marked as resolved.' });
});

module.exports = router;
