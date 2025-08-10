// routes/binRoutes.js
const express = require('express');
const router = express.Router();
const {
  createBin,
  getAllBins,
  getBinById,
  updateBin,
  deleteBin,
  updateBinStatus,
  updateBinFillLevel,
  updateMultipleBinsFillLevels,
  getBinStats,
  getBinFillLevel,
  getMultipleBinsFillLevels
} = require('../controllers/binController');

// All routes require authentication (middleware is included in controller exports)

// POST /api/bins/createBins - Create a new bin
router.post('/createBins', createBin);

// GET /api/bins/getAllBins - Get all bins (filtered by user role)
// Query params: page, limit, status, type, location, userBinsOnly
router.get('/getAllBins', getAllBins);

// GET /api/bins/stats - Get bin statistics
// Query params: userBinsOnly
router.get('/stats', getBinStats);

// GET /api/bins/:binId - Get specific bin by ID
router.get('/:binId', getBinById);

// PUT /api/bins/:binId - Update bin information
router.put('/:binId', updateBin);

// PATCH /api/bins/:binId/fill-level - Update bin fill level
router.patch('/:binId/level-update', updateBinFillLevel);
router.patch('/:binId/level-updates', updateMultipleBinsFillLevels);

//GET /api/bins/:binId/fill-level - Get users bin FillLevel
router.get('/:binId/fill-level', getBinFillLevel);

//GET /api/bins/fill-levels - Get multiple bins' FillLevels
router.get('/fill-levels', getMultipleBinsFillLevels);
router.post('/fill-levels', getMultipleBinsFillLevels);


// PATCH /api/bins/:binId/status - Update bin status only
router.patch('/:binId/status', updateBinStatus);

// DELETE /api/bins/:binId - Delete a bin
router.delete('/:binId', deleteBin);

module.exports = router;