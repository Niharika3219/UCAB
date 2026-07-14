const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { createPayment, getInvoice } = require('../controllers/paymentController');

router.post('/', protect(['rider']), createPayment);
router.get('/:invoiceNumber/invoice', protect(), getInvoice);

module.exports = router;
