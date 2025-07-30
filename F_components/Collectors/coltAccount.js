import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView,
  Image,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

  // Update profile image when user prop changes
  useEffect(() => {
    setProfileImage(user?.profileImage || null);
  }, [user?.profileImage]);

  // Get user information with fallbacks
  const userName = user?.username || user?.displayName || 'Collector';
  const userEmail = user?.email || '';
  
  // Generate collector ID based on user data
  const collectorId = user?.collectorProfile?.collectorId || 
    `COL-${new Date().getFullYear()}-${String(user?.uid?.slice(-3) || Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
  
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

  const accountOptions = [
    { icon: 'notifications', label: 'Notifications', color: '#333', action: 'notifications' },
    { icon: 'help', label: 'Help & Support', color: '#333', action: 'help' },
    { icon: 'logout', label: 'Sign Out', color: '#f44336', action: 'signOut' },
  ];

  const handlePress = (action) => {
    if (action === 'signOut') {
      onClose();
      if (handleOptionPress) {
        // Small delay to let the animation finish
        setTimeout(() => {
          handleOptionPress(action);
        }, 300);
      }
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

  // Handle quick stats update (for demo purposes)
  const handleQuickStatsUpdate = () => {
    if (onUpdateCollectorStats) {
      Alert.alert(
        'Update Stats',
        'Simulate completing a collection?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Complete Collection',
            onPress: () => {
              const newStats = {
                todayCollections: todayCollections + 1,
                weeklyCollections: weeklyCollections + 1,
                completedJobs: completedJobs + 1,
                // Update rating slightly (simple simulation)
                rating: Math.min(5, rating + 0.1)
              };
              onUpdateCollectorStats(newStats);
              Alert.alert('Success', 'Collection completed! Stats updated.');
            }
          }
        ]
      );
    }
  };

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
                  onError={(error) => {
                    console.warn('Image load error:', error);
                    setProfileImage(null);
                  }}
                />
              ) : (
                <MaterialCommunityIcons name="truck" size={moderateScale(40)} color="white" />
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

          <View style={styles.profileRoleContainer}>
            <MaterialCommunityIcons name={'truck-delivery'} size={moderateScale(20)} color={'#00D084'}/>
            <Text style={styles.profileRole}>Waste Collector</Text>
          </View>
          
          {/* Dynamic Collector ID Badge */}
          <View style={styles.collectorBadge}>
            <Icon name="badge" size={moderateScale(16)} color="#00D084" />
            <Text style={styles.collectorId}>ID: {collectorId}</Text>
          </View>
        </View>

        {/* Dynamic Performance Stats */}
        <View style={styles.performanceSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Performance Overview</Text>
            {/* Demo button for updating stats */}
            <TouchableOpacity 
              style={styles.demoButton} 
              onPress={handleQuickStatsUpdate}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="plus-circle" size={moderateScale(16)} color="#00D084" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="calendar-today" size={moderateScale(24)} color="#4caf50" />
              <Text style={styles.statValue}>{todayCollections}</Text>
              <Text style={styles.statLabel}>Collections Today</Text>
            </View>
            
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="calendar-week" size={moderateScale(24)} color="#2196f3" />
              <Text style={styles.statValue}>{weeklyCollections}</Text>
              <Text style={styles.statLabel}>This Week</Text>
            </View>
            
            <View style={styles.statCard}>
              <MaterialCommunityIcons name="star" size={moderateScale(24)} color="#ff9800" />
              <Text style={styles.statValue}>{rating > 0 ? rating.toFixed(1) : 'N/A'}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
          </View>

          {/* Additional stats row */}
          <View style={styles.additionalStats}>
            <View style={styles.additionalStatItem}>
              <MaterialCommunityIcons name="check-circle" size={moderateScale(18)} color="#4caf50" />
              <Text style={styles.additionalStatText}>{completedJobs} Total Jobs</Text>
            </View>
            <View style={styles.additionalStatItem}>
              <MaterialCommunityIcons 
                name={availability === 'Available' ? 'clock-check' : 'clock-alert'} 
                size={moderateScale(18)} 
                color={availability === 'Available' ? '#4caf50' : '#ff9800'} 
              />
              <Text style={[
                styles.additionalStatText,
                { color: availability === 'Available' ? '#4caf50' : '#ff9800' }
              ]}>
                {availability}
              </Text>
            </View>
          </View>
        </View>

        {/* Dynamic Route Information */}
        <View style={styles.routeSection}>
          <Text style={styles.sectionTitle}>Current Route</Text>
          <View style={styles.routeCard}>
            <View style={styles.routeHeader}>
              <MaterialCommunityIcons name="map-marker-path" size={moderateScale(20)} color="#00D084" />
              <Text style={styles.routeName}>{currentRoute.name}</Text>
            </View>
            {currentRoute.remainingLocations > 0 ? (
              <View style={styles.routeDetails}>
                <View style={styles.routeDetail}>
                  <Icon name="location-on" size={moderateScale(16)} color="#666" />
                  <Text style={styles.routeDetailText}>
                    {currentRoute.remainingLocations} locations remaining
                  </Text>
                </View>
                <View style={styles.routeDetail}>
                  <Icon name="schedule" size={moderateScale(16)} color="#666" />
                  <Text style={styles.routeDetailText}>
                    Est. completion: {currentRoute.estimatedCompletion}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.noRouteText}>No active collections scheduled</Text>
            )}
          </View>
        </View>

        {/* Account Options */}
        <View style={styles.optionsSection}>
          <Text style={styles.sectionTitle}>Account Settings</Text>
          {accountOptions.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={styles.optionItem}
              onPress={() => handlePress(option.action)}
              activeOpacity={0.7}
            >
              <View style={styles.optionLeft}>
                <View style={[styles.optionIconContainer, { backgroundColor: option.color + '20' }]}>
                  <Icon name={option.icon} size={moderateScale(20)} color={option.color} />
                </View>
                <Text style={[styles.optionLabel, { color: option.color }]}>
                  {option.label}
                </Text>
              </View>
              <Icon name="chevron-right" size={moderateScale(20)} color="#999" />
            </TouchableOpacity>
          ))}
        </View>

        {/* App Version Info */}
        <View style={styles.versionSection}>
          <Text style={styles.versionText}>WasteWise Collector v1.0.0</Text>
          <Text style={styles.buildText}>Build 2024.01</Text>
        </View>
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
    backgroundColor: '#f8f9fa',
    zIndex: 1000,
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00D084',
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(50),
    paddingBottom: verticalScale(16),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  backButton: {
    padding: moderateScale(8),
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
  profileSection: {
    alignItems: 'center',
    paddingVertical: verticalScale(24),
    backgroundColor: 'white',
    marginTop: verticalScale(16),
    borderRadius: moderateScale(12),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  profileAvatarContainer: {
    position: 'relative',
    marginBottom: verticalScale(16),
  },
  profileAvatar: {
    width: moderateScale(80),
    height: moderateScale(80),
    borderRadius: moderateScale(40),
    backgroundColor: '#00D084',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  profileImage: {
    width: moderateScale(80),
    height: moderateScale(80),
    borderRadius: moderateScale(40),
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#333',
    borderRadius: moderateScale(12),
    padding: moderateScale(6),
    elevation: 2,
  },
  profileName: {
    fontSize: moderateScale(24),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  profileEmail: {
    fontSize: moderateScale(14),
    color: '#666',
    marginBottom: verticalScale(8),
  },
  profileRoleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00D084' + '20',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(16),
    marginBottom: verticalScale(12),
  },
  profileRole: {
    fontSize: moderateScale(14),
    color: '#00D084',
    fontWeight: '600',
    marginLeft: scale(6),
  },
  collectorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#00D084',
  },
  collectorId: {
    fontSize: moderateScale(12),
    color: '#333',
    fontWeight: 'bold',
    marginLeft: scale(4),
  },
  performanceSection: {
    backgroundColor: 'white',
    marginTop: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
  },
  demoButton: {
    padding: moderateScale(6),
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: verticalScale(16),
  },
  statCard: {
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingVertical: verticalScale(16),
    paddingHorizontal: scale(12),
    borderRadius: moderateScale(8),
    flex: 1,
    marginHorizontal: scale(4),
  },
  statValue: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
    marginTop: verticalScale(8),
  },
  statLabel: {
    fontSize: moderateScale(12),
    color: '#666',
    textAlign: 'center',
    marginTop: verticalScale(4),
  },
  additionalStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: verticalScale(12),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  additionalStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  additionalStatText: {
    fontSize: moderateScale(14),
    color: '#333',
    marginLeft: scale(6),
    fontWeight: '500',
  },
  routeSection: {
    backgroundColor: 'white',
    marginTop: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  routeCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: moderateScale(8),
    padding: scale(12),
  },
  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  routeName: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    marginLeft: scale(8),
  },
  routeDetails: {
    marginTop: verticalScale(8),
  },
  routeDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  routeDetailText: {
    fontSize: moderateScale(14),
    color: '#666',
    marginLeft: scale(6),
  },
  noRouteText: {
    fontSize: moderateScale(14),
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: verticalScale(8),
  },
  optionsSection: {
    backgroundColor: 'white',
    marginTop: verticalScale(16),
    borderRadius: moderateScale(12),
    padding: scale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: verticalScale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionIconContainer: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: scale(12),
  },
  optionLabel: {
    fontSize: moderateScale(16),
    fontWeight: '500',
  },
  versionSection: {
    alignItems: 'center',
    paddingVertical: verticalScale(24),
    marginBottom: verticalScale(20),
  },
  versionText: {
    fontSize: moderateScale(14),
    color: '#666',
    fontWeight: '500',
  },
  buildText: {
    fontSize: moderateScale(12),
    color: '#999',
    marginTop: verticalScale(4),
  },
});

export default CollectorAccountPage;