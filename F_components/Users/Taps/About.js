import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Alert,
  SafeAreaView
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const AboutScreen = ({ goBack }) => {
  const features = [
    {
      icon: 'delete-outline',
      title: 'Waste Bin Tracking',
      description: 'Monitor bin locations, fill levels, and status in real-time',
      color: '#4CAF50',
    },
    {
      icon: 'schedule',
      title: 'Collection Scheduling',
      description: 'Smart scheduling system for efficient waste collection routes',
      color: '#2196F3',
    },
    {
      icon: 'directions',
      title: 'Route Optimization',
      description: 'GPS-powered routing for fastest and most efficient collection paths',
      color: '#FF9800',
    },
    {
      icon: 'analytics',
      title: 'Analytics & Reports',
      description: 'Detailed insights and reporting for waste management optimization',
      color: '#9C27B0',
    },
  ];

  const contactInfo = [
    { icon: 'email', label: 'support@osensetracker.com', action: 'email' },
    { icon: 'phone', label: '+233 59 804 6818', action: 'phone' },
    { icon: 'language', label: 'www.osensetracker.com', action: 'website' },
  ];

  const handleContactPress = (action, value) => {
    switch (action) {
      case 'email':
        Linking.openURL(`mailto:${value}`);
        break;
      case 'phone':
        Linking.openURL(`tel:${value}`);
        break;
      case 'website':
        Linking.openURL(`https://${value}`);
        break;
    }
  };

  const showLicense = () => {
    Alert.alert(
      'License Information',
      'oSense Tracker is licensed under the MIT License. This software is provided "as is" without warranty of any kind.',
      [{ text: 'OK', style: 'default' }]
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={goBack} style={styles.backButton}>
            <Icon name="arrow-back" size={moderateScale(24)} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>About</Text>
        </View>

        <ScrollView 
          key="about-scroll"
          style={styles.scrollContainer} 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={true}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled={false}
          bounces={true}
          overScrollMode="auto"
        >
        {/* App Logo and Info */}
        <View style={styles.appSection}>
          <View style={styles.appLogo}>
            <MaterialCommunityIcons name="recycle" size={moderateScale(50)} color="white" />
          </View>
          <Text style={styles.appName}>oSense Tracker</Text>
          <Text style={styles.appTagline}>Smart Solutions & Environmental Sustainability  </Text>
          <Text style={styles.appVersion}>Version 1.0.0 </Text>
        </View>

        {/* Description */}
        <View style={styles.descriptionSection}>
          <Text style={styles.descriptionTitle}>About oSense Tracker</Text>
          <Text style={styles.descriptionText}>
            oSense Tracker is a comprehensive waste management solution designed to revolutionize 
            how cities and organizations handle waste collection. Our platform combines IoT 
            technology, smart scheduling, and advanced routing to create an efficient, 
            sustainable waste management ecosystem.
          </Text>
        </View>

        {/* Features */}
        <View style={styles.featuresSection}>
          <Text style={styles.sectionTitle}>Key Features</Text>
          {features.map((feature, index) => (
            <View key={index} style={styles.featureItem}>
              <View style={[styles.featureIcon, { backgroundColor: feature.color }]}>
                <Icon name={feature.icon} size={moderateScale(24)} color="white" />
              </View>
              <View style={styles.featureContent}>
                <Text style={styles.featureTitle}>{feature.title}</Text>
                <Text style={styles.featureDescription}>{feature.description}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Contact Information */}
        <View style={styles.contactSection}>
          <Text style={styles.sectionTitle}>Contact Us</Text>
          {contactInfo.map((contact, index) => (
            <TouchableOpacity
              key={index}
              style={styles.contactItem}
              onPress={() => handleContactPress(contact.action, contact.label)}
              activeOpacity={0.7}
            >
              <Icon name={contact.icon} size={moderateScale(20)} color="#00C853" />
              <Text style={styles.contactLabel}>{contact.label}</Text>
              <Icon name="chevron-right" size={moderateScale(16)} color="#ccc" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Company Info */}
        <View style={styles.companySection}>
          <Text style={styles.sectionTitle}>Company</Text>
          <Text style={styles.companyText}>
            Developed by oSense Technologies, Ghana. We are committed to creating 
            innovative solutions for sustainable waste management and environmental 
            protection.
          </Text>
        </View>

        {/* Legal */}
        <View style={styles.legalSection}>
          <TouchableOpacity style={styles.legalItem} onPress={showLicense}>
            <Text style={styles.legalText}>License Information</Text>
            <Icon name="chevron-right" size={moderateScale(16)} color="#ccc" />
          </TouchableOpacity>
          <View style={styles.legalItem}>
            <Text style={styles.legalText}>© 2025 oSense Technologies,KNUST.</Text>
          </View>
        </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00C853',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(15),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: scale(8),
    marginRight: scale(8),
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: 'white',
  },
  scrollContainer: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    paddingBottom: verticalScale(80),
    minHeight: '150%',
    flexGrow: 1,
  },
  appSection: {
    alignItems: 'center',
    backgroundColor: 'white',
    paddingVertical: verticalScale(40),
    marginBottom: verticalScale(16),
  },
  appLogo: {
    width: scale(100),
    height: scale(100),
    borderRadius: scale(50),
    backgroundColor: '#00C853',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(20),
  },
  appName: {
    fontSize: moderateScale(24),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(8),
  },
  appTagline: {
    fontSize: moderateScale(14),
    color: '#666',
    marginBottom: verticalScale(8),
    textAlign: 'justify',
  },
  appVersion: {
    fontSize: moderateScale(14),
    color: '#999',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(4),
    borderRadius: scale(12),
  },
  descriptionSection: {
    backgroundColor: 'white',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(24),
    marginBottom: verticalScale(16),
  },
  descriptionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(12),
    
  },
  descriptionText: {
    fontSize: moderateScale(14),
    color: '#666',
    lineHeight: moderateScale(20),
  },
  featuresSection: {
    backgroundColor: 'white',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(24),
    marginBottom: verticalScale(16),
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: verticalScale(16),
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  featureIcon: {
    width: scale(48),
    height: scale(48),
    borderRadius: scale(24),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: scale(16),
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: moderateScale(15),
    fontWeight: '600',
    color: '#333',
    marginBottom: verticalScale(4),
  },
  featureDescription: {
    fontSize: moderateScale(13),
    color: '#666',
    lineHeight: moderateScale(18),
  },
  contactSection: {
    backgroundColor: 'white',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(24),
    marginBottom: verticalScale(16),
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  contactLabel: {
    flex: 1,
    fontSize: moderateScale(14),
    color: '#333',
    marginLeft: scale(12),
  },
  companySection: {
    backgroundColor: 'white',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(24),
    marginBottom: verticalScale(16),
  },
  companyText: {
    fontSize: moderateScale(14),
    color: '#666',
    lineHeight: moderateScale(20),
  },
  legalSection: {
    backgroundColor: 'white',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(24),
  },
  legalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  legalText: {
    flex: 1,
    fontSize: moderateScale(14),
    color: '#666',
    textAlign: 'center',
    fontWeight: 'bold'
  },
});

export default AboutScreen;