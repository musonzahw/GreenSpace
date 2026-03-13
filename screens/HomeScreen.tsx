import React, { useRef, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Button, Image, TouchableOpacity, Animated, ScrollView, Platform, Easing, TextInput, KeyboardAvoidingView, SafeAreaView, StatusBar, ActivityIndicator, Alert, ImageBackground } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import type { RootStackParamList } from '../navigationTypes';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import FloatingThemeToggle from '../FloatingThemeToggle';
import { useTheme } from '../ThemeContext';
import * as ImagePicker from 'expo-image-picker';
import AppText from '../components/AppText';

const HomeScreen: React.FC<{ setIsAuthenticated?: (v: boolean) => void, isAuthenticated?: boolean }> = ({ setIsAuthenticated, isAuthenticated = false }) => {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  

  const navigateWithAuth = (screen: Exclude<keyof RootStackParamList, 'Home'>) => {
    if (isAuthenticated) {
      nav.navigate(screen as any); // Type assertion needed due to TypeScript limitation
    } else {
      Alert.alert(
        'Authentication Required',
        'Please sign in to access this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign In', onPress: () => nav.navigate('SignIn' as any) }
        ]
      );
    }
  };
  const logoScale = useRef(new Animated.Value(0.7)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const animatedValue = useRef(new Animated.Value(0)).current;
  const { theme, isDarkMode } = useTheme();
  const [showFeatures, setShowFeatures] = useState(false);
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);

  const environmentalQuotes = [
    "The Earth is what we all have in common. – Wendell Berry",
    "Nature does not hurry, yet everything is accomplished. – Lao Tzu",
    "The environment is where we all meet. – Lady Bird Johnson",
    "In every walk with nature one receives far more than he seeks. – John Muir",
    "He that plants trees loves others besides himself. – Thomas Fuller",
    "Look deep into nature, and then you will understand everything better. – Albert Einstein",
    "The greatest threat to our planet is the belief that someone else will save it. – Robert Swan",
    "To leave the world better than you found it, sometimes you have to pick up other people’s trash. – Bill Nye",
    "The proper use of science is not to conquer nature but to live in it. – Barry Commoner",
    "What we are doing to the forests of the world is but a mirror reflection of what we are doing to ourselves and to one another. – Mahatma Gandhi",
    "We won’t have a society if we destroy the environment. – Margaret Mead",
    "The environment is everything that isn’t me. – Albert Einstein",
    "When one tugs at a single thing in nature, he finds it attached to the rest of the world. – John Muir",
    "The future will either be green or not at all. – Bob Brown",
    "Preserve and cherish the pale blue dot, the only home we’ve ever known. – Carl Sagan",
    "The best time to plant a tree was 20 years ago. The second best time is now. – Chinese Proverb",
    "We do not inherit the earth from our ancestors, we borrow it from our children. – Native American Proverb",
    "A nation that destroys its soils destroys itself. – Franklin D. Roosevelt",
    "The clearest way into the Universe is through a forest wilderness. – John Muir",
    "If you truly love nature, you will find beauty everywhere. – Vincent Van Gogh",
    "The environment is not a luxury, but a necessity. – Gaylord Nelson",
    "He who plants a tree plants hope. – Lucy Larcom",
    "Earth provides enough to satisfy every man's needs, but not every man's greed. – Mahatma Gandhi",
    "The poetry of the earth is never dead. – John Keats",
    "The earth laughs in flowers. – Ralph Waldo Emerson",
    "Adopt the pace of nature: her secret is patience. – Ralph Waldo Emerson",
    "We are living on this planet as if we had another one to go to. – Terri Swearingen",
    "The environment is no one’s property to destroy; it’s everyone’s responsibility to protect. – Mohith Agadi",
    "A true conservationist is a man who knows that the world is not given by his fathers, but borrowed from his children. – John James Audubon",
    "There is a great satisfaction in caring for our environment and leaving a legacy for future generations. – Unknown"
  ];

  const [currentQuote, setCurrentQuote] = useState(environmentalQuotes[0]);

  useEffect(() => {
    logoScale.setValue(0.7);
    logoOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 4,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.loop(
      Animated.timing(animatedValue, {
        toValue: 1,
        duration: 8000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    ).start();

    // Show a new quote every 20 seconds
    const quoteInterval = setInterval(() => {
      const randomIndex = Math.floor(Math.random() * environmentalQuotes.length);
      setCurrentQuote(environmentalQuotes[randomIndex]);
    }, 20000);
    return () => {
      clearInterval(quoteInterval);
    };
  }, []);

  const gradientStart = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });
  const gradientEnd = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["100%", "0%"],
  });

  // Placeholder for user avatar (replace with real user data if available)
  // Remove the userAvatar definition and its usage in the render

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}> 
      {/* Removed rizza background image */}
      {/* <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', zIndex: 0 }]}
        resizeMode="cover"
        blurRadius={2}
      /> */}
      <View style={[styles.overlay, { backgroundColor: 'rgba(232,245,233,0.35)' }]} />
      <Animated.View style={[styles.animatedGradient, { zIndex: 2 }]}> 
        <LinearGradient
          colors={[theme.card, theme.secondary, theme.primary, theme.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <LinearGradient colors={[theme.card, theme.secondary]} style={styles.gradient}>
        <View style={[styles.card, { backgroundColor: isDarkMode ? '#181a1b' : '#f8f8f8', shadowColor: theme.primary, borderColor: theme.background, marginTop: 120, overflow: 'hidden', position: 'relative', paddingVertical: 0, paddingHorizontal: 0, minHeight: 620 }]}> 
          {/* Removed rizza background image from card */}
          {/* <Image
            source={require('../assets/rizza.jpg')}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', borderRadius: 28, zIndex: 0 }}
            resizeMode="cover"
            blurRadius={2}
          /> */}
          <View style={{ flex: 1, width: '100%', height: '100%', paddingVertical: 38, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' }}>
            {/* Theme toggle top right */}
            <View style={{ position: 'absolute', top: 18, right: 18, zIndex: 10 }}>
              <FloatingThemeToggle topbar />
            </View>
            {/* User avatar */}
            {/* Remove the userAvatar definition and its usage in the render */}
            <Animated.View style={{ transform: [{ scale: logoScale }], opacity: logoOpacity, marginBottom: 10 }}>
              <LottieView
                source={require('../assets/growing-plant.json')}
                autoPlay
                loop
                style={{ width: 110, height: 110 }}
              />
            </Animated.View>
            <AppText style={[styles.welcome, { color: theme.text, fontSize: 28, fontWeight: 'bold', marginBottom: 2 }]}>Welcome to</AppText>
            <AppText style={[styles.appName, { color: theme.primary, textShadowColor: theme.secondary, fontSize: 40 }]}>Greenspace</AppText>
            <AppText style={[styles.subtitle, { color: theme.primary, fontSize: 18, marginBottom: 12 }]}>Discover, protect, and enjoy your local environment.</AppText>
            {/* Explore Now and Auth Buttons Group */}
            {showFeatures ? (
              <View style={{ width: '100%', marginBottom: 18, position: 'relative', zIndex: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <TouchableOpacity
                    onPress={() => setShowFeatures(false)}
                    style={{ padding: 16, marginLeft: 0, marginRight: 8, borderRadius: 24, backgroundColor: 'rgba(56,142,60,0.08)', zIndex: 20 }}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
                  </TouchableOpacity>
                  <AppText style={{ fontSize: 18, fontWeight: 'bold', color: theme.primary }}>Features</AppText>
                </View>
                {/* Organize feature cards in sets of two per row */}
                <View style={{ width: '100%', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 16 }}>
                    <TouchableOpacity 
                      style={[styles.featureCard, styles.featureCardModern, { backgroundColor: theme.card, shadowColor: theme.primary }]} 
                      activeOpacity={0.88} 
                      onPress={() => navigateWithAuth('Dashboard')}
                    >
                      <MaterialCommunityIcons name="map-marker-radius" size={36} color={theme.primary} style={{ marginBottom: 6 }} />
                      <AppText style={[styles.featureTitle, { color: theme.primary }]}>Discover Green Spaces</AppText>
                      <AppText style={[styles.featureDesc, { color: theme.text }]}>Find and explore hidden parks and gardens near you.</AppText>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.featureCard, styles.featureCardModern, { backgroundColor: theme.card, shadowColor: theme.primary }]} 
                      activeOpacity={0.88} 
                      onPress={() => navigateWithAuth('Events')}
                    >
                      <MaterialCommunityIcons name="calendar" size={36} color={theme.primary} style={{ marginBottom: 6 }} />
                      <AppText style={[styles.featureTitle, { color: theme.primary }]}>Track Events</AppText>
                      <AppText style={[styles.featureDesc, { color: theme.text }]}>Stay updated with seminars and community events.</AppText>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 16 }}>
                    <TouchableOpacity 
                      style={[styles.featureCard, styles.featureCardModern, { backgroundColor: theme.card, shadowColor: theme.primary }]} 
                      activeOpacity={0.88} 
                      onPress={() => navigateWithAuth('ImageRecognition')}
                    >
                      <MaterialCommunityIcons name="image-search" size={36} color={theme.primary} style={{ marginBottom: 6 }} />
                      <AppText style={[styles.featureTitle, { color: theme.primary }]}>Image Recognition</AppText>
                      <AppText style={[styles.featureDesc, { color: theme.text }]}>Identify plants and trees using your camera and AI.</AppText>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.featureCard, styles.featureCardModern, { backgroundColor: theme.card, shadowColor: theme.primary }]} 
                      activeOpacity={0.88} 
                      onPress={() => navigateWithAuth('Forum')}
                    >
                      <MaterialCommunityIcons name="forum" size={36} color={theme.primary} style={{ marginBottom: 6 }} />
                      <AppText style={[styles.featureTitle, { color: theme.primary }]}>Community Forum</AppText>
                      <AppText style={[styles.featureDesc, { color: theme.text }]}>Connect, share, and discuss with other nature lovers.</AppText>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.buttonGroupWrapper}>
                <TouchableOpacity
                  style={{ marginBottom: 10, marginTop: 0, borderRadius: 24, overflow: 'hidden', elevation: 4, width: '100%' }}
                  activeOpacity={0.92}
                  onPress={() => setShowFeatures(true)}
                >
                  <LinearGradient
                    colors={[theme.primary, theme.secondary]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ paddingVertical: 16, paddingHorizontal: 44, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 20, letterSpacing: 1 }}>Explore Now</AppText>
                  </LinearGradient>
                </TouchableOpacity>
                <View style={styles.buttonGroup}>
                  <TouchableOpacity
                    style={[styles.customButton, { backgroundColor: theme.primary, shadowColor: theme.secondary }]}
                    onPress={() => nav.navigate('SignIn')}
                    activeOpacity={0.85}
                  >
                    <AppText style={[styles.customButtonText, { color: theme.card }]}>Login</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.customButton, styles.signupCustomButton, { backgroundColor: theme.secondary ?? theme.primary, shadowColor: theme.primary, borderWidth: 1, borderColor: theme.primary }]}
                    onPress={() => nav.navigate('SignUp')}
                    activeOpacity={0.85}
                  >
                    <AppText style={[styles.customButtonText, { color: theme.primary }]}>Sign up</AppText>
                  </TouchableOpacity>
                </View>
                <AppText style={[styles.copyright, { color: theme.primary }]}>All rights reserved Greenspace 2025</AppText>
              </View>
            )}
          </View>
        </View>
      </LinearGradient>
      {/* Remove the Modal for quotes and replace with a non-blocking banner at the top */}
      <View style={{ position: 'absolute', top: 36, left: 0, right: 0, alignItems: 'center', zIndex: 20 }} pointerEvents="none">
        {/* Environmental quote banner with no background */}
        <View style={{ padding: 0, alignItems: 'center', maxWidth: 340 }}>
          <MaterialCommunityIcons name="leaf" size={28} color={theme.primary} style={{ marginBottom: 4 }} />
          <AppText style={{ fontSize: 15, fontWeight: 'bold', color: theme.primary, marginBottom: 4, textAlign: 'center' }}>Environmental Quote</AppText>
          <AppText style={{ fontSize: 13, color: theme.text, textAlign: 'center', fontStyle: 'italic' }}>{currentQuote}</AppText>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    zIndex: 0,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(232,245,233,0.35)', // soft green overlay for readability
    zIndex: 1,
  },
  card: {
    zIndex: 2,
    marginTop: 120,
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 28,
    paddingVertical: 0,
    paddingHorizontal: 0,
    alignItems: 'center',
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#e8f5e9',
  },
  welcome: {
    fontSize: 24,
    fontWeight: '600',
    color: '#222',
    marginBottom: 0,
  },
  appName: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#388e3c', // match login button text color
    marginBottom: 18,
    letterSpacing: 1.2,
    textShadowColor: '#b2dfdb',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  subtitle: {
    fontSize: 17,
    color: '#388e3c',
    marginBottom: 8,
    textAlign: 'center',
    fontWeight: '500',
  },
  tagline: {
    fontSize: 15,
    color: '#1976d2',
    fontStyle: 'italic',
    marginTop: 12,
    marginBottom: 20,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  exploreMapButton: {
    backgroundColor: 'linear-gradient(90deg, #43cea2 0%, #388e3c 100%)',
    borderRadius: 25,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginBottom: 22,
    shadowColor: '#43cea2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  exploreMapButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 20,
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: '#43cea2',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  buttonGroupWrapper: {
    width: '100%',
    alignItems: 'center',
    marginTop: 12,
    flexDirection: 'column',
    justifyContent: 'center',
    position: 'relative',
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: 280, // Slightly decreased height for better fit
  },
  buttonGroup: {
    width: '100%',
    alignItems: 'center',
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'relative',
    bottom: 0,
    left: 0,
    right: 0,
  },
  customButton: {
    flex: 1,
    backgroundColor: '#388e3c',
    borderRadius: 32,
    paddingVertical: 18,
    marginHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  signupCustomButton: {
    backgroundColor: '#388e3c', // match login button color
  },
  customButtonText: {
    color: '#fff', // white text for both buttons
    fontWeight: 'bold',
    fontSize: 20,
    letterSpacing: 1,
  },
  loginButtonWrapper: {
    flex: 1,
    borderRadius: 25,
    overflow: 'hidden',
    marginRight: 8,
  },
  signupButtonWrapper: {
    flex: 1,
    borderRadius: 25,
    overflow: 'hidden',
    marginLeft: 8,
  },
  signupButtonText: {
    color: '#388e3c',
    fontWeight: 'bold',
    fontSize: 16,
    textAlign: 'center',
    paddingVertical: 12,
  },
  logoWrapper: {
    backgroundColor: '#e8f5e9',
    borderRadius: 40,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#43cea2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCard: {
    backgroundColor: '#e8f5e9',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginHorizontal: 7,
    minWidth: 210,
    maxWidth: 220,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
    elevation: 3,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  featureTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#388e3c',
    marginBottom: 4,
  },
  featureDesc: {
    fontSize: 14,
    color: '#222',
    opacity: 0.85,
  },
  animatedGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  animatedButtonGradient: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
    borderRadius: 32,
    overflow: 'hidden',
  },
  copyright: {
    textAlign: 'center',
    color: '#388e3c',
    fontSize: 13,
    marginTop: 16,
    marginBottom: 0,
    opacity: 0.7,
    fontWeight: '500',
  },
  featureCardModern: {
    flex: 1,
    marginHorizontal: 8,
    minWidth: 140,
    maxWidth: 200,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e8f5e9',
    elevation: 4,
    shadowOpacity: 0.13,
    shadowRadius: 8,
    backgroundColor: '#fff',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 10,
  },
});

export default HomeScreen;
