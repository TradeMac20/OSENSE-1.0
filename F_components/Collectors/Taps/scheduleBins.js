import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Alert,
  Modal,
  TextInput,
  Switch,
  ActivityIndicator,
  SafeAreaView,
  Dimensions,
  StatusBar,
  StyleSheet
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { moderateScale,scale,verticalScale } from 'react-native-size-matters';

// Import FCM Service
import FCMAPIService from '../../../services/fcmService'
import  NotificationService, { setNavigationRef } from '../../../services/notificationService';


import { useBins } from '../../../BinContext';
import { useAuth } from '../../../AuthContext';


const { width, height } = Dimensions.get('window');

const SchedulePickup = ({ goBack, navigateToMap, selectedBinsFromMap = [] }) => {
  const { bins, refreshData } = useBins();
  const { user } = useAuth();

  const [selectedBins, setSelectedBins] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [notes, setNotes] = useState('');
  const [isScheduling, setIsScheduling] = useState(false);
  const [urgentPickup, setUrgentPickup] = useState(false);
  const [estimatedTime, setEstimatedTime] = useState('2-3 hours');
  const [currentLocation, setCurrentLocation] = useState(null);
  const [activeTab, setActiveTab] = useState('schedule');
  const [mySchedules, setMySchedules] = useState([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);
  const [conflictingBins, setConflictingBins] = useState([]);
  const [showJourneyModal, setShowJourneyModal] = useState(false);
  const [journeySchedule, setJourneySchedule] = useState(null);
  const [traceMapAvailable, setTraceMapAvailable] = useState(true);


  // FCM Integration state
  const [fcmInitialized, setFcmInitialized] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState('checking');
  const [fcmError, setFcmError] = useState(null);
  
  // Initialize FCM service
  const fcmService = useRef(null);

  // useEffect(() => {
  //   if (navigation) {
  //     setNavigationRef(navigation);
  //   }
  // }, [navigation]);
  
  // Storage keys
  const SCHEDULES_STORAGE_KEY = '@collector_schedules';
  const USER_LOCATION_KEY = '@user_last_location';
  const ACTIVE_SCHEDULES_KEY = '@active_schedules';
  const NOTIFICATIONS_KEY = '@schedule_notifications';
  
  const isInitialized = useRef(false);
  const maxBinsAllowed = 7;

  

  // Initialize FCM when component mounts
  useEffect(() => {
    const initializeFCM = async () => {
      if (!user?.id) {
        console.warn('⚠️ User ID not available for FCM initialization');
        return;
      }

      try {
        setNotificationStatus('initializing');
        
        const initialized = await NotificationService.initialize(user.id, 'collector');
        
        setFcmInitialized(initialized);
        setNotificationStatus(initialized ? 'ready' : 'failed');
        
        if (initialized) {
          fcmService.current = NotificationService.getFCMService();
          // Set up message handlers
          const handlers = NotificationService.setupMessageHandlers();
          console.log('✅ FCM service initialized for collector:', user.id);
          
          // Store handlers for cleanup if needed
          if (handlers) {
            // You can store these for cleanup on unmount if needed
          }
        } else {
          console.warn('⚠️ FCM service failed to initialize');
          setFcmError('Failed to initialize push notifications');
        }
      } catch (error) {
        console.error('❌ FCM initialization error:', error);
        setNotificationStatus('failed');
        setFcmError(error.message);
      }
    };

    // Delay initialization slightly to ensure component is mounted
    const timeoutId = setTimeout(initializeFCM, 1000);
    
    return () => clearTimeout(timeoutId);
  }, [user?.id]);

  // Generate unique 12-digit schedule ID
  const generateScheduleId = useCallback(() => {
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
    return `${timestamp.slice(-8)}${random}`;
  }, []);

  // Get current location
  const getCurrentLocation = useCallback(async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.warn('Location permission denied');
        const lastLocation = await AsyncStorage.getItem(USER_LOCATION_KEY);
        if (lastLocation) {
          setCurrentLocation(JSON.parse(lastLocation));
        }
        return;
      }

      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      const userLocation = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
      setCurrentLocation(userLocation);
      await AsyncStorage.setItem(USER_LOCATION_KEY, JSON.stringify(userLocation));
    } catch (error) {
      console.log('Error getting location:', error);
      const fallbackLocation = {
        latitude: 6.6885,
        longitude: -1.6244,
      };
      setCurrentLocation(fallbackLocation);
    }
  }, []);

  // Calculate distance between two coordinates
  const calculateDistance = useCallback((lat1, lon1, lat2, lon2) => {
    const R = 6371;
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

  // Check for conflicting schedules - IMPROVED
  const checkConflictingSchedules = useCallback(async (binsToCheck) => {
    try {
      const activeSchedulesStr = await AsyncStorage.getItem(ACTIVE_SCHEDULES_KEY);
      const activeSchedules = activeSchedulesStr ? JSON.parse(activeSchedulesStr) : [];
      
      const conflicts = [];
      const now = new Date();
      
      binsToCheck.forEach(bin => {
        const binId = bin.id || bin._id || bin.binId;
        
        activeSchedules.forEach(schedule => {
          if (schedule.status === 'scheduled' || schedule.status === 'in-progress') {
            const scheduledBins = schedule.bins.map(b => b.id || b._id || b.binId);
            if (scheduledBins.includes(binId)) {
              const scheduleDate = new Date(schedule.scheduledDate);
              const timeDiff = Math.abs(scheduleDate - now) / (1000 * 60 * 60);
              
              if (timeDiff < 48) { // Check for 48-hour conflicts
                conflicts.push({
                  binId,
                  scheduleId: schedule.id,
                  scheduledDate: schedule.scheduledDate,
                  location: bin.location,
                  collectorName: schedule.collectorName
                });
              }
            }
          }
        });
      });
      
      setConflictingBins(conflicts);
      return conflicts;
    } catch (error) {
      console.error('Error checking conflicts:', error);
      return [];
    }
  }, []);

  // Load schedules from storage
  const loadSchedules = useCallback(async () => {
    if (!user?.id) return;
    
    setIsLoadingSchedules(true);
    try {
      const localSchedules = await AsyncStorage.getItem(`${SCHEDULES_STORAGE_KEY}_${user.id}`);
      if (localSchedules) {
        const schedules = JSON.parse(localSchedules);
        setMySchedules(schedules);
        
        // Update active schedules index
        const activeSchedules = schedules.filter(s => 
          s.status === 'scheduled' || s.status === 'in-progress'
        );
        await AsyncStorage.setItem(ACTIVE_SCHEDULES_KEY, JSON.stringify(activeSchedules));
      }
    } catch (error) {
      console.error('Error loading schedules:', error);
    } finally {
      setIsLoadingSchedules(false);
    }
  }, [user?.id]);

  // Send push notification
  const sendPushNotification = useCallback(async (title, body, data = {}) => {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: null,
      });
      
      console.log('Push notification sent:', { title, body });
    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  }, []);

  // Send in-app notification
  const sendInAppNotification = useCallback(async (notification) => {
    try {
      const existingNotifications = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
      const notifications = existingNotifications ? JSON.parse(existingNotifications) : [];
      
      const newNotification = {
        id: generateScheduleId(),
        ...notification,
        timestamp: new Date().toISOString(),
        read: false
      };
      
      notifications.unshift(newNotification);
      await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications));
      
      console.log('In-app notification saved:', newNotification);
    } catch (error) {
      console.error('Error sending in-app notification:', error);
    }
  }, [generateScheduleId]);

  // Save schedule to storage
  const saveScheduleToStorage = useCallback(async (schedule) => {
    if (!user?.id) return;

    try {
      const existingSchedules = await AsyncStorage.getItem(`${SCHEDULES_STORAGE_KEY}_${user.id}`);
      let schedules = existingSchedules ? JSON.parse(existingSchedules) : [];
      
      schedules.unshift(schedule);
      await AsyncStorage.setItem(`${SCHEDULES_STORAGE_KEY}_${user.id}`, JSON.stringify(schedules));
      
      // Update active schedules index
      const activeSchedules = schedules.filter(s => 
        s.status === 'scheduled' || s.status === 'in-progress'
      );
      await AsyncStorage.setItem(ACTIVE_SCHEDULES_KEY, JSON.stringify(activeSchedules));
      
      setMySchedules(schedules);
    } catch (error) {
      console.error('Error saving schedule:', error);
      throw error;
    }
  }, [user?.id]);

  // Handle trace map view with improved reliability
 const handleTraceMapView = useCallback(() => {
  if (!navigateToMap) {
    setTraceMapAvailable(false);
    Alert.alert('Map Unavailable', 'Tap on Schedule icon from your home screen first and try again later.');
    return;
  }

  // Check if map functionality is available
  if (!traceMapAvailable) {
    Alert.alert('Map Service', 'Map service is being restored. Please try again in a moment.');
    setTimeout(() => setTraceMapAvailable(true), 3000);
    return;
  }

  const targetLocation = selectedBins.length > 0 
    ? {
        latitude: parseFloat(selectedBins[0].latitude),
        longitude: parseFloat(selectedBins[0].longitude),
      }
    : currentLocation || {
        latitude: 6.6885,
        longitude: -1.6244,
      };

  try {
    // This should activate bin selection mode in the map
    navigateToMap({
      mode: 'selection', // Add mode parameter
      selectedBins: selectedBins,
      availableBins: bins || [],
      maxSelection: maxBinsAllowed,
      targetLocation: targetLocation,
      onBinsSelected: (newSelectedBins) => {
        setSelectedBins(newSelectedBins);
      },
      onSelectionComplete: () => {
        // Map will close and return to schedule pickup
        console.log('Selection completed, returning to schedule pickup');
      }
    });
  } catch (error) {
    console.error('Error navigating to map:', error);
    setTraceMapAvailable(false);
    Alert.alert('Navigation Error', 'Unable to open map view. Service will be restored shortly.');
    setTimeout(() => setTraceMapAvailable(true), 5000);
  }
}, [navigateToMap, selectedBins, currentLocation, bins, traceMapAvailable]);

  // Initialize component
  useEffect(() => {
    if (!isInitialized.current) {
      getCurrentLocation();
      loadSchedules();
      
      if (selectedBinsFromMap.length > 0) {
        setSelectedBins(selectedBinsFromMap);
      }
      
      isInitialized.current = true;
    }
  }, [getCurrentLocation, loadSchedules, selectedBinsFromMap]);

  // Handle scheduling pickup with conflict checking
  const handleSchedulePickup = async () => {
    if (selectedBins.length === 0) {
      Alert.alert('No Bins Selected', 'Please select at least one bin for pickup.');
      return;
    }

    // Check for conflicts
    const conflicts = await checkConflictingSchedules(selectedBins);
    if (conflicts.length > 0) {
      const conflictMessage = conflicts.map(c => 
        `📍 ${c.location}\n👤 Collector: ${c.collectorName}\n🗓️ ${new Date(c.scheduledDate).toLocaleDateString()}\n🆔 Schedule: #${c.scheduleId.slice(-8)}`
      ).join('\n\n');
      
      Alert.alert(
        '⚠️ Scheduling Conflict Detected',
        `The following bins are already scheduled for pickup:\n\n${conflictMessage}\n\nPlease remove these bins or wait for the existing schedules to complete.`,
        [{ text: 'OK', style: 'default' }]
      );
      return;
    }

    setShowConfirmModal(true);
  };

  // Enhanced confirmSchedulePickup with proper error handling
  const confirmSchedulePickup = async () => {
    setIsScheduling(true);
    
    try {
      const scheduleId = generateScheduleId();
      
      // Prepare schedule data with proper bin owner mapping
      const schedule = {
        id: scheduleId,
        collectorId: user.id,
        collectorName: user.userName || user.name || user.username,
        bins: await Promise.all(selectedBins.map(async (bin) => {
          const roadPoint = await findNearestRoad(parseFloat(bin.latitude), parseFloat(bin.longitude));
          return {
            id: bin.id || bin._id,
            binId: bin.binId,
            location: bin.location,
            coordinates: {
              latitude: parseFloat(bin.latitude),
              longitude: parseFloat(bin.longitude)
            },
            roadPoint: roadPoint,
            ownerName: bin.userName || bin.username || bin.user_name || bin.name || bin.ownerName || 'Unknown',
            ownerId: bin.ownerId || bin.userId,
            distance: bin.distance || 0
          };
        })),
        scheduledDate: urgentPickup ? new Date() : new Date(Date.now() + 24 * 60 * 60 * 1000),
        isUrgent: urgentPickup,
        notes: notes.trim(),
        estimatedTime: estimatedTime,
        status: 'scheduled',
        createdAt: new Date().toISOString(),
        totalBins: selectedBins.length,
        estimatedDuration: estimatedTime,
        routeOptimized: true
      };

      // Save schedule locally first
      await saveScheduleToStorage(schedule);
      
      // Send real-time notifications to bin owners via FCM
      let notificationResult = { 
        success: false, 
        successfulNotifications: 0, 
        failedNotifications: selectedBins.length, 
        errors: [] 
      };
      
      if (fcmInitialized && fcmService.current) {
        try {
          console.log('📤 Sending schedule notifications to bin owners...');
          
          // Prepare notification data for backend
          const notificationData = {
            scheduleId: scheduleId,
            collectorId: user.id,
            collectorName: user.userName || user.name || user.username,
            bins: schedule.bins.map(bin => ({
              id: bin.id,
              binId: bin.binId,
              location: bin.location,
              ownerId: bin.ownerId,
              ownerName: bin.ownerName
            })),
            scheduledDate: schedule.scheduledDate.toISOString(),
            isUrgent: urgentPickup,
            estimatedTime: estimatedTime
          };
          
          // Validate that all bins have owner IDs before sending
          const binsWithoutOwners = notificationData.bins.filter(bin => !bin.ownerId);
          if (binsWithoutOwners.length > 0) {
            console.warn('⚠️ Some bins missing owner IDs:', binsWithoutOwners);
          }
          
          // Send notifications via FCM API
          notificationResult = await fcmService.current.sendBinScheduleNotification(notificationData);
          
          console.log('✅ Notification results:', notificationResult);
          
        } catch (notificationError) {
          console.error('❌ FCM notification failed:', notificationError);
          setFcmError('FCM service not properly initialized');
          notificationResult = {
            success: false,
            successfulNotifications: 0,
            failedNotifications: selectedBins.length,
            errors: [{ error: notificationError.message, type: 'service_error' }]
          };
        }
      } else {
        console.warn('⚠️ FCM not initialized, skipping real-time notifications');
        notificationResult = {
          success: false,
          successfulNotifications: 0,
          failedNotifications: selectedBins.length,
          errors: [{ error: 'FCM service not available', type: 'service_unavailable' }]
        };
      }
      
      // Show success message with notification status
      const successCount = notificationResult.successfulNotifications || 0;
      const failedCount = notificationResult.failedNotifications || 0;
      const totalBins = selectedBins.length;
      
      let alertMessage = `✅ Pickup Scheduled Successfully!

📋 Schedule Details:
• Schedule ID: #${scheduleId.slice(-8)}
• Total Bins: ${totalBins}
• Date: ${urgentPickup ? 'Today (Urgent)' : 'Tomorrow'}
• Estimated Time: ${estimatedTime}

📱 Notification Status:
• Sent Successfully: ${successCount}
• Failed: ${failedCount}`;
      
      if (failedCount > 0 && notificationResult.errors?.length > 0) {
        alertMessage += `\n\n⚠️ Some notifications failed:`;
        notificationResult.errors.slice(0, 3).forEach(error => {
          alertMessage += `\n• ${error.binId || 'Unknown'}: ${error.error}`;
        });
        if (notificationResult.errors.length > 3) {
          alertMessage += `\n• ... and ${notificationResult.errors.length - 3} more`;
        }
      }
      
      if (successCount === totalBins) {
        alertMessage += `\n\n🎉 All bin owners have been notified!`;
      } else if (successCount > 0) {
        alertMessage += `\n\n📲 ${successCount} owners notified successfully.`;
      } else if (!fcmInitialized) {
        alertMessage += `\n\n📲 Notifications will be sent when network is available.`;
      }
      
      const alertButtons = [
        {
          text: '📋 View Schedules',
          onPress: () => {
            setActiveTab('my-schedules');
            resetForm();
          }
        },
        {
          text: 'OK',
          onPress: resetForm
        }
      ];

      // Add retry option if there were failures and FCM is available
      if (failedCount > 0 && fcmInitialized && fcmService.current) {
        alertButtons.unshift({
          text: 'Retry Notifications',
          onPress: async () => {
            try {
              const retryResult = await fcmService.current.sendBinScheduleNotification(notificationData);
              Alert.alert(
                'Notifications Retry', 
                `Successfully sent ${retryResult.successfulNotifications || 0} notifications.`
              );
            } catch (retryError) {
              Alert.alert(
                'Retry Failed', 
                'Notifications could not be sent. Bin owners will see updates when they open the app.'
              );
            }
          }
        });
      }
      
      Alert.alert('Pickup Scheduled!', alertMessage, alertButtons);
      
      setIsScheduling(false);
      setShowConfirmModal(false);
      
    } catch (error) {
      setIsScheduling(false);
      console.error('❌ Error scheduling pickup:', error);
      Alert.alert(
        'Scheduling Failed', 
        'Failed to schedule pickup. Please check your connection and try again.\n\nError: ' + (error.message || 'Unknown error')
      );
    }
  };

  // Test FCM connection function - IMPROVED
  const testFCMConnection = useCallback(async () => {
    if (!fcmInitialized || !fcmService.current) {
      Alert.alert('FCM Not Available', 'Push notification service is not available. Please check your internet connection and try again.');
      return;
    }

    try {
      setNotificationStatus('testing');
      const testResult = await fcmService.current.sendTestNotification(user.id, 'collector');
      
      if (testResult?.success) {
        setNotificationStatus('ready');
        Alert.alert('✅ Test Successful', 'FCM service is working properly. You should receive a test notification shortly.');
      } else {
        setNotificationStatus('failed');
        Alert.alert('❌ Test Failed', 'FCM service test failed. Notifications may not work properly.');
      }
    } catch (error) {
      console.error('FCM test failed:', error);
      setNotificationStatus('failed');
      Alert.alert('❌ Test Error', `FCM test error: ${error.message}`);
    }
  }, [fcmInitialized, user.id]);

  // Find nearest road point
  const findNearestRoad = async (latitude, longitude) => {
    try {
      const roadOffset = 0.0015; // Approximate road offset
      const angle = Math.random() * 2 * Math.PI;
      
      return {
        latitude: latitude + Math.cos(angle) * roadOffset,
        longitude: longitude + Math.sin(angle) * roadOffset
      };
    } catch (error) {
      console.error('Error finding nearest road:', error);
      return { latitude, longitude };
    }
  };

  // Send notification to bin owner
  const sendNotificationToUser = async (userId, userName, location, scheduleId) => {
    const notification = {
      userId,
      title: '🗑️ Waste Pickup Scheduled',
      message: `Your bin at ${location} is scheduled for pickup ${urgentPickup ? 'today' : 'tomorrow'}. Schedule ID: ${scheduleId.slice(-8)}`,
      type: 'pickup_scheduled',
      timestamp: new Date().toISOString(),
      isUrgent: urgentPickup,
      scheduleId: scheduleId
    };
    
    console.log(`Notification sent to ${userName}:`, notification);
    return notification;
  };

  // Reset form
  const resetForm = () => {
    setSelectedBins([]);
    setNotes('');
    setUrgentPickup(false);
    setConflictingBins([]);
  };

  // Auto-select bins based on proximity
  const selectNearbyBins = useCallback(async () => {
    if (!bins || bins.length === 0) {
      Alert.alert('No Bins Found', 'No bins available for selection.');
      return;
    }

    // Filter bins that are 86% full or above with valid coordinates
    const fullBins = bins
      .filter(bin => {
        const lat = parseFloat(bin.latitude);
        const lng = parseFloat(bin.longitude);
        const fillPercentage = bin.fillPercentage || bin.fill_percentage || 0;
        return !isNaN(lat) && !isNaN(lng) && fillPercentage >= 86;
      })
      .map(bin => {
        const distance = currentLocation ? calculateDistance(
          currentLocation.latitude,
          currentLocation.longitude,
          parseFloat(bin.latitude),
          parseFloat(bin.longitude)
        ) : 0;
        return { ...bin, distance };
      })
      .sort((a, b) => a.distance - b.distance);

    if (fullBins.length === 0) {
      Alert.alert('No Full Bins', 'No bins with 86%+ fill level found.');
      return;
    }

    const candidateBins = fullBins.slice(0, maxBinsAllowed);
    const conflicts = await checkConflictingSchedules(candidateBins);
    
    if (conflicts.length > 0) {
      const conflictBinIds = conflicts.map(c => c.binId);
      const availableBins = candidateBins.filter(bin => 
        !conflictBinIds.includes(bin.id || bin._id || bin.binId)
      );
      
      if (availableBins.length === 0) {
        Alert.alert('All Full Bins Scheduled', 'All bins with 86%+ fill level are already scheduled for pickup.');
        return;
      }
      
      setSelectedBins(availableBins);
      Alert.alert(
        '✅ Full Bins Auto-Selected',
        `Selected ${availableBins.length} bins with 86%+ fill level. ${conflicts.length} bins were skipped due to existing schedules.`
      );
    } else {
      setSelectedBins(candidateBins);
      Alert.alert(
        '✅ Full Bins Auto-Selected',
        `Selected ${candidateBins.length} bins with 86%+ fill level.`
      );
    }
  }, [bins, currentLocation, calculateDistance, checkConflictingSchedules]);

  // Calculate estimated time
  useEffect(() => {
    calculateEstimatedTime();
  }, [selectedBins, currentLocation]);

  const calculateEstimatedTime = () => {
    if (selectedBins.length === 0) {
      setEstimatedTime('No bins selected');
      return;
    }

    const baseTimePerBin = 15;
    const travelTimePerKm = 3;
    
    let totalTime = Math.floor(selectedBins.length * baseTimePerBin);
    
    if (currentLocation && selectedBins[0]?.distance) {
      const totalDistance = selectedBins.reduce((sum, bin) => sum + (bin.distance || 0), 0);
      totalTime += Math.floor(totalDistance * travelTimePerKm);
    }

    const hours = Math.floor(totalTime / 60);
    const minutes = totalTime % 60;

    if (hours > 0) {
      setEstimatedTime(`${hours}h ${minutes}m`);
    } else {
      setEstimatedTime(`${Math.round(minutes)}m`);
    }
  };

  // Start journey for existing schedule
  const startJourney = useCallback((schedule) => {
  if (!navigateToMap) {
    Alert.alert('Map Unavailable', 'Map navigation is temporarily unavailable. Please try again later.');
    return;
  }

  try {
    // Navigate to map with journey mode
    navigateToMap({
      mode: 'journey', // Journey mode
      schedule: schedule,
      bins: schedule.bins,
      currentLocation: currentLocation,
      onJourneyComplete: () => {
        // Handle journey completion
        completeJourneyInSchedule(schedule.id);
      }
    });
    } catch (error) {
      console.error('Error starting journey:', error);
      Alert.alert('Navigation Error', 'Unable to start journey. Please try again.');
    }
  }, [navigateToMap, currentLocation]);

  const completeJourneyInSchedule = useCallback(async (scheduleId) => {
  try {
    const updatedSchedules = mySchedules.map(schedule =>
      schedule.id === scheduleId
        ? { ...schedule, status: 'completed', completedAt: new Date().toISOString() }
        : schedule
      );
      
      setMySchedules(updatedSchedules);
      await AsyncStorage.setItem(
        `${SCHEDULES_STORAGE_KEY}_${user.id}`, 
        JSON.stringify(updatedSchedules)
   );
      
    // Send notifications about completion
  const completedSchedule = updatedSchedules.find(s => s.id === scheduleId);
    if (completedSchedule) {
      const notificationPromises = completedSchedule.bins.map(bin => 
        sendInAppNotification({
          type: 'pickup_completed',
          title: '✅ Waste Pickup Completed',
          message: `Your bin at ${bin.location} has been collected. Thank you!`,
          scheduleId: scheduleId,
          binId: bin.binId
        })
      );
      
      await Promise.all(notificationPromises);
      }
      
        Alert.alert('Journey Completed', 'The pickup schedule has been completed successfully!');
      } catch (error) {
        console.error('Error completing journey:', error);
        Alert.alert('Error', 'Failed to update schedule status.');
      }
    }, [mySchedules, user.id, sendInAppNotification]);

  // Handle removing a bin from selection
  const handleRemoveBin = (binId) => {
    setSelectedBins(prev => prev.filter(b => (b.id || b._id) !== binId));
  };

  // Format date for display
  const formatDate = (date) => {
    if (urgentPickup) return 'Today';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toLocaleDateString();
  };

  // Render selected bin item
  const renderSelectedBinItem = ({ item }) => (
    <View style={styles.selectedBinItem}>
      <View style={styles.binItemInfo}>
        <Icon name="delete" size={moderateScale(16)} color="#00C853" />
        <View style={styles.binItemDetails}>
          <Text style={styles.binItemLocation}>{item.location}</Text>
          <Text style={styles.binItemOwner}>
            {item.userName || item.ownerName || 'Unknown Owner'} • {item.binId}
          </Text>
          {item.distance !== undefined && (
            <Text style={styles.binItemDistance}>
              {item.distance.toFixed(1)} km away
            </Text>
          )}
        </View>
        <View style={styles.binItemStatus}>
          <Text style={styles.binItemStatusText}>Ready</Text>
        </View>
      </View>
      <TouchableOpacity onPress={() => handleRemoveBin(item.id || item._id)}>
        <Icon name="remove-circle" size={moderateScale(20)} color="#ff4444" />
      </TouchableOpacity>
    </View>
  );

  // Marking completed schedules

  // Enhanced markScheduleAsCompleted with FCM integration
  const markScheduleAsCompleted = useCallback(async (scheduleId) => {
    Alert.alert(
      'Mark as Completed',
      'Are you sure you want to mark this schedule as completed? This will notify all bin owners that their bins have been collected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Complete',
          style: 'default',
          onPress: async () => {
            try {
              const completedAt = new Date().toISOString();
              
              const updatedSchedules = mySchedules.map(schedule =>
                schedule.id === scheduleId
                  ? { 
                      ...schedule, 
                      status: 'completed', 
                      completedAt: completedAt,
                      completedBy: user.userName || user.name || user.username
                    }
                  : schedule
              );
              
              setMySchedules(updatedSchedules);
              await AsyncStorage.setItem(
                `${SCHEDULES_STORAGE_KEY}_${user.id}`, 
                JSON.stringify(updatedSchedules)
              );
              
              // Update active schedules index
              const activeSchedules = updatedSchedules.filter(s => 
                s.status === 'scheduled' || s.status === 'in-progress'
              );
              await AsyncStorage.setItem(ACTIVE_SCHEDULES_KEY, JSON.stringify(activeSchedules));
              
              // Get the completed schedule for notifications
              const completedSchedule = updatedSchedules.find(s => s.id === scheduleId);
              
              if (completedSchedule && completedSchedule.bins && fcmInitialized) {
                try {
                  // Send completion notifications via FCM
                  const completionResult = await fcmService.sendPickupCompletionNotification({
                    scheduleId: scheduleId,
                    collectorName: completedSchedule.collectorName,
                    bins: completedSchedule.bins.map(bin => ({
                      id: bin.id,
                      binId: bin.binId,
                      location: bin.location,
                      ownerId: bin.ownerId,
                      ownerName: bin.ownerName
                    })),
                    completedAt: completedAt
                  });
                  
                  console.log('✅ Completion notifications sent:', completionResult);
                  
                  const successCount = completionResult.results?.length || 0;
                  const failedCount = completionResult.errors?.length || 0;
                  
                  Alert.alert(
                    '✅ Schedule Completed!',
                    `Schedule #${scheduleId.slice(-8)} has been marked as completed.

                      📊 Collection Summary:
                      • Bins collected: ${completedSchedule.totalBins}
                      • Completed by: ${completedSchedule.collectorName}
                      • Completion time: ${new Date(completedAt).toLocaleString()}

                      📱 Notification Status:
                      • Owners notified: ${successCount}
                      • Failed notifications: ${failedCount}

                      ${successCount > 0 ? '🎉 Bin owners have been notified of the completion!' : ''}`,
                    [
                      {
                        text: 'Generate Report',
                        onPress: () => generateCompletionReport(completedSchedule)
                      },
                      { text: 'OK' }
                    ]
                  );
                  
                } catch (notificationError) {
                  console.error('❌ Failed to send completion notifications:', notificationError);
                  Alert.alert(
                    '✅ Schedule Completed',
                    `The schedule has been marked as completed successfully.
                    
                    ⚠️ However, completion notifications could not be sent to bin owners due to a network issue.`,
                    [{ text: 'OK' }]
                  );
                }
              } else {
                Alert.alert('✅ Schedule Completed', 'The schedule has been marked as completed successfully.');
              }
              
            } catch (error) {
              console.error('❌ Error marking schedule as completed:', error);
              Alert.alert('Error', 'Failed to mark schedule as completed. Please try again.');
            }
          }
        }
      ]
    );
  }, [mySchedules, user, fcmService, fcmInitialized]);

  

  // Delete schedule function (for cancelled schedules)
  const deleteSchedule = useCallback(async (scheduleId) => {
    Alert.alert(
      '🗑️ Delete Schedule',
      'Are you sure you want to permanently delete this cancelled schedule? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            try {
              const scheduleToDelete = mySchedules.find(s => s.id === scheduleId);
              
              const updatedSchedules = mySchedules.filter(schedule => schedule.id !== scheduleId);
              
              setMySchedules(updatedSchedules);
              await AsyncStorage.setItem(
                `${SCHEDULES_STORAGE_KEY}_${user.id}`, 
                JSON.stringify(updatedSchedules)
              );
              
              // Update active schedules index
              const activeSchedules = updatedSchedules.filter(s => 
                s.status === 'scheduled' || s.status === 'in-progress'
              );
              await AsyncStorage.setItem(ACTIVE_SCHEDULES_KEY, JSON.stringify(activeSchedules));
              
              // Send deletion confirmation notification
              if (scheduleToDelete) {
                await sendInAppNotification({
                  type: 'schedule_deleted',
                  title: '🗑️ Schedule Deleted',
                  message: `Cancelled schedule #${scheduleId.slice(-8)} has been permanently deleted from your records.`,
                  scheduleId: scheduleId,
                  priority: 'normal',
                  deletedAt: new Date().toISOString()
                });
              }
              
              Alert.alert(
                '✅ Schedule Deleted',
                `Schedule #${scheduleId.slice(-8)} has been permanently removed from your records.`
              );
              
            } catch (error) {
              console.error('Error deleting schedule:', error);
              Alert.alert('Error', 'Failed to delete schedule. Please try again.');
            }
          }
        }
      ]
    );
  }, [mySchedules, user.id, sendInAppNotification]);

  // Generate completion report function
  const generateCompletionReport = useCallback((schedule) => {
    const completionTime = schedule.completedAt ? new Date(schedule.completedAt) : new Date();
    const scheduledTime = new Date(schedule.scheduledDate);
    const timeDifference = completionTime - scheduledTime;
    const hoursLate = Math.round(timeDifference / (1000 * 60 * 60));
    
    const reportData = {
      scheduleId: schedule.id,
      collectorName: schedule.collectorName,
      scheduledDate: schedule.scheduledDate,
      completedDate: schedule.completedAt,
      totalBins: schedule.totalBins,
      estimatedDuration: schedule.estimatedDuration,
      isUrgent: schedule.isUrgent,
      notes: schedule.notes,
      timingStatus: hoursLate > 24 ? 'Late' : hoursLate < -2 ? 'Early' : 'On Time',
      hoursVariance: Math.abs(hoursLate),
      binDetails: schedule.bins
    };
    
    const reportText = `
  📋 COLLECTION COMPLETION REPORT
  ═══════════════════════════════

  🆔 Schedule ID: #${schedule.id.slice(-8)}
  👤 Collector: ${schedule.collectorName}
  📅 Scheduled: ${new Date(schedule.scheduledDate).toLocaleString()}
  ✅ Completed: ${completionTime.toLocaleString()}
  ⏱️ Status: ${reportData.timingStatus} ${hoursLate !== 0 ? `(${Math.abs(hoursLate)}h ${hoursLate > 0 ? 'late' : 'early'})` : ''}

  📊 COLLECTION SUMMARY
  ═══════════════════════════════
  🗑️ Total Bins Collected: ${schedule.totalBins}
  ⏳ Estimated Duration: ${schedule.estimatedDuration}
  🚨 Priority: ${schedule.isUrgent ? 'URGENT' : 'Normal'}

  📍 BIN LOCATIONS COLLECTED
  ═══════════════════════════════
  ${schedule.bins.map((bin, index) => 
    `${index + 1}. ${bin.location}\n   Owner: ${bin.ownerName}\n   Bin ID: ${bin.binId}`
  ).join('\n\n')}

  ${schedule.notes ? `\n📝 NOTES\n═══════════════════════════════\n${schedule.notes}` : ''}

  Generated: ${new Date().toLocaleString()}
    `;
    
    Alert.alert(
      '📋 Completion Report',
      reportText,
      [
        { 
          text: 'Share Report',
          onPress: () => {
            // Here you could implement sharing functionality
            console.log('Report data:', reportData);
            Alert.alert('Share Report', 'Report sharing functionality can be implemented here.');
          }
        },
        { text: 'Close' }
      ]
    );
  }, []);

  // Reschedule from cancelled function
  const rescheduleFromCancelled = useCallback((cancelledSchedule) => {
    Alert.alert(
      'Reschedule Collection',
      `Do you want to create a new schedule based on the cancelled schedule #${cancelledSchedule.id.slice(-8)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reschedule',
          onPress: () => {
            // Pre-populate the schedule form with cancelled schedule data
            setSelectedBins(cancelledSchedule.bins || []);
            setNotes(cancelledSchedule.notes || '');
            setUrgentPickup(cancelledSchedule.isUrgent || false);
            
            // Switch to schedule tab
            setActiveTab('schedule');
            
            Alert.alert(
              '📋 Schedule Pre-populated',
              'The schedule form has been filled with data from the cancelled schedule. You can modify it as needed before confirming.',
              [{ text: 'OK' }]
            );
          }
        }
      ]
    );
  }, []);

  // Bulk delete cancelled schedules function
  const bulkDeleteCancelledSchedules = useCallback(async () => {
    const cancelledSchedules = mySchedules.filter(schedule => schedule.status === 'cancelled');
    
    if (cancelledSchedules.length === 0) {
      Alert.alert('No Cancelled Schedules', 'There are no cancelled schedules to delete.');
      return;
    }
    
    Alert.alert(
      '🗑️ Delete All Cancelled Schedules',
      `Are you sure you want to permanently delete all ${cancelledSchedules.length} cancelled schedules? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete ${cancelledSchedules.length} Schedules`,
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedSchedules = mySchedules.filter(schedule => schedule.status !== 'cancelled');
              
              setMySchedules(updatedSchedules);
              await AsyncStorage.setItem(
                `${SCHEDULES_STORAGE_KEY}_${user.id}`, 
                JSON.stringify(updatedSchedules)
              );
              
              // Update active schedules index
              const activeSchedules = updatedSchedules.filter(s => 
                s.status === 'scheduled' || s.status === 'in-progress'
              );
              await AsyncStorage.setItem(ACTIVE_SCHEDULES_KEY, JSON.stringify(activeSchedules));
              
              // Send bulk deletion notification
              await sendInAppNotification({
                type: 'bulk_delete',
                title: '🗑️ Bulk Deletion Completed',
                message: `${cancelledSchedules.length} cancelled schedules have been permanently deleted from your records.`,
                priority: 'normal',
                deletedCount: cancelledSchedules.length,
                deletedAt: new Date().toISOString()
              });
              
              Alert.alert(
                '✅ Bulk Deletion Completed',
                `Successfully deleted ${cancelledSchedules.length} cancelled schedules.`
              );
              
            } catch (error) {
              console.error('Error deleting cancelled schedules:', error);
              Alert.alert('Error', 'Failed to delete cancelled schedules. Please try again.');
            }
          }
        }
      ]
    );
  }, [mySchedules, user.id, sendInAppNotification]);

  // FCM Status indicator component
  const FCMStatusIndicator = () => (
    <View style={styles.fcmStatusContainer}>
      <View style={styles.fcmStatusRow}>
        <View style={[
          styles.fcmStatusDot, 
          { backgroundColor: getFCMStatusColor() }
        ]} />
        <Text style={styles.fcmStatusText}>
          {getFCMStatusText()}
        </Text>
        {(notificationStatus !== 'ready' && notificationStatus !== 'initializing') && (
          <TouchableOpacity 
            style={styles.fcmTestButton}
            onPress={testFCMConnection}
            disabled={notificationStatus === 'testing'}
          >
            <Text style={styles.fcmTestButtonText}>
              {notificationStatus === 'testing' ? 'Testing...' : 'Test'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
      {fcmError && (
        <Text style={styles.fcmErrorText}>
          Error: {fcmError}
        </Text>
      )}
    </View>
  );

  const getFCMStatusColor = () => {
    switch (notificationStatus) {
      case 'ready': return '#10b981';
      case 'failed': return '#ef4444';
      case 'testing': 
      case 'initializing': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  const getFCMStatusText = () => {
    switch (notificationStatus) {
      case 'ready': return 'Notifications Ready';
      case 'failed': return 'Notifications Unavailable';
      case 'testing': return 'Testing Connection...';
      case 'initializing': return 'Initializing Notifications...';
      default: return 'Checking Notifications...';
    }
  };

  // Render schedule item
  const renderScheduleItem = ({ item }) => (
  <View style={styles.scheduleItem}>
    <View style={styles.scheduleHeader}>
      <Text style={styles.scheduleId}>#{item.id.slice(-8)}</Text>
      <View style={[styles.scheduleStatus, getStatusStyle(item.status)]}>
        <Text style={styles.scheduleStatusText}>{item.status.toUpperCase()}</Text>
      </View>
    </View>
    
    <View style={styles.scheduleDetails}>
      <View style={styles.scheduleDetailRow}>
        <Icon name="event" size={16} color="#666" />
        <Text style={styles.scheduleDetailText}>
          {new Date(item.scheduledDate).toLocaleDateString()} 
          {item.isUrgent && ' • URGENT'}
        </Text>
      </View>
      
      <View style={styles.scheduleDetailRow}>
        <Icon name="location-on" size={16} color="#666" />
        <Text style={styles.scheduleDetailText}>
          {item.totalBins} bins • {item.estimatedDuration}
        </Text>
      </View>
      
      {/* Show completion date if completed */}
      {item.status === 'completed' && item.completedAt && (
        <View style={styles.scheduleDetailRow}>
          <Icon name="check-circle" size={16} color="#10b981" />
          <Text style={[styles.scheduleDetailText, { color: '#10b981' }]}>
            Completed: {new Date(item.completedAt).toLocaleDateString()} at {new Date(item.completedAt).toLocaleTimeString()}
          </Text>
        </View>
      )}
      
      {/* Show cancellation date if cancelled */}
      {item.status === 'cancelled' && item.cancelledAt && (
        <View style={styles.scheduleDetailRow}>
          <Icon name="cancel" size={16} color="#ef4444" />
          <Text style={[styles.scheduleDetailText, { color: '#ef4444' }]}>
            Cancelled: {new Date(item.cancelledAt).toLocaleDateString()} at {new Date(item.cancelledAt).toLocaleTimeString()}
          </Text>
        </View>
      )}
      
      {item.notes && (
        <View style={styles.scheduleDetailRow}>
          <Icon name="note" size={16} color="#666" />
          <Text style={styles.scheduleDetailText}>{item.notes}</Text>
        </View>
      )}
    </View>

    <View style={styles.scheduleActions}>
      {/* Actions for scheduled items */}
      {item.status === 'scheduled' && (
        <>
          <TouchableOpacity 
            style={styles.viewDetailsButton}
            onPress={() => viewScheduleDetails(item)}
          >
            <Icon name="report" size={16} color="black" />
            <Text style={styles.viewDetailsText}>View Details</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.startJourneyButton}
            onPress={() => startJourney(item)}
          >
            <Icon name="navigation" size={16} color="white" />
            <Text style={styles.startJourneyText}>Start Journey</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.markCompleteButton}
            onPress={() => markScheduleAsCompleted(item.id)}
          >
            <Icon name="check-circle" size={14} color="white" />
            <Text style={styles.markCompleteText}>Mark Complete</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={() => cancelSchedule(item.id)}
          >
            <Icon name="close" size={moderateScale(16)} color="red" />
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </>
      )}
      
      {/* Actions for in-progress items */}
      {item.status === 'in-progress' && (
        <>
          <TouchableOpacity 
            style={styles.viewDetailsButton}
            onPress={() => viewScheduleDetails(item)}
          >
            <Icon name="report" size={16} color="black" />
            <Text style={styles.viewDetailsText}>View Details</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.continueJourneyButton}
            onPress={() => startJourney(item)}
          >
            <Icon name="navigation" size={16} color="white" />
            <Text style={styles.continueJourneyText}>Continue Journey</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.markCompleteButton}
            onPress={() => markScheduleAsCompleted(item.id)}
          >
            <Icon name="check-circle" size={16} color="white" />
            <Text style={styles.markCompleteText}>Mark Complete</Text>
          </TouchableOpacity>
        </>
      )}
      
      {/* Actions for completed items */}
      {item.status === 'completed' && (
        <>
          <TouchableOpacity 
            style={styles.viewDetailsButton}
            onPress={() => viewScheduleDetails(item)}
          >
            <Icon name="report" size={16} color="black" />
            <Text style={styles.viewDetailsText}>View Details</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.generateReportButton}
            onPress={() => generateCompletionReport(item)}
          >
            <Icon name="description" size={16} color="#00C853" />
            <Text style={styles.generateReportText}>Generate Report</Text>
          </TouchableOpacity>
        </>
      )}
      
      {/* Actions for cancelled items */}
      {item.status === 'cancelled' && (
        <View style ={{ flexDirection: 'row', alignSelf: 'center'}} >
          <TouchableOpacity 
            style={styles.viewDetailsButton}
            onPress={() => viewScheduleDetails(item)}
          >
            <Icon name="report" size={16} color="black" />
            <Text style={styles.viewDetailsText}>View Details</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.deleteButton}
            onPress={() => deleteSchedule(item.id)}
          >
            <Icon name="delete" size={16} color="white" />
            <Text style={styles.deleteButtonText}>Delete</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.rescheduleButton}
            onPress={() => rescheduleFromCancelled(item)}
          >
            <Icon name="refresh" size={16} color="#00C853" />
            <Text style={styles.rescheduleButtonText}>Reschedule</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  </View>
  );

  const renderSchedulesHeader = useCallback(() => {
  const scheduleCounts = mySchedules.reduce((counts, schedule) => {
    counts[schedule.status] = (counts[schedule.status] || 0) + 1;
    return counts;
  }, {});
  
  const cancelledCount = scheduleCounts.cancelled || 0;
  const completedCount = scheduleCounts.completed || 0;
  
  return (
    <View style={styles.schedulesHeader}>
      <View style={styles.scheduleCountsContainer}>
        <View style={styles.scheduleCountItem}>
          <Text style={styles.scheduleCountNumber}>{scheduleCounts.scheduled || 0}</Text>
          <Text style={styles.scheduleCountLabel}>Scheduled</Text>
        </View>
        <View style={styles.scheduleCountItem}>
          <Text style={styles.scheduleCountNumber}>{scheduleCounts['in-progress'] || 0}</Text>
          <Text style={styles.scheduleCountLabel}>In Progress</Text>
        </View>
        <View style={styles.scheduleCountItem}>
          <Text style={[styles.scheduleCountNumber, { color: '#10b981' }]}>{completedCount}</Text>
          <Text style={styles.scheduleCountLabel}>Completed</Text>
        </View>
        <View style={styles.scheduleCountItem}>
          <Text style={[styles.scheduleCountNumber, { color: '#ef4444' }]}>{cancelledCount}</Text>
          <Text style={styles.scheduleCountLabel}>Cancelled</Text>
        </View>
      </View>
      
      {/* Bulk Actions */}
      {cancelledCount > 0 && (
        <View style={styles.bulkActionsContainer}>
          <TouchableOpacity 
            style={styles.bulkDeleteButton}
            onPress={bulkDeleteCancelledSchedules}
          >
            <Icon name="delete-sweep" size={16} color="white" />
            <Text style={styles.bulkDeleteText}>
              Clear {cancelledCount} Cancelled
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
  }, [mySchedules, bulkDeleteCancelledSchedules]);


  // Get status style
  const getStatusStyle = (status) => {
    switch (status) {
      case 'scheduled':
        return { backgroundColor: '#3b82f6' };
      case 'in-progress':
        return { backgroundColor: '#f59e0b' };
      case 'completed':
        return { backgroundColor: '#10b981' };
      case 'cancelled':
        return { backgroundColor: '#ef4444' };
      default:
        return { backgroundColor: '#6b7280' };
    }
  };

  // View schedule details
  const viewScheduleDetails = (schedule) => {
    Alert.alert(
      `Schedule #${schedule.id.slice(-8)}`,
      `Date: ${new Date(schedule.scheduledDate).toLocaleString()}\n` +
      `Bins: ${schedule.totalBins}\n` +
      `Duration: ${schedule.estimatedDuration}\n` +
      `Status: ${schedule.status.toUpperCase()}\n` +
      `${schedule.notes ? `\nNotes: ${schedule.notes}` : ''}`,
      [
        { text: 'OK' },
        {
          text: '🚚 Start Journey',
          onPress: () => startJourney(schedule)
        }
      ]
    );
  };

  //My Schedule tab rendering
  const renderMySchedulesTab = useCallback(() => (
    <View style={styles.schedulesContainer}>
      {isLoadingSchedules ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00C853" />
          <Text style={styles.loadingText}>Loading schedules...</Text>
        </View>
      ) : mySchedules.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="event-note" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No Schedules Yet</Text>
          <Text style={styles.emptySubtext}>
            Create your first pickup schedule to see it here
          </Text>
          <TouchableOpacity 
            style={styles.createScheduleButton}
            onPress={() => setActiveTab('schedule')}
          >
            <Text style={styles.createScheduleText}>Create Schedule</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {renderSchedulesHeader()}
          <FlatList
            data={mySchedules}
            renderItem={renderScheduleItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.schedulesList}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </View>
  ), [isLoadingSchedules, mySchedules, renderSchedulesHeader, renderScheduleItem]);

  // Cancel schedule
  const cancelSchedule = async (scheduleId) => {
    Alert.alert(
      'Cancel Schedule',
      'Are you sure you want to cancel this pickup schedule?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedSchedules = mySchedules.map(schedule =>
                schedule.id === scheduleId
                  ? { ...schedule, status: 'cancelled', cancelledAt: new Date().toISOString() }
                  : schedule
              );
              
              setMySchedules(updatedSchedules);
              await AsyncStorage.setItem(
                `${SCHEDULES_STORAGE_KEY}_${user.id}`, 
                JSON.stringify(updatedSchedules)
              );
              
              Alert.alert('Schedule Cancelled', 'The pickup schedule has been cancelled.');
            } catch (error) {
              console.error('Error cancelling schedule:', error);
              Alert.alert('Error', 'Failed to cancel schedule.');
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#00C853" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backButton}>
          <Icon name="arrow-back" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pickup Management</Text>
        {activeTab === 'schedule' && (
          <TouchableOpacity onPress={resetForm} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* FCM Status Indicator */}
      <FCMStatusIndicator />

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'schedule' && styles.activeTab]}
          onPress={() => setActiveTab('schedule')}
        >
          <Icon 
            name="schedule" 
            size={20} 
            color={activeTab === 'schedule' ? '#00C853' : '#666'} 
          />
          <Text style={[
            styles.tabText, 
            activeTab === 'schedule' && styles.activeTabText
          ]}>
            Schedule Pickup
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'my-schedules' && styles.activeTab]}
          onPress={() => {
            setActiveTab('my-schedules');
            loadSchedules();
          }}
        >
          <Icon 
            name="list" 
            size={20} 
            color={activeTab === 'my-schedules' ? '#00C853' : '#666'} 
          />
          <Text style={[
            styles.tabText, 
            activeTab === 'my-schedules' && styles.activeTabText
          ]}>
            My Schedules ({mySchedules.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      {activeTab === 'schedule' ? (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Summary Card */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <Text style={styles.summaryTitle}>Pickup Summary</Text>
              <View style={styles.binCounter}>
                <Text style={styles.binCountText}>
                  {selectedBins.length}/{maxBinsAllowed} bins
                </Text>
              </View>
            </View>
            
            <View style={styles.summaryStats}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{estimatedTime}</Text>
                <Text style={styles.statLabel}>Estimated Time</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{formatDate()}</Text>
                <Text style={styles.statLabel}>Pickup Date</Text>
              </View>
            </View>
          </View>

          {/* Urgent Pickup Toggle */}
          <View style={styles.urgentCard}>
            <View style={styles.urgentInfo}>
              <Icon name="priority-high" size={moderateScale(20)} color="#ff8800" />
              <View style={styles.urgentText}>
                <Text style={styles.urgentTitle}>Urgent Pickup</Text>
                <Text style={styles.urgentSubtitle}>Schedule for today instead of tomorrow</Text>
              </View>
            </View>
            <Switch
              value={urgentPickup}
              onValueChange={setUrgentPickup}
              trackColor={{ false: '#ccc', true: '#ff8800' }}
              thumbColor={urgentPickup ? '#fff' : '#f4f3f4'}
            />
          </View>

          {/* Enhanced Map Selection Button */}
          <View style={styles.mapCard}>
            <View style={styles.mapHeader}>
              <View style={styles.mapTitleContainer}>
                <Icon name="map" size={moderateScale(20)} color="#00C853" />
                <Text style={styles.mapTitle}>Select Bins</Text>
                {!traceMapAvailable && (
                  <View style={styles.serviceStatusBadge}>
                    <Text style={styles.serviceStatusText}>Restoring...</Text>
                  </View>
                )}
              </View>
              <TouchableOpacity onPress={selectNearbyBins} style={styles.autoSelectButton}>
                <Text style={styles.autoSelectText}>Auto Select</Text>
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity 
              style={[styles.mapButton, !traceMapAvailable && styles.mapButtonDisabled]}
              onPress={handleTraceMapView}
              disabled={!traceMapAvailable}
            >
              <View style={styles.mapButtonContent}>
                <Icon 
                  name={traceMapAvailable ? "navigation" : "refresh"} 
                  size={moderateScale(24)} 
                  color={traceMapAvailable ? "#00C853" : "#999"} 
                />
                <View style={styles.mapButtonText}>
                  <Text style={[styles.mapButtonTitle, !traceMapAvailable && styles.disabledText]}>
                    Trace Map View
                  </Text>
                  <Text style={[styles.mapButtonSubtitle, !traceMapAvailable && styles.disabledText]}>
                    {!traceMapAvailable 
                      ? 'Map service is being restored...'
                      : selectedBins.length > 0 
                        ? `${selectedBins.length} bins selected • Navigate to collection route`
                        : 'Select bins on interactive map'
                    }
                  </Text>
                </View>
                <Icon 
                  name="arrow-forward-ios" 
                  size={moderateScale(16)} 
                  color={traceMapAvailable ? "#666" : "#999"} 
                />
              </View>
            </TouchableOpacity>
          </View>

          {/* Conflict Warning */}
          {conflictingBins.length > 0 && (
            <View style={styles.conflictCard}>
              <View style={styles.conflictHeader}>
                <Icon name="warning" size={moderateScale(20)} color="#ff4444" />
                <Text style={styles.conflictTitle}>Scheduling Conflicts Detected</Text>
              </View>
              <Text style={styles.conflictMessage}>
                {conflictingBins.length} bin(s) are already scheduled. Remove conflicting bins to proceed.
              </Text>
            </View>
          )}

          {/* Selected Bins List */}
          {selectedBins.length > 0 && (
            <View style={styles.selectedBinsCard}>
              <Text style={styles.selectedBinsTitle}>Selected Bins ({selectedBins.length})</Text>
              <FlatList
                data={selectedBins}
                renderItem={renderSelectedBinItem}
                keyExtractor={(item) => item.id || item._id}
                scrollEnabled={false}
              />
            </View>
          )}

          {/* Notes Section */}
          <View style={styles.notesCard}>
            <Text style={styles.notesTitle}>Additional Notes</Text>
            <TextInput
              style={styles.notesInput}
              placeholder="Add any special instructions or notes for this pickup..."
              multiline
              numberOfLines={4}
              value={notes}
              onChangeText={setNotes}
              placeholderTextColor="#999"
            />
          </View>

          {/* Schedule Button */}
          <TouchableOpacity 
            style={[
              styles.scheduleButton,
              { opacity: selectedBins.length === 0 || conflictingBins.length > 0 ? 0.5 : 1 }
            ]}
            onPress={handleSchedulePickup}
            disabled={selectedBins.length === 0 || conflictingBins.length > 0}
          >
            <Icon name="schedule" size={moderateScale(20)} color="white" />
            <Text style={styles.scheduleButtonText}>
              Schedule Pickup ({selectedBins.length} bins)
            </Text>
          </TouchableOpacity>

          <View style={styles.bottomPadding} />
        </ScrollView>
      ) : (
        // My Schedules Tab
        <View style={styles.schedulesContainer}>
          {isLoadingSchedules ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#00C853" />
              <Text style={styles.loadingText}>Loading schedules...</Text>
            </View>
          ) : mySchedules.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="event-note" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No Schedules Yet</Text>
              <Text style={styles.emptySubtext}>
                Create your first pickup schedule to see it here
              </Text>
              <TouchableOpacity 
                style={styles.createScheduleButton}
                onPress={() => setActiveTab('schedule')}
              >
                <Text style={styles.createScheduleText}>Create Schedule</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {renderSchedulesHeader()}
              <FlatList
                data={mySchedules}
                renderItem={renderScheduleItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.schedulesList}
                showsVerticalScrollIndicator={false}
              />
            </>
          )}
        </View>
      )}

      {/* Confirmation Modal */}
      <Modal
        visible={showConfirmModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Icon name="schedule" size={moderateScale(24)} color="#00C853" />
              <Text style={styles.modalTitle}>Confirm Pickup Schedule</Text>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.confirmDetail}>
                <Text style={styles.confirmLabel}>Number of Bins:</Text>
                <Text style={styles.confirmValue}>{selectedBins.length}</Text>
              </View>
              
              <View style={styles.confirmDetail}>
                <Text style={styles.confirmLabel}>Pickup Date:</Text>
                <Text style={styles.confirmValue}>{formatDate()}</Text>
              </View>
              
              <View style={styles.confirmDetail}>
                <Text style={styles.confirmLabel}>Estimated Time:</Text>
                <Text style={styles.confirmValue}>{estimatedTime}</Text>
              </View>

              <View style={styles.confirmDetail}>
                <Text style={styles.confirmLabel}>Priority:</Text>
                <Text style={[
                  styles.confirmValue,
                  { color: urgentPickup ? '#ff8800' : '#00C853' }
                ]}>
                  {urgentPickup ? 'URGENT' : 'Normal'}
                </Text>
              </View>

              {notes.trim() && (
                <View style={styles.confirmDetail}>
                  <Text style={styles.confirmLabel}>Notes:</Text>
                  <Text style={styles.confirmValue}>{notes}</Text>
                </View>
              )}

              <Text style={styles.notificationNote}>
                📱 Bin owners will be notified about the scheduled pickup
              </Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalButton}
                onPress={() => setShowConfirmModal(false)}
                disabled={isScheduling}
              >
                <Text style={styles.cancelModalButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.confirmButton, { opacity: isScheduling ? 0.7 : 1 }]}
                onPress={confirmSchedulePickup}
                disabled={isScheduling}
              >
                {isScheduling ? (
                  <>
                    <ActivityIndicator size="small" color="white" />
                    <Text style={styles.confirmButtonText}>Scheduling...</Text>
                  </>
                ) : (
                  <>
                    <Icon name="check" size={moderateScale(16)} color="white" />
                    <Text style={styles.confirmButtonText}>Confirm</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Journey Route Modal */}
      <Modal
        visible={showJourneyModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowJourneyModal(false)}
      >
        <JourneyRouteComponent 
          schedule={journeySchedule}
          onClose={() => setShowJourneyModal(false)}
          currentLocation={currentLocation}
        />
      </Modal>
    </SafeAreaView>
  );
};

// Journey Route Component - Real vehicle road routes
const JourneyRouteComponent = ({ schedule, onClose, currentLocation }) => {
  const [routePoints, setRoutePoints] = useState([]);
  const [currentStop, setCurrentStop] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const [journeyStarted, setJourneyStarted] = useState(false);
  const [completedStops, setCompletedStops] = useState(new Set());
  const [routePolyline, setRoutePolyline] = useState([]);
  const [totalDistance, setTotalDistance] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const mapRef = useRef(null);

  useEffect(() => {
    if (schedule) {
      optimizeRouteForVehicle();
    }
  }, [schedule]);

  // Optimize route for vehicle navigation
  const optimizeRouteForVehicle = async () => {
    try {
      setIsNavigating(true);
      
      // Start from current location or default
      const startPoint = currentLocation || {
        latitude: 6.6885,
        longitude: -1.6244
      };

      // Get all bin locations with road points
      let locations = [startPoint, ...schedule.bins.map(bin => bin.roadPoint || bin.coordinates)];
      
      // Optimize route using nearest neighbor algorithm
      const optimizedRoute = optimizeRouteOrder(locations);
      
      // Calculate road routes between consecutive points
      const routeWithRoadData = await Promise.all(
        optimizedRoute.map(async (location, index) => {
          if (index === 0) {
            return {
              location: 'Starting Point',
              coordinates: location,
              roadPoint: location,
              stopNumber: 0,
              estimatedArrival: 'Now',
              distanceFromPrevious: 0,
              durationFromPrevious: 0,
              binData: null
            };
          }

          const binData = schedule.bins.find(bin => 
            Math.abs(bin.coordinates.latitude - location.latitude) < 0.001 &&
            Math.abs(bin.coordinates.longitude - location.longitude) < 0.001
          );

          const previousPoint = optimizedRoute[index - 1];
          const roadRoute = await calculateRoadRoute(previousPoint, location);

          return {
            location: binData?.location || `Stop ${index}`,
            coordinates: location,
            roadPoint: location,
            stopNumber: index,
            estimatedArrival: calculateETA(index * 20), // 20 minutes per stop average
            distanceFromPrevious: roadRoute.distance,
            durationFromPrevious: roadRoute.duration,
            binData: binData,
            routeSegment: roadRoute.polyline
          };
        })
      );

      // Calculate total distance and duration
      const totalDist = routeWithRoadData.reduce((sum, point) => sum + point.distanceFromPrevious, 0);
      const totalDur = routeWithRoadData.reduce((sum, point) => sum + point.durationFromPrevious, 0);
      
      setTotalDistance(totalDist);
      setTotalDuration(totalDur);
      setRoutePoints(routeWithRoadData);
      
      // Create complete polyline for map display
      const completePolyline = routeWithRoadData
        .filter(point => point.routeSegment)
        .flatMap(point => point.routeSegment);
      setRoutePolyline(completePolyline);
      
    } catch (error) {
      console.error('Error optimizing route:', error);
      Alert.alert('Route Error', 'Unable to optimize route. Using default order.');
    } finally {
      setIsNavigating(false);
    }
  };

  // Optimize route order using nearest neighbor
  const optimizeRouteOrder = (locations) => {
    if (locations.length <= 2) return locations;
    
    const visited = new Set();
    const optimized = [locations[0]]; // Start with first location
    visited.add(0);
    
    let currentIndex = 0;
    
    while (optimized.length < locations.length) {
      let nearestIndex = -1;
      let nearestDistance = Infinity;
      
      for (let i = 1; i < locations.length; i++) {
        if (visited.has(i)) continue;
        
        const distance = calculateDistance(
          locations[currentIndex].latitude,
          locations[currentIndex].longitude,
          locations[i].latitude,
          locations[i].longitude
        );
        
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = i;
        }
      }
      
      if (nearestIndex !== -1) {
        optimized.push(locations[nearestIndex]);
        visited.add(nearestIndex);
        currentIndex = nearestIndex;
      }
    }
    
    return optimized;
  };

  // Calculate road route between two points
  const calculateRoadRoute = async (start, end) => {
    try {
      // Simulate road routing - in production, use Google Directions API
      const directDistance = calculateDistance(
        start.latitude, start.longitude,
        end.latitude, end.longitude
      );
      
      // Add road factor (usually 1.2-1.4x direct distance)
      const roadDistance = directDistance * 1.3;
      const duration = roadDistance / 0.5; // Assuming 30 km/h average speed in city
      
      // Generate polyline points along road (simplified)
      const polyline = generateRoadPolyline(start, end);
      
      return {
        distance: roadDistance,
        duration: duration,
        polyline: polyline
      };
    } catch (error) {
      console.error('Error calculating road route:', error);
      return {
        distance: calculateDistance(start.latitude, start.longitude, end.latitude, end.longitude),
        duration: 10,
        polyline: [start, end]
      };
    }
  };

  // Generate road polyline (simplified)
  const generateRoadPolyline = (start, end) => {
    const points = [];
    const steps = 5; // Number of intermediate points
    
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

  // Calculate distance between coordinates
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Calculate ETA
  const calculateETA = (minutesFromNow) => {
    const eta = new Date(Date.now() + minutesFromNow * 60000);
    return eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Navigate to next stop
  const nextStop = () => {
    if (currentStop < routePoints.length - 1) {
      const newCurrentStop = currentStop + 1;
      setCurrentStop(newCurrentStop);
      
      // Mark previous stop as completed
      setCompletedStops(prev => new Set([...prev, currentStop]));
      
      // Navigate map to next stop
      if (mapRef.current && routePoints[newCurrentStop]) {
        const nextPoint = routePoints[newCurrentStop];
        mapRef.current.animateToRegion({
          latitude: nextPoint.coordinates.latitude,
          longitude: nextPoint.coordinates.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }, 1000);
      }
    }
  };

  // Start journey
  const handleStartJourney = () => {
    setJourneyStarted(true);
    Alert.alert(
      '🚚 Journey Started',
      'Follow the optimized route to collect all bins efficiently. Safe travels!',
      [{ text: 'Got it!' }]
    );
  };

  // Complete journey
  const completeJourney = () => {
    Alert.alert(
      '✅ Journey Complete',
      `Congratulations! You've completed the collection journey.\n\n📊 Journey Summary:\n• Total stops: ${routePoints.length - 1}\n• Distance: ${totalDistance.toFixed(1)} km\n• Duration: ${Math.round(totalDuration)} minutes`,
      [
        { text: 'Close', onPress: onClose }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.journeyContainer}>
      <View style={styles.journeyHeader}>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Icon name="close" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
        <Text style={styles.journeyTitle}>Collection Journey</Text>
        <View style={styles.journeyProgress}>
          <Text style={styles.progressText}>
            {currentStop} / {Math.max(0, routePoints.length - 1)}
          </Text>
        </View>
      </View>

      {/* Journey Stats */}
      <View style={styles.journeyStats}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{totalDistance.toFixed(1)} km</Text>
          <Text style={styles.statLabel}>Total Distance</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{Math.round(totalDuration)} min</Text>
          <Text style={styles.statLabel}>Est. Duration</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{routePoints.length - 1}</Text>
          <Text style={styles.statLabel}>Stops</Text>
        </View>
      </View>


      {/* Current Stop Info */}
      {routePoints[currentStop] && (
        <View style={styles.currentStopCard}>
          <View style={styles.currentStopHeader}>
            <Icon 
              name={currentStop === 0 ? "my-location" : "location-on"} 
              size={moderateScale(20)} 
              color="#00C853" 
            />
            <Text style={styles.currentStopTitle}>
              {currentStop === 0 
                ? "Starting Point" 
                : `Stop ${currentStop}: ${routePoints[currentStop].location}`
              }
            </Text>
          </View>
          
          {routePoints[currentStop].binData && (
            <View style={styles.stopDetails}>
              <Text style={styles.stopDetailText}>
                Owner: {routePoints[currentStop].binData.ownerName}
              </Text>
              <Text style={styles.stopDetailText}>
                Bin ID: {routePoints[currentStop].binData.binId}
              </Text>
            </View>
          )}
          
          <View style={styles.stopStats}>
            <Text style={styles.stopStat}>
              ETA: {routePoints[currentStop].estimatedArrival}
            </Text>
            {routePoints[currentStop].distanceFromPrevious > 0 && (
              <Text style={styles.stopStat}>
                {routePoints[currentStop].distanceFromPrevious.toFixed(1)} km from previous
              </Text>
            )}
          </View>
        </View>
      )}

      {/* Navigation Controls */}
      <View style={styles.navigationControls}>
        {!journeyStarted ? (
          <TouchableOpacity 
            style={styles.startJourneyButton}
            onPress={handleStartJourney}
          >
            <Icon name="play-arrow" size={moderateScale(24)} color="white" />
            <Text style={styles.startJourneyText}>Start Journey</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.activeControls}>
            <TouchableOpacity 
              style={[styles.navButton, currentStop === 0 && styles.navButtonDisabled]}
              onPress={() => setCurrentStop(Math.max(0, currentStop - 1))}
              disabled={currentStop === 0}
            >
              <Icon name="skip-previous" size={20} color="white" />
              <Text style={styles.navButtonText}>Previous</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.completeStopButton}
              onPress={() => {
                if (currentStop === routePoints.length - 1) {
                  completeJourney();
                } else {
                  nextStop();
                }
              }}
            >
              <Icon 
                name={currentStop === routePoints.length - 1 ? "check-circle" : "navigate-next"} 
                size={20} 
                color="white" 
              />
              <Text style={styles.navButtonText}>
                {currentStop === routePoints.length - 1 ? "Complete Journey" : "Next Stop"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.navButton, currentStop === routePoints.length - 1 && styles.navButtonDisabled]}
              onPress={nextStop}
              disabled={currentStop === routePoints.length - 1}
            >
              <Text style={styles.navButtonText}>Skip</Text>
              <Icon name="skip-next" size={20} color="white" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Route Summary */}
      <ScrollView style={styles.routeSummary}>
        <Text style={styles.routeSummaryTitle}>Route Overview</Text>
        {routePoints.map((point, index) => (
          <View 
            key={index} 
            style={[
              styles.routeStopItem,
              index === currentStop && styles.currentRouteStop,
              completedStops.has(index) && styles.completedRouteStop
            ]}
          >
            <View style={styles.stopNumberContainer}>
              <View style={[
                styles.stopNumber,
                index === currentStop && styles.currentStopNumber,
                completedStops.has(index) && styles.completedStopNumber
              ]}>
                {completedStops.has(index) ? (
                  <Icon name="check" size={12} color="white" />
                ) : (
                  <Text style={styles.stopNumberText}>{index}</Text>
                )}
              </View>
              {index < routePoints.length - 1 && (
                <View style={[
                  styles.routeLine,
                  completedStops.has(index) && styles.completedRouteLine
                ]} />
              )}
            </View>
            
            <View style={styles.stopDetails}>
              <Text style={[
                styles.stopLocation,
                index === currentStop && styles.currentStopLocation
              ]}>
                {point.location}
              </Text>
              
              {point.binData && (
                <>
                  <Text style={styles.stopOwner}>{point.binData.ownerName}</Text>
                  <Text style={styles.stopBinId}>Bin: {point.binData.binId}</Text>
                </>
              )}
              
              <Text style={styles.stopTime}>{point.estimatedArrival}</Text>
              
              {point.distanceFromPrevious > 0 && (
                <Text style={styles.stopDistance}>
                  {point.distanceFromPrevious.toFixed(1)} km • {Math.round(point.durationFromPrevious)} min
                </Text>
              )}
            </View>
            
            {completedStops.has(index) && (
              <Icon name="check-circle" size={24} color="#00C853" />
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: scale(4),
  },
  headerTitle: {
    flex: 1,
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: 'white',
    marginLeft: scale(16),
  },
  clearButton: {
    paddingVertical: verticalScale(6),
    paddingHorizontal: scale(12),
    borderRadius: moderateScale(6),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  clearButtonText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: '500',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(8),
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#00C853',
  },
  tabText: {
    fontSize: moderateScale(14),
    color: '#666',
    marginLeft: scale(6),
    fontWeight: '500',
  },
  activeTabText: {
    color: '#00C853',
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  summaryCard: {
    backgroundColor: 'white',
    margin: scale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  summaryTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
  },
  binCounter: {
    backgroundColor: '#00C853',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  binCountText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#00C853',
  },
  statLabel: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(4),
  },
  urgentCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  urgentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  urgentText: {
    marginLeft: scale(12),
    flex: 1,
  },
  urgentTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
  },
  urgentSubtitle: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(2),
  },
  mapCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  mapTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  mapTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginLeft: scale(8),
  },
  serviceStatusBadge: {
    backgroundColor: '#ff9800',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(2),
    borderRadius: moderateScale(10),
    marginLeft: scale(8),
  },
  serviceStatusText: {
    color: 'white',
    fontSize: moderateScale(10),
    fontWeight: 'bold',
  },
  autoSelectButton: {
    backgroundColor: '#f0f9ff',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(6),
    borderWidth: 1,
    borderColor: '#00C853',
  },
  autoSelectText: {
    color: '#00C853',
    fontSize: moderateScale(12),
    fontWeight: '500',
  },
  mapButton: {
    backgroundColor: '#f8f9fa',
    borderRadius: moderateScale(12),
    padding: scale(16),
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  mapButtonDisabled: {
    backgroundColor: '#f5f5f5',
    borderColor: '#dee2e6',
  },
  mapButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mapButtonText: {
    flex: 1,
    marginLeft: scale(12),
    marginRight: scale(8),
  },
  mapButtonTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
  },
  mapButtonSubtitle: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(4),
    lineHeight: moderateScale(16),
  },
  disabledText: {
    color: '#999',
  },
  conflictCard: {
    backgroundColor: '#fff5f5',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  conflictHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  conflictTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#dc2626',
    marginLeft: scale(8),
  },
  conflictMessage: {
    fontSize: moderateScale(14),
    color: '#7f1d1d',
    lineHeight: moderateScale(20),
  },
  selectedBinsCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  selectedBinsTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(12),
  },
  selectedBinItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  binItemInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  binItemDetails: {
    flex: 1,
    marginLeft: scale(12),
  },
  binItemLocation: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
  },
  binItemOwner: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(2),
  },
  binItemDistance: {
    fontSize: moderateScale(11),
    color: '#00C853',
    marginTop: verticalScale(1),
  },
  binItemStatus: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(6),
    marginRight: scale(12),
  },
  binItemStatusText: {
    fontSize: moderateScale(10),
    color: '#166534',
    fontWeight: '500',
  },
  notesCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  notesTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(12),
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: moderateScale(8),
    padding: scale(12),
    fontSize: moderateScale(14),
    color: '#333',
    textAlignVertical: 'top',
    minHeight: verticalScale(80),
  },
  scheduleButton: {
    backgroundColor: '#00C853',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  scheduleButtonText: {
    color: 'white',
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginLeft: scale(8),
  },
  bottomPadding: {
    height: verticalScale(20),
  },
  schedulesContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: scale(40),
  },
  loadingText: {
    fontSize: moderateScale(16),
    color: '#666',
    marginTop: verticalScale(12),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: scale(40),
  },
  emptyText: {
    fontSize: moderateScale(18),
    fontWeight: '600',
    color: '#333',
    marginTop: verticalScale(16),
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: moderateScale(14),
    color: '#666',
    marginTop: verticalScale(8),
    textAlign: 'center',
    lineHeight: moderateScale(20),
  },
  createScheduleButton: {
    backgroundColor: '#00C853',
    paddingHorizontal: scale(24),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    marginTop: verticalScale(20),
  },
  createScheduleText: {
    color: 'white',
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  schedulesList: {
    padding: scale(16),
  },
  scheduleItem: {
    backgroundColor: 'white',
    borderRadius: moderateScale(12),
    padding: scale(16),
    marginBottom: verticalScale(12),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  scheduleId: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: '#333',
  },
  scheduleStatus: {
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  scheduleStatusText: {
    fontSize: moderateScale(10),
    fontWeight: 'bold',
    color: 'white',
  },
  scheduleDetails: {
    marginBottom: verticalScale(16),
  },
  scheduleDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  scheduleDetailText: {
    fontSize: moderateScale(13),
    color: '#666',
    marginLeft: scale(8),
    flex: 1,
  },
  scheduleActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(8),
    justifyContent: 'space-evenly'
  },
  viewDetailsButton: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: scale(15),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(6),
    justifyContent: 'center',
  },
  viewDetailsText: {
    fontSize: moderateScale(12),
    color: '#374151',
    fontWeight: '600',
    marginLeft: scale(5),
  },
  cancelButton: {
    flexDirection: 'row',
    backgroundColor: '#fee2e2',
    paddingHorizontal: scale(24),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(6),
    justifyContent: 'center'
  },
  cancelButtonText: {
    fontSize: moderateScale(12),
    color: '#dc2626',
    fontWeight: '600',
    marginLeft: scale(5),
    
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: moderateScale(16),
    padding: scale(24),
    width: width * 0.9,
    maxWidth: scale(400),
    maxHeight: height * 0.8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(20),
  },
  modalTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginLeft: scale(12),
  },
  modalBody: {
    marginBottom: verticalScale(24),
  },
  confirmDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  confirmLabel: {
    fontSize: moderateScale(14),
    color: '#666',
  },
  confirmValue: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
  },
  notificationNote: {
    fontSize: moderateScale(12),
    color: '#00C853',
    textAlign: 'center',
    marginTop: verticalScale(16),
    fontStyle: 'italic',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelModalButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    marginRight: scale(8),
    alignItems: 'center',
  },
  cancelModalButtonText: {
    fontSize: moderateScale(14),
    color: '#374151',
    fontWeight: '600',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: '#00C853',
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    marginLeft: scale(8),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: {
    fontSize: moderateScale(14),
    color: 'white',
    fontWeight: 'bold',
    marginLeft: scale(6),
  },
  journeyContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  journeyHeader: {
    backgroundColor: '#00C853',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  closeButton: {
    padding: scale(4),
  },
  journeyTitle: {
    flex: 1,
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: 'white',
    marginLeft: scale(16),
  },
  journeyProgress: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  progressText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  journeyStats: {
    flexDirection: 'row',
    backgroundColor: 'white',
    paddingVertical: verticalScale(16),
    paddingHorizontal: scale(16),
    justifyContent: 'space-around',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statCard: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#00C853',
  },
  statLabel: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(4),
  },
  routeMapContainer: {
    height: height * 0.3,
    backgroundColor: 'white',
    margin: scale(16),
    borderRadius: moderateScale(12),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: scale(20),
  },
  mapPlaceholderText: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginTop: verticalScale(12),
    textAlign: 'center',
  },
  mapPlaceholderSubtext: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(4),
    textAlign: 'center',
  },
  routeInfo: {
    fontSize: moderateScale(11),
    color: '#00C853',
    marginTop: verticalScale(8),
    textAlign: 'center',
    fontWeight: '500',
  },
  currentStopCard: {
    backgroundColor: 'white',
    margin: scale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: '#00C853',
  },
  currentStopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  currentStopTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    marginLeft: scale(8),
    flex: 1,
  },
  stopDetails: {
    marginBottom: verticalScale(8),
  },
  stopDetailText: {
    fontSize: moderateScale(13),
    color: '#666',
    marginBottom: verticalScale(4),
  },
  fcmStatusContainer: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb'
  },
  fcmStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  fcmStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8
  },
  fcmStatusText: {
    flex: 1,
    fontSize: 12,
    color: '#6b7280'
  },
  fcmTestButton: {
    backgroundColor: '#e5e7eb',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4
  },
  fcmTestButtonText: {
    fontSize: 11,
    color: '#374151',
    fontWeight: '500'
  },
  stopStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stopStat: {
    fontSize: moderateScale(12),
    color: '#00C853',
    fontWeight: '500',
  },
  navigationControls: {
    backgroundColor: 'white',
    padding: scale(16),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  startJourneyButton: {
    backgroundColor: '#00C853',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(8),
    paddingHorizontal: scale(8),
    borderRadius: moderateScale(8),
  },
  startJourneyText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: '600',
    marginLeft: scale(5),
  },
  activeControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navButton: {
    backgroundColor: '#6b7280',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
  },
  navButtonDisabled: {
    backgroundColor: '#d1d5db',
  },
  completeStopButton: {
    backgroundColor: '#00C853',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
  },
  navButtonText: {
    color: 'white',
    fontSize: moderateScale(14),
    fontWeight: '600',
    marginHorizontal: scale(4),
  },
  routeSummary: {
    flex: 1,
    backgroundColor: 'white',
    margin: scale(16),
    borderRadius: moderateScale(12),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  routeSummaryTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    padding: scale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  routeStopItem: {
    flexDirection: 'row',
    padding: scale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f9fafb',
  },
  currentRouteStop: {
    backgroundColor: '#f0f9ff',
  },
  completedRouteStop: {
    backgroundColor: '#f0fdf4',
  },
  stopNumberContainer: {
    alignItems: 'center',
    marginRight: scale(12),
  },
  stopNumber: {
    width: scale(24),
    height: scale(24),
    borderRadius: scale(12),
    backgroundColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentStopNumber: {
    backgroundColor: '#3b82f6',
  },
  completedStopNumber: {
    backgroundColor: '#10b981',
  },
  stopNumberText: {
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    color: '#374151',
  },
  routeLine: {
    width: 2,
    height: verticalScale(30),
    backgroundColor: '#e5e7eb',
    marginTop: verticalScale(4),
  },
  completedRouteLine: {
    backgroundColor: '#10b981',
  },
  stopLocation: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  currentStopLocation: {
    color: '#1d4ed8',
  },
  stopOwner: {
    fontSize: moderateScale(12),
    color: '#666',
    marginBottom: verticalScale(2),
  },
  stopBinId: {
    fontSize: moderateScale(11),
    color: '#00C853',
    marginBottom: verticalScale(4),
  },
  stopTime: {
    fontSize: moderateScale(12),
    color: '#374151',
    fontWeight: '500',
  },
  stopDistance: {
    fontSize: moderateScale(11),
    color: '#6b7280',
    marginTop: verticalScale(2),
  },
  selectionControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: scale(8),
  },
  selectionCounter: {
    fontSize: moderateScale(12),
    color: '#00C853',
    fontWeight: 'bold',
    marginRight: scale(8),
  },
  doneButton: {
    backgroundColor: '#00C853',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(6),
  },
  doneButtonText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  selectionBanner: {
    backgroundColor: '#dcfce7',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#bbf7d0',
  },
  selectionBannerText: {
    fontSize: moderateScale(14),
    color: '#166534',
    marginLeft: scale(8),
    fontWeight: '500',
  },
  selectedBinMarker: {
    borderColor: '#00C853',
    borderWidth: 3,
  },
  selectionBadge: {
    position: 'absolute',
    top: -scale(5),
    right: -scale(5),
    backgroundColor: '#00C853',
    borderRadius: scale(10),
    width: scale(20),
    height: scale(20),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  selectionText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  markCompleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 4,
  },
  markCompleteText: {
    color: 'white',
    fontSize: scale(14),
    fontWeight: '500',
    marginLeft: 4,
  },
  continueJourneyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f59e0b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 4,
  },
  continueJourneyText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 4,
  },
  deleteButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  generateReportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#00C853',
  },
  generateReportText: {
    color: '#00C853',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  rescheduleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#00C853',
  },
  rescheduleButtonText: {
    color: '#00C853',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  schedulesHeader: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  scheduleCountsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  scheduleCountItem: {
    alignItems: 'center',
  },
  scheduleCountNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  scheduleCountLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  bulkActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  fcmStatusContainer: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb'
  },
  fcmStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  fcmStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8
  },
  fcmStatusText: {
    flex: 1,
    fontSize: 12,
    color: '#6b7280'
  },
  fcmTestButton: {
    backgroundColor: '#e5e7eb',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4
  },
  fcmTestButtonText: {
    fontSize: 11,
    color: '#374151',
    fontWeight: '500'
  },
  fcmErrorText: {
    fontSize: 10,
    color: '#ef4444',
    marginTop: 4,
    fontStyle: 'italic'
  },
  bulkDeleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  bulkDeleteText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
});

export default SchedulePickup;