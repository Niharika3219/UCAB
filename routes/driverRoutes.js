const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { listDrivers, setAvailability } = require('../controllers/driverController');

router.get('/', protect(['admin']), listDrivers);
router.patch('/:id/availability', protect(['driver', 'admin']), setAvailability);

module.exports = router;
