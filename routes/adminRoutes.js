const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  dashboard, listUsers, listDrivers, listBookings, listPayments, toggleUserActive,
} = require('../controllers/adminController');

router.get('/dashboard', protect(['admin']), dashboard);
router.get('/users', protect(['admin']), listUsers);
router.get('/drivers', protect(['admin']), listDrivers);
router.get('/bookings', protect(['admin']), listBookings);
router.get('/payments', protect(['admin']), listPayments);
router.patch('/users/:id/toggle-active', protect(['admin']), toggleUserActive);

module.exports = router;
