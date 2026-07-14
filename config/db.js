const mongoose = require('mongoose');

// Tracks whether Mongo is actually connected. Every controller checks this
// flag and, if false, transparently uses the local JSON datastore instead
// (see services/jsonDbFallback.js), so the app always boots and works even
// without MongoDB installed.
const dbState = { connected: false };

const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ucab';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    dbState.connected = true;
    console.log('✅ MongoDB connected:', uri);
  } catch (err) {
    dbState.connected = false;
    console.warn('⚠️  MongoDB unavailable — falling back to local JSON database.');
    console.warn('   Reason:', err.message);
  }
};

module.exports = { connectDB, dbState };
