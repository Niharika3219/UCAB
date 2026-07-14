# 🚕 Ucab — Premium Smart Cab Booking Web Application

A full-stack, MVC-architected cab booking platform: Node.js/Express/MongoDB backend with Socket.IO
real-time ride tracking, JWT authentication, and a glassmorphism-styled vanilla HTML/CSS/JS frontend
covering rider, driver-facing, and admin experiences.

## ✨ Features

- **Home page** — full-screen hero, glass booking card (pickup, destination, current-location,
  swap, search).
- **Cab options** — Mini, Sedan, SUV, Luxury with live ETA, rating, distance and fare.
- **Same-page live ride tracking** — animated map placeholder with a moving cab marker, six-stage
  status pipeline (Searching → Assigned → Arriving → Started → In Progress → Completed), ride timer,
  distance-remaining, and fare breakdown, all updating in place without navigation.
- **Driver info card** — photo, name, rating, vehicle, plate number, phone, call/message buttons.
- **Cancel ride flow** — reason picker (incl. "Other" free-text) → success page with refund notice.
- **Payments** — UPI / Debit / Credit / Cash, payment-success page, downloadable invoice.
- **Booking history** — search, fare view, repeat booking.
- **Profile** — photo, name, phone, email, saved addresses, logout.
- **Simulated AI features** — nearest cab, cheapest ride, travel-time prediction, fare estimation,
  best cab for passenger count, ride-sharing savings (`services/aiService.js`).
- **Admin panel** — dashboard analytics, manage users/drivers/bookings/payments, reports.
- **MongoDB with automatic local-JSON fallback** — if MongoDB isn't running, the app transparently
  switches to a file-backed JSON datastore (`services/jsonDbFallback.js`) so it always boots and works.

## 🧱 Tech stack

| Layer | Tech |
|---|---|
| Frontend | HTML5, custom CSS3 (glassmorphism), vanilla JS, Leaflet (map lib, loaded but map is a stylised placeholder), Socket.IO client |
| Backend | Node.js, Express.js (MVC: controllers / routes / models / middleware / services) |
| Database | MongoDB + Mongoose, with local JSON fallback |
| Auth | JWT + bcrypt |
| Real-time | Socket.IO |

## 🚀 Getting started

```bash
npm install
npm start
```

The app runs at **http://localhost:5000**. Admin panel: **http://localhost:5000/admin**.

### Environment variables

Copy `.env.example` to `.env` (already done for you) and adjust as needed:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/ucab
JWT_SECRET=ucab_super_secret_key_change_me
JWT_EXPIRES_IN=7d
NODE_ENV=development
ADMIN_EMAIL=admin@ucab.com
ADMIN_PASSWORD=admin123
```

If MongoDB isn't reachable at `MONGO_URI`, Ucab automatically falls back to a local JSON database
stored under `/data` — no setup required, the app still works end-to-end.

### Seeding demo drivers (optional)

```bash
node seed.js
```

Adds six demo drivers (one per cab type) so bookings match a persisted driver record. Demo driver
password: `driver123`.

### Demo admin login

- Email: `admin@ucab.com`
- Password: `admin123`

(Change these via `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars for production.)

### Rider flow

1. Open the app, click **Sign up**, create a rider account.
2. Enter a pickup and destination on the home page → **Search Ride**.
3. Pick a cab card → **Book Ride**. You're taken to the live tracking view on the same page.
4. Watch the status pipeline advance automatically, or click **Cancel Ride** to test the
   cancellation flow.
5. Once the ride completes, pick a payment method to see the payment-success + invoice page.
6. Check **History** and **Profile** from the top navigation.

## 📁 Project structure

```
ucab/
├── server.js                 # Express + Socket.IO entry point
├── config/db.js               # Mongo connection + fallback flag
├── models/                    # Mongoose schemas (User, Driver, Booking, Payment, Review, Notification)
├── controllers/                # Route handlers (MVC "C")
├── routes/                     # Express routers
├── middleware/                 # JWT auth guard, error handler
├── services/
│   ├── fareService.js          # Fare & ETA calculation
│   ├── aiService.js            # Simulated AI recommendations
│   └── jsonDbFallback.js       # File-backed datastore used when Mongo is unavailable
├── public/
│   ├── index.html              # Rider SPA (home, tracking, history, profile, modals)
│   ├── admin.html               # Admin control center
│   ├── css/{style.css,admin.css}
│   └── js/{auth.js,app.js,admin.js}
├── seed.js                     # Optional demo-driver seeder
└── .env.example
```

## 🗄️ Data collections

`Users`, `Drivers`, `Bookings`, `Payments`, `Reviews`, `Notifications` — see `models/` for schemas.

## 🔌 REST API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register rider or driver |
| POST | `/api/auth/login` | Login (rider / driver / admin) |
| GET | `/api/auth/me` | Current session profile |
| POST | `/api/bookings/estimate` | Get fare/ETA estimates for all cab types |
| POST | `/api/bookings` | Create a booking (auto-assigns a driver) |
| PATCH | `/api/bookings/:id/status` | Advance ride status |
| PATCH | `/api/bookings/:id/cancel` | Cancel a ride with reason |
| GET | `/api/bookings/history` | Rider's past bookings |
| POST | `/api/payments` | Pay for a completed ride, generates invoice |
| PATCH | `/api/users/me` | Update profile |
| POST | `/api/users/me/addresses` | Add a saved address |
| POST | `/api/ai/*` | Simulated AI recommendation endpoints |
| GET | `/api/admin/dashboard` | Admin stats + recent bookings |
| GET | `/api/admin/{users,drivers,bookings,payments}` | Admin management lists |

## Live Demo

- 🌐 **Application:** https://ucab-ip94.onrender.com
- ☁️ **Hosting:** Render
- 🗄️ **Database:** MongoDB Atlas

## 📝 Notes

- The "map" is a stylised animated SVG/CSS placeholder (per the brief) rather than a real tile map,
  though Leaflet is loaded and ready if you want to wire in real tiles later.
- All fare, distance and ETA numbers are computed deterministically/pseudo-randomly for demo purposes
  (see `services/fareService.js`) rather than calling a real mapping/routing API.
- Socket.IO is wired up server-side and client-side for real-time ride-room events
  (`joinRide`, `driverLocationUpdate`, `rideStatusUpdate`) — the current UI drives status via REST +
  a local simulation loop, but the socket channel is ready for a real driver-app producer.
