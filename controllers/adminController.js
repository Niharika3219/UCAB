const { dbState } = require('../config/db');
const jsonDb = require('../services/jsonDbFallback');
const User = require('../models/User');
const Driver = require('../models/Driver');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');

// GET /api/admin/dashboard
async function dashboard(req, res, next) {
  try {
    let totalUsers, totalDrivers, totalBookings, totalPayments, bookings, payments;
    if (dbState.connected) {
      [totalUsers, totalDrivers, totalBookings] = await Promise.all([
        User.countDocuments({}), Driver.countDocuments({}), Booking.countDocuments({}),
      ]);
      bookings = await Booking.find({}).sort({ createdAt: -1 }).limit(500);
      payments = await Payment.find({});
    } else {
      totalUsers = jsonDb.count('users');
      totalDrivers = jsonDb.count('drivers');
      bookings = jsonDb.find('bookings').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      totalBookings = bookings.length;
      payments = jsonDb.find('payments');
    }
    const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    const active = bookings.filter((b) => !['completed', 'cancelled'].includes(b.status)).length;

    const cabTypeBreakdown = {};
    bookings.forEach((b) => { cabTypeBreakdown[b.cabType] = (cabTypeBreakdown[b.cabType] || 0) + 1; });

    res.json({
      success: true,
      stats: {
        totalUsers, totalDrivers, totalBookings, totalRevenue: +totalRevenue.toFixed(2),
        completed, cancelled, active, cabTypeBreakdown,
      },
      recentBookings: bookings.slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/users
async function listUsers(req, res, next) {
  try {
    const users = dbState.connected ? await User.find({}).select('-password') : jsonDb.find('users').map(({ password, ...u }) => u);
    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/drivers
async function listDrivers(req, res, next) {
  try {
    const drivers = dbState.connected ? await Driver.find({}).select('-password') : jsonDb.find('drivers').map(({ password, ...d }) => d);
    res.json({ success: true, drivers });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/bookings
async function listBookings(req, res, next) {
  try {
    const bookings = dbState.connected
      ? await Booking.find({}).sort({ createdAt: -1 })
      : jsonDb.find('bookings').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, bookings });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/payments
async function listPayments(req, res, next) {
  try {
    const payments = dbState.connected
      ? await Payment.find({}).sort({ createdAt: -1 })
      : jsonDb.find('payments').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, payments });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/users/:id/toggle-active
async function toggleUserActive(req, res, next) {
  try {
    const user = dbState.connected ? await User.findById(req.params.id) : jsonDb.findById('users', req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const isActive = !user.isActive;
    const updated = dbState.connected
      ? await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true })
      : jsonDb.updateById('users', req.params.id, { isActive });
    res.json({ success: true, user: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = { dashboard, listUsers, listDrivers, listBookings, listPayments, toggleUserActive };
