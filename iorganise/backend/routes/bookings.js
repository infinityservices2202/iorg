const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function attachDetails(booking) {
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(booking.service_id);
  const organizer = service ? db.prepare('SELECT id, name, company_name, phone FROM users WHERE id = ?').get(service.organizer_id) : null;
  const customer = db.prepare('SELECT id, name, phone, email FROM users WHERE id = ?').get(booking.customer_id);
  const payment = db.prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY id DESC LIMIT 1').get(booking.id);
  return {
    ...booking,
    service: service ? { id: service.id, title: service.title, category: service.category, price: service.price, image_path: service.image_path } : null,
    organizer_name: organizer ? (organizer.company_name || organizer.name) : null,
    customer_name: customer ? customer.name : null,
    payment: payment || null,
  };
}

// Customer creates a booking
router.post('/', requireAuth, requireRole('customer'), (req, res) => {
  const { service_id, event_type, event_date, event_location, guest_count, special_requirements, contact_name, contact_phone } = req.body || {};

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(service_id);
  if (!service) return res.status(404).json({ error: 'Service not found.' });
  if (!service.is_available) return res.status(400).json({ error: 'This service is currently unavailable for booking.' });

  if (!event_type || !event_type.trim()) return res.status(400).json({ error: 'Event type is required.' });
  if (!event_date || !event_date.trim()) return res.status(400).json({ error: 'Event date is required.' });
  if (!event_location || !event_location.trim()) return res.status(400).json({ error: 'Event location is required.' });
  if (!guest_count || isNaN(Number(guest_count)) || Number(guest_count) <= 0) return res.status(400).json({ error: 'A valid number of guests is required.' });
  if (!contact_name || !contact_name.trim()) return res.status(400).json({ error: 'Contact name is required.' });
  if (!contact_phone || !/^[0-9]{7,15}$/.test(String(contact_phone).trim())) return res.status(400).json({ error: 'A valid contact phone is required.' });

  const info = db.prepare(`
    INSERT INTO bookings (customer_id, service_id, event_type, event_date, event_location, guest_count, special_requirements, contact_name, contact_phone)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id, service.id, event_type.trim(), event_date.trim(), event_location.trim(),
    Number(guest_count), special_requirements || null, contact_name.trim(), String(contact_phone).trim()
  );

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ booking: attachDetails(booking) });
});

// Customer: booking history
router.get('/mine', requireAuth, requireRole('customer'), (req, res) => {
  const rows = db.prepare('SELECT * FROM bookings WHERE customer_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ bookings: rows.map(attachDetails) });
});

// Organizer: booking requests for their services
router.get('/requests', requireAuth, requireRole('organizer'), (req, res) => {
  const rows = db.prepare(`
    SELECT b.* FROM bookings b
    JOIN services s ON s.id = b.service_id
    WHERE s.organizer_id = ?
    ORDER BY b.created_at DESC
  `).all(req.user.id);
  res.json({ bookings: rows.map(attachDetails) });
});

router.get('/:id', requireAuth, (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(booking.service_id);
  const isOwnerCustomer = req.user.role === 'customer' && booking.customer_id === req.user.id;
  const isOwnerOrganizer = req.user.role === 'organizer' && service && service.organizer_id === req.user.id;
  if (!isOwnerCustomer && !isOwnerOrganizer) return res.status(403).json({ error: 'You do not have access to this booking.' });

  res.json({ booking: attachDetails(booking) });
});

// Organizer accepts/declines a booking request
router.patch('/:id/status', requireAuth, requireRole('organizer'), (req, res) => {
  const { status } = req.body || {};
  if (!['accepted', 'declined', 'completed'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(booking.service_id);
  if (!service || service.organizer_id !== req.user.id) return res.status(403).json({ error: 'You can only manage requests for your own services.' });

  db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, booking.id);
  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id);
  res.json({ booking: attachDetails(updated) });
});

router.patch('/:id/cancel', requireAuth, requireRole('customer'), (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.customer_id !== req.user.id) return res.status(403).json({ error: 'You can only cancel your own bookings.' });

  db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run('cancelled', booking.id);
  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id);
  res.json({ booking: attachDetails(updated) });
});

module.exports = router;
