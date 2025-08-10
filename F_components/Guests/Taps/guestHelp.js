import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Alert,
  Linking,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';

const { width, height } = Dimensions.get('window');
const isLandscape = width > height;

const GuestHelp = ({ goBack }) => {
  const [activeTab, setActiveTab] = useState('faq');
  const [expandedFAQ, setExpandedFAQ] = useState(null);

  const faqData = [
    {
      id: 1,
      question: 'What is this app about?',
      answer: 'This is a waste management tracking system that helps you monitor waste collection, manage bins, track payments, and stay updated on collection schedules. Sign up to access all features.',
      category: 'general',
    },
    {
      id: 2,
      question: 'Do I need to create an account?',
      answer: 'Yes, you need to create an account to register bins, make payments, track collections, and access all app features. You can browse as a guest but will need an account for full functionality.',
      category: 'account',
    },
    {
      id: 3,
      question: 'Is creating an account free?',
      answer: 'Yes, creating an account is completely free. You only pay for the waste collection services you use.',
      category: 'account',
    },
    {
      id: 4,
      question: 'What information do I need to sign up?',
      answer: 'You need a valid email address, phone number, and basic personal information including your address where bins will be located.',
      category: 'account',
    },
    {
      id: 5,
      question: 'How do I get started after creating an account?',
      answer: 'After creating your account, you can register your first waste bin, set up a payment method, and view available collection schedules in your area.',
      category: 'getting-started',
    },
    {
      id: 6,
      question: 'What types of waste bins can I register?',
      answer: 'You can register general household waste bins, recycling bins, and organic waste bins. Each bin type has different collection schedules and pricing.',
      category: 'bins',
    },
    {
      id: 7,
      question: 'How much does the service cost?',
      answer: 'Pricing depends on bin type, size, and collection frequency. You can view detailed pricing after creating your account in the payments section.',
      category: 'pricing',
    },
    {
      id: 8,
      question: 'What areas do you service?',
      answer: 'We currently service major cities and surrounding areas. You can check service availability for your location during the signup process.',
      category: 'service',
    },
    {
      id: 9,
      question: 'Can I track my waste collections?',
      answer: 'Yes, once you have an account, you can track collection schedules, receive notifications, and monitor collection status in real-time.',
      category: 'tracking',
    },
    {
      id: 10,
      question: 'What payment methods do you accept?',
      answer: 'We accept credit/debit cards, mobile money payments, and bank transfers. All payments are secure and processed through encrypted channels.',
      category: 'payments',
    },
  ];

  const contactOptions = [
    {
      id: 1,
      title: 'Call Support',
      description: 'Speak with our customer service team',
      icon: 'phone',
      action: () => Linking.openURL('tel:+233598046818'),
      color: '#4caf50',
    },
    {
      id: 2,
      title: 'Email Support',
      description: 'Send us an email for detailed inquiries',
      icon: 'email',
      action: () => Linking.openURL('mailto:support@osensetracker.com'),
      color: '#2196f3',
    },
    {
      id: 3,
      title: 'WhatsApp',
      description: 'Chat with us on WhatsApp',
      icon: 'chat',
      action: () => Linking.openURL('https://wa.me/233543369960'),
      color: '#25d366',
    },
    {
      id: 4,
      title: 'Visit Website',
      description: 'Learn more about our services online',
      icon: 'language',
      action: () => Linking.openURL('https://osensetracker.com'),
      color: '#9c27b0',
    },
  ];

  const guideData = [
    {
      id: 1,
      title: 'Getting Started Guide',
      description: 'Complete guide to setting up your account',
      icon: 'play-circle-fill',
      steps: [
        'Tap "Sign Up" from the account menu',
        'Enter your email and create a secure password',
        'Verify your email address',
        'Complete your profile with personal details',
        'Add your service address',
        'Explore the app features',
      ],
    },
    {
      id: 2,
      title: 'Understanding Waste Types',
      description: 'Learn about different waste categories',
      icon: 'delete',
      steps: [
        'General Waste: Household trash and non-recyclables',
        'Recyclables: Plastic, paper, glass, and metals',
        'Organic Waste: Food scraps and garden waste',
        'Special Waste: Electronics and hazardous materials',
        'Each type has different collection schedules',
        'Proper sorting helps reduce costs',
      ],
    },
    {
      id: 3,
      title: 'Service Areas & Coverage',
      description: 'Check if we service your location',
      icon: 'map',
      steps: [
        'We cover major metropolitan areas',
        'Service extends to surrounding suburbs',
        'Check coverage during account setup',
        'New areas are added regularly',
        'Contact support for area-specific questions',
        'Rural areas may have limited service',
      ],
    },
    {
      id: 4,
      title: 'Pricing & Plans',
      description: 'Understand our pricing structure',
      icon: 'payment',
      steps: [
        'Pay-as-you-go or monthly subscriptions',
        'Pricing based on bin size and frequency',
        'Discounts for multiple bins',
        'Recycling bins often cost less',
        'View detailed pricing after signup',
        'No hidden fees or charges',
      ],
    },
  ];

  const toggleFAQ = (id) => {
    setExpandedFAQ(expandedFAQ === id ? null : id);
  };

  const renderFAQItem = ({ item }) => (
    <TouchableOpacity
      style={styles.faqItem}
      onPress={() => toggleFAQ(item.id)}
    >
      <View style={styles.faqHeader}>
        <Text style={styles.faqQuestion}>{item.question}</Text>
        <Icon
          name={expandedFAQ === item.id ? 'expand-less' : 'expand-more'}
          size={moderateScale(24)}
          color="#333"
        />
      </View>
      {expandedFAQ === item.id && (
        <Text style={styles.faqAnswer}>{item.answer}</Text>
      )}
    </TouchableOpacity>
  );

  const renderContactOption = ({ item }) => (
    <TouchableOpacity
      style={styles.contactOption}
      onPress={item.action}
    >
      <View style={[styles.contactIcon, { backgroundColor: item.color }]}>
        <Icon name={item.icon} size={moderateScale(24)} color="#fff" />
      </View>
      <View style={styles.contactContent}>
        <Text style={styles.contactTitle}>{item.title}</Text>
        <Text style={styles.contactDescription}>{item.description}</Text>
      </View>
      <Icon name="arrow-forward-ios" size={moderateScale(16)} color="#999" />
    </TouchableOpacity>
  );

  const renderGuideItem = ({ item }) => (
    <TouchableOpacity
      style={styles.guideItem}
      onPress={() => {
        // Show guide steps in an alert
        Alert.alert(item.title, item.steps.map((step, index) => `${index + 1}. ${step}`).join('\n\n'));
      }}
    >
      <View style={styles.guideHeader}>
        <View style={styles.guideIcon}>
          <Icon name={item.icon} size={moderateScale(24)} color="#00C853" />
        </View>
        <View style={styles.guideContent}>
          <Text style={styles.guideTitle}>{item.title}</Text>
          <Text style={styles.guideDescription}>{item.description}</Text>
        </View>
        <Icon name="arrow-forward-ios" size={moderateScale(16)} color="#999" />
      </View>
    </TouchableOpacity>
  );

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#f5f5f5',
    },
    content: {
      flex: 1,
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(20),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: verticalScale(20),
      paddingTop: verticalScale(20),
    },
    backButton: {
      marginRight: scale(15),
      padding: scale(8),
    },
    title: {
      fontSize: moderateScale(24),
      fontWeight: 'bold',
      color: '#333',
    },
    tabContainer: {
      flexDirection: 'row',
      backgroundColor: '#fff',
      borderRadius: moderateScale(25),
      padding: scale(4),
      marginBottom: verticalScale(20),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    tabButton: {
      flex: 1,
      paddingVertical: verticalScale(12),
      paddingHorizontal: scale(15),
      borderRadius: moderateScale(20),
      alignItems: 'center',
    },
    tabButtonActive: {
      backgroundColor: '#00C853',
    },
    tabText: {
      fontSize: moderateScale(14),
      fontWeight: '600',
      color: '#666',
    },
    tabTextActive: {
      color: '#fff',
    },
    faqItem: {
      backgroundColor: '#fff',
      borderRadius: moderateScale(15),
      padding: scale(15),
      marginBottom: verticalScale(12),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    faqHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    faqQuestion: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: '#333',
      flex: 1,
      marginRight: scale(10),
    },
    faqAnswer: {
      fontSize: moderateScale(14),
      color: '#666',
      lineHeight: moderateScale(20),
      marginTop: verticalScale(10),
    },
    contactOption: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#fff',
      borderRadius: moderateScale(15),
      padding: scale(15),
      marginBottom: verticalScale(12),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    contactIcon: {
      width: scale(40),
      height: scale(40),
      borderRadius: scale(20),
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: scale(12),
    },
    contactContent: {
      flex: 1,
    },
    contactTitle: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: '#333',
      marginBottom: verticalScale(4),
    },
    contactDescription: {
      fontSize: moderateScale(14),
      color: '#666',
    },
    guideItem: {
      backgroundColor: '#fff',
      borderRadius: moderateScale(15),
      padding: scale(15),
      marginBottom: verticalScale(12),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    guideHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    guideIcon: {
      width: scale(40),
      height: scale(40),
      borderRadius: scale(20),
      backgroundColor: '#e8f5e8',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: scale(12),
    },
    guideContent: {
      flex: 1,
    },
    guideTitle: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: '#333',
      marginBottom: verticalScale(4),
    },
    guideDescription: {
      fontSize: moderateScale(14),
      color: '#666',
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => goBack()}
          >
            <Icon name="arrow-back" size={moderateScale(28)} color="#333" />
          </TouchableOpacity>
          <Text style={styles.title}>Help & Support</Text>
        </View>

        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'faq' && styles.tabButtonActive]}
            onPress={() => setActiveTab('faq')}
          >
            <Text style={[styles.tabText, activeTab === 'faq' && styles.tabTextActive]}>
              FAQ
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'contact' && styles.tabButtonActive]}
            onPress={() => setActiveTab('contact')}
          >
            <Text style={[styles.tabText, activeTab === 'contact' && styles.tabTextActive]}>
              Contact
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'guides' && styles.tabButtonActive]}
            onPress={() => setActiveTab('guides')}
          >
            <Text style={[styles.tabText, activeTab === 'guides' && styles.tabTextActive]}>
              Guides
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'faq' && (
          <FlatList
            data={faqData}
            renderItem={renderFAQItem}
            keyExtractor={(item) => item.id.toString()}
            showsVerticalScrollIndicator={false}
          />
        )}

        {activeTab === 'contact' && (
          <FlatList
            data={contactOptions}
            renderItem={renderContactOption}
            keyExtractor={(item) => item.id.toString()}
            showsVerticalScrollIndicator={false}
          />
        )}

        {activeTab === 'guides' && (
          <FlatList
            data={guideData}
            renderItem={renderGuideItem}
            keyExtractor={(item) => item.id.toString()}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
};

export default GuestHelp;