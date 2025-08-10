// NotificationsPage.js
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Switch,
  Dimensions,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');
const isLandscape = width > height;

const NotificationsPage = ({ goBack, binNotifications = [], schedulingMessages = [], onClearNotifications, onClearSchedulingMessages, onMarkAsRead, onMarkSchedulingAsRead }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true); // Start with loading true
  const [initialized, setInitialized] = useState(false);
  const [settings, setSettings] = useState({
    pushNotifications: true,
    emailNotifications: true,
    smsNotifications: false,
    paymentReminders: true,
    collectionAlerts: true,
    promotionalOffers: false,
    binFullAlerts: true,
  });

  const [activeTab, setActiveTab] = useState('notifications');
  const [scheduleNotifications, setScheduleNotifications] = useState([]);
  const [processedMessageIds, setProcessedMessageIds] = useState(new Set());
  
  const SETTINGS_STORAGE_KEY = '@notification_settings';
  const NOTIFICATIONS_STORAGE_KEY = '@notifications_data';
  const NOTIFICATION_STATES_KEY = '@notification_states';
  const SCHEDULING_MESSAGES_STORAGE_KEY = '@scheduling_messages_data';

  // Initialize component - load settings and notifications
  useEffect(() => {
    const initializeComponent = async () => {
      try {
        setLoading(true);
        await Promise.all([
          loadSettings(),
          loadNotificationsFromStorage(),
          loadSchedulingMessagesFromStorage() // Add this
        ]);
        setInitialized(true);
      } catch (error) {
        console.error('Error initializing component:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeComponent();
  }, []);

  // Handle binNotifications changes after initialization
  useEffect(() => {
    if (initialized) {
      fetchNotifications();
    }
  }, [binNotifications, initialized]);

  //Handle schedule notifications after init
  useEffect(() => {
    if (initialized) {
      fetchSchedulingMessages();
    }
  }, [schedulingMessages, initialized]);

  // Load settings from AsyncStorage
  const loadSettings = useCallback(async () => {
    try {
      const storedSettings = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (storedSettings) {
        setSettings(JSON.parse(storedSettings));
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  }, []);

  // Save settings to AsyncStorage
  const saveSettings = useCallback(async (newSettings) => {
    try {
      await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
    } catch (error) {
      console.error('Error saving notification settings:', error);
    }
  }, []);

  // Load notifications from AsyncStorage
  const loadNotificationsFromStorage = useCallback(async () => {
    try {
      const [storedNotifications, storedStates] = await Promise.all([
        AsyncStorage.getItem(NOTIFICATIONS_STORAGE_KEY),
        AsyncStorage.getItem(NOTIFICATION_STATES_KEY)
      ]);

      if (storedNotifications) {
        const parsedNotifications = JSON.parse(storedNotifications);
        const parsedStates = storedStates ? JSON.parse(storedStates) : {};

        // Apply saved states (read/deleted status)
        const notificationsWithStates = parsedNotifications
          .filter(notif => !parsedStates[notif.id]?.deleted)
          .map(notif => ({
            ...notif,
            read: parsedStates[notif.id]?.read ?? notif.read
          }));

        setNotifications(notificationsWithStates);
      }
    } catch (error) {
      console.error('Error loading notifications from storage:', error);
    }
  }, []);

  // Load scheduling messages from AsyncStorage
  const loadSchedulingMessagesFromStorage = useCallback(async () => {
    try {
      const [storedMessages, storedStates] = await Promise.all([
        AsyncStorage.getItem(SCHEDULING_MESSAGES_STORAGE_KEY),
        AsyncStorage.getItem(NOTIFICATION_STATES_KEY)
      ]);

      if (storedMessages) {
        const parsedMessages = JSON.parse(storedMessages);
        const parsedStates = storedStates ? JSON.parse(storedStates) : {};

        // Apply saved states (read/deleted status)
        const messagesWithStates = parsedMessages
          .filter(msg => !parsedStates[msg.id]?.deleted)
          .map(msg => ({
            ...msg,
            read: parsedStates[msg.id]?.read ?? msg.read
          }));

        setScheduleNotifications(messagesWithStates);
      }
    } catch (error) {
      console.error('Error loading scheduling messages from storage:', error);
    }
  }, []);

  // Save scheduling messages to AsyncStorage
  const saveSchedulingMessagesToStorage = useCallback(async (messagesToSave) => {
    try {
      await AsyncStorage.setItem(SCHEDULING_MESSAGES_STORAGE_KEY, JSON.stringify(messagesToSave));
    } catch (error) {
      console.error('Error saving scheduling messages to storage:', error);
    }
  }, []);

  const fetchSchedulingMessages = useCallback(async () => {
    if (!initialized) return;
    
    try {
      // Get existing states
      const storedStates = await AsyncStorage.getItem(NOTIFICATION_STATES_KEY);
      const parsedStates = storedStates ? JSON.parse(storedStates) : {};
      
      // Format scheduling messages
      const formattedSchedulingMessages = schedulingMessages.map(msg => ({
        id: msg.id.toString().startsWith('schedule_') ? msg.id : `schedule_${msg.id}`,
        title: msg.title,
        message: msg.message || msg.body,
        type: msg.type || 'scheduling',
        timestamp: msg.timestamp,
        read: msg.read || false,
        priority: msg.priority || 'normal',
        scheduleId: msg.scheduleId,
        binIds: msg.binIds || [],
      }));

      // Apply stored states and filter out deleted messages
      const messagesWithStates = formattedSchedulingMessages
        .filter(msg => !parsedStates[msg.id]?.deleted)
        .map(msg => ({
          ...msg,
          read: parsedStates[msg.id]?.read ?? msg.read
        }))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      
      setScheduleNotifications(messagesWithStates);
      
      // Save to storage
      await saveSchedulingMessagesToStorage(formattedSchedulingMessages);
    } catch (error) {
      console.error('Failed to fetch scheduling messages:', error);
    }
  }, [schedulingMessages, initialized, saveSchedulingMessagesToStorage]);

  // Save notifications to AsyncStorage
  const saveNotificationsToStorage = useCallback(async (notificationsToSave) => {
    try {
      await AsyncStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notificationsToSave));
    } catch (error) {
      console.error('Error saving notifications to storage:', error);
    }
  }, []);

  // Save notification states (read/deleted) to AsyncStorage
  const saveNotificationStates = useCallback(async (states) => {
    try {
      const existingStates = await AsyncStorage.getItem(NOTIFICATION_STATES_KEY);
      const parsedStates = existingStates ? JSON.parse(existingStates) : {};
      const updatedStates = { ...parsedStates, ...states };
      await AsyncStorage.setItem(NOTIFICATION_STATES_KEY, JSON.stringify(updatedStates));
    } catch (error) {
      console.error('Error saving notification states:', error);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!initialized) return; // Don't fetch if not initialized
    
    try {
      // Get existing notification states
      const storedStates = await AsyncStorage.getItem(NOTIFICATION_STATES_KEY);
      const parsedStates = storedStates ? JSON.parse(storedStates) : {};
      
      // Mock API delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const mockNotifications = [
        {
          id: 1,
          title: 'Payment Due',
          message: 'Your payment for OSN-001 is due in 2 days',
          type: 'payment',
          timestamp: '2025-07-25T14:30:00Z',
          read: false,
          priority: 'high',
        },
        {
          id: 2,
          title: 'Collection Completed',
          message: 'Waste collection completed for OSN-002',
          type: 'collection',
          timestamp: '2025-07-25T09:15:00Z',
          read: true,
          priority: 'normal',
        },
        {
          id: 3,
          title: 'New Bin Registered',
          message: 'OSN-005 has been successfully registered',
          type: 'system',
          timestamp: '2025-07-24T16:45:00Z',
          read: false,
          priority: 'normal',
        },
        {
          id: 4,
          title: 'Payment Successful',
          message: 'Payment of GHs25.50 processed successfully',
          type: 'payment',
          timestamp: '2025-07-24T11:20:00Z',
          read: true,
          priority: 'normal',
        },
        {
          id: 5,
          title: 'Overdue Payment',
          message: 'Payment for OSN-003 is overdue. Please pay immediately',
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
      
      // Format bin notifications
      const formattedBinNotifications = binNotifications.map(notif => ({
        id: notif.id.toString().startsWith('bin_') ? notif.id : `bin_${notif.id}`,
        title: notif.title,
        message: notif.message || notif.body,
        type: notif.type || 'bin_alert',
        timestamp: notif.timestamp,
        read: notif.read || false,
        priority: notif.priority || 'high',
        binId: notif.binId,
      }));

      // Combine notifications and apply stored states
      const combinedNotifications = [...formattedBinNotifications, ...mockNotifications];
      
      // Apply stored states and filter out deleted notifications
      const notificationsWithStates = combinedNotifications
        .filter(notif => !parsedStates[notif.id]?.deleted)
        .map(notif => ({
          ...notif,
          read: parsedStates[notif.id]?.read ?? notif.read
        }))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      
      setNotifications(notificationsWithStates);
      
      // Save the base notifications (without states) to AsyncStorage
      await saveNotificationsToStorage(combinedNotifications);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      Alert.alert('Error', 'Failed to load notifications. Please try again.');
    }
  }, [binNotifications, initialized, saveNotificationsToStorage]);

const markAsRead = useCallback(async (id) => {
  // Check if it's a scheduling message
  const isSchedulingMessage = id.toString().startsWith('schedule_');
  
  if (isSchedulingMessage) {
    // Update scheduling messages
    setScheduleNotifications(prevMessages =>
      prevMessages.map(message =>
        message.id === id
          ? { ...message, read: true }
          : message
      )
    );
    
    // If there's a callback for scheduling messages
    if (onMarkSchedulingAsRead) {
      const originalId = id.toString().replace('schedule_', '');
      onMarkSchedulingAsRead(originalId);
    }
  } else {
    // Update regular notifications
    setNotifications(prevNotifications =>
      prevNotifications.map(notification =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    );

    // If it's a bin notification, also mark it as read in the parent component
    if (id.toString().startsWith('bin_') && onMarkAsRead) {
      const originalId = id.toString().replace('bin_', '');
      onMarkAsRead(originalId);
    }
  }

  // Save read state to AsyncStorage
  await saveNotificationStates({ [id]: { read: true } });
  }, [onMarkAsRead, onMarkSchedulingAsRead, saveNotificationStates]);

const deleteNotification = useCallback((id) => {
  Alert.alert(
    'Delete Notification',
    'Are you sure you want to delete this notification?',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const isSchedulingMessage = id.toString().startsWith('schedule_');
          
          if (isSchedulingMessage) {
            // Update scheduling messages
            setScheduleNotifications(prevMessages =>
              prevMessages.filter(message => message.id !== id)
            );
          } else {
            // Update regular notifications
            setNotifications(prevNotifications =>
              prevNotifications.filter(notification => notification.id !== id)
            );
          }
          
          // Save deleted state to AsyncStorage
          await saveNotificationStates({ [id]: { deleted: true } });
          },
        },
      ]
    );
  }, [saveNotificationStates]);

  const markAllAsRead = useCallback(async () => {
    const updates = {};
    
    // Handle regular notifications
    notifications.forEach(notification => {
      if (!notification.read) {
        updates[notification.id] = { read: true };
      }
    });
    
    // Handle scheduling messages
    scheduleNotifications.forEach(message => {
      if (!message.read) {
        updates[message.id] = { read: true };
      }
    });

    // Update local states
    setNotifications(prevNotifications =>
      prevNotifications.map(notification => ({ ...notification, read: true }))
    );
    
    setScheduleNotifications(prevMessages =>
      prevMessages.map(message => ({ ...message, read: true }))
    );

    // Save all read states to AsyncStorage
    if (Object.keys(updates).length > 0) {
      await saveNotificationStates(updates);
    }
  }, [notifications, scheduleNotifications, saveNotificationStates]);

  const clearAllNotifications = useCallback(() => {
    Alert.alert(
      'Clear All Notifications',
      'Are you sure you want to clear all notifications and scheduling messages?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            const updates = {};
            
            // Mark all notifications as deleted
            notifications.forEach(notification => {
              updates[notification.id] = { deleted: true };
            });
            
            // Mark all scheduling messages as deleted
            scheduleNotifications.forEach(message => {
              updates[message.id] = { deleted: true };
            });

            // Update local states
            setNotifications([]);
            setScheduleNotifications([]);
            
            // Save all deleted states to AsyncStorage
            await saveNotificationStates(updates);
            
            // Call parent callbacks
            if (onClearNotifications) {
              onClearNotifications();
            }
            if (onClearSchedulingMessages) {
              onClearSchedulingMessages();
            }
          },
        },
      ]
    );
  }, [notifications, scheduleNotifications, onClearNotifications, onClearSchedulingMessages, saveNotificationStates]);


  const combinedNotifications = useMemo(() => {
    return [...notifications, ...scheduleNotifications]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [notifications, scheduleNotifications]);

  const updateSettings = useCallback(async (setting, value) => {
    const newSettings = {
      ...settings,
      [setting]: value,
    };
    
    setSettings(newSettings);
    await saveSettings(newSettings);
  }, [settings, saveSettings]);

  const getNotificationIcon = useCallback((type) => {
    switch (type) {
      case 'payment': return 'payment';
      case 'collection': return 'delete';
      case 'system': return 'info';
      case 'bin_alert': return 'warning';
      case 'scheduling': return 'schedule'; // Add this line
      default: return 'notifications';
    }
  }, []);

  const getNotificationColor = useCallback((type, priority) => {
    if (priority === 'urgent') return '#f44336';
    if (priority === 'high') return '#ff9800';
    
    switch (type) {
      case 'payment': return '#4caf50';
      case 'collection': return '#2196f3';
      case 'system': return '#9c27b0';
      case 'bin_alert': return '#ff5722';
      case 'scheduling': return '#00c853'; // Add this line
      default: return '#9e9e9e';
    }
  }, []);

  const formatTimestamp = useCallback((timestamp) => {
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
  }, []);

  const renderNotification = useCallback(({ item }) => (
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
            {item.type === 'bin_alert' && item.binId && (
              <Text style={styles.binId}>Bin ID: {item.binId}</Text>
            )}
            {item.type === 'scheduling' && item.scheduleId && (
              <Text style={styles.scheduleId}>Schedule: {item.scheduleId}</Text>
            )}
            {item.type === 'scheduling' && item.binIds && item.binIds.length > 0 && (
              <Text style={styles.binIds}>
                Bins: {item.binIds.slice(0, 3).join(', ')}
                {item.binIds.length > 3 && ` +${item.binIds.length - 3} more`}
              </Text>
            )}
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
  ), [markAsRead, deleteNotification, getNotificationColor, getNotificationIcon, formatTimestamp]);

  const renderSettingsItem = useCallback(({ item }) => (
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
  ), [settings, updateSettings]);

  const settingsData = useMemo(() => [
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
      key: 'binFullAlerts',
      title: 'Bin Full Alerts',
      description: 'Get notified when bins are full',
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
  ], []);

  const unreadCount = useMemo(() => {
    const regularUnread = notifications.filter(notification => !notification.read).length;
    const schedulingUnread = scheduleNotifications.filter(message => !message.read).length;
    return regularUnread + schedulingUnread;
  }, [notifications.length, scheduleNotifications.length]);

  const schedulingAlertCount = useMemo(() => 
    scheduleNotifications.filter(message => !message.read).length, 
    [scheduleNotifications]
  );
  
  const binAlertCount = useMemo(() => 
    notifications.filter(notification => notification.type === 'bin_alert' && !notification.read).length, 
    [notifications]
  );

  const handleRefresh = useCallback(() => {
    if (!loading && initialized) {
      fetchNotifications();
    }
  }, [fetchNotifications, loading, initialized]);

  const renderEmptyState = useCallback(() => (
    <View style={styles.emptyState}>
      <Icon name="notifications-off" size={moderateScale(80)} color="#ccc" />
      <Text style={styles.emptyText}>No notifications yet</Text>
    </View>
  ), []);

  const renderLoadingState = useCallback(() => (
    <View style={styles.loadingState}>
      <ActivityIndicator size="large" color="#00c853" />
      <Text style={styles.loadingText}>Loading notifications...</Text>
    </View>
  ), []);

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
              {binAlertCount > 0 && (
                <Text style={{ color: activeTab === 'notifications' ? '#fff' : '#ff5722' }}>
                  {` 🗑️${binAlertCount}`}
                </Text>
              )}
              {schedulingAlertCount > 0 && (
                <Text style={{ color: activeTab === 'notifications' ? '#fff' : '#00c853' }}>
                  {` 📅${schedulingAlertCount}`}
                </Text>
              )}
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
                  disabled={loading}
                >
                  <Icon name="done-all" size={moderateScale(20)} color="#333" />
                  <Text style={styles.actionButtonText}>Mark All Read</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={clearAllNotifications}
                  disabled={loading}
                >
                  <Icon name="clear-all" size={moderateScale(20)} color="#333" />
                  <Text style={styles.actionButtonText}>Clear All</Text>
                </TouchableOpacity>
              </View>
            )}

            {loading && !initialized ? (
              renderLoadingState()
            ) : (
              <FlatList
                data={combinedNotifications} // Changed from notifications
                renderItem={renderNotification}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                refreshing={loading && initialized}
                onRefresh={handleRefresh}
                ListEmptyComponent={renderEmptyState}
              />
            )}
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
    scheduleId: {
      fontSize: moderateScale(12),
      color: '#00c853',
      fontWeight: '600',
      marginTop: verticalScale(2),
    },
    binIds: {
      fontSize: moderateScale(12),
      color: '#6b7280',
      fontWeight: '500',
      marginTop: verticalScale(2),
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
    binId: {
      fontSize: moderateScale(12),
      color: '#ff5722',
      fontWeight: '600',
      marginTop: verticalScale(2),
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
    loadingState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: verticalScale(50),
    },
    loadingText: {
      fontSize: moderateScale(16),
      color: '#666',
      textAlign: 'center',
      marginTop: verticalScale(16),
    },
  });

export default NotificationsPage;