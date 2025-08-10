// collectorHomeScreen.js - Fixed version with optimized re-rendering
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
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
import ChangePasswordComponent from '../Users/Taps/changePassword';

//Screens for Collector Account (Notifications and Help only, plus signout)
import Notifications from '../Users/Taps/Notifications';
import Help from './Taps/coltHelp';

//Screens for Collector DrawerContent (Home, Schedule Pickup, About, Settings)
import AboutScreen from '../Users/Taps/About';
import SettingsComponent from '../Users/Taps/Settings';
import SchedulePickup from './Taps/scheduleBins';
import CollectorIntegratedBinMap from '../renderMaps/collectorMapView';

import { useAuth } from '../../AuthContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH;
const BOTTOM_SHEET_MIN_HEIGHT = 0.1 * SCREEN_HEIGHT;
const BOTTOM_SHEET_MAX_HEIGHT = SCREEN_HEIGHT;

const CollectorHomeScreen = ({ onLogout }) => {
  const { user: authUser, isAuthenticated, refreshUser } = useAuth();
  
  // FIXED: Stable user ID reference to prevent unnecessary effects
  const userIdRef = useRef(null);
  const [userData, setUserData] = useState(null);
  
  // FIXED: Only initialize userData when authUser actually changes
  useEffect(() => {
    if (authUser && authUser.id !== userIdRef.current) {
      console.log('CollectorHomeScreen - Auth user changed:', {
        id: authUser.id,
        username: authUser.username,
        email: authUser.email,
        role: authUser.role
      });
      
      userIdRef.current = authUser.id;
      
      const initializedUserData = {
        ...authUser,
        collectorProfile: {
          collectorId: `COL-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`,
          todayCollections: 0,
          weeklyCollections: 0,
          rating: 0,
          completedJobs: 0,
          availability: 'Available',
          currentRoute: {
            name: 'No active route',
            remainingLocations: 0,
            estimatedCompletion: 'N/A'
          },
          ...(authUser.collectorProfile || {})
        }
      };
      
      setUserData(initializedUserData);
    } else if (!authUser) {
      userIdRef.current = null;
      setUserData(null);
    }
  }, [authUser?.id]); // FIXED: Only depend on user ID

  // Other state variables
  const [sideDrawerVisible, setSideDrawerVisible] = useState(false);
  const [accountPageVisible, setAccountPageVisible] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [showBSheet, setShowBSheet] = useState(false);
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(true);
  const [currentPage, setCurrentPage] = useState('home');
  
  // Animated values - FIXED: Use refs to prevent recreation
  const sideDrawerAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const accountPageAnim = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const BottomSheetAnim = useRef(new Animated.Value(SCREEN_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT)).current;

  // Reference for search input
  const searchInputRef = useRef(null);

  // FIXED: Memoized save function with stable reference
  const saveUserData = useCallback(async (data) => {
    if (!data) return;
    
    try {
      await AsyncStorage.setItem('userData', JSON.stringify(data));
      console.log('User data saved successfully');
    } catch (error) {
      console.error('Error saving user data:', error);
    }
  }, []);

  const updateUserData = useCallback(async (updates) => {
    if (!userData) return;
    
    try {
      const updatedUserData = {
        ...userData,
        ...updates,
        collectorProfile: {
          ...userData.collectorProfile,
          ...(updates.collectorProfile || {})
        }
      };
      
        setUserData(updatedUserData);
        await saveUserData(updatedUserData);
        
        console.log('User data updated successfully');
        
      } catch (error) {
        console.error('Error updating user data:', error);
        Alert.alert('Error', 'Failed to update user data');
      }
    }, [userData?.id, saveUserData]); 

  // FIXED: Stable profile image update function
  const handleProfileImageUpdate = useCallback(async (imageUri, imageData) => {
    if (!userData) return;
    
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
  }, [userData?.id, saveUserData]); // FIXED: Depend on userData.id only

  // FIXED: Depend on userData.id only

  // FIXED: Stable collector stats update
  const updateCollectorStats = useCallback(async (statsUpdate) => {
    if (!userData?.collectorProfile) return;
    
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
  }, [userData?.id, userData?.collectorProfile, saveUserData]); // FIXED: Specific dependencies

  // FIXED: Memoized bottom sheet visibility logic
  const shouldHideBottomSheet = useMemo(() => {
    return sideDrawerVisible || accountPageVisible || searchFocused;
  }, [sideDrawerVisible, accountPageVisible, searchFocused]);

  // FIXED: Effect with stable dependencies
  useEffect(() => {
    setIsBottomSheetVisible(!shouldHideBottomSheet);
  }, [shouldHideBottomSheet]);

  // FIXED: Simplified keyboard handling with cleanup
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

  // FIXED: Stable animation functions
  const toggleSideDrawer = useCallback(() => {
    const toValue = sideDrawerVisible ? -DRAWER_WIDTH : 0;
    Animated.timing(sideDrawerAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
    }).start();
    setSideDrawerVisible(!sideDrawerVisible);
  }, [sideDrawerVisible, sideDrawerAnim]);

  const toggleAccountPage = useCallback(() => {
    const toValue = accountPageVisible ? SCREEN_WIDTH : 0;
    Animated.timing(accountPageAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
    }).start();
    setAccountPageVisible(!accountPageVisible);
  }, [accountPageVisible, accountPageAnim]);

  const toggleBSheet = useCallback(() => {
    const toValue = showBSheet ? SCREEN_HEIGHT - BOTTOM_SHEET_MAX_HEIGHT : SCREEN_HEIGHT - BOTTOM_SHEET_MIN_HEIGHT;
    Animated.timing(BottomSheetAnim, {
      toValue,
      duration: 300,
      useNativeDriver: false,
    }).start();
    setShowBSheet(!showBSheet);
  }, [showBSheet, BottomSheetAnim]);

  // FIXED: Stable navigation handlers
  const handleSearchNavigation = useCallback((navigationAction) => {
    switch (navigationAction.type) {
      case 'menu':
        handleMenuNavigation(navigationAction.action);
        break;
      case 'account':
        if (navigationAction.action === 'toggle') {
          toggleAccountPage();
        } else {
          handleAccountNavigation(navigationAction.action);
        }
        break;
      default:
        break;
    }
  }, []); // FIXED: Empty deps since it only calls other stable functions

  const handleSearchStateChange = useCallback((focused) => {
    setSearchFocused(focused);
  }, []);

  const handleAccountNavigation = useCallback((action) => {
    switch (action) {
      case 'notifications':
        setCurrentPage('Notifications');
        break;
      case 'help':
        setCurrentPage('Help');
        break;
      case 'signOut':
        handleSignOut('signOut');
        break;
      case 'changePassword':
        setCurrentPage('ChangePasswordComponent');
        break;
      default:
        break;
    }
  }, []); // FIXED: Empty deps

  const handleMenuNavigation = useCallback((action) => {
    switch (action) {
      case 'home':
        setCurrentPage('home');
        break;
      case 'schedulePickup':
        setCurrentPage('SchedulePickup');
        break;
      case 'about':
        setCurrentPage('AboutScreen');
        break;
      case 'settings':
        setCurrentPage('SettingsComponent');
        break;
      default:
        break;
    }
  }, []); // FIXED: Empty deps

  // FIXED: Stable sign out handler
  const handleSignOut = useCallback((action) => {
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
                await AsyncStorage.multiRemove(['userData', 'userPreferences', 'tempData']);
                console.log('Signing out...');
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
  }, [onLogout]);

  // FIXED: Stable tap handlers
  const handleTapOutside = useCallback(() => {
    if (sideDrawerVisible || accountPageVisible) {
      closeAllMenus();
    }
  }, [sideDrawerVisible, accountPageVisible]);

  const closeAllMenus = useCallback(() => {
    if (sideDrawerVisible) toggleSideDrawer();
    if (accountPageVisible) toggleAccountPage();
  }, [sideDrawerVisible, accountPageVisible, toggleSideDrawer, toggleAccountPage]);

  // FIXED: Stable page renderers with specific dependencies
  const renderCurrentPage = useCallback(() => {
    if (!userData) return null;
    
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

        case 'ChangePasswordComponent':
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <ChangePasswordComponent 
              goBack={() => setCurrentPage('home')} 
              userData={userData}
              onUpdateUserData={updateUserData}
            />
          </Modal>
        );
      default:
        return null;
    }
  }, [currentPage, userData?.id]); 

  const renderMenuPage = useCallback(() => {
    if (!userData) return null;
    
    switch (currentPage) {
      case 'SchedulePickup': 
        return (
          <Modal 
            visible={true} 
            transparent={false} 
            animationType="slide"
            presentationStyle="fullScreen"
          >
            <View style={{ flex: 1 }}>
              <SchedulePickup 
                goBack={() => setCurrentPage('home')} 
                userData={userData}
                onUpdateCollectorStats={updateCollectorStats}
              />
            </View>
          </Modal>
        );
      case 'AboutScreen': 
        return (
          <Modal 
            visible={true} 
            transparent={false} 
            animationType="slide"
            presentationStyle="fullScreen"
          >
            <View style={{ flex: 1 }}>
              <AboutScreen goBack={() => setCurrentPage('home')} />
            </View>
          </Modal>
        );
      case 'SettingsComponent':
        return (
          <Modal 
            visible={true} 
            transparent={false} 
            animationType="slide"
            presentationStyle="fullScreen"
          >
            <View style={{ flex: 1 }}>
              <SettingsComponent 
                goBack={() => setCurrentPage('home')} 
                userData={userData}
                onUpdateUserData={updateUserData}
              />
            </View>
          </Modal>
        );
      default:
        return null;
    }
  }, [currentPage, userData?.id, updateCollectorStats, updateUserData]); // FIXED: Specific dependencies

  // Early return if no user data
  if (!userData) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#00C853" />
        <View style={styles.loadingContainer}>
          <Icon name="hourglass-empty" size={48} color="#ccc" />
        </View>
      </SafeAreaView>
    );
  }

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
      <StatusBar barStyle="light-content" backgroundColor="#00C853" />
      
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

          {/* Map Area - FIXED: Only render when userData is stable */}
          <View style={styles.mapContainer}>
            <CollectorIntegratedBinMap key={userData.id} />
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
        handleOptionPress={handleAccountNavigation}
        user={authUser}
        onProfileImageUpdate={handleProfileImageUpdate}
        onUpdateCollectorStats={updateCollectorStats}
      />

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainContent: {
    flex: 1,
  },
  headerContainer: {
    zIndex: 1000,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    paddingTop: verticalScale(40),
    zIndex: 1001,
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
    zIndex: 1,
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