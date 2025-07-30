// manageBins.js - Component for collectors to manage bins
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Alert,
  TextInput,
  Modal,
  Switch,
  RefreshControl
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const ManageBins = ({ goBack }) => {
  const [bins, setBins] = useState([]);
  const [filteredBins, setFilteredBins] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedBin, setSelectedBin] = useState(null);

  // Sample bin data - replace with actual API call
  const sampleBins = [
    {
      id: '1',
      location: 'Osu Market Street',
      capacity: 100,
      currentLevel: 85,
      status: 'full',
      lastPickup: '2025-07-18',
      ownerName: 'Kwame Asante',
      ownerId: 'user_001',
      coordinates: { latitude: 5.5557, longitude: -0.1968 },
      isActive: true,
      binType: 'organic'
    },
    {
      id: '2',
      location: 'Accra Mall Area',
      capacity: 150,
      currentLevel: 60,
      status: 'half-full',
      lastPickup: '2025-07-19',
      ownerName: 'Ama Gyasi',
      ownerId: 'user_002',
      coordinates: { latitude: 5.5593, longitude: -0.1979 },
      isActive: true,
      binType: 'recyclable'
    },
    {
      id: '3',
      location: 'East Legon Residential',
      capacity: 80,
      currentLevel: 30,
      status: 'low',
      lastPickup: '2025-07-17',
      ownerName: 'John Mensah',
      ownerId: 'user_003',
      coordinates: { latitude: 5.6037, longitude: -0.1870 },
      isActive: false,
      binType: 'general'
    },
    {
      id: '4',
      location: 'Tema Station',
      capacity: 120,
      currentLevel: 95,
      status: 'full',
      lastPickup: '2025-07-16',
      ownerName: 'Grace Osei',
      ownerId: 'user_004',
      coordinates: { latitude: 5.5464, longitude: -0.2012 },
      isActive: true,
      binType: 'organic'
    },
    {
      id: '5',
      location: 'Labadi Beach Road',
      capacity: 200,
      currentLevel: 170,
      status: 'full',
      lastPickup: '2025-07-15',
      ownerName: 'Samuel Adjei',
      ownerId: 'user_005',
      coordinates: { latitude: 5.5408, longitude: -0.1567 },
      isActive: true,
      binType: 'general'
    }
  ];

  useEffect(() => {
    loadBins();
  }, []);

  useEffect(() => {
    filterBins();
  }, [bins, searchQuery, selectedFilter]);

  const loadBins = async () => {
    try {
      // Simulate API call
      setTimeout(() => {
        setBins(sampleBins);
        setRefreshing(false);
      }, 1000);
    } catch (error) {
      console.error('Error loading bins:', error);
      setRefreshing(false);
    }
  };

  const filterBins = () => {
    let filtered = bins;

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(bin =>
        bin.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bin.ownerName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filter by status
    if (selectedFilter !== 'all') {
      if (selectedFilter === 'active') {
        filtered = filtered.filter(bin => bin.isActive);
      } else if (selectedFilter === 'inactive') {
        filtered = filtered.filter(bin => !bin.isActive);
      } else {
        filtered = filtered.filter(bin => bin.status === selectedFilter);
      }
    }

    setFilteredBins(filtered);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadBins();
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

  const handleEditBin = (bin) => {
    setSelectedBin(bin);
    setEditModalVisible(true);
  };

  const handleToggleBinStatus = async (binId, newStatus) => {
    try {
      // Simulate API call
      setBins(prevBins =>
        prevBins.map(bin =>
          bin.id === binId ? { ...bin, isActive: newStatus } : bin
        )
      );
      Alert.alert('Success', `Bin ${newStatus ? 'activated' : 'deactivated'} successfully`);
    } catch (error) {
      Alert.alert('Error', 'Failed to update bin status');
    }
  };

  const handleDeleteBin = (binId) => {
    Alert.alert(
      'Delete Bin',
      'Are you sure you want to delete this bin? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Simulate API call
              setBins(prevBins => prevBins.filter(bin => bin.id !== binId));
              Alert.alert('Success', 'Bin deleted successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete bin');
            }
          }
        }
      ]
    );
  };

  const saveEditedBin = () => {
    if (!selectedBin) return;

    setBins(prevBins =>
      prevBins.map(bin =>
        bin.id === selectedBin.id ? selectedBin : bin
      )
    );

    setEditModalVisible(false);
    setSelectedBin(null);
    Alert.alert('Success', 'Bin updated successfully');
  };

  const renderBinItem = ({ item }) => (
    <View style={styles.binCard}>
      <View style={styles.binHeader}>
        <View style={styles.binInfo}>
          <View style={styles.binTitleRow}>
            <Icon 
              name={getBinTypeIcon(item.binType)} 
              size={moderateScale(20)} 
              color="#00D084" 
            />
            <Text style={styles.binLocation}>{item.location}</Text>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
              <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
            </View>
          </View>
          <Text style={styles.binOwner}>Owner: {item.ownerName}</Text>
        </View>
        <Switch
          value={item.isActive}
          onValueChange={(newValue) => handleToggleBinStatus(item.id, newValue)}
          trackColor={{ false: '#ccc', true: '#00D084' }}
          thumbColor={item.isActive ? '#fff' : '#f4f3f4'}
        />
      </View>

      <View style={styles.binDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Capacity:</Text>
          <Text style={styles.detailValue}>{item.currentLevel}/{item.capacity}L</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Last Pickup:</Text>
          <Text style={styles.detailValue}>{item.lastPickup}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Type:</Text>
          <Text style={styles.detailValue}>{item.binType}</Text>
        </View>
      </View>

      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View 
            style={[
              styles.progressFill, 
              { 
                width: `${(item.currentLevel / item.capacity) * 100}%`,
                backgroundColor: getStatusColor(item.status)
              }
            ]} 
          />
        </View>
        <Text style={styles.progressText}>
          {Math.round((item.currentLevel / item.capacity) * 100)}%
        </Text>
      </View>

      <View style={styles.binActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleEditBin(item)}
        >
          <Icon name="edit" size={moderateScale(18)} color="#00D084" />
          <Text style={styles.actionButtonText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDeleteBin(item.id)}
        >
          <Icon name="delete" size={moderateScale(18)} color="#ff4444" />
          <Text style={[styles.actionButtonText, { color: '#ff4444' }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const FilterButton = ({ title, value, count }) => (
    <TouchableOpacity
      style={[
        styles.filterButton,
        selectedFilter === value && styles.activeFilterButton
      ]}
      onPress={() => setSelectedFilter(value)}
    >
      <Text style={[
        styles.filterButtonText,
        selectedFilter === value && styles.activeFilterButtonText
      ]}>
        {title} {count && `(${count})`}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#00D084" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backButton}>
          <Icon name="arrow-back" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Bins</Text>
        <TouchableOpacity style={styles.addButton}>
          <Icon name="add" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Icon name="search" size={moderateScale(20)} color="#666" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search bins by location or owner..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#999"
        />
      </View>

      {/* Filter Buttons */}
      <View style={styles.filterContainer}>
        <FilterButton title="All" value="all" count={bins.length} />
        <FilterButton title="Full" value="full" count={bins.filter(b => b.status === 'full').length} />
        <FilterButton title="Active" value="active" count={bins.filter(b => b.isActive).length} />
        <FilterButton title="Inactive" value="inactive" count={bins.filter(b => !b.isActive).length} />
      </View>

      {/* Bins List */}
      <FlatList
        data={filteredBins}
        renderItem={renderBinItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Icon name="delete-outline" size={moderateScale(48)} color="#ccc" />
            <Text style={styles.emptyText}>No bins found</Text>
          </View>
        }
      />

      {/* Edit Bin Modal */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Bin</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Icon name="close" size={moderateScale(24)} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedBin && (
              <View style={styles.modalBody}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Location</Text>
                  <TextInput
                    style={styles.textInput}
                    value={selectedBin.location}
                    onChangeText={(text) =>
                      setSelectedBin(prev => ({ ...prev, location: text }))
                    }
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Capacity (L)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={selectedBin.capacity.toString()}
                    onChangeText={(text) =>
                      setSelectedBin(prev => ({ ...prev, capacity: parseInt(text) || 0 }))
                    }
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Current Level (L)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={selectedBin.currentLevel.toString()}
                    onChangeText={(text) =>
                      setSelectedBin(prev => ({ ...prev, currentLevel: parseInt(text) || 0 }))
                    }
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setEditModalVisible(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.saveButton}
                    onPress={saveEditedBin}
                  >
                    <Text style={styles.saveButtonText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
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
  addButton: {
    padding: scale(4),
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    marginHorizontal: scale(16),
    marginTop: verticalScale(16),
    paddingHorizontal: scale(12),
    borderRadius: moderateScale(8),
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(8),
    fontSize: moderateScale(16),
    color: '#333',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
  },
  filterButton: {
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(20),
    backgroundColor: 'white',
    marginRight: scale(8),
    elevation: 1,
  },
  activeFilterButton: {
    backgroundColor: '#00D084',
  },
  filterButtonText: {
    fontSize: moderateScale(12),
    color: '#666',
    fontWeight: '500',
  },
  activeFilterButtonText: {
    color: 'white',
  },
  listContainer: {
    padding: scale(16),
  },
  binCard: {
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
  binHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: verticalScale(12),
  },
  binInfo: {
    flex: 1,
  },
  binTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  binLocation: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    marginLeft: scale(8),
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  statusText: {
    fontSize: moderateScale(10),
    color: 'white',
    fontWeight: 'bold',
  },
  binOwner: {
    fontSize: moderateScale(12),
    color: '#666',
    marginLeft: scale(28),
  },
  binDetails: {
    marginBottom: verticalScale(12),
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: verticalScale(4),
  },
  detailLabel: {
    fontSize: moderateScale(12),
    color: '#666',
  },
  detailValue: {
    fontSize: moderateScale(12),
    color: '#333',
    fontWeight: '500',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  progressBar: {
    flex: 1,
    height: verticalScale(6),
    backgroundColor: '#e0e0e0',
    borderRadius: moderateScale(3),
    marginRight: scale(8),
  },
  progressFill: {
    height: '100%',
    borderRadius: moderateScale(3),
  },
  progressText: {
    fontSize: moderateScale(12),
    color: '#333',
    fontWeight: '500',
  },
  binActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: verticalScale(12),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    paddingHorizontal: scale(16),
  },
  deleteButton: {
    // Additional styles for delete button if needed
  },
  actionButtonText: {
    fontSize: moderateScale(12),
    color: '#00D084',
    marginLeft: scale(4),
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(48),
  },
  emptyText: {
    fontSize: moderateScale(16),
    color: '#999',
    marginTop: verticalScale(12),
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: moderateScale(12),
    margin: scale(20),
    maxHeight: '80%',
    minWidth: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: scale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
  },
  modalBody: {
    padding: scale(16),
  },
  inputGroup: {
    marginBottom: verticalScale(16),
  },
  inputLabel: {
    fontSize: moderateScale(14),
    color: '#333',
    marginBottom: verticalScale(8),
    fontWeight: '500',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: moderateScale(8),
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(10),
    fontSize: moderateScale(14),
    color: '#333',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: verticalScale(24),
  },
  cancelButton: {
    flex: 1,
    paddingVertical: verticalScale(12),
    marginRight: scale(8),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: moderateScale(16),
    color: '#666',
    fontWeight: '500',
  },
  saveButton: {
    flex: 1,
    paddingVertical: verticalScale(12),
    marginLeft: scale(8),
    borderRadius: moderateScale(8),
    backgroundColor: '#00D084',
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: moderateScale(16),
    color: 'white',
    fontWeight: 'bold',
  },
});

export default ManageBins;