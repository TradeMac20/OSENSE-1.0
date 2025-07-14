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
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width, height } = Dimensions.get('window');
const isLandscape = width > height;

const BinManagementSystem = ({ goBack }) => {
  const [activeTab, setActiveTab] = useState('register');
  const [bins, setBins] = useState([]);
  const [selectedBin, setSelectedBin] = useState(null);
  const [showBinDetails, setShowBinDetails] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  const [binData, setBinData] = useState({
    binId: '',
    location: '',
    capacity: '',
    latitude: '',
    longitude: '',
    type: 'General',
  });
  const [loading, setLoading] = useState(false);

  const STORAGE_KEY = '@waste_bins';

  // Load bins from AsyncStorage on component mount
  useEffect(() => {
    loadBins();
  }, []);

  const loadBins = async () => {
    try {
      setIsLoading(true);
      const storedBins = await AsyncStorage.getItem(STORAGE_KEY);
      if (storedBins) {
        setBins(JSON.parse(storedBins));
      }
    } catch (error) {
      console.error('Error loading bins:', error);
      Alert.alert('Error', 'Failed to load bins from storage');
    } finally {
      setIsLoading(false);
    }
  };

  const saveBins = async (binsToSave) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(binsToSave));
    } catch (error) {
      console.error('Error saving bins:', error);
      Alert.alert('Error', 'Failed to save bins to storage');
    }
  };

  const handleRegisterBin = async () => {
    if (!binData.binId || !binData.location || !binData.capacity || !binData.latitude || !binData.longitude) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    // Check if bin ID already exists
    if (bins.some(bin => bin.binId === binData.binId)) {
      Alert.alert('Error', 'Bin ID already exists. Please use a unique ID.');
      return;
    }

    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const newBin = {
        ...binData,
        id: Date.now().toString(),
        registeredDate: new Date().toLocaleDateString(),
        status: 'Active',
      };
      
      const updatedBins = [...bins, newBin];
      setBins(updatedBins);
      await saveBins(updatedBins);
      
      Alert.alert(
        'Success',
        `Bin ${binData.binId} registered successfully!`,
        [
          {
            text: 'OK',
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
    } catch (error) {
      Alert.alert('Error', 'Failed to register bin. Please try again.');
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
              const updatedBins = bins.filter(bin => bin.id !== binId);
              setBins(updatedBins);
              await saveBins(updatedBins);
              setShowBinDetails(false);
              Alert.alert('Success', 'Bin deleted successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete bin');
            }
          },
        },
      ]
    );
  };

  const showBinDetailsModal = (bin) => {
    setSelectedBin(bin);
    setShowBinDetails(true);
  };

  const renderRegisterTab = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      <View style={styles.infoCard}>
        <Icon name="info" size={moderateScale(24)} color="#00c853" />
        <Text style={styles.infoText}>
          Register a new waste bin to start tracking collections and payments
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
          <Text style={styles.label}>Latitude *</Text>
          <TextInput
            style={styles.input}
            value={binData.latitude}
            onChangeText={(text) => setBinData({ ...binData, latitude: text })}
            placeholder="Enter latitude coordinates"
            placeholderTextColor={'#999'}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Longitude *</Text>
          <TextInput
            style={styles.input}
            value={binData.longitude}
            onChangeText={(text) => setBinData({ ...binData, longitude: text })}
            placeholder="Enter longitude coordinates"
            placeholderTextColor={'#999'}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Bin Type</Text>
          <TextInput
            style={[styles.input, styles.disabledInput]}
            value={binData.type}
            editable={false}
          />
        </View>

        <TouchableOpacity
          style={[styles.registerButton, loading && styles.registerButtonDisabled]}
          onPress={loading ? null : handleRegisterBin}
          activeOpacity={loading ? 1 : 0.7}
        >
          <Text style={styles.registerButtonText}>
            {loading ? 'Registering...' : 'Register Bin'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderManageTab = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading bins...</Text>
        </View>
      );
    }

    return (
      <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{bins.length}</Text>
            <Text style={styles.statLabel}>Total Bins</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{bins.filter(bin => bin.status === 'Active').length}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
        </View>

        {bins.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="delete-outline" size={moderateScale(64)} color="#ccc" />
            <Text style={styles.emptyStateText}>No bins registered yet</Text>
            <Text style={styles.emptyStateSubtext}>Switch to Register tab to add your first bin</Text>
          </View>
        ) : (
          <View style={styles.binsContainer}>
            <Text style={styles.sectionTitle}>Registered Bins</Text>
            {bins.map((bin) => (
              <View key={bin.id} style={styles.binCard}>
                <View style={styles.binHeader}>
                  <View style={styles.binInfo}>
                    <Text style={styles.binId}>{bin.binId}</Text>
                    <Text style={styles.binLocation}>{bin.location}</Text>
                  </View>
                  <View style={styles.binActions}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => showBinDetailsModal(bin)}
                    >
                      <Icon name="visibility" size={moderateScale(20)} color="#00c853" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleDeleteBin(bin.id)}
                    >
                      <Icon name="delete" size={moderateScale(20)} color="#f44336" />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.binDetails}>
                  <Text style={styles.binDetail}>Capacity: {bin.capacity}L</Text>
                  <Text style={styles.binDetail}>Type: {bin.type}</Text>
                  <Text style={styles.binDetail}>Status: {bin.status}</Text>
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
                <Text style={styles.detailLabel}>Latitude:</Text>
                <Text style={styles.detailValue}>{selectedBin.latitude}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Longitude:</Text>
                <Text style={styles.detailValue}>{selectedBin.longitude}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Type:</Text>
                <Text style={styles.detailValue}>{selectedBin.type}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status:</Text>
                <Text style={styles.detailValue}>{selectedBin.status}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Registered Date:</Text>
                <Text style={styles.detailValue}>{selectedBin.registeredDate}</Text>
              </View>
            </ScrollView>
          )}
          
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteBin(selectedBin?.id)}
            >
              <Icon name="delete" size={moderateScale(20)} color="#fff" />
              <Text style={styles.deleteButtonText}>Delete Bin</Text>
            </TouchableOpacity>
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
          style={[styles.tab, activeTab === 'register' && styles.activeTab]}
          onPress={() => setActiveTab('register')}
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
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'manage' && styles.activeTab]}
          onPress={() => setActiveTab('manage')}
        >
          <Icon 
            name="manage-search" 
            size={moderateScale(20)} 
            color={activeTab === 'manage' ? '#fff' : '#666'} 
          />
          <Text style={[styles.tabText, activeTab === 'manage' && styles.activeTabText]}>
            Manage Bins
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'register' ? renderRegisterTab() : renderManageTab()}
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
    color: '#333',
    backgroundColor: '#fff',
  },
  disabledInput: {
    backgroundColor: '#f5f5f5',
    color: '#999',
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
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(15),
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
  binActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: scale(8),
    marginLeft: scale(10),
  },
  binDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  binDetail: {
    fontSize: moderateScale(12),
    color: '#666',
    marginRight: scale(15),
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
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(10),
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
    flex: 1,
    textAlign: 'right',
  },
  modalFooter: {
    padding: scale(20),
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  deleteButton: {
    backgroundColor: '#f44336',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(10),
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
  },
});

export default BinManagementSystem;