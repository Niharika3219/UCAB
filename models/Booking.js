const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver' },
    pickup: {
      address: { type: String, required: true },
      lat: Number,
      lng: Number,
    },
    destination: {
      address: { type: String, required: true },
      lat: Number,
      lng: Number,
    },
    cabType: {
      type: String,
      enum: [ 'mini', 'sedan', 'suv', 'luxury'],
      required: true,
    },
    distanceKm: { type: Number, required: true },
    durationMin: { type: Number, required: true },
    fare: {
      baseFare: Number,
      distanceCharge: Number,
      taxes: Number,
      platformFee: Number,
      discount: { type: Number, default: 0 },
      total: Number,
    },
    status: {
      type: String,
      enum: [
        'searching',
        'assigned',
        'arriving',
        'started',
        'in_progress',
        'completed',
        'cancelled',
      ],
      default: 'searching',
    },
    cancelReason: { type: String, default: null },
    paymentMethod: { type: String, enum: ['upi', 'debit_card', 'credit_card', 'cash'], default: 'cash' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded'], default: 'pending' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
