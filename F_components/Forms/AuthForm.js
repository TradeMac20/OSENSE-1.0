// frontend/AuthForm.js
import React, { useState, useEffect } from 'react';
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
import { auth } from '../firebase';
import { register, login } from '../api/auth';

const AuthForm = ({ type = 'login', onSubmit, toggleScreen }) => {
  const [showModal, setShowModal] = useState(false);
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const isLogin = type === 'login';
  const appLogo = require('./oSense_profile.png');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const checkSeen = async () => {
      try {
        const seen = await AsyncStorage.getItem('seenModal');
        if (!seen) setShowModal(true);
      } catch (error) {
        console.error("Failed to check AsyncStorage 'seenModal':", error);
      }
    };
    checkSeen();
  }, []);

  const sendEmailVerification = async (user) => {
    try {
      await user.sendEmailVerification();
      Alert.alert('Verification Email Sent', 'Please check your email and verify it.');
    } catch (error) {
      console.error('Error sending verification email:', error);
      Alert.alert('Error', 'Failed to send verification email.');
    }
  };

  const checkEmailVerification = async () => {
    setIsCheckingVerification(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        Alert.alert('Error', 'User not found. Please log in again.');
        setShowEmailVerification(false);
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
      await currentUser.reload();

      if (currentUser.emailVerified) {
        let response;
        if (isLogin) {
          const idToken = await currentUser.getIdToken();
          response = await login(idToken);
        } else {
          response = await register({
            uid: currentUser.uid,
            username: name,
            email: currentUser.email,
            role: role,
          });
        }

        //if (!response || !response.user) throw new Error('Server error');
        Alert.alert('Success', `${isLogin ? 'Login' : 'Registration'} successful!`);
        setShowEmailVerification(false);
        onSubmit(response.user);
      } else {
        Alert.alert(
          'Email Not Verified',
          'Please verify your email.',
          [
            {
              text: 'Resend Email',
              onPress: () => sendEmailVerification(currentUser),
            },
            { text: 'I\'ll Check Again' }
          ]
        );
      }
    } catch (error) {
      console.error('Verification check error:', error);
      Alert.alert('Error', 'Verification failed.');
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleFormSubmit = async () => {
    if (!email || !password || (!isLogin && (!name || !role))) {
      Alert.alert('Validation Error', 'Please fill out all required fields.');
      return;
    }

    if (!isLogin && password !== confirmPassword) {
      Alert.alert('Validation Error', 'Passwords do not match.');
      return;
    }

    if (!isLogin && password.length < 6) {
      Alert.alert('Validation Error', 'Password should be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;

        if (!user.emailVerified) {
          setShowEmailVerification(true);
          setIsLoading(false);
          return;
        }

        const idToken = await user.getIdToken();
        const response = await login(idToken);
        //if (!response || !response.user) throw new Error('Login failed.');
        Alert.alert('Success', 'Logged in successfully!');
        onSubmit(response.user);
      } else {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        await sendEmailVerification(user);
        setShowEmailVerification(true);
      }
    } catch (error) {
      console.error('Auth error:', error);
      let errorMessage = 'Something went wrong. Check your internet connection and try again.';
      if (error.code) {
        switch (error.code) {
          case 'auth/email-already-in-use': errorMessage = 'Email already in use.'; break;
          case 'auth/invalid-email': errorMessage = 'Invalid email.'; break;
          case 'auth/weak-password': errorMessage = 'Weak password.'; break;
          case 'auth/wrong-password':
          case 'auth/user-not-found': errorMessage = 'Invalid credentials.'; break;
          case 'auth/network-request-failed': errorMessage = 'Network error.'; break;
          default: errorMessage = error.message;
        }
      }
      Alert.alert('Authentication Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelVerification = () => {
    Alert.alert(
      'Cancel Verification',
      `Are you sure? ${isLogin ? 'You won’t be able to log in without verification.' : 'You must verify your email to register.'}`,
      [
        { text: 'Continue Verification', style: 'cancel' },
        {
          text: 'Cancel',
          style: 'destructive',
          onPress: () => {
            setShowEmailVerification(false);
            if (!isLogin && auth.currentUser) {
              auth.currentUser.delete().catch(console.error);
            }
          }
        }
      ]
    );
  };

  const handleModalClose = () => setShowModal(false);

  if (showEmailVerification) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardAvoidingContainer}>
        <ScrollView contentContainerStyle={styles.scrollContentContainer} keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <StatusBar barStyle="dark-content" />
            <View style={styles.logoContainer}>
              <Image source={appLogo} style={styles.logoImage} resizeMode="contain" />
            </View>
            <View style={styles.verificationContainer}>
              <Icon name="mail-outline" size={scale(60)} color="#00D084" style={styles.verificationIcon} />
              <Text style={styles.verificationTitle}>
                {isLogin ? 'Verify Your Email to Login' : 'Verify Your Email'}
              </Text>
              <Text style={styles.verificationSubtitle}>
                {isLogin
                  ? 'Your email needs to be verified before you can login.'
                  : 'We\'ve sent a verification link to your email.'}
              </Text>
              <Text style={styles.emailText}>{email}</Text>
              <TouchableOpacity style={styles.button} onPress={checkEmailVerification} disabled={isCheckingVerification}>
                {isCheckingVerification
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.buttonText}>{isLogin ? 'I\'ve Verified - Login' : 'I\'ve Verified'}</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={() => sendEmailVerification(auth.currentUser)} disabled={isCheckingVerification}>
                <Text style={[styles.buttonText, styles.secondaryButtonText]}>Resend Verification Email</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelButton} onPress={handleCancelVerification} disabled={isCheckingVerification}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardAvoidingContainer}>
      <ScrollView contentContainerStyle={styles.scrollContentContainer} keyboardShouldPersistTaps="handled">
        <WelcomeModal visible={showModal} onClose={handleModalClose} />
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.container}>
            <StatusBar barStyle="dark-content" />
            <View style={styles.logoContainer}>
              <Image source={appLogo} style={styles.logoImage} resizeMode="contain" />
            </View>
            <Text style={styles.title}>Welcome,</Text>
            <Text style={styles.subtitle}>{isLogin ? 'Login to your account' : 'Create an account to get started'}</Text>
            {!isLogin && (
              <TextInput placeholder="Enter your name" style={styles.input} value={name} onChangeText={setName} editable={!isLoading} />
            )}
            <TextInput placeholder="Enter your email" style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" editable={!isLoading} />
            <View style={styles.passwordInputContainer}>
              <TextInput placeholder="Enter your password" style={styles.passwordInput} secureTextEntry={!showPassword} value={password} onChangeText={setPassword} editable={!isLoading} />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIconContainer} disabled={isLoading}>
                <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={scale(20)} color="#999" />
              </TouchableOpacity>
            </View>
            {!isLogin && (
              <View style={styles.passwordInputContainer}>
                <TextInput placeholder="Confirm your password" style={styles.passwordInput} secureTextEntry={!showConfirmPassword} value={confirmPassword} onChangeText={setConfirmPassword} editable={!isLoading} />
                <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeIconContainer} disabled={isLoading}>
                  <Icon name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'} size={scale(20)} color="#999" />
                </TouchableOpacity>
              </View>
            )}
            {!isLogin && (
              <View style={styles.pickerContainer}>
                <RNPickerSelect
                  onValueChange={setRole}
                  value={role}
                  items={[
                    { label: 'Consumer', value: 'consumer' },
                    { label: 'Waste Collector', value: 'collector' },
                  ]}
                  placeholder={{ label: 'Select your role', value: null }}
                  style={pickerSelectStyles}
                  useNativeAndroidPickerStyle={false}
                  disabled={isLoading}
                />
              </View>
            )}
            <TouchableOpacity style={styles.button} onPress={handleFormSubmit} disabled={isLoading}>
              {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{isLogin ? 'Login' : 'Create Account'}</Text>}
            </TouchableOpacity>
            <Text style={styles.footer}>
              {isLogin ? `Don't have an account? ` : 'Already have an account? '}
              <Text style={styles.link} onPress={toggleScreen}>{isLogin ? 'Register' : 'Login'}</Text>
            </Text>
          </View>
        </TouchableWithoutFeedback>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// Add your styles here...
// (keep your existing `styles` and `pickerSelectStyles` definitions)

const styles = StyleSheet.create({
  keyboardAvoidingContainer: { 
    flex: 1, 
    backgroundColor: '#fffff0', 
  },
  scrollContentContainer: { 
    flexGrow: 1, 
    justifyContent: 'center', 
    backgroundColor: '#fffff0', 
  },
  container: { 
    padding: scale(20), 
    marginBottom: verticalScale(40) 
  },
  logoContainer: { 
    width: '100%', 
    height: verticalScale(120), 
    alignItems: 'center', 
    justifyContent: 'center', 
    marginBottom: verticalScale(8), 
    alignSelf: 'center', 
  },
  logoImage: { 
    width: '100%', 
    height: '100%', 
  },
  title: { 
    fontSize: scale(24), 
    fontWeight: 'bold', 
    marginBottom: verticalScale(8), 
  },
  subtitle: { 
    fontSize: scale(14), 
    marginBottom: verticalScale(15), 
    color: '#777', 
  },
  input: { 
    height: verticalScale(42), 
    borderWidth: 1, 
    borderColor: '#ccc', 
    borderRadius: scale(8), 
    paddingHorizontal: scale(12), 
    marginBottom: verticalScale(12), 
    fontSize: scale(14), 
    backgroundColor: '#f9f9f9', 
  },
  passwordInputContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    height: verticalScale(42), 
    borderWidth: 1, 
    borderColor: '#ccc', 
    borderRadius: scale(8), 
    marginBottom: verticalScale(12), 
    backgroundColor: '#f9f9f9', 
  },
  passwordInput: { 
    flex: 1, 
    paddingHorizontal: scale(12), 
    fontSize: scale(14), 
  },
  eyeIconContainer: { 
    paddingHorizontal: scale(10), 
    paddingVertical: verticalScale(8), 
  },
  pickerContainer: {
    marginBottom: verticalScale(12), 
  },
  button: { 
    backgroundColor: '#00D084', 
    paddingVertical: verticalScale(12), 
    borderRadius: scale(8), 
    marginTop: verticalScale(8), 
  },
  buttonText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    fontSize: scale(16), 
    textAlign: 'center',
    paddingHorizontal: scale(10),
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#00D084',
    marginTop: verticalScale(12),
  },
  secondaryButtonText: {
    color: '#00D084',
  },
  footer: { 
    textAlign: 'center', 
    marginTop: verticalScale(16), 
    fontSize: scale(14), 
  },
  link: { 
    color: '#00D084', 
    fontWeight: 'bold', 
  },
  // Email verification styles
  verificationContainer: {
    alignItems: 'center',
    paddingHorizontal: scale(20),
  },
  verificationIcon: {
    marginBottom: verticalScale(20),
  },
  verificationTitle: {
    fontSize: scale(24),
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: verticalScale(10),
    color: '#333',
  },
  verificationSubtitle: {
    fontSize: scale(16),
    textAlign: 'center',
    marginBottom: verticalScale(8),
    color: '#666',
  },
  emailText: {
    fontSize: scale(16),
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: verticalScale(15),
    color: '#00D084',
  },
  verificationInstructions: {
    fontSize: scale(14),
    textAlign: 'center',
    marginBottom: verticalScale(30),
    color: '#777',
    lineHeight: scale(20),
  },
  cancelButton: {
    marginTop: verticalScale(20),
    paddingVertical: verticalScale(10),
  },
  cancelButtonText: {
    color: '#999',
    fontSize: scale(18),
    textAlign: 'center',
    fontWeight: "bold"
  },
  troubleshootButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#999',
    marginTop: verticalScale(12),
  },
  troubleshootButtonText: {
    color: '#999',
  },
});

const pickerSelectStyles = StyleSheet.create({
  inputIOS: { 
    height: verticalScale(42), 
    borderColor: '#ccc', 
    borderWidth: 1, 
    borderRadius: scale(8), 
    paddingHorizontal: scale(12), 
    fontSize: scale(15), 
    backgroundColor: '#f9f9f9', 
    color: '#000',
  },
  inputAndroid: { 
    height: verticalScale(42), 
    borderColor: '#ccc', 
    borderWidth: 1, 
    borderRadius: scale(8), 
    paddingHorizontal: scale(12), 
    fontSize: scale(15), 
    backgroundColor: '#f9f9f9', 
    color: '#000',
  },
  placeholder: { 
    color: '#999', 
  },
});

export default AuthForm;