// server.js  –  LogisticsShare API
require('dotenv').config();

const express     = require('express');
const cors        = require('cors');
const helmet      = require('helmet');
const morgan      = require('morgan');
const rateLimit   = require('express-rate-limit');

const containersRouter = require('./routes/containers');
const trucksRouter     = require('./routes/trucks');
const rentalsRouter    = require('./routes/rentals');
const paymentsRouter   = require('./routes/payments');
const authRouter       = require('./routes/auth');
const usersRouter      = require('./routes/users');
const enquiriesRouter  = require('./routes/enquiries');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// ── Init DB (creates tables on first run) ─────────────────────────────────────
require('./db/database').getDb();

const app  = express();
const PORT = process.env.PORT || 5000;

// ─────────────────────────────────────────────────────────────────────────────
// GLOBAL MIDDLEWARE
// ─────────────────────────────────────────────────────────────────────────────

// Security headers
app.use(helmet());

// CORS – allow the frontend origins defined in .env
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin(origin, cb) {
    // Allow requests with no origin (e.g. curl, Postman, same-origin SSR)
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    return cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,  // 15 min
  max:      parseInt(process.env.RATE_LIMIT_MAX)        || 100,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { error: 'Too many requests. Please try again after 15 minutes.' },
});
app.use('/api/', limiter);

// Stricter limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts. Please wait 15 minutes.' },
});
app.use('/api/auth/', authLimiter);

// ─────────────────────────────────────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    service:  'LogisticsShare API',
    version:  '1.0.0',
    status:   'running',
    time:     new Date().toISOString(),
    support: {
      email: process.env.SUPPORT_EMAIL || 'support@logisticsshare.in',
      phone: process.env.SUPPORT_PHONE || '+91 800 123 4567',
    },
  });
});

app.get('/api/health', (req, res) => {
  const db = require('./db/database').getDb();
  let dbStatus = 'ok';
  try {
    db.prepare('SELECT 1').get();
  } catch {
    dbStatus = 'error';
  }
  res.json({
    api:      'ok',
    database: dbStatus,
    uptime:   `${Math.floor(process.uptime())}s`,
    env:      process.env.NODE_ENV || 'development',
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────────────────────────────────────────
app.use('/api/auth',       authRouter);
app.use('/api/users',      usersRouter);
app.use('/api/containers', containersRouter);
app.use('/api/trucks',     trucksRouter);
app.use('/api/rentals',    rentalsRouter);
app.use('/api/payments',   paymentsRouter);
app.use('/api/enquiries',  enquiriesRouter);

// ─────────────────────────────────────────────────────────────────────────────
// ERROR HANDLING
// ─────────────────────────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─────────────────────────────────────────────────────────────────────────────
// START
// ─────────────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚢  LogisticsShare API`);
  console.log(`    ► http://localhost:${PORT}`);
  console.log(`    ► ENV: ${process.env.NODE_ENV || 'development'}`);
  console.log(`    ► DB:  ${process.env.DB_PATH   || './db/logisticsshare.db'}\n`);
});

module.exports = app;
