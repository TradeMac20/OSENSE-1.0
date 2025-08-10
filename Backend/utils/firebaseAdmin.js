// backend/utils/firebaseAdmin.js

const admin = require('firebase-admin');
const path = require('path');
// No need to require dotenv.config() here if it's already done in app.js/server.js
// but it doesn't hurt to have it as a fallback for this module
require('dotenv').config(); 

// IMPORTANT: process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH will hold the string from your .env

const serviceAccountKeyRelativePath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH;

if (!serviceAccountKeyRelativePath) {
    console.error("FIREBASE_SERVICE_ACCOUNT_KEY_PATH is not set in the .env file.");
    // Optionally, exit the process if this is critical for your application to start
    process.exit(1); 
}

// Calculate the absolute path to the service account key.
const serviceAccountPath = path.resolve(__dirname, '..', serviceAccountKeyRelativePath);

// Check if Firebase app is already initialized to avoid re-initialization errors
if (!admin.apps.length) {
  try {
    const serviceAccount = require(serviceAccountPath); // Dynamically load the key file
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      // If using Realtime Database, include your databaseURL
      // databaseURL: "https://your-project-id.firebaseio.com",
      databaseURL: `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com`
    });
    console.log('Firebase Admin SDK initialized successfully.');
  } catch (error) {
    console.error('Error initializing Firebase Admin SDK:');
    console.error('  Message:', error.message);
    console.error('  Code:', error.code); 
    console.error(`  Attempted service account path: ${serviceAccountPath}`);
    console.error('  Please ensure:');
    console.error('    1. The path in FIREBASE_SERVICE_ACCOUNT_KEY_PATH in your .env is correct.');
    console.error('    2. The serviceAccountKey.json file exists at that path.');
    console.error('    3. The JSON file itself is valid (not corrupted).');
    process.exit(1); // Exit if critical component fails to initialize
  }
}

const auth = admin.auth();
const db = admin.firestore(); // If you are using Firestore

module.exports = { auth, db, admin };