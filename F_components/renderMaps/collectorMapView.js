// IntegratedBinMapComplete.js - Complete integration with schedule pickup functionality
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
  Linking,
  TextInput
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Polyline } from 'react-native-maps';
import { decode } from '@mapbox/polyline';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import Icon from 'react-native-vector-icons/MaterialIcons';
import BottomSheet from '../Users/bottomSheetDrawer';
import NotificationsPage from '../Users/Taps/Notifications';
import SchedulePickup from '../Collectors/Taps/scheduleBins'
import { useBins } from '../../BinContext';
import { useAuth } from '../../AuthContext';
import{scale, verticalScale} from 'react-native-size-matters'

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CollectorIntegratedBinMap = ({ 
  // Props for schedule pickup integration
  showSchedulePickup = false,
  onSchedulePickupClose,
  selectedBinsForSchedule = [],
  schedulePickupParams = {}
}) => {
  // Context hooks
  const { 
    bins, 
    userBins, 
    isLoading: binsLoading, 
    refreshData,
    getBinById,
    getBinsByLocation,
    getBinFillLevel,
    updateBinFillLevel,
    getMultipleBinsFillLevels,
    initializeData,
    authToken: binContextToken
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
  
  // NEW: Rate limiting refs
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

  // Notification integration
  const [inAppNotifications, setInAppNotifications] = useState([]);
  const [showInAppNotification, setShowInAppNotification] = useState(false);
  const [currentNotification, setCurrentNotification] = useState(null);
  const [notificationAnimation] = useState(new Animated.Value(-100));
  const [showNotificationsPage, setShowNotificationsPage] = useState(false);
  const [schedulingMessages, setSchedulingMessages] = useState([]);
  const [allUnreadCount, setAllUnreadCount] = useState(0);
  
  // Schedule pickup integration states
  const [showScheduleModal, setShowScheduleModal] = useState(showSchedulePickup);
  const [selectedBinsForPickup, setSelectedBinsForPickup] = useState(selectedBinsForSchedule);
  const [binSelectionMode, setBinSelectionMode] = useState(false);
  const [maxBinSelection, setMaxBinSelection] = useState(7);

  //Routing integration states
  const [journeyMode, setJourneyMode] = useState(false);
  const [journeySchedule, setJourneySchedule] = useState(null);
  const [journeyPolyline, setJourneyPolyline] = useState([]);
  const [currentJourneyStop, setCurrentJourneyStop] = useState(0);
  const [completedStops, setCompletedStops] = useState(new Set());
  const [isCompleted, setIsCompleted] = useState(false);

  //Google maps integration
  const [currentRoute, setCurrentRoute] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [navigationInstructions, setNavigationInstructions] = useState([]);
  const [isNavigating, setIsNavigating] = useState(false);
  const [routePolylines, setRoutePolylines] = useState([]);
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [remainingDistance, setRemainingDistance] = useState('');
  const [realTimePolyline, setRealTimePolyline] = useState([]);
  const [userBearing, setUserBearing] = useState(0);
  const [passedPolylinePoints, setPassedPolylinePoints] = useState(new Set());
  const [showFinalDestinationModal, setShowFinalDestinationModal] = useState(false);
  const [finalDestination, setFinalDestination] = useState(null);
  const [tempFinalDestination, setTempFinalDestination] = useState(null);

  // Constants
  const NOTIFICATION_STORAGE_KEY = '@bin_notifications';
  const LAST_NOTIFICATION_KEY = '@last_notification_';
  const BIN_FILL_LEVELS_KEY = '@bin_fill_levels';
  const SCHEDULING_MESSAGES_KEY = '@scheduling_messages';
  const GOOGLE_MAPS_API_KEY="AIzaSyCPsTNfIA_5fs9RFXyDTvYqAi48-ltFfsI";
  const DIRECTIONS_API_URL = 'https://maps.googleapis.com/maps/api/directions/json';

  // NEW: Rate limiting constants
  const RATE_LIMITS = {
    API_CALL_MIN_INTERVAL: 2000, // 2 seconds between API calls
    FILL_LEVEL_UPDATE_INTERVAL: 10 * 60 * 1000, // 10 minutes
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

// NEW: Rate limiting utility functions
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

  // NEW: Queue processor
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

  // NEW: Start queue processor
  useEffect(() => {
    const queueInterval = setInterval(processRequestQueue, RATE_LIMITS.QUEUE_PROCESS_INTERVAL);
    return () => clearInterval(queueInterval);
  }, [processRequestQueue]);

// Memoized bin locations with proper dependencies
  const binLocations = useMemo(() => {
    if (!user || !isAuthenticated) {
      return [];
    }
    
    if (user.role === 'collector') {
      return bins || [];
    }
    
    return userBins || [];
  }, [user?.role, user?.id, isAuthenticated, bins?.length, userBins?.length]);

  // Utility functions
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

  const calculateDistance = useCallback((lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the Earth in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const d = R * c;
    return d;
  }, []);


 // NEW: Throttled initialization with proper cleanup
  // useEffect(() => {
  //   let mounted = true;
  //   let initTimeout;

  //   const initializeBinData = async () => {
  //     if (!mounted || !isAuthenticated || !user || authLoading || binsLoading) return;
      
  //     const currentUserId = user.id || user.uid;
  //     if (currentUserId === userIdRef.current && isInitializedRef.current) return;

  //     console.log('Initializing bin data for user:', {
  //       userId: currentUserId,
  //       userRole: user.role,
  //       userName: user.name || user.username
  //     });

  //     try {
  //       // Clear existing intervals
  //       Object.values(intervalRefs.current).forEach(interval => {
  //         if (interval) clearInterval(interval);
  //       });

  //       userIdRef.current = currentUserId;
  //       isInitializedRef.current = false;
        
  //       // Add delay to prevent rapid re-initialization
  //       initTimeout = setTimeout(async () => {
  //         if (!mounted) return;
          
  //         await initializeData(
  //           user.role || 'consumer',
  //           currentUserId,
  //           user.name || user.username
  //         );
          
  //         if (mounted) {
  //           isInitializedRef.current = true;
  //           console.log('Bin data initialization completed');
  //         }
  //       }, 500000); // 1 second delay
        
  //     } catch (error) {
  //       console.error('Error initializing bin data:', error);
  //       if (mounted) {
  //         userIdRef.current = null;
  //         isInitializedRef.current = false;
  //       }
  //     }
  //   };

  //   initializeBinData();

  //   return () => {
  //     mounted = false;
  //     if (initTimeout) clearTimeout(initTimeout);
  //   };
  // }, [isAuthenticated, user?.id, user?.role, authLoading, binsLoading, initializeData]);

  useEffect(() => {
  let mounted = true;

  const initializeBinData = async () => {
    // Only check basic authentication state
    if (!mounted || !isAuthenticated || !user || authLoading) {
      return;
    }
    
    const currentUserId = user?.id || user?.uid;
    
    // Only initialize if user changed
    if (currentUserId && currentUserId !== userIdRef.current) {
      console.log('Map: Initializing for new user:', currentUserId);
      
      userIdRef.current = currentUserId;
      isInitializedRef.current = false;
      
      try {
        // Let BinContext handle all the initialization logic
        const result = await initializeData(false); // false = don't force if already initialized
        
        if (result.success && mounted) {
          isInitializedRef.current = true;
          console.log('Map: Initialization completed via BinContext');
        } else if (!result.success) {
          console.warn('Map: Initialization failed:', result.error);
          userIdRef.current = null;
        }
      } catch (error) {
        console.error('Map: Initialization error:', error);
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
  // CRITICAL: Only depend on auth state and user ID, not the full user object
}, [isAuthenticated, user?.id, authLoading, initializeData]);

  // Reset when user logs out
  useEffect(() => {
    if (!isAuthenticated || !user) {
      userIdRef.current = null;
      isInitializedRef.current = false;
      
      // Clear all intervals
      Object.values(intervalRefs.current).forEach(interval => {
        if (interval) clearInterval(interval);
      });
      intervalRefs.current = {
        monitor: null,
        fillLevel: null,
        location: null
      };
    }
  }, [isAuthenticated, user?.id]);

  // NEW: Throttled location updates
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
        accuracy: Location.Accuracy.Balanced, // Changed from High to Balanced
        timeout: 10000, // 10 second timeout
        maximumAge: 30000, // Accept 30-second old location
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

// Storage functions (optimized with debouncing)
  const loadBinFillLevels = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(BIN_FILL_LEVELS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Check if data is not too old (1 hour max)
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

  // Reset when user logs out
  useEffect(() => {
    if (!isAuthenticated || !user) {
      userIdRef.current = null;
      isInitializedRef.current = false;
    }
  }, [isAuthenticated, user?.id]);

  const loadSchedulingMessages = useCallback(async () => {
  try {
    const stored = await AsyncStorage.getItem(SCHEDULING_MESSAGES_KEY);
    if (stored) {
      const messages = JSON.parse(stored);
      setSchedulingMessages(messages);
      console.log('Loaded scheduling messages from storage');
    }
    } catch (error) {
      console.error('Error loading scheduling messages:', error);
    }
  }, []);

  // Save scheduling messages to storage
  const saveSchedulingMessages = useCallback(async (messages) => {
    try {
      await AsyncStorage.setItem(SCHEDULING_MESSAGES_KEY, JSON.stringify(messages));
    } catch (error) {
      console.error('Error saving scheduling messages:', error);
    }
  }, []);

// NEW: Batched and rate-limited Firebase fill level updates
  const updateBinFillLevelsFromFirebase = useCallback(async () => {
    const apiKey = 'update_fill_levels';
    
    try {
      if (!binLocations || binLocations.length === 0) return;

      // Queue the API call instead of making it immediately
      const result = await queueApiCall(apiKey, async () => {
        const binIds = binLocations.map(bin => bin.binId).filter(Boolean);
        
        if (binIds.length === 0) return { success: false, message: 'No bin IDs found' };

        // Process in smaller batches to reduce load
        const batchSize = 10;
        const newFillLevels = {};
        
        for (let i = 0; i < binIds.length; i += batchSize) {
          const batch = binIds.slice(i, i + batchSize);
          
          try {
            const batchResult = await getMultipleBinsFillLevels(batch);
            
            if (batchResult.success && batchResult.data) {
              batchResult.data.forEach(binData => {
                const binKey = binLocations.find(b => b.binId === binData.binId)?.id || 
                              binLocations.find(b => b.binId === binData.binId)?._id ||
                              binData.binId;
                
                if (binKey) {
                  let fillLevelStatus = 'empty';
                  if (binData.fillPercentage >= 86) {
                    fillLevelStatus = 'full';
                  } else if (binData.fillPercentage >= 61 && binData.fillPercentage < 86) {
                    fillLevelStatus = 'three-quarter';
                  } else if (binData.fillPercentage >= 36 && binData.fillPercentage < 61) {
                    fillLevelStatus = 'half';
                  } else if (binData.fillPercentage >= 10 && binData.fillPercentage < 36) {
                    fillLevelStatus = 'quarter';
                  }
                  
                  newFillLevels[binKey] = fillLevelStatus;
                }
              });
            }
          } catch (batchError) {
            console.error('Error processing batch:', batchError);
          }
          
          // Small delay between batches
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        
        return { success: true, data: newFillLevels };
      }, 'normal');

      if (result.success && result.data) {
        setBinFillLevels(prevLevels => ({
          ...prevLevels,
          ...result.data
        }));
        
        await saveBinFillLevels({ ...binFillLevels, ...result.data });
        console.log('Updated bin fill levels from Firebase:', Object.keys(result.data).length);
      }
      
    } catch (error) {
      console.error('Error updating fill levels from Firebase:', error);
      // Fallback to cached data
      await loadBinFillLevels();
    }
  }, [binLocations, getMultipleBinsFillLevels, saveBinFillLevels, binFillLevels, queueApiCall]);

  // NEW: Optimized periodic updates with proper cleanup
  useEffect(() => {
    if (!isAuthenticated || !user || binLocations.length === 0) return;

    // Set up less frequent fill level updates
    const fillLevelInterval = setInterval(() => {
      updateBinFillLevelsFromFirebase();
    }, RATE_LIMITS.FILL_LEVEL_UPDATE_INTERVAL);

    intervalRefs.current.fillLevel = fillLevelInterval;

    // Initial load with delay
    const initialTimeout = setTimeout(() => {
      updateBinFillLevelsFromFirebase();
    }, 2000);

    return () => {
      clearTimeout(initialTimeout);
      if (intervalRefs.current.fillLevel) {
        clearInterval(intervalRefs.current.fillLevel);
        intervalRefs.current.fillLevel = null;
      }
    };
  }, [isAuthenticated, user?.id, binLocations.length, updateBinFillLevelsFromFirebase]);

  // NEW: Optimized location tracking for navigation
  useEffect(() => {
    let locationSubscription = null;
    let watchId = null;
    
    if (isNavigating && journeyMode) {
      const watchLocation = async () => {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') return;
          
          locationSubscription = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.Balanced, // Changed from BestForNavigation
              timeInterval: 3000, // Increased from 1000ms to 3000ms
              distanceInterval: 10, // Increased from 2m to 10m
              enableHighAccuracy: false, // Reduced power consumption
            },
            (location) => {
              const now = Date.now();
              const lastLocationUpdate = lastApiCallRef.current.locationUpdate || 0;
              
              // Throttle location updates
              if (now - lastLocationUpdate < RATE_LIMITS.LOCATION_UPDATE_INTERVAL) {
                return;
              }
              
              lastApiCallRef.current.locationUpdate = now;
              
              const newLocation = {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              };
              
              const bearing = location.coords.heading !== null ? location.coords.heading : 
                            location.coords.speed > 1 ? calculateBearing(currentLocation, newLocation) : userBearing;
              
              setUserBearing(bearing);
              setCurrentLocation(newLocation);
              
              // Throttled navigation updates
              updateNavigationProgress(newLocation);
              updateRealTimePolyline(newLocation);
              
              // Less frequent map centering
              if (mapRef.current && now - (lastApiCallRef.current.mapCenter || 0) > 2000) {
                lastApiCallRef.current.mapCenter = now;
                mapRef.current.animateToRegion({
                  latitude: newLocation.latitude,
                  longitude: newLocation.longitude,
                  latitudeDelta: 0.005,
                  longitudeDelta: 0.005,
                }, 1000);
              }
            }
          );
          
        } catch (error) {
          console.error('Error watching location:', error);
        }
      };
      
      watchLocation();
    }
    
    return () => {
      if (locationSubscription) {
        locationSubscription.remove();
      }
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isNavigating, journeyMode, calculateBearing, currentLocation, userBearing]);

// Initial setup with proper cleanup
  useEffect(() => {
    let mounted = true;

    const setupInitialData = async () => {
      if (!mounted) return;
      
      // Stagger initial calls to prevent overwhelming the system
      await getCurrentLocation();
      
      await new Promise(resolve => setTimeout(resolve, 500));
      if (!mounted) return;
      
      await loadBinFillLevels();
      
      await new Promise(resolve => setTimeout(resolve, 500));
      if (!mounted) return;
      
      // Load other data...
    };

    setupInitialData();
    
    return () => {
      mounted = false;
      
      // Cleanup all intervals and timeouts
      Object.values(intervalRefs.current).forEach(interval => {
        if (interval) clearInterval(interval);
      });
    };
  }, [getCurrentLocation, loadBinFillLevels]);

  // Add new scheduling message
  const addSchedulingMessage = useCallback(async (message) => {
    const newMessage = {
      id: `schedule_${Date.now()}`,
      title: message.title || 'Schedule Update',
      message: message.message,
      type: 'scheduling',
      timestamp: new Date().toISOString(),
      read: false,
      scheduleId: message.scheduleId,
      binIds: message.binIds || [],
      ...message
    };

    setSchedulingMessages(prev => [newMessage, ...prev]);
    await saveSchedulingMessages([newMessage, ...schedulingMessages]);
  }, [schedulingMessages, saveSchedulingMessages]);

  // Mark scheduling message as read
  const markSchedulingMessageAsRead = useCallback(async (messageId) => {
    setSchedulingMessages(prev => 
      prev.map(msg => 
        msg.id === messageId ? { ...msg, read: true } : msg
      )
    );
    
    const updatedMessages = schedulingMessages.map(msg => 
      msg.id === messageId ? { ...msg, read: true } : msg
    );
    await saveSchedulingMessages(updatedMessages);
  }, [schedulingMessages, saveSchedulingMessages]);

  // Clear scheduling messages
  const clearSchedulingMessages = useCallback(async () => {
    setSchedulingMessages([]);
    await AsyncStorage.removeItem(SCHEDULING_MESSAGES_KEY);
  }, []);

  const completeJourney = useCallback(() => {
    Alert.alert(
      '🎉 Journey Completed!',
      `Congratulations! You've completed the collection journey.\n\n📊 Summary:\n• Bins collected: ${completedStops.size}\n• Total stops: ${selectedBinsForPickup.length}`,
      [
        {
          text: 'Finish',
          onPress: () => {
            // Reset all states including new ones
            setJourneyMode(false);
            setJourneySchedule(null);
            setJourneyPolyline([]);
            setRealTimePolyline([]); // New
            setPassedPolylinePoints(new Set()); // New
            setUserBearing(0); // New
            setCurrentJourneyStop(0);
            setCompletedStops(new Set());
            setSelectedBinsForPickup([]);
            setIsNavigating(false);
            setCurrentRoute(null);
            setCurrentStepIndex(0);
            setNavigationInstructions([]);
            setEstimatedDuration('');
            setRemainingDistance('');

            addSchedulingMessage({
            title: '✅ Collection Journey Completed',
            message: `Successfully completed collection journey. Collected ${completedStops.size} out of ${selectedBinsForPickup.length} bins`,
            scheduleId: journeySchedule?.id,
            binIds: selectedBinsForPickup.map(bin => bin.binId),
            priority: 'normal'
          });
            
            if (journeySchedule?.onJourneyComplete) {
              journeySchedule.onJourneyComplete();
            }
          }
        }
      ]
    );
  }, [completedStops.size, selectedBinsForPickup.length, journeySchedule, addSchedulingMessage]);
  //Overlay instruction guide
  const NavigationInstructionsOverlay = useCallback(() => {
    if (!isNavigating || !navigationInstructions.length) return null;
    
    const currentInstruction = navigationInstructions[currentStepIndex];
    if (!currentInstruction) return null;
    
    return (
      <View style={styles.navigationOverlay}>
        <View style={styles.navigationHeader}>
          <Icon name="navigation" size={scale(20)} color="#00C853" />
          <View style={styles.navigationInfo}>
            <Text style={styles.navigationDistance}>{remainingDistance}</Text>
            <Text style={styles.navigationDuration}>{estimatedDuration}</Text>
          </View>
        </View>
        <View style={styles.instructionContainer}>
          <Text style={styles.instructionText}>{currentInstruction.instruction}</Text>
          <View style={styles.instructionWindow}>
            <Text style={styles.instructionDistance}>
              in {currentInstruction.distance}
            </Text>
            <TouchableOpacity 
          style={styles.stopNavigationButton}
          onPress={() => {
            Alert.alert(
              'Stop Navigation',
              'Are you sure you want to stop navigation?',
              [
                { text: 'Cancel' },
                { 
                  text: 'Stop', 
                  style: 'destructive',
                  onPress: () => {
                    setIsNavigating(false);
                    setCurrentStepIndex(0);
                  }
                }
              ]
            );
          }}
        >
          <Icon name="stop" size={scale(16)} color="#ff4444" />
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.googleMapsButton}
          onPress={openInGoogleMaps}
        >
          <Icon name="map" size={scale(16)} color="#4285F4" />
        </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }, [isNavigating, navigationInstructions, currentStepIndex, remainingDistance, estimatedDuration]);

  // Handle bin press with selection mode support
  const handleBinPress = useCallback((bin) => {
  if (journeyMode) {
    // Journey mode - mark bin as collected
    const binKey = bin.id || bin._id || bin.binId;
    
    Alert.alert(
      'Bin Collection',
      `Mark this bin as collected?\n\nLocation: ${bin.location}\nOwner: ${bin.userName || bin.ownerName || 'Unknown'}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Collected',
          style: 'default',
          onPress: async () => {
            setCompletedStops(prev => new Set([...prev, currentJourneyStop]));
            setBinFillLevels(prev => ({
                ...prev,
                [binKey]: 'empty'
              }));

            const updateResult = await updateBinFillLevel(bin.binId, 0, bin.capacity);

            if (!updateResult.success) {
              throw new Error(updateResult.message || 'Failed to update bin status');
            }
            
            //Save to local storage
            const updatedLevels = { ...binFillLevels, [binKey]: 'empty' };
            await saveBinFillLevels(updatedLevels);
            
            console.log('Bin marked as empty successfully:', updateResult);
            
            // Move to next stop
           // In the journey completion check, change this:
              if (currentJourneyStop < selectedBinsForPickup.length - 1) {

              // To this (add a check to exclude final destination):
              const actualBins = selectedBinsForPickup.filter(bin => !bin.isFinalDestination);
              if (currentJourneyStop < actualBins.length - 1) {
                const nextStop = currentJourneyStop + 1;
                setCurrentJourneyStop(nextStop);
                
                // Navigate to next bin
                const nextBin = actualBins[nextStop];
                // ... rest of navigation logic
              } else {
                // All bins collected, now navigate to final destination if it exists
                if (finalDestination) {
                  navigateToLocation({
                    latitude: finalDestination.latitude,
                    longitude: finalDestination.longitude
                  });
                  // Show message that bins are complete, heading to final destination
                  Alert.alert('Bins Collected!', 'All bins collected. Heading to final destination.');
                } else {
                  completeJourney();
                }
              }
            }
          }
        }
      ]
    );
  } else if (binSelectionMode) {
    // Selection mode logic (existing)
    const binKey = bin.id || bin._id || bin.binId;
    const isSelected = selectedBinsForPickup.some(b => (b.id || b._id || b.binId) === binKey);
    
    if (isSelected) {
      setSelectedBinsForPickup(prev => 
        prev.filter(b => (b.id || b._id || b.binId) !== binKey)
      );
    } else {
      if (selectedBinsForPickup.length < maxBinSelection) {
        const binWithDistance = currentLocation ? {
          ...bin,
          distance: calculateDistance(
            currentLocation.latitude,
            currentLocation.longitude,
            parseFloat(bin.latitude),
            parseFloat(bin.longitude)
          )
        } : bin;
        
        setSelectedBinsForPickup(prev => [...prev, binWithDistance]);
      } else {
        Alert.alert(
          'Selection Limit Reached',
          `You can only select up to ${maxBinSelection} bins for pickup.`,
          [{ text: 'OK' }]
        );
      }
    }
  } else {
    // Normal mode - show bin details (existing logic)
    const binKey = bin.id || bin._id || bin.binId;
    const currentFillLevel = binFillLevels[binKey] || 'empty';
    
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
      }
    }, [binFillLevels, getRandomLastEmptied, binSelectionMode, journeyMode, selectedBinsForPickup, maxBinSelection, currentLocation, calculateDistance, currentJourneyStop.getBinFillLevel, updateBinFillLevel]);

  // Navigate map to specific location
  const navigateToLocation = useCallback((location, region = null) => {
    if (mapRef.current && location) {
      const targetRegion = region || {
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
      
      mapRef.current.animateToRegion(targetRegion, 1000);
    }
  }, []);

  // Handle schedule pickup button press
  const handleSchedulePickup = useCallback(() => {
    setShowScheduleModal(true);
  }, []);

  

  //Final destination marker
  const FinalDestinationMarker = useCallback(() => {
    if (!journeyMode || !finalDestination) return null;

    return (
      <Marker
        coordinate={{
          latitude: finalDestination.latitude,
          longitude: finalDestination.longitude
        }}
        title="Final Destination"
        description={finalDestination.name}
      >
        <View style={styles.finalDestinationMarker}>
          <Icon name="flag" size={24} color="#ff4444" />
          <Text style={styles.finalDestinationText}>END</Text>
        </View>
      </Marker>
    );
  }, [journeyMode, finalDestination]);

  const FinalDestinationModal = useCallback(() => {
    const [customLat, setCustomLat] = useState('');
    const [customLng, setCustomLng] = useState('');
    const [customName, setCustomName] = useState('');

    const handleSaveCustomDestination = () => {
      if (!customLat || !customLng || !customName) {
        Alert.alert('Error', 'Please fill in all fields');
        return;
      }

      const lat = parseFloat(customLat);
      const lng = parseFloat(customLng);

      if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        Alert.alert('Error', 'Please enter valid coordinates');
        return;
      }

      setFinalDestination({
        latitude: lat,
        longitude: lng,
        name: customName,
        type: 'custom'
      });

      setShowFinalDestinationModal(false);
      setCustomLat('');
      setCustomLng('');
      setCustomName('');
    };

    return (
      <Modal
        visible={showFinalDestinationModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFinalDestinationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.finalDestinationModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Custom Final Destination</Text>
              <TouchableOpacity
                onPress={() => setShowFinalDestinationModal(false)}
                style={styles.closeButton}
              >
                <Icon name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Location Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="e.g., Main Depot, Office, Home"
                  placeholderTextColor="#999"
                />
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Latitude</Text>
                <TextInput
                  style={styles.textInput}
                  value={customLat}
                  onChangeText={setCustomLat}
                  placeholder="e.g., 6.6885"
                  placeholderTextColor="#999"
                  keyboardType="numeric"
                />
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Longitude</Text>
                <TextInput
                  style={styles.textInput}
                  value={customLng}
                  onChangeText={setCustomLng}
                  placeholder="e.g., -1.6244"
                  placeholderTextColor="#999"
                  keyboardType="numeric"
                />
              </View>
              
              <TouchableOpacity 
                style={styles.getCurrentLocationButton}
                onPress={() => {
                  if (currentLocation) {
                    setCustomLat(currentLocation.latitude.toString());
                    setCustomLng(currentLocation.longitude.toString());
                    setCustomName('Current Location');
                  }
                }}
              >
                <Icon name="my-location" size={20} color="#00C853" />
                <Text style={styles.getCurrentLocationText}>Use Current Location</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalFooter}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setShowFinalDestinationModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.saveButton}
                onPress={handleSaveCustomDestination}
              >
                <Text style={styles.saveButtonText}>Save Destination</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }, [showFinalDestinationModal, currentLocation]);

const updateRealTimePolyline = useCallback((userLocation) => {
  if (!journeyPolyline.length || !userLocation) return;
  
  // Find closest point with better algorithm
  let closestIndex = 0;
  let minDistance = Number.MAX_VALUE;
  let secondClosestDistance = Number.MAX_VALUE;
  
  journeyPolyline.forEach((point, index) => {
    const distance = calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      point.latitude,
      point.longitude
    );
    
    if (distance < minDistance) {
      secondClosestDistance = minDistance;
      minDistance = distance;
      closestIndex = index;
    } else if (distance < secondClosestDistance) {
      secondClosestDistance = distance;
    }
  });
  
  // Only update if we're reasonably close to the route (within 100 meters)
  if (minDistance < 0.1) {
    // Mark passed points more intelligently
    const newPassedPoints = new Set();
    
    // Look ahead to prevent flickering
    const lookaheadIndex = Math.min(closestIndex + 5, journeyPolyline.length - 1);
    
    for (let i = 0; i <= lookaheadIndex; i++) {
      newPassedPoints.add(i);
    }
    setPassedPolylinePoints(newPassedPoints);
    
    // Create smoother remaining route
    const remainingRoute = [
      userLocation,
      ...journeyPolyline.slice(Math.max(0, closestIndex - 2))
    ];
    setRealTimePolyline(remainingRoute);
    
    // Update remaining distance more accurately
    const remainingDistance = journeyPolyline.slice(closestIndex).reduce((total, point, index, arr) => {
      if (index === 0) return total;
      return total + calculateDistance(
        arr[index - 1].latitude,
        arr[index - 1].longitude,
        point.latitude,
        point.longitude
      );
    }, calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      journeyPolyline[closestIndex].latitude,
      journeyPolyline[closestIndex].longitude
    ));
    
    setRemainingDistance(`${remainingDistance.toFixed(1)} km`);
    }
  }, [journeyPolyline, calculateDistance]);

const selectFinalDestination = useCallback(() => {
  Alert.alert(
    'Select Final Destination',
    'Choose where you want to end your collection journey:',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Use Current Location',
        onPress: () => {
          if (currentLocation) {
            setFinalDestination({
              latitude: currentLocation.latitude,
              longitude: currentLocation.longitude,
              name: 'Current Location',
              type: 'current'
            });
          }
        }
      },
      {
        text: 'Depot/Office',
        onPress: () => {
          setFinalDestination({
            latitude: 6.66729, // Kumasi center - replace with actual depot coordinates
            longitude: -1.5619,
            name: 'Collection Depot',
            type: 'depot'
          });
        }
      },
      {
        text: 'Custom Location',
        onPress: () => setShowFinalDestinationModal(true)
      }
    ]
  );
}, [currentLocation]);


useEffect(() => {
  let locationSubscription = null;
  let watchId = null;
  
    if (isNavigating && journeyMode) {
      const watchLocation = async () => {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') return;
          
          // Use more aggressive location tracking
          locationSubscription = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.BestForNavigation, // Changed from High to BestForNavigation
              timeInterval: 1000, // Update every 1 second (was 2000)
              distanceInterval: 2, // Update every 2 meters (was 5)
              enableHighAccuracy: true, // Added explicit high accuracy
            },
            (location) => {
              const newLocation = {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              };
              
              // Get more accurate bearing
              const bearing = location.coords.heading !== null ? location.coords.heading : 
                            location.coords.speed > 1 ? calculateBearing(currentLocation, newLocation) : userBearing;
              
              setUserBearing(bearing);
              setCurrentLocation(newLocation);
              
              // Update navigation with better frequency
              updateNavigationProgress(newLocation);
              updateRealTimePolyline(newLocation);
              
              // Auto-center map on user location during navigation
              if (mapRef.current) {
                mapRef.current.animateToRegion({
                  latitude: newLocation.latitude,
                  longitude: newLocation.longitude,
                  latitudeDelta: 0.005, // Smaller delta for closer zoom
                  longitudeDelta: 0.005,
                }, 500);
              }
            }
          );
          
          // Fallback to device's GPS if available
          if (navigator.geolocation) {
            watchId = navigator.geolocation.watchPosition(
              (position) => {
                const newLocation = {
                  latitude: position.coords.latitude,
                  longitude: position.coords.longitude,
                };
                setCurrentLocation(newLocation);
              },
              (error) => console.log('GPS error:', error),
              {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 1000,
              }
            );
          }
          
        } catch (error) {
          console.error('Error watching location:', error);
        }
      };
      
      watchLocation();
    }
    
    return () => {
      if (locationSubscription) {
        locationSubscription.remove();
      }
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isNavigating, journeyMode]);

  const calculateBearing = useCallback((start, end) => {
    if (!start || !end) return 0;
    
    const startLat = start.latitude * Math.PI / 180;
    const startLng = start.longitude * Math.PI / 180;
    const endLat = end.latitude * Math.PI / 180;
    const endLng = end.longitude * Math.PI / 180;
    
    const dLng = endLng - startLng;
    
    const y = Math.sin(dLng) * Math.cos(endLat);
    const x = Math.cos(startLat) * Math.sin(endLat) - 
            Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLng);
    
    const bearing = Math.atan2(y, x) * 180 / Math.PI;
    return (bearing + 360) % 360;
  }, []);

  //Current Location Marker
  const CurrentLocationMarker = useCallback(() => {
  if (!currentLocation) return null;
  
  if (journeyMode && isNavigating) {
    // Enhanced triangle marker for navigation
    return (
      <Marker
        coordinate={currentLocation}
        title="Your Location"
        description="Navigation active"
        anchor={{ x: 0.5, y: 0.5 }}
        flat={true}
        rotation={userBearing}
        tracksViewChanges={false} // Optimize performance
      >
        <View style={styles.navigationMarker}>
          <View style={[
            styles.navigationTriangle, 
            { 
              transform: [{ rotate: `${userBearing}deg` }],
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.3,
              shadowRadius: 4,
            }
          ]}>
            <Icon name="navigation" size={scale(20)} color="#00C853" />
          </View>
        </View>
      </Marker>
    );
  } else {
    // Enhanced circular marker with pulse animation
    return (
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
    );
  }
}, [currentLocation, journeyMode, isNavigating, userBearing]);

  // Generate journey polyline
  const generateJourneyPolyline = useCallback(async (bins, startLocation) => {
    if (!bins || bins.length === 0) return;
    
    try {
      setIsNavigating(true);
      setIsCompleted(false);
      // Show immediate loading state for navigation
      // setNavigationInstructions([{
      //   instruction: "Calculating route... Please wait",
      //   distance: "Loading...",
      //   duration: "Loading...",
      //   maneuver: 'straight'
      // }]);
    setCurrentStepIndex(0);
      const start = startLocation || currentLocation || kumasiCenter;
      
      // Create waypoints array
      const waypoints = bins.map(bin => ({
        location: `${bin.coordinates.latitude},${bin.coordinates.longitude}`,
        stopover: true
      }));
      
      // Build the directions API request
      const origin = `${start.latitude},${start.longitude}`;
      const destination = `${bins[bins.length - 1].coordinates.latitude},${bins[bins.length - 1].coordinates.longitude}`;
      
      // For multiple waypoints, we need to optimize the route
      const waypointsStr = waypoints.slice(0, -1).map(wp => wp.location).join('|');
      
      const url = `${DIRECTIONS_API_URL}?` +
        `origin=${origin}&` +
        `destination=${destination}&` +
        (waypointsStr ? `waypoints=optimize:true|${waypointsStr}&` : '') +
        `mode=driving&` +
        `key=${GOOGLE_MAPS_API_KEY}`;
      
      console.log('Fetching directions from Google Maps API...');
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.routes.length > 0) {
        const route = data.routes[0];
        
        // Decode the main route polyline
        const decodedPolyline = decode(route.overview_polyline.points).map(point => ({
          latitude: point[0],
          longitude: point[1]
        }));
        
        setJourneyPolyline(decodedPolyline);
        setCurrentRoute(route);
        
        // Extract turn-by-turn instructions
        const instructions = [];
        route.legs.forEach((leg, legIndex) => {
          leg.steps.forEach((step, stepIndex) => {
            instructions.push({
              legIndex,
              stepIndex,
              instruction: step.html_instructions.replace(/<[^>]*>/g, ''), // Remove HTML tags
              distance: step.distance.text,
              duration: step.duration.text,
              maneuver: step.maneuver || 'straight',
              startLocation: {
                latitude: step.start_location.lat,
                longitude: step.start_location.lng
              },
              endLocation: {
                latitude: step.end_location.lat,
                longitude: step.end_location.lng
              }
            });
          });
        });
      
      setNavigationInstructions(instructions);
      setCurrentStepIndex(0);
      
      // Set total duration and distance
      const totalDuration = route.legs.reduce((sum, leg) => sum + leg.duration.value, 0);
      const totalDistance = route.legs.reduce((sum, leg) => sum + leg.distance.value, 0);
      
      setEstimatedDuration(`${Math.ceil(totalDuration / 60)} min`);
      setRemainingDistance(`${(totalDistance / 1000).toFixed(1)} km`);
      
      console.log(`Route generated: ${decodedPolyline.length} points, ${instructions.length} instructions`);
      
      // Start navigation
      startTurnByTurnNavigation(instructions[0]);
      
    } else {
      console.error('Directions API error:', data.status, data.error_message);
      Alert.alert(
        'Navigation Error', 
        'Could not get directions. Using simplified route.',
        [{ text: 'OK' }]
      );
      // Fallback to your existing simple polyline generation
      generateSimplePolyline(bins, start);
    }
    
    } catch (error) {
      console.error('Error generating journey polyline:', error);
      Alert.alert(
        'Network Error', 
        'Could not connect to navigation service. Using offline route.',
        [{ text: 'OK' }]
      );
      // Fallback to simple polyline
      generateSimplePolyline(bins, startLocation);
    }
  }, [currentLocation]);

  // Handle navigation from schedule pickup to map
  const handleNavigateToMapEnhanced = useCallback((params) => {
    console.log('Navigate to map with params:', params);
    
    if (params.mode === 'selection') {
      // Selection mode for bin picking (existing code)
      setBinSelectionMode(true);
      setMaxBinSelection(params.maxSelection || 7);
      setSelectedBinsForPickup(params.selectedBins || []);
      
      setShowScheduleModal(false);
      
      if (params.targetLocation) {
        navigateToLocation(params.targetLocation);
      }
      
      Alert.alert(
        'Bin Selection Mode',
        'Tap on bins to select them for pickup. Tap "Done" when finished selecting.',
        [{ text: 'Got it!' }]
      );
    } else if (params.mode === 'journey') {
      // Check if final destination is set, if not prompt user to select
      if (!finalDestination) {
        Alert.alert(
          'Final Destination Required',
          'Please select where you want to end your collection journey.',
          [
            { text: 'Select Now', onPress: selectFinalDestination }
          ]
        );
        return;
      }

      // Journey mode with Google Maps navigation
      setJourneyMode(true);
      setJourneySchedule(params.schedule);
      setSelectedBinsForPickup(params.bins || []);
      setCurrentJourneyStop(0);
      setCompletedStops(new Set());
      setCurrentStepIndex(0);
      
      setShowScheduleModal(false);
      
      // Generate Google Maps route with final destination
      const binsWithFinalDestination = [...(params.bins || [])];
      if (finalDestination) {
        binsWithFinalDestination.push({
          binId: 'final_destination',
          location: finalDestination.name,
          coordinates: {
            latitude: finalDestination.latitude.toString(),
            longitude: finalDestination.longitude.toString()
          },
          isFinalDestination: true
        });
      }
      
      generateJourneyPolyline(binsWithFinalDestination, params.currentLocation);
      
      // Navigate to first stop
      if (params.bins && params.bins.length > 0) {
        navigateToLocation({
          latitude: parseFloat(params.bins[0].coordinates.latitude),
          longitude: parseFloat(params.bins[0].coordinates.longitude)
        });
      }

      addSchedulingMessage({
        title: '🚚 Collection Journey Started',
        message: `Started collection journey with ${params.bins?.length || 0} bins scheduled. Final destination: ${finalDestination.name}`,
        scheduleId: params.schedule?.id,
        binIds: params.bins?.map(bin => bin.binId) || [],
        priority: 'normal'
      });
      
      Alert.alert(
        '🚚 Navigation Ready',
        `Journey route created with final destination: ${finalDestination.name}`,
        [
          { 
            text: 'Start Navigation', 
            onPress: () => {
              setIsNavigating(true);
              console.log('Turn-by-turn navigation started');
            }
          }
        ]
      );
    }
  }, [navigateToLocation, generateJourneyPolyline, addSchedulingMessage, finalDestination, selectFinalDestination]);

  const generateSimplePolyline = useCallback((bins, startLocation) => {
    const start = startLocation || currentLocation || kumasiCenter;
    const points = [start];
    
    bins.forEach(bin => {
      points.push({
        latitude: parseFloat(bin.coordinates.latitude),
        longitude: parseFloat(bin.coordinates.longitude)
      });
    });
    
    const routePoints = [];
    for (let i = 0; i < points.length - 1; i++) {
      const segment = generateRouteSegment(points[i], points[i + 1]);
      routePoints.push(...segment);
    }
    
    setJourneyPolyline(routePoints);
  }, [currentLocation, generateRouteSegment]);


  const startTurnByTurnNavigation = useCallback((firstInstruction) => {
    if (!firstInstruction) return;
    
    Alert.alert(
      '🧭 Navigation Started',
      firstInstruction.instruction,
      [
        {
          text: 'Got it!',
          onPress: () => {
            // You could add voice instructions here using expo-speech
            console.log('First instruction:', firstInstruction.instruction);
          }
        }
      ]
    );
  }, []);

  // Add this function to update navigation as user moves
  const updateNavigationProgress = useCallback((userLocation) => {
  if (!isNavigating || !navigationInstructions.length || !userLocation) return;
  
  const currentInstruction = navigationInstructions[currentStepIndex];
  if (!currentInstruction) return;
  
  // Calculate distance to next instruction point
  const distanceToNext = calculateDistance(
    userLocation.latitude,
    userLocation.longitude,
    currentInstruction.endLocation.latitude,
    currentInstruction.endLocation.longitude
  );
  
  // More aggressive instruction advancement (within 25 meters instead of 50)
  if (!isCompleted && distanceToNext < 0.025) {
    setIsCompleted(true);
    const nextStepIndex = currentStepIndex + 1;
    
    if (nextStepIndex < navigationInstructions.length) {
      setIsCompleted(false);
      setCurrentStepIndex(nextStepIndex);
      const nextInstruction = navigationInstructions[nextStepIndex];
      
      // Show next instruction with sound/vibration
      Alert.alert(
        '🧭 Next Turn',
        nextInstruction.instruction,
        [{ text: 'OK' }]
      );
      
    }
  }
  
  // Update remaining distance to current instruction
  const distanceText = distanceToNext < 0.001 ? 
    `${Math.round(distanceToNext * 1000)}m` : 
    `${distanceToNext.toFixed(1)}km`;
  
  setRemainingDistance(distanceText);
}, [isNavigating, navigationInstructions, currentStepIndex, calculateDistance]);

  const openInGoogleMaps = useCallback(() => {
    if (!selectedBinsForPickup.length || !currentLocation) {
      Alert.alert('Error', 'No bins selected or current location not available');
      return;
    }
    
    Alert.alert(
      'Open in Google Maps',
      'Choose navigation option:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Single Destination',
          onPress: () => {
            const currentBin = selectedBinsForPickup[currentJourneyStop];
            if (currentBin) {
              const destination = `${currentBin.coordinates.latitude},${currentBin.coordinates.longitude}`;
              const url = `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`;
              Linking.openURL(url).catch(() => {
                Alert.alert('Error', 'Could not open Google Maps');
              });
            }
          }
        },
        {
          text: 'Multi-Stop Route',
          onPress: () => {
            // Create waypoints for Google Maps
            const waypoints = selectedBinsForPickup
              .slice(0, 8) // Google Maps URL has limits
              .map(bin => `${bin.coordinates.latitude},${bin.coordinates.longitude}`)
              .join('|');
            
            const destination = selectedBinsForPickup[selectedBinsForPickup.length - 1];
            const destStr = `${destination.coordinates.latitude},${destination.coordinates.longitude}`;
            
            let url = `https://www.google.com/maps/dir/?api=1&destination=${destStr}&travelmode=driving`;
            if (selectedBinsForPickup.length > 1) {
              url += `&waypoints=${waypoints}`;
            }
            
            Linking.openURL(url).catch(() => {
              Alert.alert('Error', 'Could not open Google Maps');
            });
          }
        }
      ]
    );
  }, [selectedBinsForPickup, currentLocation, currentJourneyStop]);  


  //Generate routes
  const generateRouteSegment = (start, end) => {
  const points = [];
  const steps = 10; // Number of intermediate points
  
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const lat = start.latitude + (end.latitude - start.latitude) * ratio;
    const lng = start.longitude + (end.longitude - start.longitude) * ratio;
    
    // Add slight curve to simulate road following
    const curve = Math.sin(ratio * Math.PI) * 0.001;
    
      points.push({
        latitude: lat + curve,
        longitude: lng + curve
      });
    }
    
    return points;
  };

  // Handle map press
  const handleMapPress = useCallback((event) => {
    if (binSelectionMode) {
      // Don't show coordinates in selection mode
      return;
    }
    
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
  }, [binSelectionMode]);

  const copyToClipboard = useCallback(async (text) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied!', 'Coordinates copied to clipboard.');
  }, []);

  // Handle refresh
  const handleRefresh = useCallback(async () => {
    if (user && isAuthenticated) {
      console.log('Refreshing bin data for role:', user.role);
      try {
        await refreshData(
          user.role || 'consumer', 
          user.id || user.uid, 
          user.name || user.username
        );
      } catch (error) {
        console.error('Error during refresh:', error);
        Alert.alert('Refresh Error', 'Failed to refresh bin data. Please try again.');
      }
    }
  }, [user?.id, user?.role, isAuthenticated, refreshData]);

  // Initialize fill levels
  const initializeFillLevels = useCallback(async () => {
    if (binLocations.length === 0) return;

    setBinFillLevels(prevLevels => {
      const newFillLevels = { ...prevLevels };
      let hasNewBins = false;

      binLocations.forEach(bin => {
        const binKey = bin.id || bin._id || bin.binId;
        if (!newFillLevels[binKey]) {
          newFillLevels[binKey] = getRandomFillLevel();
          hasNewBins = true;
        }
      });

      if (hasNewBins) {
        saveBinFillLevels(newFillLevels);
        console.log('Initialized fill levels for new bins');
        return newFillLevels;
      }
      
      return prevLevels;
    });
  }, [binLocations.length, getRandomFillLevel, saveBinFillLevels]);

  // Notification functions
  const loadNotifications = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEY);
      if (stored) {
        const notifications = JSON.parse(stored);
        setInAppNotifications(notifications);
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  }, []);

  const saveNotifications = useCallback(async (notifications) => {
    try {
      await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(notifications));
    } catch (error) {
      console.error('Error saving notifications:', error);
    }
  }, []);

  const markNotificationAsRead = useCallback(async (notificationId) => {
    setInAppNotifications(prev => {
      const updated = prev.map(notif => 
        notif.id === notificationId ? { ...notif, read: true } : notif
      );
      saveNotifications(updated);
      return updated;
    });
  }, [saveNotifications]);

  const clearNotifications = useCallback(async () => {
    setInAppNotifications([]);
    await AsyncStorage.removeItem(NOTIFICATION_STORAGE_KEY);
    console.log('Cleared all notifications');
  }, []);

  // Handle schedule pickup close
  const handleSchedulePickupClose = useCallback(() => {
    setShowScheduleModal(false);
    if (onSchedulePickupClose) {
      onSchedulePickupClose();
    }
  }, [onSchedulePickupClose]);

  const exitSelectionMode = useCallback(() => {
    setBinSelectionMode(false);
    // Return to schedule pickup with selected bins
    setShowScheduleModal(true);
}, []);

  // Memoized stats
  const stats = useMemo(() => {
    const totalBins = binLocations.length;
    const fullBins = Object.entries(binFillLevels).filter(([binKey, level]) => {
      const binExists = binLocations.some(bin => 
        (bin.id || bin._id || bin.binId) === binKey
      );
      return binExists && level === 'full';
    }).length;
    const availableBins = totalBins - fullBins;

    return { totalBins, fullBins, availableBins };
  }, [binLocations.length, binFillLevels]);

  const unreadCount = useMemo(() => {
    const binNotificationCount = inAppNotifications.filter(notif => !notif.read).length;
    const schedulingMessageCount = schedulingMessages.filter(msg => !msg.read).length;
    return binNotificationCount + schedulingMessageCount;
  }, [inAppNotifications.length, schedulingMessages.length]);
  
  //Updatate all unread messages
  useEffect(() => {
    setAllUnreadCount(unreadCount);
  }, [unreadCount]);

// 1. Fix the binMarkers useMemo to use correct journey indexing
  const binMarkers = useMemo(() => {
    return binLocations.map((bin, index) => {
      const binKey = bin.id || bin._id || bin.binId;
      const currentFillLevel = binFillLevels[binKey] || 'empty';
      const isSelected = selectedBinsForPickup.some(b => (b.id || b._id || b.binId) === binKey);
      
      // FIX: Find the correct journey index for this bin
      const journeyIndex = journeyMode ? 
        selectedBinsForPickup.findIndex(b => (b.id || b._id || b.binId) === binKey) : -1;
      const isInJourney = journeyIndex !== -1;
      const isCompleted = journeyMode && completedStops.has(journeyIndex);
      const isCurrent = journeyMode && currentJourneyStop === journeyIndex;
      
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
          key={`marker-${binKey}`}
          coordinate={coordinate}
          onPress={() => handleBinPress(bin)}
        >
          <View style={[
            styles.binMarker, 
            { backgroundColor: getBinColor(currentFillLevel) },
            binSelectionMode && isSelected && styles.selectedBinMarker,
            journeyMode && isCurrent && styles.currentJourneyMarker,
            journeyMode && isCompleted && styles.completedJourneyMarker
          ]}>
            <Text style={styles.binIcon}>
              {journeyMode && isCompleted ? '✅' : '🗑️'}
            </Text>
            {currentFillLevel === 'full' && !binSelectionMode && !journeyMode && (
              <View style={styles.alertBadge}>
                <Text style={styles.alertText}>!</Text>
              </View>
            )}
            {binSelectionMode && isSelected && (
              <View style={styles.selectionBadge}>
                <Text style={styles.selectionText}>✓</Text>
              </View>
            )}
            {/* FIX: Only show journey numbers for bins that are actually in the journey */}
            {journeyMode && isInJourney && (
              <View style={[
                isCurrent ? styles.currentStopBadge : styles.journeyStopBadge,
                isCompleted && styles.completedStopBadge
              ]}>
                <Text style={[
                  isCurrent ? styles.currentStopText : styles.journeyStopText,
                  isCompleted && styles.completedStopText
                ]}>
                  {journeyIndex + 1}
                </Text>
              </View>
            )}
          </View>
        </Marker>
      );
    }).filter(Boolean);
  }, [binLocations.length, binFillLevels, handleBinPress, getBinColor, binSelectionMode, journeyMode, selectedBinsForPickup, completedStops, currentJourneyStop]);
  
  
 
  // Initial setup
  useEffect(() => {
    let mounted = true;

    const setupInitialData = async () => {
      if (!mounted) return;
      
      await getCurrentLocation();
      await loadNotifications();
      await loadSchedulingMessages();
      await loadBinFillLevels();
    };

    setupInitialData();
    
    return () => {
      mounted = false;
    };
  }, []);

  // Initialize fill levels when bins change
  useEffect(() => {
    if (binLocations.length > 0) {
      updateBinFillLevelsFromFirebase();
      //initializeFillLevels();
    }
  }, [binLocations.length, updateBinFillLevelsFromFirebase]);

  useEffect(() => {
    if (!isAuthenticated || !user || binLocations.length === 0) return;

    // Set up periodic fill level updates (every 5 minutes)
    const fillLevelInterval = setInterval(() => {
      updateBinFillLevelsFromFirebase();
    }, 5 * 60 * 1000);

    intervalRefs.current.fillLevel = fillLevelInterval;

    return () => {
      if (intervalRefs.current.fillLevel) {
        clearInterval(intervalRefs.current.fillLevel);
      }
    };
  }, [isAuthenticated, user?.id, binLocations.length, updateBinFillLevelsFromFirebase]);

  // Show loading screen
  if (authLoading || (isAuthenticated && !isInitializedRef.current && binsLoading)) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Osense Bins</Text>
            <Text style={styles.loadingText}>
              {authLoading ? 'Authenticating...' : 'Loading bins...'}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.locationText}>📍 Kumasi, Ghana</Text>
          </View>
        </View>

        <View style={styles.authRequiredContainer}>
          <Icon name="hourglass-empty" size={64} color="#ccc" />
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

  // Show authentication required screen
  if (!isAuthenticated || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Kumasi Waste Bins</Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.locationText}>📍 Kumasi, Ghana</Text>
          </View>
        </View>

        <View style={styles.authRequiredContainer}>
          <Icon name="lock" size={64} color="#ccc" />
          <Text style={styles.authRequiredText}>Authentication Required</Text>
          <Text style={styles.authRequiredSubtext}>
            Please sign in to view bin locations
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>oSense Bins</Text>
          <Text style={styles.userRoleText}>
            {user.role === 'collector' ? `Collector View (${binLocations.length} bins)` : `My Bins (${binLocations.length})`}
          </Text>
          {binsLoading && (
            <Text style={styles.loadingText}>Loading bins...</Text>
          )}
        </View>
        <View style={styles.headerRight}>
          {/* Schedule Pickup Button - Only for collectors */}
          {user.role === 'collector' && (
            <TouchableOpacity 
              style={styles.scheduleButton}
              onPress={handleSchedulePickup}
            >
              <Icon name="schedule" size={20} color="#00C853" />
            </TouchableOpacity>
          )}

          {/* Journey Mode Controls */}
          {journeyMode && (
            <View style={styles.journeyIndicator}>
              <Icon name="navigation" size={16} color="blue" />
            </View>
          )}
          
          {/* Selection Mode Controls */}
          {binSelectionMode && (
            <View style={styles.selectionControls}>
              <Text style={styles.selectionCounter}>
                {selectedBinsForPickup.length}/{maxBinSelection}
              </Text>
              <TouchableOpacity 
                style={styles.doneButton}
                onPress={exitSelectionMode}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          )}
          
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={handleRefresh}
            disabled={binsLoading}
          >
            <Icon name="refresh" size={20} color="#6b7280" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.notificationButton}
            onPress={() => setShowNotificationsPage(true)}
          >
            <Icon name="notifications" size={24} color="#6b7280" />
            {allUnreadCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.badgeText}>{allUnreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Selection Mode Banner */}
      {binSelectionMode && (
        <View style={styles.selectionBanner}>
          <Icon name="touch-app" size={20} color="#00C853" />
          <Text style={styles.selectionBannerText}>
            Tap bins to select for pickup ({selectedBinsForPickup.length} selected)
          </Text>
        </View>
      )}

      {/* Map */}
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={kumasiCenter}
          provider={PROVIDER_GOOGLE}
          showsUserLocation= {journeyMode?false:true}
          showsMyLocationButton={true}
          onMapReady={() => setMapReady(true)}
          onPress={handleMapPress}
        >
          {/* Current Location Marker - Use component */}
          <CurrentLocationMarker />
          <FinalDestinationMarker />

          {/* Passed route (gray/completed) */}
          {journeyMode && passedPolylinePoints.size > 0 && (
            <Polyline
              coordinates={journeyPolyline.filter((_, index) => passedPolylinePoints.has(index))}
              strokeColor="#9CA3AF" // Gray color for completed route
              strokeWidth={6}
              lineJoin="round"
              lineCap="round"
              zIndex={1}
            />
          )}

          {/* Real-time remaining route (blue) */}
          {journeyMode && realTimePolyline.length > 0 && (
            <Polyline
              coordinates={realTimePolyline}
              strokeColor="#4285F4" // Google Maps blue
              strokeWidth={8}
              lineJoin="round"
              lineCap="round"
              zIndex={2}
            />
          )}

          {/* Original journey polyline (backup/fallback) */}
          {journeyMode && journeyPolyline.length > 0 && !realTimePolyline.length && (
            <Polyline
              coordinates={journeyPolyline}
              strokeColor="#4285F4"
              strokeWidth={8}
              lineJoin="round"
              lineCap="round"
            />
          )}

          {/* Bin Markers */}
          {binMarkers}
        </MapView>


        {/* Navigation Instructions Overlay */}
        <NavigationInstructionsOverlay />
      </View>

      {/* No Bins Message */}
      {!binsLoading && binLocations.length === 0 && (
        <View style={styles.noBinsContainer}>
          <Icon name="info" size={48} color="#6b7280" style={{ marginBottom: 12 }} />
          <Text style={styles.noBinsText}>
            {user?.role === 'collector' 
              ? 'No bins are currently registered in the system' 
              : 'You haven\'t registered any bins yet'}
          </Text>
          <Text style={styles.noBinsSubtext}>
            {user?.role === 'collector' 
              ? 'Bins registered by users will appear here' 
              : 'Register a bin to see it on the map'}
          </Text>
          <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh}>
            <Text style={styles.refreshButtonText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      )}

      {journeyMode && journeySchedule && (
        <View style={styles.journeyControlsOverlay}>
          <View style={styles.journeyProgressContainer}>
            <Icon name="navigation" size={scale(18)} color="#00C853" />
            <View style={styles.journeyInfoContainer}>
              <Text style={styles.journeyProgressText}>
                Stop {currentJourneyStop + 1} of {selectedBinsForPickup.length}
              </Text>
              <Text style={styles.journeyCollectedText}>
                Collected: {completedStops.size}
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.exitJourneyButtonOverlay}
              onPress={() => {
                Alert.alert(
                  'Exit Journey',
                  'Are you sure you want to exit the journey? Progress will be lost.',
                  [
                    { text: 'Cancel' },
                    { 
                      text: 'Exit', 
                      style: 'destructive',
                      onPress: completeJourney 
                    }
                  ]
                );
              }}
            >
              <Icon name="close" size={scale(16)} color="#ff4444" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Legend */}
      {!journeyMode && !journeySchedule && (
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Fill Level</Text>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#22c55e' }]} />
            <Text style={styles.legendText}>Empty</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#eab308' }]} />
            <Text style={styles.legendText}>Half Full</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#ef4444' }]} />
            <Text style={styles.legendText}>Full</Text>
          </View>
        </View>
      )}

      {/* Stats Panel */}
      {!journeyMode && !journeySchedule && (
        <View style={styles.stats}>
        <Text style={styles.statsTitle}>
          {user?.role === 'collector' ? 'System Summary' : 'My Bins'}
        </Text>
        <Text style={styles.statText}>Total Bins: {stats.totalBins}</Text>
        <Text style={[styles.statText, stats.fullBins > 0 && styles.alertStat]}>
          Full: {stats.fullBins}
        </Text>
        <Text style={styles.statText}>Available: {stats.availableBins}</Text>
      </View>
      )}
      

      {/* Schedule Pickup Modal */}
      {showScheduleModal && (
        <Modal
          animationType="slide"
          transparent={false}
          visible={showScheduleModal}
          onRequestClose={handleSchedulePickupClose}
        >
          <SchedulePickup 
            goBack={handleSchedulePickupClose}
            navigateToMap={handleNavigateToMapEnhanced}
            selectedBinsFromMap={selectedBinsForPickup}
          />
        </Modal>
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
            schedulingMessages={schedulingMessages}
            onClearNotifications={clearNotifications}
            onClearSchedulingMessages={clearSchedulingMessages}
            onMarkAsRead={markNotificationAsRead}
            onMarkSchedulingAsRead={markSchedulingMessageAsRead}
          />
        </Modal>
      )}

      {/* ADD THE FINAL DESTINATION MODAL HERE */}
      <FinalDestinationModal />


      {/* Bottom Sheet */}
      <BottomSheet
        isVisible={showBottomSheet}
        onVisibilityChange={setShowBottomSheet}
        selectedBin={selectedBin}
        onRefresh={handleRefresh}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  debugText: {
    fontSize: 12,
    color: '#666',
    padding: 8,
    textAlign: 'center',
  },
  header: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
  },
  userRoleText: {
    fontSize: 12,
    color: '#3b82f6',
    marginTop: 2,
    fontWeight: '500',
  },
  loadingText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  refreshButton: {
    marginRight: 12,
    padding: 4,
  },
  notificationButton: {
    position: 'relative',
    marginRight: 12,
    padding: 4,
  },
  notificationBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  locationText: {
    fontSize: 14,
    color: '#6b7280',
  },
  authRequiredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  authRequiredText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    textAlign: 'center',
  },
  authRequiredSubtext: {
    fontSize: 16,
    color: '#666',
    marginTop: 10,
    textAlign: 'center',
  },
  inAppNotification: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    backgroundColor: 'white',
    borderRadius: 8,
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
    padding: 16,
  },
  notificationText: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  notificationBody: {
    fontSize: 14,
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
    top: '50%',
    left: '50%',
    transform: [{ translateX: -120 }, { translateY: -80 }],
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
    width: 240,
    alignItems: 'center',
  },
  noBinsText: {
    textAlign: 'center',
    color: '#1f2937',
    marginBottom: 8,
    fontSize: 16,
    fontWeight: '500',
  },
  noBinsSubtext: {
    textAlign: 'center',
    color: '#6b7280',
    marginBottom: 16,
    fontSize: 14,
  },
  refreshButtonText: {
    color: '#3b82f6',
    fontSize: 16,
    fontWeight: '500',
  },
  binMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
    fontSize: 18,
    color: 'white',
  },
  alertBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  alertText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  currentLocationMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  currentLocationDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3b82f6',
    borderWidth: 2,
    borderColor: 'white',
  },
  legend: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
    minWidth: 120,
  },
  legendTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    color: '#6b7280',
  },
  stats: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
    minWidth: 120,
  },
  navigationTriangle: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 16,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#4285F4',
  },
  currentLocationPulse: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(66, 133, 244, 0.2)',
    position: 'absolute',
  },
  googleMapsButton: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(16),
    backgroundColor: '#e3f2fd',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: scale(8),
  },
  statsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  statText: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  alertStat: {
    color: '#ef4444',
    fontWeight: '600',
  },
  roleIndicator: {
    fontSize: scale(12),
    color: '#3b82f6',
    fontWeight: '600',
    marginTop: scale(8),
    textAlign: 'center',
  },
  scheduleButton:{
    paddingRight: scale(20),
  },
  currentJourneyMarker: {
    borderColor: '#ff8800',
    borderWidth: 4,
  },
  completedJourneyMarker: {
    backgroundColor: '#22c55e',
    borderColor: '#16a34a',
  },
  currentStopBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ff8800',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  currentStopText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  navigationOverlay: {
    position: 'absolute',
    top: verticalScale(72),
    left: scale(10),
    right: scale(160),
    backgroundColor: 'white',
    borderRadius: scale(12),
    padding: scale(16),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: verticalScale(4) },
    shadowOpacity: 0.25,
    shadowRadius: scale(8),
    elevation: 8,
    zIndex: 1000,
  },
  navigationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  navigationInfo: {
    marginLeft: scale(12),
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  navigationDistance: {
    fontSize: scale(16),
    fontWeight: '600',
    color: '#1f2937',
  },
  navigationDuration: {
    fontSize: scale(14),
    color: '#6b7280',
  },
  instructionContainer: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: verticalScale(12),
  },
  instructionText: {
    fontSize: scale(14),
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: verticalScale(4),
    lineHeight: scale(24),
  },
  instructionDistance: {
    fontSize: scale(14),
    color: '#6b7280',
  },
  instructionWindow: {
    flexDirection: 'row' ,
    justifyContent: 'space-between',
  },
  stopNavigationButton: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(16),
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  journeyIndicator: {
    backgroundColor: '#e6ffed',
    borderRadius: scale(12),
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
    marginRight: scale(8),
  },

  // Floating overlay styles
  journeyControlsOverlay: {
    position: 'absolute',
    top: verticalScale(66), // Adjust this based on your header height
    left: scale(10),
    right: scale(160),
    backgroundColor: 'white',
    borderRadius: scale(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: verticalScale(2) },
    shadowOpacity: 0.15,
    shadowRadius: scale(4),
    elevation: 5,
    zIndex: 999,
  },

  journeyProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
  },

  journeyInfoContainer: {
    flex: 1,
    marginLeft: scale(12),
  },

  journeyProgressText: {
    fontSize: scale(14),
    fontWeight: '600',
    color: '#00C853',
    marginBottom: verticalScale(2),
  },

  journeyCollectedText: {
    fontSize: scale(12),
    color: '#6b7280',
  },

  exitJourneyButtonOverlay: {
    backgroundColor: '#fee2e2',
    borderRadius: scale(20),
    width: scale(32),
    height: scale(32),
    justifyContent: 'center',
    alignItems: 'center',
  },
  navigationMarker: {
    width: scale(30),
    height: scale(30),
    justifyContent: 'center',
    alignItems: 'center',
  },
  triangleMarker: {
    width: scale(80),
    height: scale(80),
    justifyContent: 'center',
    alignItems: 'center',
  },
  triangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 16,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#4285F4',
    transform: [{ rotate: '0deg' }], // Will be overridden by parent rotation
  },
  journeyStopBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#4285F4',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  journeyStopText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  completedStopBadge: {
    backgroundColor: '#22c55e',
  },
  completedStopText: {
    color: '#fff',
  },
  finalDestinationModal: {
    backgroundColor: '#fff',
    borderRadius: 15,
    width: '90%',
    maxHeight: '70%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
  },
  getCurrentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0f8f0',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#00C853',
    marginTop: 10,
  },
  getCurrentLocationText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#00C853',
    fontWeight: '500',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#00C853',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  finalDestinationMarker: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 8,
    borderWidth: 2,
    borderColor: '#ff4444',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  finalDestinationText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#ff4444',
    marginTop: 2,
  },
});

export default CollectorIntegratedBinMap;