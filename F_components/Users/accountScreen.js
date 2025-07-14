import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Alert,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const AccountPage = ({ visible, animatedValue, onClose, onNavigate }) => {
  const accountOptions = [
    { icon: 'password', label: 'Change Password', color: '#333', action: 'changePassword' },
    { icon: 'payment', label: 'Transactions', color: '#333', action: 'transactions' },
    { icon: 'notifications', label: 'Notifications', color: '#333', action: 'notifications' },
    { icon: 'help', label: 'Help & Support', color: '#333', action: 'help' },
    { icon: 'logout', label: 'Sign Out', color: '#f44336', action: 'signOut' },
  ];

  const handleOptionPress = (action) => {
    if (action === 'signOut') {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Sign Out', 
            style: 'destructive',
            onPress: () => {
              onClose();
              if (onNavigate) {
                onNavigate('signOut');
              }
            }
          }
        ]
      );
    } else {
      onClose();
      if (onNavigate) {
        // Small delay to let the animation finish
        setTimeout(() => {
          onNavigate(action);
        }, 300);
      }

    }
  };

  return (
    <Animated.View
      style={[
        styles.accountPage,
        {
          transform: [{ translateX: animatedValue }],
        },
      ]}
    >
      <View style={styles.accountHeader}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Icon name="arrow-back" size={moderateScale(24)} color="white" />
        </TouchableOpacity>
        <Text style={styles.accountTitle}>Account</Text>
      </View>
      
      <View style={styles.accountContent}>
        <View style={styles.profileSection}>
          <View style={styles.profileAvatar}>
            <Icon name="person" size={moderateScale(40)} color="white" />
          </View>
          <Text style={styles.profileName}>Trademac</Text>
          <View style={styles.profileRoleContainer}>
            <MaterialCommunityIcons name={'account-hard-hat'} size={moderateScale(20)} color={'#000'}/>
            <Text style={styles.profileRole}>Waste Collector</Text>
          </View>
        </View>
        
        <View style={styles.accountOptions}>
          {accountOptions.map((option, index) => (
            <TouchableOpacity 
              key={index} 
              style={styles.accountOption} 
              onPress={() => handleOptionPress(option.action)}
              activeOpacity={0.7}
            >
              <Icon name={option.icon} size={moderateScale(20)} color={option.color} />
              <Text style={[styles.accountOptionText, { color: option.color }]}>
                {option.label}
              </Text>
              <Icon name="chevron-right" size={moderateScale(20)} color="#ccc" style={styles.chevron} />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  accountPage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: SCREEN_WIDTH,
    backgroundColor: 'white',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    zIndex: 1000,
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00D084',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(14),
    paddingTop: verticalScale(30), 
  },
  backButton: {
    padding: scale(8),
    marginRight: scale(8),
  },
  accountTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: 'white',
  },
  accountContent: {
    flex: 1,
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: verticalScale(32),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  profileAvatar: {
    width: scale(80),
    height: scale(80),
    borderRadius: scale(40),
    backgroundColor: '#00D084',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  profileName: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  profileRoleContainer: {
    flexDirection: 'row', 
    alignItems: 'center', 
    marginLeft: scale(10),
  },
  profileRole: {
    fontSize: moderateScale(14),
    color: '#666',
    marginLeft: scale(8),
  },
  accountOptions: {
    paddingTop: verticalScale(16),
  },
  accountOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f8f8f8',
  },
  accountOptionText: {
    marginLeft: scale(16),
    fontSize: moderateScale(16),
    color: '#333',
    flex: 1,
  },
  chevron: {
    marginLeft: 'auto',
  },
});

export default AccountPage;