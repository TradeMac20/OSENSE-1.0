// frontend/AuthForm.js - COMPLETELY FIXED VERSION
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
//import { register, login } from '../api/auth';
import { useAuth } from '../../AuthContext';

const AuthForm = ({ type = 'login', onSubmit, toggleScreen, onShowGuestHome }) => {
  const { login, register } = useAuth()

  const [showModal, setShowModal] = useState(false);
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);
  const [registrationData, setRegistrationData] = useState(null); 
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

  // Enhanced email verification sending function
  const sendEmailVerification = async (user) => {
    try {
      console.log('Sending verification email to:', user.email);
      
      // Simplified verification email without custom domain
      await user.sendEmailVerification();
      
      setVerificationEmailSent(true);
      console.log('Verification email sent successfully');
      
      return true;
    } catch (error) {
      console.error('Error sending verification email:', error);
      
      let errorMessage = 'Failed to send verification email. ';
      if (error.code === 'auth/too-many-requests') {
        errorMessage += 'Too many requests. Please try again in a few minutes.';
      } else if (error.code === 'auth/user-token-expired') {
        errorMessage += 'Session expired. Please try again.';
      } else if (error.code === 'auth/unauthorized-domain') {
        errorMessage += 'There is a configuration issue. Please contact support.';
      } else {
        errorMessage += 'Please try again or contact support.';
      }
      
      Alert.alert('Email Error', errorMessage);
      return false;
    }
  };

  // Enhanced verification check function
  const checkEmailVerification = async () => {
    if (isCheckingVerification) return;
    
    setIsCheckingVerification(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        Alert.alert('Error', 'User session expired. Please try again.');
        setShowEmailVerification(false);
        return;
      }

      console.log('Checking email verification status...');
      
      // Wait a bit for Firebase to update
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Reload user to get latest verification status
      await currentUser.reload();
      
      console.log('Email verified status:', currentUser.emailVerified);

      if (currentUser.emailVerified) {
        if (isLogin) {
          // Handle login verification success
          try {
            const idToken = await currentUser.getIdToken();
            const response = await login(idToken);
            const userData = response?.user || {
              id: currentUser.uid,
              name: currentUser.displayName || name || 'User',
              email: currentUser.email,
              role: 'consumer',
              uid: currentUser.uid
            };
            
            Alert.alert('Success', 'Email verified! Logging you in...');
            setShowEmailVerification(false);
            onSubmit(userData);
          } catch (loginError) {
            console.error('Login error after verification:', loginError);
            Alert.alert('Login Error', 'Verification successful but login failed. Please try logging in manually.');
            setShowEmailVerification(false);
            toggleScreen(); // Go to login screen
          }
          
        } else {
          // Handle registration verification success
          try {
            console.log('Email verified, completing registration with stored data:', registrationData);
            
            // Now create the user document in Firestore/backend
            const response = await register({
              uid: currentUser.uid,
              username: registrationData.name,
              email: currentUser.email,
              role: registrationData.role,
            });
            
            console.log('Registration completed successfully:', response);
            
            Alert.alert(
              '🎉 Registration Successful!',
              'Your email has been verified and your account is ready! Please login with your credentials.',
              [
                {
                  text: 'Login Now',
                  onPress: () => {
                    setShowEmailVerification(false);
                    setRegistrationData(null);
                    toggleScreen(); // Switch to login mode
                  }
                }
              ]
            );
          } catch (registerError) {
            console.error('Registration error after verification:', registerError);
            Alert.alert(
              'Registration Issue',
              'Your email was verified but there was an issue completing registration. Please try logging in or contact support.',
              [
                {
                  text: 'Try Login',
                  onPress: () => {
                    setShowEmailVerification(false);
                    setRegistrationData(null);
                    toggleScreen();
                  }
                }
              ]
            );
          }
        }
      } else {
        // Email not yet verified
        Alert.alert(
          'Email Not Verified Yet',
          'Your email hasn\'t been verified yet. Please check your email (including spam folder) and click the verification link.',
          [
            {
              text: 'Resend Email',
              onPress: () => sendEmailVerification(currentUser),
            },
            { 
              text: 'I\'ll Wait',
              style: 'cancel'
            }
          ]
        );
      }
    } catch (error) {
      console.error('Verification check error:', error);
      
      let errorMessage = 'Unable to check verification status. ';
      if (error.code === 'auth/network-request-failed') {
        errorMessage += 'Please check your internet connection.';
      } else if (error.code === 'auth/user-token-expired') {
        errorMessage += 'Your session has expired. Please try again.';
      } else {
        errorMessage += 'Please try again.';
      }
      
      Alert.alert('Verification Error', errorMessage);
    } finally {
      setIsCheckingVerification(false);
    }
  };

  // COMPLETELY REWRITTEN form submission handler
  const handleFormSubmit = async () => {
    // Validation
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
        // LOGIN FLOW - Unchanged
        console.log('Attempting login...');
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;

        if (!user.emailVerified) {
          console.log('Email not verified for login, showing verification UI');
          setVerificationEmailSent(false);
          setShowEmailVerification(true);
          setIsLoading(false);
          return;
        }

        // Email is verified, proceed with login
        const idToken = await user.getIdToken();
        const response = await login(idToken);
        
        const userData = response?.user || {
          id: user.uid,
          name: user.displayName || name || 'User',
          email: user.email,
          role: 'consumer',
          uid: user.uid
        };
        
        Alert.alert('Success', 'Logged in successfully!');
        onSubmit(userData);
        
      } else {
        // REGISTRATION FLOW - COMPLETELY REWRITTEN
        console.log('Starting registration process...');
        
        // Store registration data for later use
        setRegistrationData({
          name: name,
          email: email,
          role: role
        });
        
        try {
          // Step 1: Create Firebase Auth user (but don't trigger AuthContext yet)
          console.log('Creating Firebase auth user...');
          const userCredential = await auth.createUserWithEmailAndPassword(email, password);
          const user = userCredential.user;
          
          console.log('Firebase user created successfully:', user.uid);
          
          // Step 2: Update display name
          if (name) {
            await user.updateProfile({
              displayName: name
            });
            console.log('Display name updated');
          }
          
          // Step 3: Send verification email (simplified version)
          console.log('Sending verification email...');
          const emailSent = await sendEmailVerification(user);
          
          if (emailSent) {
            // Step 4: Show verification UI immediately
            console.log('✅ Registration phase complete, showing verification UI');
            setShowEmailVerification(true);
            setIsLoading(false); // CRITICAL: Stop loading here
            
            // Show success message
            Alert.alert(
              '📧 Verification Email Sent!',
              `We've sent a verification link to ${email}. Please check your email and click the link to verify your account.`,
              [{ text: 'Got it!' }]
            );
          } else {
            // Email sending failed, but still show verification UI
            console.log('Email sending failed, but showing verification UI anyway');
            setVerificationEmailSent(false);
            setShowEmailVerification(true);
            setIsLoading(false);
          }
          
        } catch (authError) {
          console.error('Firebase auth error during registration:', authError);
          setIsLoading(false);
          setRegistrationData(null);
          
          let errorMessage = 'Registration failed. ';
          if (authError.code === 'auth/email-already-in-use') {
            errorMessage = 'An account with this email already exists. Please try logging in instead.';
          } else if (authError.code === 'auth/weak-password') {
            errorMessage = 'Password is too weak. Please choose a stronger password.';
          } else if (authError.code === 'auth/invalid-email') {
            errorMessage = 'Please enter a valid email address.';
          } else {
            errorMessage += authError.message;
          }
          
          Alert.alert('Registration Error', errorMessage);
          return;
        }
      }
      
    } catch (error) {
      console.error('Unexpected auth error:', error);
      setIsLoading(false);
      setRegistrationData(null);
      
      Alert.alert(
        'Authentication Error', 
        'An unexpected error occurred. Please check your internet connection and try again.'
      );
    }
  };

  const handleCancelVerification = () => {
    Alert.alert(
      'Cancel Email Verification',
      isLogin 
        ? "You won't be able to log in without verifying your email address."
        : 'Canceling now will delete your unverified account. Are you sure?',
      [
        { text: 'Continue Verification', style: 'cancel' },
        {
          text: 'Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              if (!isLogin && auth.currentUser) {
                // Delete the unverified Firebase user
                await auth.currentUser.delete();
                console.log('Unverified user account deleted');
              }
              setShowEmailVerification(false);
              setVerificationEmailSent(false);
              setRegistrationData(null);
            } catch (error) {
              console.error('Error canceling verification:', error);
              setShowEmailVerification(false);
              setVerificationEmailSent(false);
              setRegistrationData(null);
            }
          }
        }
      ]
    );
  };

  const handleModalClose = () => setShowModal(false);

  const handleContinueAsGuest = () => {
    if (onShowGuestHome) {
      onShowGuestHome();
    }
  };

  // EMAIL VERIFICATION UI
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
              <Icon 
                name={verificationEmailSent ? "mail-outline" : "mail-unread-outline"} 
                size={scale(60)} 
                color={verificationEmailSent ? "#00C853" : "#ff9800"} 
                style={styles.verificationIcon} 
              />
              
              <Text style={styles.verificationTitle}>
                {isLogin ? 'Verify Your Email to Continue' : '📧 Check Your Email'}
              </Text>
              
              <Text style={styles.verificationSubtitle}>
                {isLogin 
                  ? "Your account requires email verification before you can log in."
                  : "We've sent a verification link to your email address."
                }
              </Text>
              
              <Text style={styles.emailText}>{email}</Text>
              
              <Text style={styles.verificationInstructions}>
                📋 Steps to verify:{'\n'}
                1. Check your email inbox (and spam folder){'\n'}
                2. Click the verification link in the email{'\n'}
                3. Come back here and tap "I've Verified"{'\n'}
                {'\n'}
                ⏱️ This may take a few minutes to arrive.
              </Text>
              
              <TouchableOpacity 
                style={styles.button} 
                onPress={checkEmailVerification} 
                disabled={isCheckingVerification}
              >
                {isCheckingVerification ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator color="#fff" size="small" />
                    <Text style={[styles.buttonText, { marginLeft: 8 }]}>Checking...</Text>
                  </View>
                ) : (
                  <Text style={styles.buttonText}>
                    ✅ I've Verified My Email
                  </Text>
                )}
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.button, styles.secondaryButton]} 
                onPress={() => sendEmailVerification(auth.currentUser)} 
                disabled={isCheckingVerification}
              >
                <Text style={[styles.buttonText, styles.secondaryButtonText]}>
                  📧 Resend Verification Email
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.cancelButton} 
                onPress={handleCancelVerification} 
                disabled={isCheckingVerification}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // MAIN AUTH FORM UI (unchanged)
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
              <TextInput 
                placeholder="Enter your name" 
                style={styles.input} 
                value={name} 
                onChangeText={setName} 
                editable={!isLoading}
                autoCapitalize="words"
              />
            )}
            
            <TextInput 
              placeholder="Enter your email" 
              style={styles.input} 
              value={email} 
              onChangeText={setEmail} 
              keyboardType="email-address" 
              autoCapitalize="none" 
              editable={!isLoading}
            />
            
            <View style={styles.passwordInputContainer}>
              <TextInput 
                placeholder="Enter your password" 
                style={styles.passwordInput} 
                secureTextEntry={!showPassword} 
                value={password} 
                onChangeText={setPassword} 
                editable={!isLoading}
              />
              <TouchableOpacity 
                onPress={() => setShowPassword(!showPassword)} 
                style={styles.eyeIconContainer} 
                disabled={isLoading}
              >
                <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={scale(20)} color="#999" />
              </TouchableOpacity>
            </View>
            
            {!isLogin && (
              <View style={styles.passwordInputContainer}>
                <TextInput 
                  placeholder="Confirm your password" 
                  style={styles.passwordInput} 
                  secureTextEntry={!showConfirmPassword} 
                  value={confirmPassword} 
                  onChangeText={setConfirmPassword} 
                  editable={!isLoading}
                />
                <TouchableOpacity 
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)} 
                  style={styles.eyeIconContainer} 
                  disabled={isLoading}
                >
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
            
            <TouchableOpacity 
              style={styles.button} 
              onPress={handleFormSubmit} 
              disabled={isLoading}
            >
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={[styles.buttonText, { marginLeft: 8 }]}>
                    {isLogin ? 'Signing In...' : 'Creating Account...'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.buttonText}>{isLogin ? 'Login' : 'Create Account'}</Text>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.button, styles.guestButton]} 
              onPress={handleContinueAsGuest} 
              disabled={isLoading}
            >
              <Text style={[styles.buttonText, styles.guestButtonText]}>Continue as Guest</Text>
            </TouchableOpacity>

            <Text style={styles.footer}>
              {isLogin ? `Don't have an account? ` : 'Already have an account? '}
              <Text style={styles.link} onPress={toggleScreen}>
                {isLogin ? 'Register' : 'Login'}
              </Text>
            </Text>
          </View>
        </TouchableWithoutFeedback>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// Enhanced styles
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
    backgroundColor: '#00C853', 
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
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#00C853',
    marginTop: verticalScale(12),
  },
  guestButtonText: {
    color: '#00C853',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#00C853',
    marginTop: verticalScale(12),
  },
  secondaryButtonText: {
    color: '#00C853',
  },
  footer: { 
    textAlign: 'center', 
    marginTop: verticalScale(16), 
    fontSize: scale(14), 
  },
  link: { 
    color: '#00C853', 
    fontWeight: 'bold', 
  },
  // Enhanced verification styles
  verificationContainer: {
    alignItems: 'center',
    paddingHorizontal: scale(20),
  },
  verificationIcon: {
    marginBottom: verticalScale(20),
  },
  verificationTitle: {
    fontSize: scale(22),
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
    color: '#00C853',
  },
  verificationInstructions: {
    fontSize: scale(14),
    textAlign: 'left',
    marginBottom: verticalScale(40),
    color: '#555',
    lineHeight: scale(20),
    paddingHorizontal: scale(10),
    backgroundColor: '#f8f8f8',
    padding: scale(15),
    borderRadius: scale(8),
    borderLeftWidth: 4,
    borderLeftColor: '#00C853',
  },
  cancelButton: {
    marginTop: verticalScale(20),
    paddingVertical: verticalScale(10),
  },
  cancelButtonText: {
    color: '#999',
    fontSize: scale(16),
    textAlign: 'center',
    fontWeight: "bold"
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