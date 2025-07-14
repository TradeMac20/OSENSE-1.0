import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';

// Screens
import HomeScreen from './homeScreen';
import Account from './accountScreen';
import SideDrawer from './drawerContent';
import BottomSheet from './bottomSheetDrawer';

//Taps Components
import ChangePasswordComponent from './Taps/changePassword';
import Transactions from './Taps/Transactions';
import Notifications from './Taps/Notifications';
import Help from './Taps/Help';
import ForgotPasswordComponent from './Taps/forgotPassword';
import PayBill from './Taps/payBill';
import RegisterBin from './Taps/registerBin';
import SettingsComponent from './Taps/Settings';
import Signout from './Taps/signOut';

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

// Account Stack Navigator
function AccountStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Account" component={Account} />
      <Stack.Screen name="ChangePasswordComponent" component={ChangePasswordComponent} />
      <Stack.Screen name="Transactions" component={Transactions} />
      <Stack.Screen name="Notifications" component={Notifications} />
      <Stack.Screen name="Help" component={Help} />
      <Stack.Screen name="SignOut" component={Signout} />
    </Stack.Navigator>
  );
}

// Menu Stack Navigator
function MenuStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name='Menu' component={SideDrawer} />
      <Stack.Screen name='RegisterBin' component={RegisterBin} />
      <Stack.Screen name='PayBill' component={PayBill} />
      <Stack.Screen name="SettingsComponent" component={SettingsComponent} />
    </Stack.Navigator>
  );
}

// Main Stack Navigator (contains most of your screens)
function MainStack() {
  return (
    <Stack.Navigator initialRouteName='Home' screenOptions={{ headerShown: false }}>
      <Stack.Screen name='Home' component={HomeScreen} />
      <Stack.Screen name='Menu' component={MenuStack} />
      <Stack.Screen name='BottomSheet' component={BottomSheet} />
      <Stack.Screen name='Account' component={AccountStack} />
    </Stack.Navigator>
  );
}

// Option 1: If you want just stack navigation (recommended)
export default function navHome() {
  return (
    <NavigationContainer>
      <MainStack />
    </NavigationContainer>
  );
}

// Option 2: If you want to keep drawer navigation, uncomment this instead:
/*
function DrawerNavigator() {
  return (
    <Drawer.Navigator screenOptions={{ headerShown: false }}>
      <Drawer.Screen name="MainStack" component={MainStack} options={{ title: 'Home' }} />
      <Drawer.Screen name="AccountStack" component={AccountStack} options={{ title: 'Account' }} />
    </Drawer.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <DrawerNavigator />
    </NavigationContainer>
  );
}
*/