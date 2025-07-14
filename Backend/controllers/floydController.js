const { floydWarshall } = require('../services/floydService');


const computeShortestPaths = (req, res) => {
  try {
    // Extract the graph from the request body
    const graph = req.body.graph;

    if (!graph || !Array.isArray(graph)) {
      return res.status(400).json({ error: 'Invalid or missing graph data' });
    }

    const shortestPaths = floydWarshall(graph);
    res.status(200).json({ shortest_paths: shortestPaths });
  } catch (err) {
    console.error('Floyd-Warshall error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

module.exports = {
  computeShortestPaths
};