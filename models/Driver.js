const mongoose = require('mongoose');

const driverSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    phone: { type: String, required: true },
    password: { type: String, required: true },
    photo: { type: String, default: 'https://api.dicebear.com/7.x/notionists/svg?seed=ucabdriver' },
    vehicleType: {
      type: String,
      enum: ['mini', 'sedan', 'suv', 'luxury'],
      default: 'mini',
    },
    vehicleModel: { type: String, default: 'Maruti Swift Dzire' },
    vehicleNumber: { type: String, default: 'TN-07-AB-1234' },
    rating: { type: Number, default: 4.8 },
    totalRides: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: true },
    currentLocation: {
      lat: { type: Number, default: 13.0827 },
      lng: { type: Number, default: 80.2707 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Driver', driverSchema);
