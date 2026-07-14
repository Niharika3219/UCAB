const mongoose = require('mongoose');

const savedAddressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Home' },
    address: { type: String, required: true },
    lat: Number,
    lng: Number,
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['rider', 'driver', 'admin'], default: 'rider' },
    photo: { type: String, default: 'https://api.dicebear.com/7.x/notionists/svg?seed=ucabuser' },
    savedAddresses: [savedAddressSchema],
    isActive: { type: Boolean, default: true },
    rating: { type: Number, default: 5.0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
