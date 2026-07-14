const { dbState } = require('../config/db');
const jsonDb = require('../services/jsonDbFallback');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');

function generateInvoiceNumber() {
  return 'UCAB-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100 + Math.random() * 899);
}

// POST /api/payments  { bookingId, method }
async function createPayment(req, res, next) {
  try {
    const { bookingId, method } = req.body;
    const booking = dbState.connected ? await Booking.findById(bookingId) : jsonDb.findById('bookings', bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    const invoiceNumber = generateInvoiceNumber();
    const paymentData = {
      booking: bookingId, rider: req.user.id, amount: booking.fare.total,
      method: method || booking.paymentMethod, status: 'success', invoiceNumber,
    };
    const payment = dbState.connected ? await Payment.create(paymentData) : jsonDb.create('payments', paymentData);

    if (dbState.connected) await Booking.findByIdAndUpdate(bookingId, { paymentStatus: 'paid', paymentMethod: method });
    else jsonDb.updateById('bookings', bookingId, { paymentStatus: 'paid', paymentMethod: method });

    res.status(201).json({ success: true, payment });
  } catch (err) {
    next(err);
  }
}

// GET /api/payments/:invoiceNumber/invoice
async function getInvoice(req, res, next) {
  try {
    const payment = dbState.connected
      ? await Payment.findOne({ invoiceNumber: req.params.invoiceNumber }).populate('booking')
      : jsonDb.findOne('payments', (p) => p.invoiceNumber === req.params.invoiceNumber);
    if (!payment) return res.status(404).json({ success: false, message: 'Invoice not found' });
    res.json({ success: true, payment });
  } catch (err) {
    next(err);
  }
}

module.exports = { createPayment, getInvoice };
