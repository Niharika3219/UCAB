const { dbState } = require('../config/db');
const jsonDb = require('../services/jsonDbFallback');
const Booking = require('../models/Booking');
const Driver = require('../models/Driver');
const { getAllCabEstimates, haversineDistanceKm, estimateDurationMin, calculateFare } = require('../services/fareService');

// POST /api/bookings/estimate  { pickup, destination }
function getEstimates(req, res, next) {
  try {
    const { pickup, destination } = req.body;
    if (!pickup?.address || !destination?.address) {
      return res.status(400).json({ success: false, message: 'Pickup and destination are required' });
    }
    const estimates = getAllCabEstimates(pickup, destination);
    res.json({ success: true, estimates });
  } catch (err) {
    next(err);
  }
}

// POST /api/bookings  create a new ride booking
async function createBooking(req, res, next) {
  try {
    const { pickup, destination, cabType, paymentMethod } = req.body;
    if (!pickup?.address || !destination?.address || !cabType) {
      return res.status(400).json({ success: false, message: 'pickup, destination and cabType are required' });
    }
    const distanceKm = haversineDistanceKm(pickup, destination);
    const durationMin = estimateDurationMin(distanceKm, cabType);
    const fare = calculateFare(cabType, distanceKm, durationMin);

    const bookingData = {
      rider: req.user.id,
      pickup, destination, cabType, distanceKm, durationMin, fare,
      status: 'searching',
      paymentMethod: paymentMethod || 'cash',
      paymentStatus: 'pending',
    };

    const booking = dbState.connected ? await Booking.create(bookingData) : jsonDb.create('bookings', bookingData);

    // Simulate driver assignment shortly after booking creation
    const driverPool = dbState.connected
      ? await Driver.find({ vehicleType: cabType, isAvailable: true }).limit(1)
      : jsonDb.find('drivers', (d) => d.vehicleType === cabType && d.isAvailable !== false);
    const assignedDriver = driverPool[0] || (await pickAnyDriver(cabType));

    res.status(201).json({ success: true, booking, driver: assignedDriver ? sanitizeDriver(assignedDriver) : null });
  } catch (err) {
    next(err);
  }
}

async function pickAnyDriver(cabType) {
  const fallbackDriver = {
    _id: 'demo-driver-' + cabType,
    name: pickName(),
    photo: 'https://api.dicebear.com/7.x/notionists/svg?seed=' + cabType,
    rating: (4.4 + Math.random() * 0.6).toFixed(1),
    vehicleType: cabType,
    vehicleModel: vehicleModelFor(cabType),
    vehicleNumber: randomPlate(),
    phone: '+91 98' + Math.floor(10000000 + Math.random() * 89999999),
  };
  return fallbackDriver;
}

function pickName() {
  const names = ['Arjun Kumar', 'Priya Sharma', 'Rahul Verma', 'Sneha Iyer', 'Vikram Singh', 'Kavya Reddy', 'Manoj Nair', 'Divya Menon'];
  return names[Math.floor(Math.random() * names.length)];
}
function vehicleModelFor(type) {
  const map = {
    mini: 'Maruti Swift Dzire',
    sedan: 'Honda City', suv: 'Toyota Innova Crysta', luxury: 'Mercedes-Benz E-Class',
  };
  return map[type] || 'Maruti Swift Dzire';
}
function randomPlate() {
  const letters = () => String.fromCharCode(65 + Math.floor(Math.random() * 26)) + String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `TN-${Math.floor(10 + Math.random() * 89)}-${letters()}-${Math.floor(1000 + Math.random() * 8999)}`;
}
function sanitizeDriver(d) {
  const obj = typeof d.toObject === 'function' ? d.toObject() : { ...d };
  delete obj.password;
  return obj;
}

// PATCH /api/bookings/:id/status  { status }
async function updateStatus(req, res, next) {
  try {
    const { status } = req.body;
    const valid = ['searching', 'assigned', 'arriving', 'started', 'in_progress', 'completed', 'cancelled'];
    if (!valid.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });

    const booking = dbState.connected
      ? await Booking.findByIdAndUpdate(req.params.id, { status }, { new: true })
      : jsonDb.updateById('bookings', req.params.id, { status });
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, booking });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/bookings/:id/cancel  { reason, note }
async function cancelBooking(req, res, next) {
  try {
    const { reason, note } = req.body;
    const cancelReason = reason === 'Other' && note ? note : reason;
    const updates = { status: 'cancelled', cancelReason };
    const booking = dbState.connected
      ? await Booking.findByIdAndUpdate(req.params.id, updates, { new: true })
      : jsonDb.updateById('bookings', req.params.id, updates);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, booking, message: 'Ride cancelled successfully. Your refund will be processed shortly.' });
  } catch (err) {
    next(err);
  }
}

// GET /api/bookings/history
async function getHistory(req, res, next) {
  try {
    const bookings = dbState.connected
      ? await Booking.find({ rider: req.user.id }).sort({ createdAt: -1 })
      : jsonDb.find('bookings', (b) => b.rider === req.user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, bookings });
  } catch (err) {
    next(err);
  }
}

// GET /api/bookings/:id
async function getBooking(req, res, next) {
  try {
    const booking = dbState.connected ? await Booking.findById(req.params.id) : jsonDb.findById('bookings', req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, booking });
  } catch (err) {
    next(err);
  }
}

module.exports = { getEstimates, createBooking, updateStatus, cancelBooking, getHistory, getBooking };
