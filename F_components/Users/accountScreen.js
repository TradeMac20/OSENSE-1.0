import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Alert,
  ScrollView,
  Image,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const AccountPage = ({ visible, animatedValue, onClose, onNavigate, handleOptionPress, user, onProfileImageUpdate }) => {
  const [profileImage, setProfileImage] = useState(null);

  // Update profile image when user prop changes
  useEffect(() => {
    setProfileImage(user?.profileImage || null);
  }, [user?.profileImage]);

  // Function to get role display information
  const getRoleInfo = (role) => {
    switch (role) {
      case 'consumer':
        return {
          icon: 'account-circle',
          label: 'Consumer',
  
        };
      case 'collector':
        return {
          icon: 'account-hard-hat',
          label: 'Waste Collector',
        };
      default:
        return {
          icon: 'account',
          label: 'User'
        };
    }
  };

  // Get user information with fallbacks
  const userName = user?.username || user?.displayName || 'User';
  const userEmail = user?.email || '';
  const roleInfo = getRoleInfo(user?.role);

  // Request camera permission for Android
  const requestCameraPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'App needs camera permission to take photos',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true;
  };

  // Handle profile image selection
  const handleImagePicker = () => {
    Alert.alert(
      'Select Profile Picture',
      'Choose an option',
      [
        { text: 'Camera', onPress: () => openCamera() },
        { text: 'Gallery', onPress: () => openGallery() },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const openCamera = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) {
      Alert.alert('Permission Denied', 'Camera permission is required to take photos');
      return;
    }

    const options = {
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 500,
      maxHeight: 500,
      includeBase64: false,
    };

    launchCamera(options, (response) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }
      
      if (response.assets && response.assets[0]) {
        const imageUri = response.assets[0].uri;
        setProfileImage(imageUri);
        // Call callback to update parent component if needed
        if (onProfileImageUpdate) {
          onProfileImageUpdate(imageUri, response.assets[0]);
        }
      }
    });
  };

  const openGallery = () => {
    const options = {
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 500,
      maxHeight: 500,
      includeBase64: false,
    };

    launchImageLibrary(options, (response) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }
      
      if (response.assets && response.assets[0]) {
        const imageUri = response.assets[0].uri;
        setProfileImage(imageUri);
        // Call callback to update parent component if needed
        if (onProfileImageUpdate) {
          onProfileImageUpdate(imageUri, response.assets[0]);
        }
      }
    });
  };

  const accountOptions = [
    { icon: 'lock', label: 'Change Password', color: '#333', action: 'changePassword' },
    { icon: 'payment', label: 'Transactions', color: '#333', action: 'transactions' },
    { icon: 'notifications', label: 'Notifications', color: '#333', action: 'notifications' },
    { icon: 'help', label: 'Help & Support', color: '#333', action: 'help' },
    { icon: 'logout', label: 'Sign Out', color: '#f44336', action: 'signOut' },
  ];

  // Don't render if not visible
  if (!visible) {
    return null;
  }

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
      
      <ScrollView style={styles.accountContent} showsVerticalScrollIndicator={false}>
        <View style={styles.profileSection}>
          <TouchableOpacity 
            style={styles.profileAvatarContainer} 
            onPress={handleImagePicker}
            activeOpacity={0.8}
          >
            <View style={styles.profileAvatar}>
              {profileImage ? (
                <Image 
                  source={{ uri: profileImage }} 
                  style={styles.profileImage}
                  onError={(error) => {
                    console.warn('Image load error:', error);
                    setProfileImage(null);
                  }}
                />
              ) : (
                <Icon name="person" size={moderateScale(40)} color="white" />
              )}
            </View>
            <View style={styles.editIconContainer}>
              <Icon name="edit" size={moderateScale(16)} color="white" />
            </View>
          </TouchableOpacity>
          
          {/* Dynamic user name */}
          <Text style={styles.profileName}>{userName}</Text>
          
          {/* User email if different from name */}
          {userEmail && userEmail !== userName && (
            <Text style={styles.profileEmail}>{userEmail}</Text>
          )}
          
          {/* Dynamic role display */}
          <View style={styles.profileRoleContainer}>
            <MaterialCommunityIcons 
              name={roleInfo.icon} 
              size={moderateScale(20)} 
              color={'#00D084'}
            />
            <Text style={styles.profileRole}>{roleInfo.label}</Text>
          </View>
          
          {/* Optional role description */}
          <Text style={styles.profileRoleDescription}>{roleInfo.description}</Text>
        </View>
        
        <View style={styles.accountOptions}>
          {accountOptions.map((option, index) => (
            <TouchableOpacity 
              key={`${option.action}-${index}`} // Better key
              style={styles.accountOption} 
              onPress={() => {
                if (handleOptionPress && typeof handleOptionPress === 'function') {
                  handleOptionPress(option.action);
                } else {
                  console.warn('handleOptionPress is not a function');
                }
              }}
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
    backgroundColor: '#00D084',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(14),
    paddingTop: verticalScale(40), // Increased for status bar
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
  profileAvatarContainer: {
    position: 'relative',
    marginBottom: verticalScale(16),
  },
  profileAvatar: {
    width: scale(80),
    height: scale(80),
    borderRadius: scale(40),
    backgroundColor: '#00D084',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: scale(40),
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: scale(28),
    height: scale(28),
    borderRadius: scale(14),
    backgroundColor: '#00D084',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  profileName: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(4),
    textAlign: 'center',
  },
  profileEmail: {
    fontSize: moderateScale(14),
    color: '#666',
    marginBottom: verticalScale(8),
    textAlign: 'center',
  },
  profileRoleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  profileRole: {
    fontSize: moderateScale(16),
    color: '#00D084',
    fontWeight: 'bold',
    marginLeft: scale(8),
    textAlign: 'center',
  },
  profileRoleDescription: {
    fontSize: moderateScale(12),
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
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
  bottomPadding: {
    height: verticalScale(40),
  },
});

export default AccountPage;