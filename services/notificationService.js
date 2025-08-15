// services/NotificationService.js
import React from 'react';
import { Alert, Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import * as Device from 'expo-device';

// Import FCMAPIService - make sure the path and export are correct
import FCMAPIService from './fcmService'; 

// Navigation ref - you'll need to set this up properly
let navigationRef = null;

// Function to set navigation reference
export const setNavigationRef = (ref) => {
  navigationRef = ref;
};

class NotificationService {
  constructor() {
    try {
      this.fcmService = new FCMAPIService();
      this.isInitialized = false;
    } catch (error) {
      console.error('❌ Error creating FCMAPIService:', error);
      this.fcmService = null;
      this.isInitialized = false;
    }
  }

  async initialize(userId, userType) {
    try {
      console.log('🔄 Initializing NotificationService for:', userId, userType);

      // Check if FCM service is available
      if (!this.fcmService) {
        console.error('❌ FCM service not available');
        return false;
      }

      // Request permission
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        console.warn('⚠️ FCM permission not granted');
        return false;
      }

      console.log('✅ FCM permission granted');

      // Get FCM token
      const fcmToken = await messaging().getToken();
      
      if (fcmToken) {
        console.log('📱 FCM token obtained:', fcmToken.substring(0, 20) + '...');
        
        // Get device info safely
        let deviceInfo = {};
        try {
          deviceInfo = {
            platform: Platform.OS,
            version: await Device.getSystemVersion(),
            model: await Device.getModel()
          };
        } catch (deviceError) {
          console.warn('⚠️ Could not get device info:', deviceError);
          deviceInfo = {
            platform: Platform.OS,
            version: 'unknown',
            model: 'unknown'
          };
        }

        // Register token with your server
        try {
          await this.fcmService.registerFCMToken(userId, userType, fcmToken, deviceInfo);
          console.log('✅ FCM token registered successfully');
          this.isInitialized = true;
          return true;
        } catch (registerError) {
          console.error('❌ Failed to register FCM token:', registerError);
          // Still consider initialized for local functionality
          this.isInitialized = true;
          return true;
        }
      } else {
        console.error('❌ No FCM token received');
        return false;
      }

    } catch (error) {
      console.error('❌ Failed to initialize notifications:', error);
      return false;
    }
  }

  // Set up message handlers
  setupMessageHandlers() {
    try {
      console.log('📱 Setting up FCM message handlers...');

      // Foreground messages
      const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
        console.log('📱 Foreground message received:', remoteMessage);
        
        // Show in-app notification or update UI
        this.handleForegroundMessage(remoteMessage);
      });

      // Background/quit messages
      const unsubscribeBackground = messaging().onNotificationOpenedApp(remoteMessage => {
        console.log('📱 Notification opened app:', remoteMessage);
        this.handleNotificationOpen(remoteMessage);
      });

      // App opened from quit state
      messaging()
        .getInitialNotification()
        .then(remoteMessage => {
          if (remoteMessage) {
            console.log('📱 App opened from notification:', remoteMessage);
            this.handleNotificationOpen(remoteMessage);
          }
        })
        .catch(error => {
          console.error('❌ Error getting initial notification:', error);
        });

      console.log('✅ FCM message handlers set up successfully');

      // Return unsubscribe functions for cleanup
      return {
        unsubscribeForeground,
        unsubscribeBackground
      };

    } catch (error) {
      console.error('❌ Error setting up message handlers:', error);
      return null;
    }
  }

  handleForegroundMessage(message) {
    try {
      const { notification, data } = message;
      
      if (!notification) {
        console.warn('⚠️ Received message without notification payload');
        return;
      }

      // Show local notification or update UI based on type
      if (data?.type === 'bin_scheduled') {
        // Handle bin schedule notification
        this.showInAppAlert(
          notification.title,
          notification.body,
          data
        );
      } else if (data?.type === 'pickup_completed') {
        // Handle pickup completion notification
        this.showInAppAlert(
          notification.title,
          notification.body,
          data
        );
      } else {
        // Handle generic notification
        this.showInAppAlert(
          notification.title,
          notification.body,
          data || {}
        );
      }
    } catch (error) {
      console.error('❌ Error handling foreground message:', error);
    }
  }

  handleNotificationOpen(message) {
    try {
      const { data } = message;
      
      if (!data) {
        console.warn('⚠️ Notification opened without data payload');
        return;
      }

      // Check if navigation is available
      if (!navigationRef) {
        console.warn('⚠️ Navigation ref not set, cannot navigate');
        return;
      }
      
      // Navigate to relevant screen based on notification type
      if (data.type === 'bin_scheduled') {
        // Navigate to bin details or schedule view
        try {
          navigationRef.navigate('BinDetails', { 
            binId: data.binId,
            scheduleId: data.scheduleId 
          });
        } catch (navError) {
          console.error('❌ Navigation error for bin_scheduled:', navError);
          // Fallback navigation
          navigationRef.navigate('Home');
        }
      } else if (data.type === 'pickup_completed') {
        // Navigate to completion confirmation
        try {
          navigationRef.navigate('PickupHistory', {
            scheduleId: data.scheduleId
          });
        } catch (navError) {
          console.error('❌ Navigation error for pickup_completed:', navError);
          // Fallback navigation
          navigationRef.navigate('Home');
        }
      } else {
        // Default navigation
        navigationRef.navigate('Home');
      }
    } catch (error) {
      console.error('❌ Error handling notification open:', error);
    }
  }

  showInAppAlert(title, message, data) {
    try {
      const alertTitle = title || 'Notification';
      const alertMessage = message || 'You have a new notification';

      Alert.alert(
        alertTitle,
        alertMessage,
        [
          { text: 'OK', style: 'default' },
          {
            text: 'View Details',
            onPress: () => {
              try {
                this.handleNotificationOpen({ data });
              } catch (error) {
                console.error('❌ Error in View Details action:', error);
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('❌ Error showing in-app alert:', error);
    }
  }

  // Method to check if service is initialized
  isServiceInitialized() {
    return this.isInitialized;
  }

  // Method to get FCM service instance
  getFCMService() {
    return this.fcmService;
  }

  // Method to manually refresh FCM token
  async refreshFCMToken(userId, userType) {
    try {
      if (!this.fcmService) {
        throw new Error('FCM service not available');
      }

      const fcmToken = await messaging().getToken(true); // Force refresh
      
      if (fcmToken) {
        const deviceInfo = {
          platform: Platform.OS,
          version: await Device.getSystemVersion().catch(() => 'unknown'),
          model: await Device.getModel().catch(() => 'unknown')
        };

        await this.fcmService.registerFCMToken(userId, userType, fcmToken, deviceInfo);
        console.log('✅ FCM token refreshed successfully');
        return true;
      }

      return false;
    } catch (error) {
      console.error('❌ Error refreshing FCM token:', error);
      return false;
    }
  }

  // Cleanup method
  cleanup() {
    try {
      this.isInitialized = false;
      // Add any cleanup logic here
      console.log('🧹 NotificationService cleaned up');
    } catch (error) {
      console.error('❌ Error during cleanup:', error);
    }
  }
}

// Create and export singleton instance
const notificationServiceInstance = new NotificationService();

export default notificationServiceInstance;

// Also export the class for direct instantiation if needed
export { NotificationService };