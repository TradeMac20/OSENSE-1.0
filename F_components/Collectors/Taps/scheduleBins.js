// schedulePickupEnhanced.js - Enhanced schedule pickup with external map link
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Alert,
  ScrollView,
  FlatList,
  Modal,
  TextInput,
  Switch
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const SchedulePickup = ({ goBack, navigateToMap, selectedBinsFromMap = [] }) => {
  const [selectedBins, setSelectedBins] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pickupDate, setPickupDate] = useState(new Date());
  const [notes, setNotes] = useState('');
  const [isScheduling, setIsScheduling] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [urgentPickup, setUrgentPickup] = useState(false);
  const [estimatedTime, setEstimatedTime] = useState('2-3 hours');
  
  // Add ref to track initialization
  const isInitialized = useRef(false);
  
  const maxBinsAllowed = 7;

  // Sample bins data for fallback (if not using external map data)
  const availableBins = [
    {
      id: '1',
      location: 'Osu Market Street',
      coordinates: { latitude: 5.5557, longitude: -0.1968 },
      capacity: 100,
      currentLevel: 85,
      status: 'full',
      ownerName: 'Kwame Asante',
      ownerId: 'user_001',
      binType: 'organic',
      priority: 'high',
      lastPickup: '2025-07-18'
    },
    {
      id: '2',
      location: 'Accra Mall Area',
      coordinates: { latitude: 5.5593, longitude: -0.1979 },
      capacity: 150,
      currentLevel: 60,
      status: 'half-full',
      ownerName: 'Ama Gyasi',
      ownerId: 'user_002',
      binType: 'recyclable',
      priority: 'medium',
      lastPickup: '2025-07-19'
    },
    {
      id: '3',
      location: 'East Legon Residential',
      coordinates: { latitude: 5.6037, longitude: -0.1870 },
      capacity: 80,
      currentLevel: 75,
      status: 'full',
      ownerName: 'John Mensah',
      ownerId: 'user_003',
      binType: 'general',
      priority: 'high',
      lastPickup: '2025-07-17'
    },
    {
      id: '4',
      location: 'Tema Station',
      coordinates: { latitude: 5.5464, longitude: -0.2012 },
      capacity: 120,
      currentLevel: 95,
      status: 'full',
      ownerName: 'Grace Osei',
      ownerId: 'user_004',
      binType: 'organic',
      priority: 'high',
      lastPickup: '2025-07-16'
    },
    {
      id: '5',
      location: 'Labadi Beach Road',
      coordinates: { latitude: 5.5408, longitude: -0.1567 },
      capacity: 200,
      currentLevel: 170,
      status: 'full',
      ownerName: 'Samuel Adjei',
      ownerId: 'user_005',
      binType: 'general',
      priority: 'high',
      lastPickup: '2025-07-15'
    },
    {
      id: '6',
      location: 'Kaneshie Market',
      coordinates: { latitude: 5.5355, longitude: -0.2290 },
      capacity: 100,
      currentLevel: 45,
      status: 'half-full',
      ownerName: 'Rebecca Owusu',
      ownerId: 'user_006',
      binType: 'organic',
      priority: 'medium',
      lastPickup: '2025-07-19'
    },
    {
      id: '7',
      location: 'Circle Interchange',
      coordinates: { latitude: 5.5693, longitude: -0.2184 },
      capacity: 150,
      currentLevel: 120,
      status: 'full',
      ownerName: 'Francis Yeboah',
      ownerId: 'user_007',
      binType: 'recyclable',
      priority: 'high',
      lastPickup: '2025-07-16'
    },
    {
      id: '8',
      location: 'Dansoman Estate',
      coordinates: { latitude: 5.5364, longitude: -0.2751 },
      capacity: 80,
      currentLevel: 55,
      status: 'half-full',
      ownerName: 'Mary Ankrah',
      ownerId: 'user_008',
      binType: 'general',
      priority: 'medium',
      lastPickup: '2025-07-18'
    }
  ];

  // Fixed useEffect - only run once on mount
  useEffect(() => {
    // Only run once on mount or when selectedBinsFromMap actually changes meaningfully
    if (!isInitialized.current) {
      if (selectedBinsFromMap.length > 0) {
        setSelectedBins(selectedBinsFromMap);
      } else {
        // Auto-select high priority full bins (up to max allowed)
        const highPriorityBins = availableBins
          .filter(bin => bin.priority === 'high' && bin.status === 'full')
          .slice(0, maxBinsAllowed);
        setSelectedBins(highPriorityBins);
      }
      isInitialized.current = true;
    }
  }, []); // Empty dependency array - only run once

  // Add a separate useEffect to handle updates to selectedBinsFromMap
  useEffect(() => {
    if (isInitialized.current && selectedBinsFromMap.length > 0) {
      setSelectedBins(selectedBinsFromMap);
    }
  }, [selectedBinsFromMap.length]); // Only depend on length, not the array itself

  useEffect(() => {
    calculateEstimatedTime();
  }, [selectedBins]);

  const calculateEstimatedTime = () => {
    if (selectedBins.length === 0) {
      setEstimatedTime('No bins selected');
      return;
    }

    // Estimate based on number of bins and their status
    const baseTime = 20; // 20 minutes per bin
    const totalTime = selectedBins.length * baseTime;
    const hours = Math.floor(totalTime / 60);
    const minutes = totalTime % 60;

    if (hours > 0) {
      setEstimatedTime(`${hours}h ${minutes}m`);
    } else {
      setEstimatedTime(`${minutes}m`);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'full': return '#ff4444';
      case 'half-full': return '#ff8800';
      case 'low': return '#00D084';
      default: return '#666';
    }
  };

  const getBinTypeIcon = (type) => {
    switch (type) {
      case 'organic': return 'eco';
      case 'recyclable': return 'recycling';
      case 'general': return 'delete';
      default: return 'delete-outline';
    }
  };

  const handleRemoveBin = (binId) => {
    setSelectedBins(prev => prev.filter(b => b.id !== binId));
  };

  const handleOpenMap = () => {
    // Navigate to your existing map screen
    // Pass current selected bins and callback to handle selections
    if (navigateToMap) {
      navigateToMap({
        selectedBins: selectedBins,
        availableBins: availableBins,
        maxSelection: maxBinsAllowed,
        onBinsSelected: (bins) => setSelectedBins(bins)
      });
    }
  };

  const handleSchedulePickup = () => {
    if (selectedBins.length === 0) {
      Alert.alert('No Bins Selected', 'Please select at least one bin for pickup.');
      return;
    }
    setShowConfirmModal(true);
  };

  const confirmSchedulePickup = async () => {
    setIsScheduling(true);
    
    try {
      // Simulate API call to schedule pickup
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Send notifications to bin owners
      const notificationPromises = selectedBins.map(bin => 
        sendNotificationToUser(bin.ownerId, bin.ownerName, bin.location)
      );
      
      await Promise.all(notificationPromises);
      
      setIsScheduling(false);
      setShowConfirmModal(false);
      
      Alert.alert(
        'Pickup Scheduled Successfully!',
        `Pickup scheduled for ${selectedBins.length} bins. Users have been notified.`,
        [
          {
            text: 'OK',
            onPress: () => {
              // Reset form
              setSelectedBins([]);
              setNotes('');
              setUrgentPickup(false);
              goBack();
            }
          }
        ]
      );
      
    } catch (error) {
      setIsScheduling(false);
      Alert.alert('Error', 'Failed to schedule pickup. Please try again.');
    }
  };

  const sendNotificationToUser = async (userId, userName, location) => {
    // Simulate sending notification to user
    const notification = {
      userId,
      title: 'Waste Pickup Scheduled',
      message: `Your bin at ${location} is scheduled for pickup ${urgentPickup ? 'today' : 'tomorrow'}.`,
      type: 'pickup_scheduled',
      timestamp: new Date().toISOString(),
      isUrgent: urgentPickup
    };
    
    console.log(`Notification sent to ${userName}:`, notification);
    return notification;
  };

  const clearAllSelections = () => {
    setSelectedBins([]);
  };

  const selectHighPriorityBins = () => {
    const highPriorityBins = availableBins
      .filter(bin => bin.priority === 'high')
      .slice(0, maxBinsAllowed);
    setSelectedBins(highPriorityBins);
  };

  const formatDate = (date) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return urgentPickup ? 'Today' : tomorrow.toLocaleDateString();
  };

  const renderSelectedBinItem = ({ item }) => (
    <View style={styles.selectedBinItem}>
      <View style={styles.binItemInfo}>
        <Icon 
          name={getBinTypeIcon(item.binType)} 
          size={moderateScale(16)} 
          color="#00D084" 
        />
        <View style={styles.binItemDetails}>
          <Text style={styles.binItemLocation}>{item.location}</Text>
          <Text style={styles.binItemOwner}>{item.ownerName}</Text>
        </View>
        <View style={[styles.binItemStatus, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.binItemStatusText}>{item.status}</Text>
        </View>
      </View>
      <TouchableOpacity onPress={() => handleRemoveBin(item.id)}>
        <Icon name="remove-circle" size={moderateScale(20)} color="#ff4444" />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#00D084" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backButton}>
          <Icon name="arrow-back" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Schedule Pickup</Text>
        <TouchableOpacity onPress={clearAllSelections} style={styles.clearButton}>
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Selection Summary */}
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

        {/* Map Selection Button */}
        <View style={styles.mapCard}>
          <View style={styles.mapHeader}>
            <View style={styles.mapTitleContainer}>
              <Icon name="map" size={moderateScale(20)} color="#00D084" />
              <Text style={styles.mapTitle}>Select Bins on Map</Text>
            </View>
            <TouchableOpacity onPress={selectHighPriorityBins} style={styles.autoSelectButton}>
              <Text style={styles.autoSelectText}>Auto Select</Text>
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity 
            style={styles.mapButton}
            onPress={handleOpenMap}
          >
            <View style={styles.mapButtonContent}>
              <Icon name="location-on" size={moderateScale(24)} color="#00D084" />
              <View style={styles.mapButtonText}>
                <Text style={styles.mapButtonTitle}>Open Map View</Text>
                <Text style={styles.mapButtonSubtitle}>
                  {selectedBins.length > 0 
                    ? `${selectedBins.length} bins currently selected`
                    : 'Tap to select bins on map'
                  }
                </Text>
              </View>
              <Icon name="arrow-forward-ios" size={moderateScale(16)} color="#666" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Selected Bins List */}
        {selectedBins.length > 0 && (
          <View style={styles.selectedBinsCard}>
            <Text style={styles.selectedBinsTitle}>Selected Bins ({selectedBins.length})</Text>
            <FlatList
              data={selectedBins}
              renderItem={renderSelectedBinItem}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
            />
          </View>
        )}

        {/* Quick Actions */}
        {selectedBins.length === 0 && (
          <View style={styles.quickActionsCard}>
            <Text style={styles.quickActionsTitle}>Quick Actions</Text>
            <View style={styles.quickActionButtons}>
              <TouchableOpacity 
                style={styles.quickActionButton}
                onPress={handleOpenMap}
              >
                <Icon name="map" size={moderateScale(16)} color="#00D084" />
                <Text style={styles.quickActionText}>Select on Map</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.quickActionButton}
                onPress={selectHighPriorityBins}
              >
                <Icon name="priority-high" size={moderateScale(16)} color="#ff8800" />
                <Text style={styles.quickActionText}>High Priority</Text>
              </TouchableOpacity>
            </View>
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
            { opacity: selectedBins.length === 0 ? 0.5 : 1 }
          ]}
          onPress={handleSchedulePickup}
          disabled={selectedBins.length === 0}
        >
          <Icon name="schedule" size={moderateScale(20)} color="white" />
          <Text style={styles.scheduleButtonText}>
            Schedule Pickup ({selectedBins.length} bins)
          </Text>
        </TouchableOpacity>

        <View style={styles.bottomPadding} />
      </ScrollView>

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
              <Icon name="schedule" size={moderateScale(24)} color="#00D084" />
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
                  { color: urgentPickup ? '#ff8800' : '#00D084' }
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
                📱 Users will be notified about the scheduled pickup
              </Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowConfirmModal(false)}
                disabled={isScheduling}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.confirmButton, { opacity: isScheduling ? 0.7 : 1 }]}
                onPress={confirmSchedulePickup}
                disabled={isScheduling}
              >
                {isScheduling ? (
                  <Text style={styles.confirmButtonText}>Scheduling...</Text>
                ) : (
                  <>
                    <Icon name="check" size={moderateScale(16)} color="white" />
                    <Text style={styles.confirmButtonText}>Confirm Schedule</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: '#00D084',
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
    backgroundColor: '#00D084',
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
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#00D084',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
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
    fontSize: moderateScale(14),
    fontWeight: 'bold',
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
    overflow: 'hidden',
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
    padding: scale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  mapTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mapTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: '#333',
    marginLeft: scale(8),
  },
  autoSelectButton: {
    paddingVertical: verticalScale(6),
    paddingHorizontal: scale(12),
    backgroundColor: '#00D084',
    borderRadius: moderateScale(6),
  },
  autoSelectText: {
    color: 'white',
    fontSize: moderateScale(12),
    fontWeight: '500',
  },
  mapButton: {
    padding: scale(16),
  },
  mapButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mapButtonText: {
    flex: 1,
    marginLeft: scale(12),
  },
  mapButtonTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
  },
  mapButtonSubtitle: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(2),
  },
  selectedBinsCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  selectedBinsTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(12),
  },
  selectedBinItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  binItemInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  binItemDetails: {
    marginLeft: scale(8),
    flex: 1,
  },
  binItemLocation: {
    fontSize: moderateScale(12),
    fontWeight: '500',
    color: '#333',
  },
  binItemOwner: {
    fontSize: moderateScale(10),
    color: '#666',
    marginTop: verticalScale(2),
  },
  binItemStatus: {
    paddingHorizontal: scale(6),
    paddingVertical: verticalScale(2),
    borderRadius: moderateScale(8),
    marginRight: scale(8),
  },
  binItemStatusText: {
    fontSize: moderateScale(8),
    color: 'white',
    fontWeight: 'bold',
  },
  quickActionsCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  quickActionsTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(12),
  },
  quickActionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(12),
    marginHorizontal: scale(4),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  quickActionText: {
    fontSize: moderateScale(12),
    color: '#333',
    marginLeft: scale(4),
    fontWeight: '500',
  },
  notesCard: {
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  notesTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(8),
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: moderateScale(8),
    padding: scale(12),
    textAlignVertical: 'top',
    fontSize: moderateScale(14),
    color: '#333',
    minHeight: verticalScale(80),
  },
  scheduleButton: {
    backgroundColor: '#00D084',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
    paddingVertical: verticalScale(16),
    borderRadius: moderateScale(12),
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
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(20),
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: moderateScale(16),
    width: '100%',
    maxWidth: scale(400),
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: scale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginLeft: scale(12),
  },
  modalBody: {
    padding: scale(20),
  },
  confirmDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f8f8f8',
  },
  confirmLabel: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
  },
  confirmValue: {
    fontSize: moderateScale(14),
    color: '#333',
    fontWeight: 'bold',
  },
  notificationNote: {
    fontSize: moderateScale(12),
    color: '#00D084',
    fontStyle: 'italic',
    marginTop: verticalScale(16),
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    padding: scale(20),
    paddingTop: verticalScale(12),
  },
  cancelButton: {
    flex: 1,
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(16),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    marginRight: scale(8),
  },
  cancelButtonText: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
  },
  confirmButton: {
    flex: 2,
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(16),
    borderRadius: moderateScale(8),
    backgroundColor: '#00D084',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginLeft: scale(8),
  },
  confirmButtonText: {
    fontSize: moderateScale(14),
    color: 'white',
    fontWeight: 'bold',
    marginLeft: scale(4),
  },
});

export default SchedulePickup;