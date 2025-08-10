import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  SafeAreaView,
  Switch,
  Alert,
  ScrollView,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SettingsComponent = ({goBack}) => {
  const [screenData, setScreenData] = useState(Dimensions.get('window'));
  const [isLandscape, setIsLandscape] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [locationEnabled, setLocationEnabled] = useState(true);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);

  useEffect(() => {
    const onChange = (result) => {
      setScreenData(result.window);
      setIsLandscape(result.window.width > result.window.height);
    };
    
    const subscription = Dimensions.addEventListener('change', onChange);
    return () => subscription?.remove();
  }, []);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await AsyncStorage.getItem('appSettings');
      if (settings) {
        const parsedSettings = JSON.parse(settings);
        setNotificationsEnabled(parsedSettings.notifications !== false);
        setSoundEnabled(parsedSettings.sound !== false);
        setLocationEnabled(parsedSettings.location !== false);
        setAutoSyncEnabled(parsedSettings.autoSync !== false);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const saveSettings = async (newSettings) => {
    try {
      await AsyncStorage.setItem('appSettings', JSON.stringify(newSettings));
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  };

  const handleBackPress = () => {
    goBack();
  };

  const handleNotificationsToggle = async (value) => {
    setNotificationsEnabled(value);
    const newSettings = {
      notifications: value,
      sound: soundEnabled,
      location: locationEnabled,
      autoSync: autoSyncEnabled,
    };
    await saveSettings(newSettings);
  };

  const handleSoundToggle = async (value) => {
    setSoundEnabled(value);
    const newSettings = {
      notifications: notificationsEnabled,
      sound: value,
      location: locationEnabled,
      autoSync: autoSyncEnabled,
    };
    await saveSettings(newSettings);
  };

  const handleLocationToggle = async (value) => {
    setLocationEnabled(value);
    const newSettings = {
      notifications: notificationsEnabled,
      sound: soundEnabled,
      location: value,
      autoSync: autoSyncEnabled,
    };
    await saveSettings(newSettings);
  };

  const handleAutoSyncToggle = async (value) => {
    setAutoSyncEnabled(value);
    const newSettings = {
      notifications: notificationsEnabled,
      sound: soundEnabled,
      location: locationEnabled,
      autoSync: value,
    };
    await saveSettings(newSettings);
  };

  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'Are you sure you want to clear the app cache? This will remove temporary files and may improve performance.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            // Implement cache clearing logic here
            Alert.alert('Success', 'Cache cleared successfully');
          },
        },
      ]
    );
  };

  const handleResetSettings = () => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all settings to default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            setNotificationsEnabled(true);
            setSoundEnabled(true);
            setLocationEnabled(true);
            setAutoSyncEnabled(true);
            
            const defaultSettings = {
              notifications: true,
              sound: true,
              location: true,
              autoSync: true,
            };
            await saveSettings(defaultSettings);
            
            Alert.alert('Success', 'Settings reset to default values');
          },
        },
      ]
    );
  };

  const settingsItems = [
    {
      id: 'notifications',
      title: 'Notifications',
      items: [
        {
          id: 'push-notifications',
          title: 'Push Notifications',
          icon: 'notifications',
          type: 'switch',
          value: notificationsEnabled,
          onToggle: handleNotificationsToggle,
        },
        {
          id: 'sound',
          title: 'Sound',
          icon: 'volume-up',
          type: 'switch',
          value: soundEnabled,
          onToggle: handleSoundToggle,
        },
      ],
    },
    {
      id: 'privacy',
      title: 'Privacy & Security',
      items: [
        {
          id: 'location',
          title: 'Location Services',
          icon: 'location-on',
          type: 'switch',
          value: locationEnabled,
          onToggle: handleLocationToggle,
        },
      ],
    },
    {
      id: 'data',
      title: 'Data & Storage',
      items: [
        {
          id: 'auto-sync',
          title: 'Auto Sync',
          icon: 'sync',
          type: 'switch',
          value: autoSyncEnabled,
          onToggle: handleAutoSyncToggle,
        },
        {
          id: 'clear-cache',
          title: 'Clear Cache',
          icon: 'cleaning-services',
          type: 'action',
          onPress: handleClearCache,
        },
      ],
    },
    {
      id: 'about',
      title: 'About',
      items: [
        {
          id: 'app-version',
          title: 'App Version',
          icon: 'info',
          type: 'info',
          value: '1.0.0 ',
        },
        {
          id: 'reset-settings',
          title: 'Reset Settings',
          icon: 'restore',
          type: 'action',
          onPress: handleResetSettings,
          danger: true,
        },
      ],
    },
  ];

  const theme = {
    background: '#f8f9fa',
    headerBackground: '#00C853',
    text: '#333333',
    subText: '#666666',
    sectionHeaderText: '#888888',
    itemBackground: '#ffffff',
    dangerText: '#ff4444',
    switchTrackColor: '#e0e0e0',
    switchThumbColor: '#ffffff',
  };

  const renderSettingItem = (item) => {
    const iconColor = item.danger ? theme.dangerText : '#666';
    const textColor = item.danger ? theme.dangerText : theme.text;

    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.settingItem,
          { backgroundColor: theme.itemBackground },
          isLandscape && styles.settingItemLandscape
        ]}
        onPress={item.onPress}
        activeOpacity={item.type === 'switch' ? 1 : 0.7}
        disabled={item.type === 'switch' || item.type === 'info'}
      >
        <Icon 
          name={item.icon} 
          size={moderateScale(24)} 
          color={iconColor} 
          style={styles.settingIcon}
        />
        <Text style={[styles.settingText, { color: textColor }]}>
          {item.title}
        </Text>
        
        {item.type === 'switch' && (
          <Switch
            value={item.value}
            onValueChange={item.onToggle}
            trackColor={{ false: theme.switchTrackColor, true: '#00C853' }}
            thumbColor={item.value ? '#ffffff' : theme.switchThumbColor}
            style={styles.switch}
          />
        )}
        
        {item.type === 'info' && (
          <Text style={[styles.settingValue, { color: theme.subText }]}>
            {item.value}
          </Text>
        )}
        
        {item.type === 'navigation' && (
          <Icon 
            name="chevron-right" 
            size={moderateScale(20)} 
            color={'#ccc'} 
          />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar 
          backgroundColor={theme.headerBackground} 
          barStyle={'dark-content'} 
        />
        
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.headerBackground }]}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Icon name="arrow-back" size={moderateScale(24)} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView 
          key="settings-scroll"
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={true}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled={false}
          bounces={true}
          overScrollMode="auto"
        >
        {settingsItems.map((section) => (
          <View key={section.id} style={styles.section}>
            <Text style={[styles.sectionHeader, { color: theme.sectionHeaderText }]}>
              {section.title}
            </Text>
            <View style={styles.sectionItems}>
              {section.items.map(renderSettingItem)}
            </View>
          </View>
        ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(15),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: scale(2),
  },
  headerTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerSpacer: {
    width: scale(28),
  },
  scrollContainer: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    paddingVertical: verticalScale(20),
    paddingBottom: verticalScale(50),
    minHeight: '110%',
    flexGrow: 1,
  },
  section: {
    marginBottom: verticalScale(30),
  },
  sectionHeader: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: scale(20),
    marginBottom: verticalScale(10),
    letterSpacing: 0.5,
  },
  sectionItems: {
    marginHorizontal: scale(15),
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(18),
    marginVertical: verticalScale(2),
    borderRadius: scale(12),
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  settingItemLandscape: {
    marginHorizontal: scale(15),
    paddingVertical: verticalScale(15),
  },
  settingIcon: {
    marginRight: scale(15),
  },
  settingText: {
    flex: 1,
    fontSize: moderateScale(16),
    fontWeight: '500',
  },
  settingValue: {
    fontSize: moderateScale(14),
    marginRight: scale(10),
  },
  switch: {
    transform: [{ scaleX: 0.9 }, { scaleY: 0.9 }],
  },
});

export default SettingsComponent;