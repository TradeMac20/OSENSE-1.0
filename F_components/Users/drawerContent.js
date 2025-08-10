import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView,
  SafeAreaView
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH * 0.75;

const SideDrawer = ({ visible, animatedValue, onClose, onNavigate }) => {
  const menuItems = [
    { icon: 'home', label: 'Home', color: '#333', action: 'home' },
    { icon: 'delete', label: 'My Bins', color: '#333', action: 'registerBin' },
    { icon: 'attach-money', label: 'Pay Bill', color: '#333', action: 'payBill' },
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
        <View style={styles.headerContent}>
          <MaterialCommunityIcons name="account" size={moderateScale(24)} color="white" style={styles.headerIcon} />
          <Text style={styles.drawerTitle}>User Menu</Text>
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Icon name="close" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
      </View>

      
      <ScrollView style={styles.scrollContainer}>
        <View style={styles.drawerContent}>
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
        </View>
        
        <View style={styles.drawerFooter}>
          <View style={styles.footerDivider} />
          <View style={styles.appInfo}>
            <Text style={styles.appName}>oSense Tracker</Text>
            <Text style={styles.appVersion}> Version 1.0.0 </Text>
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
    flex: 1,
  },
  drawerContent: {
    paddingTop: verticalScale(16),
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

export default SideDrawer;