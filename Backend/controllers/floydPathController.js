const { floydWarshall, reconstructPath } = require('../services/floydService');
const { buildDistanceMatrix } = require('../utils/geo');
const { getDistanceMatrix } = require('../services/orsService');
const bins = require('../data/binLocations');
const { getRoute } = require('../services/orsService');
const { getPathBetween } = require('../utils/floydWarshall'); // Optional if you use path matrix


let matrix = null;
let binMap = bins;

// This endpoint loads the real bin graph and computes the distance matrix using the Floyd-Warshall algorithm
exports.loadRealBinGraph = (req, res) => {
  try {
    const graph = buildDistanceMatrix(binMap);
    matrix = floydWarshall(graph);
    res.json({ message: 'Bin graph loaded and matrix computed', nodes: binMap.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load bin graph' });
  }
};

// This endpoint loads the ORS routing matrix using the bin coordinates 
exports.loadORSBinGraph = async (req, res) => {
  try {
    const coords = binMap.map(b => [b.lon, b.lat]); // ORS needs [lon, lat]
    const matrixData = await getDistanceMatrix(coords);
    matrix = floydWarshall(matrixData);
    res.json({ message: 'ORS routing matrix loaded', nodes: binMap.length });
  } catch (err) {
    console.error(err.response?.data || err);
    res.status(500).json({ error: 'Failed to load ORS routing matrix' });
  }
};

// This endpoint allows users to get a path based on bin IDs
exports.getPathByBinIDs = (req, res) => {
  const { startId, endId } = req.body;
  const start = binMap.findIndex(bin => bin.id === startId);
  const end = binMap.findIndex(bin => bin.id === endId);

  if (start === -1 || end === -1) {
    return res.status(404).json({ error: 'Start or End bin not found' });
  }

  const dist = matrix.dist[start][end];
  const pathIndices = reconstructPath(start, end, matrix.next);

  if (pathIndices.length === 0) {
    return res.status(404).json({ error: 'No path found' });
  }

  const path = pathIndices.map(i => binMap[i]);
  res.json({ path, distance_km: dist });
};

// This endpoint allows users to get a route between two bins using OpenRouteService
exports.getORSRouteBetweenBins = async (req, res) => {
  const { startId, endId } = req.body;
  const start = binMap.find(b => b.id === startId);
  const end = binMap.find(b => b.id === endId);

  if (!start || !end) {
    return res.status(400).json({ error: 'Start or end bin not found' });
  }

  try {
    // Get road route as GeoJSON from OpenRouteService
    const geojson = await getRoute([start.lon, start.lat], [end.lon, end.lat]);

    // Use Floyd-Warshall if you already have real-road matrix (optional)
    // const path = getPathBetween(startId, endId);
    const path = [startId, endId];

    return res.json({
      path,
      distance_km: geojson.features[0].properties.summary.distance / 1000,
      geojson
    });
  } catch (err) {
    console.error(err.response?.data || err.message);
    return res.status(500).json({ error: 'Could not get route' });
  }
};

// This endpoint allows users to get a path based on geographical coordinates
exports.getPathByCoordinates = (req, res) => {
  const { startLat, startLon, endLat, endLon } = req.body;

  const startBin = binMap.find(bin => bin.lat === startLat && bin.lon === startLon);
  const endBin = binMap.find(bin => bin.lat === endLat && bin.lon === endLon);

  if (!startBin || !endBin) {
    return res.status(404).json({ error: 'Start or End coordinates not found' });
  }

  const startIndex = binMap.indexOf(startBin);
  const endIndex = binMap.indexOf(endBin);

  const dist = matrix.dist[startIndex][endIndex];
  const pathIndices = reconstructPath(startIndex, endIndex, matrix.next);

  if (pathIndices.length === 0) {
    return res.status(404).json({ error: 'No path found' });
  }

  const path = pathIndices.map(i => binMap[i]);
  res.json({ path, distance_km: dist });
};