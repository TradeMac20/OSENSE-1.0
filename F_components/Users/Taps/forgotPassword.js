import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  SafeAreaView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import auth from '@react-native-firebase/auth';

const ForgotPasswordComponent = () => {
  const navigation = useNavigation();
  const [screenData, setScreenData] = useState(Dimensions.get('window'));
  const [isLandscape, setIsLandscape] = useState(false);
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  useEffect(() => {
    const onChange = (result) => {
      setScreenData(result.window);
      setIsLandscape(result.window.width > result.window.height);
    };
    
    const subscription = Dimensions.addEventListener('change', onChange);
    return () => subscription?.remove();
  }, []);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleResetPassword = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    setIsLoading(true);

    try {
      await auth().sendPasswordResetEmail(email);
      setEmailSent(true);
      Alert.alert(
        'Email Sent',
        'Password reset email has been sent to your email address. Please check your inbox and follow the instructions to reset your password.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error) {
      let errorMessage = 'Failed to send password reset email';
      
      if (error.code === 'auth/user-not-found') {
        errorMessage = 'No account found with this email address';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address';
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = 'Too many requests. Please try again later';
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar 
        backgroundColor="#00C853" 
        barStyle="dark-content" 
      />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Icon name="arrow-back" size={moderateScale(24)} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Forgot Password</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView 
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            isLandscape && styles.scrollContentLandscape
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Icon */}
          <View style={styles.iconContainer}>
            <View style={styles.iconCircle}>
              <Icon name="lock-reset" size={moderateScale(40)} color="#ffffff" />
            </View>
          </View>

          {/* Title and Description */}
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              Reset Your Password
            </Text>
            <Text style={styles.description}>
              Enter your email address and we'll send you a link to reset your password.
            </Text>
          </View>

          {/* Email Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>
              Email Address
            </Text>
            <View style={styles.emailInputContainer}>
              <Icon 
                name="email" 
                size={moderateScale(20)} 
                color="#666666" 
                style={styles.emailIcon}
              />
              <TextInput
                style={styles.emailInput}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email address"
                placeholderTextColor="#666666"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </View>
          </View>

          {/* Reset Password Button */}
          <TouchableOpacity
            style={[
              styles.resetButton,
              { 
                backgroundColor: isLoading || !email || emailSent
                  ? '#cccccc' 
                  : '#00C853' 
              }
            ]}
            onPress={handleResetPassword}
            disabled={isLoading || !email || emailSent}
            activeOpacity={0.8}
          >
            <Text style={styles.resetButtonText}>
              {isLoading ? 'Sending Email...' : emailSent ? 'Email Sent' : 'Send Reset Email'}
            </Text>
          </TouchableOpacity>

          {/* Back to Login */}
          <TouchableOpacity
            style={styles.backToLoginButton}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.7}
          >
            <Icon name="arrow-back" size={moderateScale(16)} color="#00C853" />
            <Text style={styles.backToLoginText}>
              Back to Login
            </Text>
          </TouchableOpacity>

          {/* Help Text */}
          <View style={styles.helpContainer}>
            <Text style={styles.helpTitle}>
              Didn't receive the email?
            </Text>
            <Text style={styles.helpText}>
              • Check your spam/junk folder
            </Text>
            <Text style={styles.helpText}>
              • Make sure the email address is correct
            </Text>
            <Text style={styles.helpText}>
              • Wait a few minutes and try again
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(15),
    backgroundColor: '#00C853',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: scale(2),
  },
  headerTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerSpacer: {
    width: scale(28),
  },
  scrollContent: {
    padding: scale(20),
    paddingTop: verticalScale(40),
  },
  scrollContentLandscape: {
    paddingHorizontal: scale(50),
    paddingTop: verticalScale(20),
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: verticalScale(30),
  },
  iconCircle: {
    width: scale(80),
    height: scale(80),
    borderRadius: scale(40),
    backgroundColor: '#00C853',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: verticalScale(40),
  },
  title: {
    fontSize: moderateScale(24),
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: verticalScale(10),
    color: '#333333',
  },
  description: {
    fontSize: moderateScale(16),
    textAlign: 'center',
    lineHeight: moderateScale(24),
    paddingHorizontal: scale(20),
    color: '#666666',
  },
  inputContainer: {
    marginBottom: verticalScale(30),
  },
  inputLabel: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    marginBottom: verticalScale(8),
    color: '#333333',
  },
  emailInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: scale(12),
    paddingHorizontal: scale(15),
    backgroundColor: '#ffffff',
    borderColor: '#e0e0e0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  emailIcon: {
    marginRight: scale(10),
  },
  emailInput: {
    flex: 1,
    fontSize: moderateScale(16),
    paddingVertical: verticalScale(15),
    color: '#000000',
  },
  resetButton: {
    paddingVertical: verticalScale(15),
    borderRadius: scale(12),
    alignItems: 'center',
    marginBottom: verticalScale(20),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  resetButtonText: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: '#ffffff',
  },
  backToLoginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(15),
    marginBottom: verticalScale(30),
  },
  backToLoginText: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    marginLeft: scale(5),
    color: '#00C853',
  },
  helpContainer: {
    padding: scale(15),
    borderRadius: scale(12),
    backgroundColor: 'rgba(0, 200, 83, 0.1)',
  },
  helpTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    marginBottom: verticalScale(10),
    color: '#333333',
  },
  helpText: {
    fontSize: moderateScale(14),
    marginBottom: verticalScale(5),
    lineHeight: moderateScale(20),
    color: '#666666',
  },
});

export default ForgotPasswordComponent;