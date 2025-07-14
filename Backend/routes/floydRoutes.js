const express = require('express');
const router = express.Router();
const { computeShortestPaths } = require('../controllers/floydController');
const { loadRealBinGraph, getPathByBinIDs} = require('../controllers/floydPathController');

router.get('/floyd/bins/load', loadRealBinGraph);         // builds graph from bin coords
router.post('/floyd/bins/path', getPathByBinIDs);         // returns shortest path by bin ID
//router.post('/floyd', computeShortestPaths);


module.exports = router;
// This route handles the Floyd-Warshall algorithm computation
// It expects a POST request with the graph data in the request body