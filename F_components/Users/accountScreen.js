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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { useAuth } from '../../AuthContext'; // Adjust path as needed

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const AccountPage = ({ visible, animatedValue, onClose, onNavigate, handleOptionPress, user, onProfileImageUpdate }) => {
  const [profileImage, setProfileImage] = useState(null);
  
  // Get user data from AuthContext as fallback
  const { user: contextUser } = useAuth();
  
  // Use props user first, then context user
  const currentUser = user || contextUser;

  // Load profile image from AsyncStorage on component mount
  useEffect(() => {
    loadProfileImage();
  }, []);

  // Simple effect to update profile image
  useEffect(() => {
    if (currentUser?.profileImage) {
      setProfileImage(currentUser.profileImage);
    }
  }, [currentUser?.profileImage]);

  // Load profile image from AsyncStorage
  const loadProfileImage = async () => {
    try {
      const userId = currentUser?.id || currentUser?.uid || currentUser?._id || 'user';
      const savedImage = await AsyncStorage.getItem(`profile_image_${userId}`);
      if (savedImage) {
        setProfileImage(savedImage);
      }
    } catch (error) {
      console.warn('Error loading profile image from AsyncStorage:', error);
    }
  };

  // Save profile image to AsyncStorage
  const saveProfileImage = async (imageUri) => {
    try {
      const userId = currentUser?.id || currentUser?.uid || currentUser?._id || 'user';
      await AsyncStorage.setItem(`profile_image_${userId}`, imageUri);
      console.log('Profile image saved to AsyncStorage');
    } catch (error) {
      console.warn('Error saving profile image to AsyncStorage:', error);
    }
  };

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
      case 'admin':
        return {
          icon: 'account-star',
          label: 'Administrator',

        };
      default:
        return {
          icon: 'account',
          label: 'User',

        };
    }
  };

  // Simple user info extraction
  const userName = currentUser?.username || currentUser?.displayName || currentUser?.name || 'User';
  const userEmail = currentUser?.email || '';
  const userRole = currentUser?.role || 'consumer';
  const roleInfo = getRoleInfo(userRole);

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
        saveProfileImage(imageUri);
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
        saveProfileImage(imageUri);
        if (onProfileImageUpdate) {
          onProfileImageUpdate(imageUri, response.assets[0]);
        }
      }
    });
  };

  const accountOptions = [
    { icon: 'lock', label: 'Change Password', color: '#333', action: 'changePassword' },
    { icon: 'payment', label: 'Transactions', color: '#333', action: 'transactions' },
  
    { icon: 'help', label: 'Help & Support', color: '#333', action: 'help' },
    { icon: 'logout', label: 'Sign Out', color: '#f44336', action: 'signOut' },
  ];

  // Don't render if not visible
  if (!visible) {
    return null;
  }

  // Show simple loading state if no user data
  if (!currentUser) {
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
        
        <View style={styles.loadingContainer}>
          <Icon name="person-outline" size={moderateScale(48)} color="#ccc" />
          <Text style={styles.loadingText}>Loading user data...</Text>
        </View>
      </Animated.View>
    );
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
                  onError={() => setProfileImage(null)}
                />
              ) : (
                <Icon name="person" size={moderateScale(40)} color="white" />
              )}
            </View>
            <View style={styles.editIconContainer}>
              <Icon name="edit" size={moderateScale(16)} color="white" />
            </View>
          </TouchableOpacity>
          
          <Text style={styles.profileName}>{userName}</Text>
          
          {userEmail && userEmail !== userName && (
            <Text style={styles.profileEmail}>{userEmail}</Text>
          )}
          
          <View style={styles.profileRoleContainer}>
            <MaterialCommunityIcons 
              name={roleInfo.icon} 
              size={moderateScale(20)} 
              color={'#00C853'}
            />
            <Text style={styles.profileRole}>{roleInfo.label}</Text>
          </View>
          
          <Text style={styles.profileRoleDescription}>{roleInfo.description}</Text>
        
        </View>
        
        <View style={styles.accountOptions}>
          {accountOptions.map((option, index) => (
            <TouchableOpacity 
              key={`${option.action}-${index}`}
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
        
        <View style={styles.bottomPadding} />
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  accountPage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: SCREEN_WIDTH,
    backgroundColor: '#f8f9fa',
    zIndex: 1000,
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingBottom: verticalScale(16),
    paddingTop: verticalScale(50),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  backButton: {
    padding: scale(8),
    marginRight: scale(8),
  },
  accountTitle: {
    color: 'white',
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    flex: 1,
  },
  accountContent: {
    flex: 1,
    paddingHorizontal: scale(16),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(32),
  },
  loadingText: {
    fontSize: moderateScale(16),
    color: '#666',
    textAlign: 'center',
    marginTop: verticalScale(16),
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
    backgroundColor: '#00C853',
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
    backgroundColor: '#00C853',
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
    color: '#00C853',
    fontWeight: 'bold',
    marginLeft: scale(4),
    textAlign: 'center',
  },
  profileRoleDescription: {
    fontSize: moderateScale(12),
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: verticalScale(8),
  },
  profileStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: verticalScale(4),
  },
  profileStatus: {
    fontSize: moderateScale(12),
    marginLeft: scale(4),
    fontWeight: '500',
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