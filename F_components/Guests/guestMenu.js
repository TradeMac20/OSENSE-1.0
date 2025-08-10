import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH * 0.75;

const GuestSideDrawer = ({ visible, animatedValue, onClose, onNavigate }) => {
  // Limited menu items for guest users
  const menuItems = [
    { icon: 'home', label: 'Home', color: '#333', action: 'home' },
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
        <Text style={styles.drawerTitle}>Guest Menu</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Icon name="close" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.scrollContainer}>
        <View style={styles.drawerContent}>
          {/* Guest Notice */}
          <View style={styles.guestNotice}>
            <Icon name="info-outline" size={moderateScale(20)} color="#ff9800" />
            <Text style={styles.guestNoticeText}>
              You're browsing as a guest. Sign in for full features.
            </Text>
          </View>

          {/* Menu Items */}
          {menuItems.map((item, index) => (
            <TouchableOpacity 
              key={index} 
              style={styles.drawerItem}
              onPress={() => handleMenuPress(item.action)}
              activeOpacity={0.7}
            >
              <Icon name={item.icon} size={moderateScale(22)} color={item.color} />
              <Text style={[styles.drawerItemText, { color: item.color }]}>
                {item.label}
              </Text>
              <Icon name="chevron-right" size={moderateScale(18)} color="#ccc" style={styles.chevron} />
            </TouchableOpacity>
          ))}

          {/* Disabled/Premium Features Section */}
          <View style={styles.premiumSection}>
            <Text style={styles.sectionTitle}>Premium Features</Text>
            <Text style={styles.sectionSubtext}>Sign in to access these features</Text>
            
            <View style={styles.disabledItem}>
              <Icon name="delete" size={moderateScale(22)} color="#ccc" />
              <Text style={styles.disabledItemText}>My Bins</Text>
              <Icon name="lock" size={moderateScale(16)} color="#ccc" style={styles.lockIcon} />
            </View>

            <View style={styles.disabledItem}>
              <Icon name="attach-money" size={moderateScale(22)} color="#ccc" />
              <Text style={styles.disabledItemText}>Pay Bill</Text>
              <Icon name="lock" size={moderateScale(16)} color="#ccc" style={styles.lockIcon} />
            </View>

            <View style={styles.disabledItem}>
              <Icon name="notifications" size={moderateScale(22)} color="#ccc" />
              <Text style={styles.disabledItemText}>Notifications</Text>
              <Icon name="lock" size={moderateScale(16)} color="#ccc" style={styles.lockIcon} />
            </View>
          </View>
        </View>
        
        <View style={styles.drawerFooter}>
          <View style={styles.footerDivider} />
          <View style={styles.appInfo}>
            <Text style={styles.appName}>oSense Tracker</Text>
            <Text style={styles.appVersion}>Version 1.0.0 (Guest Mode)</Text>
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
    paddingTop: verticalScale(30), 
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
    flex: 1,
  },
  drawerContent: {
    paddingTop: verticalScale(16),
  },
  guestNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    marginHorizontal: scale(12),
    marginBottom: verticalScale(16),
    borderRadius: moderateScale(8),
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
  },
  guestNoticeText: {
    marginLeft: scale(8),
    fontSize: moderateScale(13),
    color: '#e65100',
    flex: 1,
    fontWeight: '500',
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
  premiumSection: {
    marginTop: verticalScale(20),
    paddingTop: verticalScale(16),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#666',
    paddingHorizontal: scale(16),
    marginBottom: verticalScale(4),
  },
  sectionSubtext: {
    fontSize: moderateScale(12),
    color: '#999',
    paddingHorizontal: scale(16),
    marginBottom: verticalScale(12),
  },
  disabledItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    opacity: 0.6,
  },
  disabledItemText: {
    marginLeft: scale(16),
    fontSize: moderateScale(14),
    color: '#ccc',
    flex: 1,
    fontWeight: '400',
  },
  lockIcon: {
    marginLeft: 'auto',
  },
  drawerFooter: {
    paddingTop: verticalScale(16),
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

export default GuestSideDrawer;