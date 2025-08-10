// IntegratedBinMap.js - Enhanced for bin users with proper error handling
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  Dimensions,
  Modal,
  ScrollView,
  RefreshControl,
  BackHandler,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import MapView, { Marker, PROVIDER_GOOGLE, Callout } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useBins } from '../../BinContext';
import { useAuth } from '../../AuthContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Map styles and configuration
const INITIAL_REGION = {
  latitude: 5.6037,
  longitude: -0.1870,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

const LOCATION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 10000,
};

// Error types for better error handling
const ERROR_TYPES = {
  NETWORK: 'NETWORK',
  FIREBASE_AUTH: 'FIREBASE_AUTH',
  RATE_LIMIT: 'RATE_LIMIT',
  LOCATION: 'LOCATION',
  DATA_LOADING: 'DATA_LOADING',
  PERMISSION: 'PERMISSION',
};

const IntegratedBinMap = () => {
  const { user: authUser, isAuthenticated } = useAuth();
  const {
    userBins,
    userStats,
    isLoading,
    lastUpdated,
    useFirestore,
    authToken,
    refreshData,
    initializeData,
    checkAndInitializeIfNeeded,
    updateBinFillLevel,
    isInitialized,
    hasData,
  } = useBins();

  // State management
  const [mapRegion, setMapRegion] = useState(INITIAL_REGION);
  const [userLocation, setUserLocation] = useState(null);
  const [selectedBin, setSelectedBin] = useState(null);
  const [showBinDetails, setShowBinDetails] = useState(false);
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [lastRefreshTime, setLastRefreshTime] = useState(null);

  // Error state management
  const [error, setError] = useState(null);
  const [errorType, setErrorType] = useState(null);
  const [showErrorModal, setShowErrorModal] = useState(false);

  // Loading states
  const [initializing, setInitializing] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  // Refs
  const mapRef = useRef(null);
  const refreshTimeoutRef = useRef(null);
  const initializationRef = useRef(false);
  const realtimeListenerRef = useRef(null);
  

  // Rate limiting helpers
  const REFRESH_COOLDOWN = 30000; // 30 seconds
  const MAX_RETRY_ATTEMPTS = 3;

  // Memoized bins with proper filtering and status colors

  // Get marker color based on bin status and fill level
  const getMarkerColor = useCallback((status, fillPercentage = 0) => {
    if (status === 'Full') return '#FF4444';
    if (status === 'Nearly Full') return '#FF8C00';
    if (status === 'Half Full') return '#FFD700';
    if (status === 'Quarter Full') return '#9ACD32';
    if (status === 'Empty') return '#32CD32';
    return '#2196F3'; // Active/default
  }, []);
  
  const displayBins = useMemo(() => {
    if (!Array.isArray(userBins)) return [];
    
    return userBins
      .filter(bin => 
        bin.latitude && 
        bin.longitude && 
        !isNaN(parseFloat(bin.latitude)) && 
        !isNaN(parseFloat(bin.longitude))
      )
      .map(bin => ({
        ...bin,
        latitude: parseFloat(bin.latitude),
        longitude: parseFloat(bin.longitude),
        fillPercentage: bin.fillPercentage || 0,
        markerColor: getMarkerColor(bin.status, bin.fillPercentage),
      }));
  }, [userBins]);

  // Error handling utilities
  const handleError = useCallback((error, type = ERROR_TYPES.DATA_LOADING) => {
    console.error('IntegratedBinMap Error:', error);
    
    let errorMessage = 'An unexpected error occurred';
    let shouldShowModal = true;
    
    switch (type) {
      case ERROR_TYPES.NETWORK:
        errorMessage = 'Network connection error. Please check your internet connection and try again.';
        break;
      case ERROR_TYPES.FIREBASE_AUTH:
        errorMessage = 'Authentication error. Please sign in again.';
        break;
      case ERROR_TYPES.RATE_LIMIT:
        errorMessage = 'Too many requests. Please wait a moment before refreshing.';
        break;
      case ERROR_TYPES.LOCATION:
        errorMessage = 'Unable to get your location. Please check location permissions.';
        shouldShowModal = false; // Location errors are less critical
        break;
      case ERROR_TYPES.DATA_LOADING:
        if (error.message?.includes('Authentication')) {
          errorMessage = 'Authentication failed. Please sign in again.';
          type = ERROR_TYPES.FIREBASE_AUTH;
        } else if (error.message?.includes('Network')) {
          errorMessage = 'Network error. Please check your connection.';
          type = ERROR_TYPES.NETWORK;
        } else if (error.message?.includes('rate limit') || error.message?.includes('too many')) {
          errorMessage = 'Too many requests. Please wait before trying again.';
          type = ERROR_TYPES.RATE_LIMIT;
        } else {
          errorMessage = `Failed to load bin data: ${error.message}`;
        }
        break;
      case ERROR_TYPES.PERMISSION:
        errorMessage = 'Permission denied. Please enable location services to see your bins on the map.';
        shouldShowModal = false;
        break;
      default:
        errorMessage = error.message || errorMessage;
    }

    setError(errorMessage);
    setErrorType(type);
    
    if (shouldShowModal) {
      setShowErrorModal(true);
    }
  }, []);

  // Clear error state
  const clearError = useCallback(() => {
    setError(null);
    setErrorType(null);
    setShowErrorModal(false);
  }, []);

  // Check if refresh is allowed (rate limiting)
  const canRefresh = useCallback(() => {
    if (!lastRefreshTime) return true;
    return Date.now() - lastRefreshTime > REFRESH_COOLDOWN;
  }, [lastRefreshTime]);

  // Initialize data when component mounts or user changes
  const initializeBinData = useCallback(async () => {
    if (!authUser || !isAuthenticated || initializationRef.current) {
      return;
    }

    console.log('Initializing bin data for user:', authUser.username);
    
    try {
      setInitializing(true);
      initializationRef.current = true;
      clearError();

      const result = await checkAndInitializeIfNeeded(
        'consumer',
        authUser.id,
        authUser.username
      );

      if (!result.success) {
        throw new Error(result.error || 'Failed to initialize bin data');
      }

      console.log('Bin data initialization completed');
      
    } catch (error) {
      console.error('Error initializing bin data:', error);
      handleError(error, ERROR_TYPES.DATA_LOADING);
      initializationRef.current = false;
    } finally {
      setInitializing(false);
    }
  }, [authUser, isAuthenticated, checkAndInitializeIfNeeded, handleError, clearError]);

  // Refresh bin data with rate limiting and error handling
  const refreshBinData = useCallback(async (showLoadingIndicator = false) => {
    if (!authUser || !isAuthenticated) {
      return;
    }

    if (!canRefresh()) {
      const remainingTime = Math.ceil((REFRESH_COOLDOWN - (Date.now() - lastRefreshTime)) / 1000);
      Alert.alert(
        'Please Wait',
        `You can refresh again in ${remainingTime} seconds to avoid rate limiting.`,
        [{ text: 'OK', style: 'default' }]
      );
      return;
    }

    try {
      if (showLoadingIndicator) {
        setIsRefreshing(true);
      }
      
      clearError();
      console.log('Refreshing bin data...');

      const result = await refreshData(
        'consumer',
        authUser.id,
        authUser.username,
        {
          forceRefresh: true,
          showLoading: false, // We handle loading ourselves
          setupListener: true,
        }
      );

      if (!result.success) {
        throw new Error(result.error || 'Failed to refresh bin data');
      }

      setLastRefreshTime(Date.now());
      setRetryCount(0);
      console.log('Bin data refresh completed:', result.count, 'bins loaded');

    } catch (error) {
      console.error('Error refreshing bin data:', error);
      
      if (retryCount < MAX_RETRY_ATTEMPTS) {
        setRetryCount(prev => prev + 1);
        // Exponential backoff for retries
        const backoffDelay = Math.pow(2, retryCount) * 1000;
        refreshTimeoutRef.current = setTimeout(() => {
          refreshBinData(false);
        }, backoffDelay);
      } else {
        handleError(error, ERROR_TYPES.DATA_LOADING);
      }
    } finally {
      if (showLoadingIndicator) {
        setIsRefreshing(false);
      }
    }
  }, [
    authUser,
    isAuthenticated,
    refreshData,
    canRefresh,
    lastRefreshTime,
    retryCount,
    handleError,
    clearError,
  ]);

  // Get user's current location
  const getCurrentLocation = useCallback(() => {
    if (locationLoading) return;

    setLocationLoading(true);
    
    Geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const newLocation = { latitude, longitude };
        
        setUserLocation(newLocation);
        setLocationEnabled(true);
        setLocationLoading(false);

        // Center map on user location
        const region = {
          ...newLocation,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };
        
        setMapRegion(region);
        mapRef.current?.animateToRegion(region, 1000);
        
        console.log('User location obtained:', newLocation);
      },
      (error) => {
        console.error('Location error:', error);
        setLocationLoading(false);
        setLocationEnabled(false);
        
        let errorType = ERROR_TYPES.LOCATION;
        if (error.code === 1) {
          errorType = ERROR_TYPES.PERMISSION;
        }
        
        handleError(new Error(`Location error: ${error.message}`), errorType);
      },
      LOCATION_OPTIONS
    );
  }, [locationLoading, handleError]);

  // Handle bin marker press
  const handleBinPress = useCallback((bin) => {
    setSelectedBin(bin);
    setShowBinDetails(true);
    
    // Center map on selected bin
    const region = {
      latitude: bin.latitude,
      longitude: bin.longitude,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    };
    
    mapRef.current?.animateToRegion(region, 1000);
  }, []);

  // Handle bin fill level update
  const handleUpdateFillLevel = useCallback(async (binId, newFillLevel) => {
    if (!selectedBin) return;

    try {
      const result = await updateBinFillLevel(binId, newFillLevel, selectedBin.capacity);
      
      if (result.success) {
        Alert.alert('Success', 'Bin fill level updated successfully');
        setShowBinDetails(false);
        setSelectedBin(null);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error updating bin fill level:', error);
      Alert.alert('Error', `Failed to update bin fill level: ${error.message}`);
    }
  }, [selectedBin, updateBinFillLevel]);

  // Initialize data on mount
  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      if (mounted && authUser && isAuthenticated) {
        await initializeBinData();
      }
    };

    initialize();

    return () => {
      mounted = false;
      initializationRef.current = false;
    };
  }, [authUser?.id, isAuthenticated, initializeBinData]);

  // Handle back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showBinDetails) {
        setShowBinDetails(false);
        setSelectedBin(null);
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [showBinDetails]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);

  // Auto-refresh when app comes to foreground (with rate limiting)
  useEffect(() => {
    if (isInitialized && hasData && canRefresh()) {
      refreshBinData(false);
    }
  }, [isInitialized, hasData, canRefresh, refreshBinData]);

  

  // Error retry function
  const retryAction = useCallback(() => {
    clearError();
    setRetryCount(0);
    
    if (errorType === ERROR_TYPES.DATA_LOADING || errorType === ERROR_TYPES.FIREBASE_AUTH) {
      refreshBinData(true);
    } else if (errorType === ERROR_TYPES.LOCATION || errorType === ERROR_TYPES.PERMISSION) {
      getCurrentLocation();
    }
  }, [errorType, clearError, refreshBinData, getCurrentLocation]);

  useEffect(() => {
    return () => {
      // Cleanup timeout on unmount
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      // Cleanup real-time listener
      if (realtimeListenerRef.current) {
        realtimeListenerRef.current();
      }
    };
  }, []);

  // Render loading overlay
  if (initializing || (isLoading && !hasData)) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00C853" />
        <Text style={styles.loadingText}>
          {initializing ? 'Initializing your bins...' : 'Loading bin data...'}
        </Text>
        <Text style={styles.loadingSubtext}>
          {useFirestore ? 'Using real-time data' : 'Using cached data'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={mapRegion}
        onRegionChangeComplete={setMapRegion}
        showsUserLocation={locationEnabled}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        moveOnMarkerPress={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => refreshBinData(true)}
            colors={['#00C853']}
            tintColor="#00C853"
          />
        }
      >
        {/* User Bins Markers */}
        {displayBins.map((bin) => (
          <Marker
            key={bin.id || bin._id}
            coordinate={{
              latitude: bin.latitude,
              longitude: bin.longitude,
            }}
            pinColor={bin.markerColor}
            onPress={() => handleBinPress(bin)}
          >
            <Callout tooltip>
              <View style={styles.calloutContainer}>
                <Text style={styles.calloutTitle}>{bin.binId}</Text>
                <Text style={styles.calloutSubtitle}>{bin.location}</Text>
                <Text style={[styles.calloutStatus, { color: bin.markerColor }]}>
                  {bin.status} ({bin.fillPercentage?.toFixed(1)}%)
                </Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Control buttons */}
      <View style={styles.controlsContainer}>
        {/* Location button */}
        <TouchableOpacity
          style={[
            styles.controlButton,
            locationEnabled && styles.controlButtonActive,
          ]}
          onPress={getCurrentLocation}
          disabled={locationLoading}
        >
          {locationLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Icon
              name="my-location"
              size={moderateScale(20)}
              color={locationEnabled ? '#00C853' : '#fff'}
            />
          )}
        </TouchableOpacity>

        {/* Refresh button */}
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => refreshBinData(true)}
          disabled={isRefreshing || !canRefresh()}
        >
          {isRefreshing ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Icon
              name="refresh"
              size={moderateScale(20)}
              color={canRefresh() ? '#fff' : '#999'}
            />
          )}
        </TouchableOpacity>
      </View>

      {/* Stats overlay */}
      {hasData && (
        <View style={styles.statsContainer}>
          <Text style={styles.statsTitle}>Your Bins</Text>
          <View style={styles.statsRow}>
            <Text style={styles.statsText}>Total: {userStats.total}</Text>
            <Text style={styles.statsText}>Active: {userStats.active}</Text>
            <Text style={styles.statsText}>Issues: {userStats.inactive}</Text>
          </View>
          {lastUpdated && (
            <Text style={styles.lastUpdatedText}>
              Updated: {new Date(lastUpdated).toLocaleTimeString()}
            </Text>
          )}
        </View>
      )}

      {/* No data message */}
      {!isLoading && !hasData && isInitialized && (
        <View style={styles.noDataContainer}>
          <Icon name="location-off" size={moderateScale(48)} color="#999" />
          <Text style={styles.noDataTitle}>No Bins Found</Text>
          <Text style={styles.noDataText}>
            You haven't registered any bins yet.{'\n'}
            Register your first bin to see it on the map.
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refreshBinData(true)}
          >
            <Text style={styles.retryButtonText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Error Modal */}
      <Modal
        visible={showErrorModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowErrorModal(false)}
      >
        <View style={styles.errorModalOverlay}>
          <View style={styles.errorModalContent}>
            <Icon
              name="error-outline"
              size={moderateScale(48)}
              color="#FF4444"
              style={styles.errorIcon}
            />
            <Text style={styles.errorTitle}>Error</Text>
            <Text style={styles.errorMessage}>{error}</Text>
            
            <View style={styles.errorButtonsContainer}>
              <TouchableOpacity
                style={[styles.errorButton, styles.errorButtonSecondary]}
                onPress={() => setShowErrorModal(false)}
              >
                <Text style={styles.errorButtonTextSecondary}>Dismiss</Text>
              </TouchableOpacity>
              
              {errorType !== ERROR_TYPES.RATE_LIMIT && (
                <TouchableOpacity
                  style={[styles.errorButton, styles.errorButtonPrimary]}
                  onPress={retryAction}
                >
                  <Text style={styles.errorButtonTextPrimary}>Retry</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Bin Details Modal */}
      <Modal
        visible={showBinDetails}
        animationType="slide"
        onRequestClose={() => setShowBinDetails(false)}
      >
        {selectedBin && (
          <View style={styles.binDetailsContainer}>
            <ScrollView style={styles.binDetailsScroll}>
              {/* Header */}
              <View style={styles.binDetailsHeader}>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => setShowBinDetails(false)}
                >
                  <Icon name="arrow-back" size={moderateScale(24)} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.binDetailsTitle}>{selectedBin.binId}</Text>
              </View>

              {/* Bin info */}
              <View style={styles.binInfoContainer}>
                <View style={styles.binInfoRow}>
                  <Text style={styles.binInfoLabel}>Location:</Text>
                  <Text style={styles.binInfoValue}>{selectedBin.location}</Text>
                </View>
                
                <View style={styles.binInfoRow}>
                  <Text style={styles.binInfoLabel}>Status:</Text>
                  <Text style={[
                    styles.binInfoValue,
                    { color: getMarkerColor(selectedBin.status, selectedBin.fillPercentage) }
                  ]}>
                    {selectedBin.status}
                  </Text>
                </View>
                
                <View style={styles.binInfoRow}>
                  <Text style={styles.binInfoLabel}>Fill Level:</Text>
                  <Text style={styles.binInfoValue}>
                    {selectedBin.fillPercentage?.toFixed(1)}% ({selectedBin.fillLevel || 0}L)
                  </Text>
                </View>
                
                <View style={styles.binInfoRow}>
                  <Text style={styles.binInfoLabel}>Capacity:</Text>
                  <Text style={styles.binInfoValue}>{selectedBin.capacity || 100}L</Text>
                </View>
                
                <View style={styles.binInfoRow}>
                  <Text style={styles.binInfoLabel}>Type:</Text>
                  <Text style={styles.binInfoValue}>{selectedBin.type || 'General'}</Text>
                </View>
                
                {selectedBin.lastUpdated && (
                  <View style={styles.binInfoRow}>
                    <Text style={styles.binInfoLabel}>Last Updated:</Text>
                    <Text style={styles.binInfoValue}>
                      {new Date(selectedBin.lastUpdated).toLocaleString()}
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: scale(20),
  },
  loadingText: {
    marginTop: verticalScale(16),
    fontSize: moderateScale(16),
    fontWeight: '600',
    textAlign: 'center',
    color: '#333',
  },
  loadingSubtext: {
    marginTop: verticalScale(8),
    fontSize: moderateScale(14),
    textAlign: 'center',
    color: '#666',
  },
  controlsContainer: {
    position: 'absolute',
    top: verticalScale(60),
    right: scale(16),
    gap: verticalScale(12),
  },
  controlButton: {
    width: scale(48),
    height: scale(48),
    borderRadius: scale(24),
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  controlButtonActive: {
    backgroundColor: 'rgba(0, 200, 83, 0.9)',
  },
  statsContainer: {
    position: 'absolute',
    top: verticalScale(60),
    left: scale(16),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: scale(12),
    borderRadius: scale(8),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    minWidth: scale(160),
  },
  statsTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  statsText: {
    fontSize: moderateScale(12),
    color: '#666',
  },
  lastUpdatedText: {
    fontSize: moderateScale(10),
    color: '#999',
    marginTop: verticalScale(4),
    fontStyle: 'italic',
  },
  noDataContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [
      { translateX: -scale(100) },
      { translateY: -verticalScale(100) },
    ],
    width: scale(200),
    height: verticalScale(200),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: scale(12),
    padding: scale(20),
    elevation: 4,
  },
  noDataTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginTop: verticalScale(12),
    marginBottom: verticalScale(8),
  },
  noDataText: {
    fontSize: moderateScale(14),
    color: '#666',
    textAlign: 'center',
    lineHeight: moderateScale(20),
    marginBottom: verticalScale(16),
  },
  retryButton: {
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderRadius: scale(6),
  },
  retryButtonText: {
    color: '#fff',
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  calloutContainer: {
    backgroundColor: '#fff',
    padding: scale(10),
    borderRadius: scale(6),
    minWidth: scale(120),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  calloutTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(2),
  },
  calloutSubtitle: {
    fontSize: moderateScale(12),
    color: '#666',
    marginBottom: verticalScale(2),
  },
  calloutStatus: {
    fontSize: moderateScale(11),
    fontWeight: '500',
  },
  errorModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(20),
  },
  errorModalContent: {
    backgroundColor: '#fff',
    borderRadius: scale(12),
    padding: scale(24),
    minWidth: scale(280),
    maxWidth: scale(320),
    alignItems: 'center',
    elevation: 8,
  },
  errorIcon: {
    marginBottom: verticalScale(16),
  },
  errorTitle: {
    fontSize: moderateScale(18),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(12),
  },
  errorMessage: {
    fontSize: moderateScale(14),
    color: '#666',
    textAlign: 'center',
    lineHeight: moderateScale(20),
    marginBottom: verticalScale(24),
  },
  errorButtonsContainer: {
    flexDirection: 'row',
    gap: scale(12),
  },
  errorButton: {
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(10),
    borderRadius: scale(6),
    minWidth: scale(80),
    alignItems: 'center',
  },
  errorButtonPrimary: {
    backgroundColor: '#00C853',
  },
  errorButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  errorButtonTextPrimary: {
    color: '#fff',
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  errorButtonTextSecondary: {
    color: '#666',
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  binDetailsContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  binDetailsScroll: {
    flex: 1,
  },
  binDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(16),
    paddingTop: verticalScale(40),
  },
  backButton: {
    marginRight: scale(16),
    padding: scale(4),
  },
  binDetailsTitle: {
    fontSize: moderateScale(18),
    fontWeight: '600',
    color: '#fff',
    flex: 1,
  },
  binInfoContainer: {
    padding: scale(16),
    backgroundColor: '#fff',
  },
  binInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  binInfoLabel: {
    fontSize: moderateScale(14),
    fontWeight: '500',
    color: '#666',
    flex: 1,
  },
  binInfoValue: {
    fontSize: moderateScale(14),
    color: '#333',
    fontWeight: '600',
    flex: 2,
    textAlign: 'right',
  },
});

export default IntegratedBinMap;