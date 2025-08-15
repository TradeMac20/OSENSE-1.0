// IntegratedBinManagementSystem.js - Fixed version
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Dimensions,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useBins } from '../../BinContext';
import { useAuth } from '../../AuthContext';
import Geolocation from '@react-native-community/geolocation';
import * as Location from 'expo-location';

const { width, height } = Dimensions.get('window');

const IntegratedBinManagementSystem = ({ goBack, userData }) => {
  const [activeTab, setActiveTab] = useState('manage');
  const [selectedBin, setSelectedBin] = useState(null);
  const [showBinDetails, setShowBinDetails] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [tabKey, setTabKey] = useState(0);
  
  // Get context functions and state
  const {
    bins,
    stats,
    isLoading,
    loadAllBins,
    registerBin,
    updateBinStatus,
    deleteBin,
    refreshData,
    initializeData,
    hasData,
    isInitialized: contextInitialized,
  } = useBins();
  
  // Get auth context
  const { user, isAuthenticated } = useAuth();
  
  const [binData, setBinData] = useState({
    binId: '',
    location: '',
    capacity: '',
    latitude: '',
    longitude: '',
    type: 'General',
  });
  const [loading, setLoading] = useState(false);

  // Determine user role - fallback to userData if user context doesn't have role
  const userRole = user?.role || userData?.role || 'consumer';
  const currentUser = user || userData;

  // Simplified initialization - just load data if needed
  useEffect(() => {
    const initializeComponent = async () => {
      console.log('IntegratedBinManagementSystem initializing...', {
        isAuthenticated,
        hasUser: !!currentUser,
        userRole,
        contextInitialized,
        hasData,
        isLoading
      });

      // Skip if already initialized or loading
      if (isInitialized || isLoading) {
        return;
      }

      // If context is already initialized and has data, we're good
      if (contextInitialized && hasData) {
        setIsInitialized(true);
        return;
      }

      // If we have user info, try to load data
      if (currentUser) {
        try {
          console.log('Loading bins data...');
          await loadAllBins(1, 100, false); // Load without showing loading indicator
          setIsInitialized(true);
          console.log('Initialization completed');
        } catch (error) {
          console.error('Error during initialization:', error);
          // Don't show alert, just set as initialized anyway to prevent infinite loading
          setIsInitialized(true);
        }
      } else {
        // No user data, but still allow access
        setIsInitialized(true);
      }
    };

    initializeComponent();
  }, [currentUser, isAuthenticated, contextInitialized, hasData, isLoading, isInitialized]);

  // Get the appropriate bins based on user role
  const getCurrentBins = () => {
    if (!bins || !Array.isArray(bins)) return [];
    
    // If user is a collector, show all bins
    if (userRole === 'collector') {
      return bins;
    }
    
    // If user is a consumer, show only their bins
    if (currentUser?.id || currentUser?.uid) {
      return bins.filter(bin => 
        bin.userId === (currentUser.id || currentUser.uid) ||
        bin.createdBy === (currentUser.email || currentUser.username)
      );
    }
    
    return bins; // Fallback - show all bins
  };


  const getCurrentLocation = async () => {
  setIsGettingLocation(true);
  
  try {
    // Request permissions
    const { status } = await Location.requestForegroundPermissionsAsync();
    
    if (status !== 'granted') {
      setIsGettingLocation(false);
      Alert.alert(
        'Permission Required',
        'Please grant location permission to use this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Location.requestForegroundPermissionsAsync() }
        ]
      );
      return;
    }

    // Get current location
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      timeout: 10000,
    });

    const { latitude, longitude } = location.coords;
    setBinData({
      ...binData,
      latitude: latitude.toString(),
      longitude: longitude.toString()
    });
    
    setIsGettingLocation(false);
    Alert.alert('Success', 'Location captured successfully!');
    
  } catch (error) {
    console.error('Location error:', error);
    setIsGettingLocation(false);
    
    let errorMessage = 'Unable to get your current location.';
    if (error.code === 'E_LOCATION_TIMEOUT') {
      errorMessage = 'Location request timed out. Please try again.';
    } else if (error.code === 'E_LOCATION_UNAVAILABLE') {
      errorMessage = 'Location services are not available. Please enable GPS.';
    }
    
    Alert.alert('Location Error', errorMessage);
  }
};

  const getCurrentStats = () => {
    const currentBins = getCurrentBins();
    const total = currentBins.length;
    const active = currentBins.filter(bin => bin.status === 'Active').length;
    const inactive = total - active;
    
    return { total, active, inactive };
  };

  const validateCoordinates = (lat, lng) => {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    if (isNaN(latitude) || isNaN(longitude)) return false;
    return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
  };

    const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    // Force re-render of ScrollView
    setTabKey(prev => prev + 1);
  };

  const handleRegisterBin = async () => {
    if (!binData.binId || !binData.location || !binData.capacity || !binData.latitude || !binData.longitude) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!validateCoordinates(binData.latitude, binData.longitude)) {
      Alert.alert('Error', 'Please enter valid latitude and longitude coordinates');
      return;
    }

    setLoading(true);
    try {
      const result = await registerBin({
        binId: binData.binId,
        location: binData.location,
        capacity: parseFloat(binData.capacity),
        latitude: parseFloat(binData.latitude),
        longitude: parseFloat(binData.longitude),
        type: binData.type,
        userId: currentUser?.id || currentUser?.uid || 'anonymous',
        createdBy: currentUser?.email || currentUser?.username || 'Anonymous User',
      });

      if (result.success) {
        Alert.alert(
          'Success',
          result.message || 'Bin registered successfully!',
          [
            {
              text: 'Okay',
              onPress: () => {
                setBinData({ 
                  binId: '', 
                  location: '', 
                  capacity: '', 
                  latitude: '', 
                  longitude: '', 
                  type: 'General' 
                });
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', result.message || 'Failed to register bin');
      }
    } catch (error) {
      console.error('Error registering bin:', error);
      Alert.alert('Error', `Failed to register bin: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBin = async (binId) => {
    Alert.alert(
      'Delete Bin',
      'Are you sure you want to delete this bin?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await deleteBin(binId);

              if (result.success) {
                setShowBinDetails(false);
                Alert.alert('Success', result.message || 'Bin deleted successfully!');
              } else {
                Alert.alert('Error', result.message || 'Failed to delete bin');
              }
            } catch (error) {
              console.error('Error deleting bin:', error);
              Alert.alert('Error', `Failed to delete bin: ${error.message}`);
            }
          },
        },
      ]
    );
  };

  const handleUpdateBinStatus = async (binId, newStatus) => {
    try {
      const result = await updateBinStatus(binId, newStatus);

      if (result.success) {
        Alert.alert('Success', result.message || 'Bin status updated successfully!');
        setShowBinDetails(false);
      } else {
        Alert.alert('Error', result.message || 'Failed to update bin status');
      }
    } catch (error) {
      console.error('Error updating bin status:', error);
      Alert.alert('Error', `Failed to update bin status: ${error.message}`);
    }
  };

  const showBinDetailsModal = (bin) => {
    setSelectedBin(bin);
    setShowBinDetails(true);
  };

  const handleRefresh = async () => {
    console.log('Refreshing data...');
    try {
      await loadAllBins(1, 100, true); // Show loading indicator
      console.log('Data refreshed successfully');
    } catch (error) {
      console.error('Failed to refresh data:', error);
      Alert.alert('Error', 'Failed to refresh data. Please try again.');
    }
  };

  // Show loading screen only if not initialized and actively loading
  if (!isInitialized && isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => goBack()}
          >
            <Icon name="arrow-back" size={moderateScale(28)} color={'#333'} />
          </TouchableOpacity>
          <Text style={styles.title}>Bin Management</Text>
        </View>
        
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00c853" />
          <Text style={styles.loadingText}>Loading bin data...</Text>
        </View>
      </View>
    );
  }

  const renderUserInfo = () => (
    <View style={styles.userInfoCard}>
      <View style={styles.userInfo}>
        <Icon name="person" size={moderateScale(20)} color="#00c853" />
        <Text style={styles.userInfoText}>
          {currentUser?.email || currentUser?.username || 'Guest User'}
        </Text>
      </View>
      <View style={styles.roleInfo}>
        <Icon 
          name={userRole === 'consumer' ? 'person' : 'work'} 
          size={moderateScale(16)} 
          color="#666" 
        />
        <Text style={styles.roleText}>
          {userRole === 'consumer' ? 'Consumer' : 'Collector'}
        </Text>
      </View>
    </View>
  );

  const renderRegisterTab = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      {renderUserInfo()}
      
      <View style={styles.infoCard}>
        <Icon name="info" size={moderateScale(24)} color="#00c853" />
        <Text style={styles.infoText}>
          Register a new waste bin to add it to the database and start tracking
        </Text>
      </View>

      <View style={styles.formContainer}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Bin ID *</Text>
          <TextInput
            style={styles.input}
            value={binData.binId}
            onChangeText={(text) => setBinData({ ...binData, binId: text })}
            placeholder="Enter unique bin identifier"
            placeholderTextColor={'#999'}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Location *</Text>
          <TextInput
            style={styles.input}
            value={binData.location}
            onChangeText={(text) => setBinData({ ...binData, location: text })}
            placeholder="Enter bin location"
            placeholderTextColor={'#999'}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Capacity (Liters) *</Text>
          <TextInput
            style={styles.input}
            value={binData.capacity}
            onChangeText={(text) => setBinData({ ...binData, capacity: text })}
            placeholder="Enter bin capacity"
            placeholderTextColor={'#999'}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.inputGroup}>
  <Text style={styles.label}>Location Coordinates *</Text>
  <View style={styles.locationInputContainer}>
    <View style={styles.coordinateInputs}>
      <View style={styles.coordinateInput}>
        <Text style={styles.coordinateLabel}>Latitude</Text>
        <TextInput
          style={styles.coordinateField}
          value={binData.latitude}
          onChangeText={(text) => setBinData({ ...binData, latitude: text })}
          placeholder="5.6037"
          placeholderTextColor={'#999'}
          keyboardType="numeric"
        />
      </View>
      <View style={styles.coordinateInput}>
        <Text style={styles.coordinateLabel}>Longitude</Text>
        <TextInput
          style={styles.coordinateField}
          value={binData.longitude}
          onChangeText={(text) => setBinData({ ...binData, longitude: text })}
          placeholder="-0.1870"
          placeholderTextColor={'#999'}
          keyboardType="numeric"
        />
      </View>
      </View>
        <TouchableOpacity
          style={[styles.gpsButton, isGettingLocation && styles.gpsButtonDisabled]}
          onPress={isGettingLocation ? null : getCurrentLocation}
          disabled={isGettingLocation}
        >
          {isGettingLocation ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Icon name="my-location" size={moderateScale(12)} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
        <Text style={styles.locationHint}>
          Tap the GPS button to automatically fill with your current location
        </Text>
      </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Bin Type</Text>
          <View style={styles.typeSelector}>
            {['General', 'Recycling', 'Organic', 'Hazardous'].map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.typeOption,
                  binData.type === type && styles.selectedType
                ]}
                onPress={() => setBinData({ ...binData, type })}
              >
                <Text style={[
                  styles.typeText,
                  binData.type === type && styles.selectedTypeText
                ]}>
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.registerButton, loading && styles.registerButtonDisabled]}
          onPress={loading ? null : handleRegisterBin}
          activeOpacity={loading ? 1 : 0.7}
        >
          {loading ? (
            <View style={styles.loadingButtonContent}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.registerButtonText}>Registering...</Text>
            </View>
          ) : (
            <Text style={styles.registerButtonText}>Register Bin</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderManageTab = () => {
  const currentBins = getCurrentBins();
  const currentStats = getCurrentStats();

  return (
    <ScrollView 
      key={`manage-${tabKey}`} 
      style={styles.tabContent} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent} 
      nestedScrollEnabled={true} 
      onContentSizeChange={() => {}} 
    >
      {renderUserInfo()}
      
      {/* Add refresh button */}
      <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh} disabled={isLoading}>
        <Icon name="refresh" size={moderateScale(20)} color="#00c853" />
        <Text style={styles.refreshButtonText}>
          {isLoading ? 'Refreshing...' : 'Refresh Data'}
        </Text>
      </TouchableOpacity>
      
  
      <View style={styles.statsCard}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{currentStats.total}</Text>
          <Text style={styles.statLabel}>
            {userRole === 'consumer' ? 'My Bins' : 'Total Bins'}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{currentStats.active}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{currentStats.inactive || 0}</Text>
          <Text style={styles.statLabel}>Inactive</Text>
        </View>
      </View>

      {currentBins.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon name="delete-outline" size={moderateScale(64)} color="#ccc" />
            <Text style={styles.emptyStateText}>
              {userRole === 'consumer' ? 'No bins registered yet' : 'No bins found'}
            </Text>
            <Text style={styles.emptyStateSubtext}>
              {userRole === 'consumer' 
                ? 'Switch to Register tab to add your first bin'
                : 'Users haven\'t registered any bins yet'
              }
            </Text>
        </View>
      ) : (
        <View style={styles.binsContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {userRole === 'consumer' ? 'My Bins' : 'All Registered Bins'}
            </Text>
            <Text style={styles.binCount}>
              {currentBins.length} bin{currentBins.length !== 1 ? 's' : ''}
            </Text>
          </View>
          
          {currentBins.map((bin) => (
            <View key={bin.id || bin._id} style={styles.binCard}>
              <View style={styles.binHeader}>
                <View style={styles.binInfo}>
                  <Text style={styles.binId}>{bin.binId}</Text>
                  <Text style={styles.binLocation}>{bin.location}</Text>
                  {userRole === 'collector' && (bin.userName || bin.createdBy) && (
                    <Text style={styles.binOwner}>
                      Owner: {bin.userName || bin.createdBy}
                    </Text>
                  )}
                </View>
                <View style={styles.binStatusBadge}>
                  <View style={[
                    styles.statusIndicator,
                    { backgroundColor: bin.status === 'Active' ? '#00c853' : '#ff9800' }
                  ]} />
                  <Text style={styles.statusText}>{bin.status || 'Active'}</Text>
                </View>
              </View>
              
              <View style={styles.binDetails}>
                <Text style={styles.binDetail}>Capacity: {bin.capacity}L</Text>
                <Text style={styles.binDetail}>Type: {bin.type}</Text>
                <Text style={styles.binDetail}>
                  Registered: {bin.registeredDate?.toDate ? 
                    bin.registeredDate.toDate().toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    }) : 
                    (bin.registeredDate ? new Date(bin.registeredDate).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    }) : 'N/A')
                  }
                </Text>
              </View>
              
              <View style={styles.binActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => showBinDetailsModal(bin)}
                >
                  <Icon name="visibility" size={moderateScale(20)} color="#00c853" />
                  <Text style={styles.actionButtonText}>View</Text>
                </TouchableOpacity>
                
                {/* Only show delete button to bin owners */}
                {(userRole === 'consumer' || bin.userId === (currentUser?.id || currentUser?.uid)) && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.deleteActionButton]}
                    onPress={() => handleDeleteBin(bin.id || bin._id)}
                  >
                    <Icon name="delete" size={moderateScale(20)} color="#f44336" />
                    <Text style={[styles.actionButtonText, styles.deleteActionText]}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
};

  const renderBinDetailsModal = () => (
    <Modal
      visible={showBinDetails}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowBinDetails(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Bin Details</Text>
            <TouchableOpacity
              onPress={() => setShowBinDetails(false)}
              style={styles.closeButton}
            >
              <Icon name="close" size={moderateScale(24)} color="#333" />
            </TouchableOpacity>
          </View>
          
          {selectedBin && (
            <ScrollView style={styles.modalBody}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Bin ID:</Text>
                <Text style={styles.detailValue}>{selectedBin.binId}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Location:</Text>
                <Text style={styles.detailValue}>{selectedBin.location}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Capacity:</Text>
                <Text style={styles.detailValue}>{selectedBin.capacity} Liters</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Type:</Text>
                <Text style={styles.detailValue}>{selectedBin.type}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status:</Text>
                <View style={styles.statusContainer}>
                  <View style={[
                    styles.statusIndicator,
                    { backgroundColor: selectedBin.status === 'Active' ? '#00c853' : '#ff9800' }
                  ]} />
                  <Text style={styles.detailValue}>{selectedBin.status || 'Active'}</Text>
                </View>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Coordinates:</Text>
                <Text style={styles.detailValue}>
                  {selectedBin.latitude}, {selectedBin.longitude}
                </Text>
              </View>
              {userRole === 'collector' && (selectedBin.userName || selectedBin.createdBy) && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Owner:</Text>
                  <Text style={styles.detailValue}>
                    {selectedBin.userName || selectedBin.createdBy}
                  </Text>
                </View>
              )}
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Registered:</Text>
                <Text style={styles.detailValue}>
                  {selectedBin.registeredDate?.toDate ? 
                selectedBin.registeredDate.toDate().toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : 
                (selectedBin.registeredDate ? new Date(selectedBin.registeredDate).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : 'N/A')
                  }
                </Text>
              </View>
              {selectedBin.lastUpdated && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Last Updated:</Text>
                  <Text style={styles.detailValue}>
                    {selectedBin.lastUpdated?.toDate ? 
                selectedBin.lastUpdated.toDate().toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : 
                (selectedBin.lastUpdated ? new Date(selectedBin.lastUpdated).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                }) : null)
                  }
                  </Text>
                </View>
              )}
            </ScrollView>
          )}
          
          <View style={styles.modalFooter}>
            {/* Status update button */}
            <TouchableOpacity
              style={styles.statusButton}
              onPress={() => handleUpdateBinStatus(
                selectedBin?.id || selectedBin?._id,
                selectedBin?.status === 'Active' ? 'Inactive' : 'Active'
              )}
            >
              <Icon 
                name={selectedBin?.status === 'Active' ? 'pause' : 'play-arrow'} 
                size={moderateScale(20)} 
                color="#fff" 
              />
              <Text style={styles.statusButtonText}>
                {selectedBin?.status === 'Active' ? 'Deactivate' : 'Activate'}
              </Text>
            </TouchableOpacity>
            
            {/* Delete button (only for bin owners) */}
            {(userRole === 'consumer' || selectedBin?.userId === (currentUser?.id || currentUser?.uid)) && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDeleteBin(selectedBin?.id || selectedBin?._id)}
              >
                <Icon name="delete" size={moderateScale(20)} color="#fff" />
                <Text style={styles.deleteButtonText}>Delete Bin</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => goBack()}
        >
          <Icon name="arrow-back" size={moderateScale(28)} color={'#333'} />
        </TouchableOpacity>
        <Text style={styles.title}>Bin Management</Text>
      </View>
      
      <View style={styles.tabContainer}>

      <TouchableOpacity
        style={[styles.tab, activeTab === 'manage' && styles.activeTab]}
        onPress={() => handleTabChange('manage')}
      >
        <Icon 
          name="manage-search" 
          size={moderateScale(20)} 
          color={activeTab === 'manage' ? '#fff' : '#666'} 
        />
        <Text style={[styles.tabText, activeTab === 'manage' && styles.activeTabText]}>
          {userRole === 'consumer' ? 'My Bins' : 'All Bins'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, activeTab === 'register' && styles.activeTab]}
        onPress={() => handleTabChange('register')}
      >
        <Icon 
          name="add-circle" 
          size={moderateScale(20)} 
          color={activeTab === 'register' ? '#fff' : '#666'} 
        />
        <Text style={[styles.tabText, activeTab === 'register' && styles.activeTabText]}>
          Register Bins
        </Text>
      </TouchableOpacity>
      </View>


      {activeTab === 'register' && renderRegisterTab()}
      {activeTab === 'manage' && renderManageTab()}
      {renderBinDetailsModal()}
    </View>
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
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(20),
    marginBottom: verticalScale(20),
  },
  backButton: {
    marginRight: scale(15),
  },
  title: {
    fontSize: moderateScale(24),
    fontWeight: 'bold',
    color: '#333',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(50),
  },
  loadingText: {
    fontSize: moderateScale(16),
    color: '#666',
    marginTop: verticalScale(15),
  },
  userInfoCard: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(10),
    padding: scale(15),
    marginBottom: verticalScale(15),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userInfoText: {
    marginLeft: scale(8),
    fontSize: moderateScale(14),
    color: '#333',
    fontWeight: '500',
  },
  roleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  roleText: {
    marginLeft: scale(4),
    fontSize: moderateScale(12),
    color: '#666',
    fontWeight: '500',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: moderateScale(10),
    padding: scale(12),
    marginBottom: verticalScale(15),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  refreshButtonText: {
    marginLeft: scale(8),
    fontSize: moderateScale(14),
    color: '#00c853',
    fontWeight: '500',
  },
  binOwner: {
    fontSize: moderateScale(12),
    color: '#00c853',
    marginTop: verticalScale(2),
    fontWeight: '500',
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: scale(20),
    marginBottom: verticalScale(20),
    backgroundColor: '#fff',
    borderRadius: moderateScale(10),
    padding: scale(4),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(10),
    borderRadius: moderateScale(8),
  },
  activeTab: {
    backgroundColor: '#00c853',
  },
  tabText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#666',
    marginLeft: scale(6),
  },
  activeTabText: {
    color: '#fff',
  },
  tabContent: {
    flex: 1,
    paddingHorizontal: scale(20),
  },
  formContainer: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(15),
    padding: scale(20),
    marginBottom: verticalScale(20),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  inputGroup: {
    marginBottom: verticalScale(20),
  },
  label: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(8),
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: moderateScale(10),
    padding: scale(15),
    fontSize: moderateScale(16),
    color: '#333', // This was incomplete in your code
    backgroundColor: '#fff',
  },
  
  
  typeSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(8),
    marginTop: verticalScale(8),
  },
  
  typeOption: {
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(20),
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    marginRight: scale(8),
    marginBottom: verticalScale(8),
  },
  
  selectedType: {
    backgroundColor: '#00c853',
    borderColor: '#00c853',
  },
  
  typeText: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
  },
  
  selectedTypeText: {
    color: '#fff',
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: moderateScale(10),
    padding: scale(15),
    fontSize: moderateScale(16),
    color: '#333',
    backgroundColor: '#fff',
  },
  typeSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(8),
  },
  typeOption: {
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(20),
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  selectedType: {
    backgroundColor: '#00c853',
    borderColor: '#00c853',
  },
  typeText: {
    fontSize: moderateScale(14),
    color: '#666',
  },
  selectedTypeText: {
    color: '#fff',
  },
  registerButton: {
    backgroundColor: '#00c853',
    paddingVertical: verticalScale(15),
    borderRadius: moderateScale(10),
    alignItems: 'center',
    marginTop: verticalScale(20),
  },
  registerButtonDisabled: {
    backgroundColor: '#ccc',
    opacity: 0.7,
  },
  registerButtonText: {
    color: '#fff',
    fontSize: moderateScale(18),
    fontWeight: 'bold',
  },
  loadingButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
  },
  infoCard: {
    backgroundColor: '#e8f5e8',
    borderRadius: moderateScale(10),
    padding: scale(15),
    marginBottom: verticalScale(20),
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
    marginLeft: scale(10),
    fontSize: moderateScale(14),
    color: '#666',
  },
  statsCard: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(15),
    padding: scale(20),
    marginBottom: verticalScale(20),
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: moderateScale(32),
    fontWeight: 'bold',
    color: '#00c853',
  },
  statLabel: {
    fontSize: moderateScale(14),
    color: '#666',
    marginTop: verticalScale(5),
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(60),
  },
  emptyStateText: {
    fontSize: moderateScale(18),
    fontWeight: '600',
    color: '#666',
    marginTop: verticalScale(20),
    textAlign: 'center',
  },
  emptyStateSubtext: {
    fontSize: moderateScale(14),
    color: '#999',
    marginTop: verticalScale(10),
    textAlign: 'center',
  },
  binsContainer: {
    marginBottom: verticalScale(20),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(15),
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
  },
  binCount: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
  },
  binCard: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(12),
    padding: scale(15),
    marginBottom: verticalScale(10),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  binHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(10),
  },
  binInfo: {
    flex: 1,
  },
  binId: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
  },
  binLocation: {
    fontSize: moderateScale(14),
    color: '#666',
    marginTop: verticalScale(2),
  },
  binStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  statusIndicator: {
    width: scale(8),
    height: scale(8),
    borderRadius: scale(4),
    marginRight: scale(6),
  },
  statusText: {
    fontSize: moderateScale(12),
    color: '#666',
    fontWeight: '500',
  },
  binDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginBottom: verticalScale(10),
  },
  binDetail: {
    fontSize: moderateScale(12),
    color: '#666',
    marginRight: scale(10),
    marginBottom: verticalScale(4),
  },
  binActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: verticalScale(10),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(6),
    backgroundColor: '#f8f8f8',
    flex: 0.48,
    justifyContent: 'center',
  },
  deleteActionButton: {
    backgroundColor: '#ffebee',
  },
  actionButtonText: {
    marginLeft: scale(6),
    fontSize: moderateScale(14),
    fontWeight: '500',
    color: '#00c853',
  },
  deleteActionText: {
    color: '#f44336',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(15),
    width: '90%',
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: scale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: scale(5),
  },
  modalBody: {
    padding: scale(20),
    maxHeight: verticalScale(400),
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  detailValue: {
    fontSize: moderateScale(14),
    color: '#666',
    flex: 1.5,
    textAlign: 'right',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flex: 1.5,
  },
  modalFooter: {
    flexDirection: 'row',
    padding: scale(20),
    borderTopWidth: 1,
    borderTopColor: '#eee',
    gap: scale(10),
  },
  statusButton: {
    backgroundColor: '#ff9800',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(10),
    flex: 1,
  },
  statusButtonText: {
    color: '#fff',
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginLeft: scale(8),
  },
  deleteButton: {
    backgroundColor: '#f44336',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(10),
    flex: 1,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginLeft: scale(8),
  },
  loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: verticalScale(50),
    },
    loadingText: {
      fontSize: moderateScale(16),
      color: '#666',
      marginTop: verticalScale(15),
    },
    locationInputContainer: {
      backgroundColor: '#f8f9fa',
      borderRadius: moderateScale(12),
      padding: moderateScale(16),
      borderWidth: 1,
      borderColor: '#e0e0e0',
      position: 'relative',
    },

    coordinateInputs: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: moderateScale(8),
    },

    coordinateInput: {
      flex: 1,
      marginHorizontal: moderateScale(4),
    },

    coordinateLabel: {
      fontSize: moderateScale(12),
      fontWeight: '600',
      color: '#666',
      marginBottom: moderateScale(4),
    },

    coordinateField: {
      backgroundColor: '#fff',
      borderRadius: moderateScale(8),
      paddingHorizontal: moderateScale(12),
      paddingVertical: moderateScale(10),
      fontSize: moderateScale(14),
      color: '#333',
      borderWidth: 1,
      borderColor: '#ddd',
    },

    gpsButton: {
      position: 'absolute',
      top: moderateScale(2),
      right: moderateScale(8),
      backgroundColor: '#00c853',
      borderRadius: moderateScale(8),
      padding: moderateScale(10),
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },

    gpsButtonDisabled: {
      backgroundColor: '#ccc',
    },

    locationHint: {
      fontSize: moderateScale(11),
      color: '#666',
      fontStyle: 'italic',
      marginTop: moderateScale(4),
    },
    scrollContent: {
      flexGrow: 1,
      paddingBottom: moderateScale(20), // Ensure bottom padding
    },

    tabContent: {
      flex: 1,
      backgroundColor: '#fff',
    },

    // Also ensure your main container has proper flex
    container: {
      flex: 1,
      backgroundColor: '#fff',
    },
});

export default IntegratedBinManagementSystem;