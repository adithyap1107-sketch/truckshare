// db/database.js  –  SQLite schema setup
const Database = require('better-sqlite3');
const path     = require('path');
require('dotenv').config();

const DB_PATH = process.env.DB_PATH || './db/logisticsshare.db';

let db;

function getDb() {
  if (!db) {
    db = new Database(path.resolve(DB_PATH));
    db.pragma('journal_mode = WAL');   // Better concurrent read performance
    db.pragma('foreign_keys = ON');
    initSchema(db);
  }
  return db;
}

function initSchema(db) {
  db.exec(`
    -- ── USERS ────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      email       TEXT NOT NULL UNIQUE,
      phone       TEXT,
      password    TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'customer',  -- customer | owner | admin
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── CONTAINERS ───────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS containers (
      id              TEXT PRIMARY KEY,
      container_no    TEXT NOT NULL UNIQUE,
      vessel_name     TEXT NOT NULL,
      vessel_imo      TEXT NOT NULL,
      vessel_grt      TEXT NOT NULL,
      vessel_speed    TEXT NOT NULL,
      vessel_flag     TEXT NOT NULL,
      from_city       TEXT NOT NULL,
      from_port       TEXT NOT NULL,
      from_maps_url   TEXT NOT NULL,
      to_city         TEXT NOT NULL,
      to_port         TEXT NOT NULL,
      to_maps_url     TEXT NOT NULL,
      route           TEXT NOT NULL,
      container_type  TEXT NOT NULL,
      total_cbm       REAL NOT NULL,
      available_cbm   REAL NOT NULL,
      price_per_cbm   REAL NOT NULL,
      departure_date  TEXT NOT NULL,
      eta             TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'available',  -- available | filling | full | departed
      image_url       TEXT,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── CONTAINER BOOKINGS ───────────────────────────────────────
    CREATE TABLE IF NOT EXISTS container_bookings (
      id              TEXT PRIMARY KEY,
      container_id    TEXT NOT NULL REFERENCES containers(id),
      user_id         TEXT NOT NULL REFERENCES users(id),
      cbm_booked      REAL NOT NULL,
      cargo_desc      TEXT,
      amount_paid     REAL NOT NULL,
      payment_method  TEXT NOT NULL,
      payment_status  TEXT NOT NULL DEFAULT 'pending',   -- pending | paid | failed | refunded
      booking_status  TEXT NOT NULL DEFAULT 'confirmed', -- confirmed | cancelled | delivered
      booked_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── TRUCKS (TRUCK SHARE) ──────────────────────────────────────
    CREATE TABLE IF NOT EXISTS trucks (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      registration    TEXT NOT NULL UNIQUE,
      type            TEXT NOT NULL,    -- Heavy | Medium | Light | Container | Reefer
      capacity_ton    REAL NOT NULL,
      length_ft       TEXT NOT NULL,
      axle_config     TEXT NOT NULL,
      engine_cc       TEXT NOT NULL,
      horsepower      TEXT NOT NULL,
      year            INTEGER NOT NULL,
      price_per_kg    REAL NOT NULL,
      available_slots INTEGER NOT NULL DEFAULT 20,
      booked_slots    INTEGER NOT NULL DEFAULT 0,
      rating          REAL NOT NULL DEFAULT 5.0,
      image_url       TEXT,
      routes          TEXT NOT NULL,    -- comma-separated cities
      status          TEXT NOT NULL DEFAULT 'available',  -- available | full | inactive
      owner_id        TEXT NOT NULL REFERENCES users(id),
      driver_name     TEXT NOT NULL,
      driver_phone    TEXT NOT NULL,
      driver_avatar   TEXT,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── TRUCK BOOKINGS (TRUCK SHARE) ─────────────────────────────
    CREATE TABLE IF NOT EXISTS truck_bookings (
      id              TEXT PRIMARY KEY,
      truck_id        TEXT NOT NULL REFERENCES trucks(id),
      user_id         TEXT NOT NULL REFERENCES users(id),
      pickup_city     TEXT NOT NULL,
      drop_city       TEXT NOT NULL,
      weight_kg       REAL NOT NULL,
      amount_paid     REAL NOT NULL,
      payment_method  TEXT NOT NULL,
      payment_status  TEXT NOT NULL DEFAULT 'pending',
      booking_status  TEXT NOT NULL DEFAULT 'confirmed',
      pickup_date     TEXT,
      booked_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── RENTAL TRUCKS (LIST YOUR TRUCK) ──────────────────────────
    CREATE TABLE IF NOT EXISTS rental_trucks (
      id              TEXT PRIMARY KEY,
      owner_id        TEXT NOT NULL REFERENCES users(id),
      name            TEXT NOT NULL,
      registration    TEXT NOT NULL UNIQUE,
      type            TEXT NOT NULL,
      capacity_ton    REAL NOT NULL,
      length_ft       TEXT NOT NULL,
      axle_config     TEXT NOT NULL,
      engine_cc       TEXT NOT NULL,
      horsepower      TEXT NOT NULL,
      year            INTEGER NOT NULL,
      daily_rate      REAL NOT NULL,
      home_city       TEXT NOT NULL,
      routes          TEXT NOT NULL,
      features        TEXT NOT NULL,   -- JSON array stored as text
      notes           TEXT,
      image_url       TEXT,
      status          TEXT NOT NULL DEFAULT 'available',   -- available | rented | inactive
      payout_bank     TEXT,            -- JSON: { accountHolder, bankName, accountNo, ifsc, upi }
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── RENTAL BOOKINGS ───────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS rental_bookings (
      id              TEXT PRIMARY KEY,
      rental_truck_id TEXT NOT NULL REFERENCES rental_trucks(id),
      renter_id       TEXT NOT NULL REFERENCES users(id),
      start_date      TEXT NOT NULL,
      end_date        TEXT NOT NULL,
      days            INTEGER NOT NULL,
      daily_rate      REAL NOT NULL,
      platform_fee    REAL NOT NULL,
      total_amount    REAL NOT NULL,
      payment_method  TEXT NOT NULL,
      payment_status  TEXT NOT NULL DEFAULT 'pending',
      booking_status  TEXT NOT NULL DEFAULT 'confirmed',
      booked_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── PAYMENTS ─────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS payments (
      id              TEXT PRIMARY KEY,
      user_id         TEXT NOT NULL REFERENCES users(id),
      booking_type    TEXT NOT NULL,   -- container | truck | rental
      booking_id      TEXT NOT NULL,
      amount          REAL NOT NULL,
      method          TEXT NOT NULL,   -- card | upi | netbanking
      status          TEXT NOT NULL DEFAULT 'pending',
      transaction_ref TEXT,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ── CONTACT ENQUIRIES ────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS enquiries (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      email       TEXT NOT NULL,
      phone       TEXT,
      subject     TEXT NOT NULL,
      message     TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'open',   -- open | resolved
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

module.exports = { getDb };
