// Pet Clinic Manager — REST API server
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
// Run: node server.js   (Node.js 22.5+ — no npm packages needed)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const sessions = new Map(); // token -> user
const routes = [];

function route(method, pattern, handler, open = false) {
  const re = new RegExp('^' + pattern.replace(':id', '(\\d+)') + '$');
  routes.push({ method, re, handler, open });
}
function send(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const str = v => (v === undefined || v === null || v === '' ? null : String(v).trim());
function currentUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  return sessions.get(token);
}

// ---------- Auth ----------
route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password } = await readBody(req);
  if (!name || !email || !password || password.length < 6) return send(res, 400, { errors: ['name, email and a 6+ character password are required'] });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return send(res, 409, { errors: ['email already registered'] });
  const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hashPassword(password));
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: Number(r.lastInsertRowid), name, email });
  send(res, 201, { token, user: { name, email } });
}, true);

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return send(res, 401, { errors: ['wrong email or password'] });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: u.id, name: u.name, email: u.email });
  send(res, 200, { token, user: { name: u.name, email: u.email } });
}, true);

route('POST', '/api/auth/logout', (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  send(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => send(res, 200, currentUser(req)));

// ---------- Owners ----------
function validateOwner(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.phone === undefined || b.phone === null || String(b.phone).trim() === '') errors.push('phone is required');
  return errors;
}

route('GET', '/api/owners', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM owners WHERE name LIKE ? OR phone LIKE ? ORDER BY id DESC').all(s, s));
});

route('GET', '/api/owners/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM owners WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Owner not found' });
});

route('POST', '/api/owners', async (req, res) => {
  const b = await readBody(req);
  const errors = validateOwner(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO owners (name, phone) VALUES (?, ?)').run(str(b.name), str(b.phone));
  send(res, 201, db.prepare('SELECT * FROM owners WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/owners/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM owners WHERE id = ?').get(id)) return send(res, 404, { error: 'Owner not found' });
  const b = await readBody(req);
  const errors = validateOwner(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE owners SET name = ?, phone = ? WHERE id = ?').run(str(b.name), str(b.phone), id);
  send(res, 200, db.prepare('SELECT * FROM owners WHERE id = ?').get(id));
});

route('DELETE', '/api/owners/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM owners WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Owner not found' });
});

// ---------- Pets ----------
function validatePet(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.owner === undefined || b.owner === null || String(b.owner).trim() === '') errors.push('owner is required');
  if (b.owner != null && b.owner !== '' && isNaN(Number(b.owner))) errors.push('owner must be a number');
  if (b.owner && !db.prepare('SELECT id FROM owners WHERE id = ?').get(Number(b.owner))) errors.push('owner not found');
  if (b.species && !["Dog", "Cat", "Bird", "Rabbit"].includes(b.species)) errors.push('species must be one of: Dog, Cat, Bird, Rabbit');
  if (b.age != null && b.age !== '' && isNaN(Number(b.age))) errors.push('age must be a number');
  return errors;
}

route('GET', '/api/pets', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM pets WHERE name LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/pets/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM pets WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Pet not found' });
});

route('POST', '/api/pets', async (req, res) => {
  const b = await readBody(req);
  const errors = validatePet(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO pets (name, owner, species, age) VALUES (?, ?, ?, ?)').run(str(b.name), num(b.owner), str(b.species), num(b.age));
  send(res, 201, db.prepare('SELECT * FROM pets WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/pets/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM pets WHERE id = ?').get(id)) return send(res, 404, { error: 'Pet not found' });
  const b = await readBody(req);
  const errors = validatePet(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE pets SET name = ?, owner = ?, species = ?, age = ? WHERE id = ?').run(str(b.name), num(b.owner), str(b.species), num(b.age), id);
  send(res, 200, db.prepare('SELECT * FROM pets WHERE id = ?').get(id));
});

route('DELETE', '/api/pets/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM pets WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Pet not found' });
});

// ---------- Visits ----------
function validateVisit(b) {
  const errors = [];
  if (b.pet === undefined || b.pet === null || String(b.pet).trim() === '') errors.push('pet is required');
  if (b.pet != null && b.pet !== '' && isNaN(Number(b.pet))) errors.push('pet must be a number');
  if (b.pet && !db.prepare('SELECT id FROM pets WHERE id = ?').get(Number(b.pet))) errors.push('pet not found');
  if (b.date === undefined || b.date === null || String(b.date).trim() === '') errors.push('date is required');
  if (b.date && !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) errors.push('date must be a date (YYYY-MM-DD)');
  if (b.reason === undefined || b.reason === null || String(b.reason).trim() === '') errors.push('reason is required');
  if (b.fee != null && b.fee !== '' && isNaN(Number(b.fee))) errors.push('fee must be a number');
  return errors;
}

route('GET', '/api/visits', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM visits WHERE reason LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/visits/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM visits WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Visit not found' });
});

route('POST', '/api/visits', async (req, res) => {
  const b = await readBody(req);
  const errors = validateVisit(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO visits (pet, date, reason, fee) VALUES (?, ?, ?, ?)').run(num(b.pet), str(b.date), str(b.reason), num(b.fee));
  send(res, 201, db.prepare('SELECT * FROM visits WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/visits/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM visits WHERE id = ?').get(id)) return send(res, 404, { error: 'Visit not found' });
  const b = await readBody(req);
  const errors = validateVisit(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE visits SET pet = ?, date = ?, reason = ?, fee = ? WHERE id = ?').run(num(b.pet), str(b.date), str(b.reason), num(b.fee), id);
  send(res, 200, db.prepare('SELECT * FROM visits WHERE id = ?').get(id));
});

route('DELETE', '/api/visits/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM visits WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Visit not found' });
});

// ---------- Dashboard ----------
route('GET', '/api/stats', (req, res) => {
  const out = { counts: {}, totals: {}, groups: {} };
  out.counts.owners = db.prepare('SELECT COUNT(*) AS n FROM owners').get().n;
  out.counts.pets = db.prepare('SELECT COUNT(*) AS n FROM pets').get().n;
  out.groups['Pets by species'] = db.prepare('SELECT species AS label, COUNT(*) AS n FROM pets GROUP BY species').all();
  out.totals['Pets · age'] = db.prepare('SELECT COALESCE(SUM(age), 0) AS s FROM pets').get().s;
  out.counts.visits = db.prepare('SELECT COUNT(*) AS n FROM visits').get().n;
  out.totals['Visits · fee'] = db.prepare('SELECT COALESCE(SUM(fee), 0) AS s FROM visits').get().s;
  send(res, 200, out);
});

// ---------- HTTP server ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (m && r.method === req.method) {
        if (!r.open && !currentUser(req)) return send(res, 401, { error: 'Please log in' });
        try { return await r.handler(req, res, url.searchParams, m[1] ? Number(m[1]) : undefined); }
        catch (err) { return send(res, 500, { error: err.message }); }
      }
    }
    return send(res, 404, { error: 'Not found' });
  }
  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Pet Clinic Manager running on http://localhost:' + PORT));
module.exports = server;
