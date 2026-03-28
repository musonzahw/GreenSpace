import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, Modal, Image, ActivityIndicator, ToastAndroid, Animated, StatusBar, SafeAreaView, RefreshControl, ImageBackground, Dimensions, TouchableWithoutFeedback } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigationTypes';
import { supabase } from '../supabaseClient';
import { sharedStyles } from '../sharedStyles';
import * as ImagePicker from 'expo-image-picker';
import FloatingThemeToggle from '../FloatingThemeToggle';
import { useTheme } from '../ThemeContext';
import { BACKEND_URL } from '@env';
import { useFocusEffect } from '@react-navigation/native';
import { useBadgeContext } from './BadgeContext';
import { Image as RNImage } from 'react-native';
import LottieView from 'lottie-react-native';
import BottomNavBar from '../components/BottomNavBar';
import AppText from '../components/AppText';
import AnalysisCard from '../components/AnalysisCard';


const CARD_COLORS = [
  ['#a8e063', '#56ab2f'], // Green Spaces
  ['#43cea2', '#185a9d'], // Trees
  ['#f7971e', '#ffd200'], // Events
  ['#f953c6', '#b91d73'], // Forum
  ['#667eea', '#764ba2'], // News
];

const SUGGESTIONS = [
  'Green Spaces',
  'Trees',
  'Events',
  'Forum',
  'Community Members',
  'Planting Tips',
  'Upcoming Events',
  'Park Cleanups',
  'Tree Species',
  'Local Volunteers',
];

const stats = [
  { icon: 'tree', label: 'Trees Planted', value: 1240, color: '#388e3c' },
  { icon: 'leaf', label: 'CO₂ Saved (kg)', value: 3200, color: '#43cea2' },
  { icon: 'map-marker', label: 'Green Spaces', value: 18, color: '#56ab2f' },
  { icon: 'account-group', label: 'Community Members', value: 245, color: '#f7971e' },
];

const ENV_QUOTES = [
  'The creation of a thousand forests is in one acorn. – Ralph Waldo Emerson',
  'The Earth is what we all have in common. – Wendell Berry',
  'We won’t have a society if we destroy the environment. – Margaret Mead',
  'The environment is where we all meet. – Lady Bird Johnson',
  'He that plants trees loves others besides himself. – Thomas Fuller',
  'What we are doing to the forests of the world is but a mirror reflection of what we are doing to ourselves and to one another. – Mahatma Gandhi',
  'The greatest threat to our planet is the belief that someone else will save it. – Robert Swan',
  'Take care of the earth and she will take care of you. – Unknown',
  'Nature provides a free lunch, but only if we control our appetites. – William Ruckelshaus',
  'We do not inherit the earth from our ancestors, we borrow it from our children. – Native American Proverb',
];

const DashboardScreen: React.FC = () => {
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const params = route.params as { refreshBadges?: boolean } | undefined;
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState(SUGGESTIONS);
  const [showImageOptions, setShowImageOptions] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showAnalysisCards, setShowAnalysisCards] = useState(false); // New state for FAB
  const [fabIcon, setFabIcon] = useState('plus'); // Track FAB icon state
  const [analyzeResult, setAnalyzeResult] = useState<{
    vegetation: number;
    green: number;
    fertility: number;
    recommendation?: string;
    reason?: string;
  } | null>(null);
  const [analyzeLoading, setAnalyzeLoading] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [progressAnim] = useState(new Animated.Value(0));
  const [showDataModal, setShowDataModal] = useState(false);
  const [forumCount, setForumCount] = useState<number>(0);
  const [eventBadgeCount, setEventBadgeCount] = useState(0);
  const [forumBadgeCount, setForumBadgeCount] = useState(0); // NEW: forum badge count
  const [userId, setUserId] = useState<string | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [forumComments, setForumComments] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notificationBadgeCount, setNotificationBadgeCount] = useState(0);
  const [eventCount, setEventCount] = useState<number>(0); // NEW: total events count
  const [showSaveButton, setShowSaveButton] = useState(false);
  const [scans, setScans] = useState<any[]>([]);
  const [showScanModal, setShowScanModal] = useState(false);
  const [selectedScan, setSelectedScan] = useState<any | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme.mode === 'dark';
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [suppressEventBadge, setSuppressEventBadge] = useState(false);
  const { eventBadgeCount: contextEventBadgeCount, forumBadgeCount: contextForumBadgeCount, refreshBadges } = useBadgeContext();
  const [userName, setUserName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [searchingEvent, setSearchingEvent] = useState(false);
  const [reportCount, setReportCount] = useState<number>(0); // NEW: reports count
  const [showImageRecogOverlay, setShowImageRecogOverlay] = useState(false);
  const [showBottomNav, setShowBottomNav] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showMenuSheet, setShowMenuSheet] = useState(false);

  // Animate progress bar when analyzing
  useEffect(() => {
    if (analyzeLoading) {
      progressAnim.setValue(0);
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1800,
        useNativeDriver: false,
      }).start();
    }
  }, [analyzeLoading]);

  // Fetch forum count from Supabase
  useEffect(() => {
    const fetchForumCount = async () => {
      const { count, error } = await supabase
        .from('forum_messages')
        .select('*', { count: 'exact', head: true });
      if (!error && typeof count === 'number') {
        setForumCount(count);
      }
    };
    fetchForumCount();
  }, []);

  // Fetch user and unseen events, and user name
  useEffect(() => {
    const fetchUserAndEvents = async () => {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        // Fetch user's name and avatar from 'users' table
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('name, email, avatar_url')
          .eq('id', user.id)
          .single();
        if (!userError && userData) {
          setUserName(userData.name || userData.email || 'User');
          setAvatarUrl(userData.avatar_url || null);
        } else {
          setUserName(user.email || 'User');
          setAvatarUrl(null);
        }
      }
    };
    fetchUserAndEvents();
  }, []);

  // Fetch notifications for the current user and update badge count. currently the function is incomplete
  useEffect(() => {
    async function fetchNotifications() {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      // Fetch unseen notifications for this user (use is_read)
      const { data: notifications, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_read', false);
      if (!error && notifications) {
        setNotificationBadgeCount(notifications.length);
      }
    }
    fetchNotifications();
  }, []);

  // Listen for refreshBadges param and refetch badge counts
  useEffect(() => {
    if (params?.refreshBadges) {
      async function fetchEventAndForumBadges() {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        // Fetch unseen event notifications
        const { data: eventNotifs } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_read', false)
          .eq('type', 'event');
        setEventBadgeCount(eventNotifs ? eventNotifs.length : 0);
        // Fetch unseen forum notifications (type 'post' or 'comment')
        const { data: forumNotifs } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_read', false)
          .in('type', ['post', 'comment']);
        setForumBadgeCount(forumNotifs ? forumNotifs.length : 0);
      }
      fetchEventAndForumBadges();
    }
  }, [params?.refreshBadges]);

  // --- BADGE LOGIC REFACTOR START ---
  // Fetch unread event/forum notification counts on screen focus
  useFocusEffect(
    React.useCallback(() => {
      refreshBadges();
    }, [refreshBadges])
  );

  /* ths function marks event notifications as read when the event card is pressed*/
  const handleEventsPress = async () => {
    if (userId) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)
        .eq('type', 'event');
      setSuppressEventBadge(true);
      // Always refresh badge counts from context after marking as read
      await refreshBadges();
      setTimeout(() => {
        setSuppressEventBadge(false);
      }, 1500);
    }
    navigation.push('Events');
  };

  // Handler: mark forum notifications as read when Forum card is pressed
  const handleForumPress = async () => {
    navigation.push('Forum');
    if (userId) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)
        .in('type', ['post', 'comment']);
      // Always refresh badge counts from context after marking as read
      await refreshBadges();
    }
  };
  // --- BADGE LOGIC REFACTOR END ---

  const handleNewsPress = () => {
    navigation.navigate('News' as never); // Will add News to RootStackParamList
  };

  // Move search logic to a separate function
  const performSearch = (text: string) => {
    const q = text.toLowerCase();
    const eventResults = events.filter(e =>
      (e.title && e.title.toLowerCase().includes(q)) ||
      (e.description && e.description.toLowerCase().includes(q)) ||
      (e.location && e.location.toLowerCase().includes(q)) ||
      (e.notes && e.notes.toLowerCase().includes(q)) ||
      (Array.isArray(e.tasks) && e.tasks.join(' ').toLowerCase().includes(q)) ||
      (e.created_by_username && e.created_by_username.toLowerCase().includes(q))
    ).map(e => ({ type: 'Event', ...e }));
    const forumResults = forumComments.filter(f => (f.content || '').toLowerCase().includes(q)).map(f => ({ type: 'Forum Comment', ...f }));
    setSearchResults([...eventResults, ...forumResults]);
    setFilteredSuggestions(
      SUGGESTIONS.filter(s => s.toLowerCase().includes(q))
    );
  };

  const handleSearchChange = (text: string) => {
    setSearch(text);
    performSearch(text);
  };

  const handleSearchIcon = () => {
    performSearch(search);
    setShowSearch(true);
  };

  // Fetch events and forum comments
  useEffect(() => {
    async function fetchEventsAndComments() {
      const { data: eventsData, count: eventsCount } = await supabase.from('events').select('*', { count: 'exact', head: true });
      setEvents(eventsData || []);
      setEventCount(typeof eventsCount === 'number' ? eventsCount : (eventsData ? eventsData.length : 0)); // set total events
      const { data: commentsData } = await supabase.from('forum_comments').select('*');
      setForumComments(commentsData || []);
    }
    fetchEventsAndComments();
  }, []);

  // Handle tapping a search result
  const handleSearchResultPress = (item: any) => {
    setShowSearch(false);
    if (item.type === 'Event') {
      setSearchingEvent(true);
      setTimeout(() => {
        setSearchingEvent(false);
        navigation.navigate('EventDetails', { event: item });
      }, 600); // Show indicator for 600ms
    } else if (item.type === 'Forum Comment') {
      navigation.navigate('Forum');
    }
  };

  const handleSuggestionPress = (suggestion: string) => {
    setSearch(suggestion);
    setShowSearch(false);
    // Optionally, trigger navigation or search action here
    // Removed alert, you can add navigation if needed
  };

  // Placeholder handlers for image actions
  const handleTakePhoto = async () => {
    setShowImageOptions(false);
    // Ask for camera permissions
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      alert('Camera permission is required!');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setSelectedImage(result.assets[0].uri);
      setAnalyzeResult(null);
      setShowSuccess(false);
      setAnalyzeError(null);
    }
  };

  const handlePickFromGallery = async () => {
    setShowImageOptions(false);
    // Ask for media library permissions
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Media library permission is required!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setSelectedImage(result.assets[0].uri);
      setAnalyzeResult(null);
      setShowSuccess(false);
      setAnalyzeError(null);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!selectedImage) return;
    setAnalyzeLoading(true);
    setAnalyzeError(null);
    setAnalyzeResult(null);
    setShowSuccess(false);
    const MIN_ANALYSIS_TIME = 4000; // 4 seconds
    const startTime = Date.now();
    try {
      let uri = selectedImage;
      let filename = uri.split('/').pop() || `photo.jpg`;
      let match = filename.match(/\.([a-zA-Z0-9]+)$/);
      let type = match ? `image/${match[1]}` : `image`;
      const formData = new FormData();
      // @ts-ignore: React Native FormData file
      formData.append('file', { uri, name: filename, type });
      const response = await fetch(`${BACKEND_URL}/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json',
        },
        body: formData,
      });
      let result;
      if (!response.ok) {
        // Only read the body once
        const text = await response.text();
        throw new Error(`Server error: ${response.status} - ${text}`);
      } else {
        result = await response.json();
      }
      // Wait for minimum analysis time
      const elapsed = Date.now() - startTime;
      if (elapsed < MIN_ANALYSIS_TIME) {
        await new Promise(res => setTimeout(res, MIN_ANALYSIS_TIME - elapsed));
      }
      setAnalyzeResult(result);
      setShowSuccess(true);
      if (Platform.OS === 'android') {
        ToastAndroid.show('Analysis complete!', ToastAndroid.SHORT);
      }
      // Navigate to Result screen with details
      navigation.navigate('Result', {
        vegetation: result.vegetation,
        green: result.green,
        fertility: result.fertility,
        recommendation: result.recommendation,
        reason: result.reason,
      });
    } catch (e: any) {
      let errorMsg = 'Failed to analyze image.';
      if (e instanceof TypeError && e.message && e.message.includes('Network request failed')) {
        errorMsg += '\nNetwork error: Could not reach backend.\n';
        errorMsg += `URL: ${BACKEND_URL}/analyze`;
      } else if (e && e.message) {
        errorMsg += `\n${e.message}`;
      } else {
        errorMsg += `\n${JSON.stringify(e)}`;
      }
      setAnalyzeError(errorMsg);
    } finally {
      setAnalyzeLoading(false);
    }
  };

  // Utility function to upload image to Supabase Storage and return the public URL
  const uploadImageToSupabase = async (uri: string, userId: string | null) => {
    if (!uri) return null;
    try {
      const fileName = uri.split('/').pop() || `image_${Date.now()}.jpg`;
      const fileExt = fileName.split('.').pop();
      const storagePath = `scans/${userId || 'anonymous'}_${Date.now()}.${fileExt}`;
      const response = await fetch(uri);
      const blob = await response.blob();
      const { data, error } = await supabase.storage.from('scans').upload(storagePath, blob, {
        cacheControl: '3600',
        upsert: false,
        contentType: blob.type,
      });
      if (error) {
        return null;
      }
      const { data: publicUrlData } = supabase.storage.from('scans').getPublicUrl(storagePath);
      return publicUrlData?.publicUrl || null;
    } catch (err) {
      return null;
    }
  };

  // After analysis is complete, show Save button
  useEffect(() => {
    if (analyzeResult && selectedImage) {
      setShowSaveButton(true);
    } else {
      setShowSaveButton(false);
    }
  }, [analyzeResult, selectedImage]);

  const handleSaveScan = async () => {
    if (!selectedImage || !analyzeResult) return;
    const imageUrl = await uploadImageToSupabase(selectedImage, userId);
    if (!imageUrl) {
      alert('Failed to upload image.');
      return;
    }
    // Save to your database (e.g., scans table)
    const { error } = await supabase.from('scans').insert([
      {
        user_id: userId,
        image_url: imageUrl,
        analysis_result: JSON.stringify(analyzeResult),
        created_at: new Date().toISOString(),
      },
    ]);
    if (!error) {
      // Optimistically add the new scan to the scans state
      setScans(prev => [
        {
          user_id: userId,
          image_url: imageUrl,
          analysis_result: JSON.stringify(analyzeResult),
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      alert('Scan saved for training!');
      setShowSaveButton(false);
    } else {
      alert('Failed to save scan: ' + (error.message || 'Please try again.'));
    }
  };

  const CARD_DATA = [
    { icon: 'alert-circle', label: 'Reports', value: reportCount, colors: [theme.primary, theme.secondary] },
    { icon: 'camera', label: 'Scans', value: scans.length, colors: [theme.secondary, theme.primary] },
    { icon: 'calendar', label: 'Events', value: eventCount, colors: [theme.primary, theme.secondary] }, // use eventCount
    { icon: 'forum', label: 'Forum', value: forumCount, colors: [theme.secondary, theme.primary] },
    { icon: 'newspaper-variant-outline', label: 'News', value: 12, colors: [theme.primary, theme.secondary] },
  ];

  // Add handler for Image Recognition card
  const handleImageRecognitionPress = () => {
    setShowImageRecogOverlay(true);
  };

  // Mark notifications as read when opening Notification screen
  const handleNotificationPress = () => {
    navigation.navigate('Notification');
    // Mark all as read in Supabase
    if (notificationCount > 0) {
      supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)
        .then(() => setNotificationCount(0));
    }
  };

  // Fetch scans from Supabase
  useEffect(() => {
    async function fetchScans() {
      const { data, error } = await supabase
        .from('scans')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) setScans(data);
    }
    fetchScans();
  }, []);

  // Change quote every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIdx(idx => (idx + 1) % ENV_QUOTES.length);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    setShowProfileMenu(false);
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  // Avatar upload handler
  const handleAvatarPress = async () => {
    if (!userId) return;
    try {
      // Ask for permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Permission to access media library is required!');
        return;
      }
      // Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (result.canceled || !result.assets || !result.assets[0]?.uri) return;
      const uri = result.assets[0].uri;
      // Upload to Supabase Storage
      const fileName = `${userId}_${Date.now()}.jpg`;
      const response = await fetch(uri);
      const blob = await response.blob();
      const { data, error } = await supabase.storage.from('avatars').upload(fileName, blob, {
        cacheControl: '3600',
        upsert: true,
        contentType: blob.type,
      });
      if (error) {
        alert('Failed to upload avatar (storage): ' + error.message);
        return;
      }
      // Get public URL
      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(fileName);
      const publicUrl = publicUrlData?.publicUrl;
      if (!publicUrl) {
        alert('Could not get public URL for avatar.');
        return;
      }
      // Save to users table
      const { error: updateError } = await supabase.from('users').update({ avatar_url: publicUrl }).eq('id', userId);
      if (updateError) {
        console.error('Supabase update user error:', updateError);
        alert('Failed to update user avatar URL: ' + updateError.message);
        return;
      }
      setAvatarUrl(publicUrl);
      alert('Avatar updated!');
    } catch (e) {
      alert('Failed to upload avatar: ' + (e instanceof Error ? e.message : JSON.stringify(e)));
    }
  };

  // Fetch reports count from Supabase
  useEffect(() => {
    async function fetchReportCount() {
      const { count, error } = await supabase
        .from('reports')
        .select('*', { count: 'exact', head: true });
      if (!error && typeof count === 'number') {
        setReportCount(count);
      }
    }
    fetchReportCount();
  }, []);

  // Restore onRefresh for pull-to-refresh
  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    // Only refresh relevant data (e.g., events, forum, reports, scans)
    // Add your fetchers here if needed
    setTimeout(() => setRefreshing(false), 1000);
  }, []);

  // Restore handlers for Reports and Scans
  const handleReportsPress = () => {
    navigation.navigate('Reports');
  };
  const handleScansPress = () => {
    navigation.navigate('Scans');
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary}
      />
      {/* Profile Section - moved to top */}
      <View style={{ alignItems: 'center', marginTop: 48, marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', width: '90%' }}>
          <TouchableOpacity onPress={handleAvatarPress} activeOpacity={0.7}>
            {avatarUrl ? (
              <RNImage
                source={{ uri: avatarUrl }}
                style={{ width: 54, height: 54, borderRadius: 27, marginRight: 16, borderWidth: 2, borderColor: theme.primary }}
              />
            ) : (
              <View style={{ width: 54, height: 54, borderRadius: 27, marginRight: 16, borderWidth: 2, borderColor: theme.primary, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="leaf" size={32} color={theme.primary} />
              </View>
            )}
          </TouchableOpacity>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <AppText style={{ fontSize: 22, fontWeight: 'bold', color: theme.text, marginTop: 0 }}>Hello, {userName || 'User'}!</AppText>
            <AppText style={{ color: '#888', fontSize: 15, marginTop: 4 }}>Welcome back to your account</AppText>
          </View>
          <TouchableOpacity 
            onPress={() => setShowMenuSheet(true)} 
            style={{ 
              marginLeft: 8, 
              padding: 8,
              borderRadius: 8,
              backgroundColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)'
            }}
          >
            <MaterialCommunityIcons name="menu" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>
      {/* Bottom Sheet Menu */}
      <Modal
        visible={showMenuSheet}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowMenuSheet(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowMenuSheet(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={[styles.bottomSheet, { backgroundColor: theme.card }]}>
                <View style={[styles.bottomSheetHandle, { backgroundColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.1)' }]} />
                <ScrollView>
                  {/* Theme Toggle */}
                  <TouchableOpacity
                    style={[styles.menuItem, { backgroundColor: theme.card }]}
                    onPress={() => toggleTheme()}
                    activeOpacity={0.7}
                  >
                    <View style={styles.menuItemContent}>
                      <View style={[styles.iconContainer, { backgroundColor: theme.primary + '20' }]}>
                        <MaterialCommunityIcons 
                          name={theme.mode === 'dark' ? 'weather-sunny' : 'weather-night'} 
                          size={20} 
                          color={theme.primary} 
                        />
                      </View>
                      <AppText style={[styles.menuText, { color: theme.text }]}>
                        {theme.mode === 'dark' ? 'Light Mode' : 'Dark Mode'}
                      </AppText>
                      <View style={[styles.toggleContainer, { backgroundColor: theme.mode === 'dark' ? '#444' : '#e0e0e0' }]}>
                        <View style={[styles.toggleCircle, { 
                          backgroundColor: theme.primary,
                          transform: [{ translateX: theme.mode === 'dark' ? 16 : 0 }]
                        }]} />
                      </View>
                    </View>
                  </TouchableOpacity>

                  {/* Notifications */}
                  <TouchableOpacity
                    style={styles.menuItem}
                    onPress={() => {
                      handleNotificationPress();
                      setShowMenuSheet(false);
                    }}
                  >
                    <View style={styles.menuItemContent}>
                      <MaterialCommunityIcons 
                        name="bell-outline" 
                        size={24} 
                        color={theme.text} 
                        style={styles.menuIcon} 
                      />
                      <AppText style={styles.menuText}>Notifications</AppText>
                      {notificationBadgeCount > 0 && (
                        <View style={styles.badge}>
                          <AppText style={styles.badgeText}>
                            {notificationBadgeCount > 9 ? '9+' : notificationBadgeCount}
                          </AppText>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>

                  {/* Profile */}
                  <TouchableOpacity
                    style={styles.menuItem}
                    onPress={() => {
                      navigation.navigate('Profile');
                      setShowMenuSheet(false);
                    }}
                  >
                    <View style={styles.menuItemContent}>
                      <MaterialCommunityIcons 
                        name="account-outline" 
                        size={24} 
                        color={theme.text} 
                        style={styles.menuIcon} 
                      />
                      <AppText style={styles.menuText}>Profile</AppText>
                    </View>
                  </TouchableOpacity>

                  {/* FAQ */}
                  <TouchableOpacity
                    style={styles.menuItem}
                    onPress={() => {
                      navigation.navigate('FAQ');
                      setShowMenuSheet(false);
                    }}
                  >
                    <View style={styles.menuItemContent}>
                      <MaterialCommunityIcons 
                        name="help-circle-outline" 
                        size={24} 
                        color={theme.text} 
                        style={styles.menuIcon} 
                      />
                      <AppText style={styles.menuText}>FAQ</AppText>
                    </View>
                  </TouchableOpacity>

                  {/* Logout */}
                  <TouchableOpacity
                    style={[styles.menuItem, { borderBottomWidth: 0 }]}
                    onPress={() => {
                      setShowMenuSheet(false);
                      setShowLogoutModal(true);
                    }}
                  >
                    <View style={styles.menuItemContent}>
                      <MaterialCommunityIcons 
                        name="logout" 
                        size={24} 
                        color="#ff4444" 
                        style={styles.menuIcon} 
                      />
                      <AppText style={[styles.menuText, { color: '#ff4444' }]}>Logout</AppText>
                    </View>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 28, alignItems: 'center', width: 320, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, elevation: 12 }}>
            <MaterialCommunityIcons name="logout" size={48} color="#ff4444" style={{ marginBottom: 12 }} />
            <AppText style={{ fontSize: 20, fontWeight: 'bold', color: theme.text, marginBottom: 8 }}>Log out?</AppText>
            <AppText style={{ color: theme.text, fontSize: 16, textAlign: 'center', marginBottom: 24 }}>
              Are you sure you want to log out of your account?
            </AppText>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%' }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#43cea2', borderRadius: 8, paddingVertical: 12, marginRight: 8, alignItems: 'center' }}
                onPress={() => setShowLogoutModal(false)}
              >
                <AppText style={{ color: '#fff', fontSize: 16 }}>Cancel</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#ff4444', borderRadius: 8, paddingVertical: 12, marginLeft: 8, alignItems: 'center' }}
                onPress={() => {
                  setShowLogoutModal(false);
                  handleLogout();
                }}
              >
                <AppText style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>Log out</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* Main Content ScrollView */}
      <View style={{ flex: 1, backgroundColor: 'transparent' }}>
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {/* Info Card */}
          <View style={{ width: '90%', alignSelf: 'center', backgroundColor: theme.primary, borderRadius: 22, padding: 18, marginBottom: 18, flexDirection: 'row', alignItems: 'center', shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 12, elevation: 6 }}>
            <LinearGradient
              colors={[theme.primary, theme.secondary, '#43e97b']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 22, opacity: 0.85 }}
            />
            <MaterialCommunityIcons name="leaf" size={44} color="#fff" style={{ marginRight: 18, zIndex: 2 }} />
            <View style={{ flex: 1, zIndex: 2 }}>
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 22, marginBottom: 2, letterSpacing: 1, textShadowColor: '#388e3c55', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8 }}>Welcome to Greenspace App!</AppText>
              <AppText style={{ color: '#e0f7ef', fontSize: 16, fontWeight: '500', textShadowColor: '#388e3c33', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}>Environment Management Powered By The JavscriptSage.</AppText>
            </View>
          </View>
          
          {/* Recent Analysis Section - Conditionally Rendered */}
          {showAnalysisCards && (
            <View style={{ width: '90%', alignSelf: 'center', marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <AppText style={{ fontSize: 18, fontWeight: 'bold', color: theme.text }}>
                  Recent Soil Analysis
                </AppText>
                <TouchableOpacity onPress={() => navigation.navigate('LiveAnalysis')}>
                  <AppText style={{ fontSize: 14, color: theme.primary, fontWeight: '500' }}>
                    View All →
                  </AppText>
                </TouchableOpacity>
              </View>
              
              {/* Sample Analysis Cards */}
              <AnalysisCard
                soilType="Sandy Loam"
                confidence={0.85}
                date="Today, 2:30 PM"
                onPress={() => navigation.navigate('LiveAnalysis')}
              />
              <AnalysisCard
                soilType="Clay Soil"
                confidence={0.78}
                date="Yesterday, 4:15 PM"
                onPress={() => navigation.navigate('LiveAnalysis')}
              />
              <AnalysisCard
                soilType="Fertile Soil"
                confidence={0.92}
                date="Mar 14, 10:30 AM"
                onPress={() => navigation.navigate('LiveAnalysis')}
              />
            </View>
          )}
          
          {/* Cards Grid - 2 columns with minimal side padding */}
          <View style={{ 
            flexDirection: 'row', 
            flexWrap: 'wrap', 
            paddingLeft: 3, // Reduced from 4px to 3px
            paddingRight: 4, 
            marginTop: 8, 
            marginBottom: 18
          }}>
            {/* Premium Recognition Card with Unique Design */}
            <View style={{ 
              width: '100%', 
              marginBottom: 16,
              paddingHorizontal: 4,
              transform: [{ translateY: -4 }]
            }}>
              <TouchableOpacity
                style={{
                  width: '100%',
                  minHeight: 200,
                  borderRadius: 16,
                  backgroundColor: theme.card,
                  shadowColor: theme.primary,
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.25,
                  shadowRadius: 12,
                  elevation: 6,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: 'rgba(67, 206, 162, 0.15)',
                  position: 'relative',
                }}
                activeOpacity={0.9}
                onPress={handleImageRecognitionPress}
              >
                {/* Decorative elements */}
                <View style={{
                  position: 'absolute',
                  top: -50,
                  right: -50,
                  width: 200,
                  height: 200,
                  borderRadius: 100,
                  backgroundColor: 'rgba(124, 252, 0, 0.15)',
                  borderWidth: 1,
                  borderColor: 'rgba(124, 252, 0, 0.2)',
                }} />
                <View style={{
                  position: 'absolute',
                  bottom: -20,
                  left: -20,
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  backgroundColor: 'rgba(76, 175, 80, 0.15)',
                  borderWidth: 1,
                  borderColor: 'rgba(76, 175, 80, 0.2)',
                }} />
                <View style={{
                  position: 'absolute',
                  top: '30%',
                  right: '10%',
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  backgroundColor: 'rgba(139, 195, 74, 0.15)',
                  borderWidth: 1,
                  borderColor: 'rgba(139, 195, 74, 0.2)',
                }} />
                
                <LinearGradient
                  colors={['rgba(33, 150, 83, 0.95)', 'rgba(27, 94, 32, 0.9)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    flex: 1,
                    padding: 20,
                    justifyContent: 'center',
                    alignItems: 'center',
                    position: 'relative',
                    zIndex: 2,
                    overflow: 'hidden',
                  }}
                >
                  <View style={{ 
                    position: 'absolute', 
                    top: 16, 
                    right: 16, 
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.4)',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 2,
                  }}>
                    <AppText style={{ color: theme.primary, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 }}>PREMIUM FEATURE</AppText>
                  </View>
                  
                  <View style={{ 
                    flexDirection: 'row', 
                    alignItems: 'center', 
                    justifyContent: 'space-between', 
                    width: '100%',
                    marginTop: 8
                  }}>
                    <View style={{ flex: 1, alignItems: 'flex-start' }}>
                      <View style={{ 
                        flexDirection: 'row', 
                        alignItems: 'center',
                        marginBottom: 6
                      }}>
                        <MaterialCommunityIcons name="star-circle" size={24} color="#fff8e1" style={{ marginRight: 8, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }} />
                        <AppText style={{ 
                          fontSize: 22, 
                          fontWeight: 'bold', 
                          color: '#fff',
                          textShadowColor: 'rgba(0,0,0,0.2)',
                          textShadowOffset: { width: 0, height: 1 },
                          textShadowRadius: 2
                        }}>
                          AI Image Analysis
                        </AppText>
                      </View>
                      
                      <AppText style={{ 
                        color: 'rgba(255,255,255,0.85)', 
                        fontSize: 15, 
                        marginBottom: 16,
                        lineHeight: 20,
                        maxWidth: '80%'
                      }}>
                        Advanced soil and plant analysis powered by Sage V1 AI
                      </AppText>
                      
                      <View style={{ 
                        flexDirection: 'row', 
                        alignItems: 'center',
                        backgroundColor: 'rgba(255, 255, 255, 0.12)',
                        paddingVertical: 8,
                        paddingHorizontal: 14,
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.15)',
                        marginTop: 8,
                        alignSelf: 'flex-start'
                      }}>
                        <MaterialCommunityIcons name="rocket-launch" size={18} color="#ffd700" style={{ marginRight: 6 }} />
                        <AppText style={{ 
                          color: '#fff', 
                          fontWeight: '700', 
                          fontSize: 14,
                          letterSpacing: 0.5
                        }}>
                          TRY IT NOW
                        </AppText>
                      </View>
                    </View>
                    
                    <View style={{
                      width: 140,
                      height: 140,
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginRight: -10,
                    }}>
                      <LottieView
                        source={require('../assets/image reco.json')}
                        autoPlay
                        loop
                        style={{ width: 140, height: 140 }}
                      />
                    </View>
                  </View>
                  
                  <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    width: '100%',
                    marginTop: 16,
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: 'rgba(255, 255, 255, 0.1)'
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <MaterialCommunityIcons name="check-circle" size={16} color="#4caf50" style={{ marginRight: 6 }} />
                      <AppText style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>Instant Results</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 12 }}>
                      <MaterialCommunityIcons name="check-circle" size={16} color="#4caf50" style={{ marginRight: 6 }} />
                      <AppText style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>AI-Powered</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 12 }}>
                      <MaterialCommunityIcons name="check-circle" size={16} color="#4caf50" style={{ marginRight: 6 }} />
                      <AppText style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>Easy to Use</AppText>
                    </View>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </View>
            {CARD_DATA.map(card => {
              let cardPressHandler;
              if (card.label === 'Reports') cardPressHandler = handleReportsPress;
              else if (card.label === 'Forum') cardPressHandler = handleForumPress;
              else if (card.label === 'Events') cardPressHandler = handleEventsPress;
              else if (card.label === 'News') cardPressHandler = handleNewsPress;
              else if (card.label === 'Scans') cardPressHandler = handleScansPress;
              else cardPressHandler = undefined;
              return (
                <TouchableOpacity
                  key={card.label}
                  style={{ 
                    width: '50%',
                    paddingHorizontal: 0, 
                    paddingLeft: 3, // Reduced from 4px to 3px
                    marginBottom: 16,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 3,
                  }}
                  activeOpacity={0.85}
                  onPress={cardPressHandler}
                  disabled={!cardPressHandler}
                >
                  <LinearGradient
                    colors={card.colors as [string, string]}
                    style={[styles.card, { backgroundColor: theme.card, shadowColor: theme.primary }]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <View style={{ position: 'relative', alignItems: 'center' }}>
                      <MaterialCommunityIcons name={card.icon as any} size={44} color={theme.card} style={styles.cardIcon} />
                      {/* Event badge: unseen notifications */}
                      {card.label === 'Events' && (suppressEventBadge ? 0 : contextEventBadgeCount) > 0 && (
                        <View style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          backgroundColor: '#d32f2f',
                          borderRadius: 12,
                          minWidth: 24,
                          height: 24,
                          justifyContent: 'center',
                          alignItems: 'center',
                          borderWidth: 2,
                          borderColor: '#fff',
                          zIndex: 20,
                          shadowColor: '#d32f2f',
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.5,
                          shadowRadius: 4,
                        }}>
                          <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>{suppressEventBadge ? 0 : contextEventBadgeCount}</AppText>
                        </View>
                      )}
                      {card.label === 'Forum' && contextForumBadgeCount > 0 && (
                        <View style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          backgroundColor: '#d32f2f',
                          borderRadius: 12,
                          minWidth: 24,
                          height: 24,
                          justifyContent: 'center',
                          alignItems: 'center',
                          borderWidth: 2,
                          borderColor: '#fff',
                          zIndex: 20,
                          shadowColor: '#d32f2f',
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.5,
                          shadowRadius: 4,
                        }}>
                          <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>{contextForumBadgeCount}</AppText>
                        </View>
                      )}
                    </View>
                    <AppText style={[
                      styles.cardTitle,
                      card.label === 'Forum'
                        ? { color: theme.mode === 'dark' ? '#fff' : '#111' }
                        : { color: theme.text }
                    ]}>{card.label}</AppText>
                    <AppText style={[styles.cardValue, { color: theme.text }]}>{card.label === 'Forum' ? forumCount : card.value}</AppText>
                  </LinearGradient>
                </TouchableOpacity>
              );
            })}
            {/* Green Guardian Card */}
            <TouchableOpacity
              key="GreenGuardian"
              style={{ 
                width: '50%',
                paddingHorizontal: 0, 
                paddingLeft: 3, // Reduced from 4px to 3px
                marginBottom: 16,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 4,
                elevation: 3,
              }}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('GreenGuardian')}
            >
              <LinearGradient
                colors={isDark ? ["#388e3c", "#185a9d"] : ["#43cea2", "#388e3c"]}
                style={[styles.card, { backgroundColor: theme.card, shadowColor: theme.primary }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={{ alignItems: 'center' }}>
                  <MaterialCommunityIcons name="shield-half-full" size={44} color={theme.card} style={styles.cardIcon} />
                </View>
                <AppText style={[styles.cardTitle, { color: theme.text }]}>Green Guardian</AppText>
                <AppText style={[styles.cardValue, { color: theme.text }]}>Report Issue</AppText>
              </LinearGradient>
            </TouchableOpacity>
            {/* End Green Guardian Card */}
          </View>
          {/* Overlay for Image Recognition info */}
          {showImageRecogOverlay && (
            <View style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: isDark ? 'rgba(24,26,27,0.96)' : 'rgba(232,245,233,0.96)',
              zIndex: 100,
              justifyContent: 'center',
              alignItems: 'center',
              paddingHorizontal: 16, // Add horizontal padding for better mobile display
            }}>
              <View style={{
                backgroundColor: theme.card,
                borderRadius: 24,
                padding: 24,
                width: '100%',
                maxWidth: 380,
                marginHorizontal: 16,
                alignItems: 'center',
                shadowColor: theme.primary,
                shadowOpacity: 0.25,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 4 },
                elevation: 8,
              }}>
                <MaterialCommunityIcons 
                  name="image-search" 
                  size={60} 
                  color={theme.primary} 
                  style={{ marginBottom: 16 }} 
                />
                <AppText style={{ 
                  fontSize: 20, 
                  fontWeight: 'bold', 
                  color: theme.primary, 
                  marginBottom: 12, 
                  textAlign: 'center', 
                  lineHeight: 28 
                }}>
                  Sage V1 Image Recognition
                </AppText>
                <AppText style={{ 
                  fontSize: 15, 
                  color: theme.text, 
                  textAlign: 'center', 
                  marginBottom: 20,
                  lineHeight: 22
                }}>
                  Instantly analyze soil images using Sage V1 model. Discover laplacian information, green percentage, and soil fertility in seconds!
                </AppText>
                <View style={{ width: '100%', marginBottom: 20 }}>
                  <AppText style={{ 
                    color: theme.secondary, 
                    fontWeight: 'bold', 
                    fontSize: 15, 
                    marginBottom: 12 
                  }}>
                    How it works:
                  </AppText>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }}>
                    <MaterialCommunityIcons 
                      name="camera" 
                      size={20} 
                      color={theme.secondary} 
                      style={{ marginTop: 2, marginRight: 10 }} 
                    />
                    <AppText style={{ 
                      color: theme.text, 
                      fontSize: 14, 
                      flex: 1,
                      lineHeight: 20
                    }}>
                      Take a photo or select one from your gallery.
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }}>
                    <MaterialCommunityIcons 
                      name="robot" 
                      size={20} 
                      color={theme.secondary} 
                      style={{ marginTop: 2, marginRight: 10 }} 
                    />
                    <AppText style={{ 
                      color: theme.text, 
                      fontSize: 14, 
                      flex: 1,
                      lineHeight: 20
                    }}>
                      Let Sage V1 analyze the image for plant type, green coverage and more.
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 }}>
                    <MaterialCommunityIcons 
                      name="leaf" 
                      size={20} 
                      color={theme.secondary} 
                      style={{ marginTop: 2, marginRight: 10 }} 
                    />
                    <AppText style={{ 
                      color: theme.text, 
                      fontSize: 14, 
                      flex: 1,
                      lineHeight: 20
                    }}>
                      Get instant results and tips for your environment.
                    </AppText>
                  </View>
                </View>
                <View style={{ width: '100%', alignItems: 'center' }}>
                  <TouchableOpacity
                    style={{ 
                      backgroundColor: theme.primary, 
                      borderRadius: 12, 
                      paddingVertical: 14, 
                      paddingHorizontal: 32, 
                      marginBottom: 12, 
                      width: '100%',
                      maxWidth: 280,
                      shadowColor: theme.primary,
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.2,
                      shadowRadius: 4,
                      elevation: 3,
                    }}
                    onPress={() => {
                      setShowImageRecogOverlay(false);
                      navigation.navigate('ImageRecognition');
                    }}
                    activeOpacity={0.9}
                  >
                    <AppText style={{ 
                      color: theme.card, 
                      fontWeight: 'bold', 
                      fontSize: 16, 
                      textAlign: 'center' 
                    }}>
                      Proceed
                    </AppText>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => setShowImageRecogOverlay(false)} 
                    style={{ 
                      paddingVertical: 8,
                      paddingHorizontal: 16,
                      borderRadius: 8,
                    }}
                    activeOpacity={0.7}
                  >
                    <AppText style={{ 
                      color: theme.secondary, 
                      fontSize: 15, 
                      textAlign: 'center',
                      fontWeight: '500'
                    }}>
                      Cancel
                    </AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
          {/* The rest of your dashboard (recent scans, latest trees, quotes, etc.) can remain as is below */}
          {/* Latest Trees and Quote Section */}


          <View style={[styles.quoteBox, { backgroundColor: theme.card, shadowColor: theme.primary }] }>
            <MaterialCommunityIcons name="format-quote-open" size={28} color={theme.primary} />
            <AppText style={{ color: theme.primary, fontStyle: 'italic', fontSize: 16, textAlign: 'center', marginTop: 8, lineHeight: 22 }}>
              {ENV_QUOTES[quoteIdx]}
            </AppText>
          </View>
        </ScrollView>
      </View>
      {/* Data Modal */}
      <Modal
        visible={showDataModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDataModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 24, width: 340, alignItems: 'center', shadowColor: theme.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.13, shadowRadius: 12, elevation: 8 }}>
            <AppText style={{ fontSize: 22, fontWeight: 'bold', color: theme.primary, marginBottom: 16, letterSpacing: 0.5, textAlign: 'center' }}>Image Analysis</AppText>
            {selectedImage && (
              <View style={{ borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: '#43cea2', marginBottom: 18, width: 220, height: 220, backgroundColor: '#e8f5e9', alignItems: 'center', justifyContent: 'center', shadowColor: '#43cea2', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.10, shadowRadius: 8, elevation: 4 }}>
                <Image source={{ uri: selectedImage }} style={{ width: 220, height: 220, borderRadius: 16 }} resizeMode="cover" />
              </View>
            )}
            {analyzeResult && (
              <AppText style={{ color: theme.primary, fontWeight: 'bold', marginBottom: 10, fontSize: 17, backgroundColor: '#e8f5e9', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, textAlign: 'center', overflow: 'hidden' }}>
                Result: {analyzeResult.recommendation ? analyzeResult.recommendation : 'N/A'}
                {typeof analyzeResult.vegetation !== 'undefined' && `\nVegetation: ${analyzeResult.vegetation}`}
                {typeof analyzeResult.green !== 'undefined' && `\nGreen %: ${analyzeResult.green}`}
                {typeof analyzeResult.fertility !== 'undefined' && `\nFertility: ${analyzeResult.fertility}`}
                {analyzeResult.reason ? `\n${analyzeResult.reason}` : ''}
              </AppText>
            )}
            <TouchableOpacity onPress={() => setShowDataModal(false)} style={{ marginTop: 8, backgroundColor: '#388e3c', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 24 }}>
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Show View Results button after analysis */}
      {analyzeResult && selectedImage && !showDataModal && (
        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <TouchableOpacity
            onPress={() => setShowDataModal(true)}
            style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 32, shadowColor: theme.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 4, elevation: 2 }}
          >
            <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 18 }}>View Results</AppText>
          </TouchableOpacity>
        </View>
      )}
      {/* Scan Detail Modal */}
      <Modal
        visible={showScanModal && !!selectedScan}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowScanModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 18, padding: 24, width: 320, alignItems: 'center', shadowColor: theme.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.13, shadowRadius: 12, elevation: 8 }}>
            {selectedScan && (
              <>
                <Image source={{ uri: selectedScan.image_url }} style={{ width: 220, height: 140, borderRadius: 12, marginBottom: 16 }} />
                <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 8 }}>Scan Details</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 6 }}>Date: {selectedScan.created_at ? new Date(selectedScan.created_at).toLocaleString() : 'N/A'}</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 6 }}>Result: {(() => {
                  let recommendation = 'N/A';
                  try {
                    const res = JSON.parse(selectedScan.analysis_result);
                    recommendation = res.recommendation || 'N/A';
                  } catch {}
                  return recommendation;
                })()}</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 6 }}>Vegetation: {(() => {
                  let vegetation = 'N/A';
                  try {
                    const res = JSON.parse(selectedScan.analysis_result);
                    vegetation = res.vegetation ?? 'N/A';
                  } catch {}
                  return vegetation;
                })()}</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 6 }}>Green %: {(() => {
                  let green = 'N/A';
                  try {
                    const res = JSON.parse(selectedScan.analysis_result);
                    green = res.green ?? 'N/A';
                  } catch {}
                  return green;
                })()}</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 6 }}>Fertility: {(() => {
                  let fertility = 'N/A';
                  try {
                    const res = JSON.parse(selectedScan.analysis_result);
                    fertility = res.fertility ?? 'N/A';
                  } catch {}
                  return fertility;
                })()}</AppText>
                <TouchableOpacity onPress={() => setShowScanModal(false)} style={{ marginTop: 18, backgroundColor: theme.primary, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 24 }}>
                  <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Close</AppText>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
      {/* Add loading indicator for event search */}
      {searchingEvent && (
        <View style={{ position: 'absolute', top: '40%', left: 0, right: 0, alignItems: 'center', zIndex: 999 }}>
          <View style={{ backgroundColor: '#000a', borderRadius: 16, padding: 24 }}>
            <ActivityIndicator size="large" color={theme.primary} />
            <AppText style={{ color: '#fff', marginTop: 12, fontSize: 16 }}>Searching for event...</AppText>
          </View>
        </View>
      )}
      /* Floating button to open bottom nav */
      <TouchableOpacity
        style={{
          position: 'absolute',
          right: 24,
          bottom: showBottomNav ? 80 : 24,
          backgroundColor: theme.primary,
          borderRadius: 30,
          width: 60,
          height: 60,
          justifyContent: 'center',
          alignItems: 'center',
          elevation: 8,
          zIndex: 200,
        }}
        onPress={() => setShowBottomNav((prev) => !prev)}
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons name={showBottomNav ? 'close' : 'menu'} size={34} color={theme.card} />
      </TouchableOpacity>
      
      {/* Floating Action Button for Analysis Cards */}
      <TouchableOpacity
        style={[
          styles.fab,
          { 
            backgroundColor: theme.primary,
            transform: [{ rotate: fabIcon === 'camera' ? '45deg' : '0deg' }]
          }
        ]}
        onPress={() => {
        if (fabIcon === 'plus') {
          // Navigate to VisualizationGalleryScreen and change icon to camera
          navigation.navigate('VisualizationGallery');
          setFabIcon('camera');
        } else {
          // Navigate back to Dashboard and reset icon to plus
          navigation.navigate('Dashboard');
          setFabIcon('plus');
        }
      }}
      >
        <MaterialCommunityIcons 
          name={fabIcon === 'plus' ? 'plus' : 'camera'} 
          size={34} 
          color="#fff" 
        />
      </TouchableOpacity>
      
      {/* BottomNavBar, toggled by floating button */}
      <BottomNavBar visible={showBottomNav} onIconPress={(route) => {
        setShowBottomNav(false);
        navigation.navigate(route as any);
      }} />
    </SafeAreaView>
  );
};

export default DashboardScreen;

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  bottomSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    maxHeight: height * 0.7,
  },
  bottomSheetHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#ccc',
    alignSelf: 'center',
    marginBottom: 16,
    opacity: 0.5,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  menuItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    marginRight: 16,
    width: 24,
    height: 24,
    textAlign: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuText: {
    fontSize: 16,
    fontFamily: 'System',
    fontWeight: '500',
    flex: 1,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  toggleContainer: {
    width: 48,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    paddingHorizontal: 2,
    marginLeft: 'auto',
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.5,
  },
  badge: {
    backgroundColor: '#ff4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  badgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  gradient: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    bottom: 92, // 12 units above navigation FAB (80 + 12)
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    zIndex: 100,
  },
  ...sharedStyles,
  header: {
    ...sharedStyles.header,
    justifyContent: 'center',
    position: 'relative',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginRight: 16,
  },
  profileIcon: {
    position: 'absolute',
    right: 0,
    top: 52,
    backgroundColor: 'rgba(56,142,60,0.7)',
    borderRadius: 20,
    padding: 6,
    zIndex: 2,
  },
  notificationIcon: {
    position: 'absolute',
    right: 48,
    top: 52,
    backgroundColor: 'rgba(56,142,60,0.7)',
    borderRadius: 20,
    padding: 6,
  },
  searchIcon: {
    position: 'absolute',
    right: 98,
    top: 52,
    backgroundColor: 'rgba(56,142,60,0.7)',
    borderRadius: 20,
    padding: 6,
  },
  analysisIcon: {
    position: 'absolute',
    right: 148,
    top: 52,
    backgroundColor: 'rgba(56,142,60,0.7)',
    borderRadius: 20,
    padding: 6,
  },
  searchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(232,245,233,0.98)',
    zIndex: 20,
    paddingTop: 60,
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  searchBarModal: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    height: 38,
    fontSize: 16,
    color: '#222',
    backgroundColor: 'transparent',
    fontFamily: 'SFProDisplaySemibold', // Custom font
  },
  closeSearch: {
    marginLeft: 8,
    padding: 4,
    borderRadius: 16,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsBox: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginTop: 8,
    paddingVertical: 4,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  suggestionText: {
    fontSize: 16,
    color: '#388e3c',
  },
  scrollContainer: {
    paddingVertical: 24,
    paddingHorizontal: 12,
    alignItems: 'center',
    paddingBottom: 40,
  },
  heroSection: {
    width: '100%',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
    paddingVertical: 32,
    paddingHorizontal: 18,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 10,
    elevation: 6,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 6,
    letterSpacing: 1,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#e8f5e9',
    textAlign: 'center',
    marginBottom: 0,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  card: {
    width: 160,
    height: 160,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 9,
    position: 'relative',
    backgroundColor: '#181a1b', // dark card background
    borderWidth: 1,
    borderColor: '#33393a', // subtle border
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  cardIcon: {
    marginBottom: 10,
    color: '#6fcf97', // green accent for icons
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 0.5,
    marginBottom: 2,
    color: '#fff', // white text
  },
  cardValue: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 2,
    opacity: 0.85,
    color: '#b0b3b8', // subtle grey for value
    textShadowColor: '#0002',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  quoteBox: {
    marginTop: 32,
    marginBottom: 12,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    width: '100%',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
});
