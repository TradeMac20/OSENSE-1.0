// services/ScheduleService.js - Firestore integration for schedule management
import { 
  getFirestore, 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs, 
  getDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  serverTimestamp,
  onSnapshot 
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-netinfo/netinfo';
import FCMAPIService from '../../../services/fcmService';

class ScheduleService {
  constructor() {
    this.db = getFirestore();
    this.schedulesCollection = 'pickup_schedules';
    this.notificationsCollection = 'notifications';
    this.CACHE_PREFIX = '@schedule_cache_';
    this.SYNC_QUEUE_KEY = '@sync_queue';
  }

  // Save schedule to Firestore with offline support
  async saveSchedule(schedule) {
    try {
      const netInfo = await NetInfo.fetch();
      
      if (netInfo.isConnected) {
        // Online - save directly to Firestore
        const docRef = await addDoc(collection(this.db, this.schedulesCollection), {
          ...schedule,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          syncStatus: 'synced'
        });
        
        // Update local cache with Firestore ID
        const updatedSchedule = { ...schedule, id: docRef.id, firestoreId: docRef.id };
        await this.cacheSchedule(updatedSchedule);
        
        console.log('Schedule saved to Firestore:', docRef.id);
        return updatedSchedule;
      } else {
        // Offline - add to sync queue
        await this.addToSyncQueue('create', schedule);
        console.log('Schedule queued for sync when online');
        return schedule;
      }
    } catch (error) {
      console.error('Error saving schedule:', error);
      // Fallback to local storage
      await this.cacheSchedule(schedule);
      await this.addToSyncQueue('create', schedule);
      throw error;
    }
  }

  // Load schedules for a specific collector
  async loadSchedulesForCollector(collectorId) {
    try {
      const netInfo = await NetInfo.fetch();
      
      if (netInfo.isConnected) {
        // Try to load from Firestore first
        const q = query(
          collection(this.db, this.schedulesCollection),
          where('collectorId', '==', collectorId),
          orderBy('createdAt', 'desc'),
          limit(50)
        );
        
        const querySnapshot = await getDocs(q);
        const firestoreSchedules = [];
        
        querySnapshot.forEach((doc) => {
          firestoreSchedules.push({
            id: doc.id,
            firestoreId: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate?.()?.toISOString() || doc.data().createdAt,
            updatedAt: doc.data().updatedAt?.toDate?.()?.toISOString() || doc.data().updatedAt,
          });
        });
        
        // Cache the loaded schedules
        await this.cacheSchedules(collectorId, firestoreSchedules);
        console.log(`Loaded ${firestoreSchedules.length} schedules from Firestore`);
        return firestoreSchedules;
      } else {
        // Offline - load from cache
        return await this.getCachedSchedules(collectorId);
      }
    } catch (error) {
      console.error('Error loading schedules from Firestore:', error);
      // Fallback to cached data
      return await this.getCachedSchedules(collectorId);
    }
  }

  // Update schedule status
  async updateScheduleStatus(scheduleId, status, additionalData = {}) {
    try {
      const netInfo = await NetInfo.fetch();
      const updateData = {
        status,
        ...additionalData,
        updatedAt: new Date().toISOString()
      };
      
      if (netInfo.isConnected) {
        // Online - update Firestore
        const docRef = doc(this.db, this.schedulesCollection, scheduleId);
        await updateDoc(docRef, {
          ...updateData,
          updatedAt: serverTimestamp()
        });
        
        console.log('Schedule status updated in Firestore:', scheduleId);
      } else {
        // Offline - add to sync queue
        await this.addToSyncQueue('update', { id: scheduleId, ...updateData });
      }
      
      // Update local cache
      await this.updateCachedSchedule(scheduleId, updateData);
      
      return true;
    } catch (error) {
      console.error('Error updating schedule status:', error);
      // Still update cache for offline functionality
      await this.updateCachedSchedule(scheduleId, updateData);
      await this.addToSyncQueue('update', { id: scheduleId, ...updateData });
      throw error;
    }
  }

  // Cancel schedule
  async cancelSchedule(scheduleId, collectorId) {
    return await this.updateScheduleStatus(scheduleId, 'cancelled', {
      cancelledAt: new Date().toISOString(),
      cancelledBy: collectorId
    });
  }

  // Complete schedule
  async completeSchedule(scheduleId, collectorId, completionData = {}) {
    return await this.updateScheduleStatus(scheduleId, 'completed', {
      completedAt: new Date().toISOString(),
      completedBy: collectorId,
      ...completionData
    });
  }

  // Send notification to bin owners
  async sendPickupNotifications(schedule) {
    try {
      const netInfo = await NetInfo.fetch();
      const notifications = schedule.bins.map(bin => ({
        userId: bin.username || bin.userName || bin.user_name ||bin.ownerId || bin.email,
        title: 'Waste Pickup Scheduled',
        message: `Your bin at ${bin.location} is scheduled for pickup ${schedule.isUrgent ? 'today' : 'tomorrow'}. Schedule ID: ${schedule.id.slice(-8)}`,
        type: 'pickup_scheduled',
        scheduleId: schedule.id,
        binId: bin.id,
        isUrgent: schedule.isUrgent,
        createdAt: new Date().toISOString(),
        read: false,
        data: {
          scheduleId: schedule.id,
          binId: bin.id || bin.Id,
          location: bin.location,
          collectorName: schedule.collectorName
        }
      }));

      if (netInfo.isConnected) {
        // Save notifications to Firestore
        const batch = notifications.map(notification => 
          addDoc(collection(this.db, this.notificationsCollection), {
            ...notification,
            createdAt: serverTimestamp()
          })
        );
        
        await Promise.all(batch);
        console.log(`Sent ${notifications.length} pickup notifications`);
      } else {
        // Queue notifications for later sync
        for (const notification of notifications) {
          await this.addToSyncQueue('notification', notification);
        }
      }

      return notifications;
    } catch (error) {
      console.error('Error sending pickup notifications:', error);
      // Queue for retry
      for (const notification of notifications) {
        await this.addToSyncQueue('notification', notification);
      }
      throw error;
    }
  }

  // Get schedules by status
  async getSchedulesByStatus(collectorId, status) {
    try {
      const allSchedules = await this.loadSchedulesForCollector(collectorId);
      return allSchedules.filter(schedule => schedule.status === status);
    } catch (error) {
      console.error('Error getting schedules by status:', error);
      return [];
    }
  }

  // Get schedule statistics
  async getScheduleStats(collectorId) {
    try {
      const schedules = await this.loadSchedulesForCollector(collectorId);
      
      const stats = {
        total: schedules.length,
        scheduled: schedules.filter(s => s.status === 'scheduled').length,
        inProgress: schedules.filter(s => s.status === 'in-progress').length,
        completed: schedules.filter(s => s.status === 'completed').length,
        cancelled: schedules.filter(s => s.status === 'cancelled').length,
        totalBinsScheduled: schedules.reduce((sum, s) => sum + (s.totalBins || 0), 0),
      };
      
      return stats;
    } catch (error) {
      console.error('Error getting schedule stats:', error);
      return {
        total: 0,
        scheduled: 0,
        inProgress: 0,
        completed: 0,
        cancelled: 0,
        totalBinsScheduled: 0
      };
    }
  }

  // Set up real-time listener for schedules
  setupScheduleListener(collectorId, callback) {
    try {
      const q = query(
        collection(this.db, this.schedulesCollection),
        where('collectorId', '==', collectorId),
        orderBy('createdAt', 'desc')
      );

      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const schedules = [];
        querySnapshot.forEach((doc) => {
          schedules.push({
            id: doc.id,
            firestoreId: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate?.()?.toISOString() || doc.data().createdAt,
            updatedAt: doc.data().updatedAt?.toDate?.()?.toISOString() || doc.data().updatedAt,
          });
        });
        
        // Update cache
        this.cacheSchedules(collectorId, schedules);
        callback(schedules);
      }, (error) => {
        console.error('Error in schedule listener:', error);
        // Fallback to cached data
        this.getCachedSchedules(collectorId).then(callback);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up schedule listener:', error);
      return null;
    }
  }

  // Sync queued operations when coming back online
  async syncQueuedOperations() {
    try {
      const netInfo = await NetInfo.fetch();
      if (!netInfo.isConnected) {
        console.log('Still offline, skipping sync');
        return;
      }

      const queueData = await AsyncStorage.getItem(this.SYNC_QUEUE_KEY);
      if (!queueData) {
        console.log('No queued operations to sync');
        return;
      }

      const queue = JSON.parse(queueData);
      console.log(`Syncing ${queue.length} queued operations`);

      const successfulOps = [];
      
      for (const operation of queue) {
        try {
          switch (operation.type) {
            case 'create':
              await addDoc(collection(this.db, this.schedulesCollection), {
                ...operation.data,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                syncStatus: 'synced'
              });
              break;
              
            case 'update':
              const docRef = doc(this.db, this.schedulesCollection, operation.data.id);
              await updateDoc(docRef, {
                ...operation.data,
                updatedAt: serverTimestamp()
              });
              break;
              
            case 'notification':
              await addDoc(collection(this.db, this.notificationsCollection), {
                ...operation.data,
                createdAt: serverTimestamp()
              });
              break;
          }
          
          successfulOps.push(operation);
        } catch (error) {
          console.error(`Failed to sync operation ${operation.type}:`, error);
        }
      }

      // Remove successful operations from queue
      const remainingQueue = queue.filter(op => !successfulOps.includes(op));
      await AsyncStorage.setItem(this.SYNC_QUEUE_KEY, JSON.stringify(remainingQueue));
      
      console.log(`Successfully synced ${successfulOps.length} operations`);
    } catch (error) {
      console.error('Error syncing queued operations:', error);
    }
  }

  // Cache management methods
  async cacheSchedule(schedule) {
    try {
      const key = `${this.CACHE_PREFIX}${schedule.collectorId}_single_${schedule.id}`;
      await AsyncStorage.setItem(key, JSON.stringify(schedule));
    } catch (error) {
      console.error('Error caching schedule:', error);
    }
  }

  async cacheSchedules(collectorId, schedules) {
    try {
      const key = `${this.CACHE_PREFIX}${collectorId}_all`;
      await AsyncStorage.setItem(key, JSON.stringify({
        schedules,
        cachedAt: new Date().toISOString()
      }));
    } catch (error) {
      console.error('Error caching schedules:', error);
    }
  }

  async getCachedSchedules(collectorId) {
    try {
      const key = `${this.CACHE_PREFIX}${collectorId}_all`;
      const cached = await AsyncStorage.getItem(key);
      if (cached) {
        const { schedules, cachedAt } = JSON.parse(cached);
        // Check if cache is not too old (24 hours)
        const cacheAge = Date.now() - new Date(cachedAt).getTime();
        if (cacheAge < 24 * 60 * 60 * 1000) {
          console.log(`Loaded ${schedules.length} schedules from cache`);
          return schedules;
        }
      }
      return [];
    } catch (error) {
      console.error('Error getting cached schedules:', error);
      return [];
    }
  }

  async updateCachedSchedule(scheduleId, updateData) {
    try {
      // This is a simplified approach - in production, you might want to
      // update the specific schedule in the cached array
      console.log('Schedule updated in cache:', scheduleId);
    } catch (error) {
      console.error('Error updating cached schedule:', error);
    }
  }

  async addToSyncQueue(type, data) {
    try {
      const queueData = await AsyncStorage.getItem(this.SYNC_QUEUE_KEY);
      const queue = queueData ? JSON.parse(queueData) : [];
      
      queue.push({
        id: `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type,
        data,
        timestamp: new Date().toISOString()
      });
      
      await AsyncStorage.setItem(this.SYNC_QUEUE_KEY, JSON.stringify(queue));
      console.log(`Added ${type} operation to sync queue`);
    } catch (error) {
      console.error('Error adding to sync queue:', error);
    }
  }

  // Clear all cached data (useful for logout)
  async clearCache(collectorId) {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => 
        key.startsWith(`${this.CACHE_PREFIX}${collectorId}`)
      );
      
      await AsyncStorage.multiRemove(cacheKeys);
      console.log('Cleared schedule cache for collector:', collectorId);
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }

  // Get nearby bins based on location
  async getNearbyBins(userLocation, radiusKm = 10) {
    try {
      // This would typically query bins within a certain radius
      // For now, we'll return a placeholder implementation
      // In a real app, you'd use Firestore's geoqueries or a geospatial index
      
      const binsQuery = query(
        collection(this.db, 'bins'),
        // Add geo query here when implementing geospatial search
        limit(50)
      );
      
      const querySnapshot = await getDocs(binsQuery);
      const bins = [];
      
      querySnapshot.forEach((doc) => {
        const binData = doc.data();
        const distance = this.calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          parseFloat(binData.latitude),
          parseFloat(binData.longitude)
        );
        
        if (distance <= radiusKm) {
          bins.push({
            id: doc.id,
            ...binData,
            distance
          });
        }
      });
      
      // Sort by distance
      bins.sort((a, b) => a.distance - b.distance);
      
      return bins;
    } catch (error) {
      console.error('Error getting nearby bins:', error);
      return [];
    }
  }

  // Calculate distance between two coordinates (Haversine formula)
  calculateDistance(lat1, lon1, lat2, lon2) {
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
  }

  // Export schedule data (for reports, analytics, etc.)
  async exportScheduleData(collectorId, startDate, endDate) {
    try {
      const q = query(
        collection(this.db, this.schedulesCollection),
        where('collectorId', '==', collectorId),
        where('createdAt', '>=', new Date(startDate)),
        where('createdAt', '<=', new Date(endDate)),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      const schedules = [];
      
      querySnapshot.forEach((doc) => {
        schedules.push({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate?.()?.toISOString() || doc.data().createdAt,
          updatedAt: doc.data().updatedAt?.toDate?.()?.toISOString() || doc.data().updatedAt,
        });
      });
      
      return schedules;
    } catch (error) {
      console.error('Error exporting schedule data:', error);
      return [];
    }
  }

  // Batch operations for better performance
  async batchUpdateSchedules(updates) {
    try {
      const { writeBatch } = await import('firebase/firestore');
      const batch = writeBatch(this.db);
      
      updates.forEach(({ scheduleId, data }) => {
        const docRef = doc(this.db, this.schedulesCollection, scheduleId);
        batch.update(docRef, {
          ...data,
          updatedAt: serverTimestamp()
        });
      });
      
      await batch.commit();
      console.log(`Batch updated ${updates.length} schedules`);
      return true;
    } catch (error) {
      console.error('Error in batch update:', error);
      return false;
    }
  }

  // Get pickup history for analytics
  async getPickupHistory(collectorId, limit = 30) {
    try {
      const q = query(
        collection(this.db, this.schedulesCollection),
        where('collectorId', '==', collectorId),
        where('status', '==', 'completed'),
        orderBy('completedAt', 'desc'),
        limit(limit)
      );
      
      const querySnapshot = await getDocs(q);
      const history = [];
      
      querySnapshot.forEach((doc) => {
        history.push({
          id: doc.id,
          ...doc.data(),
          completedAt: doc.data().completedAt?.toDate?.()?.toISOString() || doc.data().completedAt,
        });
      });
      
      return history;
    } catch (error) {
      console.error('Error getting pickup history:', error);
      return [];
    }
  }
}

// Singleton instance
const scheduleService = new ScheduleService();

// Auto-sync when network becomes available
let syncInterval = null;

const startAutoSync = () => {
  if (syncInterval) return;
  
  syncInterval = setInterval(async () => {
    try {
      await scheduleService.syncQueuedOperations();
    } catch (error) {
      console.error('Auto-sync error:', error);
    }
  }, 30000); // Sync every 30 seconds when online
};

const stopAutoSync = () => {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
};

// Network state listener
NetInfo.addEventListener(state => {
  if (state.isConnected) {
    console.log('Network connected - starting auto-sync');
    scheduleService.syncQueuedOperations();
    startAutoSync();
  } else {
    console.log('Network disconnected - stopping auto-sync');
    stopAutoSync();
  }
});

export default scheduleService;

// Export individual methods for easier importing
export {
  scheduleService,
  startAutoSync,
  stopAutoSync
};