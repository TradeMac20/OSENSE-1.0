import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Dimensions,
  Modal,
  RefreshControl,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');
const isLandscape = width > height;

const PayBill = ({ goBack }) => {
  const [bills, setBills] = useState([]);
  const [selectedBill, setSelectedBill] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  useEffect(() => {
    fetchBills();
  }, []);

  const fetchBills = async () => {
    setLoading(true);
    try {
      // Try to load bills from AsyncStorage first
      const storedBills = await AsyncStorage.getItem('bills');
      
      if (storedBills) {
        const parsedBills = JSON.parse(storedBills);
        // Filter out paid bills to show only pending/overdue
        const unpaidBills = parsedBills.filter(bill => bill.status !== 'paid');
        setBills(unpaidBills);
      } else {
        // If no stored bills, create mock data
        const mockBills = [
          {
            id: 1,
            binId: 'OSN-001',
            location: 'Ashaiman',
            weight: 2.125, // kg
            amount: 25.50, 
            dueDate: '2025-08-15',
            status: 'pending',
            collectionDate: '2025-07-20',
          },
          {
            id: 2,
            binId: 'OSN-002',
            location: 'Conti supermarket',
            weight: 1.563, // kg
            amount: 18.76, 
            dueDate: '2025-08-18',
            status: 'pending',
            collectionDate: '2025-07-22',
          },
          {
            id: 3,
            binId: 'OSN-003',
            location: 'Ayeduase',
            weight: 2.667, // kg
            amount: 32.00, 
            dueDate: '2025-08-20',
            status: 'overdue',
            collectionDate: '2025-07-18',
          },
          {
            id: 4,
            binId: 'OSN-004',
            location: 'Tech Junction',
            weight: 3.250, // kg
            amount: 39.00, 
            dueDate: '2025-08-22',
            status: 'pending',
            collectionDate: '2025-07-25',
          },
          {
            id: 5,
            binId: 'OSN-005',
            location: 'KNUST Campus',
            weight: 1.875, // kg
            amount: 22.50, 
            dueDate: '2025-08-25',
            status: 'pending',
            collectionDate: '2025-07-26',
          },
          {
            id: 6,
            binId: 'OSN-006',
            location: 'Maxmart',
            weight: 2.950, // kg
            amount: 35.40, 
            dueDate: '2025-08-28',
            status: 'overdue',
            collectionDate: '2025-07-15',
          },
        ];
        
        setBills(mockBills);
        await AsyncStorage.setItem('bills', JSON.stringify(mockBills));
      }
    } catch (error) {
      console.error('Error fetching bills:', error);
      Alert.alert('Error', 'Failed to fetch bills');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBills();
    setRefreshing(false);
  };

  const handlePayBill = async (bill) => {
    setSelectedBill(bill);
    setShowPaymentModal(true);
  };

  const addTransactionToStorage = async (transaction) => {
    try {
      const storedTransactions = await AsyncStorage.getItem('transactions');
      let transactions = storedTransactions ? JSON.parse(storedTransactions) : [];
      
      // Add new transaction to the beginning of the array
      transactions.unshift(transaction);
      
      await AsyncStorage.setItem('transactions', JSON.stringify(transactions));
    } catch (error) {
      console.error('Error saving transaction:', error);
    }
  };

  const processPayment = async () => {
    if (!selectedBill) return;

    setLoading(true);
    try {
      // Simulate payment processing
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Get all bills from storage (including paid ones)
      const storedBills = await AsyncStorage.getItem('bills');
      const allBills = storedBills ? JSON.parse(storedBills) : [];
      
      // Update bill status to paid
      const updatedAllBills = allBills.map(bill => 
        bill.id === selectedBill.id 
          ? { ...bill, status: 'paid', paidDate: new Date().toISOString().split('T')[0] }
          : bill
      );
      
      // Save all bills back to storage
      await AsyncStorage.setItem('bills', JSON.stringify(updatedAllBills));
      
      // Remove the paid bill from the current display list
      const updatedDisplayBills = bills.filter(bill => bill.id !== selectedBill.id);
      setBills(updatedDisplayBills);
      
      // Create transaction record
      const now = new Date();
      const transaction = {
        id: Date.now(), // Simple ID generation
        type: 'payment',
        binId: selectedBill.binId,
        amount: selectedBill.amount,
        date: now.toISOString().split('T')[0], // YYYY-MM-DD format
        time: now.toLocaleTimeString('en-US', { 
          hour12: false, 
          hour: '2-digit', 
          minute: '2-digit' 
        }),
        status: 'completed',
        paymentMethod: getPaymentMethodName(paymentMethod),
        reference: `TXN${Date.now()}`,
        description: `Waste collection payment for ${selectedBill.location}`,
        location: selectedBill.location,
        weight: selectedBill.weight,
      };
      
      await addTransactionToStorage(transaction);
      
      // Close modal and reset selection
      setShowPaymentModal(false);
      setSelectedBill(null);
      setPaymentMethod('card'); // Reset payment method
      
      Alert.alert(
        'Payment Successful',
        `Payment of ₵${selectedBill.amount.toFixed(2)} processed successfully!\n\nTransaction ID: ${transaction.reference}`,
        [
          {
            text: 'OK',
            onPress: () => {
              // Optional: Show success animation or navigate somewhere
            }
          }
        ]
      );
    } catch (error) {
      console.error('Payment error:', error);
      Alert.alert('Error', 'Payment failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getPaymentMethodName = (methodId) => {
    const methods = {
      'card': 'Credit/Debit Card',
      'mobile': 'Mobile Money',
      'bank': 'Bank Transfer',
    };
    return methods[methodId] || 'Unknown';
  };

  const getBillStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ff9800';
      case 'overdue': return '#f44336';
      case 'paid': return '#4caf50';
      default: return '#999';
    }
  };

  const getBillStatusIcon = (status) => {
    switch (status) {
      case 'pending': return 'schedule';
      case 'overdue': return 'warning';
      case 'paid': return 'check-circle';
      default: return 'info';
    }
  };

  const calculateDaysUntilDue = (dueDate) => {
    const today = new Date();
    const due = new Date(dueDate);
    const timeDiff = due.getTime() - today.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
    return daysDiff;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getTotalAmount = () => {
    return bills.reduce((total, bill) => total + bill.amount, 0);
  };

  const paymentMethods = [
    { id: 'card', name: 'Credit/Debit Card', icon: 'credit-card' },
    { id: 'mobile', name: 'Mobile Money', icon: 'phone-android' },
    { id: 'bank', name: 'Bank Transfer', icon: 'account-balance' },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => goBack()}
        >
          <Icon name="arrow-back" size={moderateScale(28)} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>Pay Bills</Text>
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={onRefresh}
        >
          <Icon name="refresh" size={moderateScale(24)} color="#333" />
        </TouchableOpacity>
      </View>

      {/* Summary Card */}
      {bills.length > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Bills:</Text>
            <Text style={styles.summaryValue}>{bills.length}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Amount:</Text>
            <Text style={styles.summaryAmount}>₵{getTotalAmount().toFixed(2)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Overdue Bills:</Text>
            <Text style={[styles.summaryValue, { color: '#f44336' }]}>
              {bills.filter(bill => bill.status === 'overdue').length}
            </Text>
          </View>
        </View>
      )}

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
        {bills.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="receipt" size={moderateScale(80)} color="#ddd" />
            <Text style={styles.emptyText}>No pending bills</Text>
            <Text style={styles.emptySubtext}>All bills have been paid!</Text>
          </View>
        ) : (
          bills.map((bill) => {
            const daysUntilDue = calculateDaysUntilDue(bill.dueDate);
            const isOverdue = daysUntilDue < 0;
            
            return (
              <View key={bill.id} style={styles.billCard}>
                <View style={styles.billHeader}>
                  <View style={styles.billHeaderLeft}>
                    <Text style={styles.binId}>{bill.binId}</Text>
                    <Text style={styles.location}>{bill.location}</Text>
                  </View>
                  <View style={styles.billHeaderRight}>
                    <View style={[styles.statusBadge, { backgroundColor: getBillStatusColor(bill.status) }]}>
                      <Icon 
                        name={getBillStatusIcon(bill.status)} 
                        size={moderateScale(12)} 
                        color="#fff" 
                        style={{ marginRight: scale(4) }}
                      />
                      <Text style={styles.statusText}>{bill.status}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.billBody}>
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Collection Date:</Text>
                    <Text style={styles.detailValue}>{formatDate(bill.collectionDate)}</Text>
                  </View>
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Due Date:</Text>
                    <Text style={[
                      styles.detailValue,
                      isOverdue && { color: '#f44336' }
                    ]}>
                      {formatDate(bill.dueDate)}
                      {isOverdue && ` (${Math.abs(daysUntilDue)} days overdue)`}
                      {!isOverdue && daysUntilDue <= 7 && ` (${daysUntilDue} days left)`}
                    </Text>
                  </View>
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Weight:</Text>
                    <Text style={styles.detailValue}>{bill.weight} kg</Text>
                  </View>
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Rate:</Text>
                    <Text style={styles.detailValue}>₵12.00 per kg</Text>
                  </View>
                  
                  <View style={styles.divider} />
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Amount:</Text>
                    <Text style={styles.amount}>₵{bill.amount.toFixed(2)}</Text>
                  </View>
                </View>
                
                <TouchableOpacity
                  style={[
                    styles.payButton,
                    loading && styles.payButtonDisabled,
                    isOverdue && styles.payButtonOverdue
                  ]}
                  onPress={() => handlePayBill(bill)}
                  disabled={loading}
                >
                  <Icon 
                    name={isOverdue ? "priority-high" : "payment"} 
                    size={moderateScale(20)} 
                    color="#fff" 
                    style={{ marginRight: scale(8) }}
                  />
                  <Text style={styles.payButtonText}>
                    {loading ? 'Processing...' : isOverdue ? 'Pay Overdue Bill' : 'Pay Now'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Payment Modal */}
      <Modal
        visible={showPaymentModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Payment Details</Text>
              <TouchableOpacity
                onPress={() => setShowPaymentModal(false)}
                style={styles.closeButton}
              >
                <Icon name="close" size={moderateScale(24)} color="#666" />
              </TouchableOpacity>
            </View>
            
            {selectedBill && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.paymentSummary}>
                  <View style={styles.paymentIcon}>
                    <Icon name="receipt" size={moderateScale(30)} color="#00c853" />
                  </View>
                  <Text style={styles.paymentBinId}>{selectedBill.binId}</Text>
                  <Text style={styles.paymentLocation}>{selectedBill.location}</Text>
                </View>

                <View style={styles.paymentDetails}>
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Collection Date:</Text>
                    <Text style={styles.detailValue}>{formatDate(selectedBill.collectionDate)}</Text>
                  </View>
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Due Date:</Text>
                    <Text style={styles.detailValue}>{formatDate(selectedBill.dueDate)}</Text>
                  </View>
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Weight:</Text>
                    <Text style={styles.detailValue}>{selectedBill.weight} kg</Text>
                  </View>
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Rate:</Text>
                    <Text style={styles.detailValue}>₵12.00 per kg</Text>
                  </View>
                  
                  <View style={styles.divider} />
                  
                  <View style={styles.billDetail}>
                    <Text style={styles.detailLabel}>Amount to Pay:</Text>
                    <Text style={styles.amount}>₵{selectedBill.amount.toFixed(2)}</Text>
                  </View>
                </View>
                
                <View style={styles.paymentMethodContainer}>
                  <Text style={styles.paymentMethodLabel}>Payment Method:</Text>
                  {paymentMethods.map((method) => (
                    <TouchableOpacity
                      key={method.id}
                      style={[
                        styles.paymentMethod,
                        paymentMethod === method.id && styles.paymentMethodSelected,
                      ]}
                      onPress={() => setPaymentMethod(method.id)}
                    >
                      <Icon
                        name={method.icon}
                        size={moderateScale(20)}
                        color={paymentMethod === method.id ? '#fff' : '#666'}
                        style={{ marginRight: scale(10) }}
                      />
                      <Text style={[
                        styles.paymentMethodText,
                        paymentMethod === method.id && styles.paymentMethodTextSelected,
                      ]}>
                        {method.name}
                      </Text>
                      <Icon
                        name={paymentMethod === method.id ? 'radio-button-checked' : 'radio-button-unchecked'}
                        size={moderateScale(20)}
                        color={paymentMethod === method.id ? '#fff' : '#666'}
                        style={{ marginLeft: 'auto' }}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setShowPaymentModal(false)}
                  >
                    <Text style={[styles.modalButtonText, styles.cancelButtonText]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.confirmButton]}
                    onPress={processPayment}
                    disabled={loading}
                  >
                    <Text style={[styles.modalButtonText, styles.confirmButtonText]}>
                      {loading ? 'Processing...' : 'Confirm Payment'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
  refreshButton: {
    padding: scale(5),
  },
  summaryCard: {
    backgroundColor: '#fff',
    margin: scale(20),
    borderRadius: moderateScale(15),
    padding: scale(20),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  summaryLabel: {
    fontSize: moderateScale(14),
    color: '#666',
  },
  summaryValue: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
  },
  summaryAmount: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#00c853',
  },
  content: {
    flex: 1,
    paddingHorizontal: scale(20),
  },
  billCard: {
    backgroundColor: '#fff',
    borderRadius: moderateScale(15),
    padding: scale(20),
    marginBottom: verticalScale(15),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  billHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: verticalScale(15),
  },
  billHeaderLeft: {
    flex: 1,
  },
  billHeaderRight: {
    alignItems: 'flex-end',
  },
  binId: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  location: {
    fontSize: moderateScale(14),
    color: '#666',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(15),
  },
  statusText: {
    color: '#fff',
    fontSize: moderateScale(10),
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  billBody: {
    marginBottom: verticalScale(15),
  },
  billDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  detailLabel: {
    fontSize: moderateScale(14),
    color: '#666',
    flex: 1,
  },
  detailValue: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    flex: 1,
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginVertical: verticalScale(10),
  },
  amount: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#00c853',
    textAlign: 'right',
    flex: 1,
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00c853',
    paddingVertical: verticalScale(15),
    borderRadius: moderateScale(10),
  },
  payButtonOverdue: {
    backgroundColor: '#f44336',
  },
  payButtonText: {
    color: '#fff',
    fontSize: moderateScale(16),
    fontWeight: 'bold',
  },
  payButtonDisabled: {
    backgroundColor: '#ccc',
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: moderateScale(20),
    borderTopRightRadius: moderateScale(20),
    maxHeight: '90%',
    minHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: scale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: scale(5),
  },
  paymentSummary: {
    alignItems: 'center',
    padding: scale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  paymentIcon: {
    width: moderateScale(60),
    height: moderateScale(60),
    borderRadius: moderateScale(30),
    backgroundColor: '#f0f9ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(10),
  },
  paymentBinId: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  paymentLocation: {
    fontSize: moderateScale(14),
    color: '#666',
  },
  paymentDetails: {
    padding: scale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  paymentMethodContainer: {
    padding: scale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  paymentMethodLabel: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(15),
  },
  paymentMethod: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(15),
    paddingHorizontal: scale(15),
    borderRadius: moderateScale(10),
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: verticalScale(10),
  },
  paymentMethodSelected: {
    backgroundColor: '#00c853',
    borderColor: '#00c853',
  },
  paymentMethodText: {
    fontSize: moderateScale(16),
    color: '#333',
  },
  paymentMethodTextSelected: {
    color: '#fff',
  },
  modalButtons: {
    flexDirection: 'row',
    padding: scale(20),
    gap: scale(10),
  },
  modalButton: {
    flex: 1,
    paddingVertical: verticalScale(15),
    paddingHorizontal: scale(20),
    borderRadius: moderateScale(10),
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  confirmButton: {
    backgroundColor: '#00c853',
  },
  modalButtonText: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
  },
  cancelButtonText: {
    color: '#333',
  },
  confirmButtonText: {
    color: '#fff',
  },
});

export default PayBill;