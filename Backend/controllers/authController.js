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
        }, { merge: true }); // To avoid overwriting existing data if doc partially exists

        // Respond to the client with confirmation and user details
        res.status(201).json({
            message: 'User account created and profile set successfully.',
            user: {
                uid: firebaseUid,
                email: userRecord.email,
                // Use displayName from Firebase Auth if available, otherwise the username from request
                displayName: userRecord.displayName || username,
                role: userSelectedRole,
                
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


module.exports = { registerUser,loginUser}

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

        // Respond to the client with authenticated user details
        res.json({
            message: 'User authenticated successfully.',
            user: {
                uid: userRecord.uid,
                email: userRecord.email,
                // Combine display name logic: Firebase Auth displayName > Firestore username > email
                displayName: userRecord.displayName || userProfileData.username || userRecord.email,
                role: userRole,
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

module.exports = { registerUser, loginUser };
