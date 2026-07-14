const { dbState } = require('../config/db');
const jsonDb = require('../services/jsonDbFallback');
const Driver = require('../models/Driver');

// GET /api/drivers  (admin / debugging)
async function listDrivers(req, res, next) {
  try {
    const drivers = dbState.connected ? await Driver.find({}) : jsonDb.find('drivers');
    res.json({ success: true, drivers });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/drivers/:id/availability
async function setAvailability(req, res, next) {
  try {
    const { isAvailable } = req.body;
    const driver = dbState.connected
      ? await Driver.findByIdAndUpdate(req.params.id, { isAvailable }, { new: true })
      : jsonDb.updateById('drivers', req.params.id, { isAvailable });
    if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });
    res.json({ success: true, driver });
  } catch (err) {
    next(err);
  }
}

module.exports = { listDrivers, setAvailability };
