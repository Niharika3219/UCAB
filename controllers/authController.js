const bcrypt = require('bcryptjs');
const { dbState } = require('../config/db');
const jsonDb = require('../services/jsonDbFallback');
const User = require('../models/User');
const Driver = require('../models/Driver');
const generateToken = require('../utils/generateToken');

// POST /api/auth/register  (role: rider | driver)
async function register(req, res, next) {
  try {
    const { name, email, phone, password, role = 'rider', vehicleType, vehicleModel, vehicleNumber } = req.body;
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, phone and password are required' });
    }
    const hashed = await bcrypt.hash(password, 10);

    if (role === 'driver') {
      let existing;
      if (dbState.connected) existing = await Driver.findOne({ email: email.toLowerCase() });
      else existing = jsonDb.findOne('drivers', (d) => d.email === email.toLowerCase());
      if (existing) return res.status(409).json({ success: false, message: 'Driver already exists' });

      const driverData = {
        name, email: email.toLowerCase(), phone, password: hashed,
        vehicleType: vehicleType || 'mini', vehicleModel: vehicleModel || 'Maruti Swift Dzire',
        vehicleNumber: vehicleNumber || 'TN-07-AB-1234',
      };
      const driver = dbState.connected ? await Driver.create(driverData) : jsonDb.create('drivers', driverData);
      const token = generateToken({ id: driver._id, role: 'driver', name: driver.name });
      return res.status(201).json({ success: true, token, user: sanitize(driver, 'driver') });
    }

    let existing;
    if (dbState.connected) existing = await User.findOne({ email: email.toLowerCase() });
    else existing = jsonDb.findOne('users', (u) => u.email === email.toLowerCase());
    if (existing) return res.status(409).json({ success: false, message: 'User already exists' });

    const userData = { name, email: email.toLowerCase(), phone, password: hashed, role: 'rider' };
    const user = dbState.connected ? await User.create(userData) : jsonDb.create('users', userData);
    const token = generateToken({ id: user._id, role: 'rider', name: user.name });
    res.status(201).json({ success: true, token, user: sanitize(user, 'rider') });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login   (role: rider | driver | admin)
async function login(req, res, next) {
  try {
    const { email, password, role = 'rider' } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });

    if (role === 'admin') {
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@ucab.com';
      const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
      if (email.toLowerCase() !== adminEmail || password !== adminPass) {
        return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
      }
      const token = generateToken({ id: 'admin-001', role: 'admin', name: 'Ucab Admin' });
      return res.json({ success: true, token, user: { id: 'admin-001', name: 'Ucab Admin', role: 'admin' } });
    }

    if (role === 'driver') {
      const driver = dbState.connected
        ? await Driver.findOne({ email: email.toLowerCase() })
        : jsonDb.findOne('drivers', (d) => d.email === email.toLowerCase());
      if (!driver || !(await bcrypt.compare(password, driver.password))) {
        return res.status(401).json({ success: false, message: 'Invalid driver credentials' });
      }
      const token = generateToken({ id: driver._id, role: 'driver', name: driver.name });
      return res.json({ success: true, token, user: sanitize(driver, 'driver') });
    }

    const user = dbState.connected
      ? await User.findOne({ email: email.toLowerCase() })
      : jsonDb.findOne('users', (u) => u.email === email.toLowerCase());
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    const token = generateToken({ id: user._id, role: user.role || 'rider', name: user.name });
    res.json({ success: true, token, user: sanitize(user, user.role || 'rider') });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me
async function me(req, res, next) {
  try {
    const { id, role } = req.user;
    if (role === 'admin') return res.json({ success: true, user: { id, name: req.user.name, role: 'admin' } });

    if (role === 'driver') {
      const driver = dbState.connected ? await Driver.findById(id) : jsonDb.findById('drivers', id);
      if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });
      return res.json({ success: true, user: sanitize(driver, 'driver') });
    }

    const user = dbState.connected ? await User.findById(id) : jsonDb.findById('users', id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user: sanitize(user, 'rider') });
  } catch (err) {
    next(err);
  }
}

function sanitize(doc, role) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj.password;
  return { ...obj, role, id: obj._id };
}

module.exports = { register, login, me };
