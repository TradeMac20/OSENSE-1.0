import React, { useEffect, useState } from 'react';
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
import './F_components/firebase'; // Firebase config
import HomeScreen from './F_components/Users/homeScreen';
import GuestHome from './F_components/Guests/guestHome';
import CollectorHomeScreen from './F_components/Collectors/coltHome';
import { AuthProvider, useAuth } from './AuthContext';
import { BinProvider, useBins } from './BinContext';
import { removeSpecificKeys } from './clearCache';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

// Enhanced AuthenticatedApp component with full error handling
const AuthenticatedApp = () => {
  const { user, getUserRole, logout, updateUser } = useAuth();
  const { initializeData, isLoading: binsLoading } = useBins();
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState(null);

  // Initialize BinContext data when user is authenticated
  useEffect(() => {
    const initializeBinData = async () => {
      if (user) {
        try {
          setIsInitializing(true);
          setInitError(null);
          
          const userId = user.id || user._id || user.uid;
          const userName = user.name || user.displayName || user.username;
          const userRole = user.role || 'consumer';
          
          console.log('Initializing bin data for user:', { 
            userId, 
            userName, 
            userRole,
            userObject: user 
          });
          
          // Validate required fields
          if (!userId && !userName) {
            throw new Error('User ID or username is required');
          }
          
          await initializeData(userRole, userId, userName);
          
          console.log('Bin data initialization completed');
        } catch (error) {
          console.error('Error initializing bin data:', error);
          setInitError(error.message);
        } finally {
          setIsInitializing(false);
        }
      } else {
        setIsInitializing(false);
      }
    };

    initializeBinData();
  }, [user, initializeData]);

  // Handle logout with confirmation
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
              await logout();
              console.log('User logged out successfully');
            } catch (error) {
              console.error('Error during logout:', error);
              Alert.alert('Logout Error', 'Failed to logout. Please try again.');
            }
          }
        }
      ]
    );
  };

  // Retry initialization
  const handleRetryInit = async () => {
    setInitError(null);
    setIsInitializing(true);
    
    const userId = user.id || user._id || user.uid;
    const userName = user.name || user.displayName || user.username;
    const userRole = user.role || 'consumer';
    
    try {
      await initializeData(userRole, userId, userName);
    } catch (error) {
      setInitError(error.message);
    } finally {
      setIsInitializing(false);
    }
  };

  // Handle role selection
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

  // Show loading while initializing
  if (isInitializing || binsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00C853" />
        <Text style={styles.loadingText}>
          {isInitializing ? 'Setting up your account...' : 'Loading your bins...'}
        </Text>
        <Text style={styles.loadingSubText}>Please wait</Text>
      </View>
    );
  }

  // Get user role and validate
  const userRole = getUserRole();
  
  console.log('Rendering app for user role:', userRole, 'User ID:', user?.id);
  
  // Enhanced role validation
  if (!userRole || !['consumer', 'collector'].includes(userRole)) {
    console.warn('Invalid or missing user role:', userRole, 'User data:', user);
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
        return (
          <ErrorBoundary fallback={<ErrorFallback onLogout={handleLogout} role="Consumer" />}>
            <HomeScreen onLogout={logout} userData={user} />
          </ErrorBoundary>
        );
      case 'collector':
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
    console.error('Error in role-based navigation:', error);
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
    console.error('Error Boundary caught an error:', error, errorInfo);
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
  const { isAuthenticated, isLoading: authLoading, login } = useAuth(); // Move useAuth to top level
  const [authType, setAuthType] = useState('login');
  const [showGuestHome, setShowGuestHome] = useState(false);

  console.log('AuthWrapper - isAuthenticated:', isAuthenticated, 'authLoading:', authLoading);

  // Show loading spinner while checking auth state
  if (authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00C853" />
        <Text style={styles.loadingText}>Checking authentication...</Text>
      </View>
    );
  }

  // If user is authenticated, show the main app
  if (isAuthenticated) {
    console.log('User is authenticated, rendering AuthenticatedApp');
    return <AuthenticatedApp />;
  }

  // Handle authentication form actions
  const toggleAuthType = () => {
    setAuthType(authType === 'login' ? 'register' : 'login');
  };

  const handleShowGuestHome = () => {
    setShowGuestHome(true);
  };

  const handleShowAuth = (type = 'login') => {
    setAuthType(type);
    setShowGuestHome(false);
  };

  // FIXED: Enhanced authentication success handler
  const handleAuthSuccess = async (userData) => {
    try {
      console.log('Attempting to authenticate user:', userData);
      
      // Ensure userData has required fields with fallbacks
      const processedUserData = {
        id: userData.id || userData._id || userData.uid || Date.now().toString(),
        name: userData.name || userData.displayName || userData.username || 'User',
        email: userData.email || '',
        role: userData.role || 'consumer', // Default to consumer if no role specified
        createdAt: userData.createdAt || new Date().toISOString(),
        ...userData, // Include any additional fields
      };
      
      console.log('Processed user data:', processedUserData);
      
      const result = await login(processedUserData);
      
      if (result.success) {
        setShowGuestHome(false);
        console.log('Authentication successful! User should now navigate to main app.');
        // The component will re-render and show AuthenticatedApp due to isAuthenticated becoming true
      } else {
        console.error('Authentication failed:', result.error);
        Alert.alert(
          'Login Failed', 
          result.error || 'Please check your credentials and try again.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error during authentication:', error);
      Alert.alert(
        'Login Error', 
        'An unexpected error occurred. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  // Show guest home when requested
  if (showGuestHome) {
    return (
      <ErrorBoundary fallback={<ErrorFallback onLogout={() => setShowGuestHome(false)} />}>
        <GuestHome
          onShowAuth={handleShowAuth}
          onAuthSuccess={handleAuthSuccess}
        />
      </ErrorBoundary>
    );
  }

  // Show auth form by default when not authenticated
  console.log('Showing auth form, type:', authType);
  return (
    <ErrorBoundary fallback={<ErrorFallback onLogout={() => setAuthType('login')} />}>
      <AuthForm
        type={authType}
        onSubmit={handleAuthSuccess}
        toggleScreen={toggleAuthType}
        onShowGuestHome={handleShowGuestHome}
      />
    </ErrorBoundary>
  );
};

// Main App Component
const App = () => {
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Clear specific cache items on app startup
        console.log('App starting up...');
        // await removeSpecificKeys(['seenModal'])        
        setAppReady(true);
      } catch (error) {
        console.error('Error initializing app:', error);
        setAppReady(true); // Continue even if initialization fails
      }
    };

    initializeApp();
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