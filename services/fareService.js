/**
 * fareService.js
 * Centralised fare and ETA logic used by both the booking controller
 * and the AI service, so pricing rules live in exactly one place.
 */
const RATES = {
  mini: { base: 45, perKm: 11, perMin: 1.0, name: 'Mini', capacity: 4, image: '🚗' },
  sedan: { base: 60, perKm: 14, perMin: 1.2, name: 'Sedan', capacity: 4, image: '🚙' },
  suv: { base: 90, perKm: 18, perMin: 1.5, name: 'SUV', capacity: 6, image: '🚐' },
  luxury: { base: 150, perKm: 28, perMin: 2.0, name: 'Luxury', capacity: 4, image: '🏎️' },
};

const TAX_RATE = 0.05; // 5% taxes
const PLATFORM_FEE = 12;

function haversineDistanceKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) {
    // Deterministic pseudo-distance fallback for demo addresses without coords
    return +(3 + Math.random() * 12).toFixed(1);
  }
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return +(R * c).toFixed(1);
}
function estimateDurationMin(distanceKm, cabType = 'mini') {
  const avgSpeeds = {
    mini: 35,
    sedan: 40,
    suv: 38,
    luxury: 45,
  };

  const speed = avgSpeeds[cabType] || 35;

  return Math.max(5, Math.round((distanceKm / speed) * 60));
}

function calculateFare(cabType, distanceKm, durationMin, discount = 0) {
  const rate = RATES[cabType] || RATES.mini;
  const baseFare = rate.base;
  const distanceCharge = +(distanceKm * rate.perKm).toFixed(2);
  const timeCharge = +(durationMin * rate.perMin).toFixed(2);
  const subtotal = baseFare + distanceCharge + timeCharge;
  const taxes = +(subtotal * TAX_RATE).toFixed(2);
  const platformFee = PLATFORM_FEE;
  const total = +(subtotal + taxes + platformFee - discount).toFixed(2);
  return {
    baseFare,
    distanceCharge: +(distanceCharge + timeCharge).toFixed(2),
    taxes,
    platformFee,
    discount,
    total: Math.max(total, baseFare),
  };
}

function getAllCabEstimates(pickup, destination) {
  const distanceKm = haversineDistanceKm(pickup, destination);
  return Object.keys(RATES).map((type) => {
    const durationMin = estimateDurationMin(distanceKm, type);
    const fare = calculateFare(type, distanceKm, durationMin);
    const rate = RATES[type];
    return {
      cabType: type,
      name: rate.name,
      image: rate.image,
      capacity: rate.capacity,
      distanceKm,
      durationMin,
      etaMin: Math.max(2, Math.round(durationMin / 4)),
      driverRating: +(4.3 + Math.random() * 0.7).toFixed(1),
      fare,
    };
  });
}

module.exports = {
  RATES,
  haversineDistanceKm,
  estimateDurationMin,
  calculateFare,
  getAllCabEstimates,
};
