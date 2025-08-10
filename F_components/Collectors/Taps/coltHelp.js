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

const CollectorHelp = ({ goBack }) => {
  const [activeTab, setActiveTab] = useState('faq');
  const [expandedFAQ, setExpandedFAQ] = useState(null);

  const faqData = [
    {
      id: 1,
      question: 'How do I view my daily collection routes?',
      answer: 'Go to the "Routes" section to view your assigned collection routes for the day. Routes are automatically optimized for efficiency and show estimated completion times.',
      category: 'routes',
    },
    {
      id: 2,
      question: 'How do I mark a bin as collected?',
      answer: 'Scan the QR code on the bin or manually search for the bin ID, then tap "Mark as Collected". You can also add photos and notes about the collection status.',
      category: 'collection',
    },
    {
      id: 3,
      question: 'What should I do if a bin is not accessible?',
      answer: 'Mark the bin as "Inaccessible" and provide a reason (blocked access, locked gate, etc.). The system will automatically reschedule the collection and notify the customer.',
      category: 'collection',
    },
    {
      id: 4,
      question: 'How do I report a damaged or overflowing bin?',
      answer: 'When scanning a bin, select "Report Issue" and choose the appropriate category (damaged, overflowing, contaminated). Take photos and add notes for the maintenance team.',
      category: 'issues',
    },
    {
      id: 5,
      question: 'Can I change the order of collections on my route?',
      answer: 'Yes, you can reorder stops within your assigned route for efficiency. However, priority collections (medical waste, special requests) must be completed first.',
      category: 'routes',
    },
    {
      id: 6,
      question: 'How do I clock in and out for my shifts?',
      answer: 'Use the "Time Clock" feature on the home screen to clock in when you start and clock out when you finish. Your location is recorded for verification.',
      category: 'timesheet',
    },
    {
      id: 7,
      question: 'What if I encounter hazardous waste?',
      answer: 'Do not collect hazardous materials. Mark the bin as "Hazardous Waste Detected", take photos, and immediately contact your supervisor or the emergency line.',
      category: 'safety',
    },
    {
      id: 8,
      question: 'How do I submit my daily collection report?',
      answer: 'Your collection data is automatically recorded as you scan bins. At the end of your shift, review and submit your daily report through the "Reports" section.',
      category: 'reports',
    },
    {
      id: 9,
      question: 'Can I see my performance metrics?',
      answer: 'Yes, view your collection efficiency, on-time performance, and customer ratings in the "My Performance" section. Monthly summaries are also available.',
      category: 'performance',
    },
    {
      id: 10,
      question: 'How do I handle customer complaints during collection?',
      answer: 'Listen politely, document the complaint in the app under "Customer Issues", and refer them to customer service. Do not attempt to resolve billing or service disputes directly.',
      category: 'customer-service',
    },
    {
      id: 11,
      question: 'What should I do if my truck breaks down?',
      answer: 'Immediately contact dispatch through the emergency button in the app. Mark your current location and provide vehicle details. Do not leave the vehicle unattended.',
      category: 'emergency',
    },
    {
      id: 12,
      question: 'How do I request time off or swap shifts?',
      answer: 'Use the "Schedule" section to request time off or view available shift swaps with other collectors. All requests require supervisor approval.',
      category: 'scheduling',
    },
  ];

  const contactOptions = [
    {
      id: 1,
      title: 'Dispatch Center',
      description: 'Contact dispatch for route changes and emergencies',
      icon: 'radio',
      action: () => Linking.openURL('tel:+233598046818'),
      color: '#f44336',
    },
    {
      id: 2,
      title: 'Supervisor',
      description: 'Reach your direct supervisor for guidance',
      icon: 'supervisor-account',
      action: () => Linking.openURL('tel:+233598046819'),
      color: '#ff9800',
    },
    {
      id: 3,
      title: 'Technical Support',
      description: 'App issues and technical problems',
      icon: 'build',
      action: () => Linking.openURL('mailto:tech-support@osensetracker.com'),
      color: '#2196f3',
    },
    {
      id: 4,
      title: 'HR Department',
      description: 'Payroll, benefits, and employment questions',
      icon: 'people',
      action: () => Linking.openURL('mailto:hr@osensetracker.com'),
      color: '#9c27b0',
    },
    {
      id: 5,
      title: 'Emergency Line',
      description: 'For accidents, injuries, and urgent situations',
      icon: 'emergency',
      action: () => Linking.openURL('tel:911'),
      color: '#d32f2f',
    },
    {
      id: 6,
      title: 'WhatsApp Group',
      description: 'Join the collector communication group',
      icon: 'chat',
      action: () => Linking.openURL('https://wa.me/233543369960'),
      color: '#25d366',
    },
  ];

  const guideData = [
    {
      id: 1,
      title: 'Starting Your Shift',
      description: 'Step-by-step guide to beginning your workday',
      icon: 'play-circle-fill',
      steps: [
        'Clock in using the Time Clock feature',
        'Check your assigned routes for the day',
        'Perform vehicle safety inspection',
        'Load necessary equipment and supplies',
        'Review any special instructions or priority collections',
        'Begin navigation to your first stop',
      ],
    },
    {
      id: 2,
      title: 'Bin Collection Process',
      description: 'How to properly collect and record waste bins',
      icon: 'delete',
      steps: [
        'Approach the bin location safely',
        'Scan the QR code or enter bin ID manually',
        'Check bin contents for contamination',
        'Empty bin into collection vehicle',
        'Mark as collected in the app',
        'Take photo if required or if issues found',
        'Move to next collection point',
      ],
    },
    {
      id: 3,
      title: 'Handling Special Situations',
      description: 'Dealing with problematic collections',
      icon: 'warning',
      steps: [
        'Inaccessible bins: Mark as inaccessible with reason',
        'Overflowing bins: Take photo, collect what\'s safe',
        'Contaminated bins: Do not collect, report issue',
        'Hazardous waste: Do not touch, contact supervisor',
        'Customer complaints: Document and refer to customer service',
        'Missing bins: Mark as missing and notify dispatch',
      ],
    },
    {
      id: 4,
      title: 'End of Shift Procedures',
      description: 'Completing your workday properly',
      icon: 'assignment-turned-in',
      steps: [
        'Complete all assigned collections',
        'Return to depot and empty vehicle',
        'Perform post-trip vehicle inspection',
        'Submit daily collection report',
        'Review and submit any incident reports',
        'Clock out and secure equipment',
      ],
    },
    {
      id: 5,
      title: 'Safety Protocols',
      description: 'Essential safety guidelines for collectors',
      icon: 'security',
      steps: [
        'Always wear required PPE (gloves, vest, boots)',
        'Follow traffic safety rules when on routes',
        'Never lift bins beyond safe weight limits',
        'Report unsafe conditions immediately',
        'Use proper lifting techniques to prevent injury',
        'Keep first aid kit accessible in vehicle',
      ],
    },
    {
      id: 6,
      title: 'Using the Scanner',
      description: 'How to effectively use QR code scanning',
      icon: 'qr-code-scanner',
      steps: [
        'Ensure camera lens is clean',
        'Hold phone steady 6-12 inches from QR code',
        'Wait for successful scan confirmation',
        'If QR code is damaged, enter bin ID manually',
        'Verify bin information matches location',
        'Take photo of QR code if it needs replacement',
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
          <Icon name={item.icon} size={moderateScale(24)} color="#FF6B35" />
        </View>
        <View style={styles.guideContent}>
          <Text style={styles.guideTitle}>{item.title}</Text>
          <Text style={styles.guideDescription}>{item.description}</Text>
        </View>
        <Icon name="arrow-forward-ios" size={moderateScale(16)} color="#999" />
      </View>
    </TouchableOpacity>
  );

  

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
          <Text style={styles.title}>Collector Support</Text>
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
};const styles = StyleSheet.create({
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
      backgroundColor: '#FF6B35',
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
      backgroundColor: '#fff3f0',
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



export default CollectorHelp;