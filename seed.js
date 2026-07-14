/**
 * seed.js — populates a handful of demo drivers so "Book Ride" can match
 * a real driver record instead of always falling back to a generated one.
 * Run with: node seed.js
 * Works against MongoDB if connected, otherwise seeds the local JSON store.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, dbState } = require('./config/db');
const Driver = require('./models/Driver');
const jsonDb = require('./services/jsonDbFallback');

const demoDrivers = [
  { name: 'Rahul Verma', email: 'rahul.driver@ucab.com', phone: '+919812345003', vehicleType: 'mini', vehicleModel: 'Maruti Swift Dzire', vehicleNumber: 'TN-07-AD-1403' },
  { name: 'Sneha Iyer', email: 'sneha.driver@ucab.com', phone: '+919812345004', vehicleType: 'sedan', vehicleModel: 'Honda City', vehicleNumber: 'TN-07-AE-1504' },
  { name: 'Vikram Singh', email: 'vikram.driver@ucab.com', phone: '+919812345005', vehicleType: 'suv', vehicleModel: 'Toyota Innova Crysta', vehicleNumber: 'TN-07-AF-1605' },
  { name: 'Kavya Reddy', email: 'kavya.driver@ucab.com', phone: '+919812345006', vehicleType: 'luxury', vehicleModel: 'Mercedes-Benz E-Class', vehicleNumber: 'TN-07-AG-1706' },
];

(async () => {
  await connectDB();
  const hashed = await bcrypt.hash('driver123', 10);

  for (const d of demoDrivers) {
    const data = { ...d, password: hashed, rating: +(4.5 + Math.random() * 0.5).toFixed(1) };
    if (dbState.connected) {
      const exists = await Driver.findOne({ email: d.email });
      if (!exists) await Driver.create(data);
    } else {
      const exists = jsonDb.findOne('drivers', (x) => x.email === d.email);
      if (!exists) jsonDb.create('drivers', data);
    }
  }
  console.log(`✅ Seeded ${demoDrivers.length} demo drivers (password: driver123).`);
  process.exit(0);
})();
