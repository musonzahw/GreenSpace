import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Modal, Image, ImageBackground, ScrollView, FlatList, StyleSheet, ActivityIndicator, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, RouteProp, useRoute } from '@react-navigation/native';
import { supabase } from '../supabaseClient';
import { sharedStyles } from '../sharedStyles';
import FloatingThemeToggle from '../FloatingThemeToggle';
import { useTheme } from '../ThemeContext';
import DateTimeDisplay from '../components/DateTimeDisplay';
import { useBadgeContext } from './BadgeContext';
import axios from 'axios';
import LottieView from 'lottie-react-native';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';
import AppText from '../components/AppText';


const environmentalQuotes = [
  "The Earth is what we all have in common. – Wendell Berry",
  "Never doubt that a small group of thoughtful, committed citizens can change the world. – Margaret Mead",
  "The environment is where we all meet. – Lady Bird Johnson",
  "He who plants a tree plants hope. – Lucy Larcom",
  "We won’t have a society if we destroy the environment. – Margaret Mead",
  "What we save, saves us. – David Brower",
  "The greatest threat to our planet is the belief that someone else will save it. – Robert Swan",
  "Nature does not hurry, yet everything is accomplished. – Lao Tzu",
  "In every walk with nature one receives far more than he seeks. – John Muir",
  "Take care of the earth and she will take care of you. – Unknown"
];

// Utility: get color from string (for avatar background)
function stringToColor(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  let color = '#';
  for (let i = 0; i < 3; i++) {
    const value = (hash >> (i * 8)) & 0xff;
    color += ('00' + value.toString(16)).slice(-2);
  }
  return color;
}

interface ForumMessage {
  id: string;
  user_id: string;
  username: string;
  message: string;
  created_at: string;
  // avatarUrl?: string; // Not used, fallback to initials always
}

interface ForumComment {
  id: string;
  message_id: string;
  user_id: string;
  username: string;
  comment: string;
  created_at: string;
}

type ForumScreenRouteParams = {
  eventDetails?: {
    title?: string;
    description?: string;
    date?: string;
    location?: string;
    image_url?: string;
  };
  prefillType?: string;
  prefillContent?: {
    title?: string;
    description?: string;
    date?: string;
    location?: string;
    image_url?: string;
    notes?: string;
    author?: string;
  };
};

const BACKEND_URL = 'http://172.27.6.229:8000';

const ForumScreen: React.FC = () => {
  const route = useRoute<RouteProp<Record<string, any>, string>>();
  const scan = route.params?.scan;
  // Support both legacy eventDetails and new prefillType/prefillContent
  const eventPrefill = (route.params as ForumScreenRouteParams)?.eventDetails;
  const prefillType = (route.params as ForumScreenRouteParams)?.prefillType;
  const prefillContent = (route.params as ForumScreenRouteParams)?.prefillContent;

  // prefill function is available when the share to forum button is pressed so this function now fetches the parameters
  const getPrefillInput = () => {
    if (scan) {
      /*prefill for scans, it makes it easier for users to share the scans they made to the forum screen*/
      let resultText = '';
      if (scan.analysis_result) {
        if (typeof scan.analysis_result === 'string') {
          try {
            const parsed = JSON.parse(scan.analysis_result);
            resultText = `Recommendation: ${parsed.recommendation || ''}\nVegetation: ${parsed.vegetation ?? ''}\nGreen %: ${parsed.green ?? ''}\nFertility: ${parsed.fertility ?? ''}\n${parsed.reason || ''}`;
          } catch {
            resultText = scan.analysis_result;
          }
        } else {
          resultText = `Recommendation: ${scan.analysis_result.recommendation || ''}\nVegetation: ${scan.analysis_result.vegetation ?? ''}\nGreen %: ${scan.analysis_result.green ?? ''}\nFertility: ${scan.analysis_result.fertility ?? ''}\n${scan.analysis_result.reason || ''}`;
        }
      }
      return (
        `${scan.notes ? 'Notes: ' + scan.notes + '\n' : ''}` +
        `${resultText ? resultText + '\n' : ''}` +
        `${scan.created_at ? 'Date: ' + scan.created_at + '\n' : ''}` +
        `${scan.image_url ? 'Image: ' + scan.image_url : ''}`
      ).trim();
    }
    //prefill function for events, it now makes it easy for users tro share events to forum screen for easier engagement
    if (prefillType === 'event' && prefillContent) {
      return `${prefillContent.title ? prefillContent.title + '\n' : ''}` +
        `${prefillContent.description ? prefillContent.description + '\n' : ''}` +
        `${prefillContent.date ? 'Date: ' + prefillContent.date + '\n' : ''}` +
        `${prefillContent.location ? 'Location: ' + prefillContent.location + '\n' : ''}` +
        `${prefillContent.notes ? 'Notes: ' + prefillContent.notes + '\n' : ''}` +
        `${prefillContent.author ? 'Author: ' + prefillContent.author + '\n' : ''}` +
        `${prefillContent.image_url ? 'Image: ' + prefillContent.image_url : ''}`.trim();
    } else if (eventPrefill) {
      // this is a failsafe measure just in case all details arent captured by the previous event prefill function, its like a legacy fallback
      return `${eventPrefill.title ? eventPrefill.title + '\n' : ''}` +
        `${eventPrefill.description ? eventPrefill.description + '\n' : ''}` +
        `${eventPrefill.date ? 'Date: ' + eventPrefill.date + '\n' : ''}` +
        `${eventPrefill.location ? 'Location: ' + eventPrefill.location + '\n' : ''}` +
        `${eventPrefill.image_url ? 'Image: ' + eventPrefill.image_url : ''}`.trim();
    }
    return '';
  };

  const [posts, setPosts] = useState<ForumMessage[]>([]);
  const [input, setInput] = useState(getPrefillInput());
  const [likedPosts, setLikedPosts] = useState<{ [id: string]: boolean }>({});
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [search, setSearch] = useState('');
  const [userInfo, setUserInfo] = useState<{ id: string; username: string } | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPost, setSelectedPost] = useState<ForumMessage | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [commenting, setCommenting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [unreadPostIds, setUnreadPostIds] = useState<string[]>([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
  // Add state for post deletion
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [showComposeSheet, setShowComposeSheet] = useState(false);
  const [editingPost, setEditingPost] = useState<ForumMessage | null>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editText, setEditText] = useState('');
  const navigation = useNavigation<any>();
  const { theme, toggleTheme, isDarkMode } = useTheme();
  const { refreshBadges, markAllForumNotificationsAsRead } = useBadgeContext();
  const isDark = theme.mode === 'dark';

  // Placeholder for comments (in a real app, fetch from a comments table)
  const [comments, setComments] = useState<{ [postId: string]: ForumComment[] }>({});

  // New state for shared event modal
  const [sharedEventModal, setSharedEventModal] = useState<{
    title?: string;
    description?: string;
    date?: string;
    location?: string;
    image_url?: string;
    notes?: string;
    author?: string;
  } | null>(null);

  const flatListRef = useRef<FlatList<any>>(null);

  // Chatbot state
  const [chatbotVisible, setChatbotVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<{from: 'user'|'bot', text: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from('forum_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        setPosts(data);
      }
    };
    fetchMessages();
  }, []);

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data, error } = await supabase
          .from('users')
          .select('id, name')
          .eq('id', user.id)
          .single();
        if (!error && data) {
          setUserInfo({ id: data.id, username: data.name || user.email });
        } else {
          setUserInfo({ id: user.id, username: user.email || 'Unknown User' });
        }
      }
    };
    fetchUser();
  }, []);

  // Fetch comments for all posts
  useEffect(() => {
    const fetchComments = async () => {
      const { data, error } = await supabase
        .from('forum_comments')
        .select('*');
      if (!error && data) {
        // Group comments by message_id
        const grouped: { [postId: string]: ForumComment[] } = {};
        data.forEach((c: ForumComment) => {
          if (!grouped[c.message_id]) grouped[c.message_id] = [];
          grouped[c.message_id].push(c);
        });
        setComments(grouped);
      }
    };
    fetchComments();
  }, [posts]);

  // Real-time updates for comments using Supabase Realtime
  useEffect(() => {
    const channel = supabase
      .channel('public:forum_comments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_comments' }, payload => {
        // Refetch comments on any insert, update, or delete
        fetchComments();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []); // <--- Only subscribe once

  // Move fetchComments to top-level so it can be reused
  const fetchComments = async () => {
    const { data, error } = await supabase
      .from('forum_comments')
      .select('*');
    if (!error && data) {
      const grouped: { [postId: string]: ForumComment[] } = {};
      data.forEach((c: ForumComment) => {
        if (!grouped[c.message_id]) grouped[c.message_id] = [];
        grouped[c.message_id].push(c);
      });
      setComments(grouped);
    }
  };

  /* handler function that fetches forum messages from the table in supabase, it fetches user id, username and the message*/
  const handlePost = async () => {
    if (!input.trim() || !userInfo) return;
    const { data, error } = await supabase
      .from('forum_messages')
      .insert([
        {
          user_id: userInfo.id,
          username: userInfo.username,
          message: input,
        }
      ])
      .select(); // Ensure data is typed as ForumMessage[]
    if (!error && data && data.length > 0) {
      setPosts([data[0], ...posts]);
      setInput('');
      if (typeof refreshBadges === 'function') await refreshBadges();
    } else if (error) {
      console.log('Forum post error:', error);
    }
  };

  // handler function for posting comments to forum posts, comments are fetched from the table in database and the user id, username, message id and comment are shown
  const handleAddComment = async () => {
    if (!selectedPost || !commentInput.trim() || !userInfo) return;
    try {
      const { data, error } = await supabase
        .from('forum_comments')
        .insert([
          {
            user_id: userInfo.id,
            username: userInfo.username,
            message_id: selectedPost.id,
            comment: commentInput,
          },
        ])
        .select();
      if (error) throw error;
      // this await function now fetches and refreshes the comments as soon as a user comments then the badge count is instantly refreshed
      await fetchComments();
      setCommentInput('');
      setCommenting(false);
      if (typeof refreshBadges === 'function') await refreshBadges();
    } catch (error) {
      console.log('Forum comment Supabase error:', error);
    }
  };

  // handler function for editing a comment
  const handleEditComment = async (commentId: string, newText: string) => {
    if (!newText.trim()) return;
    const { error } = await supabase
      .from('forum_comments')
      .update({ comment: newText })
      .eq('id', commentId);
    if (!error) {
      // comments are refreshed after editing
      const { data } = await supabase
        .from('forum_comments')
        .select('*');
      if (data) {
        const grouped: { [postId: string]: ForumComment[] } = {};
        data.forEach((c: ForumComment) => {
          if (!grouped[c.message_id]) grouped[c.message_id] = [];
          grouped[c.message_id].push(c);
        });
        setComments(grouped);
      }
    }
  };

  // handler function for editing a post
  const handleEditPost = async () => {
    if (!editingPost || !editText.trim()) return;
    
    const { error } = await supabase
      .from('forum_messages')
      .update({ message: editText })
      .eq('id', editingPost.id);
      
    if (!error) {
      // Update the posts list with the edited post
      setPosts(posts.map(post => 
        post.id === editingPost.id ? { ...post, message: editText } : post
      ));
      setEditModalVisible(false);
      setEditingPost(null);
      setEditText('');
    }
  };

  // handlerfunction for deleting a comment
  const handleDeleteComment = async (commentId: string) => {
    const { error } = await supabase
      .from('forum_comments')
      .delete()
      .eq('id', commentId);
    if (!error) {

      //  comments are refetched after  after deleting
      const { data } = await supabase
        .from('forum_comments')
        .select('*');
      if (data) {
        const grouped: { [postId: string]: ForumComment[] } = {};
        data.forEach((c: ForumComment) => {
          if (!grouped[c.message_id]) grouped[c.message_id] = [];
          grouped[c.message_id].push(c);
        });
        setComments(grouped);
      }
    }
  };

  // handler function for deleting a forum post alogside its comments
  const handleDeletePost = async (postId: string) => {
    setIsDeletingPost(true);
    // comments are deleted first
    await supabase.from('forum_comments').delete().eq('message_id', postId);
    // posts are deleted second
    const { error } = await supabase.from('forum_messages').delete().eq('id', postId);
    if (!error) {
      setPosts(posts.filter(p => p.id !== postId));
      setModalVisible(false);
      setPostToDelete(null);
    }
    setIsDeletingPost(false);
  };

  // confirm deletion modal shown when a user wants to delete
  const confirmDeletePost = (postId: string) => {
    setPostToDelete(postId);
    setShowDeleteModal(true);
  };

  // useeefect function for fetching unread forum posts for a logged in user
  useEffect(() => {
    const fetchUnreadForumPostIds = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('notifications')
        .select('post_id')
        .eq('user_id', user.id)
        .eq('is_read', false)
        .in('type', ['post', 'comment']);
      if (!error && data) {
        setUnreadPostIds(data.map((n: any) => n.post_id));
      }
    };
    fetchUnreadForumPostIds();
  }, []);

  // environment qoutes that rotates every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % environmentalQuotes.length);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // function for marking all forum notifications as read when opening ForumScreen
    markAllForumNotificationsAsRead();
  }, []);

  // handleDeleteComment set to true to only delete after confirmation
  const confirmDeleteComment = (commentId: string) => {
    setCommentToDelete(commentId);
    setShowDeleteModal(true);
  };

  const handleConfirmedDelete = async () => {
    if (postToDelete) {
      await handleDeletePost(postToDelete);
      setShowDeleteModal(false);
      setPostToDelete(null);
      return;
    }
    if (commentToDelete) {
      await handleDeleteComment(commentToDelete);
      setShowDeleteModal(false);
      setCommentToDelete(null);
    }
  };

  const sendChatMessage = async () => {
    console.log('About to send chatbot request:', chatInput);
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatMessages([...chatMessages, {from: 'user', text: userMsg}]);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await fetch(BACKEND_URL + '/chatbot', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({message: userMsg}),
      });
      console.log('Chatbot fetch response:', res);
      const data = await res.json();
      console.log('Chatbot response data:', data);
      setChatMessages(msgs => [...msgs, {from: 'bot', text: data.response}]);
    } catch (e) {
      console.error('Chatbot fetch error:', e);
      setChatMessages(msgs => [...msgs, {from: 'bot', text: 'Sorry, I could not get a response.'}]);
    }
    setChatLoading(false);
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Single seamless background image for entire screen */}
      <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', zIndex: 0 }]} 
        resizeMode="cover"
      />

      {/* Green header area with lottie illustration */}
      <View style={{ paddingTop: 36, paddingBottom: 20, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden', position: 'relative' }}>
        <LottieView
          source={require('../assets/chatbubble.json')}
          autoPlay
          loop
          style={{ width: 90, height: 90, backgroundColor: 'transparent', marginBottom: 8 }}
        />
        <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 6 }}>Welcome to the Forum</AppText>
        <AppText style={{ fontSize: 16, color: '#fff', opacity: 0.85 }}>Share, discuss, and grow together!</AppText>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', top: 56, left: 16, backgroundColor: '#fff', borderRadius: 20, padding: 4, zIndex: 2 }}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
        <View style={{ position: 'absolute', top: 56, right: 16, zIndex: 2 }}>
          <FloatingThemeToggle topbar />
        </View>
      </View>

      {/* Main forum card */}
      <View style={{ flex: 1, backgroundColor: theme.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginTop: -20, padding: 0, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, elevation: 8 }}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            console.log('Comments handle pressed');
            const flatList = flatListRef.current;
            if (flatList) {
              try {
                flatList.scrollToOffset?.({ offset: 0, animated: true });
              } catch (err) {}
              setTimeout(() => {
                try {
                  flatList.scrollToIndex?.({ index: 0, animated: true });
                } catch (err) {}
              }, 100);
              setTimeout(() => {
                try {
                  flatList.scrollToOffset?.({ offset: 0, animated: true });
                } catch (err) {}
              }, 250);
            }
          }}
          style={{ alignItems: 'center', paddingTop: 16, paddingBottom: 8 }}
        >
          <View style={{ width: 48, height: 6, borderRadius: 3, backgroundColor: isDark ? '#444' : '#D1D5DB', marginBottom: 8 }} />
          <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 2 }}>Forum Messages</AppText>
        </TouchableOpacity>
        {/* Search bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 12, marginBottom: 18, paddingHorizontal: 10, paddingVertical: 6 }}>
          <MaterialCommunityIcons name="magnify" size={22} color={theme.primary} />
          <TextInput
            style={{ flex: 1, height: 36, fontSize: 15, color: theme.text, marginLeft: 8, fontFamily: 'SFProDisplaySemibold' }}
            placeholder="Search forum..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor={isDark ? '#BDBDBD' : '#888'}
          />
        </View>

        {/* Forum stats messages like the amount of total forum messages */}
        <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, marginBottom: 10 }}>
          Total Forum Messages: {posts.length}
        </AppText>

        {/* Forum list */}
        <FlatList
          ref={flatListRef}
          data={posts.filter(post => post.message.toLowerCase().includes(search.toLowerCase()) || post.username.toLowerCase().includes(search.toLowerCase()))}
          keyExtractor={(item: { id: string }) => item.id}
          contentContainerStyle={{ paddingBottom: 120 }}
          renderItem={({ item }: { item: ForumMessage }) => {
            const isUnread = unreadPostIds.includes(item.id);
            // this detects  if this post is a shared event (simple heuristic: has 'Date:' and 'Location:' and 'Event' or 'event' in message)
            const isSharedEvent = /date:/i.test(item.message) && /location:/i.test(item.message) && /event|title/i.test(item.message);

            let eventTitle = '';
            let eventDate = '';
            let eventImageUrl = '';
            let eventDescription = '';
            let eventLocation = '';
            let eventNotes = '';
            let eventAuthor = '';
            if (isSharedEvent) {
              const titleMatch = item.message.match(/title: (.*)/i) || item.message.match(/event: (.*)/i);
              const dateMatch = item.message.match(/date: (.*)/i);
              const imageMatch = item.message.match(/image: (.*)/i);
              const descMatch = item.message.match(/description: (.*)/i);
              const locMatch = item.message.match(/location: (.*)/i);
              const notesMatch = item.message.match(/notes: (.*)/i);
              const authorMatch = item.message.match(/author: (.*)/i);
              if (titleMatch) eventTitle = titleMatch[1].split('\n')[0].trim();
              if (dateMatch) eventDate = dateMatch[1].split('\n')[0].trim();
              if (imageMatch) eventImageUrl = imageMatch[1].split('\n')[0].trim();
              if (descMatch) eventDescription = descMatch[1].split('\n')[0].trim();
              if (locMatch) eventLocation = locMatch[1].split('\n')[0].trim();
              if (notesMatch) eventNotes = notesMatch[1].split('\n')[0].trim();
              if (authorMatch) eventAuthor = authorMatch[1].split('\n')[0].trim();
            }
            return (
              <TouchableOpacity onPress={() => { setSelectedPost(item); setModalVisible(true); }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 16, padding: 14, marginBottom: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 12, backgroundColor: stringToColor(item.username || 'U') }}>
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>{(item.username || 'U')[0].toUpperCase()}</AppText>
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText style={{ fontWeight: 'bold', color: theme.primary, fontSize: 17, marginBottom: 2 }}>{item.username}</AppText>
                    {isSharedEvent && eventImageUrl ? (
                      <Image source={{ uri: eventImageUrl }} style={{ width: 60, height: 60, borderRadius: 8, marginBottom: 6, borderWidth: 1, borderColor: theme.primary, alignSelf: 'flex-start' }} resizeMode="cover" />
                    ) : null}
                    <AppText style={{ color: theme.text, fontSize: 15, opacity: 0.9 }}>{item.message}</AppText>

                      {/* If this is a shared event, show a View Event button */}
                    {isSharedEvent && (
                      <TouchableOpacity
                        style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: theme.primary, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 18 }}
                        onPress={() => {
                          setSharedEventModal({
                            title: eventTitle,
                            description: eventDescription,
                            date: eventDate,
                            location: eventLocation,
                            image_url: eventImageUrl,
                            notes: eventNotes,
                            author: eventAuthor || item.username,
                          });
                        }}
                      >
                        <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 15 }}>View Event</AppText>
                      </TouchableOpacity>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <AppText style={{ color: isDark ? '#BDBDBD' : '#555', fontSize: 12, marginLeft: 8 }}>{new Date(item.created_at).toLocaleString()}</AppText>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                      <MaterialCommunityIcons name="comment" size={18} color={theme.primary} style={{ marginRight: 2 }} />
                      <AppText style={{ color: theme.primary, fontWeight: 'bold' }}>{(comments[item.id] || []).length}</AppText>
                    </View>
                    {isUnread && (
                      <View style={{
                        minWidth: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: 'red',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 6,
                      }}>
                        <AppText style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>!</AppText>
                      </View>
                    )}
                    {/* report button for forum post * when pressed takes us to Reports Screen/
                    {userInfo && item.user_id !== userInfo.id && (
                      <TouchableOpacity
                        style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}
                        onPress={() => navigation.navigate('Reports', {
                          prefillType: 'forum_post',
                          prefillContent: { id: item.id, username: item.username, message: item.message }
                        })}
                      >
                        <MaterialCommunityIcons name="flag" size={18} color="#d32f2f" />
                        <AppText style={{ color: '#d32f2f', marginLeft: 2, fontSize: 13 }}>Report</AppText>
                      </TouchableOpacity>
                    )} */}

                    {/* edit and delete buttons for user's own post */}
                    {userInfo && item.user_id === userInfo.id && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 12 }}>
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center' }}
                          onPress={() => {
                            setEditingPost(item);
                            setEditText(item.message);
                            setEditModalVisible(true);
                          }}
                        >
                          <MaterialCommunityIcons name="pencil" size={16} color={theme.primary} />
                          <AppText style={{ color: theme.primary, marginLeft: 2, fontSize: 13 }}>Edit</AppText>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center' }}
                          onPress={() => confirmDeletePost(item.id)}
                        >
                          <MaterialCommunityIcons name="delete" size={16} color="#d32f2f" />
                          <AppText style={{ color: '#d32f2f', marginLeft: 2, fontSize: 13 }}>Delete</AppText>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
        />

        {scan && scan.image_url && (
          <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 0 }}>
            <Image source={{ uri: scan.image_url }} style={{ width: 80, height: 80, borderRadius: 12, marginBottom: 6, borderWidth: 2, borderColor: theme.primary }} resizeMode="cover" />
            <AppText style={{ color: theme.primary, fontSize: 13, marginBottom: 2 }}>Scan Image Preview</AppText>
          </View>
        )}
        {prefillType === 'event' && prefillContent && prefillContent.image_url && (
          <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 0 }}>
            <Image source={{ uri: prefillContent.image_url }} style={{ width: 80, height: 80, borderRadius: 12, marginBottom: 6, borderWidth: 2, borderColor: theme.primary }} resizeMode="cover" />
            <AppText style={{ color: theme.primary, fontSize: 13, marginBottom: 2 }}>Event Image Preview</AppText>
          </View>
        )}
        {/* Compose Button */}
        <TouchableOpacity
          style={{
            backgroundColor: theme.primary,
            borderRadius: 24,
            paddingVertical: 14,
            paddingHorizontal: 20,
            marginHorizontal: 16,
            marginBottom: 24,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 4,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.25,
            shadowRadius: 3.84,
          }}
          onPress={() => setShowComposeSheet(true)}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" style={{ marginRight: 8 }} />
          <AppText style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>New Post</AppText>
        </TouchableOpacity>

        {/* Edit Post Right Side Sheet */}
        <Modal
          visible={editModalVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => {
            setEditModalVisible(false);
            setEditingPost(null);
            setEditText('');
          }}
        >
          <View style={styles.rightSheetContainer}>
            <TouchableOpacity 
              style={styles.rightSheetOverlay}
              activeOpacity={1}
              onPress={() => {
                setEditModalVisible(false);
                setEditingPost(null);
                setEditText('');
              }}
            />
            <View style={[styles.rightSheet, { backgroundColor: theme.card }]}>
              <View style={styles.rightSheetHeader}>
                <AppText style={[styles.rightSheetTitle, { color: theme.text }]}>Edit Post</AppText>
                <TouchableOpacity 
                  onPress={() => {
                    setEditModalVisible(false);
                    setEditingPost(null);
                    setEditText('');
                  }}
                  style={[styles.closeButton, { 
                    backgroundColor: '#ff4d4d',
                    borderColor: '#ff1a1a',
                  }]}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons 
                    name="close" 
                    size={20} 
                    color="#ffffff" 
                  />
                </TouchableOpacity>
              </View>
              
              <ScrollView style={styles.rightSheetContent}>
                <TextInput
                  style={[styles.editInput, { 
                    color: theme.text,
                    backgroundColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                    borderColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)'
                  }]}
                  placeholder="Edit your post..."
                  placeholderTextColor={theme.mode === 'dark' ? '#888' : '#999'}
                  value={editText}
                  onChangeText={setEditText}
                  multiline
                  maxLength={300}
                  autoFocus
                />
                
                <View style={styles.rightSheetFooter}>
                  <AppText style={{ 
                    color: editText.length >= 290 ? '#ff4444' : (theme.mode === 'dark' ? '#aaa' : '#777'),
                    fontSize: 12,
                    marginTop: 8,
                    fontWeight: editText.length >= 290 ? 'bold' : 'normal'
                  }}>
                    {editText.length}/300
                  </AppText>
                  <TouchableOpacity
                    style={[styles.saveButton, { 
                      backgroundColor: editText.trim() ? theme.primary : (theme.mode === 'dark' ? '#333' : '#e0e0e0'),
                      opacity: editText.trim() ? 1 : 0.7,
                    }]}
                    onPress={handleEditPost}
                    disabled={!editText.trim()}
                  >
                    <MaterialCommunityIcons 
                      name="content-save" 
                      size={18} 
                      color={editText.trim() ? '#fff' : (theme.mode === 'dark' ? '#888' : '#666')} 
                      style={{ marginRight: 6 }} 
                    />
                    <AppText style={{ 
                      color: editText.trim() ? '#fff' : (theme.mode === 'dark' ? '#888' : '#666'),
                      fontWeight: '600',
                      fontSize: 14,
                    }}>
                      Save Changes
                    </AppText>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Compose Side Sheet */}
        <Modal
          visible={showComposeSheet}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowComposeSheet(false)}
        >
          <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <View style={[styles.sideSheet, { backgroundColor: theme.card }]}>
              <View style={styles.sheetHeader}>
                <AppText style={[styles.sheetTitle, { color: theme.text }]}>Create Post</AppText>
                <TouchableOpacity onPress={() => setShowComposeSheet(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={theme.text} />
                </TouchableOpacity>
              </View>
              
              <TextInput
                style={[styles.composeInput, { 
                  color: theme.text,
                  backgroundColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                  borderColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)'
                }]}
                placeholder="What's on your mind?"
                placeholderTextColor={theme.mode === 'dark' ? '#888' : '#999'}
                value={input}
                onChangeText={setInput}
                multiline
                maxLength={300}
                autoFocus
              />
              
              <View style={styles.sheetFooter}>
                <AppText style={{ 
                  color: input.length >= 290 ? '#ff4444' : (theme.mode === 'dark' ? '#aaa' : '#777'),
                  fontSize: 12,
                  fontWeight: input.length >= 290 ? 'bold' : 'normal'
                }}>
                  {input.length}/300
                </AppText>
                <TouchableOpacity
                  style={[styles.postButton, { 
                    backgroundColor: input.trim() ? theme.primary : (theme.mode === 'dark' ? '#333' : '#e0e0e0'),
                    opacity: input.trim() ? 1 : 0.7,
                  }]}
                  onPress={() => {
                    if (input.trim()) {
                      handlePost();
                      setShowComposeSheet(false);
                    }
                  }}
                  disabled={!input.trim()}
                >
                  <MaterialCommunityIcons 
                    name="send" 
                    size={18} 
                    color={input.trim() ? '#fff' : (theme.mode === 'dark' ? '#888' : '#666')} 
                    style={{ marginRight: 6 }} 
                  />
                  <AppText style={{ 
                    color: input.trim() ? '#fff' : (theme.mode === 'dark' ? '#888' : '#666'),
                    fontWeight: '600',
                    fontSize: 14,
                  }}>
                    Post
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
        {scan && (
          <TouchableOpacity
            style={{ backgroundColor: theme.secondary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, marginHorizontal: 16, marginBottom: 12, alignItems: 'center' }}
            onPress={async () => {
              if (!userInfo) return;
              const { data, error } = await supabase
                .from('forum_messages')
                .insert([
                  {
                    user_id: userInfo.id,
                    username: userInfo.username,
                    message: getPrefillInput(),
                  }
                ])
                .select();
              if (!error && data && data.length > 0) {
                setPosts([data[0], ...posts]);
                setInput('');
                if (typeof refreshBadges === 'function') await refreshBadges();
              }
            }}
          >
            <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Post Scan to Forum</AppText>
          </TouchableOpacity>
        )}
        {prefillType === 'event' && prefillContent && (
          <TouchableOpacity
            style={{ backgroundColor: theme.secondary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, marginHorizontal: 16, marginBottom: 12, alignItems: 'center' }}
            onPress={async () => {
              if (!userInfo) return;
              const { data, error } = await supabase
                .from('forum_messages')
                .insert([
                  {
                    user_id: userInfo.id,
                    username: userInfo.username,
                    message: getPrefillInput(),
                  }
                ])
                .select();
              if (!error && data && data.length > 0) {
                setPosts([data[0], ...posts]);
                setInput('');
                if (typeof refreshBadges === 'function') await refreshBadges();
              }
            }}
          >
            <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Post Event to Forum</AppText>
          </TouchableOpacity>
        )}
      </View>
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? theme.card : '#fff', borderColor: !isDark ? '#E0E0E0' : undefined, borderWidth: !isDark ? 1 : 0 }]}>  

              {/* floating icon */}
            <View style={{
              position: 'absolute',
              top: -56,
              alignSelf: 'center',
              backgroundColor: '#fff',
              borderRadius: 48,
              padding: 16,
              elevation: 6,
              shadowColor: '#388e3c',
              shadowOpacity: 0.18,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              zIndex: 2,
            }}>
              <MaterialCommunityIcons name="forum" size={64} color={isDark ? theme.primary : '#388e3c'} />
            </View>
            {selectedPost && (
              <>
                {/* Title and subtitle */}
                <AppText style={[styles.modalTitle, { color: isDark ? theme.primary : '#388e3c', marginTop: 24, textAlign: 'center' }]}>{selectedPost.username}</AppText>
                <AppText style={[styles.modalTimestamp, { color: isDark ? '#BDBDBD' : '#888', textAlign: 'center' }]}>{new Date(selectedPost.created_at).toLocaleString()}</AppText>
                {/* Show scan image if present in message */}
                {(() => {
                  const imageMatch = selectedPost.message.match(/Image:\s*(https?:\/\/[^\s]+)/i);
                  if (imageMatch && imageMatch[1]) {
                    return (
                      <View style={{ alignItems: 'center', marginBottom: 12 }}>
                        <Image source={{ uri: imageMatch[1] }} style={{ width: 120, height: 120, borderRadius: 14, borderWidth: 2, borderColor: theme.primary, marginBottom: 6 }} resizeMode="cover" />
                        <AppText style={{ color: theme.primary, fontSize: 13 }}>Scan Image Preview</AppText>
                      </View>
                    );
                  }
                  return null;
                })()}
                {/* Message card */}
                <View style={{ backgroundColor: isDark ? '#23262F' : '#f8fff8', borderRadius: 16, padding: 18, marginBottom: 18, width: '100%', alignSelf: 'center', borderWidth: !isDark ? 1 : 0, borderColor: !isDark ? '#E0E0E0' : undefined }}>
                  <AppText style={[styles.modalMessage, { color: isDark ? theme.text : '#222', fontSize: 17, textAlign: 'center', marginBottom: 0 }]}>{selectedPost.message}</AppText>
                </View>
                {/* Comments section */}
                <View style={{ width: '100%', marginBottom: 12 }}>
                  <AppText style={{ fontWeight: 'bold', color: isDark ? theme.primary : '#2E865F', marginBottom: 4, fontSize: 16 }}>Comments:</AppText>
                  {(comments[selectedPost.id] || []).length === 0 && (
                    <AppText style={{ color: isDark ? '#888' : '#666', fontStyle: 'italic' }}>No comments yet.</AppText>
                  )}
                  {(comments[selectedPost.id] || []).map((c, idx) => (
                    <View key={c.id} style={{ marginBottom: 8, backgroundColor: isDark ? theme.card : '#fff', borderRadius: 12, padding: 12, borderWidth: !isDark ? 1 : 0, borderColor: !isDark ? '#E0E0E0' : undefined, shadowColor: !isDark ? '#D0D0D0' : undefined, shadowOffset: !isDark ? {width:0, height:2} : undefined, shadowOpacity: !isDark ? 0.13 : undefined, shadowRadius: !isDark ? 4 : undefined, elevation: !isDark ? 2 : 0 }}>
                      <AppText style={{ fontWeight: '600', fontSize: 16, color: isDark ? theme.primary : '#219653', marginBottom: 2 }}>{c.username}</AppText>
                      {editingCommentId === c.id ? (
                        <>
                          <TextInput
                            value={editingCommentText}
                            onChangeText={setEditingCommentText}
                            style={{
                              borderColor: isDark ? theme.primary : '#BDBDBD',
                              borderWidth: 1,
                              borderRadius: 8,
                              padding: 8,
                              backgroundColor: isDark ? '#23262F' : '#F3F4F6',
                              marginBottom: 8,
                              color: isDark ? '#fff' : '#222',
                              fontSize: 15,
                              lineHeight: 20,
                              fontFamily: 'SFProDisplaySemibold',
                            }}
                            multiline
                          />
                          <TouchableOpacity style={{ backgroundColor: theme.primary, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 32, marginBottom: 8, alignItems: 'center', marginRight: 8 }} onPress={() => { handleEditComment(c.id, editingCommentText); setEditingCommentId(null); }}>
                            <AppText style={{ color: isDark ? '#fff' : '#181A20', fontWeight: 'bold', fontSize: 17, letterSpacing: 0.2 }}>Save</AppText>
                          </TouchableOpacity>
                          <TouchableOpacity style={{ backgroundColor: isDark ? theme.card : '#fff', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 24, marginTop: 4, alignItems: 'center', borderWidth: !isDark ? 1 : 0, borderColor: !isDark ? '#BDBDBD' : undefined }} onPress={() => setEditingCommentId(null)}>
                            <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16, letterSpacing: 0.2 }}>Cancel</AppText>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          <AppText style={{ color: isDark ? theme.text : '#222', fontSize: 15, lineHeight: 20 }}>{c.comment}</AppText>
                          <AppText style={{ color: isDark ? theme.text : '#444', fontSize: 12 }}>{new Date(c.created_at).toLocaleString()}</AppText>

                            {/* Report button for comment */}
                          {userInfo && c.user_id !== userInfo.id && (
                            <TouchableOpacity
                              style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}
                              onPress={() => navigation.navigate('Reports', {
                                prefillType: 'forum_comment',
                                prefillContent: { id: c.id, username: c.username, comment: c.comment }
                              })}
                            >
                              <MaterialCommunityIcons name="flag" size={16} color={isDark ? '#d32f2f' : '#d32f2f'} />
                              <AppText style={{ color: isDark ? '#d32f2f' : '#d32f2f', marginLeft: 2, fontSize: 12 }}>Report</AppText>
                            </TouchableOpacity>
                          )}
                          {userInfo && c.user_id === userInfo.id && (
                            <View style={{ flexDirection: 'row', marginTop: 4 }}>
                              <TouchableOpacity style={{ backgroundColor: theme.primary, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 18, marginRight: 8 }} onPress={() => { setEditingCommentId(c.id); setEditingCommentText(c.comment); }}>
                                <AppText style={{ color: '#181A20', fontWeight: 'bold', fontSize: 15 }}>Edit</AppText>
                              </TouchableOpacity>
                              <TouchableOpacity style={{ backgroundColor: '#23262F', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 18 }} onPress={() => confirmDeleteComment(c.id)}>
                                <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 15 }}>Delete</AppText>
                              </TouchableOpacity>
                            </View>
                          )}

                          {/* Reply button for post author, only on others' comments */}
                          {userInfo && selectedPost.user_id === userInfo.id && c.user_id !== userInfo.id && (
                            <TouchableOpacity
                              style={{ marginTop: 4, alignSelf: 'flex-end', backgroundColor: theme.primary, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 18 }}
                              onPress={() => { setReplyingTo(c.id); setReplyInput(`@${c.username} `); }}
                            >
                              <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 14 }}>Reply</AppText>
                            </TouchableOpacity>
                          )}
                        </>
                      )}
                    </View>
                  ))}
                </View>

                {/* Add comment or reply input */}
                {userInfo && selectedPost.user_id !== userInfo.id && (
                  commenting ? (
                    <View style={{ width: '100%', marginBottom: 12 }}>
                      <TextInput
                        style={{ borderColor: theme.primary, borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 8, backgroundColor: theme.card, color: theme.text, fontSize: 15, fontFamily: 'SFProDisplaySemibold' }}
                        placeholder="Write a comment..."
                        value={commentInput}
                        onChangeText={setCommentInput}
                        multiline
                        maxLength={300}
                        placeholderTextColor={isDark ? '#BDBDBD' : '#888'}
                      />
                      <TouchableOpacity style={{ backgroundColor: theme.primary, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 32, marginBottom: 8, alignItems: 'center' }} onPress={handleAddComment}>
                        <AppText style={{ color: isDark ? '#181A20' : '#fff', fontWeight: 'bold', fontSize: 16 }}>Submit Comment</AppText>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity style={{ backgroundColor: theme.primary, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 32, marginBottom: 8, alignItems: 'center' }} onPress={() => setCommenting(true)}>
                      <AppText style={{ color: isDark ? '#181A20' : '#fff', fontWeight: 'bold', fontSize: 16 }}>Add Comment</AppText>
                    </TouchableOpacity>
                  )
                )}

                {/* Reply input for post author replying to a comment */}
                {userInfo && (
                  <View style={{ width: '100%', marginBottom: 12 }}>
                    <TextInput
                      style={{ borderColor: theme.primary, borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 8, backgroundColor: theme.card, color: theme.text, fontSize: 15, fontFamily: 'SFProDisplaySemibold' }}
                      placeholder="Write a reply..."
                      value={replyInput}
                      onChangeText={setReplyInput}
                      multiline
                      maxLength={300}
                      placeholderTextColor={isDark ? '#BDBDBD' : '#888'}
                    />
                    <TouchableOpacity style={{ backgroundColor: theme.primary, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 32, marginBottom: 8, alignItems: 'center' }} onPress={async () => {
                      if (!replyInput.trim()) return;
                      await supabase.from('forum_comments').insert([
                        {
                          user_id: userInfo.id,
                          username: userInfo.username,
                          message_id: selectedPost.id,
                          comment: replyInput,
                        },
                      ]);
                      setReplyInput('');
                      setReplyingTo(null);
                      await fetchComments();
                    }}>
                      <AppText style={{ color: isDark ? '#181A20' : '#fff', fontWeight: 'bold', fontSize: 16 }}>Submit Reply</AppText>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}

            {/* Delete button for user's own post */}
            {selectedPost && userInfo && selectedPost.user_id === userInfo.id && (
              <TouchableOpacity
                style={{ backgroundColor: '#d32f2f', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 32, marginTop: 10, alignItems: 'center' }}
                onPress={() => confirmDeletePost(selectedPost.id)}
                disabled={isDeletingPost}
              >
                <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>{isDeletingPost ? 'Deleting...' : 'Delete Post'}</AppText>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={{ backgroundColor: isDark ? '#23262F' : '#e8f5e9', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 32, marginTop: 10, alignItems: 'center', borderWidth: !isDark ? 1 : 0, borderColor: !isDark ? '#BDBDBD' : undefined }} onPress={() => setModalVisible(false)}>
              <AppText style={{ color: isDark ? theme.primary : '#388e3c', fontWeight: 'bold', fontSize: 16 }}>Close</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Event detail modal for shared event in forum */}
      <Modal
        visible={!!sharedEventModal}
        transparent
        animationType="fade"
        onRequestClose={() => setSharedEventModal(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          {sharedEventModal && (
            <View style={{
              marginTop: 18,
              marginBottom: 8,
              alignItems: 'center',
              width: '92%',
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
                {sharedEventModal.image_url && (
                  <Image source={{ uri: sharedEventModal.image_url }} style={{ width: '100%', height: 180, borderRadius: 14, marginBottom: 12, borderWidth: 2, borderColor: theme.primary }} resizeMode="cover" />
                )}
                <AppText style={{ fontWeight: 'bold', fontSize: 24, color: theme.primary, marginBottom: 6, textAlign: 'center' }}>{sharedEventModal.title}</AppText>
                <AppText style={{ color: theme.secondary, fontSize: 15, marginBottom: 12, textAlign: 'center' }}>{sharedEventModal.date} • {sharedEventModal.location}</AppText>
                <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 6, alignSelf: 'flex-start' }}>Description</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10, alignSelf: 'flex-start' }}>{sharedEventModal.description}</AppText>
                <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4, alignSelf: 'flex-start' }}>Notes</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10, alignSelf: 'flex-start' }}>{sharedEventModal.notes || 'No notes.'}</AppText>
                <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4, alignSelf: 'flex-start' }}>Author</AppText>
                <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 16, alignSelf: 'flex-start' }}>{sharedEventModal.author || 'Unknown Author'}</AppText>
                <TouchableOpacity style={{ backgroundColor: theme.secondary, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 24, alignItems: 'center', marginTop: 10 }} onPress={() => setSharedEventModal(null)}>
                  <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18 }}>Close</AppText>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>
      {/* Place DeleteConfirmationModal at root level */}
      <DeleteConfirmationModal
        visible={showDeleteModal}
        onDelete={handleConfirmedDelete}
        onCancel={() => { setShowDeleteModal(false); setCommentToDelete(null); setPostToDelete(null); }}
        title={postToDelete ? 'Delete Post' : 'Delete Comment'}
        warningText={postToDelete ? 'Are you sure you want to delete this post and all its comments? This action cannot be undone.' : 'Are you sure you want to delete this comment? This action cannot be undone.'}
        deleteText="Delete"
        cancelText="Cancel"
        isDarkMode={isDark}
      />
      {/* Floating Chatbot Button */}
      <TouchableOpacity
        style={{
          position: 'absolute', bottom: 90, right: 24, zIndex: 99, // moved up from 32 to 90
          backgroundColor: theme.primary, borderRadius: 32, padding: 16, elevation: 8,
        }}
        onPress={() => setChatbotVisible(true)}
      >
        <MaterialCommunityIcons name="robot" size={32} color="#fff" />
      </TouchableOpacity>

      {/* Chatbot Modal */}
      <Modal visible={chatbotVisible} animationType="slide" transparent onRequestClose={() => setChatbotVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: theme.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, minHeight: 350 }}>
            <AppText style={{ fontWeight: 'bold', fontSize: 20, color: theme.primary, marginBottom: 8 }}>Ask Greenspace AI</AppText>
            <ScrollView style={{ maxHeight: 250, marginBottom: 12 }}>
              {chatMessages.map((msg, idx) => (
                <View key={idx} style={{ alignSelf: msg.from === 'user' ? 'flex-end' : 'flex-start', backgroundColor: msg.from === 'user' ? theme.primary : theme.secondary, borderRadius: 14, padding: 10, marginBottom: 6, maxWidth: '80%' }}>
                  <AppText style={{ color: msg.from === 'user' ? '#fff' : theme.primary }}>{msg.text}</AppText>
                </View>
              ))}
              {chatLoading && <ActivityIndicator color={theme.primary} style={{ marginTop: 8 }} />}
            </ScrollView>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TextInput
                style={{ flex: 1, backgroundColor: theme.background, borderRadius: 16, padding: 10, color: theme.text, marginRight: 8 }}
                placeholder="Type your question..."
                value={chatInput}
                onChangeText={setChatInput}
                placeholderTextColor={theme.text + '99'}
                editable={!chatLoading}
              />
              <TouchableOpacity onPress={sendChatMessage} disabled={chatLoading || !chatInput.trim()} style={{ backgroundColor: theme.primary, borderRadius: 20, padding: 10 }}>
                <MaterialCommunityIcons name="send" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setChatbotVisible(false)} style={{ alignSelf: 'center', marginTop: 10 }}>
              <AppText style={{ color: theme.primary, fontWeight: 'bold' }}>Close</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  
  // Side Sheet Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sideSheet: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: height * 0.7,
    width: '100%',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  composeInput: {
    minHeight: 150,
    maxHeight: 200,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    textAlignVertical: 'top',
    marginBottom: 16,
    borderWidth: 1,
  },
  sheetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  postButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  ...sharedStyles,
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 8,
  },
  logoTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginTop: 2,
    marginBottom: 8,
  },
  header: {
    ...sharedStyles.header,
    marginTop: 0, // Remove top margin since logo is above
    backgroundColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginLeft: 12,
    letterSpacing: 0.5,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  sendButton: {
    ...sharedStyles.button,
    padding: 8,
    borderRadius: 20,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
    minWidth: 0,
  },
  searchBar: {
    flex: 1,
    height: 36,
    fontSize: 15,
    color: '#222',
    marginLeft: 8,
    minWidth: 0,
  },
  listContent: {
    padding: 8,
    paddingBottom: 120,
    width: '100%',
    alignItems: 'stretch', // Changed from 'center' to 'stretch' for even card width
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
    width: '100%',
  },
  chatTopic: {
    fontWeight: 'bold',
    color: '#388e3c',
    fontSize: 17,
    marginBottom: 2,
  },
  chatLastMessage: {
    color: '#222',
    fontSize: 15,
    opacity: 0.8,
  },
  chatTimestamp: {
    color: '#888',
    fontSize: 12,
    marginLeft: 8,
    alignSelf: 'flex-start',
  },
  myPost: {
    backgroundColor: '#e8f5e9',
    borderTopRightRadius: 0,
  },
  otherPost: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 0,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 6,
    minWidth: 0,
  },
  input: {
    flex: 2,
    height: 40,
    borderColor: '#388e3c33',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    marginRight: 8,
    color: '#222',
    backgroundColor: '#f8fff8',
    minWidth: 0,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 28,
    width: '85%',
    alignItems: 'center',
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#388e3c',
    marginBottom: 8,
  },
  modalTimestamp: {
    color: '#888',
    fontSize: 13,
    marginBottom: 16,
  },
  rightSheetContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'transparent',
  },
  rightSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  rightSheet: {
    width: '85%',
    maxWidth: 400,
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  rightSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  rightSheetTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  rightSheetContent: {
    flex: 1,
    padding: 16,
  },
  editInput: {
    minHeight: 150,
    maxHeight: 300,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  rightSheetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 25,
    marginLeft: 12,
  },
  modalMessage: {
    fontSize: 17,
    color: '#222',
    marginBottom: 24,
    textAlign: 'center',
  },
  commentsButton: {
    backgroundColor: '#388e3c',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 28,
    marginBottom: 12,
  },
  commentsButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  closeButton: {
    backgroundColor: '#e8f5e9',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 18,
  },
  closeButtonText: {
    color: '#FF0000',
    fontWeight: 'bold',
    fontSize: 15,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    shadowColor: '#000',
    shadowOpacity: 0.10,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarInitial: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
  },
  avatarImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 12,
  },
});

export default ForumScreen;
