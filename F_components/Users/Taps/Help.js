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

const Help = ({ goBack }) => {
  const [activeTab, setActiveTab] = useState('faq');
  const [expandedFAQ, setExpandedFAQ] = useState(null);

  const faqData = [
    {
      id: 1,
      question: 'How do I register a new waste bin?',
      answer: 'To register a new waste bin, go to the "Bins" section, tap the "+" button, and fill in the required information including bin location, type, and capacity. Once submitted, your bin will be assigned a unique ID.',
      category: 'bins',
    },
    {
      id: 2,
      question: 'How do I make a payment?',
      answer: 'You can make payments through the "Payments" section. Select your outstanding bills, choose your preferred payment method (card, mobile money, or bank transfer), and complete the transaction.',
      category: 'payments',
    },
    {
      id: 3,
      question: 'When will my bin be collected?',
      answer: 'Collection schedules are displayed in the "Collections" section. You can view upcoming collections and receive notifications 24 hours before collection time.',
      category: 'collections',
    },
    {
      id: 4,
      question: 'How do I change my notification preferences?',
      answer: 'Go to Notifications > Settings tab to customize your notification preferences. You can enable/disable push notifications, email alerts, SMS notifications, and more.',
      category: 'notifications',
    },
    {
      id: 5,
      question: 'What types of waste can I dispose of?',
      answer: 'You can dispose of general household waste, recyclables (plastic, paper, glass), and organic waste. Hazardous materials like batteries, chemicals, and electronics require special disposal methods.',
      category: 'waste',
    },
    {
      id: 6,
      question: 'How do I report a missed collection?',
      answer: 'If your bin wasn\'t collected as scheduled, go to the "Account" section, tap on "Help and Support" , and reach out to our support team. Our team will investigate and reschedule if necessary.',
      category: 'collections',
    },
    {
      id: 7,
      question: 'How do I update my account information?',
      answer: 'Go to the "Profile" section to update your personal information, contact details, and account preferences. Changes are saved automatically.',
      category: 'account',
    },
    {
      id: 8,
      question: 'What should I do if my payment fails?',
      answer: 'If a payment fails, check your payment method details and try again. If the issue persists, contact our support team through the "Contact Support" option.',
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
      title: 'Live Chat',
      description: 'Start a live chat session',
      icon: 'chat-bubble',
      action: () => {
        // Navigate to live chat screen
        Alert.alert('Live Chat', 'Live chat feature coming soon!');
      },
      color: '#ff9800',
    },
  ];

  const guideData = [
    {
      id: 1,
      title: 'Getting Started',
      description: 'Learn how to set up your account and register your first bin',
      icon: 'play-circle-fill',
      steps: [
        'Download and install the app',
        'Create your account with email verification',
        'Complete your profile information',
        'Register your first waste bin',
        'Set up payment method',
        'Enable notifications for updates',
      ],
    },
    {
      id: 2,
      title: 'Managing Bins',
      description: 'How to add, edit, and manage your waste bins',
      icon: 'delete',
      steps: [
        'Navigate to the Bins section',
        'Tap the + button to add a new bin',
        'Fill in bin details (location, type, capacity)',
        'Submit for approval',
        'View bin status and collection schedule',
        'Edit bin information as needed',
      ],
    },
    {
      id: 3,
      title: 'Making Payments',
      description: 'Complete guide to making payments and managing bills',
      icon: 'payment',
      steps: [
        'Go to the Payments section',
        'View outstanding bills and due dates',
        'Select bills to pay',
        'Choose payment method',
        'Complete secure payment',
        'Download receipt for records',
      ],
    },
    {
      id: 4,
      title: 'Collection Schedules',
      description: 'Understanding collection schedules and notifications',
      icon: 'schedule',
      steps: [
        'Check the Collections section regularly',
        'View upcoming collection dates',
        'Prepare bins before collection time',
        'Receive notifications 24 hours prior',
        'Track collection status',
        'Report any issues if needed',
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
        // Navigate to detailed guide screen
        Alert.alert(item.title, item.steps.map((step, index) => `${index + 1}. ${step}`).join('\n'));
      }}
    >
      <View style={styles.guideHeader}>
        <View style={styles.guideIcon}>
          <Icon name={item.icon} size={moderateScale(24)} color="#00c853" />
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
    },
    backButton: {
      marginRight: scale(15),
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
    },
    tabButton: {
      flex: 1,
      paddingVertical: verticalScale(10),
      paddingHorizontal: scale(15),
      borderRadius: moderateScale(20),
      alignItems: 'center',
    },
    tabButtonActive: {
      backgroundColor: '#00c853',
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

export default Help;