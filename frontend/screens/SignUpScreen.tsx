import React, { useState } from 'react';
import { Image } from 'react-native';

import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import Constants from 'expo-constants';
import { Linking } from 'react-native';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import { useTheme } from '../ThemeContext';
import LottieView from 'lottie-react-native';
import AppText from '../components/AppText';

// Move these to the top of the file, before the component:
const INPUT_BORDER_COLOR = '#33393a'; // subtle dark grey
const INPUT_ICON_COLOR = '#6fcf97';
const INPUT_BG_COLOR = '#181c18';


const getExpoRedirectUri = () => {
  // You can also use AuthSession.makeRedirectUri() from expo-auth-session if needed
  // But hardcoding is fine for Expo Go
  return 'https://auth.expo.io/@wmusonzah241/greenspace-app';
};

const SignUpScreen: React.FC = () => {
  React.useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        navigation.reset({ index: 0, routes: [{ name: 'Dashboard' as never }] });
      }
    });
    return () => {
      authListener?.subscription?.unsubscribe?.();
    };
  }, []);
  const handleGoogleSignUp = async () => {
    alert('Step 1: Starting sign out');
    try {
      await supabase.auth.signOut(); // Ensure no session is active before signup
      alert('Step 1: Sign out complete');
    } catch (signOutErr) {
      alert('Step 1: Sign out error: ' + (typeof signOutErr === 'object' && signOutErr !== null && 'message' in signOutErr ? (signOutErr as any).message : JSON.stringify(signOutErr)));
    }
    alert('Step 2: Google signup button pressed');
    alert('Step 3: Starting signInWithOAuth');
    let data, error;
    alert('RedirectTo: https://auth.expo.io/@wmusonzah241/greenspace-app');
    try {
      const result = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'https://auth.expo.io/@wmusonzah241/greenspace-app',
        },
      });
      data = result.data;
      error = result.error;
      alert('OAuth URL: ' + (data?.url || 'No URL'));
      alert('Step 3: signInWithOAuth complete. Data: ' + JSON.stringify(data) + (error ? (' Error: ' + error.message) : ''));
      console.log('Supabase OAuth data:', data);
    } catch (err) {
      alert('Step 3: signInWithOAuth threw error: ' + (typeof err === 'object' && err !== null && 'message' in err ? (err as any).message : JSON.stringify(err)));
      return;
    }
    if (error) {
      alert('Step 4: Error starting Google sign up: ' + error.message);
      return;
    }
    if (data?.url) {
      alert('Step 5: About to open browser for Google OAuth');
      try {
        await WebBrowser.openAuthSessionAsync(data.url, getExpoRedirectUri());
        alert('Step 6: Browser opened and returned');
      } catch (browserErr) {
        alert('Step 6: Error opening browser: ' + (typeof browserErr === 'object' && browserErr !== null && 'message' in browserErr ? (browserErr as any).message : JSON.stringify(browserErr)));
      }
    } else {
      alert('Step 5: No URL returned from Supabase!');
    }
  };

  const navigation = useNavigation();
  const { theme, isDarkMode } = useTheme();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  // Change placeholder color to a subtle grey
  const inputPlaceholderColor = '#b0b3b8'; // subtle grey
  const inputBgColor = isDarkMode ? '#181c18' : '#181c18';

  const handleSignUp = async () => {
    setErrorMessage(null);
    if (!name || !username || !email || !password || !confirmPassword) {
      setErrorMessage('Please fill in all fields.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match!');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    // Basic email format check
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    const { error, data } = await supabase.auth.signUp({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      // Supabase error codes/messages
      if (error.message.includes('invalid email')) {
        setErrorMessage('The email address is invalid.');
      } else if (error.message.includes('Password should be at least')) {
        setErrorMessage('Password must be at least 6 characters.');
      } else if (error.message.includes('User already registered')) {
        setErrorMessage('This email is already registered. Please sign in or use a different email.');
      } else if (error.message.includes('rate limit')) {
        setErrorMessage('Too many sign up attempts. Please wait and try again.');
      } else {
        setErrorMessage(error.message);
      }
      return;
    }
    // Add user to 'users' table (custom, not Supabase Auth)
    const userId = data.user?.id;
    if (userId) {
      const { error: dbError } = await supabase.from('users').insert([
        {
          id: userId,
          email,
          name,
        },
      ]);
      if (dbError) {
        console.log('Supabase DB Error:', dbError);
        setErrorMessage('Database error: ' + dbError.message);
        return;
      }
    }
    // Show verification modal instead of navigating
    setShowVerifyModal(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.primary }}>
      {/* Background Image */}
      <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', zIndex: 0 }]}
        resizeMode="cover"
        blurRadius={2}
      />
      {/* Header Section with Plant Illustration */}
      <View style={{
        flex: 0.55,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 60,
        paddingBottom: 40,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        overflow: 'hidden',
        position: 'relative',
        // Remove backgroundColor to allow seamless blending
      }}>
        {/* No topbar background image, only main background is used for seamless blend */}
        {/* Back button */}
        <TouchableOpacity
          onPress={() => navigation.navigate('Home' as never)}
          style={{ position: 'absolute', top: 50, left: 20, zIndex: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, padding: 8 }}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="white" />
        </TouchableOpacity>
        {/* Welcome Texts at the top, but with margin from the top for better spacing */}
        <AppText style={{ fontSize: 28, fontWeight: 'bold', color: 'white', marginTop: 24, marginBottom: 2 }}>Hello.</AppText>
        <AppText style={{ fontSize: 20, color: 'white', marginBottom: 12 }}>Create Your Account</AppText>
        {/* Flower Illustration (replaced with Lottie animation) */}
        <LottieView
          source={require('../assets/signin.json')}
          autoPlay
          loop
          style={{ width: 420, height: 300, marginBottom: 0, backgroundColor: 'transparent' }}
        />
        {/* Plant Illustration Area (removed, replaced by SVG) */}
      </View>
      
      {/* Form Section */}
      <View style={{
        flex: 1,
        backgroundColor: isDarkMode ? '#181a1b' : '#f8f8f8', // darker in dark mode, light in light mode
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        marginTop: -30,
        paddingHorizontal: 30,
        paddingTop: 40,
        paddingBottom: 20,
      }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {errorMessage && (
            <AppText style={{ 
              color: '#e53935', 
              backgroundColor: theme.mode === 'dark' ? '#2d1a1a' : '#fff0f0', 
              borderRadius: 8, 
              padding: 12, 
              marginBottom: 20, 
              textAlign: 'center', 
              fontWeight: '500', 
              fontSize: 14 
            }}>{errorMessage}</AppText>
          )}
          {/* Verification Modal */}
          {showVerifyModal && (
            <View style={{
              position: 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: '#000a',
              zIndex: 100,
              justifyContent: 'center',
              alignItems: 'center',
            }}>
              <View style={{
                backgroundColor: theme.card,
                borderRadius: 24,
                padding: 32,
                alignItems: 'center',
                width: 320,
                maxWidth: '90%',
                shadowColor: theme.primary,
                shadowOpacity: 0.18,
                shadowRadius: 18,
                elevation: 10,
              }}>
                <LottieView
                  source={require('../assets/pending.json')}
                  autoPlay
                  loop
                  style={{ width: 120, height: 120, marginBottom: 12 }}
                />
                <AppText style={{ fontSize: 22, fontWeight: 'bold', color: theme.primary, marginBottom: 8 }}>Verify Your Email</AppText>
                <AppText style={{ fontSize: 16, color: theme.text, textAlign: 'center', marginBottom: 18 }}>
                  A verification link has been sent to your email address. Please check your inbox and click the link to activate your account.
                </AppText>
                <TouchableOpacity
                  style={{ backgroundColor: theme.primary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, marginBottom: 8 }}
                  onPress={() => { setShowVerifyModal(false); navigation.navigate('SignIn' as never); }}
                >
                  <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>I've Verified, Go to Sign In</AppText>
                </TouchableOpacity>
              </View>
            </View>
          )}
          
          {/* Full Name Input */}
          <View style={[styles.inputRowCustom, { backgroundColor: isDarkMode ? '#181c18' : '#fff' }]}>
            <MaterialCommunityIcons
              name="account"
              size={22}
              color={INPUT_ICON_COLOR}
              style={styles.inputIconCustom}
            />
            <TextInput
              style={[styles.inputCustom, { color: isDarkMode ? '#fff' : '#222', fontFamily: 'SFProDisplaySemibold' }]}
              placeholder="Full Name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              placeholderTextColor={inputPlaceholderColor}
            />
          </View>

          {/* Username Input */}
          <View style={[styles.inputRowCustom, { backgroundColor: isDarkMode ? '#181c18' : '#fff' }]}>
            <MaterialCommunityIcons
              name="account-circle"
              size={22}
              color={INPUT_ICON_COLOR}
              style={styles.inputIconCustom}
            />
            <TextInput
              style={[styles.inputCustom, { color: isDarkMode ? '#fff' : '#222', fontFamily: 'SFProDisplaySemibold' }]}
              placeholder="Username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholderTextColor={inputPlaceholderColor}
            />
          </View>
          
          {/* Email Input */}
          <View style={[styles.inputRowCustom, { backgroundColor: isDarkMode ? '#181c18' : '#fff' }]}>
            <MaterialCommunityIcons
              name="email-outline"
              size={22}
              color={INPUT_ICON_COLOR}
              style={styles.inputIconCustom}
            />
            <TextInput
              style={[styles.inputCustom, { color: isDarkMode ? '#fff' : '#222', fontFamily: 'SFProDisplaySemibold' }]}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholderTextColor={inputPlaceholderColor}
            />
          </View>
          
          {/* Password Input */}
          <View style={[styles.inputRowCustom, { backgroundColor: isDarkMode ? '#181c18' : '#fff' }]}>
            <MaterialCommunityIcons
              name="lock-outline"
              size={22}
              color={INPUT_ICON_COLOR}
              style={styles.inputIconCustom}
            />
            <TextInput
              style={[styles.inputCustom, { color: isDarkMode ? '#fff' : '#222', paddingRight: 50, fontFamily: 'SFProDisplaySemibold' }]}
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholderTextColor={inputPlaceholderColor}
            />
            <TouchableOpacity 
              onPress={() => setShowPassword(!showPassword)}
              style={styles.inputEyeCustom}
            >
              <MaterialCommunityIcons 
                name={showPassword ? 'eye-off' : 'eye'} 
                size={20} 
                color={INPUT_ICON_COLOR + 'AA'} 
              />
            </TouchableOpacity>
          </View>
          
          {/* Confirm Password Input */}
          <View style={[styles.inputRowCustom, { backgroundColor: isDarkMode ? '#181c18' : '#fff' }]}>
            <MaterialCommunityIcons
              name="lock-check-outline"
              size={22}
              color={INPUT_ICON_COLOR}
              style={styles.inputIconCustom}
            />
            <TextInput
              style={[styles.inputCustom, { color: isDarkMode ? '#fff' : '#222', paddingRight: 50, fontFamily: 'SFProDisplaySemibold' }]}
              placeholder="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              placeholderTextColor={inputPlaceholderColor}
            />
            <TouchableOpacity 
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              style={styles.inputEyeCustom}
            >
              <MaterialCommunityIcons 
                name={showConfirmPassword ? 'eye-off' : 'eye'} 
                size={20} 
                color={INPUT_ICON_COLOR + 'AA'} 
              />
            </TouchableOpacity>
          </View>
          
          {/* Terms and Conditions */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 25, width: '100%' }}>
            <MaterialCommunityIcons name="checkbox-marked" size={20} color={theme.primary} />
            <AppText style={{ marginLeft: 8, color: theme.text + 'CC', fontSize: 14 }}>I accept the policy and terms</AppText>
          </View>
          {/* Sign Up Button */}
          <TouchableOpacity
            style={{
              backgroundColor: theme.primary,
              borderRadius: 25,
              paddingVertical: 16,
              alignItems: 'center',
              marginBottom: 20,
              width: '100%',
              shadowColor: theme.primary,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 6,
            }}
            onPress={handleSignUp}
            disabled={loading}
            activeOpacity={0.85}
          >
            <AppText style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>
              {loading ? 'Signing Up...' : 'Sign Up'}
            </AppText>
          </TouchableOpacity>
          
          {/* Sign In Link */}
          <TouchableOpacity
            style={{ alignSelf: 'center', marginTop: 10 }}
            onPress={() => navigation.navigate('SignIn' as never)}
            activeOpacity={0.7}
          >
            <AppText style={{ color: '#666', fontSize: 16, textAlign: 'center' }}>
              Already have an account? <AppText style={{ color: theme.primary, fontWeight: 'bold' }}>Sign In</AppText>
            </AppText>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    marginLeft: 0,
    letterSpacing: 1,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 16,
    color: '#388e3c',
    textAlign: 'center',
    marginBottom: 8,
    fontWeight: '500',
    letterSpacing: 0.2,
    maxWidth: 280,
    alignSelf: 'center',
    paddingHorizontal: 8,
    flexWrap: 'wrap',
  },
  list: {
    padding: 18,
    paddingBottom: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 10,
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    shadowColor: '#388e3c55',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
    marginTop: 12,
  },
  inputGroup: {
    width: '100%',
    marginTop: 8,
    marginBottom: 8,
    gap: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fff8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#388e3c33',
    marginBottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    width: '100%', // ensure row fills card
  },
  inputRowCustom: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: INPUT_BORDER_COLOR,
    marginBottom: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    width: '100%',
    minHeight: 54,
  },
  inputIcon: {
    marginRight: 6,
  },
  inputIconCustom: {
    marginRight: 8,
    marginLeft: 4,
    opacity: 0.85,
  },
  input: {
    flex: 1,
    width: '100%',
    height: 42,
    borderColor: '#388e3c',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 0,
    backgroundColor: '#fff',
    fontSize: 16,
  },
  inputCustom: {
    flex: 1,
    width: '100%',
    height: 48,
    borderWidth: 0,
    borderRadius: 10,
    paddingHorizontal: 8,
    backgroundColor: 'transparent',
    color: '#fff',
    fontSize: 16,
  },
  inputEyeCustom: {
    position: 'absolute',
    right: 14,
    top: 16,
    zIndex: 2,
  },
  signupButton: {
    backgroundColor: '#388e3c',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 36,
    marginTop: 18, // reduced from 32
    marginBottom: 24,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 220,
  },
  signupButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18, // slightly smaller text
    textAlign: 'center',
    width: '100%',
  },
  errorMessage: {
    color: '#e53935',
    backgroundColor: '#fff0f0',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 15,
    width: '100%',
    alignSelf: 'center',
  },
  backButton: {
    alignSelf: 'flex-start',
    marginTop: 0,
    marginLeft: 0,
    marginBottom: 8,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 4,
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 10,
    elevation: 2,
  },
  signInLink: {
    marginTop: 6,
    alignSelf: 'center',
    padding: 4,
  },
  signInText: {
    fontSize: 15,
    textAlign: 'center',
    opacity: 0.85,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16, // increased for edge comfort
    width: '100%',
  },
});

export default SignUpScreen;
