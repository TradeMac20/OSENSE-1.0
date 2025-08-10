import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const GuestAccountPage = ({ visible, animatedValue, onClose, onNavigate, handleOptionPress }) => {
  // Auth options for guests
  const authOptions = [
    { icon: 'login', label: 'Sign In', color: '#00C853', action: 'login', type: 'auth' },
    { icon: 'person-add', label: 'Create Account', color: '#00C853', action: 'signup', type: 'auth' },
  ];

  // Limited options available to guests
  const guestOptions = [
    { icon: 'help', label: 'Help & Support', color: '#333', action: 'help', type: 'guest' },
  ];

  // Premium features (disabled for guests)
  const premiumOptions = [
    { icon: 'password', label: 'Change Password', color: '#ccc', action: 'changePassword', disabled: true },
    { icon: 'payment', label: 'Transactions', color: '#ccc', action: 'transactions', disabled: true },
    { icon: 'notifications', label: 'Notifications', color: '#ccc', action: 'notifications', disabled: true },
  ];

  const handlePress = (action, type, disabled = false) => {
    if (disabled) {
      // Could show a tooltip or alert about needing to sign in
      return;
    }

    onClose();
    
    if (type === 'auth' && handleOptionPress) {
      // Small delay to let the animation finish
      setTimeout(() => {
        handleOptionPress(action);
      }, 300);
    } else if (type === 'guest' && onNavigate) {
      // Small delay to let the animation finish
      setTimeout(() => {
        onNavigate(action);
      }, 300);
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
        <Text style={styles.accountTitle}>Guest Account</Text>
      </View>
      
      <ScrollView style={styles.accountContent} showsVerticalScrollIndicator={false}>
        {/* Guest Profile Section */}
        <View style={styles.profileSection}>
          <View style={styles.profileAvatar}>
            <Icon name="person-outline" size={moderateScale(40)} color="white" />
          </View>
          <Text style={styles.profileName}>Guest User</Text>
          <View style={styles.profileRoleContainer}>
            <MaterialCommunityIcons name={'account-question'} size={moderateScale(20)} color={'#666'}/>
            <Text style={styles.profileRole}>Visitor</Text>
          </View>
          
          {/* Sign-up encouragement */}
          <View style={styles.signupPrompt}>
            <Text style={styles.signupPromptText}>
              Sign in or create an account to access all features
            </Text>
          </View>
        </View>

        {/* Authentication Options */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Get Started</Text>
          {authOptions.map((option, index) => (
            <TouchableOpacity 
              key={index} 
              style={[styles.accountOption, styles.authOption]} 
              onPress={() => handlePress(option.action, option.type)}
              activeOpacity={0.7}
            >
              <Icon name={option.icon} size={moderateScale(20)} color={option.color} />
              <Text style={[styles.accountOptionText, { color: option.color, fontWeight: '600' }]}>
                {option.label}
              </Text>
              <Icon name="chevron-right" size={moderateScale(20)} color={option.color} style={styles.chevron} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Available Guest Options */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Available Now</Text>
          {guestOptions.map((option, index) => (
            <TouchableOpacity 
              key={index} 
              style={styles.accountOption} 
              onPress={() => handlePress(option.action, option.type)}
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

        {/* Premium Features (Disabled) */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Premium Features</Text>
          <Text style={styles.sectionSubtext}>Sign in to unlock these features</Text>
          {premiumOptions.map((option, index) => (
            <View 
              key={index} 
              style={[styles.accountOption, styles.disabledOption]}
            >
              <Icon name={option.icon} size={moderateScale(20)} color={option.color} />
              <Text style={[styles.accountOptionText, { color: option.color }]}>
                {option.label}
              </Text>
              <Icon name="lock" size={moderateScale(16)} color="#ccc" style={styles.chevron} />
            </View>
          ))}
        </View>
        
        {/* Bottom padding for better scrolling experience */}
        <View style={styles.bottomPadding} />
      </ScrollView>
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
    backgroundColor: '#00C853',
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
  bottomPadding: {
    height: verticalScale(40),
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: verticalScale(24),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fafafa',
  },
  profileAvatar: {
    width: scale(80),
    height: scale(80),
    borderRadius: scale(40),
    backgroundColor: '#bbb',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(12),
    borderWidth: 2,
    borderColor: '#ddd',
    borderStyle: 'dashed',
  },
  profileName: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#666',
    marginBottom: verticalScale(4),
  },
  profileRoleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  profileRole: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
    marginLeft: scale(4),
  },
  signupPrompt: {
    backgroundColor: '#e8f5e8',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(8),
    marginHorizontal: scale(20),
    borderLeftWidth: 4,
    borderLeftColor: '#00C853',
  },
  signupPromptText: {
    fontSize: moderateScale(13),
    color: '#2e7d32',
    textAlign: 'center',
    fontWeight: '500',
  },
  sectionContainer: {
    paddingTop: verticalScale(20),
  },
  sectionTitle: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
    paddingHorizontal: scale(16),
    marginBottom: verticalScale(8),
  },
  sectionSubtext: {
    fontSize: moderateScale(12),
    color: '#999',
    paddingHorizontal: scale(16),
    marginBottom: verticalScale(8),
  },
  accountOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f8f8f8',
  },
  authOption: {
    backgroundColor: '#f8fff8',
    borderLeftWidth: 4,
    borderLeftColor: '#00C853',
  },
  disabledOption: {
    opacity: 0.6,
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

export default GuestAccountPage;