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

const Signout = ({ navigation, onSignout }) => {
  const [isLoading, setIsLoading] = useState(false);

  const accountOptions = [
    {
      id: 1,
      title: 'Account Settings',
      description: 'Manage your account preferences',
      icon: 'settings',
      action: () => navigation.navigate('Settings'),
      color: '#2196f3',
    },
    {
      id: 2,
      title: 'Privacy Policy',
      description: 'Read our privacy policy',
      icon: 'privacy-tip',
      action: () => Linking.openURL('https://wastemanagement.com/privacy'),
      color: '#9c27b0',
    },
    {
      id: 3,
      title: 'Terms of Service',
      description: 'View terms and conditions',
      icon: 'description',
      action: () => Linking.openURL('https://wastemanagement.com/terms'),
      color: '#ff9800',
    },
    {
      id: 4,
      title: 'Rate App',
      description: 'Rate us on the app store',
      icon: 'star',
      action: () => {
        // Navigate to app store rating
        Alert.alert('Rate App', 'Thank you for using our app! Please rate us on the app store.');
      },
      color: '#ffc107',
    },
    {
      id: 5,
      title: 'Share App',
      description: 'Share this app with friends',
      icon: 'share',
      action: () => {
        // Share app functionality
        Alert.alert('Share App', 'Share functionality will be implemented here.');
      },
      color: '#4caf50',
    },
    {
      id: 6,
      title: 'About',
      description: 'Learn more about this app',
      icon: 'info',
      action: () => {
        Alert.alert(
          'About',
          'Waste Management App v1.0.0\n\nA comprehensive solution for managing waste collection and payments.\n\nDeveloped with ❤️ for a cleaner environment.'
        );
      },
      color: '#607d8b',
    },
  ];

  const handleSignout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out? You will need to log in again to access your account.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            setIsLoading(true);
            try {
              // Simulate API call to sign out
              await new Promise(resolve => setTimeout(resolve, 1000));
              
              // Clear user data, tokens, etc.
              // This would typically involve clearing AsyncStorage, Redux state, etc.
              
              // Call the signout callback if provided
              if (onSignout) {
                onSignout();
              }
              
              // Navigate to login screen
              navigation.reset({
                index: 0,
                routes: [{ name: 'Login' }],
              });
            } catch (error) {
              console.error('Signout error:', error);
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            } finally {
              setIsLoading(false);
            }
          },
        },
      ]
    );
  };

  const renderAccountOption = ({ item }) => (
    <TouchableOpacity
      style={styles.accountOption}
      onPress={item.action}
    >
      <View style={[styles.accountIcon, { backgroundColor: item.color }]}>
        <Icon name={item.icon} size={moderateScale(24)} color="#fff" />
      </View>
      <View style={styles.accountContent}>
        <Text style={styles.accountTitle}>{item.title}</Text>
        <Text style={styles.accountDescription}>{item.description}</Text>
      </View>
      <Icon name="arrow-forward-ios" size={moderateScale(16)} color={'#999'} />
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
    userInfo: {
      backgroundColor: '#fff',
      borderRadius: moderateScale(15),
      padding: scale(20),
      marginBottom: verticalScale(20),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    userName: {
      fontSize: moderateScale(18),
      fontWeight: 'bold',
      color: '#333',
      marginBottom: verticalScale(4),
    },
    userEmail: {
      fontSize: moderateScale(14),
      color: '#666',
    },
    accountOption: {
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
    accountIcon: {
      width: scale(40),
      height: scale(40),
      borderRadius: scale(20),
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: scale(12),
    },
    accountContent: {
      flex: 1,
    },
    accountTitle: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: '#333',
      marginBottom: verticalScale(4),
    },
    accountDescription: {
      fontSize: moderateScale(14),
      color: '#666',
    },
    signoutButton: {
      backgroundColor: '#f44336',
      borderRadius: moderateScale(15),
      padding: scale(15),
      margin: scale(20),
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    signoutButtonText: {
      fontSize: moderateScale(16),
      fontWeight: 'bold',
      color: '#fff',
    },
    versionInfo: {
      alignItems: 'center',
      paddingVertical: verticalScale(20),
    },
    versionText: {
      fontSize: moderateScale(12),
      color: '#999',
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={moderateScale(28)} color={'#333'} />
          </TouchableOpacity>
          <Text style={styles.title}>Account</Text>
        </View>

        <View style={styles.userInfo}>
          <Text style={styles.userName}>John Doe</Text>
          <Text style={styles.userEmail}>john.doe@example.com</Text>
        </View>

        <FlatList
          data={accountOptions}
          renderItem={renderAccountOption}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            <View style={styles.versionInfo}>
              <Text style={styles.versionText}>Version 1.0.0</Text>
            </View>
          }
        />
      </View>

      <TouchableOpacity
        style={[styles.signoutButton, isLoading && { opacity: 0.7 }]}
        onPress={handleSignout}
        disabled={isLoading}
      >
        <Text style={styles.signoutButtonText}>
          {isLoading ? 'Signing Out...' : 'Sign Out'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default Signout;