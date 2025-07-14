// frontend/AuthForm.js
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Platform,
  Animated, Image, StatusBar, Alert, ScrollView, TouchableWithoutFeedback,
  Keyboard, KeyboardAvoidingView, ActivityIndicator,
} from 'react-native';
import { scale, verticalScale } from 'react-native-size-matters';
import RNPickerSelect from 'react-native-picker-select';
import Icon from 'react-native-vector-icons/Ionicons';
import WelcomeModal from '../Screens/WelcomeModal';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import the 'auth' instance directly from your simplified Firebase config file
import { auth } from '../firebase'; // Adjust path if it's in a subfolder (e.g., './config/firebase')

// Import your custom API functions for backend communication
import { register, login } from '../api/auth';

const AuthForm = ({ type = 'login', onSubmit, toggleScreen }) => {
  const [showModal, setShowModal] = useState(false);
  useEffect(() => {
    const checkSeen = async () => {
      try {
        const seen = await AsyncStorage.getItem('seenModal');
        if (!seen) { setShowModal(true); } else { console.log('Modal already seen'); }
      } catch (error) { console.error("Failed to check AsyncStorage 'seenModal':", error); }
    };
    checkSeen();
  }, []);

  const isLogin = type === 'login';
  const appLogo = require('./oSense_profile.png');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPickerActive, setIsPickerActive] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(rotation, { toValue: isPickerActive ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [isPickerActive]);

  const rotateInterpolate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  const handleFormSubmit = async () => {
    if (!email || !password || (!isLogin && (!name || !role))) { Alert.alert('Validation Error', 'Please fill out all required fields.'); return; }
    if (!isLogin && !role) { Alert.alert('Validation Error', 'Please select your role.'); return; }

    setIsLoading(true);

    try {
      if (isLogin) {
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;
        const idToken = await user.getIdToken();
        const response = await login(idToken);
        Alert.alert('Success', 'Logged in successfully!');
        console.log('Login successful:', response);
        onSubmit(response.user);
      } else {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        const response = await register({ uid: user.uid, username: name, email: email, role: role });
        Alert.alert('Success', 'Account created successfully!');
        console.log('Registration successful:', response);
        onSubmit(response.user);
      }
      await AsyncStorage.setItem('seenModal', 'true');
    } catch (error) {
      console.error('Authentication Error:', error);
      let errorMessage = 'An unexpected error occurred.';
      if (error.code) {
        switch (error.code) {
          case 'auth/email-already-in-use': errorMessage = 'That email address is already in use!'; break;
          case 'auth/invalid-email': errorMessage = 'That email address is invalid!'; break;
          case 'auth/weak-password': errorMessage = 'Password should be at least 6 characters.'; break;
          case 'auth/wrong-password': case 'auth/user-not-found': case 'auth/invalid-credential': errorMessage = 'Invalid email or password.'; break;
          case 'auth/network-request-failed': errorMessage = 'Network error. Please check your internet connection.'; break;
          default: errorMessage = `Firebase Error: ${error.message}`; break;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }
      Alert.alert('Authentication Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardAvoidingContainer}>
      <ScrollView contentContainerStyle={styles.scrollContentContainer} keyboardShouldPersistTaps="handled">
        <WelcomeModal visible={showModal} onClose={() => setShowModal(false)} />
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.container}>
            <StatusBar barStyle={'dark-content'} />
            <View style={styles.logoContainer}>
              <Image source={appLogo} style={styles.logoImage} resizeMode="contain" />
            </View>
            <Text style={styles.title}>Welcome,</Text>
            <Text style={styles.subtitle}>{isLogin ? 'Login to your account' : 'Create an account to get started'}</Text>
            {!isLogin && (<TextInput placeholder="Enter your name" style={styles.input} value={name} onChangeText={setName} autoCapitalize="words" editable={!isLoading} />)}
            <TextInput placeholder="Enter your email" style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!isLoading} />
            <View style={styles.passwordInputContainer}>
              <TextInput placeholder="Enter your password" style={styles.passwordInput} secureTextEntry={!showPassword} value={password} onChangeText={setPassword} editable={!isLoading} />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIconContainer} disabled={isLoading}>
                <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={scale(24)} color="#999" />
              </TouchableOpacity>
            </View>
            {!isLogin && (
              <View>
                <RNPickerSelect onValueChange={(value) => setRole(value)} value={role} items={[{ label: 'Consumer', value: 'consumer' }, { label: 'Waste Collector', value: 'collector' },]}
                  placeholder={{ label: 'Select your role', value: null }} style={pickerSelectStyles} useNativeAndroidPickerStyle={false}
                  onOpen={() => setIsPickerActive(true)} onClose={() => setIsPickerActive(false)} disabled={isLoading}
                  Icon={() => (<View style={{ position: 'absolute', right: 10, top: 12 }}><Animated.View style={{ transform: [{ rotate: rotateInterpolate }] }}><Icon name="chevron-down" size={scale(28)} color="#999" /></Animated.View></View>)}
                />
              </View>
            )}
            <TouchableOpacity style={styles.button} onPress={handleFormSubmit} disabled={isLoading}>
              {isLoading ? (<ActivityIndicator color="#fff" />) : (<Text style={styles.buttonText}>{isLogin ? 'Login' : 'Create Account'}</Text>)}
            </TouchableOpacity>
            <Text style={styles.footer}>{isLogin ? `Don't have an account? ` : 'Already have an account? '}<Text style={styles.link} onPress={toggleScreen}>{isLogin ? 'Register' : 'Login'}</Text></Text>
          </View>
        </TouchableWithoutFeedback>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardAvoidingContainer: { 
    flex: 1, 
    backgroundColor: '#fffff0', 
  },
  scrollContentContainer: { 
    flexGrow: 1, justifyContent: 'center', backgroundColor: '#fffff0', },
  container: { padding: scale(20), },
  logoContainer: { width: '100%', height: verticalScale(150), alignItems: 'center', justifyContent: 'center', marginBottom: verticalScale(10), alignSelf: 'center', },
  logoImage: { width: '100%', height: '100%', },
  title: { fontSize: scale(24), fontWeight: 'bold', marginBottom: verticalScale(10), },
  subtitle: { fontSize: scale(14), marginBottom: verticalScale(20), color: '#777', },
  input: { height: verticalScale(50), borderWidth: 1, borderColor: '#ccc', borderRadius: scale(8), paddingHorizontal: scale(10), marginBottom: verticalScale(15), fontSize: scale(14), backgroundColor: '#f9f9f9', },
  passwordInputContainer: { flexDirection: 'row', alignItems: 'center', height: verticalScale(50), borderWidth: 1, borderColor: '#ccc', borderRadius: scale(8), marginBottom: verticalScale(15), backgroundColor: '#f9f9f9', },
  passwordInput: { flex: 1, paddingHorizontal: scale(10), fontSize: scale(14), },
  eyeIconContainer: { paddingHorizontal: scale(10), paddingVertical: verticalScale(10), },
  button: { backgroundColor: '#00ff88', paddingVertical: verticalScale(12), borderRadius: scale(8), marginTop: verticalScale(10), },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: scale(16), textAlign: 'center', },
  socialIcons: { alignItems: 'center', marginTop: verticalScale(20), },
  footer: { textAlign: 'center', marginTop: verticalScale(20), fontSize: scale(12), },
  link: { color: '#00ff88', fontWeight: 'bold', },
});

const pickerSelectStyles = StyleSheet.create({
  inputIOS: { height: verticalScale(50), 
    borderColor: '#ccc', borderWidth: 1, borderRadius: scale(8), paddingHorizontal: scale(10), marginBottom: verticalScale(15), fontSize: scale(15), backgroundColor: '#f9f9f9', color: '#000', paddingRight: scale(40), },
  inputAndroid: { height: verticalScale(50), borderColor: '#ccc', borderWidth: 1, borderRadius: scale(8), paddingHorizontal: scale(10), marginBottom: verticalScale(15), fontSize: scale(15), backgroundColor: '#f9f9f9', color: '#000', paddingRight: scale(40), },
  placeholder: { color: '#999', },
});

export default AuthForm;