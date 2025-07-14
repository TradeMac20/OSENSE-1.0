const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const authRoutes = require('./routes/authRoutes'); //Handling authentication routes
const floydRoutes = require('./routes/floydRoutes'); //Handling Floyd routes
const floydPathRoutes = require('./routes/floydPathRoutes'); //Handling Floyd path routes
require('dotenv').config();
const path = require('path') // For serving static files if needed
require('./utils/firebaseAdmin'); // Initialize Firebase Admin SDK

const app = express();
app.use(cors());
app.use(bodyParser.json()); // Parse incoming request bodies as JSON
// app.use(express.json());


//*************************************************************************AUTHENTIFICATION*************************************************/

//Route to handle authentication
app.use('/api/auth', authRoutes)
// Global Error Handling Middleware 
app.use((err, req, res, next) => {
  console.error(err.stack); // Log the stack trace to the console
  res.status(500).json({ message: 'Something went wrong on the server.', error: err.message });
});


//*************************************************************************AUTHENTIFICATION*************************************************/



//*************************************************************************ROUTING*************************************************/

// Basic health check route
app.get('/', (req, res) => {
  res.send('oSense Backend API is running!');
});

// Optional: mock bin endpoint
app.get('/api/bins', (req, res) => {
  const bins = require('./data/binLocations.js'); // Assuming you have a JSON file with bin data
  res.json(bins);
});

//Route to handle Floyd related operations
app.use('/api/route', floydRoutes);
// app.use('/api/route', floydPathRoutes);

//Route to handle ORS path operations
app.use('/api/route/floyd', floydPathRoutes);


//*************************************************************************ROUTING*************************************************/


const PORT = process.env.PORT || 5000;
app.listen(PORT, ()=> console.log(`Server running on port ${PORT}`));


module.exports = app;
