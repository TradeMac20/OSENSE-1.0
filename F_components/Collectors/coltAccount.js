import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Image,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';

const CollectorAccountPage = ({ 
  visible, 
  animatedValue, 
  onClose, 
  onNavigate, 
  handleOptionPress, 
  user, 
  onProfileImageUpdate,
  onUpdateCollectorStats 
}) => {
  const [profileImage, setProfileImage] = useState(null);

  // Load profile image from AsyncStorage on component mount
  useEffect(() => {
    loadProfileImage();
  }, []);

  // Update profile image when user prop changes
  useEffect(() => {
    if (user?.profileImage) {
      setProfileImage(user.profileImage);
    }
  }, [user?.profileImage]);

  // Debug user data
  useEffect(() => {
    console.log('CollectorAccountPage received user:', {
      user: user,
      hasUser: !!user,
      userId: user?.id || user?.uid,
      userName: user?.name || user?.username || user?.displayName,
      userEmail: user?.email,
      userRole: user?.role
    });
  }, [user]);

  // Load profile image from AsyncStorage
  const loadProfileImage = async () => {
    try {
      const userId = user?.id || user?.uid || user?._id || 'collector';
      const savedImage = await AsyncStorage.getItem(`collector_profile_image_${userId}`);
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
      const userId = user?.id || user?.uid || user?._id || 'collector';
      await AsyncStorage.setItem(`collector_profile_image_${userId}`, imageUri);
      console.log('Profile image saved to AsyncStorage');
    } catch (error) {
      console.warn('Error saving profile image to AsyncStorage:', error);
    }
  };

  // Get user information with fallbacks and consistent field names
  const userName = user?.name || user?.username || user?.displayName || 'Collector';
  const userEmail = user?.email || '';
  const userId = user?.id || user?.uid || user?._id;
  
  // Generate collector ID based on user data
  const collectorId = user?.collectorProfile?.collectorId || 
    `COL-${new Date().getFullYear()}-${String(userId?.toString().slice(-3) || Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
  
  // Get collector-specific stats with proper fallbacks
  const collectorProfile = user?.collectorProfile || {};
  const todayCollections = collectorProfile.todayCollections || 0;
  const weeklyCollections = collectorProfile.weeklyCollections || 0;
  const rating = collectorProfile.rating || 0;
  const completedJobs = collectorProfile.completedJobs || 0;
  const availability = collectorProfile.availability || 'Available';

  // Get current route info with proper fallbacks
  const currentRoute = collectorProfile.currentRoute || {
    name: 'No active route',
    remainingLocations: 0,
    estimatedCompletion: 'N/A'
  };

  const collectorOptions = [
    { icon: 'lock', label: 'Change Password', color: '#333', action: 'changePassword' },
    { icon: 'help', label: 'Help & Support', color: '#333', action: 'help' },
    { icon: 'logout', label: 'Sign Out', color: '#f44336', action: 'signOut' },
  ];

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

  const handlePress = (action) => {
    if (action === 'signOut') {
      onClose();
      if (handleOptionPress) {
        setTimeout(() => {
          handleOptionPress(action);
        }, 300);
      }
    } else {
      onClose();
      if (onNavigate) {
        setTimeout(() => {
          onNavigate(action);
        }, 300);
      } else if (handleOptionPress) {
        setTimeout(() => {
          handleOptionPress(action);
        }, 300);
      }
    }
  };

  // Don't render if not visible
  if (!visible) {
    return null;
  }

  // Show simple loading state if no user data
  if (!user) {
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
          <Text style={styles.accountTitle}>Collector Account</Text>
        </View>
        
        <View style={styles.loadingContainer}>
          <MaterialCommunityIcons name="truck-outline" size={moderateScale(48)} color="#ccc" />
          <Text style={styles.loadingText}>Loading collector data...</Text>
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
        <Text style={styles.accountTitle}>Collector Account</Text>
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
                <MaterialCommunityIcons name="truck" size={moderateScale(40)} color="white" />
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
            <MaterialCommunityIcons name="account-hard-hat" size={moderateScale(20)} color="#00C853" />
            <Text style={styles.profileRole}>Waste Collector</Text>
          </View>

          <View style={styles.collectorIdContainer}>
            <Text style={styles.collectorIdLabel}>Collector ID:</Text>
            <Text style={styles.collectorId}>{collectorId}</Text>
          </View>
        </View>

        {/* Collector Stats Section */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Today's Performance</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="delete" size={moderateScale(24)} color="#00C853" />
              <Text style={styles.statNumber}>{todayCollections}</Text>
              <Text style={styles.statLabel}>Collections</Text>
            </View>
            
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="star" size={moderateScale(24)} color="#FFD700" />
              <Text style={styles.statNumber}>{rating.toFixed(1)}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="calendar-week" size={moderateScale(24)} color="#2196F3" />
              <Text style={styles.statNumber}>{weeklyCollections}</Text>
              <Text style={styles.statLabel}>This Week</Text>
            </View>
            
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="check-circle" size={moderateScale(24)} color="#4CAF50" />
              <Text style={styles.statNumber}>{completedJobs}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
          </View>
        </View>

        {/* Current Route Section */}
        <View style={styles.routeSection}>
          <Text style={styles.sectionTitle}>Current Route</Text>
          
          <View style={styles.routeCard}>
            <View style={styles.routeHeader}>
              <MaterialCommunityIcons name="map-marker-path" size={moderateScale(20)} color="#00C853" />
              <Text style={styles.routeName}>{currentRoute.name}</Text>
            </View>
            
            <View style={styles.routeDetails}>
              <View style={styles.routeDetail}>
                <Text style={styles.routeDetailLabel}>Remaining Stops:</Text>
                <Text style={styles.routeDetailValue}>{currentRoute.remainingLocations}</Text>
              </View>
              
              <View style={styles.routeDetail}>
                <Text style={styles.routeDetailLabel}>Est. Completion:</Text>
                <Text style={styles.routeDetailValue}>{currentRoute.estimatedCompletion}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Availability Status */}
        <View style={styles.availabilitySection}>
          <Text style={styles.sectionTitle}>Status</Text>
          
          <View style={styles.availabilityCard}>
            <View style={[
              styles.statusIndicator, 
              { backgroundColor: availability === 'Available' ? '#4CAF50' : '#FF9800' }
            ]} />
            <Text style={styles.availabilityText}>{availability}</Text>
          </View>
        </View>

        {/* Account Options */}
        <View style={styles.accountOptions}>
          {collectorOptions.map((option, index) => (
            <TouchableOpacity
              key={`${option.action}-${index}`}
              style={styles.accountOption}
              onPress={() => handlePress(option.action)}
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
    width: '100%',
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
  collectorIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    backgroundColor: '#f0f0f0',
    borderRadius: moderateScale(8),
    marginTop: verticalScale(8),
  },
  collectorIdLabel: {
    fontSize: moderateScale(12),
    color: '#666',
    marginRight: scale(8),
  },
  collectorId: {
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    color: '#333',
  },
  statsSection: {
    paddingVertical: verticalScale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(16),
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: verticalScale(12),
  },
  statCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: scale(16),
    borderRadius: moderateScale(8),
    alignItems: 'center',
    marginHorizontal: scale(4),
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statNumber: {
    fontSize: moderateScale(24),
    fontWeight: 'bold',
    color: '#333',
    marginTop: verticalScale(8),
  },
  statLabel: {
    fontSize: moderateScale(12),
    color: '#666',
    marginTop: verticalScale(4),
  },
  routeSection: {
    paddingVertical: verticalScale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  routeCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: moderateScale(8),
    padding: scale(16),
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  routeName: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
    marginLeft: scale(8),
  },
  routeDetails: {
    gap: verticalScale(8),
  },
  routeDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  routeDetailLabel: {
    fontSize: moderateScale(14),
    color: '#666',
  },
  routeDetailValue: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#333',
  },
  availabilitySection: {
    paddingVertical: verticalScale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  availabilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: scale(16),
    borderRadius: moderateScale(8),
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statusIndicator: {
    width: moderateScale(12),
    height: moderateScale(12),
    borderRadius: moderateScale(6),
    marginRight: scale(12),
  },
  availabilityText: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: '#333',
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

export default CollectorAccountPage;