/**
 * aiService.js
 * Simulated "AI" recommendation features. These are deterministic
 * heuristics dressed as intelligent suggestions — no external model calls,
 * fully offline, but structured so a real model call could be dropped in.
 */
const { getAllCabEstimates } = require('./fareService');

function nearestCabRecommendation(pickup, destination) {
  const estimates = getAllCabEstimates(pickup, destination);
  const nearest = [...estimates].sort((a, b) => a.etaMin - b.etaMin)[0];
  return { recommendation: nearest, reason: `Arrives fastest in ~${nearest.etaMin} min` };
}

function cheapestRideSuggestion(pickup, destination) {
  const estimates = getAllCabEstimates(pickup, destination);
  const cheapest = [...estimates].sort((a, b) => a.fare.total - b.fare.total)[0];
  return { recommendation: cheapest, reason: `Lowest total fare at ₹${cheapest.fare.total}` };
}

function travelTimePrediction(pickup, destination, cabType = 'mini') {
  const estimates = getAllCabEstimates(pickup, destination);
  const match = estimates.find((e) => e.cabType === cabType) || estimates[0];
  const trafficFactor = 1 + Math.random() * 0.25;
  return {
    predictedMinutes: Math.round(match.durationMin * trafficFactor),
    confidence: `${Math.round(80 + Math.random() * 15)}%`,
  };
}

function fareEstimation(pickup, destination) {
  return getAllCabEstimates(pickup, destination);
}

function bestCabForPassengers(pickup, destination, passengerCount = 1) {
  const estimates = getAllCabEstimates(pickup, destination);
  const viable = estimates.filter((e) => e.capacity >= passengerCount);
  const best = (viable.length ? viable : estimates).sort((a, b) => a.fare.total - b.fare.total)[0];
  return { recommendation: best, reason: `Fits ${passengerCount} passenger(s) at the lowest cost` };
}

function rideSharingRecommendation(pickup, destination) {
  const savings = Math.round(15 + Math.random() * 20);
  return {
    available: true,
    estimatedSavingsPercent: savings,
    message: `Share this ride with someone on a similar route and save ~${savings}% on fare.`,
  };
}

module.exports = {
  nearestCabRecommendation,
  cheapestRideSuggestion,
  travelTimePrediction,
  fareEstimation,
  bestCabForPassengers,
  rideSharingRecommendation,
};
