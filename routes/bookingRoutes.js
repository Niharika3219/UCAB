const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getEstimates, createBooking, updateStatus, cancelBooking, getHistory, getBooking,
} = require('../controllers/bookingController');

router.post('/estimate', protect(['rider']), getEstimates);
router.post('/', protect(['rider']), createBooking);
router.get('/history', protect(['rider']), getHistory);
router.get('/:id', protect(), getBooking);
router.patch('/:id/status', protect(), updateStatus);
router.patch('/:id/cancel', protect(['rider']), cancelBooking);

module.exports = router;
