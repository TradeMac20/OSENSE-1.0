const axios = require('axios');
const ORS_API_KEY = process.env.ORS_API_KEY;

const orsInstance = axios.create({
  baseURL: 'https://api.openrouteservice.org',
  headers: {
    Authorization: ORS_API_KEY,
    'Content-Type': 'application/json'
  }
});

exports.getDistanceMatrix = async (coordinates) => {
  const body = {
    locations: coordinates, // [[lon, lat], [lon, lat], ...]
    metrics: ['distance'],
    units: 'km'
  };

  const res = await orsInstance.post('/v2/matrix/driving-car', body);
  return res.data.distances;
};

// This function retrieves a route between two geographical points using ORS
exports.getRoute = async (start, end) => {
  const coords = [start, end]; // [[lon, lat], [lon, lat]]
  const body = {
    coordinates: coords
  };

  const res = await orsInstance.post('/v2/directions/driving-car/geojson', body);
  return res.data;
};
