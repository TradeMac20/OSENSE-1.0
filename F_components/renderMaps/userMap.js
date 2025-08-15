const AuthForm = ({ type = 'login', onSubmit, toggleScreen, onShowGuestHome }) => {
  const [showModal, setShowModal] = useState(false);
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);
  const [registrationData, setRegistrationData] = useState(null);
  const [verificationAttempts, setVerificationAttempts] = useState(0);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [rateLimitEndTime, setRateLimitEndTime] = useState(null);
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

  // FIXED: Rate limit management
  useEffect(() => {
    checkRateLimitStatus();
  }, []);

  const checkRateLimitStatus = async () => {
    try {
      const rateLimitData = await AsyncStorage.getItem('@rate_limit_data');
      if (rateLimitData) {
        const { endTime, attempts } = JSON.parse(rateLimitData);
        const now = Date.now();
        
        if (now < endTime) {
          setIsRateLimited(true);
          setRateLimitEndTime(endTime);
          setVerificationAttempts(attempts || 0);
          
          // Set timer to auto-reset when rate limit expires
          const timeRemaining = endTime - now;
          setTimeout(() => {
            setIsRateLimited(false);
            setRateLimitEndTime(null);
            AsyncStorage.removeItem('@rate_limit_data');
          }, timeRemaining);
        } else {
          // Rate limit expired, clear it
          await AsyncStorage.removeItem('@rate_limit_data');
        }
      }
    } catch (error) {
      console.error('Error checking rate limit status:', error);
    }
  };

  const setRateLimit = async (durationHours = 1) => {
    const endTime = Date.now() + (durationHours * 60 * 60 * 1000);
    const rateLimitData = {
      endTime,
      attempts: verificationAttempts
    };
    
    await AsyncStorage.setItem('@rate_limit_data', JSON.stringify(rateLimitData));
    setIsRateLimited(true);
    setRateLimitEndTime(endTime);
    
    // Auto-reset after duration
    setTimeout(() => {
      setIsRateLimited(false);
      setRateLimitEndTime(null);
      AsyncStorage.removeItem('@rate_limit_data');
    }, durationHours * 60 * 60 * 1000);
  };

  const getRemainingTime = () => {
    if (!rateLimitEndTime) return '';
    
    const remaining = rateLimitEndTime - Date.now();
    if (remaining <= 0) return '';
    
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  // ENHANCED: Email verification with comprehensive rate limit handling
  const sendEmailVerification = async (user) => {
    try {
      // Check rate limit first
      if (isRateLimited) {
        Alert.alert(
          'Rate Limited',
          `Too many verification attempts. Please wait ${getRemainingTime()} before trying again.`
        );
        return false;
      }

      console.log('📧 Sending verification email to:', user.email);
      
      if (!user || !user.email) {
        throw new Error('Invalid user object');
      }

      // ENHANCED: Use different approaches based on attempt count
      let emailSent = false;
      
      if (verificationAttempts === 0) {
        // First attempt: Standard verification
        await user.sendEmailVerification();
        emailSent = true;
      } else if (verificationAttempts === 1) {
        // Second attempt: With action code settings
        const actionCodeSettings = {
          url: 'https://your-app.firebaseapp.com/__/auth/action',
          handleCodeInApp: false,
        };
        await user.sendEmailVerification(actionCodeSettings);
        emailSent = true;
      } else {
        // Third+ attempt: Minimal approach
        await user.sendEmailVerification();
        emailSent = true;
      }
      
      if (emailSent) {
        setVerificationEmailSent(true);
        setVerificationAttempts(prev => prev + 1);
        console.log('✅ Verification email sent successfully');
        
        // Set progressive delays
        if (verificationAttempts >= 2) {
          await setRateLimit(0.5); // 30 minutes after 3rd attempt
        }
      }
      
      return emailSent;
      
    } catch (error) {
      console.error('❌ Error sending verification email:', error);
      
      let errorMessage = 'Failed to send verification email. ';
      let shouldSetRateLimit = false;
      
      switch (error.code) {
        case 'auth/too-many-requests':
          errorMessage = 'Too many requests detected. ';
          shouldSetRateLimit = true;
          
          if (error.message.includes('unusual activity')) {
            errorMessage += 'Firebase has temporarily blocked requests from this device due to unusual activity. ';
            await setRateLimit(2); // 2 hours
          } else {
            errorMessage += 'Please wait a few minutes before trying again.';
            await setRateLimit(0.25); // 15 minutes
          }
          break;
          
        case 'auth/user-token-expired':
          errorMessage += 'Session expired. Please try registering again.';
          break;
          
        case 'auth/invalid-email':
          errorMessage += 'Invalid email address.';
          break;
          
        case 'auth/user-not-found':
          errorMessage += 'User not found. Please try registering again.';
          break;
          
        case 'auth/network-request-failed':
          errorMessage += 'Network error. Please check your internet connection.';
          break;
          
        default:
          errorMessage += error.message || 'Please try again later.';
          if (verificationAttempts >= 3) {
            shouldSetRateLimit = true;
            await setRateLimit(1); // 1 hour
          }
      }
      
      Alert.alert('Email Verification Error', errorMessage);
      return false;
    }
  };

  // ENHANCED: Manual verification bypass option
  const handleManualVerification = () => {
    Alert.alert(
      'Manual Verification',
      'If you\'re having trouble with email verification, you can:\n\n1. Check all email folders (spam, promotions, etc.)\n2. Try a different email address\n3. Contact support for assistance\n\nWould you like to try a different approach?',
      [
        { text: 'Keep Trying', style: 'cancel' },
        { 
          text: 'Try Different Email',
          onPress: () => {
            setShowEmailVerification(false);
            setVerificationAttempts(0);
            setEmail('');
          }
        },
        {
          text: 'Contact Support',
          onPress: () => {
            // Open support contact
            Alert.alert('Support', 'Please contact support@osense.app for assistance with email verification.');
          }
        }
      ]
    );
  };

  // ENHANCED: Verification check with better error handling
  const checkEmailVerification = async () => {
    if (isCheckingVerification) return;
    
    setIsCheckingVerification(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        Alert.alert('Session Expired', 'Please try logging in again.');
        setShowEmailVerification(false);
        return;
      }

      console.log('🔍 Checking email verification status...');
      
      // Force reload with retry logic
      let retryCount = 0;
      const maxRetries = 3;
      let refreshedUser = null;
      
      while (retryCount < maxRetries) {
        try {
          await currentUser.reload();
          refreshedUser = auth.currentUser;
          break;
        } catch (reloadError) {
          retryCount++;
          if (retryCount === maxRetries) {
            throw reloadError;
          }
          console.log(`Retry ${retryCount}/${maxRetries} for user reload...`);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      
      console.log('📊 Current verification status:', refreshedUser?.emailVerified);

      if (refreshedUser?.emailVerified) {
        console.log('✅ Email verification confirmed!');
        
        // Clear rate limit on successful verification
        await AsyncStorage.removeItem('@rate_limit_data');
        setIsRateLimited(false);
        
        if (isLogin) {
          // Handle login verification success
          try {
            const idToken = await refreshedUser.getIdToken(true);
            const response = await login(idToken);
            
            const userData = response?.user || {
              id: refreshedUser.uid,
              name: refreshedUser.displayName || name || 'User',
              email: refreshedUser.email,
              role: 'consumer',
              uid: refreshedUser.uid
            };
            
            Alert.alert(
              '🎉 Success!', 
              'Email verified successfully! Logging you in...',
              [{ text: 'Continue', onPress: () => {
                setShowEmailVerification(false);
                onSubmit(userData);
              }}]
            );
          } catch (loginError) {
            console.error('❌ Login error after verification:', loginError);
            Alert.alert(
              'Login Error', 
              'Email verified but login failed. Please try logging in manually.',
              [{ text: 'Go to Login', onPress: () => {
                setShowEmailVerification(false);
                if (!isLogin) toggleScreen();
              }}]
            );
          }
          
        } else {
          // Handle registration verification success
          try {
            console.log('✅ Email verified, completing registration...');
            
            const response = await register({
              uid: refreshedUser.uid,
              username: registrationData.name,
              email: refreshedUser.email,
              role: registrationData.role,
            });
            
            console.log('✅ Registration completed successfully');
            
            Alert.alert(
              '🎉 Registration Successful!',
              `Welcome ${registrationData.name}! Your account has been created and verified.`,
              [
                {
                  text: 'Login Now',
                  onPress: () => {
                    setShowEmailVerification(false);
                    setRegistrationData(null);
                    setName('');
                    setEmail('');
                    setPassword('');
                    setConfirmPassword('');
                    setRole(null);
                    setVerificationAttempts(0);
                    toggleScreen();
                  }
                }
              ]
            );
          } catch (registerError) {
            console.error('❌ Registration error after verification:', registerError);
            Alert.alert(
              'Registration Issue',
              'Email verified but registration completion failed. Please try logging in.',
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
        console.log('⏳ Email not verified yet');
        
        Alert.alert(
          'Email Not Verified Yet',
          `Please check your email (including spam/junk folder) and click the verification link.\n\nIt may take a few minutes to arrive.`,
          [
            {
              text: 'Resend Email',
              onPress: () => {
                if (!isRateLimited && verificationAttempts < 5) {
                  sendEmailVerification(currentUser);
                } else if (isRateLimited) {
                  Alert.alert(
                    'Please Wait',
                    `Too many attempts. Please wait ${getRemainingTime()} before trying again.`
                  );
                } else {
                  handleManualVerification();
                }
              },
            },
            { text: 'Keep Waiting', style: 'cancel' },
            { text: 'Need Help?', onPress: handleManualVerification }
          ]
        );
      }
    } catch (error) {
      console.error('❌ Verification check error:', error);
      
      let errorMessage = 'Unable to check verification status. ';
      
      switch (error.code) {
        case 'auth/network-request-failed':
          errorMessage += 'Please check your internet connection and try again.';
          break;
        case 'auth/user-token-expired':
          errorMessage += 'Session expired. Please start the process again.';
          break;
        case 'auth/too-many-requests':
          errorMessage += 'Too many requests. Please wait before trying again.';
          await setRateLimit(0.5);
          break;
        default:
          errorMessage += 'Please try again.';
      }
      
      Alert.alert('Verification Error', errorMessage);
    } finally {
      setIsCheckingVerification(false);
    }
  };

  // ENHANCED: Form submission with rate limit awareness
  const handleFormSubmit = async () => {
    // Check if rate limited
    if (isRateLimited) {
      Alert.alert(
        'Please Wait',
        `Too many authentication attempts. Please wait ${getRemainingTime()} before trying again.`
      );
      return;
    }

    // Validation
    if (!email || !password) {
      Alert.alert('Validation Error', 'Please enter both email and password.');
      return;
    }

    if (!isLogin && (!name || !role)) {
      Alert.alert('Validation Error', 'Please fill out all required fields.');
      return;
    }

    if (!isLogin && password !== confirmPassword) {
      Alert.alert('Validation Error', 'Passwords do not match.');
      return;
    }

    if (!isLogin && password.length < 6) {
      Alert.alert('Validation Error', 'Password must be at least 6 characters long.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      Alert.alert('Validation Error', 'Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    
    try {
      if (isLogin) {
        // LOGIN FLOW
        console.log('🔐 Attempting login for:', email);
        
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;

        console.log('📊 Login successful, checking verification status:', user.emailVerified);

        if (!user.emailVerified) {
          console.log('⚠️ Email not verified for login');
          setVerificationEmailSent(false);
          setVerificationAttempts(0);
          setShowEmailVerification(true);
          setIsLoading(false);
          
          // Send verification email if not rate limited
          if (!isRateLimited) {
            await sendEmailVerification(user);
          }
          return;
        }

        // Email is verified, proceed with login
        console.log('✅ Email verified, completing login...');
        const idToken = await user.getIdToken(true);
        const response = await login(idToken);
        
        const userData = response?.user || {
          id: user.uid,
          name: user.displayName || name || 'User',
          email: user.email,
          role: 'consumer',
          uid: user.uid
        };
        
        Alert.alert('Success', 'Logged in successfully!', [
          { text: 'Continue', onPress: () => onSubmit(userData) }
        ]);
        
      } else {
        // REGISTRATION FLOW
        console.log('📝 Starting registration for:', email);
        
        setRegistrationData({
          name: name.trim(),
          email: email.toLowerCase().trim(),
          role: role
        });
        
        try {
          console.log('🔐 Creating Firebase user...');
          const userCredential = await auth.createUserWithEmailAndPassword(
            email.toLowerCase().trim(), 
            password
          );
          const user = userCredential.user;
          
          console.log('✅ Firebase user created:', user.uid);
          
          if (name.trim()) {
            await user.updateProfile({
              displayName: name.trim()
            });
            console.log('✅ Display name updated');
          }
          
          // Send verification email if not rate limited
          console.log('📧 Sending verification email...');
          let emailSent = false;
          if (!isRateLimited) {
            emailSent = await sendEmailVerification(user);
          }
          
          setShowEmailVerification(true);
          setIsLoading(false);
          
          if (emailSent) {
            Alert.alert(
              '📧 Check Your Email!',
              `We've sent a verification link to:\n${email}\n\nPlease check your email (including spam folder) and click the verification link.`,
              [{ text: 'Got it!' }]
            );
          } else if (isRateLimited) {
            Alert.alert(
              '⏳ Verification Pending',
              `Your account has been created. Due to rate limiting, please wait ${getRemainingTime()} before requesting a verification email, or check your email as one may already be on the way.`,
              [{ text: 'Continue' }]
            );
          } else {
            Alert.alert(
              '⚠️ Email Issue',
              'Account created but verification email failed. You can try resending from the verification screen.',
              [{ text: 'Continue' }]
            );
          }
          
        } catch (authError) {
          console.error('❌ Registration error:', authError);
          setIsLoading(false);
          setRegistrationData(null);
          
          // Handle rate limiting during registration
          if (authError.code === 'auth/too-many-requests') {
            await setRateLimit(1);
          }
          
          let errorMessage = 'Registration failed. ';
          
          switch (authError.code) {
            case 'auth/email-already-in-use':
              errorMessage = 'An account with this email already exists. Please try logging in instead.';
              break;
            case 'auth/weak-password':
              errorMessage = 'Password is too weak. Please choose a stronger password (at least 6 characters).';
              break;
            case 'auth/invalid-email':
              errorMessage = 'Please enter a valid email address.';
              break;
            case 'auth/too-many-requests':
              errorMessage = 'Too many registration attempts. Please wait before trying again.';
              break;
            default:
              errorMessage += authError.message || 'Please try again.';
          }
          
          Alert.alert('Registration Error', errorMessage);
          return;
        }
      }
      
    } catch (error) {
      console.error('💥 Unexpected auth error:', error);
      setIsLoading(false);
      setRegistrationData(null);
      
      // Handle rate limiting
      if (error.code === 'auth/too-many-requests') {
        await setRateLimit(1);
      }
      
      Alert.alert(
        'Authentication Error', 
        'An unexpected error occurred. Please check your internet connection and try again.'
      );
    }
  };

  // ENHANCED: Reset function for development
  const handleResetRateLimit = async () => {
    try {
      await AsyncStorage.removeItem('@rate_limit_data');
      setIsRateLimited(false);
      setRateLimitEndTime(null);
      setVerificationAttempts(0);
      
      Alert.alert('Reset Complete', 'Rate limit has been reset. You can try again now.');
    } catch (error) {
      console.error('Error resetting rate limit:', error);
    }
  };

  // FIXED: Enhanced cancellation handling
    const handleCancelVerification = () => {
      Alert.alert(
        'Cancel Email Verification',
        isLogin 
          ? "You won't be able to access your account without verifying your email address."
          : 'Canceling will delete your account. You can register again later if needed.',
        [
          { text: 'Continue Verification', style: 'cancel' },
          {
            text: 'Cancel',
            style: 'destructive',
            onPress: async () => {
              try {
                const currentUser = auth.currentUser;
                if (!isLogin && currentUser) {
                  console.log('🗑️ Deleting unverified user account');
                  await currentUser.delete();
                }
                
                setShowEmailVerification(false);
                setVerificationEmailSent(false);
                setRegistrationData(null);
                setVerificationAttempts(0);
                
                // Clear form data
                if (!isLogin) {
                  setName('');
                  setEmail('');
                  setPassword('');
                  setConfirmPassword('');
                  setRole(null);
                }
                
              } catch (error) {
                console.error('❌ Error during cancellation:', error);
                setShowEmailVerification(false);
                setVerificationEmailSent(false);
                setRegistrationData(null);
                setVerificationAttempts(0);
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
  

  // EMAIL VERIFICATION UI with rate limit display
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
                name={verificationEmailSent ? "email-check" : "email-outline"} 
                size={scale(60)} 
                color={verificationEmailSent ? "#00C853" : "#ff9800"} 
                style={styles.verificationIcon} 
              />
              
              <Text style={styles.verificationTitle}>
                {isLogin ? '🔐 Verify Your Email' : '📧 Check Your Email'}
              </Text>
              
              <Text style={styles.verificationSubtitle}>
                {isLogin 
                  ? "Your account requires email verification to continue."
                  : `We've sent a verification link to verify your account.`
                }
              </Text>
              
              <Text style={styles.emailText}>{email}</Text>
              
              {isRateLimited && (
                <View style={styles.rateLimitContainer}>
                  <Text style={styles.rateLimitText}>
                    ⏳ Rate limited. Time remaining: {getRemainingTime()}
                  </Text>
                </View>
              )}
              
              <View style={styles.instructionsContainer}>
                <Text style={styles.verificationInstructions}>
                  📋 <Text style={styles.bold}>How to verify:</Text>{'\n'}
                  {'\n'}1. 📪 Check your email inbox
                  {'\n'}2. 📁 Also check spam/junk folder
                  {'\n'}3. 🔗 Click the verification link
                  {'\n'}4. ↩️ Come back and tap "I've Verified"
                  {'\n'}
                  {'\n'}⏱️ <Text style={styles.italic}>Email may take a few minutes to arrive</Text>
                </Text>
              </View>
              
              <TouchableOpacity 
                style={[styles.button, (isCheckingVerification || isRateLimited) && styles.buttonDisabled]} 
                onPress={checkEmailVerification} 
                disabled={isCheckingVerification || isRateLimited}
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
                style={[styles.button, styles.secondaryButton, isRateLimited && styles.buttonDisabled]} 
                onPress={() => {
                  const currentUser = auth.currentUser;
                  if (currentUser && !isRateLimited) {
                    sendEmailVerification(currentUser);
                  } else if (isRateLimited) {
                    Alert.alert(
                      'Please Wait',
                      `Rate limited. Please wait ${getRemainingTime()} before trying again.`
                    );
                  } else {
                    Alert.alert('Error', 'Session expired. Please try again.');
                  }
                }} 
                disabled={isCheckingVerification || isRateLimited || verificationAttempts >= 5}
              >
                <Text style={[styles.buttonText, styles.secondaryButtonText]}>
                  {isRateLimited 
                    ? `⏳ Wait ${getRemainingTime()}` 
                    : verificationAttempts >= 5 
                      ? '❌ Too Many Attempts' 
                      : '📧 Resend Verification Email'
                  }
                </Text>
              </TouchableOpacity>
              
              {verificationAttempts >= 3 && (
                <TouchableOpacity 
                  style={[styles.button, styles.helpButton]} 
                  onPress={handleManualVerification}
                >
                  <Text style={[styles.buttonText, styles.helpButtonText]}>
                    🆘 Need Help?
                  </Text>
                </TouchableOpacity>
              )}
              
              <TouchableOpacity 
                style={styles.cancelButton} 
                onPress={handleCancelVerification} 
                disabled={isCheckingVerification}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              {/* Development Reset Button - Remove in production */}
              {__DEV__ && (
                <TouchableOpacity 
                  style={[styles.button, styles.devButton]} 
                  onPress={handleResetRateLimit}
                >
                  <Text style={[styles.buttonText, styles.devButtonText]}>
                    🔧 Reset Rate Limit (Dev)
                  </Text>
                </TouchableOpacity>
              )}
              
              {verificationAttempts > 0 && (
                <Text style={styles.attemptsText}>
                  Verification emails sent: {verificationAttempts}/5
                </Text>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // Main auth form UI remains the same...
  // [Include your existing form UI here]
  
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
                    name={verificationEmailSent ? "email-check" : "email-outline"} 
                    size={scale(60)} 
                    color={verificationEmailSent ? "#00C853" : "#ff9800"} 
                    style={styles.verificationIcon} 
                  />
                  
                  <Text style={styles.verificationTitle}>
                    {isLogin ? '🔐 Verify Your Email' : '📧 Check Your Email'}
                  </Text>
                  
                  <Text style={styles.verificationSubtitle}>
                    {isLogin 
                      ? "Your account requires email verification to continue."
                      : `We've sent a verification link to verify your account.`
                    }
                  </Text>
                  
                  <Text style={styles.emailText}>{email}</Text>
                  
                  <View style={styles.instructionsContainer}>
                    <Text style={styles.verificationInstructions}>
                      📋 <Text style={styles.bold}>How to verify:</Text>{'\n'}
                      {'\n'}1. 📪 Check your email inbox
                      {'\n'}2. 📁 Also check spam/junk folder
                      {'\n'}3. 🔗 Click the verification link
                      {'\n'}4. ↩️ Come back and tap "I've Verified"
                      {'\n'}
                      {'\n'}⏱️ <Text style={styles.italic}>Email may take a few minutes to arrive</Text>
                    </Text>
                  </View>
                  
                  <TouchableOpacity 
                    style={[styles.button, isCheckingVerification && styles.buttonDisabled]} 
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
                    onPress={() => {
                      const currentUser = auth.currentUser;
                      if (currentUser) {
                        sendEmailVerification(currentUser);
                      } else {
                        Alert.alert('Error', 'Session expired. Please try again.');
                      }
                    }} 
                    disabled={isCheckingVerification || verificationAttempts >= 3}
                  >
                    <Text style={[styles.buttonText, styles.secondaryButtonText]}>
                      {verificationAttempts >= 3 ? '⏳ Wait Before Resending' : '📧 Resend Verification Email'}
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.cancelButton} 
                    onPress={handleCancelVerification} 
                    disabled={isCheckingVerification}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  
                  {verificationAttempts > 0 && (
                    <Text style={styles.attemptsText}>
                      Verification emails sent: {verificationAttempts}/3
                    </Text>
                  )}
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
  );
};