const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { updateProfile, addAddress } = require('../controllers/userController');

router.patch('/me', protect(['rider']), updateProfile);
router.post('/me/addresses', protect(['rider']), addAddress);

module.exports = router;
