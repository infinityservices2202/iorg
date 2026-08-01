const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { setAuthCookie, clearAuthCookie, requireAuth } = require('../middleware/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9]{7,15}$/;

function sanitizeUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    company_name: u.company_name,
    company_bio: u.company_bio,
  };
}

router.post('/signup', (req, res) => {
  const { name, email, phone, password, role, company_name } = req.body || {};

  if (!name || !name.trim()) return res.status(400).json({ error: 'Name is required.' });
  if (!email || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'A valid email is required.' });
  if (!phone || !PHONE_RE.test(String(phone).trim())) return res.status(400).json({ error: 'A valid phone number is required.' });
  if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (!role || !['customer', 'organizer'].includes(role)) return res.status(400).json({ error: 'Please select a role.' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (existing) return res.status(409).json({ error: 'An account with this email already exists.' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare(`
    INSERT INTO users (name, email, phone, password_hash, role, company_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name.trim(), email.trim().toLowerCase(), String(phone).trim(), hash, role, role === 'organizer' ? (company_name || name.trim()) : null);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  setAuthCookie(res, user);
  res.status(201).json({ user: sanitizeUser(user) });
});

router.post('/login', (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) return res.status(400).json({ error: 'Email/phone and password are required.' });

  const id = String(identifier).trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ? OR phone = ?').get(id, String(identifier).trim());

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Incorrect email/phone or password.' });
  }

  setAuthCookie(res, user);
  res.json({ user: sanitizeUser(user) });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: sanitizeUser(user) });
});

router.put('/me', requireAuth, (req, res) => {
  const { name, phone, company_name, company_bio } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  db.prepare(`
    UPDATE users SET name = ?, phone = ?, company_name = ?, company_bio = ? WHERE id = ?
  `).run(
    name && name.trim() ? name.trim() : user.name,
    phone && PHONE_RE.test(String(phone).trim()) ? String(phone).trim() : user.phone,
    user.role === 'organizer' ? (company_name !== undefined ? company_name : user.company_name) : user.company_name,
    user.role === 'organizer' ? (company_bio !== undefined ? company_bio : user.company_bio) : user.company_bio,
    user.id
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: sanitizeUser(updated) });
});

module.exports = router;
