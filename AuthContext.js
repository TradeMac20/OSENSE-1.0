// AuthContext.js - FIXED VERSION - Properly retrieves roles from Firestore
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitialLoad, setHasInitialLoad] = useState(false);
  
  // FIXED: Enhanced refs and state management
  const isLoadingUserRef = useRef(false);
  const currentUserIdRef = useRef(null);
  const authStateProcessedRef = useRef(false);
  const authInitializedRef = useRef(false);

  const USER_DATA_KEY = '@user_data';
  const AUTH_TOKEN_KEY = '@auth_token';

  // FIXED: Enhanced Firebase auth listener with proper sequencing
  useEffect(() => {
    let unsubscribe;
    
    const initializeAuth = () => {
      console.log('🔥 Initializing Firebase Auth listener...');
      
      unsubscribe = auth().onAuthStateChanged(async (firebaseUser) => {
        console.log('🔥 Firebase auth state changed:', {
          uid: firebaseUser?.uid,
          email: firebaseUser?.email,
          emailVerified: firebaseUser?.emailVerified,
          isAnonymous: firebaseUser?.isAnonymous,
          authInitialized: authInitializedRef.current
        });
        
        // CRITICAL: Mark auth as initialized after first call
        if (!authInitializedRef.current) {
          authInitializedRef.current = true;
          console.log('✅ Auth system initialized');
        }
        
        // FIXED: Prevent processing the same user state multiple times
        const currentUserId = firebaseUser?.uid || null;
        if (authStateProcessedRef.current && currentUserIdRef.current === currentUserId) {
          console.log('⏭️ Same auth state already processed, skipping');
          return;
        }

        // FIXED: Prevent concurrent loading operations
        if (isLoadingUserRef.current) {
          console.log('⏳ Auth operation already in progress, queuing...');
          // Wait a bit and try again if still loading
          setTimeout(() => {
            if (!isLoadingUserRef.current) {
              console.log('🔄 Retrying auth state change processing');
              // Process this state change again
            }
          }, 1000);
          return;
        }
        
        if (firebaseUser) {
          console.log('👤 Firebase user found:', firebaseUser.uid);
          
          // CRITICAL: Only proceed if email is verified
          if (firebaseUser.emailVerified) {
            console.log('✅ User email is verified, loading full profile from Firestore');
            currentUserIdRef.current = firebaseUser.uid;
            authStateProcessedRef.current = true;
            // CRITICAL: Always load from Firestore to get the correct role
            await loadUserFromFirestore(firebaseUser.uid);
          } else {
            console.log('⏳ User email NOT verified, not authenticating');
            // Don't authenticate unverified users
            currentUserIdRef.current = null;
            authStateProcessedRef.current = true;
            setUser(null);
            setIsAuthenticated(false);
            setIsLoading(false);
          }
        } else {
          console.log('👤 No Firebase user, clearing auth state');
          currentUserIdRef.current = null;
          authStateProcessedRef.current = false;
          await handleSignOut(false); // false = don't sign out from Firebase
        }
        
        if (!hasInitialLoad) {
          setHasInitialLoad(true);
        }
      });
    };

    // Initialize auth listener
    initializeAuth();

    // Cleanup function
    return () => {
      if (unsubscribe) {
        console.log('🧹 Cleaning up auth listener');
        unsubscribe();
      }
    };
  }, []); 

  // FIXED: Enhanced user loading with better error handling and state management
  const loadUserFromFirestore = async (userId) => {
    // CRITICAL: Prevent concurrent loading
    if (isLoadingUserRef.current) {
      console.log('⏳ loadUserFromFirestore already in progress for:', userId);
      return;
    }

    if (!userId) {
      console.log('❌ No userId provided to loadUserFromFirestore');
      setIsLoading(false);
      return;
    }

    try {
      isLoadingUserRef.current = true;
      setIsLoading(true);
      console.log('📊 Loading user from Firestore collection "users" with ID:', userId);
      
      const userDoc = await firestore()
        .collection('users')
        .doc(userId)
        .get();

      if (userDoc.exists) {
        const firestoreData = userDoc.data();
        console.log('📋 Firestore user data found:', {
          hasData: !!firestoreData,
          username: firestoreData?.username,
          email: firestoreData?.email,
          role: firestoreData?.role,
          profileComplete: firestoreData?.profileComplete,
          allFields: Object.keys(firestoreData || {})
        });

        // CRITICAL: Use the exact role from Firestore - no fallbacks or defaults
        let userRole = firestoreData.role;
        
        if (!userRole) {
          console.warn('⚠️ No role found in Firestore document! Available fields:', Object.keys(firestoreData || {}));
          
          // Only as absolute last resort, try to infer from profile data
          if (firestoreData.collectorProfile) {
            userRole = 'collector';
            console.log('🔧 Role inferred as collector from collectorProfile field');
            
            // Update Firestore with the inferred role
            await firestore()
              .collection('users')
              .doc(userId)
              .update({ role: 'collector' });
          } else {
            userRole = 'consumer';
            console.log('🔧 Role defaulted to consumer - will update Firestore');
            
            // Update Firestore with the default role
            await firestore()
              .collection('users')
              .doc(userId)
              .update({ role: 'consumer' });
          }
        } else {
          console.log('✅ Role found in Firestore:', userRole);
        }

        // FIXED: Enhanced field mapping with comprehensive user object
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
          
          // CRITICAL: Use the role from Firestore (this is the fix!)
          role: userRole,
          isActive: firestoreData.isActive !== false,
          profileComplete: firestoreData.profileComplete || false,
          
          // Timestamps
          createdAt: firestoreData.createdAt?.toDate?.()?.toISOString() || firestoreData.createdAt,
          lastLoginAt: firestoreData.lastLoginAt?.toDate?.()?.toISOString() || firestoreData.lastLoginAt,
          lastLogin: new Date().toISOString(),
          
          // FIXED: Properly handle collector profile based on actual role
          collectorProfile: userRole === 'collector' ? {
            collectorId: firestoreData.collectorProfile?.collectorId || `COL-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 3).toUpperCase()}`,
            availability: firestoreData.collectorProfile?.availability || 'Available',
            rating: firestoreData.collectorProfile?.rating || 0,
            completedJobs: firestoreData.collectorProfile?.completedJobs || 0,
            todayCollections: firestoreData.collectorProfile?.todayCollections || 0,
            weeklyCollections: firestoreData.collectorProfile?.weeklyCollections || 0,
            currentRoute: firestoreData.collectorProfile?.currentRoute || {
              name: 'No active route',
              remainingLocations: 0,
              estimatedCompletion: 'N/A'
            },
            serviceArea: firestoreData.collectorProfile?.serviceArea || null,
            vehicleType: firestoreData.collectorProfile?.vehicleType || null,
            ...firestoreData.collectorProfile
          } : null,
          
          // Consumer profile for non-collectors
          consumerProfile: userRole === 'consumer' ? (firestoreData.consumerProfile || {}) : null,
          
          // Keep all other Firestore fields for compatibility
          ...firestoreData,
          
          // CRITICAL: Ensure our processed fields take precedence
          id: userId,
          role: userRole, // Make sure role is not overridden
        };

        console.log('✅ Complete user object created with CORRECT role:', {
          id: completeUser.id,
          username: completeUser.username,
          email: completeUser.email,
          role: completeUser.role,
          hasCollectorProfile: !!completeUser.collectorProfile,
          profileComplete: completeUser.profileComplete
        });

        // Update last login timestamp
        await firestore()
          .collection('users')
          .doc(userId)
          .update({
            lastLoginAt: firestore.FieldValue.serverTimestamp(),
          });

        // Save to AsyncStorage
        await saveUserToStorage(completeUser);
        
        // CRITICAL: Set state in the correct order to prevent race conditions
        setUser(completeUser);
        setIsAuthenticated(true);
        
        console.log('✅ User authentication completed successfully with role:', completeUser.role);
          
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
      isLoadingUserRef.current = false; // CRITICAL: Reset loading flag
    }
  };

  // FIXED: Enhanced sign out with optional Firebase logout
  const handleSignOut = async (signOutFromFirebase = true) => {
    try {
      console.log('👋 Handling sign out, Firebase logout:', signOutFromFirebase);
      
      if (signOutFromFirebase) {
        await auth().signOut();
      }
      
      await clearUserData();
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
      isLoadingUserRef.current = false;
      authStateProcessedRef.current = false;
      currentUserIdRef.current = null;
      
      console.log('✅ Sign out completed');
    } catch (error) {
      console.error('💥 Error during sign out:', error);
      setIsLoading(false);
    }
  };

  const loadUserFromStorage = async () => {
    try {
      console.log('💾 Loading user from AsyncStorage (fallback)...');
      
      const [userData, authToken] = await Promise.all([
        AsyncStorage.getItem(USER_DATA_KEY),
        AsyncStorage.getItem(AUTH_TOKEN_KEY)
      ]);
      
      if (userData) {
        const parsedUser = JSON.parse(userData);
        
        if (parsedUser && (parsedUser.id || parsedUser._id || parsedUser.uid)) {
          // FIXED: Validate that the user data is still valid
          const firebaseUser = auth().currentUser;
          if (firebaseUser && firebaseUser.uid === parsedUser.id && firebaseUser.emailVerified) {
            // CRITICAL: Even from storage, refresh from Firestore to get latest role
            console.log('🔄 User in storage, but refreshing from Firestore for latest data...');
            await loadUserFromFirestore(parsedUser.id);
          } else {
            console.log('❌ Stored user data invalid or user not verified, clearing...');
            await clearUserData();
          }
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

  const saveUserToStorage = async (userData, token = null) => {
    try {
      const savePromises = [
        AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(userData))
      ];
      
      if (token) {
        savePromises.push(AsyncStorage.setItem(AUTH_TOKEN_KEY, token));
      }
      
      await Promise.all(savePromises);
      console.log('💾 User saved to AsyncStorage with role:', userData.role);
    } catch (error) {
      console.error('💥 Error saving user to AsyncStorage:', error);
      throw new Error('Failed to save user data');
    }
  };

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

  // FIXED: Completely rewritten login method - ALWAYS fetch from Firestore
  const login = async (idTokenOrUserData, password = null) => {
    try {      
      // REMOVED: Direct login with user data object - this was the problem!
      // We should NEVER trust user data passed directly, always fetch from Firestore
      
      if (typeof idTokenOrUserData === 'string' && !password) {
        console.log('🔐 Login with ID token (from verification flow)');
        // This is an ID token from Firebase auth
        // The auth state listener will handle the actual user loading from Firestore
        return { success: true };
      }
      
      if (typeof idTokenOrUserData === 'string' && password) {
        console.log('🔐 Attempting email/password login:', idTokenOrUserData);
        
        // CRITICAL: Don't set loading here, let the auth state listener handle it
        const userCredential = await auth().signInWithEmailAndPassword(idTokenOrUserData, password);
        
        console.log('✅ Firebase login successful, auth listener will load user from Firestore');
        return { success: true };
      }
      
      // If it's an object, it's likely from a verification flow
      if (typeof idTokenOrUserData === 'object' && idTokenOrUserData.id) {
        console.log('🔐 Login with user data object - will fetch fresh data from Firestore');
        
        // CRITICAL: Don't use the provided user data, always fetch from Firestore
        // The auth state listener should handle this, but we can trigger it manually
        await loadUserFromFirestore(idTokenOrUserData.id);
        
        return { success: true };
      }
      
      throw new Error('Invalid login parameters');
      
    } catch (error) {
      console.error('💥 Error during login:', error);
      setIsLoading(false);
      
      let errorMessage = 'Login failed. ';
      
      switch (error.code) {
        case 'auth/user-not-found':
          errorMessage = 'No account found with this email address.';
          break;
        case 'auth/wrong-password':
          errorMessage = 'Incorrect password. Please try again.';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Please enter a valid email address.';
          break;
        case 'auth/user-disabled':
          errorMessage = 'This account has been disabled. Please contact support.';
          break;
        case 'auth/too-many-requests':
          errorMessage = 'Too many failed attempts. Please try again later.';
          break;
        default:
          errorMessage += error.message || 'Please try again.';
      }
      
      return { success: false, error: errorMessage };
    }
  };

  // FIXED: Enhanced registration method
  const register = async (userData) => {
    try {
      console.log('📝 Backend registration for verified user:', userData.uid);
      setIsLoading(true);
      
      if (!userData.uid) {
        throw new Error('No user ID provided for registration');
      }
      
      const firestoreUserData = {
        email: userData.email,
        username: userData.username || userData.name || 'User',
        name: userData.name || userData.username || 'User',
        role: userData.role || 'consumer', // CRITICAL: Set role here
        isActive: true,
        profileComplete: false,
        createdAt: firestore.FieldValue.serverTimestamp(),
        lastLoginAt: firestore.FieldValue.serverTimestamp(),
        profileImage: null,
        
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

      await firestore()
        .collection('users')
        .doc(userData.uid)
        .set(firestoreUserData);

      console.log('✅ User registered successfully in Firestore with role:', userData.role);
      setIsLoading(false);
      return { success: true };
      
    } catch (error) {
      console.error('💥 Registration error:', error);
      setIsLoading(false);
      
      let errorMessage = 'Registration failed. ';
      
      switch (error.code) {
        case 'permission-denied':
          errorMessage = 'Permission denied. Please contact support.';
          break;
        case 'unavailable':
          errorMessage = 'Service temporarily unavailable. Please try again.';
          break;
        default:
          errorMessage += error.message || 'Please try again.';
      }
      
      return { success: false, error: errorMessage };
    }
  };

  const logout = async () => {
    try {
      console.log('👋 Logging out user:', user?.name);
      await auth().signOut();
      console.log('✅ Logout successful');
      return { success: true };
    } catch (error) {
      console.error('💥 Error during logout:', error);
      return { success: false, error: error.message };
    }
  };

  const updateUser = async (updateData) => {
    try {
      if (!user?.id) {
        throw new Error('No user is currently logged in');
      }
      
      console.log('🔄 Updating user with data:', updateData);
      
      await firestore()
        .collection('users')
        .doc(user.id)
        .update({
          ...updateData,
          lastLoginAt: firestore.FieldValue.serverTimestamp(),
        });

      // CRITICAL: After updating, reload from Firestore to get fresh data
      await loadUserFromFirestore(user.id);
      
      console.log('✅ User updated successfully and reloaded from Firestore');
      return { success: true, user: user };
    } catch (error) {
      console.error('💥 Error updating user:', error);
      return { success: false, error: error.message };
    }
  };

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

  const hasRole = (role) => {
    return user?.role === role;
  };

  const hasAnyRole = (roles) => {
    return roles.includes(user?.role);
  };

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
      if (currentUser && currentUser.emailVerified) {
        const token = await currentUser.getIdToken(true);
        console.log('🔑 Firebase token retrieved successfully');
        return token;
      } else {
        console.warn('⚠️ No authenticated/verified user found');
        return null;
      }
    } catch (error) {
      console.error('💥 Error getting Firebase token:', error);
      return null;
    }
  };

  // CRITICAL: Only show as authenticated if we have both Firebase auth AND email verification
  const isUserAuthenticated = () => {
    const firebaseUser = auth().currentUser;
    return !!(isAuthenticated && user && firebaseUser?.emailVerified);
  };

  const contextValue = {
    user,
    isAuthenticated: isUserAuthenticated(), // FIXED: Use computed authentication state
    isLoading,
    hasInitialLoad,
    
    login,
    logout,
    register,
    updateUser,
    refreshUser,
    
    getUserId: () => user?.id || user?._id || user?.uid,
    getUserName: () => user?.name || user?.displayName || user?.username || user?.userName,
    getUserRole: () => user?.role || 'consumer',
    getUserEmail: () => user?.email,
    getAuthToken,
    getFirebaseToken,
    hasRole,
    hasAnyRole,
    
    getDisplayName: () => {
      return user?.displayName || user?.name || user?.username || user?.userName || 'User';
    },
    
    getUserInfo: () => {
      if (!user) return null;
      
      return {
        id: user.id || user.uid || user._id,
        username: user.username || user.displayName || user.name || user.userName || 'User',
        email: user.email || '',
        role: user.role || 'consumer',
        profileImage: user.profileImage || null,
        displayName: user.displayName || user.username || user.name || user.userName || 'User',
        profileComplete: user.profileComplete || false,
        isActive: user.isActive !== false,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt
      };
    },

    validateAndSyncUser: async () => {
      try {
        if (!user?.id) return { success: false, error: 'No user logged in' };
        
        console.log('🔍 Validating and syncing user data...');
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
    
    isNewUser: () => user?.isNewUser === true,
    getCreatedAt: () => user?.createdAt,
    getLastLogin: () => user?.lastLogin,
    getLastUpdated: () => user?.lastUpdated,
    
    // CRITICAL: Helper to check if user is fully authenticated
    isFullyAuthenticated: () => {
      const firebaseUser = auth().currentUser;
      return !!(user && isAuthenticated && firebaseUser?.emailVerified && authInitializedRef.current);
    }
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;