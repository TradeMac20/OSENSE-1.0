const express = require('express');
const router = express.Router();
const { loadRealBinGraph, getPathByBinIDs, loadORSBinGraph, getORSRouteBetweenBins } = require('../controllers/floydPathController');

router.post('/floyd/load', loadORSBinGraph);      // Load graph
router.post('/floyd/path', getPathByBinIDs);       // Get shortest path
router.post('/path', getORSRouteBetweenBins); // Get path between bins using ORS routing


module.exports = router;
// This route handles the Floyd-Warshall algorithm for pathfinding