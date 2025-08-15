
// services/FCMAPIService.js

import * as Device from 'expo-device';
import { auth } from '../F_components/firebase';

class FCMAPIService {
  constructor(baseURL = 'https://osense.onrender.com/api/fcm') { 
    this.baseURL = baseURL;
    this.timeout = 15000; // 15 second timeout
  }

  async getAuthToken() {
    try {
      // Check if Firebase is initialized and user is authenticated
      if (!auth) {
        throw new Error('Firebase Auth not initialized');
      }

      const user = auth.currentUser;
      
      if (!user) {
        throw new Error('User not authenticated');
      }
      
      // Force refresh token to ensure it's valid
      const token = await user.getIdToken(true);
      return token;
    } catch (error) {
      console.error('Failed to get auth token:', error);
      throw new Error(`Authentication failed: ${error.message}`);
    }
  }

  async makeRequest(endpoint, options = {}) {
    try {
      const token = await this.getAuthToken();
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);
      
      const response = await fetch(`${this.baseURL}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...options.headers
        },
        signal: controller.signal,
        ...options
      });

      clearTimeout(timeoutId);
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || data.message || `HTTP ${response.status}`);
      }
      
      return data;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timeout - please check your connection');
      }
      throw error;
    }
  }


  // CRITICAL: Send bin schedule notifications to all bin owners
  async sendBinScheduleNotification(scheduleData) {
    try {
      console.log('📤 FCMAPIService: Sending bin schedule notifications...');
      console.log('Schedule data:', {
        scheduleId: scheduleData.scheduleId,
        binsCount: scheduleData.bins?.length,
        urgent: scheduleData.isUrgent
      });
      
      // Validate required data
      if (!scheduleData.scheduleId) {
        throw new Error('Schedule ID is required');
      }
      
      if (!scheduleData.bins || !Array.isArray(scheduleData.bins) || scheduleData.bins.length === 0) {
        throw new Error('Bins array is required and cannot be empty');
      }
      
      if (!scheduleData.collectorName) {
        throw new Error('Collector name is required');
      }
      
      // Ensure all bins have owner IDs
      const binsWithoutOwners = scheduleData.bins.filter(bin => !bin.ownerId && !bin.userId);
      if (binsWithoutOwners.length > 0) {
        console.warn('⚠️ Some bins missing owner IDs:', binsWithoutOwners);
        
        // Filter out bins without owners but continue with valid ones
        scheduleData.bins = scheduleData.bins.filter(bin => bin.ownerId || bin.userId);
        
        if (scheduleData.bins.length === 0) {
          throw new Error('No bins with valid owner IDs found');
        }
      }
      
      // Prepare the request payload
      const payload = {
        scheduleId: scheduleData.scheduleId,
        collectorId: scheduleData.collectorId,
        collectorName: scheduleData.collectorName,
        bins: scheduleData.bins.map(bin => ({
          id: bin.id,
          binId: bin.binId,
          location: bin.location,
          ownerId: bin.ownerId || bin.userId, // Ensure owner ID is present
          ownerName: bin.ownerName
        })),
        scheduledDate: scheduleData.scheduledDate,
        isUrgent: scheduleData.isUrgent || false,
        estimatedTime: scheduleData.estimatedTime
      };
      
      console.log('📡 Sending to FCM API:', {
        endpoint: '/send-bin-schedule',
        binsWithOwners: payload.bins.length,
        binOwners: payload.bins.map(b => b.ownerId)
      });
      
      const response = await this.makeRequest('/send-bin-schedule', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ FCM API Response:', response);
      
      return {
        success: true,
        scheduleId: response.scheduleId,
        totalBins: response.totalBins,
        successfulNotifications: response.successfulNotifications,
        failedNotifications: response.failedNotifications,
        results: response.results,
        errors: response.errors
      };
      
    } catch (error) {
      console.error('❌ FCMAPIService: Failed to send bin schedule notifications:', error);
      
      // Return error response in consistent format
      return {
        success: false,
        error: error.message,
        scheduleId: scheduleData.scheduleId,
        totalBins: scheduleData.bins?.length || 0,
        successfulNotifications: 0,
        failedNotifications: scheduleData.bins?.length || 0,
        results: [],
        errors: [{
          error: error.message,
          type: 'service_error'
        }]
      };
    }
  }

  // Send pickup completion notifications to bin owners
  async sendPickupCompletionNotification(completionData) {
    try {
      console.log('✅ FCMAPIService: Sending pickup completion notifications...');
      
      if (!completionData.scheduleId) {
        throw new Error('Schedule ID is required');
      }
      
      if (!completionData.bins || !Array.isArray(completionData.bins)) {
        throw new Error('Bins array is required');
      }
      
      if (!completionData.collectorName) {
        throw new Error('Collector name is required');
      }
      
      const payload = {
        scheduleId: completionData.scheduleId,
        collectorName: completionData.collectorName,
        bins: completionData.bins.map(bin => ({
          id: bin.id,
          binId: bin.binId,
          location: bin.location,
          ownerId: bin.ownerId || bin.userId,
          ownerName: bin.ownerName
        })),
        completedAt: completionData.completedAt || new Date().toISOString()
      };
      
      console.log('📡 Sending completion notifications for:', {
        scheduleId: payload.scheduleId,
        binsCount: payload.bins.length
      });
      
      const response = await this.makeRequest('/send-pickup-completion', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ Completion notifications sent:', response);
      
      return {
        success: true,
        scheduleId: response.scheduleId,
        results: response.results,
        errors: response.errors
      };
      
    } catch (error) {
      console.error('❌ Failed to send completion notifications:', error);
      
      return {
        success: false,
        error: error.message,
        scheduleId: completionData.scheduleId,
        results: [],
        errors: [{
          error: error.message,
          type: 'service_error'
        }]
      };
    }
  }

  // Send single notification to a user
  async sendNotificationToUser(userId, userType, title, message, data = {}) {
    try {
      console.log(`📤 Sending notification to ${userType} ${userId}:`, title);
      
      const payload = {
        userId,
        userType,
        title,
        message,
        data,
        priority: data.isUrgent ? 'high' : 'normal'
      };
      
      const response = await this.makeRequest('/send-to-user', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ Individual notification sent:', response);
      return response;
      
    } catch (error) {
      console.error(`❌ Failed to send notification to ${userId}:`, error);
      throw error;
    }
  }

  // Send notifications to multiple users
  async sendMulticastNotification(userIds, userType, title, message, data = {}) {
    try {
      console.log(`📤 Sending multicast notification to ${userIds.length} ${userType}s:`, title);
      
      const payload = {
        userIds,
        userType,
        title,
        message,
        data,
        priority: data.isUrgent ? 'high' : 'normal'
      };
      
      const response = await this.makeRequest('/send-multicast', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ Multicast notification sent:', response);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to send multicast notification:', error);
      throw error;
    }
  }

  // Register FCM token for a user - FIXED VERSION
    async registerFCMToken(userId, userType, fcmToken) {
      try {
        console.log(`🔑 Registering FCM token for ${userType} ${userId}`);
  
        let deviceInfo = {};
        try {
          deviceInfo = {
            model: Device.modelName || 'unknown',
            os: Device.osName || 'unknown',
            osVersion: Device.osVersion || 'unknown',
            manufacturer: Device.manufacturer || 'unknown',
            isPhysical: Device.isDevice || true,
          };
        } catch (deviceError) {
          console.warn('Could not get device info:', deviceError);
          deviceInfo = {
            model: 'unknown',
            os: 'unknown',
            osVersion: 'unknown',
            manufacturer: 'unknown',
            isPhysical: true,
          };
        }
  
        const payload = {
          userId,
          userType,
          fcmToken,
          deviceInfo,
        };
  
        const response = await this.makeRequest('/register-token', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
  
        console.log('✅ FCM token registered:', response);
        return response;
      } catch (error) {
        console.error('❌ Failed to register FCM token:', error);
        throw error;
      }
    }
  // Remove FCM token for a user
  async removeFCMToken(userId, userType) {
    try {
      console.log(`🗑️ Removing FCM token for ${userType} ${userId}`);
      
      const payload = {
        userId,
        userType
      };
      
      const response = await this.makeRequest('/remove-token', {
        method: 'DELETE',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ FCM token removed:', response);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to remove FCM token:', error);
      throw error;
    }
  }

  // Get notification history for a user
  async getNotificationHistory(userId, limit = 50) {
    try {
      console.log(`📜 Getting notification history for user ${userId}`);
      
      const response = await this.makeRequest(`/notifications/${userId}?limit=${limit}`, {
        method: 'GET'
      });
      
      console.log(`✅ Retrieved ${response.notifications?.length || 0} notifications`);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to get notification history:', error);
      throw error;
    }
  }

  // Mark notification as read
  async markNotificationAsRead(notificationId) {
    try {
      console.log(`✓ Marking notification ${notificationId} as read`);
      
      const response = await this.makeRequest(`/notifications/${notificationId}/read`, {
        method: 'PATCH'
      });
      
      console.log('✅ Notification marked as read:', response);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to mark notification as read:', error);
      throw error;
    }
  }

  // Bulk mark notifications as read
  async markNotificationsAsRead(userId, notificationIds) {
    try {
      console.log(`✓ Bulk marking ${notificationIds.length} notifications as read for user ${userId}`);
      
      const payload = {
        userId,
        notificationIds
      };
      
      const response = await this.makeRequest('/notifications/bulk-read', {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ Notifications marked as read:', response);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to bulk mark notifications as read:', error);
      throw error;
    }
  }

  // Get notification statistics
  async getNotificationStats(userId) {
    try {
      console.log(`📊 Getting notification stats for user ${userId}`);
      
      const response = await this.makeRequest(`/notifications/${userId}/stats`, {
        method: 'GET'
      });
      
      console.log('✅ Notification stats retrieved:', response.stats);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to get notification stats:', error);
      throw error;
    }
  }

  // Send test notification
  async sendTestNotification(userId, userType = 'consumer') {
    try {
      console.log(`🧪 Sending test notification to ${userType} ${userId}`);
      
      const payload = {
        userId,
        userType
      };
      
      const response = await this.makeRequest('/test-notification', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      
      console.log('✅ Test notification sent:', response);
      return response;
      
    } catch (error) {
      console.error('❌ Failed to send test notification:', error);
      throw error;
    }
  }

  // Check FCM service health
  async checkHealth() {
    try {
      console.log('🏥 Checking FCM service health...');
      
      const response = await this.makeRequest('/health', {
        method: 'GET'
      });
      
      console.log('✅ FCM service is healthy:', response);
      return response;
      
    } catch (error) {
      console.error('❌ FCM service health check failed:', error);
      throw error;
    }
  }

  // Utility method to validate bin data before sending notifications
  validateBinData(bins) {
    const errors = [];
    const validBins = [];
    
    bins.forEach((bin, index) => {
      const ownerId = bin.ownerId || bin.userId;
      
      if (!ownerId) {
        errors.push({
          index,
          binId: bin.id || bin.binId || 'unknown',
          location: bin.location || 'unknown',
          error: 'Missing owner ID'
        });
      } else if (!bin.location) {
        errors.push({
          index,
          binId: bin.id || bin.binId || 'unknown',
          ownerId: ownerId,
          error: 'Missing location'
        });
      } else {
        validBins.push(bin);
      }
    });
    
    return {
      valid: validBins,
      invalid: errors,
      hasErrors: errors.length > 0
    };
  }

  // Enhanced logging method
  logNotificationAttempt(type, data) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] 📱 FCM Notification Attempt:`);
    console.log(`   Type: ${type}`);
    console.log(`   Data:`, JSON.stringify(data, null, 2));
  }
}

// Export the service
export default FCMAPIService;

// Also provide a factory function for easy instantiation
export const createFCMService = (baseURL) => {
  return new FCMAPIService(baseURL);
};

// Constants for notification types
export const NOTIFICATION_TYPES = {
  BIN_SCHEDULED: 'bin_scheduled',
  PICKUP_COMPLETED: 'pickup_completed',
  SCHEDULE_CANCELLED: 'schedule_cancelled',
  URGENT_PICKUP: 'urgent_pickup',
  TEST: 'test'
};

// Constants for user types
export const USER_TYPES = {
  COLLECTOR: 'collector',
  CONSUMER: 'consumer'
};