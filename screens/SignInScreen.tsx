import React, { useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { View, TextInput, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import Toast from 'react-native-toast-message';
import { useTheme } from '../ThemeContext';
import LottieView from 'lottie-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigationTypes';
import { authenticateBiometric, getSession, saveSession, isBiometricAvailable } from '../utils/biometricAuth';
import AppText from '../components/AppText';

const INPUT_BORDER_COLOR = '#33393a'; // subtle dark grey
const INPUT_ICON_COLOR = '#6fcf97';
const INPUT_BG_COLOR = '#181c18';
const INPUT_PLACEHOLDER_COLOR = '#b0b3b8';

const SignInScreen: React.FC<{ setIsAuthenticated?: (v: boolean) => void }> = ({ setIsAuthenticated }) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme, isDarkMode } = useTheme();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);

  React.useEffect(() => {
    // On mount, check for saved session and biometric availability
    (async () => {
      const session = await getSession();
      if (session && await isBiometricAvailable()) {
        const ok = await authenticateBiometric();
        if (ok) {
          // Restore session (you may need to parse and set it in supabase)
          try {
            const parsed = JSON.parse(session);
            await supabase.auth.setSession(parsed);
            if (setIsAuthenticated) setIsAuthenticated(true);
            navigation.reset({ index: 0, routes: [{ name: 'Dashboard' as never }] });
            return;
          } catch (e) {
            // If session is invalid, ignore
          }
        }
      }
    })();
  }, []);

  const handleSignIn = async () => {
    setErrorMessage(null);
    if (!email || !password) {
      setErrorMessage('Please enter email and password.');
      return;
    }
    setLoading(true);
    const { error, data } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    // Save session for biometric login
    if (data.session) {
      await saveSession(JSON.stringify(data.session));
    }
    if (setIsAuthenticated) setIsAuthenticated(true);
    // Fetch user's name from 'users' table
    let displayName = null;
    try {
      const userId = data.user?.id;
      if (userId) {
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('name, email')
          .eq('id', userId)
          .single();
        if (!userError && userData) {
          displayName = userData.name || userData.email;
        } else {
          displayName = data.user.email || 'User';
        }
      }
    } catch (e) {
      displayName = data.user?.email || 'User';
    }
    setUserName(displayName);
    setShowSuccess(true);
    // Check if user is admin
    try {
      const userId = data.user?.id;
      if (userId) {
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('is_admin')
          .eq('id', userId)
          .single();
        setTimeout(() => {
          setShowSuccess(false);
          if (!userError && userData && userData.is_admin) {
            navigation.reset({ index: 0, routes: [{ name: 'Admin' as never }] });
          } else {
            navigation.reset({ index: 0, routes: [{ name: 'Dashboard' as never }] });
          }
        }, 1800);
        return;
      }
    } catch (e) {
      setTimeout(() => {
        setShowSuccess(false);
        navigation.reset({ index: 0, routes: [{ name: 'Dashboard' as never }] });
      }, 1800);
      return;
    }
    setTimeout(() => {
      setShowSuccess(false);
      navigation.reset({ index: 0, routes: [{ name: 'Dashboard' as never }] });
    }, 1800);
  };


  return (
    <View style={{ flex: 1, backgroundColor: theme.primary }}>
      {/* Background Image */}
      <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%', zIndex: 0 }]}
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
          onPress={() => navigation.navigate('Home')}
          style={{ position: 'absolute', top: 50, left: 20, zIndex: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, padding: 8 }}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="white" />
        </TouchableOpacity>
        {/* Flower Illustration (replaced with Lottie animation) */}
        <LottieView
          source={require('../assets/signin.json')}
          autoPlay
          loop
          style={{ width: 420, height: 300, marginBottom: 0, backgroundColor: 'transparent' }}
        />
        {/* Move the welcome texts below the animation */}
        {/* Plant Illustration Area (optional, can add image here) */}
      </View>
      {/* Welcome Texts moved below SVG */}
      <View style={{ alignItems: 'center', marginTop: 0, marginBottom: 0 }}>
        <AppText style={{ fontSize: 28, fontWeight: 'bold', color: 'white', marginBottom: 8 }}>Welcome Back</AppText>
        <AppText style={{ fontSize: 20, color: 'white', marginBottom: 30 }}>Sign in to continue your eco journey.</AppText>
      </View>
      {/* Card-style form */}
      <View style={{
        flex: 1,
        backgroundColor: isDarkMode ? '#181a1b' : '#f8f8f8', // darker in dark mode, light in light mode
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        marginTop: -32,
        paddingHorizontal: 30,
        paddingTop: 40,
        paddingBottom: 20,
      }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {errorMessage && (
            <AppText style={{
              color: '#e53935',
              backgroundColor: isDarkMode ? '#2d1a1a' : '#fff0f0',
              borderRadius: 8,
              padding: 12,
              marginBottom: 20,
              textAlign: 'center',
              fontWeight: '500',
              fontSize: 14
            }}>{errorMessage}</AppText>
          )}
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
              placeholderTextColor={INPUT_PLACEHOLDER_COLOR}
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
              placeholderTextColor={INPUT_PLACEHOLDER_COLOR}
            />
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)} style={styles.inputEyeCustom}>
              <MaterialCommunityIcons name={showPassword ? 'eye-off' : 'eye'} size={20} color={INPUT_ICON_COLOR + 'AA'} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword' as never)} style={{ alignSelf: 'flex-end', marginBottom: 10, marginRight: 2 }}>
            <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 15 }}>Forgot Password?</AppText>
          </TouchableOpacity>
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
            onPress={handleSignIn}
            disabled={loading}
            activeOpacity={0.85}
          >
            <AppText style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>
              {loading ? 'Signing In...' : 'Sign In'}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={{ alignSelf: 'center', marginTop: 10 }}
            onPress={() => navigation.navigate('SignUp' as never)}
            activeOpacity={0.7}
          >
            <AppText style={{ color: '#666', fontSize: 16, textAlign: 'center' }}>
              Don't have an account? <AppText style={{ color: theme.primary, fontWeight: 'bold' }}>Sign Up</AppText>
            </AppText>
          </TouchableOpacity>
        </ScrollView>
      </View>
      <Modal visible={showSuccess} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.successCardDark, { backgroundColor: isDarkMode ? '#181a1b' : '#fff', borderColor: isDarkMode ? '#33393a' : '#e0e0e0' }]}> 
            <LottieView
              source={require('../assets/checkmark.json')}
              autoPlay
              loop={false}
              style={{ width: 120, height: 120 }}
            />
            <AppText style={[styles.successTextDark, { color: isDarkMode ? '#fff' : '#222' }]}> 
              {userName ? `Welcome back, ${userName}!` : 'Welcome back!'}
            </AppText>
          </View>
        </View>
      </Modal>

      <Toast />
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16, // increased for edge comfort
    width: '100%',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 28,
    paddingVertical: 20,
    paddingHorizontal: 10,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
  },
  logoWrapper: {
    backgroundColor: '#fff',
    borderRadius: 40,
    padding: 10,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#388e3c',
    marginBottom: 24,
    textAlign: 'center',
    width: '100%',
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
  signinButton: {
    backgroundColor: '#388e3c',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 36,
    marginTop: 18, // reduced from 32
    marginBottom: 24,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 220, // smaller button
  },
  signinButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18, // slightly smaller text
    textAlign: 'center',
    width: '100%',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)', // darker overlay
    justifyContent: 'center',
    alignItems: 'center',
  },
  successCardDark: {
    backgroundColor: '#181a1b', // match signin/signup card
    borderRadius: 28,
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#33393a',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
    zIndex: 2,
  },
  successTextDark: {
    marginTop: 18,
    fontSize: 22,
    color: '#fff',
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default SignInScreen;
