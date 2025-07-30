import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  SafeAreaView,
  StatusBar,
  ScrollView,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const GuestHome = ({ onShowAuth, onAuthSuccess }) => {
  // Handle login button press
  const handleLoginPress = () => {
    if (onShowAuth) {
      onShowAuth('login');
    }
  };

  // Handle signup button press
  const handleSignupPress = () => {
    if (onShowAuth) {
      onShowAuth('register');
    }
  };

  // Handle direct access (skip intro) - optional feature
  const handleSkipIntro = () => {
    // Just go directly to login
    if (onShowAuth) {
      onShowAuth('login');
    }
  };

  // Main guest home screen
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fffff0" hidden />
      
      {/* Optional skip button for power users */}
      <TouchableOpacity 
        style={styles.skipButton} 
        onPress={handleSkipIntro}
        activeOpacity={0.7}
      >
        <Text style={styles.skipText}>Skip Intro</Text>
      </TouchableOpacity>
      
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image 
              source={require('../Forms/oSense_profile.png')} 
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          
          <Text style={styles.welcomeTitle}>Welcome to oSense</Text>
          <Text style={styles.welcomeSubtitle}>
            Smart Waste Management Solution
          </Text>
        </View>

        {/* Features Section */}
        <View style={styles.featuresSection}>
          <Text style={styles.sectionTitle}>What We Offer</Text>
          
          <View style={styles.featuresList}>
            <View style={styles.featureItem}>
              <MaterialCommunityIcons 
                name="truck-delivery" 
                size={moderateScale(32)} 
                color="#00D084" 
              />
              <Text style={styles.featureTitle}>Smart Collection</Text>
              <Text style={styles.featureDescription}>
                Efficient waste collection with real-time tracking
              </Text>
            </View>

            <View style={styles.featureItem}>
              <MaterialCommunityIcons 
                name="recycle" 
                size={moderateScale(32)} 
                color="#00D084" 
              />
              <Text style={styles.featureTitle}>Eco-Friendly</Text>
              <Text style={styles.featureDescription}>
                Promoting sustainable waste management practices
              </Text>
            </View>

            <View style={styles.featureItem}>
              <MaterialCommunityIcons 
                name="map-marker-check" 
                size={moderateScale(32)} 
                color="#00D084" 
              />
              <Text style={styles.featureTitle}>Location-Based</Text>
              <Text style={styles.featureDescription}>
                Connect with collectors in your area instantly
              </Text>
            </View>
          </View>
        </View>

        {/* Role Selection Info */}
        <View style={styles.roleSection}>
          <Text style={styles.sectionTitle}>Choose Your Role</Text>
          
          <View style={styles.roleCards}>
            <View style={styles.roleCard}>
              <MaterialCommunityIcons 
                name="account-circle" 
                size={moderateScale(40)} 
                color="#4CAF50" 
              />
              <Text style={styles.roleTitle}>Consumer</Text>
              <Text style={styles.roleDescription}>
                Request waste collection services for your home or business
              </Text>
            </View>

            <View style={styles.roleCard}>
              <MaterialCommunityIcons 
                name="account-hard-hat" 
                size={moderateScale(40)} 
                color="#2196F3" 
              />
              <Text style={styles.roleTitle}>Waste Collector</Text>
              <Text style={styles.roleDescription}>
                Provide collection services and manage your routes efficiently
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionSection}>
          <TouchableOpacity 
            style={styles.loginButton} 
            onPress={handleLoginPress}
            activeOpacity={0.8}
          >
            <Text style={styles.loginButtonText}>Login</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.signupButton} 
            onPress={handleSignupPress}
            activeOpacity={0.8}
          >
            <Text style={styles.signupButtonText}>Create Account</Text>
          </TouchableOpacity>

          <Text style={styles.footerText}>
            Join thousands of users making waste management smarter
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffff0',
  },
  skipButton: {
    position: 'absolute',
    top: verticalScale(50),
    right: scale(20),
    zIndex: 1000,
    paddingHorizontal: scale(16),
    paddingVertical: scale(8),
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: scale(20),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  skipText: {
    fontSize: moderateScale(14),
    color: '#00D084',
    fontWeight: '600',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: verticalScale(30),
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(30),
  },
  logoContainer: {
    width: scale(250),
    height: scale(100),
    marginBottom: verticalScale(20),
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  welcomeTitle: {
    fontSize: moderateScale(28),
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: verticalScale(8),
  },
  welcomeSubtitle: {
    fontSize: moderateScale(16),
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  },
  featuresSection: {
    paddingHorizontal: scale(20),
    marginBottom: verticalScale(30),
  },
  sectionTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: verticalScale(20),
  },
  featuresList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featureItem: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: scale(16),
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(16),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  featureTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginTop: verticalScale(8),
    marginBottom: verticalScale(4),
  },
  featureDescription: {
    fontSize: moderateScale(11),
    color: '#666',
    textAlign: 'center',
    lineHeight: moderateScale(16),
  },
  roleSection: {
    paddingHorizontal: scale(20),
    marginBottom: verticalScale(30),
  },
  roleCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roleCard: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: scale(20),
    borderRadius: moderateScale(16),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  roleTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginTop: verticalScale(12),
    marginBottom: verticalScale(8),
  },
  roleDescription: {
    fontSize: moderateScale(12),
    color: '#666',
    textAlign: 'center',
    lineHeight: moderateScale(18),
  },
  actionSection: {
    paddingHorizontal: scale(20),
    alignItems: 'center',
  },
  loginButton: {
    backgroundColor: '#00D084',
    paddingVertical: verticalScale(16),
    paddingHorizontal: scale(60),
    borderRadius: moderateScale(25),
    marginBottom: verticalScale(16),
    minWidth: scale(200),
    elevation: 3,
    shadowColor: '#00D084',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    textAlign: 'center',
  },
  signupButton: {
    backgroundColor: '#fff',
    paddingVertical: verticalScale(16),
    paddingHorizontal: scale(60),
    borderRadius: moderateScale(25),
    borderWidth: 2,
    borderColor: '#00D084',
    marginBottom: verticalScale(20),
    minWidth: scale(200),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  signupButtonText: {
    color: '#00D084',
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    textAlign: 'center',
  },
  footerText: {
    fontSize: moderateScale(14),
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
    paddingHorizontal: scale(40),
    lineHeight: moderateScale(20),
  },
});

export default GuestHome;