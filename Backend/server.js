// =====================================
// Updated server.js
// =====================================
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const authRoutes = require('./routes/authRoutes');
const floydRoutes = require('./routes/floydRoutes');
const floydPathRoutes = require('./routes/floydPathRoutes');
const binRoutes = require('./routes/binRoutes');
const fcmRoutes = require('./routes/fcmRoutes'); // Add FCM routes
require('dotenv').config();
const path = require('path');
require('./utils/firebaseAdmin'); // Initialize Firebase Admin SDK
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const binSyncService = require('./services/binSyncService')

const PORT = process.env.PORT || 5000;
const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for API server
}));

// Rate limiting - Apply early
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 1000, // More lenient in development
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});
app.use('/api/', limiter);

// CORS configuration
const corsOptions = {
  origin: [
    'http://localhost:3000',
    'http://localhost:19000', // React Native Expo
    'http://localhost:19006', // Expo web
    'http://127.0.0.1:3000',
    'http://127.0.0.1:19000',
    // Add your production domains here
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : [])
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin'
  ],
  credentials: true,
  optionsSuccessStatus: 200 // Some legacy browsers choke on 204
};
app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Legacy bodyParser for backward compatibility
app.use(bodyParser.json());

// Request logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  const method = req.method;
  const url = req.originalUrl;
  const ip = req.ip || req.connection.remoteAddress;
  
  console.log(`${timestamp} - ${method} ${url} - IP: ${ip}`);
  
  // Log request body for POST/PUT/PATCH (excluding sensitive data)
  if (['POST', 'PUT', 'PATCH'].includes(method) && req.body) {
    const sanitizedBody = { ...req.body };
    if (sanitizedBody.password) sanitizedBody.password = '[REDACTED]';
    if (sanitizedBody.fcmToken) sanitizedBody.fcmToken = '[REDACTED]';
    console.log(`Request Body:`, sanitizedBody);
  }
  
  next();
});

// Health check endpoint (before any middleware)
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    version: '1.0.0'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'oSense Backend API is running!',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      bins: '/api/bins',
      routing: '/api/route',
      fcm: '/api/fcm', // Add FCM endpoint
      health: '/health'
    }
  });
});

// =====================================
// API ROUTES
// =====================================

// Authentication routes
app.use('/api/auth', authRoutes);

// Routing related routes
app.use('/api/route', floydRoutes);
app.use('/api/route/floyd', floydPathRoutes);

// Bin management routes
app.use('/api/bins', binRoutes);

// FCM notification routes
app.use('/api/fcm', fcmRoutes);

// Optional: Legacy bin endpoint for backward compatibility
app.get('/api/bin', (req, res) => {
  try {
    const bins = require('./data/binLocations.js');
    res.json({
      success: true,
      data: bins
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Could not load bin data'
    });
  }
});

// =====================================
// ERROR HANDLING
// =====================================

// 404 handler for unmatched routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.originalUrl,
    method: req.method,
    availableEndpoints: {
      auth: '/api/auth',
      bins: '/api/bins',
      routing: '/api/route',
      fcm: '/api/fcm',
      health: '/health'
    }
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Global error handler:', {
    error: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString()
  });

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      details: err.message
    });
  }

  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized access'
    });
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'File too large'
    });
  }

  // Default error response
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { 
      stack: err.stack,
      details: err 
    })
  });
});

// =====================================
// GRACEFUL SHUTDOWN
// =====================================

const gracefulShutdown = (signal) => {
  console.log(`\n${signal} received. Starting graceful shutdown...`);
  
  server.close((err) => {
    if (err) {
      console.error('Error during server shutdown:', err);
      process.exit(1);
    }
    
    console.log('Server closed successfully');
    process.exit(0);
  });
  
  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit in production, just log
  if (process.env.NODE_ENV !== 'production') {
    process.exit(1);
  }
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});


(async () => {
  try {
    // Start the RTDB → Firestore sync
    await binSyncService.startSync(
      'bins',        // RTDB path
      'bins',        // Firestore collection name
      'binId'        // Firestore field to match (change if needed)
    );
    console.log('Bin sync service running...');
  } catch (error) {
    console.error('Error starting bin sync service:', error);
  }
})();


// Start server
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔥 Firebase Project: ${process.env.FIREBASE_PROJECT_ID}`);
  console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
  console.log(`🔔 FCM Endpoint: http://localhost:${PORT}/api/fcm`);
  console.log(`💚 Health Check: http://localhost:${PORT}/health`);
});

module.exports = app;




// =====================================
// services/FCMAPIService.js (Client-side service)
// =====================================
class FCMAPIService {
  constructor(baseURL = 'https://osense.onrender.com/api/fcm') {
    this.baseURL = baseURL;
  }

  async getAuthToken() {
    // This should return the current user's Firebase ID token
    // Implement according to your auth system
    const user = firebase.auth().currentUser;
    if (!user) {
      throw new Error('User not authenticated');
    }
    return await user.getIdToken();
  }

  async makeRequest(endpoint, options = {}) {
    try {
      const token = await this.getAuthToken();
      
      const response = await fetch(`${this.baseURL}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...options.headers
        },
        ...options
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }
      
      return data;
    } catch (error) {
      console.error(`FCM API Error [${endpoint}]:`, error);
      throw error;
    }
  }

  // Register FCM token
  async registerToken(userId, userType, fcmToken, deviceInfo = {}) {
    return this.makeRequest('/register-token', {
      method: 'POST',
      body: JSON.stringify({
        userId,
        userType,
        fcmToken,
        deviceInfo
      })
    });
  }

  // Remove FCM token
  async removeToken(userId, userType) {
    return this.makeRequest('/remove-token', {
      method: 'DELETE',
      body: JSON.stringify({
        userId,
        userType
      })
    });
  }

  // Send notification to single user
  async sendToUser(userId, userType, title, message, data = {}, priority = 'high') {
    return this.makeRequest('/send-to-user', {
      method: 'POST',
      body: JSON.stringify({
        userId,
        userType,
        title,
        message,
        data,
        priority
      })
    });
  }

  // Send notification to multiple users
  async sendMulticast(userIds, userType, title, message, data = {}, priority = 'high') {
    return this.makeRequest('/send-multicast', {
      method: 'POST',
      body: JSON.stringify({
        userIds,
        userType,
        title,
        message,
        data,
        priority
      })
    });
  }

  // Send bin schedule notification
  async sendBinScheduleNotification(scheduleData) {
    return this.makeRequest('/send-bin-schedule', {
      method: 'POST',
      body: JSON.stringify(scheduleData)
    });
  }

  // Send pickup completion notification
  async sendPickupCompletionNotification(completionData) {
    return this.makeRequest('/send-pickup-completion', {
      method: 'POST',
      body: JSON.stringify(completionData)
    });
  }

  // Get notification history
  async getNotificationHistory(userId, limit = 50) {
    return this.makeRequest(`/notifications/${userId}?limit=${limit}`, {
      method: 'GET'
    });
  }

  // Mark notification as read
  async markAsRead(notificationId) {
    return this.makeRequest(`/notifications/${notificationId}/read`, {
      method: 'PATCH'
    });
  }

  // Health check
  async healthCheck() {
    return this.makeRequest('/health', {
      method: 'GET'
    });
  }
}

module.exports = FCMAPIService;

// =====================================
// Example usage in React Native component
// =====================================
/*
 FCMAPIService from '../services/FCMAPIService';

const fcmService = new FCMAPIService();

// In your component
const registerForNotifications = async () => {
  try {
    // Get FCM token (implement according to your setup)
    const fcmToken = await messaging().getToken();
    
    const deviceInfo = {
      platform: Platform.OS,
      version: Platform.Version,
      model: DeviceInfo.getModel?.() || 'Unknown'
    };

    await fcmService.registerToken(
      user.id,
      user.type, // 'collector' or 'consumer'
      fcmToken,
      deviceInfo
    );

    console.log('FCM token registered successfully');
  } catch (error) {
    console.error('Failed to register FCM token:', error);
  }
};

// Send notification example
const sendScheduleNotification = async (scheduleData) => {
  try {
    const result = await fcmService.sendBinScheduleNotification({
      scheduleId: scheduleData.id,
      collectorId: scheduleData.collectorId,
      collectorName: scheduleData.collectorName,
      bins: scheduleData.bins,
      scheduledDate: scheduleData.scheduledDate,
      isUrgent: scheduleData.urgent,
      estimatedTime: scheduleData.estimatedTime
    });

    console.log('Schedule notifications sent:', result);
  } catch (error) {
    console.error('Failed to send schedule notifications:', error);
  }
};
*/