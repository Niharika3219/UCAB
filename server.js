require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const morgan = require('morgan');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const driverRoutes = require('./routes/driverRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const userRoutes = require('./routes/userRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(express.static(path.join(__dirname, 'public')));

// ---- REST API routes ----
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);

app.get('/api/health', (req, res) => res.json({ success: true, message: 'Ucab API is running' }));

// Serve frontend pages
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use(notFound);
app.use(errorHandler);

// ---- Socket.IO: real-time ride tracking ----
io.on('connection', (socket) => {
  socket.on('joinRide', (bookingId) => {
    socket.join(`ride:${bookingId}`);
  });

  socket.on('driverLocation', ({ bookingId, lat, lng }) => {
    io.to(`ride:${bookingId}`).emit('driverLocationUpdate', { lat, lng });
  });

  socket.on('rideStatusChange', ({ bookingId, status }) => {
    io.to(`ride:${bookingId}`).emit('rideStatusUpdate', { status });
  });
});

const PORT = process.env.PORT || 5000;

(async () => {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`🚕 Ucab server running on http://localhost:${PORT}`);
  });
})();

module.exports = { app, io };
