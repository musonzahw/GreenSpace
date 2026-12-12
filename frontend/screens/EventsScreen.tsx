import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Image, ScrollView, Modal, ImageBackground, FlatList, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../supabaseClient';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import FloatingThemeToggle from '../FloatingThemeToggle';
import { useTheme } from '../ThemeContext';
import EventQuotes, { eventQuotes } from '../components/EventQuotes';
import DateTimeDisplay from '../components/DateTimeDisplay';
import type { RootStackParamList } from '../navigationTypes';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar } from 'react-native-calendars';
import { useBadgeContext } from './BadgeContext';
import axios from 'axios';
import LottieView from 'lottie-react-native';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';
import AppText from '../components/AppText';


interface EventItem {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  created_by?: string;
  created_by_username?: string;
  created_at?: string;
  image_url?: string;
  notes?: string;
  rejected_users?: string[];
}

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8000';

//main screen component, basically it defines structure of the screen
const EventsScreen: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const [events, setEvents] = useState<EventItem[]>([]);//events starts as an empty list [], later we’ll fill it with event data.
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');//title, description, date are just empty strings at first. When a user types in the input box, we update these.
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [rsvps, setRsvps] = useState<{ [id: string]: boolean }>({});
  const [showDetails, setShowDetails] = useState<{ [id: string]: boolean }>({});
  const [search, setSearch] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [tasks, setTasks] = useState<string[]>([]);
  const [taskInput, setTaskInput] = useState('');
  const [notes, setNotes] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [quoteIndex, setQuoteIndex] = useState(0);
  // Add state for tab selection
  const [activeTab, setActiveTab] = useState<'main' | 'rejected'>('main');
  const [showDatePicker, setShowDatePicker] = useState(false);
  // --- UI/UX ENHANCEMENTS ---
  // Used to keep track of which input is currently focused for better user experience
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  // Used to refresh badges and mark all event notifications as read when the screen loads
  const { refreshBadges, markAllEventNotificationsAsRead } = useBadgeContext();
  // Used to show a loading spinner when refreshing the event list
  const [refreshing, setRefreshing] = useState(false);
  // Stores IDs of unread events for notification badge
  const [unreadEventIds, setUnreadEventIds] = useState<string[]>([]);
  // Used to show event details in a modal
  const [detailModalEvent, setDetailModalEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    //fetch events and mark notifications as read when the screen loads
    fetchEvents();
    markAllEventNotificationsAsRead();
  }, []);

  useEffect(() => {
    //gets the current user's name from the database
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data, error } = await supabase
          .from('users')
          .select('name')
          .eq('id', user.id)
          .single();
        if (!error && data) {
          setUserName(data.name || '');
        }
      }
    };
    fetchUser();
  }, []);

  //shows a new event quote every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % eventQuotes.length);
    }, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('id, title, description, date, location, image_url, created_by, created_by_username, created_at') // Only fetch needed columns
      .order('date', { ascending: true })
      .limit(50); // fetching 50 events a limit for performance
    if (!error && data) setEvents(data);
  };

  const formatDate = (input: string) => {
    // tries to parse common date formats and return YYYY-MM-DD
    const d = new Date(input);
    if (!isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
    return input; // fallback
  };

  //this function to uploads an event image to Supabase storage and returns the public URL
  const uploadEventImageToSupabase = async (uri: string, userId: string | null) => {
    if (!uri) return null;
    try {
      const fileName = uri.split('/').pop() || `event_${Date.now()}.jpg`;
      const fileExt = fileName.split('.').pop();
      const storagePath = `events/${userId || 'anonymous'}_${Date.now()}.${fileExt}`;
      let uploadData;
      let contentType = 'image/jpeg';
      // Polyfill atob if missing
        //atob is a function that decodes base64 strings (encoded data)atob is a function that decodes base64 strings (encoded data)
      if (typeof atob === 'undefined') {
        global.atob = (input: string) => Buffer.from(input, 'base64').toString('binary');
      }
      if (uri.startsWith('file://')) {
        /*Read local file as base64 and convert to ArrayBuffer
          Read the file from the phone into base64 format.
          Decode it into raw bytes.
          Save it as uploadData, which is now ready to be uploaded*/
        const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        uploadData = byteArray.buffer;
      } else {
        /*fetches remote image such  as web image for example
          Convert it into an ArrayBuffer (raw bytes).
          Also figure out what kind of image it is (JPEG, PNG, etc.).
          */
        const response = await fetch(uri);
        const arrayBuffer = await response.arrayBuffer();
        uploadData = arrayBuffer;
        contentType = response.headers.get('Content-Type') || 'image/jpeg';
      }
      const { data, error } = await supabase.storage.from('events').upload(storagePath, uploadData, {
        cacheControl: '3600',
        upsert: false,
        contentType,
      });
      if (error) {
        console.log('Supabase upload error:', error);
        alert('Failed to upload image: ' + (error.message || 'Unknown error.'));
        return null;
      }
      const { data: publicUrlData } = supabase.storage.from('events').getPublicUrl(storagePath);
      return publicUrlData?.publicUrl || null;
    } catch (err: any) {
      console.log('Image upload exception:', err);
      alert('Failed to upload image: ' + (err.message || 'Unknown error.'));
      return null;
    }
  };

  // handles adding a new event to the database and checks if a;l fields are not empty
  const handleAddEvent = async () => {
    if (!title.trim() || !description.trim() || !date.trim() || !location.trim() || !userName.trim()) {
      alert('All fields are required.');
      return;
    }
    let imageUrl = null;
    if (image) {
      const { data: { user } } = await supabase.auth.getUser();
      imageUrl = await uploadEventImageToSupabase(image, user?.id || null);
      if (!imageUrl) {
        alert('Failed to upload image.');
        return;
      }
    }
    const formattedDate = formatDate(date);
    const payload = {
      title,
      description,
      date: formattedDate,
      location,
      created_by: userId,
      created_by_username: userName,
      image_url: imageUrl,
      tasks: tasks.length > 0 ? tasks : null,
      notes: notes || null
    };
    try {
      const { data, error } = await supabase
        .from('events')
        .insert([payload])
        .select();
      if (error) {
        alert('Failed to submit event: ' + (error.message || 'Please check your input.'));
        return;
      }
      fetchEvents();
      setTitle('');
      setDescription('');
      setDate('');
      setLocation('');
      setImage(null);
      setTasks([]);
      setNotes('');
      setModalVisible(false);
      // Refresh badges after creating event
      await refreshBadges();
    } catch (error: any) {
      alert('Failed to submit event: ' + (error.message || 'Please check your input.'));
      console.log('Event Supabase error:', error);
    }
  };

  // handles opening the edit modal with event data
  const handleEditEvent = (event: EventItem) => {
    setEditingEvent(event);
    setTitle(event.title);
    setDescription(event.description);
    setDate(event.date);
    setLocation(event.location);
    setImage(event.image_url || null);
    setNotes(event.notes || '');
    setTasks([]);
    setEditModalVisible(true);
  };

  // handles updating an event in the database
  const handleUpdateEvent = async () => {
    if (!editingEvent) return;
    if (!title.trim() || !description.trim() || !date.trim() || !location.trim()) {
      alert('All fields are required.');
      return;
    }
    let imageUrl = image;
    if (image && image.startsWith('file://')) {
      const { data: { user } } = await supabase.auth.getUser();
      imageUrl = await uploadEventImageToSupabase(image, user?.id || null);
      if (!imageUrl) {
        alert('Failed to upload image.');
        return;
      }
    }
    const formattedDate = formatDate(date);
    const payload = {
      title,
      description,
      date: formattedDate,
      location,
      image_url: imageUrl,
      notes,
    };
    const { error } = await supabase
      .from('events')
      .update(payload)
      .eq('id', editingEvent.id);
    if (!error) {
      fetchEvents();
      setEditModalVisible(false);
      setEditingEvent(null);
      setTitle('');
      setDescription('');
      setDate('');
      setLocation('');
      setImage(null);
      setNotes('');
    } else {
      alert('Failed to update event: ' + (error.message || 'Please try again.'));
    }
  };

  // handles deleting an event after confirmation
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);

  // reject confirmation modal pops up when the user tries to reject an event
  const [rejectConfirmVisible, setRejectConfirmVisible] = useState(false);
  const [eventToReject, setEventToReject] = useState<EventItem | null>(null);
  //modal that triggers deletion
  const handleDeleteEvent = (event: EventItem) => {
    setEventToDelete(event);
    setDeleteConfirmVisible(true);
  };

  // Handles confirming the deletion of an event
  const confirmDeleteEvent = async () => {
    if (!eventToDelete) return;
    const { error } = await supabase
      .from('events')
      .delete()
      .eq('id', eventToDelete.id);
    if (!error) {
      fetchEvents();
      setShowDetails(prev => ({ ...prev, [eventToDelete.id]: false }));
    } else {
      alert('Failed to delete event: ' + (error.message || 'Please try again.'));
    }
    setDeleteConfirmVisible(false);
    setEventToDelete(null);
  };

  // handles showing the reject confirmation modal for an event
  const handleRejectEventModal = (event: EventItem) => {
    setEventToReject(event);
    setRejectConfirmVisible(true);
  };

  //handles confirming the rejection of an event
  const confirmRejectEvent = async () => {
    if (!eventToReject || !userId) return;
    const { data, error } = await supabase
      .from('events')
      .update({ rejected_users: eventToReject.rejected_users ? [...new Set([...eventToReject.rejected_users, userId])] : [userId] })
      .eq('id', eventToReject.id)
      .select();
    if (!error) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)
        .eq('type', 'event')
        .eq('title', 'New Event')
        .ilike('body', `A new event "%${eventToReject.title}%" was posted.`);
      fetchEvents();
      setShowDetails(prev => ({ ...prev, [eventToReject.id]: false }));
      await refreshBadges();
    } else {
      alert('Failed to reject event: ' + (error.message || 'Please try again.'));
    }
    setRejectConfirmVisible(false);
    setEventToReject(null);
  };

  //  RSVP toggling for an event
  //const handleRsvp = (id: string) => {
   // setRsvps((prev) => ({ ...prev, [id]: !prev[id] }));
  //};

  // Handles toggling the details view for an event
  const handleToggleDetails = (id: string) => {
    setShowDetails((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  //opens the image picker for event images
  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  // handles adding a new task to the event
  const handleAddTask = () => {
    if (taskInput.trim()) {
      setTasks([...tasks, taskInput.trim()]);
      setTaskInput('');
    }
  };

  // filters out events where the user is in rejected_users
  const filteredEvents = events.filter(
    event =>
      (event.title.toLowerCase().includes(search.toLowerCase()) ||
        event.description.toLowerCase().includes(search.toLowerCase()) ||
        event.location.toLowerCase().includes(search.toLowerCase())) &&
      !(event.rejected_users && event.rejected_users.includes(userId || ''))
  );

  // gets events that the user has rejected
  const rejectedEvents = events.filter(
    event => event.rejected_users && userId && event.rejected_users.includes(userId)
  );

  // handles accepting an event (marking notification as read)
  const handleAcceptEvent = async (event: EventItem) => {
    if (!userId) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false)
      .eq('type', 'event')
      .eq('title', 'New Event')
      .ilike('body', `A new event "%${event.title}%" was posted.`);
    alert('Accepted!');
    fetchEvents();
    await refreshBadges();
  };

  // handles undoing the rejection of an event
  const handleUndoReject = async (event: EventItem) => {
    if (!userId) return;
    const updatedRejected = (event.rejected_users || []).filter(id => id !== userId);
    const { error } = await supabase
      .from('events')
      .update({ rejected_users: updatedRejected })
      .eq('id', event.id);
    if (!error) {
      fetchEvents();
      setShowDetails(prev => ({ ...prev, [event.id]: false }));
    } else {
      alert('Failed to undo rejection: ' + (error.message || 'Please try again.'));
    }
  };

  // handles rejecting an event
  const handleRejectEvent = async (event: EventItem) => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('events')
      .update({ rejected_users: event.rejected_users ? [...new Set([...event.rejected_users, userId])] : [userId] })
      .eq('id', event.id)
      .select();
    if (!error) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)
        .eq('type', 'event')
        .eq('title', 'New Event')
        .ilike('body', `A new event "%${event.title}%" was posted.`);
      fetchEvents();
      setShowDetails(prev => ({ ...prev, [event.id]: false }));
      await refreshBadges();
    } else {
      alert('Failed to reject event: ' + (error.message || 'Please try again.'));
    }
  };

  // handles refreshing the event list and badges
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchEvents();
    await refreshBadges();
    setRefreshing(false);
  };

  useEffect(() => {
    // fetches IDs of unread events for notification badges
    const fetchUnreadEventIds = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('notifications')
        .select('event_id')
        .eq('user_id', user.id)
        .eq('is_read', false)
        .eq('type', 'event');
      if (!error && data) {
        setUnreadEventIds(data.map((n: any) => n.event_id));
      }
    };
    fetchUnreadEventIds();
  }, []);

  // handles sharing an event to the forum
  const handleShareToForum = (event: EventItem) => {
    navigation.navigate('Forum' as never, {
      prefillType: 'event',
      prefillContent: {
        title: event.title,
        description: event.description,
        date: event.date,
        location: event.location,
        image_url: event.image_url,
        notes: event.notes,
        author: event.created_by_username,
      }
    } as never);
    setDetailModalEvent(null);
  };

  // handles auto-opening the event detail modal if navigated from ForumScreen with event info
  const lastParamsRef = useRef<{ openEventTitle?: string; openEventDate?: string } | undefined>(undefined);
  const flatListRef = useRef<FlatList<EventItem>>(null); // Used for scrolling to the event in the list
  useEffect(() => {
    const params = route.params as { openEventTitle?: string; openEventDate?: string; image_url?: string; description?: string; location?: string; notes?: string; author?: string; fromForum?: boolean } | undefined;
    if (
      params &&
      params.openEventTitle &&
      params.openEventDate &&
      events.length > 0 &&
      (lastParamsRef.current?.openEventTitle !== params.openEventTitle || lastParamsRef.current?.openEventDate !== params.openEventDate)
    ) {
      const normalizeDate = (d: string) => {
        if (!d) return '';
        const dateObj = new Date(d);
        if (!isNaN(dateObj.getTime())) {
          return dateObj.toISOString().slice(0, 10);
        }
        const match = d.match(/\d{4}-\d{2}-\d{2}/);
        return match ? match[0] : d.trim();
      };
      const targetTitle = params.openEventTitle.trim().toLowerCase();
      const targetDate = normalizeDate(params.openEventDate);
      let matchIdx = events.findIndex(ev =>
        ev.title.trim().toLowerCase() === targetTitle &&
        normalizeDate(ev.date) === targetDate
      );
      if (matchIdx === -1) {
        matchIdx = events.findIndex(ev =>
          ev.title.trim().toLowerCase().includes(targetTitle) &&
          normalizeDate(ev.date) === targetDate
        );
      }
      if (matchIdx !== -1) {
        setDetailModalEvent(events[matchIdx]);
        // scroll to the event in the list if found
        if (flatListRef.current) {
          flatListRef.current.scrollToIndex({ index: matchIdx, animated: true });
        }
        lastParamsRef.current = { openEventTitle: params.openEventTitle, openEventDate: params.openEventDate };
        if (navigation && typeof navigation.setParams === 'function') {
          navigation.setParams({ openEventTitle: undefined, openEventDate: undefined });
        }
      } else if (params.fromForum && params.image_url) {
        // function shows fallback modal with image if navigation is from forum
        setDetailModalEvent({
          id: 'shared-event',
          title: params.openEventTitle,
          description: params.description || '',
          date: params.openEventDate,
          location: params.location || '',
          image_url: params.image_url,
          notes: params.notes || '',
          created_by_username: params.author || '',
        });
        lastParamsRef.current = { openEventTitle: params.openEventTitle, openEventDate: params.openEventDate };
        if (navigation && typeof navigation.setParams === 'function') {
          navigation.setParams({ openEventTitle: undefined, openEventDate: undefined });
        }
      }
    }
  }, [events, route.params, navigation]);

  // returns a valid image source object if the URI is not null
  const getImageSource = (uri: string | null | undefined) => uri ? { uri } : undefined;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
    >
      <ImageBackground
        source={require('../assets/rizza.jpg')}
        style={{ flex: 1, width: '100%', height: '100%' }}
        resizeMode="cover"
      >
        {/* Green header with calendar icon and title, rounded bottom corners */}
        <View style={{ position: 'relative', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, marginBottom: -28 }}>
          <Image
            source={require('../assets/rizza.jpg')}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, zIndex: 0 }}
            resizeMode="cover"
          />
          <View style={{ paddingTop: 48, paddingBottom: 32, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, position: 'relative', zIndex: 1, shadowColor: theme.primary, shadowOpacity: 0.12, shadowRadius: 10, elevation: 8 }}>
            <LottieView
              source={require('../assets/calender.json')}
              autoPlay
              loop
              style={{ width: 90, height: 90, backgroundColor: 'transparent', marginBottom: 8 }}
            />
            <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 6 }}>Events</AppText>
            <AppText style={{ fontSize: 16, color: '#fff', opacity: 0.85 }}>See what's happening near you</AppText>
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', top: 56, left: 16, backgroundColor: '#fff', borderRadius: 20, padding: 4 }}>
              <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
            </TouchableOpacity>
            <View style={{ position: 'absolute', top: 56, right: 16 }}>
              <FloatingThemeToggle topbar />
            </View>
          </View>
        </View>
        <View style={{
          backgroundColor: theme.card || '#181A20',
          borderRadius: 28,
          padding: 24,
          marginTop: 30, 
          marginHorizontal: 0,
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 12,
          elevation: 8,
          flex: 1,
          minHeight: 0,
        }}>
          {/* Removed Rotating Event Quote and DateTimeDisplay */}
          <View style={[styles.searchBarWrapper, { backgroundColor: theme.card, shadowColor: theme.primary }] }>
            <MaterialCommunityIcons name="magnify" size={22} color={theme.primary} />
            <TextInput
              style={[styles.searchBar, { color: theme.text, fontFamily: 'SFProDisplaySemibold' }]}
              placeholder="Search events..."
              value={search}
              onChangeText={setSearch}
              placeholderTextColor={theme.primary + '99'}
            />
          </View>
          {/* Tab selector for main and rejected events */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8, marginBottom: 8 }}>
            <TouchableOpacity
              style={{
                backgroundColor: activeTab === 'main' ? theme.primary : theme.card,
                paddingVertical: 8,
                paddingHorizontal: 24,
                borderRadius: 16,
                marginRight: 8,
                borderWidth: 1,
                borderColor: theme.primary,
              }}
              onPress={() => setActiveTab('main')}
            >
              <AppText style={{ color: activeTab === 'main' ? theme.card : theme.primary, fontWeight: 'bold' }}>Events</AppText>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                backgroundColor: activeTab === 'rejected' ? theme.primary : theme.card,
                paddingVertical: 8,
                paddingHorizontal: 24,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.primary,
              }}
              onPress={() => setActiveTab('rejected')}
            >
              <AppText style={{ color: activeTab === 'rejected' ? theme.card : theme.primary, fontWeight: 'bold' }}>Rejected Events</AppText>
            </TouchableOpacity>
          </View>
          {/* Main Events List */}
          {activeTab === 'main' && (
            <FlatList
              ref={flatListRef}
              data={filteredEvents}
              keyExtractor={(item: EventItem) => item.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }: { item: EventItem }) => {
                const isUnread = unreadEventIds.includes(item.id);
                return (
                  <TouchableOpacity onPress={() => setDetailModalEvent(item)} activeOpacity={0.85}>
                    <View style={[styles.eventCard, { backgroundColor: theme.card, shadowColor: theme.primary, borderWidth: 1, borderColor: theme.primary + '22' }] }>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                        <MaterialCommunityIcons name="account-circle" size={18} color={theme.primary} />
                        <AppText style={[styles.eventAuthor, { color: theme.primary }]}>{item.created_by_username || 'Unknown Author'}</AppText>
                      </View>
                      <AppText style={[styles.eventTitle, { color: theme.primary }]}>{item.title}</AppText>
                      <View style={styles.eventMeta}>
                        <MaterialCommunityIcons name="calendar" size={18} color={theme.primary} />
                        <AppText style={[styles.eventMetaText, { color: theme.primary }]}>{item.date}</AppText>
                        <MaterialCommunityIcons name="map-marker" size={18} color={theme.primary} style={{ marginLeft: 12 }} />
                        <AppText style={[styles.eventMetaText, { color: theme.primary }]}>{item.location}</AppText>
                      </View>
                      {/* Static badge for unread event */}
                      {isUnread && (
                        <View style={{
                          minWidth: 18,
                          height: 18,
                          borderRadius: 9,
                          backgroundColor: 'red',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginTop: 6,
                          alignSelf: 'flex-end',
                        }}>
                          <AppText style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>!</AppText>
                        </View>
                      )}
                      {/* Report button for event */}
                      {userId && item.created_by !== userId && (
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}
                          onPress={() => navigation.navigate('Reports', {
                            prefillType: 'event',
                            prefillContent: { id: item.id, title: item.title, created_by_username: item.created_by_username }
                          })}
                        >
                          <MaterialCommunityIcons name="flag" size={18} color="#d32f2f" />
                          <AppText style={{ color: '#d32f2f', marginLeft: 2, fontSize: 13 }}>Report</AppText>
                        </TouchableOpacity>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }}
              refreshing={refreshing}
              onRefresh={onRefresh}
            />
          )}
          {/* Rejected Events List */}
          {activeTab === 'rejected' && (
            <FlatList
              data={rejectedEvents}
              keyExtractor={(item: EventItem) => item.id}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={<AppText style={{ color: theme.text, textAlign: 'center', marginTop: 24 }}>No rejected events.</AppText>}
              renderItem={({ item }: { item: EventItem }) => (
                <TouchableOpacity onPress={() => setShowDetails({ ...showDetails, [item.id]: !showDetails[item.id] })} activeOpacity={0.85}>
                  <View style={[styles.eventCard, { backgroundColor: theme.card, shadowColor: theme.primary, borderWidth: 1, borderColor: theme.primary + '22' }] }>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <MaterialCommunityIcons name="account-circle" size={18} color={theme.primary} />
                      <AppText style={[styles.eventAuthor, { color: theme.primary }]}>{item.created_by_username || 'Unknown Author'}</AppText>
                    </View>
                    <AppText style={[styles.eventTitle, { color: theme.primary }]}>{item.title}</AppText>
                    <View style={styles.eventMeta}>
                      <MaterialCommunityIcons name="calendar" size={18} color={theme.primary} />
                      <AppText style={[styles.eventMetaText, { color: theme.primary }]}>{item.date}</AppText>
                      <MaterialCommunityIcons name="map-marker" size={18} color={theme.primary} style={{ marginLeft: 12 }} />
                      <AppText style={[styles.eventMetaText, { color: theme.primary }]}>{item.location}</AppText>
                    </View>
                    {showDetails[item.id] && (
                      <View style={{
                        marginTop: 18,
                        marginBottom: 8,
                        alignItems: 'center',
                        width: '100%',
                        position: 'relative',
                      }}>
                        {/* Floating event icon */}
                        <View style={{
                          position: 'absolute',
                          top: -56,
                          alignSelf: 'center',
                          backgroundColor: theme.card,
                          borderRadius: 48,
                          padding: 16,
                          elevation: 6,
                          shadowColor: theme.primary,
                          shadowOpacity: 0.18,
                          shadowRadius: 8,
                          shadowOffset: { width: 0, height: 2 },
                          zIndex: 2,
                        }}>
                          <MaterialCommunityIcons name="calendar" size={64} color={theme.primary} />
                        </View>
                        <View style={{
                          backgroundColor: isDark ? theme.background : theme.card,
                          borderRadius: 22,
                          paddingTop: 56,
                          paddingBottom: 24,
                          paddingHorizontal: 18,
                          width: '100%',
                          alignSelf: 'center',
                          marginTop: 32,
                          shadowColor: theme.primary,
                          shadowOpacity: 0.13,
                          shadowRadius: 8,
                          elevation: 3,
                          borderWidth: 1,
                          borderColor: theme.primary + '22',
                          alignItems: 'center',
                        }}>
                          {item.image_url && (
                            <Image source={getImageSource(item.image_url)} style={{ width: '100%', height: 180, borderRadius: 14, marginBottom: 12, borderWidth: 2, borderColor: theme.primary }} resizeMode="cover" />
                          )}
                          <AppText style={{ fontWeight: 'bold', fontSize: 24, color: theme.primary, marginBottom: 6, textAlign: 'center' }}>{item.title}</AppText>
                          <AppText style={{ color: theme.secondary, fontSize: 15, marginBottom: 12, textAlign: 'center' }}>{item.date} • {item.location}</AppText>
                          <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 6, alignSelf: 'flex-start' }}>Description</AppText>
                          <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10, alignSelf: 'flex-start' }}>{item.description}</AppText>
                          <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4, alignSelf: 'flex-start' }}>Notes</AppText>
                          <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10, alignSelf: 'flex-start' }}>{item.notes || 'No notes.'}</AppText>
                          <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4, alignSelf: 'flex-start' }}>Author</AppText>
                          <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 16, alignSelf: 'flex-start' }}>{item.created_by_username || 'Unknown Author'}</AppText>
                          <View style={{ flexDirection: 'row', justifyContent: 'center', width: '100%', marginTop: 8 }}>
                            <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.primary, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 28, marginRight: 8, elevation: 2 }} onPress={() => handleUndoReject(item)}>
                              <MaterialCommunityIcons name="undo" size={20} color={theme.card} />
                              <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16, marginLeft: 6 }}>Undo Reject</AppText>
                            </TouchableOpacity>
                            <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.secondary, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 28, marginLeft: 8, elevation: 2 }}
                              onPress={() => {
                                navigation.navigate('Forum', {
                                  prefillType: 'event',
                                  prefillContent: {
                                    title: item.title,
                                    description: item.description,
                                    date: item.date,
                                    location: item.location,
                                    image_url: item.image_url,
                                  }
                                } as never);
                                setDetailModalEvent(null);
                              }}
                            >
                              <MaterialCommunityIcons name="share" size={20} color={theme.card} />
                              <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16, marginLeft: 6 }}>Share to Forum</AppText>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              )}
            />
          )}
          {/* Add Event Button - now a floating circular button */}
          <TouchableOpacity
            style={{
              position: 'absolute',
              bottom: 32,
              right: 24,
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: theme.secondary,
              justifyContent: 'center',
              alignItems: 'center',
              elevation: 6,
              shadowColor: theme.primary,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.18,
              shadowRadius: 8,
              zIndex: 10,
            }}
            onPress={() => setModalVisible(true)}
          >
            <MaterialCommunityIcons name="plus" size={32} color={theme.card} />
          </TouchableOpacity>
          {/* Add Event Button - now a floating circular button */}
          <TouchableOpacity
            style={{
              position: 'absolute',
              bottom: 100, // Move above the Add Event button
              right: 24,
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: theme.primary,
              justifyContent: 'center',
              alignItems: 'center',
              elevation: 6,
              shadowColor: theme.primary,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.18,
              shadowRadius: 8,
              zIndex: 10,
            }}
            onPress={() => navigation.navigate('Scans')}
          >
            <MaterialCommunityIcons name="barcode-scan" size={32} color={theme.card} />
          </TouchableOpacity>
        </View>
        {/* Improved Add Event Modal - styled like Your Reports modal */}
        <Modal
          visible={modalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={[styles.modalOverlay, { justifyContent: 'center', alignItems: 'center' }] }>
            <View style={[
              styles.modalContent,
              {
                backgroundColor: theme.card,
                borderRadius: 22,
                padding: 0,
                overflow: 'hidden',
                minHeight: 420,
                maxHeight: '90%',
                width: '92%',
                alignSelf: 'center',
                justifyContent: 'flex-start',
              },
            ]}>
              {/* Modal Header - Centered Icon */}
              <View style={{ backgroundColor: theme.primary, paddingTop: 18, paddingBottom: 10, borderTopLeftRadius: 22, borderTopRightRadius: 22, alignItems: 'center', position: 'relative', width: '100%' }}>
                <TouchableOpacity onPress={() => setModalVisible(false)} style={{ position: 'absolute', left: 18, top: 18, zIndex: 2 }}>
                  <MaterialCommunityIcons name="arrow-left" size={28} color={theme.card} />
                </TouchableOpacity>
                <MaterialCommunityIcons name="calendar" size={40} color={theme.card} style={{ marginBottom: 4 }} />
                <AppText style={{ fontWeight: 'bold', fontSize: 22, color: theme.card, textAlign: 'center', marginBottom: 2 }}>Add New Event</AppText>
                <AppText style={{ color: theme.card + 'CC', fontSize: 15, marginBottom: 0 }}>Create a new event</AppText>
              </View>
              <View style={{ padding: 24, width: '100%' }}>
                {/* Image Picker */}
                <TouchableOpacity style={{ alignItems: 'center', marginBottom: 18 }} onPress={pickImage} activeOpacity={0.7}>
                  {image ? (
                    <Image source={getImageSource(image)} style={{ width: 120, height: 90, borderRadius: 14, marginBottom: 6, borderWidth: 2, borderColor: theme.primary, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 8 }} />
                  ) : (
                    <MaterialCommunityIcons name="image-plus" size={40} color={theme.secondary} style={{ marginBottom: 6 }} />
                  )}
                  <AppText style={{ color: theme.primary, fontSize: 16, fontWeight: 'bold' }}>{image ? 'Change Event Image' : 'Pick Event Image'}</AppText>
                </TouchableOpacity>
                {/* Event Title */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14, backgroundColor: theme.card, borderRadius: 14, borderWidth: 1.5, borderColor: theme.primary + '33', paddingHorizontal: 12 }}>
                  <MaterialCommunityIcons name="format-title" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={{ flex: 1, color: theme.text, fontSize: 16, height: 48, fontFamily: 'SFProDisplaySemibold' }}
                    placeholder="Event Title"
                    value={title}
                    onChangeText={setTitle}
                    placeholderTextColor={theme.primary + '99'}
                  />
                </View>
                {/* Description */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14, backgroundColor: theme.card, borderRadius: 14, borderWidth: 1.5, borderColor: theme.primary + '33', paddingHorizontal: 12 }}>
                  <MaterialCommunityIcons name="text-box-outline" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={{ flex: 1, color: theme.text, fontSize: 16, height: 48, fontFamily: 'SFProDisplaySemibold' }}
                    placeholder="Description"
                    value={description}
                    onChangeText={setDescription}
                    placeholderTextColor={theme.primary + '99'}
                  />
                </View>
                {/* Date */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14, backgroundColor: theme.card, borderRadius: 14, borderWidth: 1.5, borderColor: theme.primary + '33', paddingHorizontal: 12 }}>
                  <MaterialCommunityIcons name="calendar" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                  <TouchableOpacity style={{ flex: 1, height: 48, justifyContent: 'center' }} onPress={() => setShowDatePicker(true)}>
                    <AppText style={{ color: date ? theme.text : theme.primary + '99', fontSize: 16 }}>{date ? date : 'Select date'}</AppText>
                  </TouchableOpacity>
                </View>
                {/* Location */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14, backgroundColor: theme.card, borderRadius: 14, borderWidth: 1.5, borderColor: theme.primary + '33', paddingHorizontal: 12 }}>
                  <MaterialCommunityIcons name="map-marker" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={{ flex: 1, color: theme.text, fontSize: 16, height: 48, fontFamily: 'SFProDisplaySemibold' }}
                    placeholder="Location"
                    value={location}
                    onChangeText={setLocation}
                    placeholderTextColor={theme.primary + '99'}
                  />
                </View>
                {/* Tasks */}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18, backgroundColor: theme.card, borderRadius: 14, borderWidth: 1.5, borderColor: theme.primary + '33', paddingHorizontal: 12 }}>
                  <MaterialCommunityIcons name="clipboard-text-outline" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={{ flex: 1, color: theme.text, fontSize: 16, height: 48, fontFamily: 'SFProDisplaySemibold' }}
                    placeholder="Add a task"
                    value={taskInput}
                    onChangeText={setTaskInput}
                    placeholderTextColor={theme.primary + '99'}
                  />
                  <TouchableOpacity onPress={handleAddTask} style={{ marginLeft: 8 }}>
                    <MaterialCommunityIcons name="plus-circle" size={24} color={theme.primary} />
                  </TouchableOpacity>
                </View>
                {/* Show tasks if any */}
                {tasks.length > 0 && tasks.map((task, idx) => (
                  <AppText key={idx} style={{ color: theme.text, fontSize: 15, marginLeft: 8, marginBottom: 2 }}>• {task}</AppText>
                ))}
                {/* Action Buttons */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 28 }}>
                  <TouchableOpacity style={{ flex: 1, backgroundColor: theme.primary, borderRadius: 24, paddingVertical: 14, marginRight: 8, alignItems: 'center' }} onPress={handleAddEvent}>
                    <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Save</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity style={{ flex: 1, backgroundColor: '#d32f2f', borderRadius: 24, paddingVertical: 14, marginLeft: 8, alignItems: 'center' }} onPress={() => setModalVisible(false)}>
                    <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Cancel</AppText>
                  </TouchableOpacity>
                </View>
              </View>
              {/* Date Picker Modal  */}
              {showDatePicker && (
                <Modal
                  visible={showDatePicker}
                  transparent
                  animationType="fade"
                  onRequestClose={() => setShowDatePicker(false)}
                >
                  <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{ backgroundColor: theme.card, borderRadius: 18, padding: 24, minWidth: 320, alignItems: 'center', shadowColor: theme.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.13, shadowRadius: 12, elevation: 8 }}>
                      <TouchableOpacity onPress={() => setShowDatePicker(false)} style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}>
                        <MaterialCommunityIcons name="close" size={24} color={theme.primary} />
                      </TouchableOpacity>
                      <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, marginBottom: 12, marginTop: 8 }}>Select Date</AppText>
                      {Platform.OS === 'ios' ? (
                        <DateTimePicker
                          value={date ? new Date(date) : new Date()}
                          mode="date"
                          display="spinner"
                          onChange={(event, selectedDate) => {
                            setShowDatePicker(false);
                            if (selectedDate) {
                              const d = new Date(selectedDate);
                              const formatted = d.toISOString().slice(0, 10);
                              setDate(formatted);
                            }
                          }}
                          minimumDate={new Date(2020, 0, 1)}
                          maximumDate={new Date(2100, 11, 31)}
                          themeVariant={isDark ? 'dark' : 'light'}
                          textColor={theme.text}
                          style={{ backgroundColor: theme.card }}
                        />
                      ) : (
                        <Calendar
                          current={date || undefined}
                          onDayPress={day => {
                            setDate(day.dateString);
                            setShowDatePicker(false);
                          }}
                          markedDates={date ? { [date]: { selected: true, selectedColor: theme.primary } } : {}}
                          theme={{
                            backgroundColor: theme.card,
                            calendarBackground: theme.card,
                            textSectionTitleColor: theme.primary,
                            selectedDayBackgroundColor: theme.primary,
                            selectedDayTextColor: theme.card,
                            todayTextColor: theme.secondary,
                            dayTextColor: theme.text,
                            textDisabledColor: theme.primary + '55',
                            monthTextColor: theme.primary,
                            arrowColor: theme.primary,
                            textDayFontWeight: 'bold',
                            textMonthFontWeight: 'bold',
                            textDayHeaderFontWeight: 'bold',
                            textDayFontSize: 16,
                            textMonthFontSize: 18,
                            textDayHeaderFontSize: 14,
                          }}
                          style={{ borderRadius: 12, width: 320, marginBottom: 12 }}
                        />
                      )}
                      <TouchableOpacity
                        style={{ marginTop: 18, backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 32 }}
                        onPress={() => setShowDatePicker(false)}
                      >
                        <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Done</AppText>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Modal>
              )}
            </View>
          </View>
        </Modal>
        {/* Edit Event Modal */}
        <Modal
          visible={editModalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.18)' }}>
            <LinearGradient
              colors={[theme.primary, theme.secondary]}
              style={{ width: '90%', borderRadius: 28, alignItems: 'center', paddingTop: 0, paddingBottom: 0 }}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              {/* Top Icon - move inside modal card for proper clipping */}
              <View
                style={[
                  styles.modalContent,
                  {
                    backgroundColor: theme.card,
                    shadowColor: theme.primary,
                    alignItems: 'center',
                  },
                ]}
              >
                <View style={{ alignItems: 'center', marginTop: -48, marginBottom: 8 }}>
                  <View style={{ backgroundColor: theme.card, borderRadius: 64, width: 128, height: 128, alignItems: 'center', justifyContent: 'center', elevation: 8, borderWidth: 2, borderColor: theme.primary }}>
                    <LottieView
                      source={require('../assets/UPDATE.json')}
                      autoPlay
                      loop
                      style={{ width: 110, height: 110, backgroundColor: 'transparent' }}
                    />
                  </View>
                </View>
                {/* Header */}
                <TouchableOpacity onPress={() => setEditModalVisible(false)} style={{ position: 'absolute', left: 18, top: 18, zIndex: 2 }}>
                  <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
                </TouchableOpacity>
                <MaterialCommunityIcons name="pencil" size={36} color={theme.primary} style={{ marginBottom: 4 }} />
                <AppText style={{ fontWeight: 'bold', fontSize: 22, color: theme.primary, textAlign: 'center', marginBottom: 2 }}>Edit Event</AppText>
                <AppText style={{ color: theme.secondary, fontSize: 15, marginBottom: 18 }}>Update your event details</AppText>
                {/* Form Fields */}
                <View style={{ width: '88%' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 14, marginBottom: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.primary + '22' }}>
                    <MaterialCommunityIcons name="format-title" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                    <TextInput
                      style={{ flex: 1, height: 48, color: theme.text, fontSize: 16, backgroundColor: theme.card, fontFamily: 'SFProDisplaySemibold' }}
                      placeholder="Event Title"
                      value={title}
                      onChangeText={setTitle}
                      placeholderTextColor={theme.primary + '99'}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 14, marginBottom: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.primary + '22' }}>
                    <MaterialCommunityIcons name="text-box-outline" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                    <TextInput
                      style={{ flex: 1, height: 48, color: theme.text, fontSize: 16, backgroundColor: theme.card, fontFamily: 'SFProDisplaySemibold' }}
                      placeholder="Description"
                      value={description}
                      onChangeText={setDescription}
                      placeholderTextColor={theme.primary + '99'}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 14, marginBottom: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.primary + '22' }}>
                    <MaterialCommunityIcons name="calendar" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                    <TouchableOpacity style={{ flex: 1, height: 48, justifyContent: 'center' }} onPress={() => setShowDatePicker(true)}>
                      <AppText style={{ color: date ? theme.text : theme.primary + '99', fontSize: 16 }}>{date ? date : 'Select date'}</AppText>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 14, marginBottom: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.primary + '22' }}>
                    <MaterialCommunityIcons name="map-marker" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                    <TextInput
                      style={{ flex: 1, height: 48, color: theme.text, fontSize: 16, backgroundColor: theme.card, fontFamily: 'SFProDisplaySemibold' }}
                      placeholder="Location"
                      value={location}
                      onChangeText={setLocation}
                      placeholderTextColor={theme.primary + '99'}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 14, marginBottom: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.primary + '22' }}>
                    <MaterialCommunityIcons name="note-text-outline" size={22} color={theme.primary} style={{ marginRight: 8 }} />
                    <TextInput
                      style={{ flex: 1, height: 48, color: theme.text, fontSize: 16, backgroundColor: theme.card, fontFamily: 'SFProDisplaySemibold' }}
                      placeholder="Notes (optional)"
                      value={notes}
                      onChangeText={setNotes}
                      placeholderTextColor={theme.primary + '99'}
                    />
                  </View>
                </View>
                {/* Event Image Picker for Edit */}
                <TouchableOpacity style={{ alignItems: 'center', marginBottom: 18 }} onPress={pickImage} activeOpacity={0.7}>
                  {image ? (
                    <Image source={getImageSource(image)} style={{ width: 120, height: 90, borderRadius: 14, marginBottom: 6, borderWidth: 2, borderColor: theme.primary, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 8 }} />
                  ) : (
                    <MaterialCommunityIcons name="image-plus" size={40} color={theme.secondary} style={{ marginBottom: 6 }} />
                  )}
                  <AppText style={{ color: theme.primary, fontSize: 16, fontWeight: 'bold' }}>{image ? 'Change Event Image' : 'Pick Event Image'}</AppText>
                </TouchableOpacity>
                {/* Date Picker Modal */}
                {showDatePicker && (
                  <Modal
                    visible={showDatePicker}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowDatePicker(false)}
                  >
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' }}>
                      <View style={{ backgroundColor: theme.card, borderRadius: 18, padding: 24, minWidth: 320, alignItems: 'center', shadowColor: theme.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.13, shadowRadius: 12, elevation: 8 }}>
                        <TouchableOpacity onPress={() => setShowDatePicker(false)} style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}>
                          <MaterialCommunityIcons name="close" size={24} color={theme.primary} />
                        </TouchableOpacity>
                        <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, marginBottom: 12, marginTop: 8 }}>Select Date</AppText>
                        {Platform.OS === 'ios' ? (
                          <DateTimePicker
                            value={date ? new Date(date) : new Date()}
                            mode="date"
                            display="spinner"
                            onChange={(event, selectedDate) => {
                              setShowDatePicker(false);
                              if (selectedDate) {
                                const d = new Date(selectedDate);
                                const formatted = d.toISOString().slice(0, 10);
                                setDate(formatted);
                              }
                            }}
                            minimumDate={new Date(2020, 0, 1)}
                            maximumDate={new Date(2100, 11, 31)}
                            themeVariant={isDark ? 'dark' : 'light'}
                            textColor={theme.text}
                            style={{ backgroundColor: theme.card }}
                          />
                        ) : (
                          <Calendar
                            current={date || undefined}
                            onDayPress={day => {
                              setDate(day.dateString);
                              setShowDatePicker(false);
                            }}
                            markedDates={date ? { [date]: { selected: true, selectedColor: theme.primary } } : {}}
                            theme={{
                              backgroundColor: theme.card,
                              calendarBackground: theme.card,
                              textSectionTitleColor: theme.primary,
                              selectedDayBackgroundColor: theme.primary,
                              selectedDayTextColor: theme.card,
                              todayTextColor: theme.secondary,
                              dayTextColor: theme.text,
                              textDisabledColor: theme.primary + '55',
                              monthTextColor: theme.primary,
                              arrowColor: theme.primary,
                              textDayFontWeight: 'bold',
                              textMonthFontWeight: 'bold',
                              textDayHeaderFontWeight: 'bold',
                              textDayFontSize: 16,
                              textMonthFontSize: 18,
                              textDayHeaderFontSize: 14,
                            }}
                            style={{ borderRadius: 12, width: 320, marginBottom: 12 }}
                          />
                        )}
                        <TouchableOpacity
                          style={{ marginTop: 18, backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 32 }}
                          onPress={() => setShowDatePicker(false)}
                        >
                          <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Done</AppText>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </Modal>
                )}
                {/* Buttons */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '88%', marginTop: 18 }}>
                  <TouchableOpacity style={{ flex: 1, backgroundColor: theme.primary, borderRadius: 22, paddingVertical: 14, marginRight: 8, alignItems: 'center' }} onPress={handleUpdateEvent}>
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Save</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity style={{ flex: 1, backgroundColor: '#d32f2f', borderRadius: 22, paddingVertical: 14, marginLeft: 8, alignItems: 'center' }} onPress={() => setEditModalVisible(false)}>
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Cancel</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </LinearGradient>
          </View>
        </Modal>
        {/* Delete Confirmation Modal */}
        <DeleteConfirmationModal
          visible={deleteConfirmVisible}
          onDelete={confirmDeleteEvent}
          onCancel={() => { setDeleteConfirmVisible(false); setEventToDelete(null); }}
          title="Delete Event"
          warningText="Are you sure you want to delete this event? This action cannot be undone."
          deleteText="Delete"
          cancelText="Cancel"
          isDarkMode={isDark}
        />
        {/* Reject Confirmation Modal */}
        <DeleteConfirmationModal
          visible={rejectConfirmVisible}
          onDelete={confirmRejectEvent}
          onCancel={() => { setRejectConfirmVisible(false); setEventToReject(null); }}
          title="Reject Event"
          warningText="Are you sure you want to reject this event? The organizer will be notified."
          deleteText="Reject"
          cancelText="Cancel"
          isDarkMode={isDark}
        />
        {/* Event Detail Modal Overlay */}
        {detailModalEvent && (
          <Modal
            visible={!!detailModalEvent}
            transparent
            animationType="fade"
            onRequestClose={() => setDetailModalEvent(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
              <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 24, width: '92%', alignSelf: 'center', elevation: 8 }}>
                {/* Event image */}
                {detailModalEvent.image_url && (
                  <Image source={getImageSource(detailModalEvent.image_url)} style={{ width: '100%', height: 180, borderRadius: 14, marginBottom: 12, borderWidth: 2, borderColor: theme.primary }} resizeMode="cover" />
                )}
                <AppText style={{ fontWeight: 'bold', fontSize: 24, color: theme.primary, marginBottom: 6, textAlign: 'center' }}>{detailModalEvent.title}</AppText>
                <AppText style={{ color: theme.secondary, fontSize: 15, marginBottom: 12, textAlign: 'center' }}>{detailModalEvent.date} • {detailModalEvent.location}</AppText>
                <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 6, alignSelf: 'flex-start' }}>Description</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10, alignSelf: 'flex-start' }}>{detailModalEvent.description}</AppText>
                <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4, alignSelf: 'flex-start' }}>Notes</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10, alignSelf: 'flex-start' }}>{detailModalEvent.notes || 'No notes.'}</AppText>
                <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4, alignSelf: 'flex-start' }}>Author</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 16, alignSelf: 'flex-start' }}>{detailModalEvent.created_by_username || 'Unknown Author'}</AppText>
                {/* Button row: show Update/Delete for author, Accept/Reject for others */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {detailModalEvent.created_by === userId ? (
                    <>
                      <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.primary, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 24, elevation: 2 }} onPress={() => { handleEditEvent(detailModalEvent); setDetailModalEvent(null); }}>
                        <MaterialCommunityIcons name="pencil" size={20} color={theme.card} />
                        <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 18, marginLeft: 8 }}>Update</AppText>
                      </TouchableOpacity>
                      <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#d32f2f', borderRadius: 22, paddingVertical: 14, paddingHorizontal: 24, elevation: 2 }} onPress={() => { handleDeleteEvent(detailModalEvent); setDetailModalEvent(null); }}>
                        <MaterialCommunityIcons name="delete" size={20} color={theme.card} />
                        <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 18, marginLeft: 8 }}>Delete</AppText>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.primary, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 24, elevation: 2 }} onPress={() => { handleAcceptEvent(detailModalEvent); setDetailModalEvent(null); }}>
                        <MaterialCommunityIcons name="check" size={20} color={theme.card} />
                        <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 18, marginLeft: 8 }}>Accept</AppText>
                      </TouchableOpacity>
                      <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#d32f2f', borderRadius: 22, paddingVertical: 14, paddingHorizontal: 24, elevation: 2 }} onPress={() => { handleRejectEventModal(detailModalEvent); setDetailModalEvent(null); }}>
                        <MaterialCommunityIcons name="close" size={20} color={theme.card} />
                        <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 18, marginLeft: 8 }}>Reject</AppText>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
                {/* Share to Forum button for non-owners */}
                {detailModalEvent.created_by !== userId && (
                  <TouchableOpacity style={{ marginTop: 18, backgroundColor: theme.secondary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, alignItems: 'center', alignSelf: 'center', elevation: 2 }} onPress={() => { handleShareToForum(detailModalEvent); }}>
                    <MaterialCommunityIcons name="share-variant" size={20} color={theme.card} />
                    <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16, marginLeft: 8 }}>Share to Forum</AppText>
                  </TouchableOpacity>
                )}
                {/* Close button */}
                <TouchableOpacity style={{ position: 'absolute', top: 18, right: 18, backgroundColor: theme.primary, borderRadius: 18, padding: 6 }} onPress={() => setDetailModalEvent(null)}>
                  <MaterialCommunityIcons name="close" size={20} color={theme.card} />
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        )}
      </ImageBackground>
    </KeyboardAvoidingView>
  );
};

// Move styles object here, after the component
const styles = StyleSheet.create({
  eventCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    width: '100%',
    alignSelf: 'stretch',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    borderWidth: 1,
    // borderColor moved to inline style using theme.primary
    // backgroundColor moved to inline style using theme.card
  },
  eventTitle: {
    fontWeight: 'bold',
    fontSize: 18,
    marginBottom: 4,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  eventMetaText: {
    fontSize: 13,
    marginLeft: 4,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    marginLeft: 12,
    letterSpacing: 1,
  },
  sendButton: {
    padding: 8,
    borderRadius: 20,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  searchBar: {
    flex: 1,
    height: 36,
    fontSize: 15,
    marginLeft: 8,
  },
  listContent: {
    paddingBottom: 120,
    paddingHorizontal: 0,
  },
  eventAuthor: {
    fontWeight: 'bold',
    fontSize: 14,
    marginLeft: 6,
    marginRight: 8,
    opacity: 0.85,
  },
  inputContainer: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 6,
  },
  input: {
    flex: 1,
    minWidth: 120,
    height: 38,
    borderWidth: 1,
    borderRadius: 12, // more rounded
    paddingHorizontal: 12,
    marginRight: 6,
    marginBottom: 6,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  addButton: {
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 0,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 0,
    marginBottom: 6,
    flexDirection: 'row',
    flex: 1,
    minWidth: 0,
  },
  rejectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 0,
    flex: 1,
    minWidth: 0,
    marginLeft: 8,
  },
  detailedCard: {
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    marginBottom: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 0,
  },
  acceptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 18,
    marginRight: 8,
  },
  acceptText: {
    fontWeight: 'bold',
    marginLeft: 8,
    fontSize: 15,
  },
  rejectText: {
    fontWeight: 'bold',
    marginLeft: 8,
    fontSize: 15,
  },
  imagePicker: {
    alignItems: 'center',
    marginBottom: 12,
  },
  imagePickerText: {
    fontSize: 15,
    marginTop: 4,
    marginBottom: 8,
  },
  imagePreview: {
    width: 120,
    height: 90,
    borderRadius: 10,
    marginBottom: 4,
  },
  tasksContainer: {
    marginTop: 10,
    marginBottom: 8,
  },
  tasksLabel: {
    fontWeight: 'bold',
    marginBottom: 4,
  },
  tasksInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  taskItem: {
    fontSize: 15,
    marginLeft: 8,
    marginBottom: 2,
  },
   modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 28,
    width: '100%',
    marginTop: -36,
    paddingTop: 32,
    paddingBottom: 24,
    alignItems: 'center',
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 8,
  },
});

export default EventsScreen;
