// backend/utils/firebaseAdmin.js
const admin = require('firebase-admin');
const path = require('path');

// Ensure dotenv is configured
require('dotenv').config();

// Get the service account key path from environment
const serviceAccountKeyRelativePath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH;

if (!serviceAccountKeyRelativePath) {
    console.error("❌ FIREBASE_SERVICE_ACCOUNT_KEY_PATH is not set in the .env file.");
    console.error("   Please add: FIREBASE_SERVICE_ACCOUNT_KEY_PATH=./utils/serviceAccountKey.json");
    process.exit(1);
}

// Calculate the absolute path to the service account key
const serviceAccountPath = path.resolve(__dirname, '..', serviceAccountKeyRelativePath.replace('./', ''));

console.log(`🔍 Looking for Firebase service account key at: ${serviceAccountPath}`);

// Check if Firebase app is already initialized to avoid re-initialization errors
if (!admin.apps.length) {
    try {
        // Check if the service account file exists
        const fs = require('fs');
        if (!fs.existsSync(serviceAccountPath)) {
            console.error(`❌ Firebase service account key file not found at: ${serviceAccountPath}`);
            console.error("   Please ensure the file exists and the path is correct.");
            process.exit(1);
        }

        // Load and validate the service account key
        const serviceAccount = require(serviceAccountPath);
        
        // Validate required fields in service account
        const requiredFields = ['type', 'project_id', 'private_key_id', 'private_key', 'client_email'];
        const missingFields = requiredFields.filter(field => !serviceAccount[field]);
        
        if (missingFields.length > 0) {
            console.error(`❌ Service account key is missing required fields: ${missingFields.join(', ')}`);
            process.exit(1);
        }

        // Ensure project ID matches
        if (serviceAccount.project_id !== process.env.FIREBASE_PROJECT_ID) {
            console.warn(`⚠️  Warning: Service account project_id (${serviceAccount.project_id}) doesn't match FIREBASE_PROJECT_ID (${process.env.FIREBASE_PROJECT_ID})`);
        }

        // Initialize Firebase Admin SDK
        const firebaseConfig = {
            credential: admin.credential.cert(serviceAccount),
            projectId: process.env.FIREBASE_PROJECT_ID,
        };

        // Add database URL if using Realtime Database
        if (process.env.FIREBASE_PROJECT_ID) {
            firebaseConfig.databaseURL = `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com`;
        }

        admin.initializeApp(firebaseConfig);
        
        console.log('✅ Firebase Admin SDK initialized successfully.');
        console.log(`📁 Project ID: ${process.env.FIREBASE_PROJECT_ID}`);
        console.log(`🔑 Service Account: ${serviceAccount.client_email}`);
        
    } catch (error) {
        console.error('❌ Error initializing Firebase Admin SDK:');
        console.error('   Message:', error.message);
        
        if (error.code) {
            console.error('   Code:', error.code);
        }
        
        console.error(`   Service account path: ${serviceAccountPath}`);
        console.error('\n🔧 Troubleshooting checklist:');
        console.error('   1. Ensure the serviceAccountKey.json file exists in utils/ directory');
        console.error('   2. Verify the JSON file is valid and not corrupted');
        console.error('   3. Check that FIREBASE_PROJECT_ID matches your Firebase project');
        console.error('   4. Ensure the service account has the necessary permissions');
        console.error('   5. Try regenerating the service account key from Firebase Console');
        
        process.exit(1);
    }
} else {
    console.log('🔄 Firebase Admin SDK already initialized.');
}

// Export Firebase services
const auth = admin.auth();
const db = admin.firestore();
const messaging = admin.messaging();

// Set Firestore settings for better performance
try {
    db.settings({
        ignoreUndefinedProperties: true,
        timestampsInSnapshots: true
    });
} catch (settingsError) {
    // Settings might already be configured
    console.log('ℹ️  Firestore settings already configured');
}

// Health check function
const healthCheck = async () => {
    try {
        // Test Firestore connection
        await db.collection('_health').doc('check').get();
        
        // Test FCM service
        await messaging.sendMulticast({
            tokens: ['dummy-token'],
            notification: { title: 'Test', body: 'Test' }
        }).catch(() => {}); // Expected to fail with dummy token
        
        return {
            status: 'healthy',
            firestore: 'connected',
            messaging: 'available',
            timestamp: new Date().toISOString()
        };
    } catch (error) {
        return {
            status: 'unhealthy',
            error: error.message,
            timestamp: new Date().toISOString()
        };
    }
};

module.exports = { 
    auth, 
    db, 
    messaging,
    admin,
    healthCheck
};

// =====================================
// Alternative initialization for production
// =====================================
// If you prefer to use environment variables instead of service account file:

/*
// utils/firebaseAdminEnv.js - Alternative approach using environment variables
const admin = require('firebase-admin');

if (!admin.apps.length) {
    try {
        // Initialize using environment variables
        admin.initializeApp({
            credential: admin.credential.cert({
                type: "service_account",
                project_id: process.env.FIREBASE_PROJECT_ID,
                private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
                private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
                client_email: process.env.FIREBASE_CLIENT_EMAIL,
                client_id: process.env.FIREBASE_CLIENT_ID,
                auth_uri: "https://accounts.google.com/o/oauth2/auth",
                token_uri: "https://oauth2.googleapis.com/token",
                auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
                client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
            }),
            projectId: process.env.FIREBASE_PROJECT_ID,
            databaseURL: `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com`
        });
        
        console.log('✅ Firebase Admin SDK initialized with environment variables');
    } catch (error) {
        console.error('❌ Firebase initialization failed:', error);
        process.exit(1);
    }
}

module.exports = {
    auth: admin.auth(),
    db: admin.firestore(),
    messaging: admin.messaging(),
    admin
};
*/