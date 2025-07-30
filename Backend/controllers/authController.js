// backend/controllers/authController.js

const { auth, db, admin } = require('../utils/firebaseAdmin'); // Import initialized Firebase Admin instances

// IMPORTANT: These roles MUST match the 'value' properties in your frontend's RNPickerSelect items.
const VALID_ROLES = ['consumer', 'collector']; 

/**
 * Handles user registration by setting custom claims and creating a Firestore profile.
 * Assumes the user has already been created in Firebase Auth by the frontend.
 */
const registerUser = async (req, res) => {
    // Frontend sends uid, username, email, and selected role
    const { uid, username, email, role } = req.body;

    // Basic validation of incoming data
    if (!uid || !email || !username) {
        return res.status(400).json({ message: 'UID, email, and username are required for registration.' });
    }
    if (role && !VALID_ROLES.includes(role)) {
        return res.status(400).json({ message: `Invalid role specified. Must be one of: ${VALID_ROLES.join(', ')}` });
    }

    try {
        // 1. Verify the UID exists in Firebase Auth
        // This ensures the user was successfully created by the client-side Firebase SDK.
        const userRecord = await auth.getUser(uid);
        const firebaseUid = userRecord.uid; // Should be the same as 'uid' from req.body

        // Set the user's role. Default to 'consumer' if role is not provided for some reason.
        const userSelectedRole = role || 'consumer'; 

        // 2. Set Firebase Custom Claims: Assign the role to the user's token.
        // This claim will be available in the user's ID token on subsequent logins.
        await auth.setCustomUserClaims(firebaseUid, { role: userSelectedRole });

        // 3. Create or update user profile in Firestore
        // This stores additional profile data not typically found in Firebase Auth directly.
        await db.collection('users').doc(firebaseUid).set({
            username: username,
            email: email, // Store email for easier lookups/display
            role: userSelectedRole,
            createdAt: admin.firestore.FieldValue.serverTimestamp(), // Firestore timestamp
            // Add additional role-specific fields
            isActive: true,
            profileComplete: true,
            // Role-specific initialization
            ...(userSelectedRole === 'collector' && {
                collectorProfile: {
                    collectorId: `COL-${new Date().getFullYear()}-${String(uid.slice(-3)).padStart(3, '0')}`,
                    serviceArea: null,
                    vehicleType: null,
                    availability: 'available',
                    rating: 0,
                    completedJobs: 0,
                    todayCollections: 0,
                    weeklyCollections: 0,
                    currentRoute: {
                        name: 'No active route',
                        remainingLocations: 0,
                        estimatedCompletion: 'N/A'
                    }
                }
            }),
            ...(userSelectedRole === 'consumer' && {
                consumerProfile: {
                    address: null,
                    preferredCollectionTime: null,
                    wasteTypes: [],
                    totalRequests: 0,
                    activeRequests: 0
                }
            })
        }, { merge: true }); // To avoid overwriting existing data if doc partially exists

        // Respond to the client with confirmation and user details
        res.status(201).json({
            message: 'User account created and profile set successfully.',
            user: {
                uid: firebaseUid,
                email: userRecord.email,
                // Use displayName from Firebase Auth if available, otherwise the username from request
                username: username,
                displayName: userRecord.displayName || username,
                role: userSelectedRole,
                isActive: true,
                profileComplete: true
            }
        });

    } catch (error) {
        console.error('Backend Registration Error:', error);
        let statusCode = 500;
        let errorMessage = 'Server error during user registration.';

        if (error.code === 'auth/user-not-found') {
            statusCode = 404;
            errorMessage = 'Firebase user not found. Registration process may have failed on client-side.';
        } else if (error.code === 'auth/invalid-uid') {
            statusCode = 400;
            errorMessage = 'Invalid User ID (UID) provided.';
        }
        
        res.status(statusCode).json({ message: errorMessage, details: error.message });
    }
};

/**
 * Handles user login verification by validating the Firebase ID token.
 * Fetches user claims and Firestore profile data to send back to the frontend.
 */
const loginUser = async (req, res) => {
    // Frontend sends the Firebase ID token in the request body
    const { idToken } = req.body; 

    if (!idToken) {
        return res.status(400).json({ message: 'Authentication token is required for login.' });
    }

    try {
        // 1. Verify the ID token using Firebase Admin SDK.
        // This decodes the token and checks its authenticity and expiration.
        const decodedToken = await auth.verifyIdToken(idToken);
        const firebaseUid = decodedToken.uid;

        // 2. Fetch the user record from Firebase Auth (contains email, displayName, etc.)
        const userRecord = await auth.getUser(firebaseUid);

        // 3. Fetch additional user profile data from Firestore
        const userProfileDoc = await db.collection('users').doc(firebaseUid).get();
        const userProfileData = userProfileDoc.exists ? userProfileDoc.data() : {};

        // 4. Determine the user's role:
        //    Prioritize custom claim from decoded token, fallback to Firestore profile, then default.
        const userRole = decodedToken.role || userProfileData.role || 'consumer';

        // 5. Update last login timestamp
        await db.collection('users').doc(firebaseUid).update({
            lastLoginAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Respond to the client with authenticated user details
        res.json({
            message: 'User authenticated successfully.',
            user: {
                uid: userRecord.uid,
                email: userRecord.email,
                username: userProfileData.username || userRecord.displayName || userRecord.email,
                // Combine display name logic: Firebase Auth displayName > Firestore username > email
                displayName: userRecord.displayName || userProfileData.username || userRecord.email,
                role: userRole,
                isActive: userProfileData.isActive !== undefined ? userProfileData.isActive : true,
                profileComplete: userProfileData.profileComplete || false,
                // Include role-specific data
                ...(userRole === 'collector' && {
                    collectorProfile: userProfileData.collectorProfile || {}
                }),
                ...(userRole === 'consumer' && {
                    consumerProfile: userProfileData.consumerProfile || {}
                }),
                // Ensure has_seen_modal is always sent, defaulting to false if not in Firestore
                ...userProfileData // Spread other profile fields from Firestore (e.g., createdAt)
            }
        });

    } catch (error) {
        console.error('Backend Login Error:', error);
        let statusCode = 500;
        let errorMessage = 'Server error during login verification.';

        // Handle specific Firebase Admin SDK errors for ID token verification
        if (error.code === 'auth/id-token-expired') {
            statusCode = 401;
            errorMessage = 'Authentication session expired. Please log in again.';
        } else if (error.code === 'auth/invalid-id-token' || error.code === 'auth/argument-error') {
            statusCode = 401;
            errorMessage = 'Invalid authentication token provided.';
        } else if (error.code === 'auth/user-not-found') {
            statusCode = 404;
            errorMessage = 'User associated with this token was not found.';
        }

        res.status(statusCode).json({ message: errorMessage, details: error.message });
    }
};

/**
 * Get user profile by UID (useful for role-based data fetching)
 */
const getUserProfile = async (req, res) => {
    const { uid } = req.params;
    
    if (!uid) {
        return res.status(400).json({ message: 'User ID is required.' });
    }

    try {
        // Verify the requester's token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Authorization token required.' });
        }

        const idToken = authHeader.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        
        // Users can only access their own profile unless they're admin
        if (decodedToken.uid !== uid && decodedToken.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied.' });
        }

        const userProfileDoc = await db.collection('users').doc(uid).get();
        
        if (!userProfileDoc.exists) {
            return res.status(404).json({ message: 'User profile not found.' });
        }

        const userProfileData = userProfileDoc.data();
        const userRecord = await auth.getUser(uid);

        res.json({
            user: {
                uid: userRecord.uid,
                email: userRecord.email,
                username: userProfileData.username,
                displayName: userRecord.displayName || userProfileData.username,
                role: userProfileData.role,
                isActive: userProfileData.isActive,
                profileComplete: userProfileData.profileComplete,
                createdAt: userProfileData.createdAt,
                lastLoginAt: userProfileData.lastLoginAt,
                // Include role-specific data
                ...(userProfileData.role === 'collector' && {
                    collectorProfile: userProfileData.collectorProfile
                }),
                ...(userProfileData.role === 'consumer' && {
                    consumerProfile: userProfileData.consumerProfile
                })
            }
        });

    } catch (error) {
        console.error('Get User Profile Error:', error);
        res.status(500).json({ message: 'Server error fetching user profile.' });
    }
};

/**
 * Update user profile (role-specific updates)
 */
const updateUserProfile = async (req, res) => {
    const { uid } = req.params;
    const updates = req.body;

    try {
        // Verify the requester's token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Authorization token required.' });
        }

        const idToken = authHeader.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        
        // Users can only update their own profile
        if (decodedToken.uid !== uid) {
            return res.status(403).json({ message: 'Access denied.' });
        }

        // Prevent role changes through this endpoint
        if (updates.role) {
            delete updates.role;
        }

        // Add update timestamp
        updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();

        await db.collection('users').doc(uid).update(updates);

        res.json({
            message: 'Profile updated successfully.',
            updates: updates
        });

    } catch (error) {
        console.error('Update User Profile Error:', error);
        res.status(500).json({ message: 'Server error updating user profile.' });
    }
};

/**
 * Update collector performance stats
 */
const updateCollectorStats = async (req, res) => {
    const { uid } = req.params;
    const { todayCollections, weeklyCollections, rating, completedJobs, availability } = req.body;

    try {
        // Verify the requester's token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Authorization token required.' });
        }

        const idToken = authHeader.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        
        // Only the collector themselves can update their stats
        if (decodedToken.uid !== uid || decodedToken.role !== 'collector') {
            return res.status(403).json({ message: 'Access denied. Only collectors can update their own stats.' });
        }

        const updates = {
            'collectorProfile.updatedAt': admin.firestore.FieldValue.serverTimestamp()
        };

        // Only update provided fields
        if (todayCollections !== undefined) updates['collectorProfile.todayCollections'] = todayCollections;
        if (weeklyCollections !== undefined) updates['collectorProfile.weeklyCollections'] = weeklyCollections;
        if (rating !== undefined) updates['collectorProfile.rating'] = rating;
        if (completedJobs !== undefined) updates['collectorProfile.completedJobs'] = completedJobs;
        if (availability !== undefined) updates['collectorProfile.availability'] = availability;

        await db.collection('users').doc(uid).update(updates);

        res.json({
            message: 'Collector stats updated successfully.',
            updates: updates
        });

    } catch (error) {
        console.error('Update Collector Stats Error:', error);
        res.status(500).json({ message: 'Server error updating collector stats.' });
    }
};

/**
 * Update collector's current route
 */
const updateCollectorRoute = async (req, res) => {
    const { uid } = req.params;
    const { routeName, remainingLocations, estimatedCompletion } = req.body;

    try {
        // Verify the requester's token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Authorization token required.' });
        }

        const idToken = authHeader.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        
        // Only the collector themselves can update their route
        if (decodedToken.uid !== uid || decodedToken.role !== 'collector') {
            return res.status(403).json({ message: 'Access denied. Only collectors can update their own route.' });
        }

        const routeUpdate = {
            'collectorProfile.currentRoute': {
                name: routeName || 'No active route',
                remainingLocations: remainingLocations || 0,
                estimatedCompletion: estimatedCompletion || 'N/A'
            },
            'collectorProfile.routeUpdatedAt': admin.firestore.FieldValue.serverTimestamp()
        };

        await db.collection('users').doc(uid).update(routeUpdate);

        res.json({
            message: 'Collector route updated successfully.',
            route: routeUpdate['collectorProfile.currentRoute']
        });

    } catch (error) {
        console.error('Update Collector Route Error:', error);
        res.status(500).json({ message: 'Server error updating collector route.' });
    }
};

/**
 * Complete a collection job (increment stats)
 */
const completeCollectionJob = async (req, res) => {
    const { uid } = req.params;

    try {
        // Verify the requester's token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Authorization token required.' });
        }

        const idToken = authHeader.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        
        // Only the collector themselves can complete jobs
        if (decodedToken.uid !== uid || decodedToken.role !== 'collector') {
            return res.status(403).json({ message: 'Access denied. Only collectors can complete their own jobs.' });
        }

        // Increment stats atomically
        await db.collection('users').doc(uid).update({
            'collectorProfile.todayCollections': admin.firestore.FieldValue.increment(1),
            'collectorProfile.weeklyCollections': admin.firestore.FieldValue.increment(1),
            'collectorProfile.completedJobs': admin.firestore.FieldValue.increment(1),
            'collectorProfile.lastJobCompletedAt': admin.firestore.FieldValue.serverTimestamp()
        });

        res.json({
            message: 'Collection job completed successfully.',
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Complete Collection Job Error:', error);
        res.status(500).json({ message: 'Server error completing collection job.' });
    }
};

/**
 * Reset daily stats (to be called by a scheduled function)
 */
const resetDailyStats = async (req, res) => {
    try {
        // This endpoint should be protected and only callable by admin or scheduled functions
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Authorization token required.' });
        }

        const idToken = authHeader.split('Bearer ')[1];
        const decodedToken = await auth.verifyIdToken(idToken);
        
        // Only admin can reset stats or this should be called by a cloud function
        if (decodedToken.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
        }

        // Get all collectors
        const collectorsSnapshot = await db.collection('users')
            .where('role', '==', 'collector')
            .get();

        const batch = db.batch();
        collectorsSnapshot.docs.forEach(doc => {
            batch.update(doc.ref, {
                'collectorProfile.todayCollections': 0,
                'collectorProfile.dailyStatsResetAt': admin.firestore.FieldValue.serverTimestamp()
            });
        });

        await batch.commit();

        res.json({
            message: `Daily stats reset for ${collectorsSnapshot.docs.length} collectors.`,
            resetCount: collectorsSnapshot.docs.length
        });

    } catch (error) {
        console.error('Reset Daily Stats Error:', error);
        res.status(500).json({ message: 'Server error resetting daily stats.' });
    }
};

module.exports = { 
    registerUser, 
    loginUser, 
    getUserProfile, 
    updateUserProfile,
    updateCollectorStats,
    updateCollectorRoute,
    completeCollectionJob,
    resetDailyStats
};