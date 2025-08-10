// AuthContext.js - FIXED VERSION with proper registration handling
import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';

// Create Auth Context
const AuthContext = createContext();

// Custom hook to use the AuthContext
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// AuthProvider Component
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitialLoad, setHasInitialLoad] = useState(false);

  // Storage keys
  const USER_DATA_KEY = '@user_data';
  const AUTH_TOKEN_KEY = '@auth_token';

 // Initialize Firebase auth listener with registration handling
  useEffect(() => {
    const unsubscribe = auth().onAuthStateChanged(async (firebaseUser) => {
      console.log('🔥 Firebase auth state changed:', firebaseUser?.uid, 'emailVerified:', firebaseUser?.emailVerified);
      
      if (firebaseUser) {
        if (firebaseUser.emailVerified) {
          // Only reload if this is a different user or first load
          if (!hasInitialLoad || !user || user.id !== firebaseUser.uid) {
            console.log('✅ User is verified, loading full user data');
            await loadUserFromFirestore(firebaseUser.uid);
            setHasInitialLoad(true);
          } else {
            console.log('✅ User already loaded, skipping reload');
            setIsLoading(false);
          }
        } else {
          console.log('⏳ User exists but email not verified yet');
          setUser(null);
          setIsAuthenticated(false);
          setIsLoading(false);
          setHasInitialLoad(true);
        }
      } else {
        console.log('👤 No Firebase user, signing out');
        await handleSignOut();
        setHasInitialLoad(true);
      }
    });

    return unsubscribe;
  }, []); 

  // Load user data from Firestore - ENHANCED ERROR HANDLING
  const loadUserFromFirestore = async (userId) => {
    try {
      setIsLoading(true);
      console.log('📊 Loading user from Firestore:', userId);
      
      const userDoc = await firestore()
        .collection('users')
        .doc(userId)
        .get();

      if (userDoc.exists) {
        const firestoreData = userDoc.data();
        console.log('📋 Firestore user data loaded:', {
          hasData: !!firestoreData,
          username: firestoreData?.username,
          email: firestoreData?.email,
          role: firestoreData?.role
        });

        // Enhanced field mapping with better fallbacks
        const completeUser = {
          // Primary identifiers
          id: userId,
          uid: userId,
          _id: userId,
          
          // Name fields with comprehensive fallbacks
          username: firestoreData.username || firestoreData.userName || firestoreData.name || firestoreData.displayName || 'User',
          name: firestoreData.name || firestoreData.username || firestoreData.displayName || 'User',
          displayName: firestoreData.displayName || firestoreData.username || firestoreData.name || firestoreData.userName || 'User',
          
          // Contact and profile info
          email: firestoreData.email || '',
          profileImage: firestoreData.profileImage || null,
          
          // User status and role
          role: firestoreData.role || 'consumer',
          isActive: firestoreData.isActive !== false, // Default to true
          profileComplete: firestoreData.profileComplete || false,
          
          // Timestamps
          createdAt: firestoreData.createdAt?.toDate?.()?.toISOString() || firestoreData.createdAt,
          lastLoginAt: firestoreData.lastLoginAt?.toDate?.()?.toISOString() || firestoreData.lastLoginAt,
          lastLogin: new Date().toISOString(),
          
          // Profile-specific data
          collectorProfile: firestoreData.collectorProfile || null,
          consumerProfile: firestoreData.consumerProfile || null,
          
          // Keep all other Firestore fields for compatibility
          ...firestoreData,
          
          // Ensure our processed fields take precedence
          id: userId,
          username: firestoreData.username || firestoreData.userName || firestoreData.name || firestoreData.displayName || 'User',
          email: firestoreData.email || '',
        };

        console.log('✅ Enhanced user object created:', {
          id: completeUser.id,
          username: completeUser.username,
          name: completeUser.name,
          email: completeUser.email,
          role: completeUser.role
        });

        // Save to AsyncStorage for offline access
        await saveUserToStorage(completeUser);
        
        // Update context state
        setUser(completeUser);
        setIsAuthenticated(true);
        
        // Update last login in Firestore
        await firestore()
          .collection('users')
          .doc(userId)
          .update({
            lastLoginAt: firestore.FieldValue.serverTimestamp(),
          });
          
      } else {
        console.log('❌ User document not found in Firestore for ID:', userId);
        console.log('🔄 Falling back to AsyncStorage...');
        await loadUserFromStorage();
      }
    } catch (error) {
      console.error('💥 Error loading user from Firestore:', error);
      console.log('🔄 Falling back to AsyncStorage...');
      await loadUserFromStorage();
    } finally {
      setIsLoading(false);
    }
  };

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await clearUserData();
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
      console.log('👋 User signed out');
    } catch (error) {
      console.error('💥 Error during sign out:', error);
      setIsLoading(false);
    }
  };

  // Load user data from AsyncStorage (fallback)
  const loadUserFromStorage = async () => {
    try {
      console.log('💾 Loading user from AsyncStorage (fallback)...');
      
      const [userData, authToken] = await Promise.all([
        AsyncStorage.getItem(USER_DATA_KEY),
        AsyncStorage.getItem(AUTH_TOKEN_KEY)
      ]);
      
      if (userData) {
        const parsedUser = JSON.parse(userData);
        
        // Validate user data structure
        if (parsedUser && (parsedUser.id || parsedUser._id || parsedUser.uid)) {
          setUser(parsedUser);
          setIsAuthenticated(true);
          console.log('✅ User loaded from AsyncStorage:', {
            id: parsedUser.id || parsedUser._id || parsedUser.uid,
            name: parsedUser.name,
            username: parsedUser.username,
            email: parsedUser.email,
            role: parsedUser.role
          });
        } else {
          console.log('❌ Invalid user data in storage, clearing...');
          await clearUserData();
        }
      } else {
        console.log('🔍 No user data found in AsyncStorage');
      }
    } catch (error) {
      console.error('💥 Error loading user from AsyncStorage:', error);
      await clearUserData();
    }
  };

  // Save user data to AsyncStorage
  const saveUserToStorage = async (userData, token = null) => {
    try {
      const savePromises = [
        AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(userData))
      ];
      
      if (token) {
        savePromises.push(AsyncStorage.setItem(AUTH_TOKEN_KEY, token));
      }
      
      await Promise.all(savePromises);
      console.log('💾 User saved to AsyncStorage');
    } catch (error) {
      console.error('💥 Error saving user to AsyncStorage:', error);
      throw new Error('Failed to save user data');
    }
  };

  // Clear user data from storage
  const clearUserData = async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem(USER_DATA_KEY),
        AsyncStorage.removeItem(AUTH_TOKEN_KEY)
      ]);
      console.log('🧹 User data cleared from storage');
    } catch (error) {
      console.error('💥 Error clearing user data:', error);
    }
  };

  // FIXED Login function - handles both direct calls and user data objects
  const login = async (emailOrUserData, password = null) => {
    try {      
      // Check if first parameter is user data object (from successful Firebase auth)
      if (typeof emailOrUserData === 'object' && emailOrUserData.id) {
        console.log('🔐 Direct login with user data object:', emailOrUserData);
        
        // This is a user data object, authenticate directly
        const userData = emailOrUserData;
        
        // Save to storage and update state
        await saveUserToStorage(userData);
        setUser(userData);
        setIsAuthenticated(true);
        
        console.log('✅ Direct login successful');
        return { success: true, user: userData };
      }
      
      // Traditional email/password login
      console.log('🔐 Attempting login with email:', emailOrUserData);
      
      // Sign in with Firebase Auth (this will trigger onAuthStateChanged)
     const userCredential = await auth().signInWithEmailAndPassword(emailOrUserData, password);
      
      console.log('✅ Firebase login successful');
      return { success: true };
      
    } catch (error) {
      console.error('💥 Error during login:', error);
      setIsLoading(false);
      return { success: false, error: error.message };
    }
  };

  // Register function (with Firebase Auth) - FIXED
  const register = async (userData) => {
    try {
      console.log('📝 Attempting registration with user data:', userData);
      setIsLoading(true);
      
      // Check if this is a backend registration call (after email verification)
      if (userData.uid) {
        console.log('🔄 Backend registration for verified user:', userData.uid);
        
        // Create Firestore document with complete user data
        const firestoreUserData = {
          email: userData.email,
          username: userData.username || userData.name || 'User',
          name: userData.name || userData.username || 'User',
          role: userData.role || 'consumer',
          isActive: true,
          profileComplete: false,
          createdAt: firestore.FieldValue.serverTimestamp(),
          lastLoginAt: firestore.FieldValue.serverTimestamp(),
          profileImage: null,
          
          // Add collector profile if role is collector
          ...(userData.role === 'collector' && {
            collectorProfile: {
              collectorId: `COL-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 3).toUpperCase()}`,
              availability: 'Available',
              rating: 0,
              completedJobs: 0,
              todayCollections: 0,
              weeklyCollections: 0,
              currentRoute: {
                name: 'No active route',
                remainingLocations: 0,
                estimatedCompletion: 'N/A'
              },
              serviceArea: null,
              vehicleType: null
            }
          })
        };

        // Save to Firestore
        await firestore()
          .collection('users')
          .doc(userData.uid)
          .set(firestoreUserData);

        console.log('✅ User registered successfully in Firestore');
        setIsLoading(false);
        return { success: true };
      }
      
      // Traditional registration with email/password (shouldn't be called from AuthForm anymore)
      console.log('⚠️ Traditional registration called - this should be handled in AuthForm');
      
      // Create Firebase Auth user
      const userCredential = await auth().createUserWithEmailAndPassword(
        userData.email, 
        userData.password
      );

      // Update display name
      if (userData.username || userData.name) {
        await userCredential.user.updateProfile({
          displayName: userData.username || userData.name
        });
      }

      console.log('✅ Firebase user created, awaiting email verification');
      setIsLoading(false);
      return { success: true, requiresVerification: true };
      
    } catch (error) {
      console.error('💥 Registration error:', error);
      setIsLoading(false);
      return { success: false, error: error.message };
    }
  };

  // Logout function
  const logout = async () => {
    try {
      console.log('👋 Logging out user:', user?.name);
      
      // Sign out from Firebase Auth (this will trigger onAuthStateChanged)
      await auth().signOut();
      
      console.log('✅ Logout successful');
      return { success: true };
    } catch (error) {
      console.error('💥 Error during logout:', error);
      return { success: false, error: error.message };
    }
  };

  // Update user function (updates both Firestore and local state)
  const updateUser = async (updateData) => {
    try {
      if (!user?.id) {
        throw new Error('No user is currently logged in');
      }
      
      console.log('🔄 Updating user with data:', updateData);
      
      // Update in Firestore
      await firestore()
        .collection('users')
        .doc(user.id)
        .update({
          ...updateData,
          lastLoginAt: firestore.FieldValue.serverTimestamp(),
        });

      // Update local state
      const updatedUser = { 
        ...user, 
        ...updateData,
        lastUpdated: new Date().toISOString()
      };
      
      // Save to AsyncStorage
      await saveUserToStorage(updatedUser);
      
      // Update state
      setUser(updatedUser);
      
      console.log('✅ User updated successfully');
      return { success: true, user: updatedUser };
    } catch (error) {
      console.error('💥 Error updating user:', error);
      return { success: false, error: error.message };
    }
  };

  // Refresh user data from Firestore
  const refreshUser = async () => {
    try {
      if (!user?.id) {
        throw new Error('No user is currently logged in');
      }
      
      console.log('🔄 Refreshing user data from Firestore');
      await loadUserFromFirestore(user.id);
      
      return { success: true };
    } catch (error) {
      console.error('💥 Error refreshing user:', error);
      return { success: false, error: error.message };
    }
  };

  // Check if user has specific role
  const hasRole = (role) => {
    return user?.role === role;
  };

  // Check if user has any of the specified roles
  const hasAnyRole = (roles) => {
    return roles.includes(user?.role);
  };

  // Get authentication token
  const getAuthToken = async () => {
    try {
      return await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    } catch (error) {
      console.error('💥 Error getting auth token:', error);
      return null;
    }
  };

  const getFirebaseToken = async () => {
    try {
      const currentUser = auth().currentUser;
      if (currentUser) {
        const token = await currentUser.getIdToken(true); // Force refresh
        console.log('🔑 Firebase token retrieved successfully');
        return token;
      } else {
        console.warn('⚠️ No authenticated user found');
        return null;
      }
    } catch (error) {
      console.error('💥 Error getting Firebase token:', error);
      return null;
    }
  };

  // Context value with all methods and state
  const contextValue = {
    // State
    user,
    isAuthenticated,
    isLoading,
    
    // Core authentication methods
    login,
    logout,
    register,
    updateUser,
    refreshUser,
    
    // Utility methods
    getUserId: () => user?.id || user?._id || user?.uid,
    getUserName: () => user?.name || user?.displayName || user?.username,
    getUserRole: () => user?.role || 'consumer',
    getUserEmail: () => user?.email,
    getAuthToken,
    getFirebaseToken,
    hasRole,
    hasAnyRole,
    
    // User info getters with fallbacks
    getDisplayName: () => {
      return user?.displayName || user?.name || user?.username || 'User';
    },
    
    // Enhanced user info getter
    getUserInfo: () => {
      if (!user) return null;
      
      return {
        id: user.id || user.uid || user._id,
        username: user.username || user.displayName || user.name || 'User',
        email: user.email || '',
        role: user.role || 'consumer',
        profileImage: user.profileImage || null,
        displayName: user.displayName || user.username || user.name || 'User',
        profileComplete: user.profileComplete || false,
        isActive: user.isActive !== false, // Default to true unless explicitly false
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt
      };
    },

    // Method to ensure user data consistency
    validateAndSyncUser: async () => {
      try {
        if (!user?.id) return { success: false, error: 'No user logged in' };
        
        console.log('🔍 Validating and syncing user data...');
        
        // Refresh from Firestore to get latest data
        const result = await refreshUser();
        
        if (result.success) {
          console.log('✅ User data synced successfully');
          return { success: true, user: user };
        } else {
          console.error('❌ Failed to sync user data:', result.error);
          return { success: false, error: result.error };
        }
      } catch (error) {
        console.error('💥 Error validating user data:', error);
        return { success: false, error: error.message };
      }
    },
    
    getInitials: () => {
      const name = user?.name || user?.displayName || user?.username;
      if (!name) return 'U';
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    },
    
    isConsumer: () => (user?.role || 'consumer') === 'consumer',
    isCollector: () => user?.role === 'collector',
    isAdmin: () => user?.role === 'admin',
    
    // User status
    isNewUser: () => user?.isNewUser === true,
    getCreatedAt: () => user?.createdAt,
    getLastLogin: () => user?.lastLogin,
    getLastUpdated: () => user?.lastUpdated,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;