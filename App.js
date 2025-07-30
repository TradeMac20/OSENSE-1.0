import React, { useEffect, useState } from 'react';
import { View, StatusBar, StyleSheet, Text, SafeAreaView, ActivityIndicator } from 'react-native';
import AuthForm from './F_components/Forms/AuthForm';
import './F_components/firebase'; // Firebase config
import HomeScreen from './F_components/Users/homeScreen';
import navHome from './F_components/Users/appNavigator'
import OpenStreetMapsComponent from './F_components/renderMaps/OpenStreetMapViewer';
import MapScreen from './F_components/renderMaps/mapTest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { removeSpecificKeys } from './clearCache';
import CollectorDashboard from './F_components/Collectors/coltHome';
import GuestHome from './F_components/Guests/guestHome'

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authType, setAuthType] = useState('login');
  const [showGuestHome, setShowGuestHome] = useState(false); // New state for guest home
  const [showAuthForm, setShowAuthForm] = useState(false); // New state for auth form

  //To be removed later. Just for clearing seenModal cache
  removeSpecificKeys(['seenModal']);

  // Check if user is already logged in on app startup
  useEffect(() => {
    checkAuthState();
  }, []);

  const checkAuthState = async () => {
    try {
      const userData = await AsyncStorage.getItem('userData');
      
      if (userData) {
        const user = JSON.parse(userData);
        setIsAuthenticated(true);
        setUserRole(user.role);
      } else {
        // If no user data, show guest home first
        setShowGuestHome(true);
      }
    } catch (error) {
      console.error('Error checking auth state:', error);
      // On error, show guest home
      setShowGuestHome(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuthSuccess = async (user) => {
    try {
      // Store user data in AsyncStorage
      await AsyncStorage.setItem('userData', JSON.stringify(user));
      
      setIsAuthenticated(true);
      setUserRole(user.role);
      setShowAuthForm(false);
      setShowGuestHome(false);
      
      console.log('User authenticated:', user);
      console.log('User role:', user.role);
    } catch (error) {
      console.error('Error storing user data:', error);
    }
  };

  const handleLogout = async () => {
    try {
      // Clear user data
      await AsyncStorage.removeItem('userData');
      setIsAuthenticated(false);
      setUserRole(null);
      setShowGuestHome(true); // Show guest home after logout
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  const toggleAuthType = () => {
    setAuthType(authType === 'login' ? 'register' : 'login');
  };

  // Handle navigation from GuestHome to AuthForm
  const handleShowAuth = (type) => {
    setAuthType(type);
    setShowAuthForm(true);
    setShowGuestHome(false);
  };

  // Handle direct access to app (skip guest home)
  const handleDirectAccess = () => {
    setShowGuestHome(false);
    setShowAuthForm(true);
  };

  // Show loading spinner while checking auth state
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00D084" />
      </View>
    );
  }

  // Show guest home if not authenticated and guest home is enabled
  if (!isAuthenticated && showGuestHome && !showAuthForm) {
    return (
      <GuestHome
        onShowAuth={handleShowAuth}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  // Show auth form if not authenticated and either showAuthForm is true or guest home is disabled
  if (!isAuthenticated) {
    return (
      <AuthForm
        type={authType}
        onSubmit={handleAuthSuccess}
        toggleScreen={toggleAuthType}
      />
    );
  }

  // Main authenticated app
  return (
    <View style={{ flex: 1 }}>
      <StatusBar barStyle='dark-content' hidden={false} />
      {userRole === 'consumer' ? (
        <HomeScreen onLogout={handleLogout} />
      ) : userRole === 'collector' ? (
        <CollectorDashboard onLogout={handleLogout} />
      ) : (
        // Fallback - this shouldn't happen but just in case
        <AuthForm
          type={authType}
          onSubmit={handleAuthSuccess}
          toggleScreen={toggleAuthType}
        />
      )}
      {/* <HomeScreen /> */}
      {/* <OpenStreetMapsComponent /> */}
      {/* <MapScreen /> */}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    paddingTop: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
    color: '#333',
  },
  mapContainer: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    marginHorizontal: 10,
    marginBottom: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fffff0',
  },
});

export default App;