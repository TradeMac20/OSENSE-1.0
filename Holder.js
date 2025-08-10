// IntegratedBinMapEnhanced.js - Enhanced version for consumers with live tracking
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  StatusBar,
  Modal,
  Animated,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import Icon from 'react-native-vector-icons/MaterialIcons';
import BottomSheet from '../Users/bottomSheetDrawer';
import NotificationsPage from '../Users/Taps/Notifications';
import { useBins } from '../../BinContext';
import { useAuth } from '../../AuthContext'; 
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const EnhancedIntegratedBinMap = () => {
  // Context hooks
  const { 
    bins = [],
    userBins = [],
    isLoading: binsLoading, 
    refreshData,
    getBinFillLevel,
    getMultipleBinsFillLevels,
    getBinById,
    getBinsByLocation,
    initializeData,
    getUserBins,
    isInitialized: contextInitialized
  } = useBins();
  
  const { 
    user, 
    isAuthenticated, 
    isLoading: authLoading,
    getFirebaseToken 
  } = useAuth();

  // Refs for stable values and rate limiting
  const userIdRef = useRef(null);
  const isInitializedRef = useRef(false);
  const mapRef = useRef(null);
  
  // Rate limiting refs
  const intervalRefs = useRef({
    monitor: null,
    fillLevel: null,
    location: null
  });

  const lastApiCallRef = useRef({});
  const requestQueueRef = useRef([]);
  const isProcessingQueueRef = useRef(false);
  const notificationListenerRef = useRef(null);

  // State variables
  const [currentLocation, setCurrentLocation] = useState(null);
  const [selectedBin, setSelectedBin] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const [showBottomSheet, setShowBottomSheet] = useState(false);
  const [binFillLevels, setBinFillLevels] = useState({});
  const [inAppNotifications, setInAppNotifications] = useState([]);
  const [showInAppNotification, setShowInAppNotification] = useState(false);
  const [currentNotification, setCurrentNotification] = useState(null);
  const [notificationAnimation] = useState(new Animated.Value(-100));
  const [showNotificationsPage, setShowNotificationsPage] = useState(false);
  const [localInitialized, setLocalInitialized] = useState(false);
  
  // Live tracking states
  const [liveTrackingActive, setLiveTrackingActive] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connected');

  // Constants
  const NOTIFICATION_STORAGE_KEY = '@bin_notifications';
  const LAST_NOTIFICATION_KEY = '@last_notification_';
  const BIN_FILL_LEVELS_KEY = '@bin_fill_levels';

  // Rate limiting constants
  const RATE_LIMITS = {
    API_CALL_MIN_INTERVAL: 2000, // 2 seconds between API calls
    FILL_LEVEL_UPDATE_INTERVAL: 3 * 60 * 1000, // 3 minutes for consumers (more frequent than collectors)
    LOCATION_UPDATE_INTERVAL: 5000, // 5 seconds
    BATCH_SIZE: 5, // Process 5 requests at a time
    QUEUE_PROCESS_INTERVAL: 1000, // Process queue every second
  };

  const kumasiCenter = {
    latitude: 6.6885,
    longitude: -1.6244,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  };

  // Rate limiting utility functions
  const canMakeApiCall = useCallback((apiKey) => {
    const now = Date.now();
    const lastCall = lastApiCallRef.current[apiKey] || 0;
    return now - lastCall >= RATE_LIMITS.API_CALL_MIN_INTERVAL;
  }, []);

  const updateLastApiCall = useCallback((apiKey) => {
    lastApiCallRef.current[apiKey] = Date.now();
  }, []);

  const queueApiCall = useCallback((apiKey, apiFunction, priority = 'normal') => {
    return new Promise((resolve, reject) => {
      requestQueueRef.current.push({
        apiKey,
        apiFunction,
        priority,
        resolve,
        reject,
        timestamp: Date.now()
      });
    });
  }, []);

  // Queue processor
  const processRequestQueue = useCallback(async () => {
    if (isProcessingQueueRef.current || requestQueueRef.current.length === 0) {
      return;
    }

    isProcessingQueueRef.current = true;

    try {
      // Sort by priority and timestamp
      requestQueueRef.current.sort((a, b) => {
        if (a.priority === 'high' && b.priority !== 'high') return -1;
        if (a.priority !== 'high' && b.priority === 'high') return 1;
        return a.timestamp - b.timestamp;
      });

      // Process batch
      const batch = requestQueueRef.current.splice(0, RATE_LIMITS.BATCH_SIZE);
      
      for (const request of batch) {
        try {
          if (canMakeApiCall(request.apiKey)) {
            updateLastApiCall(request.apiKey);
            const result = await request.apiFunction();
            request.resolve(result);
          } else {
            // Re-queue if can't make call yet
            requestQueueRef.current.unshift(request);
            break;
          }
        } catch (error) {
          request.reject(error);
        }

        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } finally {
      isProcessingQueueRef.current = false;
    }
  }, [canMakeApiCall, updateLastApiCall]);

  // Start queue processor
  useEffect(() => {
    const queueInterval = setInterval(processRequestQueue, RATE_LIMITS.QUEUE_PROCESS_INTERVAL);
    return () => clearInterval(queueInterval);
  }, [processRequestQueue]);

  // Initialize bins data when user is authenticated
  useEffect(() => {
    let mounted = true;

    const initializeBinData = async () => {
      if (!mounted || !isAuthenticated || !user || authLoading) {
        return;
      }
      
      const currentUserId = user?.id || user?.uid;
      
      if (currentUserId && (currentUserId !== userIdRef.current || !isInitializedRef.current)) {
        console.log('Consumer Map: Initializing for user:', currentUserId);
        
        userIdRef.current = currentUserId;
        
        try {
          const result = await initializeData(false);
          
          if (result.success && mounted) {
            isInitializedRef.current = true;
            setLocalInitialized(true);
            setLiveTrackingActive(true); // Start live tracking for consumers
            console.log('Consumer Map: Initialization completed');
          } else if (!result.success) {
            console.warn('Consumer Map: Initialization failed:', result.error);
            userIdRef.current = null;
          }
        } catch (error) {
          console.error('Consumer Map: Initialization error:', error);
          if (mounted) {
            userIdRef.current = null;
            isInitializedRef.current = false;
          }
        }
      }
    };

    initializeBinData();

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user?.id, user?.uid, authLoading, initializeData]);

  // Reset initialization when user changes
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setLocalInitialized(false);
      isInitializedRef.current = false;
      userIdRef.current = null;
      setLiveTrackingActive(false);
    }
  }, [isAuthenticated, user]);

  // Get the appropriate bins based on user role
  const getBinsForUser = useCallback(() => {
    if (!user || !isAuthenticated) return [];
    
    // For consumers, show only their bins
    const userBinsData = getUserBins ? getUserBins(user.id || user.uid) : userBins;
    return userBinsData || [];
  }, [user?.id, user?.uid, isAuthenticated, getUserBins, userBins]);

  const binLocations = useMemo(() => getBinsForUser(), [getBinsForUser]);

  // Helper functions
  const getRandomFillLevel = useCallback(() => {
    const levels = ['empty', 'quarter', 'half', 'three-quarter', 'full'];
    const weights = [30, 25, 20, 15, 10];
    const random = Math.random() * 100;
    let sum = 0;
    
    for (let i = 0; i < weights.length; i++) {
      sum += weights[i];
      if (random <= sum) {
        return levels[i];
      }
    }
    return levels[0];
  }, []);

  const getRandomLastEmptied = useCallback(() => {
    const times = ['30 minutes ago', '1 hour ago', '3 hours ago', '6 hours ago', '1 day ago', '2 days ago'];
    return times[Math.floor(Math.random() * times.length)];
  }, []);

  const getBinColor = useCallback((fillLevel) => {
    const colors = {
      empty: '#22c55e',
      quarter: '#84cc16',
      half: '#eab308',
      'three-quarter': '#f97316',
      full: '#ef4444',
    };
    return colors[fillLevel] || '#6b7280';
  }, []);

  const getFillLevelText = useCallback((fillLevel) => {
    const texts = {
      empty: 'Empty',
      quarter: '25% Full',
      half: '50% Full',
      'three-quarter': '75% Full',
      full: 'Full',
    };
    return texts[fillLevel] || 'Unknown';
  }, []);

  // Storage functions
  const loadBinFillLevels = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(BIN_FILL_LEVELS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.timestamp && Date.now() - parsed.timestamp < 60 * 60 * 1000) {
          setBinFillLevels(parsed.data);
          console.log('Loaded bin fill levels from cache');
        }
      }
    } catch (error) {
      console.error('Error loading bin fill levels:', error);
    }
  }, []);

  const saveBinFillLevels = useCallback(async (levels) => {
    try {
      await AsyncStorage.setItem(BIN_FILL_LEVELS_KEY, JSON.stringify({
        data: levels,
        timestamp: Date.now()
      }));
    } catch (error) {
      console.error('Error saving bin fill levels:', error);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEY);
      if (stored) {
        const notifications = JSON.parse(stored);
        setInAppNotifications(notifications);
        console.log('Loaded notifications from storage:', notifications.length);
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  }, []);

  const saveNotifications = useCallback(async (notifications) => {
    try {
      await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(notifications));
      console.log('Saved notifications to storage:', notifications.length);
    } catch (error) {
      console.error('Error saving notifications:', error);
    }
  }, []);

  // Location functions
  const getCurrentLocation = useCallback(async () => {
    const apiKey = 'get_location';
    
    if (!canMakeApiCall(apiKey)) {
      console.log('Location update throttled');
      return;
    }

    try {
      updateLastApiCall(apiKey);
      
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission denied',
          'Permission to access location was denied',
        );
        return;
      }

      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        timeout: 10000,
        maximumAge: 30000,
      });
      
      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      console.log('Error getting location:', error);
      setCurrentLocation({
        latitude: 6.69,
        longitude: -1.6,
      });
    }
  }, [canMakeApiCall, updateLastApiCall]);

  // Enhanced Firebase fill level updates with live tracking
  const updateBinFillLevelsFromFirebase = useCallback(async () => {
    const apiKey = 'update_fill_levels';
    
    try {
      if (!binLocations || binLocations.length === 0) {
        setConnectionStatus('no_bins');
        return;
      }

      setConnectionStatus('updating');

      const result = await queueApiCall(apiKey, async () => {
        const binIds = binLocations.map(bin => bin.binId).filter(Boolean);
        
        if (binIds.length === 0) return { success: false, message: 'No bin IDs found' };

        // For consumers, get all bin data at once (smaller dataset)
        const batchResult = await getMultipleBinsFillLevels(binIds);
        
        if (batchResult.success && batchResult.data) {
          const newFillLevels = {};
          
          batchResult.data.forEach(binData => {
            const binKey = binLocations.find(b => b.binId === binData.binId)?.id || 
                          binLocations.find(b => b.binId === binData.binId)?._id ||
                          binData.binId;
            
            if (binKey) {
              let fillLevelStatus = 'empty';
              if (binData.fillPercentage >= 86) {
                fillLevelStatus = 'full';
              } else if (binData.fillPercentage >= 61) {
                fillLevelStatus = 'three-quarter';
              } else if (binData.fillPercentage >= 36) {
                fillLevelStatus = 'half';
              } else if (binData.fillPercentage >= 10) {
                fillLevelStatus = 'quarter';
              }
              
              newFillLevels[binKey] = fillLevelStatus;
              
              // Check for critical fill levels and send notifications for consumer's bins
              if (fillLevelStatus === 'full' && binData.fillPercentage >= 90) {
                sendBinFullNotification(binLocations.find(b => b.binId === binData.binId), binData.fillPercentage);
              }
            }
          });
          
          setLastUpdateTime(new Date().toISOString());
          setConnectionStatus('connected');
          return { success: true, data: newFillLevels };
        } else {
          setConnectionStatus('error');
          return { success: false, message: 'No data received' };
        }
      }, 'high'); // High priority for consumer bin updates

      if (result.success && result.data) {
        setBinFillLevels(prevLevels => ({
          ...prevLevels,
          ...result.data
        }));
        
        await saveBinFillLevels({ ...binFillLevels, ...result.data });
        console.log('Updated consumer bin fill levels:', Object.keys(result.data).length);
      }
      
    } catch (error) {
      console.error('Error updating consumer fill levels:', error);
      setConnectionStatus('error');
      await loadBinFillLevels();
    }
  }, [binLocations, getMultipleBinsFillLevels, saveBinFillLevels, binFillLevels, queueApiCall]);

  // Live tracking effect for consumers
  useEffect(() => {
    if (!liveTrackingActive || !isAuthenticated || !user || binLocations.length === 0) return;

    console.log('Starting live tracking for consumer bins...');

    // Initial update
    const initialTimeout = setTimeout(() => {
      updateBinFillLevelsFromFirebase();
    }, 1000);

    // More frequent updates for consumers (every 3 minutes)
    const fillLevelInterval = setInterval(() => {
      updateBinFillLevelsFromFirebase();
    }, RATE_LIMITS.FILL_LEVEL_UPDATE_INTERVAL);

    intervalRefs.current.fillLevel = fillLevelInterval;

    return () => {
      clearTimeout(initialTimeout);
      if (intervalRefs.current.fillLevel) {
        clearInterval(intervalRefs.current.fillLevel);
        intervalRefs.current.fillLevel = null;
      }
    };
  }, [liveTrackingActive, isAuthenticated, user?.id, binLocations.length, updateBinFillLevelsFromFirebase]);

  // Notification functions
  const requestNotificationPermissions = useCallback(async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please enable notifications to receive bin status alerts.',
      );
    }
  }, []);

  const handleNotificationReceived = useCallback((notification) => {
    const newNotification = {
      id: Date.now().toString(),
      title: notification.request.content.title,
      body: notification.request.content.body,
      timestamp: new Date().toISOString(),
      read: false,
      type: 'bin_alert',
      priority: 'high',
    };
    
    setInAppNotifications(prev => [newNotification, ...prev]);
    saveNotifications([newNotification, ...inAppNotifications]);
    showInAppNotificationAlert(newNotification);
  }, [inAppNotifications, saveNotifications]);

  const showInAppNotificationAlert = useCallback((notification) => {
    setCurrentNotification(notification);
    setShowInAppNotification(true);
    
    Animated.sequence([
      Animated.timing(notificationAnimation, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(5000), // Show for 5 seconds
      Animated.timing(notificationAnimation, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowInAppNotification(false);
    });
  }, [notificationAnimation]);

  const sendBinFullNotification = useCallback(async (bin, fillPercentage) => {
    if (!bin) return;
    
    const binName = bin.name || `${bin.binId} - ${bin.location}` || `Bin at ${bin.location}`;
    const notificationContent = {
      title: '🚨 Your Bin is Full!',
      body: `${binName} is ${fillPercentage}% full and needs immediate attention`,
      sound: 'default',
      data: { binId: bin.id || bin._id, binName, fillPercentage },
    };

    try {
      await Notifications.scheduleNotificationAsync({
        content: notificationContent,
        trigger: null,
      });

      const newNotification = {
        id: `bin_${Date.now()}`,
        title: notificationContent.title,
        message: notificationContent.body,
        body: notificationContent.body,
        timestamp: new Date().toISOString(),
        read: false,
        type: 'bin_alert',
        priority: 'high',
        binId: bin.id || bin._id,
        fillPercentage,
      };
      
      const updatedNotifications = [newNotification, ...inAppNotifications];
      setInAppNotifications(updatedNotifications);
      await saveNotifications(updatedNotifications);
      showInAppNotificationAlert(newNotification);
      
      console.log('Consumer notification sent for bin:', binName);
    } catch (error) {
      console.error('Error sending consumer notification:', error);
    }
  }, [inAppNotifications, saveNotifications, showInAppNotificationAlert]);

  const clearNotifications = useCallback(async () => {
    setInAppNotifications([]);
    await AsyncStorage.removeItem(NOTIFICATION_STORAGE_KEY);
    console.log('Cleared all notifications');
  }, []);

  const markNotificationAsRead = useCallback(async (notificationId) => {
    const updated = inAppNotifications.map(notif => 
      notif.id === notificationId ? { ...notif, read: true } : notif
    );
    setInAppNotifications(updated);
    await saveNotifications(updated);
  }, [inAppNotifications, saveNotifications]);

  // Event handlers
  const handleBinPress = useCallback((bin) => {
    const binKey = bin.id || bin._id || bin.binId;
    
    // Get real-time fill level data from Firebase
    getBinFillLevel(bin.binId).then(result => {
      if (result.success && result.data) {
        const firebaseData = result.data;
        let fillLevelStatus = 'empty';
        
        if (firebaseData.fillPercentage >= 86) {
          fillLevelStatus = 'full';
        } else if (firebaseData.fillPercentage >= 61) {
          fillLevelStatus = 'three-quarter';
        } else if (firebaseData.fillPercentage >= 36) {
          fillLevelStatus = 'half';
        } else if (firebaseData.fillPercentage >= 10) {
          fillLevelStatus = 'quarter';
        }
        
        const binWithFillLevel = {
          ...bin,
          fillLevel: fillLevelStatus,
          fillPercentage: firebaseData.fillPercentage,
          actualFillLevel: firebaseData.fillLevel,
          capacity: firebaseData.capacity,
          lastEmptied: firebaseData.lastEmptied || getRandomLastEmptied(),
          lastUpdated: firebaseData.lastUpdated,
          name: bin.name || `${bin.binId} - ${bin.location}` || `Bin at ${bin.location}`,
          registeredDate: bin.registeredDate?.toDate ? 
                bin.registeredDate.toDate().toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : 
                (bin.registeredDate ? new Date(bin.registeredDate).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : null)
        };
        
        setSelectedBin(binWithFillLevel);
      } else {
        // Fallback to cached data
        const currentFillLevel = binFillLevels[binKey] || 'empty';
        const binWithFillLevel = {
          ...bin,
          fillLevel: currentFillLevel,
          lastEmptied: getRandomLastEmptied(),
          name: bin.name || `${bin.binId} - ${bin.location}` || `Bin at ${bin.location}`,
          registeredDate: bin.registeredDate?.toDate ? 
                bin.registeredDate.toDate().toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : 
                (bin.registeredDate ? new Date(bin.registeredDate).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : null)
        };
        
        setSelectedBin(binWithFillLevel);
      }
      
      setShowBottomSheet(true);
    }).catch(error => {
      console.error('Error getting real-time fill level:', error);
      // Fallback to cached data
      const currentFillLevel = binFillLevels[binKey] || 'empty';
      const binWithFillLevel = {
        ...bin,
        fillLevel: currentFillLevel,
        lastEmptied: getRandomLastEmptied(),
        name: bin.name || `${bin.binId} - ${bin.location}` || `Bin at ${bin.location}`,
        registeredDate: bin.registeredDate?.toDate ? 
              bin.registeredDate.toDate().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
              }) : 
              (bin.registeredDate ? new Date(bin.registeredDate).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
              }) : null)
      };
      
      setSelectedBin(binWithFillLevel);
      setShowBottomSheet(true);
    });
  }, [binFillLevels, getRandomLastEmptied, getBinFillLevel]);

  const handleMapPress = useCallback((event) => {
    const { coordinate } = event.nativeEvent;
    const coordsString = `Latitude: ${coordinate.latitude.toFixed(
      4,
    )}, Longitude: ${coordinate.longitude.toFixed(4)}`;

    Alert.alert(
      'Tapped Coordinates',
      coordsString,
      [
        { text: 'OK' },
        {
          text: 'Copy Coordinates',
          onPress: () => copyToClipboard(coordsString),
        },
      ],
    );
  }, []);

  const copyToClipboard = useCallback(async (text) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied!', 'Coordinates copied to clipboard.');
  }, []);

  const handleRefresh = useCallback(async () => {
    if (user && isAuthenticated) {
      console.log('Refreshing consumer bin data...');
      try {
        setConnectionStatus('updating');
        await refreshData({
          forceRefresh: true,
          showLoading: true,
          setupListener: true
        });
        
        // Update fill levels immediately after refresh
        setTimeout(() => {
          updateBinFillLevelsFromFirebase();
        }, 1000);
        
        console.log('Consumer refresh completed successfully');
      } catch (error) {
        console.error('Error during consumer refresh:', error);
        setConnectionStatus('error');
        Alert.alert('Refresh Error', 'Failed to refresh bin data. Please try again.');
      }
    }
  }, [user, isAuthenticated, refreshData, updateBinFillLevelsFromFirebase]);

  // Utility functions
  const getStats = useMemo(() => {
    const totalBins = binLocations.length;
    const fullBins = binLocations.filter((bin) => {
      const binKey = bin.id || bin._id || bin.binId;
      const currentFillLevel = binFillLevels[binKey] || 'empty';
      return currentFillLevel === 'full';
    }).length;
    const nearFullBins = binLocations.filter((bin) => {
      const binKey = bin.id || bin._id || bin.binId;
      const currentFillLevel = binFillLevels[binKey] || 'empty';
      return currentFillLevel === 'three-quarter';
    }).length;
    const availableBins = totalBins - fullBins;

    return { totalBins, fullBins, nearFullBins, availableBins };
  }, [binLocations.length, binFillLevels]);

  const renderBinMarker = useCallback((bin) => {
    const binKey = bin.id || bin._id || bin.binId;
    const currentFillLevel = binFillLevels[binKey] || 'empty';
    
    const coordinate = {
      latitude: parseFloat(bin.latitude),
      longitude: parseFloat(bin.longitude),
    };
    
    if (isNaN(coordinate.latitude) || isNaN(coordinate.longitude)) {
      console.warn(`Invalid coordinates for bin ${bin.binId}:`, bin);
      return null;
    }
    
    return (
      <Marker
        key={binKey}
        coordinate={coordinate}
        onPress={() => handleBinPress(bin)}
      >
        <View style={[styles.binMarker, { backgroundColor: getBinColor(currentFillLevel) }]}>
          <Text style={styles.binIcon}>🗑️</Text>
          {(currentFillLevel === 'full' || currentFillLevel === 'three-quarter') && (
            <View style={[
              styles.alertBadge, 
              currentFillLevel === 'three-quarter' && { backgroundColor: '#f97316' }
            ]}>
              <Text style={styles.alertText}>!</Text>
            </View>
          )}
        </View>
      </Marker>
    );
  }, [binFillLevels, getBinColor, handleBinPress]);

  // Initial setup
  useEffect(() => {
    getCurrentLocation();
    requestNotificationPermissions();
    loadNotifications();
    loadBinFillLevels();
    
    const notificationListener = Notifications.addNotificationReceivedListener(handleNotificationReceived);
    
    return () => {
      notificationListener.remove();
    };
  }, []);

  // Computed values
  const stats = getStats;
  const unreadCount = inAppNotifications.filter(notif => !notif.read).length;

  // Connection status indicator
  const getConnectionStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return '#22c55e';
      case 'updating': return '#eab308';
      case 'error': return '#ef4444';
      case 'no_bins': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionStatus) {
      case 'connected': return 'Live tracking active';
      case 'updating': return 'Updating...';
      case 'error': 'Connection error';
      case 'no_bins': return 'No bins found';
      default: return 'Unknown status';
    }
  };

  // Main render with proper loading states
  if (authLoading || (isAuthenticated && !localInitialized && binsLoading)) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>oSense Bins</Text>
            <Text style={styles.loadingText}>
              {authLoading ? 'Authenticating...' : 'Loading bins...'}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.locationText}>📍 Kumasi, Ghana</Text>
          </View>
        </View>

        <View style={styles.authRequiredContainer}>
          <Icon name="hourglass-empty" size={scale(64)} color="#ccc" />
          <Text style={styles.authRequiredText}>
            {authLoading ? 'Authenticating...' : 'Loading Bin Data...'}
          </Text>
          <Text style={styles.authRequiredSubtext}>
            Please wait while we load your information
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>oSense Bins</Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.locationText}>📍 Kumasi, Ghana</Text>
          </View>
        </View>

        <View style={styles.authRequiredContainer}>
          <Icon name="lock" size={scale(64)} color="#ccc" />
          <Text style={styles.authRequiredText}>Authentication Required</Text>
          <Text style={styles.authRequiredSubtext}>
            Please sign in to view your bin locations
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Enhanced Header with Live Tracking Status */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>oSense Bins</Text>
          <View style={styles.statusRow}>
            <Text style={styles.userRoleText}>My Bins ({binLocations.length})</Text>
            <View style={[styles.connectionStatusIndicator, { backgroundColor: getConnectionStatusColor() }]} />
          </View>
          {(binsLoading || connectionStatus === 'updating') && (
            <Text style={styles.loadingText}>Updating...</Text>
          )}
          {liveTrackingActive && (
            <Text style={styles.liveTrackingText}>
              Live: {getConnectionStatusText()}
              {lastUpdateTime && ` • ${new Date(lastUpdateTime).toLocaleTimeString()}`}
            </Text>
          )}
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={handleRefresh}
            disabled={binsLoading}
          >
            <Icon name="refresh" size={scale(20)} color="#6b7280" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.notificationButton}
            onPress={() => setShowNotificationsPage(true)}
          >
            <Icon name="notifications" size={scale(24)} color="#6b7280" />
            {unreadCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.badgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Enhanced In-App Notification with Animation */}
      {showInAppNotification && currentNotification && (
        <Animated.View 
          style={[
            styles.inAppNotification,
            { transform: [{ translateY: notificationAnimation }] }
          ]}
        >
          <View style={styles.notificationContent}>
            <Icon name="warning" size={scale(20)} color="#ef4444" />
            <View style={styles.notificationText}>
              <Text style={styles.notificationTitle}>{currentNotification.title}</Text>
              <Text style={styles.notificationBody}>{currentNotification.body}</Text>
            </View>
            <TouchableOpacity 
              onPress={() => {
                setShowInAppNotification(false);
                markNotificationAsRead(currentNotification.id);
              }}
            >
              <Icon name="close" size={scale(20)} color="#6b7280" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}

      {/* Enhanced Map Container */}
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={kumasiCenter}
          provider={PROVIDER_GOOGLE}
          showsUserLocation={true}
          showsMyLocationButton={true}
          onMapReady={() => setMapReady(true)}
          onPress={handleMapPress}
        >
          {/* Enhanced Current Location Marker */}
          {currentLocation && (
            <Marker
              coordinate={currentLocation}
              title="Your Location"
              description="Current position"
              tracksViewChanges={false}
            >
              <View style={styles.currentLocationMarker}>
                <View style={styles.currentLocationPulse} />
                <View style={styles.currentLocationDot} />
              </View>
            </Marker>
          )}

          {/* Enhanced Bin Markers with Real-time Updates */}
          {binLocations.map(renderBinMarker)}
        </MapView>
      </View>

      {/* Enhanced No Bins Message */}
      {!binsLoading && binLocations.length === 0 && localInitialized && (
        <View style={styles.noBinsContainer}>
          <Icon name="delete-outline" size={scale(48)} color="#ccc" />
          <Text style={styles.noBinsText}>
            You haven't registered any bins yet
          </Text>
          <Text style={styles.noBinsSubtext}>
            Register your first bin to start monitoring its fill level
          </Text>
          <View style={styles.noBinsActions}>
            <TouchableOpacity style={styles.actionButton} onPress={handleRefresh}>
              <Text style={styles.actionButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Enhanced Legend with Animation */}
      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Fill Level Status</Text>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#22c55e' }]} />
          <Text style={styles.legendText}>Empty (0-10%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#84cc16' }]} />
          <Text style={styles.legendText}>Quarter (10-35%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#eab308' }]} />
          <Text style={styles.legendText}>Half (36-60%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#f97316' }]} />
          <Text style={styles.legendText}>Nearly Full (61-85%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#ef4444' }]} />
          <Text style={styles.legendText}>Full (86%+)</Text>
        </View>
        {liveTrackingActive && (
          <View style={styles.legendLiveIndicator}>
            <View style={[styles.liveDot, { backgroundColor: getConnectionStatusColor() }]} />
            <Text style={styles.legendLiveText}>Live Tracking</Text>
          </View>
        )}
      </View>

      {/* Enhanced Stats Panel with Real-time Data */}
      <View style={styles.stats}>
        <Text style={styles.statsTitle}>My Bins Summary</Text>
        <Text style={styles.statText}>Total Bins: {stats.totalBins}</Text>
        <Text style={[
          styles.statText, 
          stats.fullBins > 0 && styles.alertStat
        ]}>
          Full Bins: {stats.fullBins}
          {stats.fullBins > 0 && ' ⚠️'}
        </Text>
        <Text style={[
          styles.statText, 
          stats.nearFullBins > 0 && styles.warningStat
        ]}>
          Nearly Full: {stats.nearFullBins}
          {stats.nearFullBins > 0 && ' ⚡'}
        </Text>
        <Text style={[styles.statText, styles.availableStat]}>
          Available: {stats.availableBins} ✅
        </Text>
        {connectionStatus !== 'connected' && (
          <Text style={styles.connectionStatusText}>
            Status: {getConnectionStatusText()}
          </Text>
        )}
      </View>

      {/* Connection Status Banner */}
      {connectionStatus === 'error' && (
        <View style={styles.connectionBanner}>
          <Icon name="wifi-off" size={scale(16)} color="#ef4444" />
          <Text style={styles.connectionBannerText}>
            Connection lost - Using cached data
          </Text>
          <TouchableOpacity onPress={handleRefresh} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Notifications Page Modal */}
      {showNotificationsPage && (
        <Modal
          animationType="slide"
          transparent={false}
          visible={showNotificationsPage}
          onRequestClose={() => setShowNotificationsPage(false)}
        >
          <NotificationsPage 
            goBack={() => setShowNotificationsPage(false)}
            binNotifications={inAppNotifications}
            onClearNotifications={clearNotifications}
            onMarkAsRead={markNotificationAsRead}
          />
        </Modal>
      )}

      {/* Enhanced Bottom Sheet */}
      <BottomSheet
        isVisible={showBottomSheet}
        onVisibilityChange={setShowBottomSheet}
        selectedBin={selectedBin}
        onRefresh={handleRefresh}
        realTimeData={true}
        liveTracking={liveTrackingActive}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  header: {
    backgroundColor: 'white',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: moderateScale(20),
    fontWeight: '600',
    color: '#1f2937',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: verticalScale(2),
  },
  userRoleText: {
    fontSize: moderateScale(12),
    color: '#3b82f6',
    marginRight: scale(8),
  },
  connectionStatusIndicator: {
    width: scale(8),
    height: scale(8),
    borderRadius: scale(4),
    marginLeft: scale(4),
  },
  loadingText: {
    fontSize: moderateScale(11),
    color: '#6b7280',
    marginTop: verticalScale(2),
  },
  liveTrackingText: {
    fontSize: moderateScale(10),
    color: '#22c55e',
    marginTop: verticalScale(1),
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  refreshButton: {
    marginRight: scale(12),
    padding: scale(4),
  },
  notificationButton: {
    position: 'relative',
    marginRight: scale(12),
    padding: scale(4),
  },
  notificationBadge: {
    position: 'absolute',
    top: -scale(2),
    right: -scale(2),
    backgroundColor: '#ef4444',
    borderRadius: scale(10),
    minWidth: scale(20),
    height: scale(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  authRequiredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(40),
  },
  authRequiredText: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
    marginTop: verticalScale(20),
    textAlign: 'center',
  },
  authRequiredSubtext: {
    fontSize: moderateScale(16),
    color: '#666',
    marginTop: verticalScale(10),
    textAlign: 'center',
  },
  inAppNotification: {
    position: 'absolute',
    top: verticalScale(80),
    left: scale(16),
    right: scale(16),
    backgroundColor: 'white',
    borderRadius: scale(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 1000,
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: scale(16),
  },
  notificationText: {
    flex: 1,
    marginLeft: scale(12),
    marginRight: scale(8),
  },
  notificationTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: verticalScale(4),
  },
  notificationBody: {
    fontSize: moderateScale(14),
    color: '#6b7280',
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  noBinsContainer: {
    position: 'absolute',
    top: '35%',
    left: '50%',
    transform: [{ translateX: -scale(140) }, { translateY: -verticalScale(100) }],
    backgroundColor: 'white',
    padding: scale(24),
    borderRadius: scale(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    width: scale(280),
    alignItems: 'center',
  },
  noBinsText: {
    textAlign: 'center',
    color: '#374151',
    marginTop: verticalScale(16),
    fontSize: moderateScale(16),
    fontWeight: '500',
    lineHeight: 22,
  },
  noBinsSubtext: {
    textAlign: 'center',
    color: '#6b7280',
    marginTop: verticalScale(8),
    marginBottom: verticalScale(20),
    fontSize: moderateScale(14),
    lineHeight: 20,
  },
  noBinsActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
  },
  actionButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(10),
    borderRadius: scale(8),
    marginHorizontal: scale(8),
  },
  actionButtonText: {
    color: 'white',
    fontSize: moderateScale(16),
    fontWeight: '500',
  },
  binMarker: {
    width: scale(40),
    height: scale(40),
    borderRadius: scale(20),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    position: 'relative',
  },
  binIcon: {
    fontSize: moderateScale(18),
    color: 'white',
  },
  alertBadge: {
    position: 'absolute',
    top: -scale(5),
    right: -scale(5),
    backgroundColor: '#ef4444',
    borderRadius: scale(10),
    width: scale(20),
    height: scale(20),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  alertText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  currentLocationMarker: {
    width: scale(24),
    height: scale(24),
    borderRadius: scale(12),
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  currentLocationPulse: {
    position: 'absolute',
    width: scale(40),
    height: scale(40),
    borderRadius: scale(20),
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    top: -scale(8),
    left: -scale(8),
  },
  currentLocationDot: {
    width: scale(14),
    height: scale(14),
    borderRadius: scale(7),
    backgroundColor: '#3b82f6',
    borderWidth: 2,
    borderColor: 'white',
  },
  legend: {
    position: 'absolute',
    bottom: verticalScale(20),
    left: scale(20),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: scale(16),
    borderRadius: scale(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
    minWidth: scale(160),
    backdropFilter: 'blur(10px)',
  },
  legendTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: verticalScale(12),
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(6),
  },
  legendDot: {
    width: scale(12),
    height: scale(12),
    borderRadius: scale(6),
    marginRight: scale(8),
  },
  legendText: {
    fontSize: moderateScale(12),
    color: '#6b7280',
  },
  legendLiveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: verticalScale(8),
    paddingTop: verticalScale(8),
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  liveDot: {
    width: scale(8),
    height: scale(8),
    borderRadius: scale(4),
    marginRight: scale(8),
  },
  legendLiveText: {
    fontSize: moderateScale(11),
    color: '#22c55e',
    fontWeight: '500',
  },
  stats: {
    position: 'absolute',
    bottom: verticalScale(20),
    right: scale(20),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: scale(16),
    borderRadius: scale(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
    minWidth: scale(140),
    backdropFilter: 'blur(10px)',
  },
  statsTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: verticalScale(12),
  },
  statText: {
    fontSize: moderateScale(12),
    color: '#6b7280',
    marginBottom: verticalScale(4),
  },
  alertStat: {
    color: '#ef4444',
    fontWeight: '600',
  },
  warningStat: {
    color: '#f97316',
    fontWeight: '600',
  },
  availableStat: {
    color: '#22c55e',
    fontWeight: '500',
  },
  connectionStatusText: {
    fontSize: moderateScale(10),
    color: '#6b7280',
    marginTop: verticalScale(4),
    fontStyle: 'italic',
  },
  connectionBanner: {
    position: 'absolute',
    top: verticalScale(100),
    left: scale(16),
    right: scale(16),
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: scale(8),
    padding: scale(12),
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 999,
  },
  connectionBannerText: {
    flex: 1,
    fontSize: moderateScale(14),
    color: '#dc2626',
    marginLeft: scale(8),
  },
  retryButton: {
    backgroundColor: '#dc2626',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderRadius: scale(6),
  },
  retryButtonText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: '500',
  },
});

export default EnhancedIntegratedBinMap;