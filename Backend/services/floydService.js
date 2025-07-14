exports.floydWarshall = (graph) => {
  const V = graph.length;
  const dist = graph.map(row =>
    row.map(val => (val === null || val === Infinity ? Infinity : val))
  );

  // Initialize next matrix for path reconstruction
  const next = Array.from({ length: V }, () => Array(V).fill(null));
  for (let i = 0; i < V; i++) {
    for (let j = 0; j < V; j++) {
      if (dist[i][j] !== Infinity && i !== j) {
        next[i][j] = j;
      }
    }
  }

  for (let k = 0; k < V; k++) {
    for (let i = 0; i < V; i++) {
      for (let j = 0; j < V; j++) {
        if (dist[i][k] + dist[k][j] < dist[i][j]) {
          dist[i][j] = dist[i][k] + dist[k][j];
          next[i][j] = next[i][k];
        }
      }
    }
  }

  return { dist, next };
};

// Path reconstruction
exports.reconstructPath = (u, v, next) => {
  if (next[u][v] === null) return [];

  const path = [u];
  while (u !== v) {
    u = next[u][v];
    path.push(u);
  }
  return path;
};
