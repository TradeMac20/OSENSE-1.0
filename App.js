// App.js - FIXED VERSION - Prevents double bin loading
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { 
  View, 
  StatusBar, 
  StyleSheet, 
  Text, 
  SafeAreaView, 
  ActivityIndicator, 
  TouchableOpacity, 
  Alert 
} from 'react-native';
import AuthForm from './F_components/Forms/AuthForm';
import './F_components/firebase';
import { auth } from './F_components/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import HomeScreen from './F_components/Users/homeScreen';
import GuestHome from './F_components/Guests/guestHome';
import CollectorHomeScreen from './F_components/Collectors/coltHome';
import { AuthProvider, useAuth } from './AuthContext';
import { BinProvider, useBins } from './BinContext';
import { removeSpecificKeys } from './clearCache';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const AuthenticatedApp = () => {
  const { user, getUserRole, logout, updateUser } = useAuth();
  const { initializeData, isLoading: binsLoading } = useBins();
  const [isInitializing, setIsInitializing] = useState(false);
  const [initError, setInitError] = useState(null);
  
  // FIXED: Add refs to prevent double initialization
  const isInitializingRef = useRef(false);
  const lastInitializedUserRef = useRef(null);
  const hasInitializedRef = useRef(false);


  // FIXED: Stable initialization function with better controls
  const initializeBinData = useCallback(async (forceInit = false) => {
    if (!user) {
      console.log('⏭️ No user available for bin initialization');
      return;
    }

    const userId = user.id || user._id || user.uid;
    const userName = user.name || user.displayName || user.username;
    const userRole = user.role || 'consumer';

    // FIXED: Prevent duplicate initialization for the same user
    if (!forceInit) {
      if (isInitializingRef.current) {
        console.log('⏳ Bin initialization already in progress, skipping');
        return;
      }

      if (hasInitializedRef.current && lastInitializedUserRef.current === userId) {
        console.log('✅ Bins already initialized for this user, skipping');
        return;
      }
    }

    try {
      isInitializingRef.current = true;
      setIsInitializing(true);
      setInitError(null);
      
      console.log('🗂️ Initializing bin data for user:', { 
        userId, 
        userName, 
        userRole,
        force: forceInit
      });
      
      if (!userId || !userName) {
        throw new Error('User ID and username are required for bin initialization');
      }
      
      await initializeData(userRole, userId, userName);
      
      // FIXED: Mark as initialized for this user
      lastInitializedUserRef.current = userId;
      hasInitializedRef.current = true;
      
      console.log('✅ Bin data initialization completed successfully');
    } catch (error) {
      console.error('💥 Error initializing bin data:', error);
      setInitError(error.message);
      hasInitializedRef.current = false; // Allow retry
    } finally {
      setIsInitializing(false);
      isInitializingRef.current = false;
    }
  }, []); // Empty dependency array - we get all values as parameters

  // FIXED: Only initialize when user changes or becomes available
  useEffect(() => {
    if (user) {
      const currentUserId = user.id || user._id || user.uid;
      
      // Only initialize if this is a new user or first time
      if (currentUserId && currentUserId !== lastInitializedUserRef.current) {
        console.log('👤 New user detected, initializing bins:', currentUserId);
        initializeBinData(false);
      } else if (currentUserId && !hasInitializedRef.current) {
        console.log('🔄 User available but not initialized, initializing bins');
        initializeBinData(false);
      }
    } else {
      // Reset when user logs out
      lastInitializedUserRef.current = null;
      hasInitializedRef.current = false;
      isInitializingRef.current = false;
      setIsInitializing(false);
      setInitError(null);
    }
  }, [user?.id, user?.role]); // FIXED: Only depend on user ID and role

  const handleLogout = async () => {
    Alert.alert(
      'Confirm Logout',
      'You will be required to login with your credentials the next time you use the application.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Okay', 
          style: 'destructive',
          onPress: async () => {
            try {
              // FIXED: Reset initialization state on logout
              lastInitializedUserRef.current = null;
              hasInitializedRef.current = false;
              isInitializingRef.current = false;
              
              await logout();
              console.log('✅ User logged out successfully');
            } catch (error) {
              console.error('💥 Error during logout:', error);
              Alert.alert('Logout Error', 'Failed to logout. Please try again.');
            }
          }
        }
      ]
    );
  };

  const handleRetryInit = async () => {
    console.log('🔄 Retrying bin initialization...');
    setInitError(null);
    hasInitializedRef.current = false; // Allow retry
    await initializeBinData(true); // Force initialization
  };

  const handleRoleSelection = () => {
    Alert.alert(
      'Select Your Role',
      'Please choose your account type:',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Consumer', 
          onPress: async () => {
            try {
              await updateUser({ role: 'consumer' });
              hasInitializedRef.current = false; // Re-initialize with new role
              Alert.alert('Success', 'Your role has been updated to Consumer');
            } catch (error) {
              Alert.alert('Error', 'Failed to update role. Please try again.');
            }
          }
        },
        { 
          text: 'Collector', 
          onPress: async () => {
            try {
              await updateUser({ role: 'collector' });
              hasInitializedRef.current = false; // Re-initialize with new role
              Alert.alert('Success', 'Your role has been updated to Collector');
            } catch (error) {
              Alert.alert('Error', 'Failed to update role. Please try again.');
            }
          }
        }
      ]
    );
  };

  // Show error if initialization failed
  if (initError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Initialization Error</Text>
        <Text style={styles.errorText}>{initError}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRetryInit}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // FIXED: Show loading while initializing OR bins are loading
  if (isInitializing || binsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00C853" />
        <Text style={styles.loadingText}>
          {isInitializing ? 'Setting up your data...' : 'Loading bins...'}
        </Text>
        <Text style={styles.loadingSubText}>
          {user?.role === 'collector' ? 'Preparing collector dashboard' : 'Preparing your bins'}
        </Text>
      </View>
    );
  }

  // Get user role and validate
  const userRole = getUserRole();
  
  console.log('🏠 Rendering app for user role:', userRole, 'User ID:', user?.id);
  
  // Enhanced role validation
  if (!userRole || !['consumer', 'collector'].includes(userRole)) {
    console.warn('⚠️ Invalid or missing user role:', userRole, 'User data:', user);
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>🔧</Text>
        <Text style={styles.errorTitle}>Account Setup Required</Text>
        <Text style={styles.errorText}>
          We need to set up your account type to continue.
        </Text>
        <Text style={styles.errorDetails}>
          Current role: "{userRole || 'undefined'}"
        </Text>
        <Text style={styles.roleDescription}>
          • Consumer: Register and manage your bins{'\n'}
          • Collector: Collect waste from registered bins
        </Text>
        <TouchableOpacity style={styles.updateRoleButton} onPress={handleRoleSelection}>
          <Text style={styles.updateRoleButtonText}>Select Role</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Role-based navigation with error boundaries
  try {
    switch (userRole) {
      case 'consumer':
        console.log('🏠 Rendering Consumer HomeScreen');
        return (
          <ErrorBoundary fallback={<ErrorFallback onLogout={handleLogout} role="Consumer" />}>
            <HomeScreen onLogout={logout} userData={user} />
          </ErrorBoundary>
        );
      case 'collector':
        console.log('🚛 Rendering Collector HomeScreen');
        return (
          <ErrorBoundary fallback={<ErrorFallback onLogout={handleLogout} role="Collector" />}>
            <CollectorHomeScreen onLogout={logout} userData={user} />
          </ErrorBoundary>
        );
      default:
        return (
          <View style={styles.errorContainer}>
            <Text style={styles.errorIcon}>❓</Text>
            <Text style={styles.errorTitle}>Unknown Role</Text>
            <Text style={styles.errorText}>Role: {userRole}</Text>
            <TouchableOpacity style={styles.updateRoleButton} onPress={handleRoleSelection}>
              <Text style={styles.updateRoleButtonText}>Update Role</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Text style={styles.logoutButtonText}>Logout</Text>
            </TouchableOpacity>
          </View>
        );
    }
  } catch (error) {
    console.error('💥 Error in role-based navigation:', error);
    return <ErrorFallback onLogout={handleLogout} error={error.message} />;
  }
};

// Error Boundary Component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('💥 Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || <Text>Something went wrong.</Text>;
    }

    return this.props.children;
  }
}

// Error Fallback Component
const ErrorFallback = ({ onLogout, role, error }) => (
  <View style={styles.errorContainer}>
    <Text style={styles.errorIcon}>💥</Text>
    <Text style={styles.errorTitle}>App Error</Text>
    <Text style={styles.errorText}>
      {error || `There was an error loading the ${role || ''} screen.`}
    </Text>
    <TouchableOpacity 
      style={styles.retryButton} 
      onPress={() => {
        // Force app restart by reloading
        if (typeof window !== 'undefined' && window.location) {
          window.location.reload();
        }
      }}
    >
      <Text style={styles.retryButtonText}>Restart App</Text>
    </TouchableOpacity>
    <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
      <Text style={styles.logoutButtonText}>Logout</Text>
    </TouchableOpacity>
  </View>
);

const AuthWrapper = () => {
  const { 
    user, 
    isAuthenticated, 
    isLoading, 
    hasInitialLoad,
    getUserRole,
    isFullyAuthenticated,
    logout 
  } = useAuth();
  
  const [authScreen, setAuthScreen] = useState('login');
  const [showGuestHome, setShowGuestHome] = useState(false);

  // CRITICAL: Enhanced authentication state logging
  useEffect(() => {
    console.log('🔍 AuthWrapper state:', {
      hasUser: !!user,
      isAuthenticated,
      isLoading,
      hasInitialLoad,
      userRole: getUserRole(),
      isFullyAuthenticated: isFullyAuthenticated(),
      showGuestHome
    });
  }, [user, isAuthenticated, isLoading, hasInitialLoad, showGuestHome]);

  // FIXED: Handle logout properly
  const handleLogout = useCallback(async () => {
    try {
      console.log('🚪 Handling logout...');
      setShowGuestHome(false);
      setAuthScreen('login');
      await logout();
    } catch (error) {
      console.error('💥 Logout error:', error);
    }
  }, [logout]);

  // FIXED: Handle authentication state submission
  const handleAuthSubmit = useCallback((userData) => {
    console.log('✅ Authentication successful:', {
      id: userData.id,
      email: userData.email,
      role: userData.role,
      username: userData.username
    });
    
    setShowGuestHome(false);
    // The AuthProvider will handle the state update
  }, []);

  // FIXED: Toggle between login and register
  const toggleAuthScreen = useCallback(() => {
    setAuthScreen(prev => prev === 'login' ? 'register' : 'login');
  }, []);

  // FIXED: Handle guest mode
  const handleShowGuestHome = useCallback(() => {
    console.log('👤 Switching to guest mode');
    setShowGuestHome(true);
  }, []);

  // CRITICAL: Show loading state while auth is initializing
  if (isLoading || !hasInitialLoad) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00C853" />
        <Text style={styles.loadingText}>Loading OSense...</Text>
        <Text style={styles.loadingSubText}>Initializing your experience</Text>
      </View>
    );
  }

  // CRITICAL: Show guest home if requested
  if (showGuestHome) {
    return (
      <GuestHome 
        onLogout={handleLogout}
        isGuest={true}
      />
    );
  }

  // CRITICAL: Only show authenticated screens if user is FULLY authenticated
  if (isFullyAuthenticated()) {
  console.log('🏠 User fully authenticated, rendering AuthenticatedApp');
  return <AuthenticatedApp />;
}

  // CRITICAL: Show auth form for non-authenticated users
  console.log('🔐 Showing authentication form, screen:', authScreen);
  return (
    <AuthForm
      type={authScreen}
      onSubmit={handleAuthSubmit}
      toggleScreen={toggleAuthScreen}
      onShowGuestHome={handleShowGuestHome}
    />
  );
};

// Main App Component
const App = () => {
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('🚀 App starting up...');
        // await removeSpecificKeys(['seenModal'])        
        setAppReady(true);
      } catch (error) {
        console.error('💥 Error initializing app:', error);
        setAppReady(true); // Continue even if initialization fails
      }
    };

    initializeApp();
  }, []);

  useEffect(() => {
      // Listen for authentication state changes
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          console.log('✅ User authenticated:', user.uid);
          // User is signed in, FCM can now work
        } else {
          console.log('❌ User not authenticated');
          // User is signed out
        }
      });
  
      return unsubscribe; // Cleanup subscription
    }, []);

  // Show splash screen while app is initializing
  if (!appReady) {
    return (
      <View style={styles.splashContainer}>
        <ActivityIndicator size="large" color="#00C853" />
        <Text style={styles.splashText}>OSense</Text>
        <Text style={styles.splashSubText}>Smart Waste Management Solutions</Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary fallback={<ErrorFallback onLogout={() => {}} />}>
        <AuthProvider>
          <BinProvider>
            <SafeAreaView style={styles.appContainer}>
              <StatusBar 
                barStyle="dark-content" 
                backgroundColor="#ffffff"
                translucent={false}
              />
              <AuthWrapper />
            </SafeAreaView>
          </BinProvider>
        </AuthProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
};

// Comprehensive styles
const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: '#fffff0',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    fontWeight: '500',
  },
  loadingSubText: {
    marginTop: 5,
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#00C853',
  },
  splashText: {
    marginTop: 20,
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  splashSubText: {
    marginTop: 8,
    fontSize: 16,
    color: '#ffffff',
    opacity: 0.9,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ff4444',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 22,
  },
  errorDetails: {
    fontSize: 14,
    color: '#999',
    marginBottom: 10,
    textAlign: 'center',
  },
  roleDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'left',
    marginBottom: 20,
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  retryButton: {
    backgroundColor: '#00C853',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 10,
    minWidth: 120,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  updateRoleButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 10,
    minWidth: 120,
  },
  updateRoleButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  logoutButton: {
    backgroundColor: '#ff4444',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 10,
    minWidth: 120,
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default App;