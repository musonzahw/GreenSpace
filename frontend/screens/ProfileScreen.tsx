import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';
import EditProfileScreen from './EditProfileScreen';
import ChangePasswordScreen from './ChangePasswordScreen';
import ForumPostsScreen from './ForumPostsScreen';
import ForumCommentsScreen from './ForumCommentsScreen';
import HelpAboutScreen from './HelpAboutScreen';
import { sharedStyles } from '../sharedStyles';
import { supabase } from '../supabaseClient';
import FloatingThemeToggle from '../FloatingThemeToggle';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../App';

const getInitials = (name: string) => {
  if (!name) return '';
  const parts = name.split(' ');
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const ProfileScreen: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme.mode === 'dark';
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  // State for modals
  const [showEdit, setShowEdit] = useState(false);
  const [showChangePass, setShowChangePass] = useState(false);
  // Profile state (mock, replace with real data/backend as needed)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [forumCount, setForumCount] = useState(0);
  const [commentCount, setCommentCount] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  // Add state for user's posts and comments
  const [userPosts, setUserPosts] = useState<any[]>([]);
  const [userComments, setUserComments] = useState<any[]>([]);
  // Notification preferences state
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyForumPosts, setNotifyForumPosts] = useState(true);
  const [notifyForumComments, setNotifyForumComments] = useState(true);
  const [notifyEvents, setNotifyEvents] = useState(true);
  // Dropdown state for notification preferences
  const [prefsExpanded, setPrefsExpanded] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);

  // Fetch user data from Supabase
  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data, error } = await supabase
          .from('users')
          .select('name, email')
          .eq('id', user.id)
          .single();
        if (!error && data) {
          setName(data.name || user.email);
          setEmail(data.email || user.email);
        } else {
          setName(user.email || 'Unknown User');
          setEmail(user.email || '');
        }
      }
    };
    fetchUser();
  }, []);

  // Fetch forum and comment counts
  useEffect(() => {
    if (!userId) return;
    const fetchForumCount = async () => {
      const { count } = await supabase
        .from('forum_messages')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      setForumCount(count || 0);
    };
    const fetchCommentCount = async () => {
      const { count } = await supabase
        .from('forum_comments')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      setCommentCount(count || 0);
    };
    fetchForumCount();
    fetchCommentCount();
  }, [userId]);

  // Fetch user's posts and comments
  useEffect(() => {
    if (!userId) return;
    const fetchUserPosts = async () => {
      const { data } = await supabase
        .from('forum_messages')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      setUserPosts(data || []);
    };
    const fetchUserComments = async () => {
      const { data } = await supabase
        .from('forum_comments')
        .select('*, forum_messages!forum_comments_message_id_fkey(message, id)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      setUserComments(data || []);
    };
    fetchUserPosts();
    fetchUserComments();
  }, [userId]);

  // Fetch notification preferences
  useEffect(() => {
    if (!userId) return;
    const fetchPrefs = async () => {
      const { data } = await supabase
        .from('users')
        .select('notify_push, notify_email, notify_forum_posts, notify_forum_comments, notify_events')
        .eq('id', userId)
        .single();
      if (data) {
        setNotifyPush(data.notify_push ?? true);
        setNotifyEmail(data.notify_email ?? true);
        setNotifyForumPosts(data.notify_forum_posts ?? true);
        setNotifyForumComments(data.notify_forum_comments ?? true);
        setNotifyEvents(data.notify_events ?? true);
      }
    };
    fetchPrefs();
  }, [userId]);

  // Handlers
  const handleSaveProfile = (newName: string, newEmail: string, newAvatarUrl?: string) => {
    setName(newName);
    setEmail(newEmail);
    // Optionally update avatar state here if you add avatar support in ProfileScreen
    setShowEdit(false);
  };
  const handleSavePassword = async (oldPass: string, newPass: string) => {
    // Use Supabase to update password
    const { error } = await supabase.auth.updateUser({ password: newPass });
    if (error) {
      alert('Failed to change password: ' + error.message);
    } else {
      alert('Password changed successfully!');
      setShowChangePass(false);
    }
  };
  const handleLogout = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };
  const saveNotificationPrefs = async (key: string, value: boolean) => {
    if (!userId) return;
    await supabase
      .from('users')
      .update({ [key]: value })
      .eq('id', userId);
  };

  return (
    <ScrollView contentContainerStyle={[styles.scrollContainer, { backgroundColor: theme.background }]}> 
      <View style={{ width: '100%', alignItems: 'center', backgroundColor: theme.background }}>
        {/* Header with gradient */}
        <View style={[styles.headerGradient, { backgroundColor: theme.primary, shadowColor: theme.primary }]}> {/* Use theme.primary for header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'flex-start' }}>
            <TouchableOpacity style={[styles.backButton, { backgroundColor: theme.primary }]} onPress={() => navigation.navigate('Dashboard')}>
              <MaterialCommunityIcons name="arrow-left" size={28} color={theme.text} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <View style={styles.avatarWrapper}>
                <View style={[styles.avatarCircle, { backgroundColor: theme.card, borderColor: theme.primary }]}> {/* Avatar uses theme.card */}
                  <Text style={[styles.avatarInitials, { color: theme.primary }]}>{getInitials(name)}</Text>
                </View>
              </View>
            </View>
            <FloatingThemeToggle topbar />
          </View>
          <Text style={[styles.name, { color: theme.text, marginTop: 8 }]}>{name}</Text>
          <Text style={[styles.email, { color: theme.text, opacity: 0.85 }]}>{email}</Text>
        </View>
        {/* Spacer for separation between topbar and card */}
        <View style={{ height: 36 }} />
        {/* Unified Profile Card with Stats */}
        <View style={{ width: '100%', alignItems: 'center', backgroundColor: theme.background }}>
          <View style={[styles.profileCard, { backgroundColor: theme.card, shadowColor: theme.primary, marginLeft: 18, marginRight: 18 }]}> 
            <View style={styles.statsRow}>
              <TouchableOpacity
                style={[styles.statBoxCard, { backgroundColor: isDark ? theme.background : '#e8f5e9' }]}
                onPress={() => navigation.navigate('ForumPosts', { posts: userPosts, forumCount })}
              >
                <MaterialCommunityIcons name="forum" size={28} color={theme.primary} />
                <Text style={[styles.statValue, { color: theme.primary }]}>{forumCount}</Text>
                <Text style={[styles.statLabel, { color: theme.primary }]}>Forum Posts</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.statBoxCard, { backgroundColor: isDark ? theme.background : '#e8f5e9' }]} onPress={() => navigation.navigate('ForumComments', { comments: userComments })}>
                <MaterialCommunityIcons name="comment" size={28} color={theme.primary} />
                <Text style={[styles.statValue, { color: theme.primary }]}>{commentCount}</Text>
                <Text style={[styles.statLabel, { color: theme.primary }]}>Comments</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={[styles.logoutButton, { backgroundColor: theme.primary }]} onPress={handleLogout}>
              <MaterialCommunityIcons name="logout" size={22} color={theme.card} />
              <Text style={[styles.logoutText, { color: theme.card }]} >Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
        {/* Modals for editing profile and changing password */}
        {showEdit && (
          <View style={styles.modalOverlay}>
            <EditProfileScreen name={name} email={email} onSave={handleSaveProfile} onCancel={() => setShowEdit(false)} />
          </View>
        )}
        {showChangePass && (
          <View style={styles.modalOverlay}>
            <ChangePasswordScreen onSave={handleSavePassword} onCancel={() => setShowChangePass(false)} />
          </View>
        )}
        {/* Settings Section (merged) moved to bottom */}
        <View style={{ width: '100%', alignItems: 'center', backgroundColor: theme.background, marginTop: 18, marginBottom: 0 }}>
          <View style={[styles.settingsSection, { backgroundColor: theme.card, shadowColor: theme.primary, marginTop: 0, marginBottom: 32 }]}> 
            <Text style={[styles.settingsHeader, { color: theme.primary }]}>Settings</Text>
            <TouchableOpacity style={styles.settingsItem} onPress={() => setShowEdit(true)}>
              <MaterialCommunityIcons name="account-edit" size={22} color={theme.primary} />
              <Text style={[styles.settingsText, { color: theme.text }]}>Edit Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingsItem} onPress={() => setShowChangePass(true)}>
              <MaterialCommunityIcons name="lock" size={22} color={theme.primary} />
              <Text style={[styles.settingsText, { color: theme.text }]}>Change Password</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingsItem} onPress={() => navigation.navigate('HelpAbout')}>
              <MaterialCommunityIcons name="help-circle" size={22} color={theme.primary} />
              <Text style={[styles.settingsText, { color: theme.text }]}>Help & About</Text>
            </TouchableOpacity>
            {/* Notification Preferences Dropdown */}
            <TouchableOpacity style={styles.settingsItem} onPress={() => setPrefsOpen(!prefsOpen)}>
              <MaterialCommunityIcons name="bell" size={22} color={theme.primary} />
              <Text style={[styles.settingsText, { color: theme.text }]}>Notification Preferences</Text>
              <MaterialCommunityIcons
                name={prefsOpen ? "chevron-up" : "chevron-down"}
                size={22}
                color={theme.primary}
                style={{ marginLeft: 'auto' }}
              />
            </TouchableOpacity>
            {prefsOpen && (
              <View style={{ width: '100%', marginTop: 8, marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.settingsText, { color: theme.text, flex: 1 }]}>Push Notifications</Text>
                  <Switch value={notifyPush} onValueChange={v => { setNotifyPush(v); saveNotificationPrefs('notify_push', v); }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.settingsText, { color: theme.text, flex: 1 }]}>Email Notifications</Text>
                  <Switch value={notifyEmail} onValueChange={v => { setNotifyEmail(v); saveNotificationPrefs('notify_email', v); }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.settingsText, { color: theme.text, flex: 1 }]}>Forum Posts</Text>
                  <Switch value={notifyForumPosts} onValueChange={v => { setNotifyForumPosts(v); saveNotificationPrefs('notify_forum_posts', v); }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.settingsText, { color: theme.text, flex: 1 }]}>Forum Comments</Text>
                  <Switch value={notifyForumComments} onValueChange={v => { setNotifyForumComments(v); saveNotificationPrefs('notify_forum_comments', v); }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.settingsText, { color: theme.text, flex: 1 }]}>Events</Text>
                  <Switch value={notifyEvents} onValueChange={v => { setNotifyEvents(v); saveNotificationPrefs('notify_events', v); }} />
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  ...sharedStyles,
  scrollContainer: {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom: 32,
    width: '100%',
    minWidth: 0,
    backgroundColor: '#f8fff8',
  },
  headerGradient: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 48,
    paddingBottom: 32,
    backgroundColor: '#388e3c',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    marginBottom: -24,
    elevation: 4,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  avatarWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#388e3c',
    elevation: 2,
  },
  avatarInitials: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#388e3c',
  },
  profileCard: {
    width: '92%',
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    marginTop: -32,
    marginBottom: 18,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#388e3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 18,
  },
  statBoxCard: {
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 8,
    minWidth: 100,
    elevation: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#388e3c',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 14,
    marginTop: 2,
    color: '#388e3c',
    textAlign: 'center',
    fontWeight: '500',
  },
  name: {
    fontSize: 26,
    fontWeight: 'bold',
    flexWrap: 'wrap',
    textAlign: 'center',
    width: '100%',
    letterSpacing: 0.5,
  },
  email: {
    fontSize: 15,
    marginTop: 2,
    flexWrap: 'wrap',
    textAlign: 'center',
    width: '100%',
    letterSpacing: 0.2,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 32,
    marginTop: 12,
    marginBottom: 4,
    alignSelf: 'center',
    elevation: 2,
  },
  logoutText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 8,
  },
  settingsSection: {
    width: '92%',
    borderRadius: 18,
    padding: 18,
    marginTop: 8,
    marginBottom: 32,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    alignSelf: 'center',
    minWidth: 0,
    maxWidth: 500,
    backgroundColor: '#fff',
  },
  settingsHeader: {
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
    width: '100%',
    color: '#388e3c',
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e8f5e9',
    minWidth: 0,
  },
  settingsText: {
    marginLeft: 14,
    fontSize: 15,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#0008',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  backButton: {
    backgroundColor: '#388e3c',
    borderRadius: 20,
    padding: 4,
    marginLeft: 8,
    marginTop: 8,
    elevation: 2,
  },
});

export default ProfileScreen;

/*
If using React Navigation v5/v6, register the new screens in your navigator (e.g., in App.tsx or your main navigator file):
<Stack.Screen name="ForumPosts" component={ForumPostsScreen} />
<Stack.Screen name="ForumComments" component={ForumCommentsScreen} />
<Stack.Screen name="HelpAbout" component={HelpAboutScreen} />
*/
