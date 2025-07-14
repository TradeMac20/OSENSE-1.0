// homeScreen.js - Updated with modal-based search and simplified search handling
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
  Keyboard
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

import SideDrawer from './drawerContent'
import AccountPage from './accountScreen';
import SearchBar from './searchBar';
import BottomSheet from './bottomSheetDrawer';
import MapView from '../renderMaps/map';

//Screens for AboutScreen
import ChangePasswordComponent from './Taps/changePassword';
import Transactions from './Taps/Transactions';
import Notifications from './Taps/Notifications';
import Help from './Taps/Help';
import Signout from './Taps/signOut';

//Screens for DrawerContent
import AboutScreen from './Taps/About';
import SettingsComponent from './Taps/Settings';
import RegisterBin from './Taps/registerBin';
import PayBill from './Taps/payBill';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH;
const BOTTOM_SHEET_MIN_HEIGHT = 0.1 * SCREEN_HEIGHT;
const BOTTOM_SHEET_MAX_HEIGHT = SCREEN_HEIGHT;

const HomeScreen = () => {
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
      case 'changePassword':
        setCurrentPage('ChangePasswordComponent');
        console.log('Navigating to Change Password');
        break;
      case 'transactions':
        setCurrentPage('Transactions');
        console.log('Navigating to Transactions');
        break;
      case 'notifications':
        setCurrentPage('Notifications');
        console.log('Navigating to Notifications');
        break;
      case 'help':
        setCurrentPage('Help');
        console.log('Navigating to Help');
        break;
      case 'signOut':
        handleSignOut();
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
      case 'registerBin':
        setCurrentPage('RegisterBin');
        console.log('Navigating to Register Bin');
        break;
      case 'payBill':
        setCurrentPage('PayBill');
        console.log('Navigating to Pay Bill');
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

  // Handle sign out
  const handleSignOut = () => {
    // Add your sign out logic here
    console.log('Signing out...');
    setCurrentPage('login'); // or whatever your login page is called
    // You might want to clear user data, tokens, etc.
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
      case 'ChangePasswordComponent':
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <ChangePasswordComponent goBack={() => setCurrentPage('home')} />
          </Modal>
        );

      case 'Transactions':
         return (
          <Modal visible={true} transparent={false} animationType="slide">
            <Transactions goBack={() => setCurrentPage('home')} />
          </Modal>
        );
      case 'Notifications':
         return (
          <Modal visible={true} transparent={false} animationType="slide">
            <Notifications goBack={() => setCurrentPage('home')} />
          </Modal>
        );
      case 'Help':
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <Help goBack={() => setCurrentPage('home')} />
          </Modal>
        );
      default:
        return null;
    }
  };

  //Rendering the menu screens
  const renderMenuPage = () => {
    switch (currentPage) {
      case 'RegisterBin': 
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <RegisterBin goBack={() => setCurrentPage('home')} />
          </Modal>
        );
      case 'PayBill': 
        return (
          <Modal visible={true} transparent={false} animationType="slide">
            <PayBill goBack={() => setCurrentPage('home')} />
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
            <SettingsComponent goBack={() => setCurrentPage('home')} />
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
            <MapView />
          </View>
        </View>
      </TouchableWithoutFeedback>

      {/* Side Drawer */}
      <SideDrawer
        visible={sideDrawerVisible}
        animatedValue={sideDrawerAnim}
        onClose={toggleSideDrawer}
        onNavigate={handleMenuNavigation}
      />

      {/* Account Page */}
      <AccountPage
        visible={accountPageVisible}
        animatedValue={accountPageAnim}
        onClose={toggleAccountPage}
        onNavigate={handleAccountNavigation}
      />

      {/* Bottom Sheet */}
      {isBottomSheetVisible && (
        <BottomSheet
          isVisible={isBottomSheetVisible}
          onVisibilityChange={setIsBottomSheetVisible}
          hideOnKeyboard={true}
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

export default HomeScreen;