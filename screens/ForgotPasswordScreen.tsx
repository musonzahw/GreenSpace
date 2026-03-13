import React, { useState, useEffect } from 'react';
import { 
  View, 
  TextInput, 
  Text, 
  StyleSheet, 
  Alert, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  useColorScheme,
  Appearance
} from 'react-native';
import LottieView from 'lottie-react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { smsResetService } from '../services/smsResetService';

export default function ForgotPasswordScreen() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  
  // Theme colors
  const theme = {
    background: isDarkMode ? '#121212' : '#fff',
    card: isDarkMode ? '#1E1E1E' : '#fff',
    text: isDarkMode ? '#fff' : '#333',
    textSecondary: isDarkMode ? '#aaa' : '#666',
    border: isDarkMode ? '#333' : '#e0e0e0',
    inputBg: isDarkMode ? '#2D2D2D' : '#f9f9f9',
    inputText: isDarkMode ? '#fff' : '#333',
    placeholder: isDarkMode ? '#888' : '#999',
    note: isDarkMode ? '#888' : '#999',
  };

  const handleReset = async () => {
    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return;
    }

    setLoading(true);
    try {
      const result = await smsResetService.initiatePasswordReset(phoneNumber.trim());
      
      if (result.success) {
        navigation.navigate('VerifyResetCode' as never, { phoneNumber: phoneNumber.trim() });
      } else {
        Alert.alert('Error', result.message || 'Failed to send reset code');
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneChange = (text: string) => {
    // Allow only digits and optional leading +
    const cleaned = text.replace(/[^0-9+]/g, '');
    setPhoneNumber(cleaned);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor={theme.background} />
      {/* Green Header with Back Button, Icon, and Text */}
      <View style={{ backgroundColor: '#4CAF50', paddingTop: 54, paddingBottom: 32, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, marginBottom: -28, position: 'relative' }}>
        {/* Back Button */}
        <TouchableOpacity
          style={{ position: 'absolute', top: 52, left: 18, zIndex: 10, backgroundColor: theme.card + 'CC', borderRadius: 22, padding: 6 }}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={32} color="#fff" />
        </TouchableOpacity>
        {/* Icon and Text */}
        <MaterialCommunityIcons name="lock-reset" size={60} color="#fff" style={{ marginBottom: 10 }} />
        <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#fff', letterSpacing: 1, marginBottom: 2 }}>Reset Password</Text>
        <Text style={{ fontSize: 15, color: '#e8fce8', opacity: 0.92, textAlign: 'center', fontWeight: '500', letterSpacing: 0.2, marginBottom: 2, maxWidth: 300, alignSelf: 'center', paddingHorizontal: 8 }}>Enter your phone number and we'll send you a verification code to reset your password</Text>
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
      >
        {/* Main Card Styled Like Example */}
        <View style={{
          backgroundColor: theme.card,
          borderRadius: 32,
          paddingVertical: 32,
          paddingHorizontal: 22,
          alignItems: 'center',
          width: '92%',
          maxWidth: 430,
          alignSelf: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.22,
          shadowRadius: 16,
          elevation: 10,
          marginTop: 30,
        }}>
          {/* Top Icon */}
          <View style={{
            backgroundColor: '#212e22',
            borderRadius: 60,
            padding: 16,
            marginTop: -68,
            marginBottom: 10,
          }}>
            <MaterialCommunityIcons name="lock-reset" size={54} color="#4CAF50" />
          </View>
          {/* Title & Subtitle */}
          <Text style={{ fontSize: 22, fontWeight: 'bold', color: theme.text, marginBottom: 3, letterSpacing: 0.5 }}>Forgot Password</Text>
          <Text style={{ fontSize: 15, color: theme.textSecondary, opacity: 0.85, textAlign: 'center', fontWeight: '500', marginBottom: 18, maxWidth: 320, alignSelf: 'center' }}>
            Enter your phone number to receive a reset code.
          </Text>
          {/* Input Field Styled Like Example */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            width: '100%',
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: '#4CAF50',
            backgroundColor: theme.inputBg,
            marginBottom: 18,
            paddingHorizontal: 12,
            paddingVertical: 3,
          }}>
            <MaterialCommunityIcons
              name="cellphone"
              size={22}
              color={theme.textSecondary}
              style={{ marginRight: 8 }}
            />
            <TextInput
              style={{
                flex: 1,
                fontSize: 16,
                color: theme.inputText,
                paddingVertical: 10,
                backgroundColor: 'transparent',
              }}
              autoCapitalize="none"
              keyboardType="phone-pad"
              value={phoneNumber}
              onChangeText={handlePhoneChange}
              placeholder="Phone number with country code"
              placeholderTextColor={theme.placeholder}
              autoFocus
              keyboardAppearance={isDarkMode ? 'dark' : 'light'}
            />
          </View>
          {/* Save/Cancel Buttons Like Example */}
          <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-between', marginTop: 14 }}>
            <TouchableOpacity
              style={{
                flex: 1,
                borderRadius: 18,
                paddingVertical: 16,
                marginRight: 8,
                backgroundColor: '#4CAF50',
                alignItems: 'center',
                opacity: loading || !phoneNumber ? 0.6 : 1,
              }}
              onPress={handleReset}
              disabled={loading || !phoneNumber}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 17 }}>Send Code</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                flex: 1,
                borderRadius: 18,
                paddingVertical: 16,
                marginLeft: 8,
                backgroundColor: '#d32f2f',
                alignItems: 'center',
              }}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 17 }}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <Text style={{ color: theme.note, fontSize: 13, marginTop: 14, textAlign: 'center' }}>
            We'll send a 6-digit verification code to this number.
          </Text>
        </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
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
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: 56,
    fontSize: 16,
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
  note: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 18,
  },
});
