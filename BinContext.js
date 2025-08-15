// BinContext.js - Fixed version to prevent infinite refreshes
import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  where, 
  orderBy,
  onSnapshot,
  getFirestore 
} from '@react-native-firebase/firestore';

// Initialize Firestore
import {db} from './F_components/firebase'

// API Configuration
const API_BASE_URL = 'https://osense.onrender.com/api';

// Create Context
const BinContext = createContext();

// Custom hook to use the BinContext
export const useBins = () => {
  const context = useContext(BinContext);
  if (!context) {
    throw new Error('useBins must be used within a BinProvider');
  }
  return context;
};

// Simplified API Helper function without authentication
const apiCall = async (url, options = {}) => {
  try {
    const isGetOrHead = !options.method || options.method.toUpperCase() === 'GET' || options.method.toUpperCase() === 'HEAD';
    
    const requestOptions = {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    if (isGetOrHead && requestOptions.body) {
      console.warn('Removing body from GET/HEAD request to:', url);
      delete requestOptions.body;
    }
    
    const response = await fetch(`${API_BASE_URL}${url}`, requestOptions);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `HTTP Error: ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error('API Error:', error);
    if (error.message.includes('Network request failed') || error.message.includes('fetch')) {
      throw new Error('Network error. Please check your internet connection.');
    }
    throw error;
  }
};

// Firestore Helper Functions (simplified)
const firestoreHelpers = {
  // Get all bins from Firestore
  getAllBins: async () => {
    try {
      const binsCollection = collection(db, 'bins');
      const binsQuery = query(binsCollection, orderBy('registeredDate', 'desc'));
      const querySnapshot = await getDocs(binsQuery);
      
      const bins = [];
      querySnapshot.forEach((doc) => {
        bins.push({
          id: doc.id,
          _id: doc.id,
          ...doc.data(),
        });
      });
      
      console.log('Loaded bins from Firestore:', bins.length);
      return bins;
    } catch (error) {
      console.error('Error getting bins from Firestore:', error);
      throw error;
    }
  },

  // Add a new bin to Firestore
  addBin: async (binData) => {
    try {
      const binsCollection = collection(db, 'bins');
      const docRef = await addDoc(binsCollection, {
        ...binData,
        fillLevel: binData.fillLevel || 0, 
        fillPercentage: binData.fillPercentage || 0, 
        lastEmptied: new Date().toISOString(),
        registeredDate: new Date().toISOString(),
        status: 'Active',
        lastUpdated: new Date().toISOString(),
      });
      
      console.log('Bin added to Firestore with ID:', docRef.id);
      return { 
        id: docRef.id, 
        _id: docRef.id,
        ...binData,
        fillLevel: binData.fillLevel || 0,
        fillPercentage: binData.fillPercentage || 0,
        registeredDate: new Date().toISOString(),
        status: 'Active',
        lastUpdated: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Error adding bin to Firestore:', error);
      throw error;
    }
  },

  getBinFillLevel: async (binId) => {
    try {
      const binsCollection = collection(db, 'bins');
      const binsQuery = query(binsCollection, where('binId', '==', binId));
      const querySnapshot = await getDocs(binsQuery);
      
      if (querySnapshot.empty) {
        throw new Error('Bin not found');
      }
      
      const doc = querySnapshot.docs[0];
      const binData = doc.data();
      
      return {
        binId: binData.binId,
        fillLevel: binData.fillLevel || 0,
        fillPercentage: binData.fillPercentage || 0,
        capacity: binData.capacity,
        status: binData.status,
        lastUpdated: binData.lastUpdated,
        lastEmptied: binData.lastEmptied,
      };
    } catch (error) {
      console.error('Error getting bin fill level from Firestore:', error);
      throw error;
    }
  },

  // Get multiple bins fill levels from Firestore
  getMultipleBinsFillLevels: async (binIds) => {
    try {
      if (!Array.isArray(binIds) || binIds.length === 0) {
        throw new Error('binIds array is required');
      }

      const binsCollection = collection(db, 'bins');
      const fillLevels = [];
      
      const batchSize = 10;
      for (let i = 0; i < binIds.length; i += batchSize) {
        const batch = binIds.slice(i, i + batchSize);
        const binsQuery = query(binsCollection, where('binId', 'in', batch));
        const querySnapshot = await getDocs(binsQuery);
        
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          fillLevels.push({
            binId: data.binId,
            fillLevel: data.fillLevel || 0,
            fillPercentage: data.fillPercentage || 0,
            capacity: data.capacity,
            status: data.status,
            lastUpdated: data.lastUpdated,
          });
        });
      }
      
      return fillLevels;
    } catch (error) {
      console.error('Error getting multiple bins fill levels from Firestore:', error);
      throw error;
    }
  },

  // Update a bin in Firestore
  updateBin: async (binId, updateData) => {
    try {
      const binRef = doc(db, 'bins', binId);
      await updateDoc(binRef, {
        ...updateData,
        lastUpdated: new Date().toISOString(),
      });
      
      console.log('Bin updated in Firestore:', binId);
      return true;
    } catch (error) {
      console.error('Error updating bin in Firestore:', error);
      throw error;
    }
  },

  // Delete a bin from Firestore
  deleteBin: async (binId) => {
    try {
      const binRef = doc(db, 'bins', binId);
      await deleteDoc(binRef);
      
      console.log('Bin deleted from Firestore:', binId);
      return true;
    } catch (error) {
      console.error('Error deleting bin from Firestore:', error);
      throw error;
    }
  },

  // Set up real-time listener for bins
  setupBinsListener: (callback) => {
    try {
      const binsCollection = collection(db, 'bins');
      const binsQuery = query(binsCollection, orderBy('registeredDate', 'desc'));
      
      const unsubscribe = onSnapshot(binsQuery, (querySnapshot) => {
        const bins = [];
        querySnapshot.forEach((doc) => {
          bins.push({
            id: doc.id,
            _id: doc.id,
            ...doc.data(),
          });
        });
        
        console.log('Real-time update: bins changed', bins.length);
        callback(bins);
      }, (error) => {
        console.error('Error in bins listener:', error);
      });
      
      return unsubscribe;
    } catch (error) {
      console.error('Error setting up bins listener:', error);
      return () => {};
    }
  },

  updateBinFillLevel: async (binId, fillLevel, capacity) => {
    try {
      const binsCollection = collection(db, 'bins');
      const binsQuery = query(binsCollection, where('binId', '==', binId));
      const querySnapshot = await getDocs(binsQuery);
      
      if (querySnapshot.empty) {
        throw new Error('Bin not found');
      }
      
      const doc = querySnapshot.docs[0];
      const binData = doc.data();
      const binCapacity = capacity || binData.capacity || 100;
      
      const fillPercentage = Math.min((parseFloat(fillLevel) / parseFloat(binCapacity)) * 100, 100);
      
      let newStatus = 'Active';
      if (fillPercentage >= 86) {
        newStatus = 'Full';
      } else if (fillPercentage >= 61 && fillPercentage < 86) {
        newStatus = 'Nearly Full';
      } else if (fillPercentage >= 36 && fillPercentage < 61) {
        newStatus = 'Half Full';
      } else if (fillPercentage >= 10 && fillPercentage < 36) {
        newStatus = 'Quarter Full';
      } else if (fillPercentage <= 10) {
        newStatus = 'Empty';
      } else {
        newStatus = 'Active';
      }

      const updateData = {
        fillLevel: parseFloat(fillLevel),
        fillPercentage: Math.round(fillPercentage * 100) / 100,
        status: newStatus,
        lastUpdated: new Date().toISOString(),
      };

      await updateDoc(doc.ref, updateData);
      
      console.log('Bin fill level updated in Firestore:', binId);
      
      return {
        fillLevel: parseFloat(fillLevel),
        fillPercentage: fillPercentage,
        status: newStatus,
        capacity: binCapacity
      };
    } catch (error) {
      console.error('Error updating bin fill level in Firestore:', error);
      throw error;
    }
  },
};

// BinProvider Component
export const BinProvider = ({ children }) => {
  const [bins, setBins] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [useFirestore, setUseFirestore] = useState(true);
  
  // FIXED: Use refs to prevent infinite loops
  const isInitializedRef = useRef(false);
  const realtimeListenerRef = useRef(null);
  const initializingRef = useRef(false); // NEW: Prevent multiple initializations
  const lastUserIdRef = useRef(null); // NEW: Track user changes properly

  // Storage keys for caching
  const STORAGE_KEYS = {
    ALL_BINS: '@all_bins_cache',
    STATS: '@bins_stats_cache',
    LAST_UPDATED: '@bins_last_updated',
  };

  // FIXED: Stable cache functions with better error handling
  const saveBinsToCache = useCallback(async (binsData, key) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify({
        data: binsData,
        timestamp: Date.now(),
      }));
    } catch (error) {
      console.error('Error saving bins to cache:', error);
    }
  }, []);

  const loadBinsFromCache = useCallback(async (key) => {
    try {
      const cached = await AsyncStorage.getItem(key);
      if (cached) {
        const { data, timestamp } = JSON.parse(cached);
        // Use cache if less than 10 minutes old (increased from 5)
        if (Date.now() - timestamp < 10 * 60 * 1000) {
          console.log('Using cached bins data');
          return data;
        }
      }
    } catch (error) {
      console.error('Error loading bins from cache:', error);
    }
    return null;
  }, []);

  // FIXED: Memoized calculateStats function
  const calculateStats = useCallback((binsArray) => {
    if (!Array.isArray(binsArray)) return { total: 0, active: 0, inactive: 0 };
    
    const total = binsArray.length;
    const active = binsArray.filter(bin => bin.status === 'Active').length;
    const inactive = total - active;
    
    return { total, active, inactive };
  }, []);

  // FIXED: Debounced data loading function
  const loadAndUpdateBinsData = useCallback(async (options = {}) => {
    const {
      page = 1,
      limit = 100,
      showLoading = true,
      forceRefresh = false,
      useCache = true,
      updateState = true,
      status,
      type,
      location
    } = options;

    // FIXED: Prevent multiple simultaneous loads
    if (initializingRef.current && !forceRefresh) {
      console.log('Data loading already in progress, skipping...');
      return { success: true, data: bins, source: 'current_state' };
    }

    try {
      initializingRef.current = true;
      if (showLoading) setIsLoading(true);
      
      const cacheKey = STORAGE_KEYS.ALL_BINS;
      
      // Try loading from cache first
      let cachedBins = null;
      if (useCache && !forceRefresh) {
        cachedBins = await loadBinsFromCache(cacheKey);
        if (cachedBins && updateState) {
          setBins(cachedBins);
          setStats(calculateStats(cachedBins));
          
          if (!showLoading) {
            return { success: true, data: cachedBins, source: 'cache' };
          }
        }
      }
      
      let binsData = [];
      let dataSource = 'none';
      
      // Try Firestore first
      if (useFirestore) {
        try {
          binsData = await firestoreHelpers.getAllBins();
          dataSource = 'firestore';
          await saveBinsToCache(binsData, cacheKey);
        } catch (firestoreError) {
          console.log('Firestore failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      // Fallback to API if Firestore fails
      if (!useFirestore || binsData.length === 0) {
        try {
          console.log('Using API for data loading...');
          let apiEndpoint = `/bins/getAllBins?page=${page}&limit=${limit}`;
          
          if (status) apiEndpoint += `&status=${status}`;
          if (type) apiEndpoint += `&type=${type}`;
          if (location) apiEndpoint += `&location=${location}`;
          
          const response = await apiCall(apiEndpoint);
          
          if (response.success && Array.isArray(response.data)) {
            binsData = response.data.map(bin => ({
              ...bin,
              id: bin.id || bin._id,
              _id: bin._id || bin.id,
            }));
            dataSource = 'api';
            await saveBinsToCache(binsData, cacheKey);
          } else {
            throw new Error('Invalid API response format');
          }
        } catch (apiError) {
          console.error('Both Firestore and API failed:', apiError.message);
          
          if (!cachedBins) {
            cachedBins = await loadBinsFromCache(cacheKey);
          }
          if (cachedBins && Array.isArray(cachedBins)) {
            binsData = cachedBins;
            dataSource = 'cache_fallback';
            console.log('Using cached data as fallback');
          } else {
            throw apiError;
          }
        }
      }
      
      if (!Array.isArray(binsData)) {
        console.error('Invalid bins data format:', binsData);
        binsData = [];
      }
      
      // FIXED: Only update state if data has actually changed
      if (updateState) {
        setBins(prevBins => {
          const hasChanged = JSON.stringify(prevBins) !== JSON.stringify(binsData);
          if (hasChanged) {
            console.log('Bins data changed, updating state');
            return binsData;
          }
          return prevBins;
        });
        
        setStats(calculateStats(binsData));
        setLastUpdated(new Date().toISOString());
      }
      
      console.log(`Data loaded from ${dataSource}:`, binsData.length);
      
      return { 
        success: true, 
        data: binsData, 
        source: dataSource,
        count: binsData.length 
      };
      
    } catch (error) {
      console.error('Error loading bins data:', error);
      
      if (showLoading) {
        Alert.alert(
          'Error',
          `Failed to load bins: ${error.message}`,
          [
            { text: 'Retry', onPress: () => loadAndUpdateBinsData(options) },
            { text: 'Cancel', style: 'cancel' }
          ]
        );
      }
      
      return { 
        success: false, 
        error: error.message, 
        data: [],
        source: 'error' 
      };
    } finally {
      initializingRef.current = false;
      if (showLoading) setIsLoading(false);
    }
  }, [useFirestore, calculateStats, loadBinsFromCache, saveBinsToCache]);

  // FIXED: Simplified load function
  const loadAllBins = useCallback(async (page = 1, limit = 100, showLoading = true) => {
    const result = await loadAndUpdateBinsData({ 
      page, 
      limit, 
      showLoading 
    });
    return result.data || [];
  }, [loadAndUpdateBinsData]);

  // FIXED: Debounced refresh function
  const refreshData = useCallback(async (options = {}) => {
    const {
      forceRefresh = true,
      showLoading = true,
      clearCache = false,
      setupListener = true
    } = options;

    console.log('Refreshing BinContext data');
    
    try {
      if (clearCache) {
        await AsyncStorage.removeItem(STORAGE_KEYS.ALL_BINS);
        console.log('Cache cleared for refresh');
      }
      
      const result = await loadAndUpdateBinsData({
        forceRefresh,
        showLoading,
        useCache: !clearCache,
        updateState: true
      });
      
      // FIXED: Setup listener only after successful data load
      if (result.success && setupListener && useFirestore) {
        setupRealtimeListener();
      }
      
      if (result.success) {
        console.log('BinContext data refresh completed:', {
          dataCount: result.count,
          source: result.source,
          timestamp: new Date().toISOString()
        });
      }
      
      return result;
      
    } catch (error) {
      console.error('Error refreshing BinContext data:', error);
      return {
        success: false,
        error: error.message,
        data: [],
        source: 'error'
      };
    }
  }, [loadAndUpdateBinsData, useFirestore]);

  // FIXED: Better initialization with proper guards
  const initializeData = useCallback(async (force = false) => {
    if ((isInitializedRef.current && !force) || initializingRef.current) {
      console.log('Already initialized or initializing');
      return { success: true, message: 'Already initialized' };
    }
    
    console.log('Initializing BinContext data');
    
    try {
      const result = await refreshData({
        forceRefresh: true,
        showLoading: true,
        setupListener: true
      });
      
      if (result.success) {
        isInitializedRef.current = true;
        console.log('BinContext initialization completed');
        return result;
      } else {
        throw new Error(result.error || 'Initialization failed');
      }
      
    } catch (error) {
      console.error('Error during BinContext initialization:', error);
      isInitializedRef.current = false;
      
      return { 
        success: false, 
        error: error.message,
        message: 'BinContext initialization failed' 
      };
    }
  }, [refreshData]);

  // FIXED: Stable realtime listener setup
  const setupRealtimeListener = useCallback(() => {
    if (!useFirestore) return;
    
    // Clean up existing listener
    if (realtimeListenerRef.current) {
      realtimeListenerRef.current();
      realtimeListenerRef.current = null;
    }
    
    try {
      const unsubscribe = firestoreHelpers.setupBinsListener((binsData) => {
        console.log('Real-time update (all bins):', binsData.length);
        
        // FIXED: Only update if data actually changed
        setBins(prevBins => {
          const hasChanged = JSON.stringify(prevBins) !== JSON.stringify(binsData);
          if (hasChanged) {
            setStats(calculateStats(binsData));
            setLastUpdated(new Date().toISOString());
            return binsData;
          }
          return prevBins;
        });
      });
      
      realtimeListenerRef.current = unsubscribe;
    } catch (error) {
      console.error('Error setting up real-time listener:', error);
    }
  }, [useFirestore, calculateStats]);

  // Register bin function
  const registerBin = useCallback(async (binData) => {
    if (!binData || !binData.binId || !binData.location) {
      return { success: false, message: 'Invalid bin data provided' };
    }

    try {
      // Ensure we have proper user identification
      const userId = binData.userId || 'anonymous';
      const createdBy = binData.createdBy || 'Anonymous User';
      
      const binDataToSubmit = {
        binId: binData.binId,
        location: binData.location,
        capacity: parseFloat(binData.capacity) || 100,
        latitude: parseFloat(binData.latitude),
        longitude: parseFloat(binData.longitude),
        type: binData.type || 'General',
        userId: userId,
        createdBy: createdBy,
        registeredDate: new Date().toISOString(),
        status: 'Active',
        fillLevel: 0,
        fillPercentage: 0,
        lastUpdated: new Date().toISOString(),
      };

      let newBin;
      
      if (useFirestore) {
        try {
          newBin = await firestoreHelpers.addBin(binDataToSubmit);
        } catch (firestoreError) {
          console.log('Firestore add failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      if (!useFirestore || !newBin) {
        const response = await apiCall('/bins/createBins', {
          method: 'POST',
          body: JSON.stringify(binDataToSubmit),
        });

        if (response.success) {
          newBin = {
            ...response.data,
            id: response.data.id || response.data._id,
            _id: response.data._id || response.data.id,
          };
        } else {
          throw new Error(response.message || 'Failed to register bin via API');
        }
      }
      
      if (newBin) {
        // Update local state immediately
        setBins(prevBins => [newBin, ...prevBins]);
        
        // Update stats
        setStats(prevStats => ({
          total: prevStats.total + 1,
          active: prevStats.active + 1,
          inactive: prevStats.inactive
        }));
        
        // Clear cache to force refresh
        await AsyncStorage.removeItem(STORAGE_KEYS.ALL_BINS);
        
        return { success: true, data: newBin, message: 'Bin registered successfully' };
      }
      
      return { success: false, message: 'Failed to register bin' };
    } catch (error) {
      console.error('Error registering bin:', error);
      return { success: false, message: error.message };
    }
  }, [useFirestore]);

  // Update bin status
  const updateBinStatus = useCallback(async (binId, newStatus) => {
    if (!binId || !newStatus) {
      return { success: false, message: 'Invalid parameters provided' };
    }

    try {
      if (useFirestore) {
        try {
          await firestoreHelpers.updateBin(binId, { status: newStatus });
        } catch (firestoreError) {
          console.log('Firestore update failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      if (!useFirestore) {
        const binToUpdate = bins.find(bin => bin.id === binId || bin._id === binId);
        if (!binToUpdate) {
          return { success: false, message: 'Bin not found' };
        }
        
        const response = await apiCall(`/bins/${binToUpdate.binId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: newStatus }),
        });

        if (!response.success) {
          throw new Error(response.message || 'Failed to update bin status via API');
        }
      }
      
      // Update local state immediately
      setBins(prevBins => 
        prevBins.map(bin => 
          (bin.id === binId || bin._id === binId) ? { ...bin, status: newStatus } : bin
        )
      );
      
      return { success: true, message: 'Bin status updated successfully' };
    } catch (error) {
      console.error('Error updating bin status:', error);
      return { success: false, message: error.message };
    }
  }, [bins, useFirestore]);

  // Delete bin
  const deleteBin = useCallback(async (binId) => {
    if (!binId) {
      return { success: false, message: 'Bin ID is required' };
    }

    try {
      if (useFirestore) {
        try {
          await firestoreHelpers.deleteBin(binId);
        } catch (firestoreError) {
          console.log('Firestore delete failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      if (!useFirestore) {
        const binToDelete = bins.find(bin => bin.id === binId || bin._id === binId);
        if (!binToDelete) {
          return { success: false, message: 'Bin not found' };
        }
        
        const response = await apiCall(`/bins/${binToDelete.binId}`, {
          method: 'DELETE',
        });

        if (!response.success) {
          throw new Error(response.message || 'Failed to delete bin via API');
        }
      }
      
      // Remove from local state immediately
      setBins(prevBins => prevBins.filter(bin => bin.id !== binId && bin._id !== binId));
      
      return { success: true, message: 'Bin deleted successfully' };
    } catch (error) {
      console.error('Error deleting bin:', error);
      return { success: false, message: error.message };
    }
  }, [bins, useFirestore]);

  // Update bin fill level
  const updateBinFillLevel = useCallback(async (binId, fillLevel, capacity) => {
    if (!binId || fillLevel === undefined || fillLevel === null) {
      return { success: false, message: 'Invalid parameters provided' };
    }

    try {
      let updateResult;
      
      if (useFirestore) {
        try {
          updateResult = await firestoreHelpers.updateBinFillLevel(binId, fillLevel, capacity);
          
          // Update local state immediately
          const updateBinInState = (bin) => 
            (bin.id === binId || bin._id === binId || bin.binId === binId) ? {
              ...bin,
              fillLevel: updateResult.fillLevel,
              fillPercentage: updateResult.fillPercentage,
              status: updateResult.status,
              lastUpdated: new Date().toISOString()
            } : bin;

          setBins(prevBins => prevBins.map(updateBinInState));
          
          return { 
            success: true, 
            message: 'Bin fill level updated successfully',
            data: updateResult 
          };
        } catch (firestoreError) {
          console.log('Firestore update failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      // API fallback
      if (!useFirestore || !updateResult) {
        const binToUpdate = bins.find(bin => bin.id === binId || bin._id === binId || bin.binId === binId);
        
        if (!binToUpdate) {
          return { success: false, message: 'Bin not found' };
        }
        
        const response = await apiCall(`/bins/${binToUpdate.binId}/level-update`, {
          method: 'PATCH',
          body: JSON.stringify({ 
            fillLevel: parseFloat(fillLevel),
            capacity: capacity || binToUpdate.capacity || 100
          }),
        });

        if (!response.success) {
          throw new Error(response.message || 'Failed to update bin fill level via API');
        }
        
        // Update local state with API response data
        if (response.data) {
          const updateBinInState = (bin) => 
            (bin.id === binId || bin._id === binId || bin.binId === binToUpdate.binId) ? {
              ...bin,
              fillLevel: response.data.fillLevel,
              fillPercentage: response.data.fillPercentage,
              status: response.data.status,
              lastUpdated: new Date().toISOString()
            } : bin;

          setBins(prevBins => prevBins.map(updateBinInState));
        }
        
        return { 
          success: true, 
          message: 'Bin fill level updated successfully',
          data: response.data 
        };
      }
      
      return { success: true, message: 'Bin fill level updated successfully' };
    } catch (error) {
      console.error('Error updating bin fill level:', error);
      return { success: false, message: error.message };
    }
  }, [bins, useFirestore]);

  const clearData = useCallback(async () => {
    console.log('Clearing BinContext data');
    setBins([]);
    setStats({ total: 0, active: 0, inactive: 0 });
    setLastUpdated(null);
    
    // Clean up listener
    if (realtimeListenerRef.current) {
      realtimeListenerRef.current();
      realtimeListenerRef.current = null;
    }
    
    // Reset refs
    isInitializedRef.current = false;
    
    // Clear cache
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.ALL_BINS,
        STORAGE_KEYS.STATS,
        STORAGE_KEYS.LAST_UPDATED,
      ]);
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }, []);

  // 3. Add debouncing to prevent multiple simultaneous calls:
  const debounceTimeoutRef = useRef(null);

  const debouncedRefresh = useCallback(async (options = {}) => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    
    debounceTimeoutRef.current = setTimeout(async () => {
      await refreshData(options);
    }, 300); // 300ms debounce
  }, [refreshData]);


  //Cleanup effect to prevent memory leaks:
  useEffect(() => {
    return () => {
 
      if (realtimeListenerRef.current) {
        realtimeListenerRef.current();
      }
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  
  const binsDerivedData = useMemo(() => ({
    activeBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Active') : [],
    inactiveBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Inactive') : [],
    fullBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Full') : [],
    nearlyFullBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Nearly Full') : [],
    halfFullBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Half Full') : [],
    quarterFullBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Quarter Full') : [],
    emptyBins: Array.isArray(bins) ? bins.filter(bin => bin.status === 'Empty') : [],
    totalBins: Array.isArray(bins) ? bins.length : 0,
    hasData: Array.isArray(bins) && bins.length > 0,
  }), [bins]);


// Getter functions
  const getBinById = useCallback((binId) => {
    if (!binId) return null;
    return bins.find(bin => bin.id === binId || bin._id === binId || bin.binId === binId);
  }, [bins]);

  const getBinsByLocation = useCallback((searchLocation) => {
    if (!searchLocation || !Array.isArray(bins)) return bins;
    return bins.filter(bin => 
      bin.location && bin.location.toLowerCase().includes(searchLocation.toLowerCase())
    );
  }, [bins]);

  const getBinsByStatus = useCallback((status) => {
    if (!Array.isArray(bins)) return [];
    return bins.filter(bin => bin.status === status);
  }, [bins]);

  const getBinsByType = useCallback((type) => {
    if (!Array.isArray(bins)) return [];
    return bins.filter(bin => bin.type === type);
  }, [bins]);

  // Get individual fill level
  const getBinFillLevel = useCallback(async (binId) => {
    if (!binId) {
      return { success: false, message: 'Bin ID is required' };
    }

    try {
      let fillData;
      
      if (useFirestore) {
        try {
          fillData = await firestoreHelpers.getBinFillLevel(binId);
        } catch (firestoreError) {
          console.log('Firestore get fill level failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      if (!useFirestore || !fillData) {
        const response = await apiCall(`/bins/${binId}/fill-level`);
        
        if (!response.success) {
          throw new Error(response.message || 'Failed to get bin fill level via API');
        }
        
        fillData = response.data;
      }
      
      return { success: true, data: fillData };
    } catch (error) {
      console.error('Error getting bin fill level:', error);
      return { success: false, message: error.message };
    }
  }, [useFirestore]);

  // Get multiple bins fill levels
  const getMultipleBinsFillLevels = useCallback(async (binIds) => {
    if (!Array.isArray(binIds) || binIds.length === 0) {
      return { success: false, message: 'binIds array is required' };
    }

    try {
      let fillLevelsData;
      
      if (useFirestore) {
        try {
          fillLevelsData = await firestoreHelpers.getMultipleBinsFillLevels(binIds);
        } catch (firestoreError) {
          console.log('Firestore get multiple fill levels failed, falling back to API:', firestoreError.message);
          setUseFirestore(false);
        }
      }
      
      if (!useFirestore || !fillLevelsData) {
        const response = await apiCall('/bins/fill-levels', {
          method: 'POST', 
          body: JSON.stringify({ binIds }),
        });
        
        if (!response.success) {
          throw new Error(response.message || 'Failed to get multiple bins fill levels via API');
        }
        
        fillLevelsData = response.data;
      }
      
      return { success: true, data: fillLevelsData, count: fillLevelsData.length };
    } catch (error) {
      console.error('Error getting multiple bins fill levels:', error);
      return { success: false, message: error.message };
    }
  }, [useFirestore]);


  const contextValue = useMemo(() => ({
    // State
    bins: Array.isArray(bins) ? bins : [],
    stats,
    isLoading,
    lastUpdated,
    useFirestore,
    
    // Functions (these are already memoized with useCallback)
    loadAndUpdateBinsData,
    loadAllBins,
    refreshData: debouncedRefresh, // Use debounced version
    initializeData,
    setupRealtimeListener,
    registerBin,
    updateBinStatus,
    deleteBin,
    updateBinFillLevel,
    clearData,
    getBinById,
    getBinsByLocation,
    getBinsByStatus,
    getBinsByType,
    getBinFillLevel,
    getMultipleBinsFillLevels,
    
    // Computed values (now memoized separately)
    ...binsDerivedData,
    
    // Utility flags
    isInitialized: isInitializedRef.current,
    
    // User-specific getters
    getUserBins: (userId) => bins.filter(bin => bin.userId === userId),
    getUserStats: (userId) => {
      const userBins = bins.filter(bin => bin.userId === userId);
      return calculateStats(userBins);
    },
  }), [
    bins,
    stats,
    isLoading,
    lastUpdated,
    useFirestore,
    binsDerivedData,
    loadAndUpdateBinsData,
    loadAllBins,
    debouncedRefresh,
    initializeData,
    setupRealtimeListener,
    registerBin,
    updateBinStatus,
    deleteBin,
    updateBinFillLevel,
    clearData,
    getBinById,
    getBinsByLocation,
    getBinsByStatus,
    getBinsByType,
    getBinFillLevel,
    getMultipleBinsFillLevels,
    calculateStats
  ]);
  return (
    <BinContext.Provider value={contextValue}>
      {children}
    </BinContext.Provider>
  );
};

export default BinContext;