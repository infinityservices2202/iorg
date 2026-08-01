const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const METHODS = ['card', 'upi', 'netbanking', 'wallet'];

// Deterministic mock gateway. Swap this function out for a real gateway
// (Stripe/Razorpay/etc.) integration when API keys are available.
// Test hooks so the retry flow can be demoed:
//  - card number ending in 0000 -> fails
//  - upi id containing "fail"   -> fails
//  - otherwise -> succeeds
function mockGatewayCharge({ method, details }) {
  if (method === 'card' && details && String(details.card_number || '').replace(/\s/g, '').endsWith('0000')) {
    return { success: false, reason: 'Card declined by issuing bank.' };
  }
  if (method === 'upi' && details && String(details.upi_id || '').toLowerCase().includes('fail')) {
    return { success: false, reason: 'UPI transaction declined.' };
  }
  return { success: true, reference: `EVT-${Date.now()}-${Math.floor(Math.random() * 10000)}` };
}

router.post('/', requireAuth, requireRole('customer'), (req, res) => {
  const { booking_id, method, details } = req.body || {};

  if (!METHODS.includes(method)) return res.status(400).json({ error: 'Please select a valid payment method.' });

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking_id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.customer_id !== req.user.id) return res.status(403).json({ error: 'You can only pay for your own bookings.' });
  if (booking.status === 'declined' || booking.status === 'cancelled') {
    return res.status(400).json({ error: 'This booking is no longer active.' });
  }

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(booking.service_id);
  const amount = service ? service.price : 0;

  const result = mockGatewayCharge({ method, details });

  const info = db.prepare(`
    INSERT INTO payments (booking_id, amount, method, status, reference)
    VALUES (?, ?, ?, ?, ?)
  `).run(booking.id, amount, method, result.success ? 'success' : 'failed', result.success ? result.reference : null);

  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(info.lastInsertRowid);

  if (result.success && booking.status === 'pending') {
    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run('accepted', booking.id);
  }

  if (result.success) {
    res.json({ payment, booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id) });
  } else {
    res.status(402).json({ error: result.reason, payment });
  }
});

router.get('/booking/:bookingId', requireAuth, (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.bookingId);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(booking.service_id);
  const isOwnerCustomer = req.user.role === 'customer' && booking.customer_id === req.user.id;
  const isOwnerOrganizer = req.user.role === 'organizer' && service && service.organizer_id === req.user.id;
  if (!isOwnerCustomer && !isOwnerOrganizer) return res.status(403).json({ error: 'Access denied.' });

  const payments = db.prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY id DESC').all(booking.id);
  res.json({ payments });
});

// Organizer: payment status across all their bookings
router.get('/organizer/status', requireAuth, requireRole('organizer'), (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, b.event_type, b.event_date, b.customer_id, s.title as service_title
    FROM payments p
    JOIN bookings b ON b.id = p.booking_id
    JOIN services s ON s.id = b.service_id
    WHERE s.organizer_id = ?
    ORDER BY p.created_at DESC
  `).all(req.user.id);
  res.json({ payments: rows });
});

module.exports = router;
