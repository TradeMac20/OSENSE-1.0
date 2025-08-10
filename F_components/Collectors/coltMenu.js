import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView, 
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH * 0.75;

const CollectorSideDrawer = ({ visible, animatedValue, onClose, onNavigate }) => {
  // Menu items for collector users
  const menuItems = [
    { icon: 'home', label: 'Home', color: '#333', action: 'home' },
    { icon: 'schedule', label: 'Schedule Pickup', color: '#333', action: 'schedulePickup', iconType: 'material' },
    { icon: 'info', label: 'About', color: '#333', action: 'about' },
    { icon: 'settings', label: 'Settings', color: '#333', action: 'settings' },
  ];

  const handleMenuPress = (action) => {
    onClose();
    if (onNavigate) {
      // Small delay to let the animation finish
      setTimeout(() => {
        onNavigate(action);
      }, 300);
    }
  };

  const renderIcon = (item) => {
    if (item.action === 'schedulePickup') {
      return <MaterialCommunityIcons name="truck-delivery" size={moderateScale(22)} color={item.color} />;
    }
    return <Icon name={item.icon} size={moderateScale(22)} color={item.color} />;
  };

  return (

    <Animated.View
      style={[
        styles.sideDrawer,
        {
          transform: [{ translateX: animatedValue }],
        },
      ]}
    >
      <View style={styles.drawerHeader}>
        <View style={styles.headerContent}>
          <MaterialCommunityIcons name="truck" size={moderateScale(24)} color="white" style={styles.headerIcon} />
          <Text style={styles.drawerTitle}>Collector Menu</Text>
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Icon name="close" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.scrollContainer} 
       contentContainerStyle={{ flexGrow: 1, paddingBottom: verticalScale(40) }}
       showsVerticalScrollIndicator={false} > 
        <View style={styles.drawerContent}>
          {/* Collector Status */}
          <View style={styles.statusBanner}>
            <MaterialCommunityIcons name="truck-check" size={moderateScale(20)} color="#4caf50" />
            <Text style={styles.statusText}>Collection Service Active</Text>
          </View>

          {/* Menu Items */}
          {menuItems.map((item, index) => (
            <TouchableOpacity 
              key={index} 
              style={styles.drawerItem}
              onPress={() => handleMenuPress(item.action)}
              activeOpacity={0.7}
            >
              {renderIcon(item)}
              <Text style={[styles.drawerItemText, { color: item.color }]}>
                {item.label}
              </Text>
              <Icon name="chevron-right" size={moderateScale(18)} color="#ccc" style={styles.chevron} />
            </TouchableOpacity>
          ))}

          {/* Quick Stats Section */}
          <View style={styles.statsSection}>
            <Text style={styles.sectionTitle}>Today's Summary</Text>
            
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="delete-outline" size={moderateScale(24)} color="#00C853" />
                <Text style={styles.statNumber}>12</Text>
                <Text style={styles.statLabel}>Bins Collected</Text>
              </View>
              
              <View style={styles.statItem}>
                <MaterialCommunityIcons name="map-marker-outline" size={moderateScale(24)} color="#ff9800" />
                <Text style={styles.statNumber}>8</Text>
                <Text style={styles.statLabel}>Locations</Text>
              </View>
            </View>
          </View>
        </View>
        
        <View style={styles.drawerFooter}>
          <View style={styles.footerDivider} />
          <View style={styles.appInfo}>
            <Text style={styles.appName}>oSense Tracker</Text>
            <Text style={styles.appVersion}>Version 1.0.0 (Collector)</Text>
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  sideDrawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: 'white',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    zIndex: 1000,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(14),
    paddingTop: verticalScale(40), 
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIcon: {
    marginRight: scale(8),
  },
  drawerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: 'white',
  },
  closeButton: {
    padding: scale(8),
  },
  scrollContainer: {
    flex:1,
    paddingHorizontal: scale(5),
  },
  drawerContent: {
    paddingTop: verticalScale(16),
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f8e9',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    marginHorizontal: scale(12),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(8),
    borderLeftWidth: 4,
    borderLeftColor: '#4caf50',
  },
  statusText: {
    marginLeft: scale(8),
    fontSize: moderateScale(13),
    color: '#2e7d32',
    fontWeight: '600',
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f8f8f8',
  },
  drawerItemText: {
    marginLeft: scale(16),
    fontSize: moderateScale(15),
    color: '#333',
    flex: 1,
    fontWeight: '400',
  },
  chevron: {
    marginLeft: 'auto',
  },
  statsSection: {
    marginTop: verticalScale(20),
    paddingTop: verticalScale(16),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    paddingHorizontal: scale(16),
    marginBottom: verticalScale(12),
  },
  statsGrid: {
    flexDirection: 'row',
    paddingHorizontal: scale(16),
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
    backgroundColor: '#fafafa',
    paddingVertical: verticalScale(16),
    paddingHorizontal: scale(8),
    marginHorizontal: scale(4),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  statNumber: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
    marginTop: verticalScale(8),
    marginBottom: verticalScale(4),
  },
  statLabel: {
    fontSize: moderateScale(11),
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  },
  drawerFooter: {
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(24),
  },
  footerDivider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(16),
  },
  appInfo: {
    alignItems: 'center',
    paddingHorizontal: scale(16),
  },
  appName: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#00C853',
    marginBottom: verticalScale(4),
  },
  appVersion: {
    fontSize: moderateScale(12),
    color: '#999',
  },
});

export default CollectorSideDrawer;