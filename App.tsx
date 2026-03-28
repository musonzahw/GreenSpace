import { StatusBar } from 'expo-status-bar';

import Constants from 'expo-constants';
import { StyleSheet, Text, View, Platform } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Toast from 'react-native-toast-message';
import * as Font from 'expo-font';
import { useFonts } from 'expo-font';

import HomeScreen from './screens/HomeScreen';
import SignInScreen from './screens/SignInScreen';
import SignUpScreen from './screens/SignUpScreen';
import DashboardScreen from './screens/DashboardScreen';
import ForumScreen from './screens/ForumScreen';
import EventsScreen from './screens/EventsScreen';
import ProfileScreen from './screens/ProfileScreen';
import VerificationScreen from './screens/VerificationScreen';
import NotificationScreen from './screens/NotificationScreen';
import { ThemeProvider, useTheme } from './ThemeContext';
import LoadingScreen from './screens/LoadingScreen';
import NewsScreen from './screens/NewsScreen';
// import TreesScreen from './screens/TreesScreen';

import ForumPostsScreen from './screens/ForumPostsScreen';
import ForumCommentsScreen from './screens/ForumCommentsScreen';
import HelpAboutScreen from './screens/HelpAboutScreen';
import AdminScreen from './screens/AdminScreen';
import GreenGuardianScreen from './screens/GreenGuardianScreen';
import ImageRecognitionScreen from './screens/ImageRecognitionScreen';
import LiveAnalysisScreen from './screens/LiveAnalysisScreen';
import PasswordResetScreen from './screens/PasswordResetScreen';
import PasswordResetConfirmationScreen from './screens/PasswordResetConfirmationScreen';
import VerifyResetCodeScreen from './screens/VerifyResetCodeScreen';
import { supabase } from './supabaseClient';
import { BadgeProvider, useBadgeContext } from './screens/BadgeContext';
import ReportsScreen from './screens/ReportsScreen';
import ScansScreen from './screens/ScansScreen';
import CompareScansScreen from './screens/CompareScansScreen';
import WebViewScreen from './screens/WebViewScreen';
import FaqScreen from './screens/FaqScreen';
import MultiLayerAnalysisScreen from './screens/MultiLayerAnalysisScreen';
import VisualizationGalleryScreen from './screens/VisualizationGalleryScreen';
import VisualizationDetailScreen from './screens/VisualizationDetailScreen';
import { RootStackParamList } from './navigationTypes';

// Remove RootStackParamList definition from this file

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppWithBadges({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { refreshBadges } = useBadgeContext();
  React.useEffect(() => {
    if (isAuthenticated) {
      refreshBadges();
    }
  }, [isAuthenticated, refreshBadges]);
  return null;
}

export default function App() {
  // Use expo-constants for env
  const extra = (Constants.manifest as any)?.extra || {};
  const {
    KINDE_ISSUER_URL,
    KINDE_CLIENT_ID,
    KINDE_POST_CALLBACK_URL,
    KINDE_POST_LOGOUT_REDIRECT_URL
  } = extra;
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const [fontsLoaded] = useFonts({
    SFProDisplaySemibold: require('./assets/fonts/SFProDisplaySemibold.ttf'),
  });

  useEffect(() => {
    let isMounted = true;
    async function initializeApp() {
      const start = Date.now();
      // Check authentication state
      const { data: { user } } = await supabase.auth.getUser();
      if (isMounted) {
        setIsAuthenticated(!!user);
        // Ensure loading screen is visible for at least 2.5s
        const elapsed = Date.now() - start;
        if (elapsed < 2500) {
          setTimeout(() => isMounted && setLoading(false), 2500 - elapsed);
        } else {
          setLoading(false);
        }
      }
    }
    initializeApp();
    return () => { isMounted = false; };
  }, []);

  // Push notification setup
  useEffect(() => {
    registerForPushNotificationsAsync().then(token => {
      if (token) {
        console.log('Expo Push Token:', token);
      }
    });

    // Listener for notifications received while app is foregrounded
    const subscription = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received:', notification);
    });
    return () => subscription.remove();
  }, []);

  // Remove direct LoadingScreen render
  // Always render navigation, pass loading state to ThemedApp
  return (
    <ThemeProvider>
      <BadgeProvider>
        <AppWithBadges isAuthenticated={isAuthenticated} />
        <Toast />
        <ThemedApp
          isAuthenticated={isAuthenticated}
          setIsAuthenticated={setIsAuthenticated}
          loading={loading || !fontsLoaded} // Pass loading state to navigator
        />
      </BadgeProvider>
    </ThemeProvider>
  );
}

// Helper function to register for push notifications
async function registerForPushNotificationsAsync() {
  let token;
  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      alert('Failed to get push token for push notification!');
      return;
    }
    token = (await Notifications.getExpoPushTokenAsync()).data;
  } else {
    alert('Must use physical device for Push Notifications');
  }

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  return token;
}

function ThemedApp({ isAuthenticated, setIsAuthenticated, loading }: { isAuthenticated: boolean; setIsAuthenticated: (v: boolean) => void; loading: boolean }) {
  const { theme } = useTheme();
  return (
    <NavigationContainer theme={theme}
      linking={{
        prefixes: ['greenspace://', 'https://yourdomain.com'],
        config: {
          screens: {
            PasswordResetConfirmation: 'reset',
            Home: 'home',
            Map: 'map',
            SignIn: 'signin',
            SignUp: 'signup',
            Dashboard: 'dashboard',
            Forum: 'forum',
            Events: 'events',
            Profile: 'profile',
            Verification: 'verification',
            Notification: 'notification',
            News: 'news',
            Trees: 'trees',
            Result: 'result',
            ForumPosts: 'forumposts',
            ForumComments: 'forumcomments',
            HelpAbout: 'helpabout',
            Admin: 'admin',
            GreenGuardian: 'greenguardian',
            ImageRecognition: 'imagerecognition',
            Reports: 'reports',
            Scans: 'scans',
            WebViewScreen: 'webview',
          },
        },
      }}
    >
      <Stack.Navigator initialRouteName={loading ? 'Loading' : 'Home'} screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Loading" component={LoadingScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="SignIn" component={SignInScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="Forum" component={ForumScreen} />
        <Stack.Screen name="Events" component={EventsScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Verification" component={VerificationScreen} />
        <Stack.Screen name="Notification" component={NotificationScreen} />
        <Stack.Screen name="News" component={NewsScreen} />
        {/* <Stack.Screen name="Trees" component={TreesScreen} /> */}
        <Stack.Screen name="Result" component={require('./screens/ResultScreen').default} />
        <Stack.Screen name="ForumPosts" component={ForumPostsScreen} />
        <Stack.Screen name="ForumComments" component={ForumCommentsScreen} />
        <Stack.Screen name="HelpAbout" component={HelpAboutScreen} />
        <Stack.Screen name="Admin" component={AdminScreen} />
        <Stack.Screen name="GreenGuardian" component={GreenGuardianScreen} />
        <Stack.Screen name="ImageRecognition" component={ImageRecognitionScreen} />
        <Stack.Screen name="LiveAnalysis" component={LiveAnalysisScreen} />
        <Stack.Screen name="PasswordReset" component={PasswordResetScreen} />
        <Stack.Screen name="PasswordResetConfirmation" component={PasswordResetConfirmationScreen} />
        <Stack.Screen name="ForgotPassword" component={require('./screens/ForgotPasswordScreen').default} />
        <Stack.Screen name="VerifyResetCode" component={VerifyResetCodeScreen} />
        <Stack.Screen name="Reports" component={ReportsScreen} />
        <Stack.Screen name="EventDetails" component={require('./screens/EventDetailsScreen').default} />
        <Stack.Screen name="Scans" component={ScansScreen} />
        <Stack.Screen name="CompareScans" component={require('./screens/CompareScansScreen').default} />
        <Stack.Screen name="WebViewScreen" component={require('./screens/WebViewScreen').default} />
        <Stack.Screen name="FAQ" component={FaqScreen} options={{ title: 'FAQ' }} />
        <Stack.Screen name="MultiLayerAnalysis" component={MultiLayerAnalysisScreen} />
        <Stack.Screen name="VisualizationGallery" component={VisualizationGalleryScreen} />
        <Stack.Screen name="VisualizationDetail" component={VisualizationDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
