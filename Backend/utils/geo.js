exports.haversineDistance = (lat1, lon1, lat2, lon2) => {
  const toRad = angle => (angle * Math.PI) / 180;
  const R = 6371; // Earth radius in km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

exports.buildDistanceMatrix = (bins) => {
  const n = bins.length;
  const matrix = Array.from({ length: n }, () => Array(n).fill(null));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 0;
      } else {
        const dist = exports.haversineDistance(
          bins[i].lat, bins[i].lon,
          bins[j].lat, bins[j].lon
        );
        matrix[i][j] = dist; // in kilometers
      }
    }
  }

  return matrix;
};
exports.findClosestBin = (bins, lat, lon) => {
  let closestBin = null;
  let minDistance = Infinity;

  for (const bin of bins) {
    const distance = exports.haversineDistance(lat, lon, bin.lat, bin.lon);
    if (distance < minDistance) {
      minDistance = distance;
      closestBin = bin;
    }
  }

  return closestBin;
};