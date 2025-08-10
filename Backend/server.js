const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const authRoutes = require('./routes/authRoutes'); //Handling authentication routes
const floydRoutes = require('./routes/floydRoutes'); //Handling Floyd routes
const floydPathRoutes = require('./routes/floydPathRoutes'); //Handling Floyd path routes
const binRoutes = require('./routes/binRoutes'); //Handling bin routes
require('dotenv').config();
const path = require('path') // For serving static files if needed
require('./utils/firebaseAdmin'); // Initialize Firebase Admin SDK
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const PORT = process.env.PORT || 5000;

const app = express();
app.use(cors());
app.use(bodyParser.json()); // Parse incoming request bodies as JSON

// Security middleware
app.use(helmet());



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


// Optional: mock bin endpoint
app.get('/api/bin', (req, res) => {
  const bins = require('./data/binLocations.js'); // Assuming you have a JSON file with bin data
  res.json(bins);
});

//Route to handle Floyd related operations
app.use('/api/route', floydRoutes);
// app.use('/api/route', floydPathRoutes);

//Route to handle ORS path operations
app.use('/api/route/floyd', floydPathRoutes);


//*************************************************************************BIN_MANAGEMENT*************************************************/


 // Rate limiting
 const limiter = rateLimit({
   windowMs: 15 * 60 * 1000, // 15 minutes
   max: 100, // limit each IP to 100 requests per windowMs
   message: {
     success: false,
     message: 'Too many requests from this IP, please try again later.'
   }
 });
 app.use('/api/', limiter);

 // CORS configuration
 const corsOptions = {
   origin: [
     'http://localhost:3000',
     'http://localhost:19000', // React Native Expo
     'http://localhost:19006', // Expo web
     // Add your production domains here
   ],
   methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
   allowedHeaders: ['Content-Type', 'Authorization'],
   credentials: true
 };
 app.use(cors(corsOptions));
// Body parsing middleware
 app.use(express.json({ limit: '10mb' }));
 app.use(express.urlencoded({ extended: true, limit: '10mb' }));
// Request logging middleware
 app.use((req, res, next) => {
   console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
   next();
 });


 // API routes
 app.use('/api/bins', binRoutes);

 // Health check endpoint
 app.get('/health', (req, res) => {
   res.status(200).json({
     success: true,
     message: 'Server is running',
     timestamp: new Date().toISOString(),
     environment: process.env.NODE_ENV || 'development'
   });
 });

 // Root endpoint
 app.get('/', (req, res) => {
   res.status(200).json({
     success: true,
     message: 'oSense Backend API is running!',
     version: '1.0.0',
     endpoints: {
       bins: '/api/bins',
       health: '/health'
     }
   });
 });

 //404 handler
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: 'Endpoint not found',
      path: req.originalUrl
    });
  });

 // Global error handler
 app.use((error, req, res, next) => {
   console.error('Global error handler:', error);

   res.status(error.status || 500).json({
     success: false,
     message: error.message || 'Internal server error',
     ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
   });
 });

 // Graceful shutdown handling
 process.on('SIGTERM', () => {
   console.log('SIGTERM received. Shutting down gracefully...');
   process.exit(0);
 });

 process.on('SIGINT', () => {
   console.log('SIGINT received. Shutting down gracefully...');
   process.exit(0);
 });

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔥 Firebase Project: ${process.env.FIREBASE_PROJECT_ID}`);
  console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
});

module.exports = app;

