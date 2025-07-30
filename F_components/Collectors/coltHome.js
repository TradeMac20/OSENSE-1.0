// collectorHomeScreen.js - Updated with user data management
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Animated,
  Dimensions,
  Modal,
  TouchableWithoutFeedback,
  Keyboard,
  Alert
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import CollectorSideDrawer from './coltMenu'
import CollectorAccountPage from './coltAccount';
import SearchBar from '../Users/searchBar';
import CollectorBSheet from './coltBSheet';
//import OfflineMapScreen from '../renderMaps/BinMap';
import OpenStreetMapComponent from '../renderMaps/OpenStreetMapViewer'

//Screens for Collector Account (Notifications and Help only, plus signout)
import Notifications from '../Users/Taps/Notifications';
import Help from './Taps/coltHelp';

//Screens for Collector DrawerContent (Home, Schedule Pickup, About, Settings)
import AboutScreen from '../Users/Taps/About';
import SettingsComponent from '../Users/Taps/Settings';
import SchedulePickup from './Taps/scheduleBins';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH;
const BOTTOM_SHEET_MIN_HEIGHT = 0.1 * SCREEN_HEIGHT;
const BOTTOM_SHEET_MAX_HEIGHT = SCREEN_HEIGHT;

const CollectorHomeScreen = ({ onLogout, user: initialUser }) => {
  // User data state with collector-specific defaults
  const [userData, setUserData] = useState(initialUser || {
    username: 'Collector',
    email: '',
    role: 'collector',
    profileImage: null,
    collectorProfile: {
      collectorId: `COL-${new Date().getFullYear()}-001`,
      todayCollections: 0,
      weeklyCollections: 0,
      rating: 0,
      completedJobs: 0,
      availability: 'Available',
      currentRoute: {
        name: 'No active route',
        remainingLocations: 0,
        estimatedCompletion: 'N/A'
      }
    }
  });

  // Other state variables
  const [sideDrawerVisible, setSideDrawerVisible] = useState(false);
  const [accountPageVisible, setAccountPageVisible] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [showBSheet, setShowBSheet] = useState(false);
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(true);
  const [currentPage, setCurrentPage] = useState('home');
  
  // Animated values
  const sideDrawerAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const accountPageAnim = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const BottomSheetAnim = useRef(new Animated.Value(SCREEN_HEIGHT - BOTTOM_SHEET_MAX_HEIGHT)).current;

  // Reference for search input
  const searchInputRef = useRef(null);

  // Load user data from storage on component mount
  useEffect(() => {
    loadUserData();
  }, []);

  // Update userData when initialUser prop changes
  useEffect(() => {
    if (initialUser) {
      setUserData(prevData => ({
        ...prevData,
        ...initialUser,
        // Ensure collector profile exists
        collectorProfile: {
          ...prevData.collectorProfile,
          ...initialUser.collectorProfile
        }
      }));
    }
  }, [initialUser]);

  // Load user data from AsyncStorage
  const loadUserData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('userData');
      if (storedUserData) {
        const parsedUserData = JSON.parse(storedUserData);
        setUserData(prevData => ({
          ...prevData,
          ...parsedUserData,
          // Ensure collector profile exists
          collectorProfile: {
            ...prevData.collectorProfile,
            ...parsedUserData.collectorProfile
          }
        }));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  // Save user data to AsyncStorage
  const saveUserData = async (newUserData) => {
    try {
      await AsyncStorage.setItem('userData', JSON.stringify(newUserData));
    } catch (error) {
      console.error('Error saving user data:', error);
    }
  };

  // Handle profile image update
  const handleProfileImageUpdate = async (imageUri, imageData) => {
    try {
      const updatedUserData = {
        ...userData,
        profileImage: imageUri
      };
      
      setUserData(updatedUserData);
      await saveUserData(updatedUserData);
      
      console.log('Profile image updated:', imageUri);
      
      // Optional: Upload to your backend server
      // await uploadProfileImage(userData.uid, imageData);
      
    } catch (error) {
      console.error('Error updating profile image:', error);
      Alert.alert('Error', 'Failed to update profile image');
    }
  };

  // Update user data function (can be called from child components)
  const updateUserData = async (updates) => {
    try {
      const updatedUserData = {
        ...userData,
        ...updates,
        // Handle nested collector profile updates
        collectorProfile: {
          ...userData.collectorProfile,
          ...(updates.collectorProfile || {})
        }
      };
      
      setUserData(updatedUserData);
      await saveUserData(updatedUserData);
      
      console.log('User data updated:', updatedUserData);
      
    } catch (error) {
      console.error('Error updating user data:', error);
      Alert.alert('Error', 'Failed to update user data');
    }
  };

  // Update collector stats (for when completing jobs, etc.)
  const updateCollectorStats = async (statsUpdate) => {
    try {
      const updatedCollectorProfile = {
        ...userData.collectorProfile,
        ...statsUpdate
      };

      const updatedUserData = {
        ...userData,
        collectorProfile: updatedCollectorProfile
      };
      
      setUserData(updatedUserData);
      await saveUserData(updatedUserData);
      
      console.log('Collector stats updated:', statsUpdate);
      
    } catch (error) {
      console.error('Error updating collector stats:', error);
      Alert.alert('Error', 'Failed to update collector stats');
    }
  };

  // Effect to hide bottom sheet when menus are open or search is active
  useEffect(() => {
    const shouldHideBottomSheet = sideDrawerVisible || accountPageVisible || searchFocused;
    setIsBottomSheetVisible(!shouldHideBottomSheet);
  }, [sideDrawerVisible, accountPageVisible, searchFocused]);

  // Effect to handle keyboard events
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
      // Additional keyboard show handling if needed
    });
    
    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      // Additional keyboard hide handling if needed
    });

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  // Toggle side drawer
  const toggleSideDrawer = () => {
    const toValue = sideDrawerVisible ? -DRAWER_WIDTH : 0;
    Animated.timing(sideDrawerAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
    }).start();
    setSideDrawerVisible(!sideDrawerVisible);
  };

  // Toggle account page
  const toggleAccountPage = () => {
    const toValue = accountPageVisible ? SCREEN_WIDTH : 0;
    Animated.timing(accountPageAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
    }).start();
    setAccountPageVisible(!accountPageVisible);
  };

  // Toggle bottom sheet
  const toggleBSheet = () => {
    const toValue = showBSheet ? SCREEN_HEIGHT - BOTTOM_SHEET_MAX_HEIGHT : SCREEN_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT;
    Animated.timing(BottomSheetAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
    }).start();
    setShowBSheet(!showBSheet);
  };

  // Handle navigation from search
  const handleSearchNavigation = (navigationAction) => {
    switch (navigationAction.type) {
      case 'menu':
        handleMenuNavigation(navigationAction.action);
        break;
      case 'account':
        if (navigationAction.action === 'toggle') {
          toggleAccountPage();
        } else {
          // Handle direct account actions
          handleAccountNavigation(navigationAction.action);
        }
        break;
      default:
        break;
    }
  };

  // Handle search state changes
  const handleSearchStateChange = (focused) => {
    setSearchFocused(focused);
  };

  // Handle navigation from account page
  const handleAccountNavigation = (action) => {
    switch (action) {
      case 'notifications':
        setCurrentPage('Notifications');
        console.log('Navigating to Notifications');
        break;
      case 'help':
        setCurrentPage('Help');
        console.log('Navigating to Help');
        break;
      case 'signOut':
        handleSignOut('signOut');
        break;
      default:
        break;
    }
  };

  //Handle navigation from menu page
  const handleMenuNavigation = (action) => {
    switch (action) {
      case 'home':
        setCurrentPage('home');
        console.log('Navigating to Home');
        break;
      case 'schedulePickup':
        setCurrentPage('SchedulePickup');
        console.log('Navigating to Schedule Pickup');
        break;
      case 'about':
        setCurrentPage('AboutScreen');
        console.log('Navigating to About');
        break;
      case 'settings':
        setCurrentPage('SettingsComponent');
        console.log('Navigating to Settings');
        break;
      default:
        break;
    }
  };

  // Handle sign out with confirmation
  const handleSignOut = (action) => {
    if (action === 'signOut') {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Sign Out',
            style: 'destructive',
            onPress: async () => {
              try {
                // Clear user data and preferences
                await AsyncStorage.multiRemove(['userData', 'userPreferences', 'tempData']);
                console.log('Signing out...');
                // Call the logout function passed from parent
                onLogout();
              } catch (error) {
                console.error('Error during sign out:', error);
                Alert.alert('Error', 'Failed to sign out. Please try again.');
              }
            },
          },
        ]
      );
    }
  };

  // Handle tapping outside to dismiss any open menus
  const handleTapOutside = () => {
    // Close drawers if they're open
    if (sideDrawerVisible || accountPageVisible) {
      closeAllMenus();
    }
  };

  // Close all menus
  const closeAllMenus = () => {
    if (sideDrawerVisible) toggleSideDrawer();
    if (accountPageVisible) toggleAccountPage();
  };

  // Rendering the account screens
  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'Notifications':
         return (
          <Modal visible={true} transparent={false} animationType="slide">
            <Notifications 
              goBack={() => setCurrentPage('home')} 
              userData={userData}
            />
          </Modal>
        );
      case 'Help':
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <Help 
              goBack={() => setCurrentPage('home')} 
              userData={userData}
            />
          </Modal>
        );
      default:
        return null;
    }
  };

  //Rendering the menu screens
  const renderMenuPage = () => {
    switch (currentPage) {
      case 'SchedulePickup': 
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <SchedulePickup 
              goBack={() => setCurrentPage('home')} 
              userData={userData}
              onUpdateCollectorStats={updateCollectorStats}
            />
          </Modal>
        );
      case 'AboutScreen': 
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <AboutScreen goBack={() => setCurrentPage('home')} />
          </Modal>
        );
      case 'SettingsComponent':
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <SettingsComponent 
              goBack={() => setCurrentPage('home')} 
              userData={userData}
              onUpdateUserData={updateUserData}
            />
          </Modal>
        );
      default:
        return null;
    }
  };

  // If not on home page, show the appropriate screen
  if (currentPage !== 'home') {
    return (
      <>
        {renderCurrentPage()}
        {renderMenuPage()}
      </>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#00D084" />
      
      <TouchableWithoutFeedback onPress={handleTapOutside}>
        <View style={styles.mainContent}>
          {/* Header with Search */}
          <View style={styles.headerContainer}>
            <View style={styles.header}>
              <TouchableOpacity onPress={toggleSideDrawer} style={styles.menuButton}>
                <Icon name="menu" size={moderateScale(24)} color="white" />
              </TouchableOpacity>
              
              <SearchBar
                ref={searchInputRef}
                onNavigate={handleSearchNavigation}
                onSearchStateChange={handleSearchStateChange}
              />
              
              <TouchableOpacity onPress={toggleAccountPage} style={styles.accountButton}>
                <Icon name="account-circle" size={moderateScale(24)} color="white" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Map Area */}
          <View style={styles.mapContainer}>
            <OpenStreetMapComponent />
          </View>
        </View>
      </TouchableWithoutFeedback>

      {/* Side Drawer - Collector version */}
      <CollectorSideDrawer
        visible={sideDrawerVisible}
        animatedValue={sideDrawerAnim}
        onClose={toggleSideDrawer}
        onNavigate={handleMenuNavigation}
        userData={userData}
      />

      {/* Account Page - Collector version */}
      <CollectorAccountPage
        visible={accountPageVisible}
        animatedValue={accountPageAnim}
        onClose={toggleAccountPage}
        onNavigate={handleAccountNavigation}
        handleOptionPress={handleSignOut}
        user={userData}
        onProfileImageUpdate={handleProfileImageUpdate}
        onUpdateCollectorStats={updateCollectorStats}
      />

      {/* Bottom Sheet */}
      {isBottomSheetVisible && (
        <CollectorBSheet
          isVisible={isBottomSheetVisible}
          onVisibilityChange={setIsBottomSheetVisible}
          hideOnKeyboard={true}
          userData={userData}
          onUpdateCollectorStats={updateCollectorStats}
        />
      )}

      {/* Overlay for drawers */}
      {(sideDrawerVisible || accountPageVisible) && (
        <TouchableOpacity
          style={styles.overlay}
          onPress={closeAllMenus}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  mainContent: {
    flex: 1,
  },
  headerContainer: {
    zIndex: 1000, // Ensure header container is above map
    elevation: 10, // For Android
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00D084',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    paddingTop: verticalScale(32),
    zIndex: 1001, // Header above header container
  },
  menuButton: {
    marginRight: scale(12),
    padding: scale(4),
  },
  accountButton: {
    marginLeft: scale(12),
    padding: scale(4),
  },
  mapContainer: {
    flex: 1,
    backgroundColor: '#e8f5e8',
    zIndex: 1, // Map has lower z-index than header
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 999,
  },
});

export default CollectorHomeScreen;