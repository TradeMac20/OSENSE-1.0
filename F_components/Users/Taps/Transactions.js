import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  RefreshControl,
  TextInput,
  Alert,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

const Transactions = ({ goBack }) => {
  const [activeTab, setActiveTab] = useState('all');
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const tabs = [
    { id: 'all', name: 'All', icon: 'list' },
    { id: 'payments', name: 'Payments', icon: 'payment' },
    { id: 'collection', name: 'Collections', icon: 'delete' },
    { id: 'refunds', name: 'Refunds', icon: 'undo' },
    { id: 'penalties', name: 'Penalties', icon: 'warning' },
    { id: 'credits', name: 'Credits', icon: 'add-circle' },
  ];

  // Mock bins data for mapping
  const mockBins = {
    'OSN-001': { location: 'Ashaiman', type: 'Standard', capacity: 120 },
    'OSN-002': { location: 'Conti supermarket', type: 'Commercial', capacity: 240 },
    'OSN-003': { location: 'Ayeduase', type: 'Standard', capacity: 120 },
    'OSN-004': { location: 'Tech Junction', type: 'Commercial', capacity: 240 },
    'OSN-005': { location: 'KNUST Campus', type: 'Large', capacity: 480 },
    'OSN-006': { location: 'Maxmart', type: 'Commercial', capacity: 240 },
    'OSN-007': { location: 'Kumasi Mall', type: 'Large', capacity: 480 },
    'OSN-008': { location: 'Adum', type: 'Standard', capacity: 120 },
    'OSN-009': { location: 'Bantama', type: 'Standard', capacity: 120 },
    'OSN-010': { location: 'Kejetia', type: 'Large', capacity: 480 },
    'OSN-011': { location: 'Airport Hills', type: 'Commercial', capacity: 240 },
    'OSN-012': { location: 'East Legon', type: 'Standard', capacity: 120 },
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      // Try to load transactions from AsyncStorage first
      const storedTransactions = await AsyncStorage.getItem('transactions');
      
      if (storedTransactions) {
        const parsedTransactions = JSON.parse(storedTransactions);
        setTransactions(parsedTransactions);
      } else {
        // If no stored transactions, create mock data with proper bin mapping
        const mockTransactions = [
          {
            id: 1,
            type: 'payment',
            binId: 'OSN-001',
            amount: 25.50,
            date: '2025-07-12',
            time: '14:30',
            status: 'completed',
            paymentMethod: 'Mobile Money',
            reference: 'TXN1720785000001',
            description: 'Waste collection payment for Ashaiman',
            location: mockBins['OSN-001']?.location || 'Ashaiman',
            weight: 2.125,
          },
          {
            id: 2,
            type: 'collection',
            binId: 'OSN-002',
            amount: 0,
            date: '2025-07-11',
            time: '09:15',
            status: 'completed',
            paymentMethod: null,
            reference: 'COL1720698900002',
            description: 'Waste collected from Conti supermarket',
            location: mockBins['OSN-002']?.location || 'Conti supermarket',
            weight: 1.563,
          },
          {
            id: 3,
            type: 'payment',
            binId: 'OSN-003',
            amount: 32.00,
            date: '2025-07-10',
            time: '16:45',
            status: 'completed',
            paymentMethod: 'Credit/Debit Card',
            reference: 'TXN1720612500003',
            description: 'Waste collection payment for Ayeduase',
            location: mockBins['OSN-003']?.location || 'Ayeduase',
            weight: 2.667,
          },
          {
            id: 4,
            type: 'penalty',
            binId: 'OSN-004',
            amount: 5.00,
            date: '2025-07-09',
            time: '11:20',
            status: 'completed',
            paymentMethod: 'Mobile Money',
            reference: 'PEN1720526000004',
            description: 'Late payment penalty for Tech Junction',
            location: mockBins['OSN-004']?.location || 'Tech Junction',
            weight: 0,
          },
          {
            id: 5,
            type: 'collection',
            binId: 'OSN-005',
            amount: 0,
            date: '2025-07-08',
            time: '08:30',
            status: 'completed',
            paymentMethod: null,
            reference: 'COL1720439400005',
            description: 'Waste collected from KNUST Campus',
            location: mockBins['OSN-005']?.location || 'KNUST Campus',
            weight: 1.875,
          },
          {
            id: 6,
            type: 'payment',
            binId: 'OSN-006',
            amount: 35.40,
            date: '2025-07-07',
            time: '13:55',
            status: 'completed',
            paymentMethod: 'Bank Transfer',
            reference: 'TXN1720353300006',
            description: 'Waste collection payment for Maxmart',
            location: mockBins['OSN-006']?.location || 'Maxmart',
            weight: 2.950,
          },
          {
            id: 7,
            type: 'refund',
            binId: 'OSN-007',
            amount: 12.00,
            date: '2025-07-06',
            time: '10:10',
            status: 'completed',
            paymentMethod: 'Mobile Money',
            reference: 'REF1720266600007',
            description: 'Refund for cancelled collection at Kumasi Mall',
            location: mockBins['OSN-007']?.location || 'Kumasi Mall',
            weight: 0,
          },
          {
            id: 8,
            type: 'credit',
            binId: 'OSN-008',
            amount: 15.00,
            date: '2025-07-05',
            time: '15:25',
            status: 'completed',
            paymentMethod: null,
            reference: 'CRD1720180500008',
            description: 'Credit for efficient waste sorting at Adum',
            location: mockBins['OSN-008']?.location || 'Adum',
            weight: 0,
          },
          {
            id: 9,
            type: 'payment',
            binId: 'OSN-009',
            amount: 28.75,
            date: '2025-07-04',
            time: '12:40',
            status: 'failed',
            paymentMethod: 'Credit/Debit Card',
            reference: 'TXN1720094000009',
            description: 'Failed payment for Bantama market',
            location: mockBins['OSN-009']?.location || 'Bantama',
            weight: 2.396,
          },
          {
            id: 10,
            type: 'collection',
            binId: 'OSN-010',
            amount: 0,
            date: '2025-07-03',
            time: '07:50',
            status: 'completed',
            paymentMethod: null,
            reference: 'COL1720007400010',
            description: 'Waste collected from Kejetia',
            location: mockBins['OSN-010']?.location || 'Kejetia',
            weight: 3.125,
          },
          {
            id: 11,
            type: 'payment',
            binId: 'OSN-011',
            amount: 42.60,
            date: '2025-07-02',
            time: '17:15',
            status: 'completed',
            paymentMethod: 'Mobile Money',
            reference: 'TXN1719921300011',
            description: 'Waste collection payment for Airport Hills',
            location: mockBins['OSN-011']?.location || 'Airport Hills',
            weight: 3.550,
          },
          {
            id: 12,
            type: 'penalty',
            binId: 'OSN-012',
            amount: 8.00,
            date: '2025-07-01',
            time: '14:05',
            status: 'completed',
            paymentMethod: 'Bank Transfer',
            reference: 'PEN1719834900012',
            description: 'Overdue payment penalty for East Legon',
            location: mockBins['OSN-012']?.location || 'East Legon',
            weight: 0,
          },
        ];
        
        setTransactions(mockTransactions);
        await AsyncStorage.setItem('transactions', JSON.stringify(mockTransactions));
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTransactions();
    setRefreshing(false);
  };

  const clearAllTransactions = () => {
    Alert.alert(
      'Clear All Transactions',
      'Are you sure you want to clear all transactions? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('transactions');
              setTransactions([]);
            } catch (error) {
              console.error('Error clearing transactions:', error);
            }
          },
        },
      ]
    );
  };

  const getFilteredTransactions = () => {
    let filtered = transactions;

    // Filter by tab
    if (activeTab !== 'all') {
      filtered = filtered.filter(transaction => {
        switch (activeTab) {
          case 'payments':
            return transaction.type === 'payment';
          case 'collections':
            return transaction.type === 'collection';
          case 'refunds':
            return transaction.type === 'refund';
          case 'penalties':
            return transaction.type === 'penalty';
          case 'credits':
            return transaction.type === 'credit';
          default:
            return true;
        }
      });
    }

    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter(transaction => 
        transaction.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        transaction.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        transaction.binId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        transaction.reference.toLowerCase().includes(searchQuery.toLowerCase()) ||
        transaction.paymentMethod?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return filtered;
  };

  const getTransactionIcon = (type) => {
    switch (type) {
      case 'payment':
        return 'payment';
      case 'collection':
        return 'delete';
      case 'refund':
        return 'undo';
      case 'penalty':
        return 'warning';
      case 'credit':
        return 'add_circle';
      default:
        return 'info';
    }
  };

  const getTransactionColor = (type, status) => {
    if (status === 'failed') return '#f44336';
    
    switch (type) {
      case 'payment':
        return '#4caf50';
      case 'collection':
        return '#2196f3';
      case 'refund':
        return '#ff9800';
      case 'penalty':
        return '#f44336';
      case 'credit':
        return '#9c27b0';
      default:
        return '#666';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return '#4caf50';
      case 'failed':
        return '#f44336';
      case 'pending':
        return '#ff9800';
      default:
        return '#666';
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatAmount = (amount, type) => {
    if (amount === 0) return '';
    const prefix = type === 'refund' || type === 'credit' ? '+' : type === 'penalty' ? '-' : '';
    return `${prefix}₵${amount.toFixed(2)}`;
  };

  const filteredTransactions = getFilteredTransactions();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => goBack()}
        >
          <Icon name="arrow-back" size={moderateScale(28)} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>Transactions</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.searchButton}
            onPress={() => setShowSearch(!showSearch)}
          >
            <Icon name="search" size={moderateScale(24)} color="#333" />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={onRefresh}
          >
            <Icon name="refresh" size={moderateScale(24)} color="#333" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      {showSearch && (
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Icon name="search" size={moderateScale(20)} color="#666" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search transactions..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                style={styles.clearSearchButton}
                onPress={() => setSearchQuery('')}
              >
                <Icon name="clear" size={moderateScale(20)} color="#666" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Scrollable Tabs */}
      <View style={styles.tabContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabScrollView}
          contentContainerStyle={styles.tabScrollContent}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const tabTransactions = tab.id === 'all' ? transactions : 
              transactions.filter(t => {
                switch (tab.id) {
                  case 'payments':
                    return t.type === 'payment';
                  case 'collections':
                    return t.type === 'collection';
                  case 'refunds':
                    return t.type === 'refund';
                  case 'penalties':
                    return t.type === 'penalty';
                  case 'credits':
                    return t.type === 'credit';
                  default:
                    return true;
                }
              });
            
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tab,
                  isActive && styles.activeTab,
                ]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Icon
                  name={tab.icon}
                  size={moderateScale(18)}
                  color={isActive ? '#fff' : '#666'}
                  style={styles.tabIcon}
                />
                <Text style={[
                  styles.tabText,
                  isActive && styles.activeTabText,
                ]}>
                  {tab.name}
                </Text>
                {tabTransactions.length > 0 && (
                  <View style={[
                    styles.tabBadge,
                    isActive && styles.activeTabBadge,
                  ]}>
                    <Text style={[
                      styles.tabBadgeText,
                      isActive && styles.activeTabBadgeText,
                    ]}>
                      {tabTransactions.length}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Transaction List */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#00c853']}
            tintColor={'#00c853'}
          />
        }
      >
        {filteredTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="receipt" size={moderateScale(80)} color="#ddd" />
            <Text style={styles.emptyText}>
              {searchQuery.trim() ? 'No transactions found' : 'No transactions found'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery.trim() 
                ? `No transactions match "${searchQuery}"`
                : activeTab === 'all' 
                  ? 'No transactions available' 
                  : `No ${activeTab} transactions found`
              }
            </Text>
          </View>
        ) : (
          filteredTransactions.map((transaction) => (
            <View key={transaction.id} style={styles.transactionCard}>
              <View style={styles.transactionHeader}>
                <View style={styles.transactionLeft}>
                  <View style={[
                    styles.transactionIcon,
                    { backgroundColor: getTransactionColor(transaction.type, transaction.status) + '20' }
                  ]}>
                    <Icon
                      name={getTransactionIcon(transaction.type)}
                      size={moderateScale(20)}
                      color={getTransactionColor(transaction.type, transaction.status)}
                    />
                  </View>
                  <View style={styles.transactionInfo}>
                    <Text style={styles.transactionDescription}>
                      {transaction.description}
                    </Text>
                    <View style={styles.transactionMeta}>
                      <Text style={styles.transactionBinId}>{transaction.binId}</Text>
                      <Text style={styles.transactionLocation}>{transaction.location}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.transactionRight}>
                  {transaction.amount > 0 && (
                    <Text style={[
                      styles.transactionAmount,
                      { color: getTransactionColor(transaction.type, transaction.status) }
                    ]}>
                      {formatAmount(transaction.amount, transaction.type)}
                    </Text>
                  )}
                  <View style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(transaction.status) }
                  ]}>
                    <Text style={styles.statusText}>{transaction.status}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.transactionDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Date:</Text>
                  <Text style={styles.detailValue}>
                    {formatDate(transaction.date)} at {transaction.time}
                  </Text>
                </View>
                
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Reference:</Text>
                  <Text style={styles.detailValue}>{transaction.reference}</Text>
                </View>
                
                {transaction.paymentMethod && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Payment Method:</Text>
                    <Text style={styles.detailValue}>{transaction.paymentMethod}</Text>
                  </View>
                )}
                
                {transaction.weight > 0 && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Weight:</Text>
                    <Text style={styles.detailValue}>{transaction.weight} kg</Text>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Clear All Button */}
      {transactions.length > 0 && (
        <View style={styles.clearAllContainer}>
          <TouchableOpacity
            style={styles.clearAllButton}
            onPress={clearAllTransactions}
          >
            <Icon name="delete-sweep" size={moderateScale(20)} color="#f44336" />
            <Text style={styles.clearAllText}>Clear All Transactions</Text>
          </TouchableOpacity>
        </View>
      )}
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
    justifyContent: 'space-between',
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(10),
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  backButton: {
    padding: scale(5),
  },
  title: {
    fontSize: moderateScale(24),
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchButton: {
    padding: scale(5),
    marginRight: scale(10),
  },
  refreshButton: {
    padding: scale(5),
  },
  searchContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(10),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: moderateScale(25),
    paddingHorizontal: scale(15),
    paddingVertical: verticalScale(10),
  },
  searchIcon: {
    marginRight: scale(10),
  },
  searchInput: {
    flex: 1,
    fontSize: moderateScale(16),
    color: '#333',
  },
  clearSearchButton: {
    padding: scale(5),
  },
  tabContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  tabScrollView: {
    paddingHorizontal: scale(10),
  },
  tabScrollContent: {
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(10),
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    marginRight: scale(8),
    borderRadius: moderateScale(20),
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  activeTab: {
    backgroundColor: '#00c853',
    borderColor: '#00c853',
  },
  tabIcon: {
    marginRight: scale(6),
  },
  tabText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#fff',
  },
  tabBadge: {
    backgroundColor: '#e9ecef',
    borderRadius: moderateScale(10),
    paddingHorizontal: scale(6),
    paddingVertical: verticalScale(2),
    marginLeft: scale(6),
    minWidth: moderateScale(20),
    alignItems: 'center',
  },
  activeTabBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  tabBadgeText: {
    fontSize: moderateScale(11),
    fontWeight: 'bold',
    color: '#666',
  },
  activeTabBadgeText: {
    color: '#fff',
  },
  content: {
    flex: 1,
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(10),
  },
  transactionCard: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(15),
    padding: scale(16),
    marginBottom: verticalScale(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: verticalScale(12),
  },
  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  transactionIcon: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: scale(12),
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  transactionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transactionBinId: {
    fontSize: moderateScale(12),
    color: '#666',
    marginRight: scale(8),
  },
  transactionLocation: {
    fontSize: moderateScale(12),
    color: '#666',
  },
  transactionRight: {
    alignItems: 'flex-end',
  },
  transactionAmount: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginBottom: verticalScale(4),
  },
  statusBadge: {
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  statusText: {
    fontSize: moderateScale(10),
    fontWeight: 'bold',
    color: '#fff',
    textTransform: 'uppercase',
  },
  transactionDetails: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: verticalScale(12),
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(6),
  },
  detailLabel: {
    fontSize: moderateScale(12),
    color: '#666',
  },
  detailValue: {
    fontSize: moderateScale(12),
    fontWeight: '600',
    color: '#333',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(100),
  },
  emptyText: {
    fontSize: moderateScale(18),
    color: '#666',
    textAlign: 'center',
    marginTop: verticalScale(20),
  },
  emptySubtext: {
    fontSize: moderateScale(14),
    color: '#999',
    textAlign: 'center',
    marginTop: verticalScale(10),
  },
  clearAllContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(15),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  clearAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#f44336',
    borderRadius: moderateScale(8),
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(20),
  },
  clearAllText: {
    fontSize: moderateScale(14),
    color: '#f44336',
    fontWeight: '600',
    marginLeft: scale(8),
  },
});

export default Transactions;