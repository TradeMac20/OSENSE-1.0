// backend/routes/authRoutes.js
const express = require('express');
const { 
    registerUser, 
    loginUser, 
    getUserProfile, 
    updateUserProfile,
    updateCollectorStats,
    updateCollectorRoute,
    completeCollectionJob,
    resetDailyStats
} = require('../controllers/authController');

const router = express.Router();

// Authentication routes
router.post('/register', registerUser);
router.post('/login', loginUser);

// Profile routes (protected)
router.get('/profile/:uid', getUserProfile);
router.put('/profile/:uid', updateUserProfile);

// Collector-specific routes (protected)
router.put('/collector/:uid/stats', updateCollectorStats);
router.put('/collector/:uid/route', updateCollectorRoute);
router.post('/collector/:uid/complete-job', completeCollectionJob);

// Admin routes
router.post('/admin/reset-daily-stats', resetDailyStats);

// Additional role-specific routes
// router.get('/collectors/nearby', getNearbyCollectors); // For consumers to find collectors
// router.get('/collector/:uid/requests', getCollectorRequests); // For collectors to see requests
// router.post('/consumer/:uid/request', createCollectionRequest); // For consumers to request collection

module.exports = router;