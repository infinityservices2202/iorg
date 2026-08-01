const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');
const { requireAuth, requireRole, optionalAuth } = require('../middleware/auth');

const router = express.Router();
const CATEGORIES = ['Event Organizer', 'Event Planner', 'Caterers', 'Cameraman'];

const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `svc_${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`);
  },
});
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return cb(new Error('Only image files are allowed.'));
    cb(null, true);
  },
});

function attachOrganizer(service) {
  const org = db.prepare('SELECT id, name, company_name, phone FROM users WHERE id = ?').get(service.organizer_id);
  return {
    ...service,
    is_available: !!service.is_available,
    provider_name: org ? (org.company_name || org.name) : 'Unknown',
    provider_phone: org ? org.phone : null,
  };
}

// GET /api/services - browse/search/filter (public)
router.get('/', optionalAuth, (req, res) => {
  const { category, q, minPrice, maxPrice, location, available } = req.query;
  let sql = 'SELECT * FROM services WHERE 1=1';
  const params = [];

  if (category && CATEGORIES.includes(category)) {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (q) {
    sql += ' AND (title LIKE ? OR description LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  if (minPrice) { sql += ' AND price >= ?'; params.push(Number(minPrice)); }
  if (maxPrice) { sql += ' AND price <= ?'; params.push(Number(maxPrice)); }
  if (location) { sql += ' AND location LIKE ?'; params.push(`%${location}%`); }
  if (available === 'true') { sql += ' AND is_available = 1'; }

  sql += ' ORDER BY created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ services: rows.map(attachOrganizer) });
});

router.get('/categories', (req, res) => {
  const counts = db.prepare(`
    SELECT category, COUNT(*) as count FROM services WHERE is_available = 1 GROUP BY category
  `).all();
  const map = Object.fromEntries(counts.map(c => [c.category, c.count]));
  res.json({ categories: CATEGORIES.map(c => ({ name: c, count: map[c] || 0 })) });
});

router.get('/featured', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM services WHERE is_available = 1 ORDER BY rating DESC, reviews_count DESC LIMIT 6
  `).all();
  res.json({ services: rows.map(attachOrganizer) });
});

// Organizer's own services (must precede /:id)
router.get('/mine', requireAuth, requireRole('organizer'), (req, res) => {
  const rows = db.prepare('SELECT * FROM services WHERE organizer_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ services: rows.map(attachOrganizer) });
});

router.get('/:id', (req, res) => {
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found.' });
  res.json({ service: attachOrganizer(service) });
});

router.post('/', requireAuth, requireRole('organizer'), upload.single('image'), (req, res) => {
  const { title, category, description, price, location, available_dates, contact_number, notes } = req.body || {};

  if (!title || !title.trim()) return res.status(400).json({ error: 'Service title is required.' });
  if (!category || !CATEGORIES.includes(category)) return res.status(400).json({ error: 'Please select a valid category.' });
  if (!description || !description.trim()) return res.status(400).json({ error: 'Description is required.' });
  if (!price || isNaN(Number(price)) || Number(price) <= 0) return res.status(400).json({ error: 'A valid starting price is required.' });
  if (!location || !location.trim()) return res.status(400).json({ error: 'Location is required.' });

  const image_path = req.file ? `/uploads/${req.file.filename}` : null;

  const info = db.prepare(`
    INSERT INTO services (organizer_id, title, category, description, price, location, available_dates, contact_number, notes, image_path)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id, title.trim(), category, description.trim(), Number(price), location.trim(),
    available_dates || null, contact_number || null, notes || null, image_path
  );

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ service: attachOrganizer(service) });
});

router.put('/:id', requireAuth, requireRole('organizer'), upload.single('image'), (req, res) => {
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found.' });
  if (service.organizer_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own services.' });

  const { title, category, description, price, location, available_dates, contact_number, notes, is_available } = req.body || {};
  if (category && !CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid category.' });
  if (price !== undefined && (isNaN(Number(price)) || Number(price) <= 0)) return res.status(400).json({ error: 'Invalid price.' });

  const image_path = req.file ? `/uploads/${req.file.filename}` : service.image_path;

  db.prepare(`
    UPDATE services SET title=?, category=?, description=?, price=?, location=?, available_dates=?,
      contact_number=?, notes=?, image_path=?, is_available=?, updated_at=datetime('now')
    WHERE id = ?
  `).run(
    title && title.trim() ? title.trim() : service.title,
    category || service.category,
    description && description.trim() ? description.trim() : service.description,
    price !== undefined ? Number(price) : service.price,
    location && location.trim() ? location.trim() : service.location,
    available_dates !== undefined ? available_dates : service.available_dates,
    contact_number !== undefined ? contact_number : service.contact_number,
    notes !== undefined ? notes : service.notes,
    image_path,
    is_available !== undefined ? (is_available === 'true' || is_available === true ? 1 : 0) : service.is_available,
    service.id
  );

  const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(service.id);
  res.json({ service: attachOrganizer(updated) });
});

router.patch('/:id/availability', requireAuth, requireRole('organizer'), (req, res) => {
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found.' });
  if (service.organizer_id !== req.user.id) return res.status(403).json({ error: 'You can only manage your own services.' });

  const next = service.is_available ? 0 : 1;
  db.prepare(`UPDATE services SET is_available = ?, updated_at=datetime('now') WHERE id = ?`).run(next, service.id);
  res.json({ service: attachOrganizer({ ...service, is_available: next }) });
});

router.delete('/:id', requireAuth, requireRole('organizer'), (req, res) => {
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found.' });
  if (service.organizer_id !== req.user.id) return res.status(403).json({ error: 'You can only delete your own services.' });

  db.prepare('DELETE FROM services WHERE id = ?').run(service.id);
  res.json({ ok: true });
});

module.exports = router;
