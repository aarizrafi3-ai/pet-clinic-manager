// Pet Clinic Manager — database layer
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS owners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS pets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    owner INTEGER NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
    species TEXT,
    age REAL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pet INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    reason TEXT NOT NULL,
    fee REAL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), test);
}

// Demo data on first run (demo login: demo@example.com / demo1234)
if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Demo User', 'demo@example.com', hashPassword('demo1234'));
  const insOwner = db.prepare('INSERT INTO owners (name, phone) VALUES (?, ?)');
  insOwner.run("Ali Khan", "0300-1234500");
  insOwner.run("Sara Ahmed", "0300-1234511");
  insOwner.run("Usman Tariq", "0300-1234522");
  const insPet = db.prepare('INSERT INTO pets (name, owner, species, age) VALUES (?, ?, ?, ?)');
  insPet.run("Ali Khan", 1, "Dog", 24);
  insPet.run("Sara Ahmed", 2, "Cat", 31);
  insPet.run("Usman Tariq", 3, "Bird", 45);
  const insVisit = db.prepare('INSERT INTO visits (pet, date, reason, fee) VALUES (?, ?, ?, ?)');
  insVisit.run(1, "2026-01-10", "Reason 1", 12);
  insVisit.run(2, "2026-02-11", "Reason 2", 45);
  insVisit.run(3, "2026-03-12", "Reason 3", 7);
}

module.exports = { db, hashPassword, verifyPassword };
