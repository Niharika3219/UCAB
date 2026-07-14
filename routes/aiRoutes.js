const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const ai = require('../services/aiService');

router.post('/nearest-cab', protect(['rider']), (req, res) => {
  res.json({ success: true, result: ai.nearestCabRecommendation(req.body.pickup, req.body.destination) });
});
router.post('/cheapest-ride', protect(['rider']), (req, res) => {
  res.json({ success: true, result: ai.cheapestRideSuggestion(req.body.pickup, req.body.destination) });
});
router.post('/travel-time', protect(['rider']), (req, res) => {
  res.json({ success: true, result: ai.travelTimePrediction(req.body.pickup, req.body.destination, req.body.cabType) });
});
router.post('/fare-estimate', protect(['rider']), (req, res) => {
  res.json({ success: true, result: ai.fareEstimation(req.body.pickup, req.body.destination) });
});
router.post('/best-for-passengers', protect(['rider']), (req, res) => {
  res.json({ success: true, result: ai.bestCabForPassengers(req.body.pickup, req.body.destination, req.body.passengerCount) });
});
router.post('/ride-sharing', protect(['rider']), (req, res) => {
  res.json({ success: true, result: ai.rideSharingRecommendation(req.body.pickup, req.body.destination) });
});

module.exports = router;
