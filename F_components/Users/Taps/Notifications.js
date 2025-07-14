import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Switch,
  Dimensions,
  Alert,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width, height } = Dimensions.get('window');
const isLandscape = width > height;

const Notifications = ({ goBack }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState({
    pushNotifications: true,
    emailNotifications: true,
    smsNotifications: false,
    paymentReminders: true,
    collectionAlerts: true,
    promotionalOffers: false,
  });

  const [activeTab, setActiveTab] = useState('notifications');

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const mockNotifications = [
        {
          id: 1,
          title: 'Payment Due',
          message: 'Your payment for BIN001 is due in 2 days',
          type: 'payment',
          timestamp: '2025-07-25T14:30:00Z',
          read: false,
          priority: 'high',
        },
        {
          id: 2,
          title: 'Collection Completed',
          message: 'Waste collection completed for BIN002',
          type: 'collection',
          timestamp: '2025-07-25T09:15:00Z',
          read: true,
          priority: 'normal',
        },
        {
          id: 3,
          title: 'New Bin Registered',
          message: 'BIN005 has been successfully registered',
          type: 'system',
          timestamp: '2025-07-24T16:45:00Z',
          read: false,
          priority: 'normal',
        },
        {
          id: 4,
          title: 'Payment Successful',
          message: 'Payment of $25.50 processed successfully',
          type: 'payment',
          timestamp: '2025-07-24T11:20:00Z',
          read: true,
          priority: 'normal',
        },
        {
          id: 5,
          title: 'Overdue Payment',
          message: 'Payment for BIN003 is overdue. Please pay immediately',
          type: 'payment',
          timestamp: '2025-07-23T13:10:00Z',
          read: false,
          priority: 'urgent',
        },
        {
          id: 6,
          title: 'Scheduled Collection',
          message: 'Your bin will be collected tomorrow at 8:00 AM',
          type: 'collection',
          timestamp: '2025-07-23T18:00:00Z',
          read: true,
          priority: 'normal',
        },
      ];
      
      setNotifications(mockNotifications);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    setNotifications(prevNotifications =>
      prevNotifications.map(notification =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    );
  };

  const deleteNotification = async (id) => {
    Alert.alert(
      'Delete Notification',
      'Are you sure you want to delete this notification?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setNotifications(prevNotifications =>
              prevNotifications.filter(notification => notification.id !== id)
            );
          },
        },
      ]
    );
  };

  const markAllAsRead = async () => {
    setNotifications(prevNotifications =>
      prevNotifications.map(notification => ({ ...notification, read: true }))
    );
  };

  const clearAllNotifications = async () => {
    Alert.alert(
      'Clear All Notifications',
      'Are you sure you want to clear all notifications?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => setNotifications([]),
        },
      ]
    );
  };

  const updateSettings = async (setting, value) => {
    setSettings(prevSettings => ({
      ...prevSettings,
      [setting]: value,
    }));
    
    // Simulate API call to update settings
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      // Settings updated successfully
    } catch (error) {
      console.error('Failed to update settings:', error);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'payment': return 'payment';
      case 'collection': return 'delete';
      case 'system': return 'info';
      default: return 'notifications';
    }
  };

  const getNotificationColor = (type, priority) => {
    if (priority === 'urgent') return '#f44336';
    if (priority === 'high') return '#ff9800';
    
    switch (type) {
      case 'payment': return '#4caf50';
      case 'collection': return '#2196f3';
      case 'system': return '#9c27b0';
      default: return '#9e9e9e';
    }
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.abs(now - date) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const renderNotification = ({ item }) => (
    <TouchableOpacity
      style={[styles.notificationCard, !item.read && styles.unreadCard]}
      onPress={() => markAsRead(item.id)}
    >
      <View style={styles.notificationHeader}>
        <View style={styles.notificationLeft}>
          <View style={[
            styles.iconContainer,
            { backgroundColor: getNotificationColor(item.type, item.priority) }
          ]}>
            <Icon
              name={getNotificationIcon(item.type)}
              size={moderateScale(20)}
              color="#fff"
            />
          </View>
          <View style={styles.notificationContent}>
            <Text style={[styles.notificationTitle, !item.read && styles.unreadTitle]}>
              {item.title}
            </Text>
            <Text style={styles.notificationMessage}>{item.message}</Text>
            <Text style={styles.notificationTime}>{formatTimestamp(item.timestamp)}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => deleteNotification(item.id)}
        >
          <Icon name="close" size={moderateScale(20)} color="#999" />
        </TouchableOpacity>
      </View>
      {!item.read && <View style={styles.unreadDot} />}
    </TouchableOpacity>
  );

  const renderSettingsItem = ({ item }) => (
    <View style={styles.settingsItem}>
      <View style={styles.settingsContent}>
        <Text style={styles.settingsTitle}>{item.title}</Text>
        <Text style={styles.settingsDescription}>{item.description}</Text>
      </View>
      <Switch
        value={settings[item.key]}
        onValueChange={(value) => updateSettings(item.key, value)}
        trackColor={{ false: '#ccc', true: '#00c853' }}
        thumbColor={settings[item.key] ? '#fff' : '#f4f3f4'}
      />
    </View>
  );

  const settingsData = [
    {
      key: 'pushNotifications',
      title: 'Push Notifications',
      description: 'Receive notifications on your device',
    },
    {
      key: 'emailNotifications',
      title: 'Email Notifications',
      description: 'Receive notifications via email',
    },
    {
      key: 'smsNotifications',
      title: 'SMS Notifications',
      description: 'Receive notifications via SMS',
    },
    {
      key: 'paymentReminders',
      title: 'Payment Reminders',
      description: 'Get reminded about upcoming payments',
    },
    {
      key: 'collectionAlerts',
      title: 'Collection Alerts',
      description: 'Get notified about waste collections',
    },
    {
      key: 'promotionalOffers',
      title: 'Promotional Offers',
      description: 'Receive promotional offers and updates',
    },
  ];

  const unreadCount = notifications.filter(notification => !notification.read).length;

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#f5f5f5',
    },
    content: {
      flex: 1,
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(20),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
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
      backgroundColor: '#fff',
      borderRadius: moderateScale(25),
      padding: scale(4),
      marginBottom: verticalScale(20),
    },
    tabButton: {
      flex: 1,
      paddingVertical: verticalScale(10),
      paddingHorizontal: scale(15),
      borderRadius: moderateScale(20),
      alignItems: 'center',
    },
    tabButtonActive: {
      backgroundColor: '#00c853',
    },
    tabText: {
      fontSize: moderateScale(14),
      fontWeight: '600',
      color: '#666',
    },
    tabTextActive: {
      color: '#fff',
    },
    actionButtons: {
      flexDirection: isLandscape ? 'row' : 'column',
      gap: scale(10),
      marginBottom: verticalScale(20),
    },
    actionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#fff',
      paddingVertical: verticalScale(12),
      paddingHorizontal: scale(20),
      borderRadius: moderateScale(10),
      flex: isLandscape ? 1 : 0,
    },
    actionButtonText: {
      marginLeft: scale(8),
      fontSize: moderateScale(14),
      fontWeight: '600',
      color: '#333',
    },
    notificationCard: {
      backgroundColor: '#fff',
      borderRadius: moderateScale(15),
      padding: scale(15),
      marginBottom: verticalScale(12),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
      position: 'relative',
    },
    unreadCard: {
      borderLeftWidth: 4,
      borderLeftColor: '#00c853',
    },
    notificationHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    notificationLeft: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      flex: 1,
    },
    iconContainer: {
      width: scale(40),
      height: scale(40),
      borderRadius: scale(20),
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: scale(12),
    },
    notificationContent: {
      flex: 1,
    },
    notificationTitle: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: '#333',
      marginBottom: verticalScale(4),
    },
    unreadTitle: {
      fontWeight: 'bold',
    },
    notificationMessage: {
      fontSize: moderateScale(14),
      color: '#666',
      marginBottom: verticalScale(4),
      lineHeight: moderateScale(20),
    },
    notificationTime: {
      fontSize: moderateScale(12),
      color: '#999',
    },
    deleteButton: {
      padding: scale(4),
    },
    unreadDot: {
      position: 'absolute',
      top: scale(10),
      right: scale(10),
      width: scale(8),
      height: scale(8),
      borderRadius: scale(4),
      backgroundColor: '#00c853',
    },
    settingsItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#fff',
      padding: scale(20),
      borderRadius: moderateScale(15),
      marginBottom: verticalScale(12),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    settingsContent: {
      flex: 1,
    },
    settingsTitle: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: '#333',
      marginBottom: verticalScale(4),
    },
    settingsDescription: {
      fontSize: moderateScale(14),
      color: '#666',
    },
    emptyState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: verticalScale(50),
    },
    emptyText: {
      fontSize: moderateScale(18),
      color: '#666',
      textAlign: 'center',
      marginTop: verticalScale(20),
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => goBack()}
          >
            <Icon name="arrow-back" size={moderateScale(28)} color="#333" />
          </TouchableOpacity>
          <Text style={styles.title}>Notifications</Text>
        </View>

        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'notifications' && styles.tabButtonActive]}
            onPress={() => setActiveTab('notifications')}
          >
            <Text style={[styles.tabText, activeTab === 'notifications' && styles.tabTextActive]}>
              Notifications {unreadCount > 0 && `(${unreadCount})`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'settings' && styles.tabButtonActive]}
            onPress={() => setActiveTab('settings')}
          >
            <Text style={[styles.tabText, activeTab === 'settings' && styles.tabTextActive]}>
              Settings
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'notifications' ? (
          <>
            {notifications.length > 0 && (
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={markAllAsRead}
                >
                  <Icon name="done-all" size={moderateScale(20)} color="#333" />
                  <Text style={styles.actionButtonText}>Mark All Read</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={clearAllNotifications}
                >
                  <Icon name="clear-all" size={moderateScale(20)} color="#333" />
                  <Text style={styles.actionButtonText}>Clear All</Text>
                </TouchableOpacity>
              </View>
            )}

            <FlatList
              data={notifications}
              renderItem={renderNotification}
              keyExtractor={(item) => item.id.toString()}
              showsVerticalScrollIndicator={false}
              refreshing={loading}
              onRefresh={fetchNotifications}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Icon name="notifications-off" size={moderateScale(80)} color="#ccc" />
                  <Text style={styles.emptyText}>No notifications yet</Text>
                </View>
              }
            />
          </>
        ) : (
          <FlatList
            data={settingsData}
            renderItem={renderSettingsItem}
            keyExtractor={(item) => item.key}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
};

export default Notifications;