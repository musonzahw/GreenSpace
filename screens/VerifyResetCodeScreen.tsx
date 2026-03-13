import React, { useState, useEffect } from 'react';
import { 
  View, TextInput, StyleSheet, Alert, 
  TouchableOpacity, KeyboardAvoidingView, Platform,
  ActivityIndicator, SafeAreaView, StatusBar,
  useColorScheme, Keyboard, TouchableWithoutFeedback
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { smsResetService } from '@/services/smsResetService';
import AppText from '../components/AppText';

export default function VerifyResetCodeScreen() {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'verify' | 'email' | 'reset'>('verify');
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  const navigation = useNavigation();
  const route = useRoute();
  const phoneNumber = (route.params as any)?.phoneNumber || '';
  const isDarkMode = useColorScheme() === 'dark';
  
  const theme = {
    background: isDarkMode ? '#121212' : '#fff',
    text: isDarkMode ? '#fff' : '#000',
    textSecondary: isDarkMode ? '#a0a0a0' : '#666',
    border: isDarkMode ? '#333' : '#ddd',
    inputBg: isDarkMode ? '#1e1e1e' : '#f9f9f9',
    inputText: isDarkMode ? '#fff' : '#000',
    placeholder: isDarkMode ? '#666' : '#999',
  };

  const handleVerifyCode = async () => {
    if (!code.trim() || code.length !== 6) {
      if (code.length === 6) { // Only show error if user tried to submit an incomplete code
        Alert.alert('Error', 'Please enter a valid 6-digit code');
      }
      return;
    }

    setLoading(true);
    try {
      const result = await smsResetService.verifyResetCode(phoneNumber, code.trim());
      
      if (result.success) {
        setPhoneVerified(true);
        // The service result might contain an email, but we'll use the one from the form
        // If we need to get email from the result, we should update the ServiceResult type
        setStep('reset');
      } else {
        // Use the message property which exists in ServiceResult type
        Alert.alert('Error', result.message || 'Invalid verification code');
      }
    } catch (error) {
      console.error('Verification error:', error);
      Alert.alert('Error', 'Failed to verify code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Auto-verify when code reaches 6 digits
  useEffect(() => {
    if (code.length === 6) {
      handleVerifyCode();
    }
  }, [code]);

  const handleEmailSubmit = async () => {
    if (!email.trim()) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }
    setStep('reset');
  };

  const handleResetPassword = async () => {
    if (!newPassword.trim()) {
      Alert.alert('Error', 'Please enter a new password');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    const result = await smsResetService.completePasswordReset(phoneNumber, code, email, newPassword);
    setLoading(false);

    if (result.success) {
      Alert.alert('Success', 'Password updated successfully!', [
        {
          text: 'OK',
          onPress: () => navigation.navigate('SignIn' as never)
        }
      ]);
    } else {
      Alert.alert('Error', result.message);
    }
  };

  const renderCodeInputs = () => {
    const codeDigits = code.split('');
    const emptyInput = '';
    const digitArray = codeDigits.concat(Array(6 - codeDigits.length).fill(emptyInput));

    return (
      <View style={styles.codeContainer}>
        {digitArray.map((digit, index) => (
          <View 
            key={index} 
            style={[
              styles.codeInput, 
              { 
                borderColor: code.length === index ? '#4CAF50' : theme.border,
                backgroundColor: theme.inputBg,
              }
            ]}
          >
            <AppText style={[styles.codeText, { color: theme.text }]}>{digit}</AppText>
          </View>
        ))}
      </View>
    );
  };

  if (step === 'verify') {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />
        <KeyboardAvoidingView 
          style={[styles.container, { backgroundColor: theme.background }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.content}>
              <View style={[styles.illustration, { backgroundColor: isDarkMode ? '#2D2D2D' : '#f0f9f0' }]}>
                <MaterialCommunityIcons name="email-check" size={60} color="#4CAF50" />
              </View>
              
              <AppText style={[styles.title, { color: theme.text }]}>Verification Code</AppText>
              <AppText style={[styles.subtitle, { color: theme.textSecondary }]}>
                We've sent a 6-digit code to {'\n'}
                <AppText style={{ fontWeight: '600' }}>{phoneNumber}</AppText>
              </AppText>
              
              <View style={styles.codeWrapper}>
                {renderCodeInputs()}
                <TextInput
                  style={[styles.hiddenInput, { fontFamily: 'SFProDisplaySemibold' }]}
                  keyboardType="number-pad"
                  value={code}
                  onChangeText={(text) => {
                    const formattedText = text.replace(/[^0-9]/g, '').substring(0, 6);
                    setCode(formattedText);
                    // Auto-submit is handled by the useEffect hook above
                  }}
                  maxLength={6}
                  autoFocus
                  keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                />
              </View>
              
              <TouchableOpacity 
                style={[
                  styles.button, 
                  (loading || code.length !== 6) && styles.buttonDisabled,
                  { 
                    backgroundColor: '#4CAF50',
                    shadowColor: isDarkMode ? 'transparent' : '#4CAF50',
                    marginTop: 24, // Add some space above the button
                  }
                ]} 
                onPress={handleVerifyCode}
                disabled={loading || code.length !== 6}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <AppText style={styles.buttonText}>{code.length === 6 ? 'Verifying...' : 'Verify Code'}</AppText>
                )}
              </TouchableOpacity>
              
              <View style={styles.resendContainer}>
                <AppText style={[styles.resendText, { color: theme.textSecondary }]}>Didn't receive a code? </AppText>
                <TouchableOpacity onPress={() => smsResetService.initiatePasswordReset(phoneNumber)}>
                  <AppText style={styles.resendLink}>Resend Code</AppText>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (step === 'email') {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />
        <KeyboardAvoidingView 
          style={[styles.container, { backgroundColor: theme.background }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.content}>
              <View style={[styles.illustration, { backgroundColor: isDarkMode ? '#2D2D2D' : '#f0f9f0' }]}>
                <MaterialCommunityIcons name="email-search" size={60} color="#4CAF50" />
              </View>
              
              <AppText style={[styles.title, { color: theme.text }]}>Identify Your Account</AppText>
              <AppText style={[styles.subtitle, { color: theme.textSecondary, marginBottom: 40 }]}>
                Please enter the email address associated with your account
              </AppText>
              
              <View style={[styles.inputContainer, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
                <MaterialCommunityIcons 
                  name="email-outline" 
                  size={20} 
                  color={theme.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={[styles.input, { color: theme.inputText, fontFamily: 'SFProDisplaySemibold' }]}
                  placeholder="Email Address"
                  placeholderTextColor={theme.placeholder}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                  returnKeyType="next"
                  onSubmitEditing={handleEmailSubmit}
                />
              </View>
              
              <TouchableOpacity 
                style={[
                  styles.button, 
                  !email.trim() && styles.buttonDisabled,
                  { 
                    backgroundColor: '#4CAF50',
                    shadowColor: isDarkMode ? 'transparent' : '#4CAF50',
                  }
                ]} 
                onPress={handleEmailSubmit}
                disabled={!email.trim()}
                activeOpacity={0.8}
              >
                <AppText style={styles.buttonText}>Continue</AppText>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => setStep('verify')}
              >
                <MaterialCommunityIcons name="arrow-left" size={20} color="#4CAF50" />
                <AppText style={[styles.backText, { color: '#4CAF50' }]}>Back to Code</AppText>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />
      <KeyboardAvoidingView 
        style={[styles.container, { backgroundColor: theme.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.content}>
            <View style={[styles.illustration, { backgroundColor: isDarkMode ? '#2D2D2D' : '#f0f9f0' }]}>
              <MaterialCommunityIcons name="lock-reset" size={60} color="#4CAF50" />
            </View>
            
            <AppText style={[styles.title, { color: theme.text }]}>Create New Password</AppText>
            <AppText style={[styles.subtitle, { color: theme.textSecondary }]}>
              Your new password must be different from previous used passwords
            </AppText>
            
            <View style={[styles.inputContainer, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
              <MaterialCommunityIcons 
                name="email-outline" 
                size={20} 
                color={theme.textSecondary} 
                style={styles.inputIcon} 
              />
              <TextInput
                style={[styles.input, { color: theme.inputText, fontFamily: 'SFProDisplaySemibold' }]}
                placeholder="Email Address"
                placeholderTextColor={theme.placeholder}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={true}
                keyboardAppearance={isDarkMode ? 'dark' : 'light'}
              />
            </View>
            
            <View style={[styles.inputContainer, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
              <MaterialCommunityIcons 
                name="lock-outline" 
                size={20} 
                color={theme.textSecondary} 
                style={styles.inputIcon} 
              />
              <TextInput
                style={[styles.input, { color: theme.inputText, fontFamily: 'SFProDisplaySemibold' }]}
                placeholder="New Password"
                placeholderTextColor={theme.placeholder}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                keyboardAppearance={isDarkMode ? 'dark' : 'light'}
              />
              <TouchableOpacity 
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeIcon}
              >
                <MaterialCommunityIcons 
                  name={showPassword ? 'eye-off' : 'eye'} 
                  size={20} 
                  color={theme.textSecondary} 
                />
              </TouchableOpacity>
            </View>
            
            <View style={[styles.inputContainer, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
              <MaterialCommunityIcons 
                name="lock-check-outline" 
                size={20} 
                color={theme.textSecondary} 
                style={styles.inputIcon} 
              />
              <TextInput
                style={[styles.input, { color: theme.inputText, fontFamily: 'SFProDisplaySemibold' }]}
                placeholder="Confirm New Password"
                placeholderTextColor={theme.placeholder}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                returnKeyType="done"
                onSubmitEditing={handleResetPassword}
              />
              <TouchableOpacity 
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeIcon}
              >
                <MaterialCommunityIcons 
                  name={showPassword ? 'eye-off' : 'eye'} 
                  size={20} 
                  color={theme.textSecondary} 
                />
              </TouchableOpacity>
            </View>
            
            <View style={styles.passwordRequirements}>
              <AppText style={[styles.requirement, { color: newPassword.length >= 6 ? '#4CAF50' : theme.textSecondary }]}>
                • At least 6 characters
              </AppText>
              <AppText style={[styles.requirement, { color: newPassword === confirmPassword && newPassword ? '#4CAF50' : theme.textSecondary }]}>
                • Passwords must match
              </AppText>
            </View>
            
            <TouchableOpacity 
              style={[
                styles.button, 
                (loading || !email.trim() || !newPassword || !confirmPassword || newPassword !== confirmPassword) && styles.buttonDisabled,
                { 
                  backgroundColor: '#4CAF50',
                  shadowColor: isDarkMode ? 'transparent' : '#4CAF50',
                }
              ]} 
              onPress={handleResetPassword}
              disabled={loading || !email.trim() || !newPassword || !confirmPassword || newPassword !== confirmPassword}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <AppText style={styles.buttonText}>Update Password</AppText>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.backButton}
              onPress={() => setStep(phoneVerified ? 'verify' : 'email')}
            >
              <MaterialCommunityIcons name="arrow-left" size={20} color="#4CAF50" />
              <AppText style={[styles.backText, { color: '#4CAF50' }]}>Back</AppText>
            </TouchableOpacity>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  illustration: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    alignSelf: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 24,
  },
  codeWrapper: {
    width: '100%',
    marginBottom: 32,
    position: 'relative',
  },
  codeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  codeInput: {
    width: 50,
    height: 60,
    borderWidth: 1,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeText: {
    fontSize: 24,
    fontWeight: '600',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  button: {
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 8,
    marginBottom: 16,
  },
  buttonDisabled: {
    backgroundColor: '#a5d6a7',
    shadowOpacity: 0,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  resendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  resendText: {
    fontSize: 14,
  },
  resendLink: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    height: 56,
    fontSize: 16,
  },
  inputIcon: {
    marginRight: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  backText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '500',
  },
  eyeIcon: {
    padding: 8,
  },
  passwordRequirements: {
    marginBottom: 16,
  },
  requirement: {
    fontSize: 13,
    marginBottom: 4,
  },
});
