import React, { useEffect, useState } from 'react';
import { View, StatusBar, StyleSheet, Text, SafeAreaView } from 'react-native';
//import MapboxGL from '@rnmapbox/maps';
import AuthForm from './F_components/Forms/AuthForm';
import './F_components/firebase'; // Firebase config
import HomeScreen from './F_components/Users/homeScreen';
import navHome from './F_components/Users/appNavigator'
import App1 from './clearCache';
import OpenStreetMapsComponent from './F_components/renderMaps/OpenStreetMapViewer';




//MapboxGL.setAccessToken(null); // Required for MapLibre
//import mapTest from './F_components/Screens/mapTest';

const App = () => {
  // 🔐 Auth screen toggle logic
  const [screen, setScreen] = useState('login');
  const toggleScreen = () => {
    setScreen(screen === 'login' ? 'signup' : 'login');
  };
  const toggleUser = () => {
    setScreen(screen === 'user' ? 'customer' : 'wasteCollector');
  };
  const handleSubmit = (data) => {
    console.log('Form submitted:', data);
  };

  return (
    <View style={{ flex: 1 }}>
      <StatusBar barStyle='dark-content' hidden={false} />
      {/* <AuthForm type={screen} toggleScreen={toggleScreen} onSubmit={handleSubmit} />  */}
      <HomeScreen />
      {/* <OpenStreetMapsComponent /> */}



      
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    paddingTop: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
    color: '#333',
  },
  mapContainer: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    marginHorizontal: 10,
    marginBottom: 10,
  },
});

export default App;
