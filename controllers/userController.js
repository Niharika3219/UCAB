const { dbState } = require('../config/db');
const jsonDb = require('../services/jsonDbFallback');
const User = require('../models/User');

// PATCH /api/users/me
async function updateProfile(req, res, next) {
  try {
    const updates = {};
    ['name', 'phone', 'photo'].forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
    const user = dbState.connected
      ? await User.findByIdAndUpdate(req.user.id, updates, { new: true })
      : jsonDb.updateById('users', req.user.id, updates);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const obj = typeof user.toObject === 'function' ? user.toObject() : { ...user };
    delete obj.password;
    res.json({ success: true, user: obj });
  } catch (err) {
    next(err);
  }
}

// POST /api/users/me/addresses  { label, address, lat, lng }
async function addAddress(req, res, next) {
  try {
    const { label, address, lat, lng } = req.body;
    if (!address) return res.status(400).json({ success: false, message: 'Address is required' });

    if (dbState.connected) {
      const user = await User.findByIdAndUpdate(
        req.user.id,
        { $push: { savedAddresses: { label: label || 'Address', address, lat, lng } } },
        { new: true }
      );
      return res.json({ success: true, savedAddresses: user.savedAddresses });
    }
    const user = jsonDb.findById('users', req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const savedAddresses = [...(user.savedAddresses || []), { label: label || 'Address', address, lat, lng }];
    jsonDb.updateById('users', req.user.id, { savedAddresses });
    res.json({ success: true, savedAddresses });
  } catch (err) {
    next(err);
  }
}

module.exports = { updateProfile, addAddress };
