import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform, TextInput, Modal, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect, NavigationProp } from '@react-navigation/native';
import { supabase } from '../supabaseClient';
import { useTheme } from '../ThemeContext';
import { useBadgeContext } from './BadgeContext';
import LottieView from 'lottie-react-native';

type RootStackParamList = {
  // Add your screen names and params here, e.g.:
  NotificationScreen: { refreshBadges?: number } | undefined;
  // ...other screens
};

const NotificationScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList, 'NotificationScreen'>>();
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<any | null>(null);
const [selectedNotificationDetails, setSelectedNotificationDetails] = useState<any | null>(null);
const { refreshBadges, markAllGeneralNotificationsAsRead } = useBadgeContext();

  useEffect(() => {
    async function fetchUserAndNotifications() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        // Fetch notifications with join to forum_messages and users
        let data = null;
        let error = null;
        try {
          const res = await supabase
            .from('notifications')
            .select(`*,
              event:events!event_id (
                id, title, description, date, location, image_url, notes, created_by, created_by_username
              ),
              post:forum_messages!fk_message (
                id, message, created_at, user_id, username
              ),
              comment:comments!comment_id (
                id, body, created_by, created_by_username
              ),
              author:users!author_id (
                id, name
              )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
          data = res.data;
          error = res.error;
          // Debug: log full response
          console.log('Supabase notifications FULL response:', JSON.stringify(res, null, 2));
          if (error && error.message && error.message.includes('relationship')) {
            // Fallback: fetch without join
            const fallback = await supabase
              .from('notifications')
              .select('*')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false });
            data = fallback.data;
            error = fallback.error;
          }
        } catch (e) {
          error = e;
        }
        console.log('Supabase notifications data:', data, 'error:', error); // <-- Debug log
        if (!error && data) setNotifications(data);
      }
      setLoading(false);
    }
    fetchUserAndNotifications();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      async function fetchUserAndNotifications() {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setUserId(user.id);
          let data = null;
          let error = null;
          try {
            const res = await supabase
              .from('notifications')
              .select(`*,
                event:events!event_id (
                  id, title, description, date, location, image_url, notes, created_by, created_by_username
                ),
                post:forum_messages!fk_message (
                  id, message, created_at, user_id, username
                ),
                comment:comments!comment_id (
                  id, body, created_by, created_by_username
                ),
                author:users!author_id (
                  id, name
                )
              `)
              .eq('user_id', user.id)
              .order('created_at', { ascending: false });
            data = res.data;
            error = res.error;
            if (error && error.message && error.message.includes('relationship')) {
              const fallback = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });
              data = fallback.data;
              error = fallback.error;
            }
          } catch (e) {
            error = e;
          }
          if (!error && data) setNotifications(data);
        }
        setLoading(false);
      }
      fetchUserAndNotifications();
    }, [])
  );

  // Mark all general notifications as read when opening NotificationScreen
  useEffect(() => {
    markAllGeneralNotificationsAsRead();
  }, []);

  // Filter notifications by search
  const filteredNotifications = notifications.filter(n => {
    // Use joined data for search
    const eventTitle = n.event?.title || '';
    const postTitle = n.post?.title || '';
    const authorName = n.user?.name || '';
    return (
      (n.title?.toLowerCase().includes(search.toLowerCase()) ||
      n.body?.toLowerCase().includes(search.toLowerCase()) ||
      eventTitle.toLowerCase().includes(search.toLowerCase()) ||
      postTitle.toLowerCase().includes(search.toLowerCase()) ||
      authorName.toLowerCase().includes(search.toLowerCase()))
    );
  });

  // Helper to get notification details
  const getNotificationDetails = (n: any) => {
    let icon = 'bell-outline';
    // Fix: Use all possible fields for author name
    let author =
      n.event?.creator?.name ||
      n.event?.created_by_username ||
      n.event?.created_by ||
      n.post?.author?.name ||
      n.post?.created_by_username ||
      n.post?.created_by ||
      n.comment?.author?.name ||
      n.comment?.created_by_username ||
      n.comment?.created_by ||
      n.author?.name ||
      n.author_name ||
      n.user_name ||
      'Unknown';
    let mainText = '';
    let subText = '';
    let imageUrl = null;
    let eventTitle = n.event?.title || '';
    let eventDescription = n.event?.description || '';
    let eventDate = n.event?.date ? new Date(n.event.date).toLocaleString() : '';
    let eventLocation = n.event?.location || '';
    let eventNotes = n.event?.notes || '';
    if (n.type === 'event' && n.event) {
      icon = 'calendar';
      mainText = `${author} posted a new event: ${eventTitle}`;
      subText = eventDescription;
      imageUrl = n.event.image_url || null;
    } else if (n.type === 'post' && n.post) {
      icon = 'forum-outline';
      mainText = `${author} posted in the forum: ${n.post.title || ''}`;
      subText = n.post.body || '';
    } else if (n.type === 'comment' && n.comment) {
      icon = 'comment-outline';
      mainText = `${author} commented: ${n.comment.body ? n.comment.body.slice(0, 40) + (n.comment.body.length > 40 ? '...' : '') : ''}`;
      subText = '';
    } else if (n.type === 'message') {
      icon = 'message-text-outline';
      mainText = `${author} sent you a message`;
      subText = n.message?.content || n.body || '';
    } else {
      mainText = n.body || n.title || '';
    }
    return { icon, author, mainText, subText, imageUrl, eventTitle, eventDescription, eventDate, eventLocation, eventNotes };
  };

  // Debug: log notification data when modal opens
  useEffect(() => {
    if (selectedNotification) {
      console.log('Selected notification:', selectedNotification);
    }
  }, [selectedNotification]);

  // Notify Dashboard to refresh badges when notifications are read/cleared
  const notifyDashboardToRefresh = () => {
    navigation.setParams && navigation.setParams({ refreshBadges: Date.now() });
  };

  // Handler to mark notification as read and open modal
  const handlePressNotification = async (n: any) => {
    if (!n.is_read) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', n.id);
      setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
      notifyDashboardToRefresh();
    }
    setSelectedNotification(n);
    // Fetch event/post/comment details
    let details: { event?: any; post?: any; comment?: any } = {};
    if (n.event_id) {
      const { data } = await supabase
        .from('events')
        .select('*')
        .eq('id', n.event_id)
        .single();
      if (data) details.event = data;
    }
    if (n.post_id) {
      const { data } = await supabase
        .from('posts')
        .select('*')
        .eq('id', n.post_id)
        .single();
      if (data) details.post = data;
    }
    if (n.comment_id) {
      const { data } = await supabase
        .from('forum_comments')
        .select('*')
        .eq('id', n.comment_id)
        .single();
      if (data) details.comment = data;
    }
    setSelectedNotificationDetails(details);
  };


  // Add clear notifications handler
  const clearNotifications = async () => {
    if (!userId) return;
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('user_id', userId);
      if (!error) {
        setNotifications([]);
        notifyDashboardToRefresh();
      } else {
        alert('Failed to clear notifications: ' + (error.message || 'Unknown error.'));
      }
    } catch (e: any) {
      alert('Failed to clear notifications: ' + (e.message || 'Unknown error.'));
    }
  };

  return (
    <LinearGradient colors={[theme.primary, theme.secondary + '22']} style={styles.gradient}>
      {/* Topbar with rizza.jpg background, dark overlay, rounded corners, header content above */}
      <View style={{ position: 'relative', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, marginBottom: -28 }}>
        <Image
          source={require('../assets/rizza.jpg')}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, zIndex: 0 }}
          resizeMode="cover"
        />
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: '#000', // Make overlay fully solid black
            opacity: 0, 
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
            zIndex: 1,
          }}
        />
        <View style={{ paddingTop: Platform.OS === 'android' ? 38 : 48, paddingBottom: 64, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, position: 'relative', zIndex: 2, shadowColor: theme.primary, shadowOpacity: 0.12, shadowRadius: 10, elevation: 8 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', left: 18, top: Platform.OS === 'android' ? 38 : 48, backgroundColor: '#ffffff22', borderRadius: 20, padding: 4, zIndex: 3 }}>
            <MaterialCommunityIcons name="arrow-left" size={28} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowSearch(s => !s)} style={{ position: 'absolute', right: 18, top: Platform.OS === 'android' ? 38 : 48, backgroundColor: '#ffffff22', borderRadius: 20, padding: 6, zIndex: 3 }}>
            <MaterialCommunityIcons name="magnify" size={26} color="#fff" />
          </TouchableOpacity>
          <LottieView
            source={require('../assets/bell.json')}
            autoPlay
            loop
            style={{ width: 90, height: 90, backgroundColor: 'transparent', marginBottom: 8 }}
          />
          <Text style={[styles.headerTitle, { color: '#fff', marginTop: 0, textAlign: 'center' }]}>Notifications</Text>
        </View>
      </View>
      {/* Search bar */}
      {showSearch && (
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.card,
          borderRadius: 14,
          marginHorizontal: 0,
          marginTop: 18,
          marginBottom: 12,
          paddingHorizontal: 10,
          paddingVertical: 4,
          shadowColor: theme.primary,
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.06,
          shadowRadius: 3,
          elevation: 2,
          width: '85%', // Make container longern
          alignSelf: 'center', // Center horizontally
        }}>
          <MaterialCommunityIcons name="magnify" size={22} color={theme.primary} />
          <TextInput
            style={{
              flex: 1,
              height: 44, // Increased height
              fontSize: 16, // Larger font
              marginLeft: 8,
              color: theme.text,
              backgroundColor: isDark ? theme.card : '#fff',
              borderRadius: 12,
              paddingHorizontal: 14, // More padding
              borderWidth: 1,
              borderColor: theme.primary,
              minWidth: 0,
            }}
            placeholder="Search notifications..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor={theme.primary + '99'}
            autoFocus
          />
        </View>
      )}
      {/* White rounded container for notification list - move down so it doesn't join topbar */}
      <View style={{
        flex: 1,
        backgroundColor: theme.mode === 'dark' ? theme.background : '#fff',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        marginTop: 30, // Increased margin to visually separate from topbar
        paddingTop: showSearch ? 0 : 18,
      }}>
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {loading ? (
            <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 40 }} />
          ) : filteredNotifications.length === 0 ? (
            <Text style={{ color: theme.text + '99', textAlign: 'center', marginTop: 40, fontSize: 17 }}>No notifications yet.</Text>
          ) : filteredNotifications.map(n => {
            // Debug: log each notification object
            console.log('Notification card data:', n);
            const { icon, author, mainText, subText, imageUrl, eventTitle, eventDescription, eventDate, eventLocation } = getNotificationDetails(n);
            return (
              <TouchableOpacity key={n.id} activeOpacity={0.85} onPress={() => handlePressNotification(n)}>
                <View style={[
                  styles.card,
                  { backgroundColor: theme.mode === 'dark' ? theme.card : '#fff', borderColor: n.is_read ? theme.primary + '22' : theme.secondary, shadowColor: theme.primary, borderWidth: n.is_read ? 1 : 2 },
                ]}>
                  {/* Avatar or icon */}
                  <View style={{ alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                    <View style={{ backgroundColor: theme.primary + '22', borderRadius: 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <MaterialCommunityIcons name={icon as any} size={26} color={theme.primary} />
                    </View>
                    {!n.is_read && (
                      <View style={{ position: 'absolute', top: -4, right: -4, width: 14, height: 14, borderRadius: 7, backgroundColor: theme.secondary, borderWidth: 2, borderColor: theme.card }} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    {/* Event details for event notifications */}
                    {n.type === 'event' && n.event ? (
                      <>
                        <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 2 }}>{eventTitle}</Text>
                        <Text style={{ color: theme.text, fontSize: 15, marginBottom: 2 }}>{eventDescription}</Text>
                        {eventDate ? <Text style={{ color: theme.text + 'CC', fontSize: 14, marginBottom: 2 }}>Date: {eventDate}</Text> : null}
                        {eventLocation ? <Text style={{ color: theme.text + 'CC', fontSize: 14, marginBottom: 2 }}>Location: {eventLocation}</Text> : null}
                        <Text style={{ color: theme.text + '99', fontSize: 13, marginBottom: 2 }}>By: {author}</Text>
                        {imageUrl && (
                          <Image source={{ uri: imageUrl }} style={{ width: '100%', height: 120, borderRadius: 12, marginTop: 6, marginBottom: 4 }} resizeMode="cover" />
                        )}
                      </>
                    ) : (
                      <>
                        <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 2 }}>{mainText}</Text>
                        {subText ? <Text style={{ color: theme.text, fontSize: 15, marginBottom: 2 }}>{subText}</Text> : null}
                      </>
                    )}
                    <Text style={{ color: theme.text + '99', fontSize: 13, marginTop: 2 }}>{new Date(n.created_at).toLocaleString()}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
          {/* Clear Notifications Button */}
          {!loading && filteredNotifications.length > 0 && (
            <TouchableOpacity
              style={{
                marginTop: 18,
                marginBottom: 32,
                alignSelf: 'center',
                backgroundColor: theme.primary,
                borderRadius: 22,
                paddingVertical: 14,
                paddingHorizontal: 38,
                elevation: 3,
                shadowColor: theme.primary,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.13,
                shadowRadius: 8,
              }}
              onPress={clearNotifications}
            >
              <Text style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Clear Notifications</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
      {/* Notification Details Modal */}
      <Modal
        visible={!!selectedNotification}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedNotification(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.18)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 28, minWidth: 320, maxWidth: 400, alignItems: 'center', shadowColor: theme.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.13, shadowRadius: 12, elevation: 8 }}>
            <TouchableOpacity onPress={() => setSelectedNotification(null)} style={{ position: 'absolute', top: 16, right: 16, zIndex: 2 }}>
              <MaterialCommunityIcons name="close" size={28} color={theme.primary} />
            </TouchableOpacity>
            {/* Debug: log selected notification object */}
            {selectedNotification && console.log('Notification modal data:', selectedNotification)}
            {/* Unified modal body for all types */}
            {selectedNotification && (() => {
  // Debug: show details and imageUrl
  if (__DEV__) {
    console.log('Fetched event:', selectedNotificationDetails?.event);
    console.log('Fetched post:', selectedNotificationDetails?.post);
    console.log('Fetched comment:', selectedNotificationDetails?.comment);
  }

  // Use fetched details if available, fallback to notification
  const n = selectedNotification;
  const d = selectedNotificationDetails || {};
  const event = d.event || {};
  const post = d.post || {};
  const comment = d.comment || {};
  const author =
    event.created_by_username || event.created_by ||
    post.created_by_username || post.created_by ||
    comment.username || comment.created_by ||
    n.author_name || n.user_name || 'Unknown';
  const title = event.title || post.title || n.title || '';
  const body = event.description || post.body || comment.comment || n.body || '';
  const date = event.date || n.created_at;
  const location = event.location;
  const notes = event.notes;
  // Always use event.image_url for events, fallback for others
  let imageUrl = null;
  if (event && event.image_url) {
    imageUrl = event.image_url;
  } else if (post && post.image_url) {
    imageUrl = post.image_url;
  } else if (comment && comment.image_url) {
    imageUrl = comment.image_url;
  } else if (n.image_url) {
    imageUrl = n.image_url;
  }
  const showLocation = !!location;
  const showNotes = !!notes;
  return (
    <>
      {/* Title */}
      <Text style={{ fontWeight: 'bold', fontSize: 22, color: theme.primary, textAlign: 'center', marginBottom: 8 }}>{title}</Text>
      {/* Body/Description */}
      {body ? (
        <Text style={{ color: theme.text, fontSize: 16, textAlign: 'center', marginBottom: 8 }}>{body}</Text>
      ) : null}
      {/* Date */}
      {date ? (
        <Text style={{ color: theme.text + 'CC', fontSize: 15, marginBottom: 4 }}>Date: {new Date(date).toLocaleString()}</Text>
      ) : null}
      {/* Location */}
      {showLocation ? (
        <Text style={{ color: theme.text + 'CC', fontSize: 15, marginBottom: 4 }}>Location: {location}</Text>
      ) : null}
      {/* Notes */}
      {showNotes ? (
        <>
          <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginTop: 8, marginBottom: 2 }}>Notes</Text>
          <Text style={{ color: theme.text, fontSize: 15, marginBottom: 8 }}>{notes}</Text>
        </>
      ) : null}
      {/* Author */}
      <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginTop: 8, marginBottom: 2 }}>Author</Text>
      <Text style={{ color: theme.text, fontSize: 15, marginBottom: 8 }}>{author}</Text>
      {/* Image (if available) */}
      {imageUrl ? (
        <>
          <Text style={{ fontSize: 10, color: 'red', marginBottom: 2 }}>Image URL: {imageUrl}</Text>
          <Image source={{ uri: imageUrl }} style={{ width: 240, height: 160, borderRadius: 14, marginBottom: 10 }} resizeMode="cover" />
        </>
      ) : (
        <Text style={{ fontSize: 10, color: 'red', marginBottom: 2 }}>No image URL found</Text>
      )}
      {/* Created at (always show at bottom) */}
      <Text style={{ color: theme.text + '99', fontSize: 14, marginTop: 8 }}>{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</Text>
    </>
  );
})()}

          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#388e3c',
    paddingTop: Platform.OS === 'android' ? 38 : 48,
    paddingBottom: 18,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 8,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    marginLeft: 12,
    letterSpacing: 1,
  },
  list: {
    padding: 18,
    paddingBottom: 80,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#388e3c22',
  },
});

export default NotificationScreen;
