import React, { useContext, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, FlatList, Alert, Modal, Pressable, ScrollView, TextInput, Platform } from 'react-native';
import { supabase } from '../supabaseClient';
import { ThemeContext } from '../ThemeContext';
import * as Updates from 'expo-updates';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const TABS = [
  { key: 'Moderation', icon: 'shield-account', label: 'Moderation' },
  { key: 'Users', icon: 'account-group', label: 'Users' },
  { key: 'Scans', icon: 'barcode-scan', label: 'Scans' },
  { key: 'Events', icon: 'calendar-star', label: 'Events' },
  { key: 'Reports', icon: 'alert-circle', label: 'Reports' },
];

const AdminScreen: React.FC = () => {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<string>('Moderation');
  const [posts, setPosts] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [scans, setScans] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [postsLoading, setPostsLoading] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [scansLoading, setScansLoading] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalData, setModalData] = useState<any>(null);

  const theme = useContext(ThemeContext);
  const isDark = theme?.isDarkMode;
  const toggleTheme = theme?.toggleTheme;

  // Reports fecthing function that fetches reports made by user in ReportsScreen
  const fetchReports = async () => {
    setReportsLoading(true);
    setReportsError(null);
    const response = await supabase.from('reports').select('*').order('created_at', { ascending: false });
    console.log('Fetched reports:', response.data, 'Error:', response.error);
    console.log('Supabase fetchReports raw response:', response);
    if (response.error) setReportsError(response.error.message);
    if (response.data) setReports(response.data);
    setReportsLoading(false);
  };

  useEffect(() => {
    const checkAdmin = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from('users')
        .select('is_admin')
        .eq('id', user.id)
        .single();
      if (!error && data && data.is_admin) {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    };

    checkAdmin();
    fetchReports();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchAll();
    }
    // eslint-disable-next-line
  }, [isAdmin]);

  const fetchAll = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchPosts(),
      fetchComments(),
      fetchUsers(),
      fetchScans(),
      fetchEvents(),
      fetchReports(),
    ]);
    setRefreshing(false);
  };

  const fetchPosts = async () => {
    setPostsLoading(true);
    setPostsError(null);
    const { data, error } = await supabase.from('forum_messages').select('*').order('created_at', { ascending: false });
    if (error) setPostsError(error.message);
    if (data) setPosts(data);
    setPostsLoading(false);
  };
  const fetchComments = async () => {
    setCommentsLoading(true);
    setCommentsError(null);
    const { data, error } = await supabase.from('forum_comments').select('*').order('created_at', { ascending: false });
    if (error) setCommentsError(error.message);
    if (data) setComments(data);
    setCommentsLoading(false);
  };
  const fetchUsers = async () => {
    setUsersLoading(true);
    const { data, error } = await supabase.from('users').select('id, email, is_admin').order('email');
    if (error) {
      setUsers([]);
      setUsersError(error.message);
    } else if (data) {
      setUsers(data);
      setUsersError(null);
      // Debug: log data
      console.log('Fetched users:', data);
    }
    setUsersLoading(false);
  };
  const fetchScans = async () => {
    setScansLoading(true);
    const { data, error } = await supabase.from('scans').select('*').order('created_at', { ascending: false });
    if (!error && data) setScans(data);
    setScansLoading(false);
  };
  const fetchEvents = async () => {
    setEventsLoading(true);
    setEventsError(null);
    const { data, error } = await supabase.from('events').select('*').order('date', { ascending: false });
    if (error) setEventsError(error.message);
    if (data) setEvents(data);
    setEventsLoading(false);
  };

  // Moderation actions
  const deletePost = async (id: string) => {
    if (!id) return;
    await supabase.from('forum_messages').delete().eq('id', id);
    fetchPosts();
  };
  const deleteComment = async (id: string) => {
    if (!id) return;
    await supabase.from('forum_comments').delete().eq('id', id);
    fetchComments();
  };
  // User management actions
  const toggleAdmin = async (id: string, current: boolean) => {
    await supabase.from('users').update({ is_admin: !current }).eq('id', id);
    fetchUsers();
  };
  // Scan review actions
  const deleteScan = async (id: string) => {
    await supabase.from('scans').delete().eq('id', id);
    fetchScans();
  };

  // Modal open handler
  const openModal = (item: any) => {
    setModalData(item);
    setModalVisible(true);
  };
  // Modal close handler
  const closeModal = () => {
    setModalVisible(false);
    setModalData(null);
  };

  // Logout handler
  const handleLogout = async () => {
    await supabase.auth.signOut();
    // Reload the app to force auth check
    if (Updates?.reloadAsync) {
      Updates.reloadAsync();
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#388e3c" />
      </View>
    );
  }

  if (!isAdmin) {
    return (
      <View style={styles.centered}>
        <Text style={styles.denied}>Access Denied: Admins only.</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, isDark && { backgroundColor: '#181818' }]}> 
      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <Text style={[styles.title, isDark && { color: '#a5d6a7' }]}>Admin Panel</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {toggleTheme && (
            <TouchableOpacity style={styles.themeToggleBtn} onPress={toggleTheme}>
              <Text style={[styles.themeToggleText, isDark && { color: '#a5d6a7' }]}>{isDark ? '☀️' : '🌙'}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={[styles.logoutText, isDark && { color: '#ef9a9a' }]}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 12 }}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 10,
              paddingHorizontal: 18,
              borderBottomWidth: tab === t.key ? 3 : 0,
              borderBottomColor: tab === t.key ? (isDark ? '#66bb6a' : '#388e3c') : 'transparent',
              marginHorizontal: 6,
              backgroundColor: tab === t.key ? (isDark ? '#263238' : '#e8f5e9') : 'transparent',
              borderRadius: 12,
            }}
            onPress={() => setTab(t.key)}
          >
            <MaterialCommunityIcons name={t.icon as any} size={20} color={tab === t.key ? (isDark ? '#66bb6a' : '#388e3c') : isDark ? '#aaa' : '#444'} style={{ marginRight: 6 }} />
            <Text style={{ color: tab === t.key ? (isDark ? '#66bb6a' : '#388e3c') : isDark ? '#aaa' : '#444', fontWeight: 'bold', fontSize: 16 }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {tab === 'Reports' && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, isDark && { color: '#a5d6a7' }]}>User Reports</Text>
          {reportsLoading ? <ActivityIndicator color="#388e3c" /> : null}
          <FlatList
            data={reports}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.itemRow, isDark && { backgroundColor: '#23272f', borderColor: '#333' }]}
                onPress={() => openModal(item)}
              >
                <Text style={[styles.itemText, isDark && { color: '#e0e0e0' }]}>Type: {item.type} | Reason: {item.reason}</Text>
                <Text style={[styles.itemText, isDark && { color: '#bbb' }]}>Reported: {new Date(item.created_at).toLocaleString()}</Text>
              </Pressable>
            )}
            ListEmptyComponent={reportsLoading ? null : <Text style={[styles.emptyText, isDark && { color: '#888' }]}>No reports found.</Text>}
            refreshing={reportsLoading}
            onRefresh={fetchReports}
          />
        </View>
      )}
      {tab === 'Moderation' && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, isDark && { color: '#a5d6a7' }]}>Forum Posts</Text>
          {postsError && <Text style={{ color: isDark ? '#ef9a9a' : 'red' }}>Error: {postsError}</Text>}
          {postsLoading ? <ActivityIndicator color="#388e3c" /> : null}
          <FlatList
            data={posts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable style={[styles.itemRow, isDark && { backgroundColor: '#23272f', borderColor: '#333' }]} onPress={() => openModal(item)}>
                <Text style={[styles.itemText, isDark && { color: '#e0e0e0' }]} numberOfLines={2} ellipsizeMode="tail">
                  <Text style={[styles.itemAuthor, isDark && { color: '#81c784' }]}>{(item.username || item.user || item.created_by || 'Unknown')}</Text>
                  {': '}{item.message}
                </Text>
                <TouchableOpacity onPress={() => Alert.alert('Delete Post?', 'Are you sure?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deletePost(item.id) },
                ])}>
                  <Text style={[styles.deleteBtn, isDark && { color: '#ef9a9a' }]}>Delete</Text>
                </TouchableOpacity>
              </Pressable>
            )}
            ListEmptyComponent={postsLoading ? null : <Text style={[styles.emptyText, isDark && { color: '#888' }]}>No posts found.</Text>}
            refreshing={postsLoading}
            onRefresh={fetchPosts}
            style={{ marginBottom: 16 }}
          />
          <Text style={[styles.sectionTitle, isDark && { color: '#a5d6a7' }]}>Comments</Text>
          {commentsError && <Text style={{ color: isDark ? '#ef9a9a' : 'red' }}>Error: {commentsError}</Text>}
          {commentsLoading ? <ActivityIndicator color="#388e3c" /> : null}
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable style={[styles.itemRow, isDark && { backgroundColor: '#23272f', borderColor: '#333' }]} onPress={() => openModal(item)}>
                <Text style={[styles.itemText, isDark && { color: '#e0e0e0' }]} numberOfLines={2} ellipsizeMode="tail">
                  <Text style={[styles.itemAuthor, isDark && { color: '#81c784' }]}>{(item.username || item.user || item.created_by || 'Unknown')}</Text>
                  {': '}{item.message}
                </Text>
                <TouchableOpacity onPress={() => Alert.alert('Delete Comment?', 'Are you sure?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deleteComment(item.id) },
                ])}>
                  <Text style={[styles.deleteBtn, isDark && { color: '#ef9a9a' }]}>Delete</Text>
                </TouchableOpacity>
              </Pressable>
            )}
            ListEmptyComponent={commentsLoading ? null : <Text style={[styles.emptyText, isDark && { color: '#888' }]}>No comments found.</Text>}
            refreshing={commentsLoading}
            onRefresh={fetchComments}
          />
          {/* Info Modal */}
          <Modal
            visible={modalVisible}
            transparent
            animationType="fade"
            onRequestClose={closeModal}
          >
            <View style={[styles.modalOverlay, isDark && { backgroundColor: 'rgba(24,26,32,0.85)' }] }>
              <View style={[styles.modalContent, isDark && { backgroundColor: '#23272f' }] }>
                <Text style={[styles.modalTitle, isDark && { color: '#a5d6a7' }]}>Details</Text>
                {modalData && Object.entries(modalData).map(([key, value]) => (
                  <Text key={key} style={[styles.modalText, isDark && { color: '#e0e0e0' }]}><Text style={{fontWeight:'bold'}}>{key}:</Text> {String(value)}</Text>
                ))}
                <TouchableOpacity style={styles.modalCloseBtn} onPress={closeModal}>
                  <Text style={styles.modalCloseText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      )}
      {tab === 'Users' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>User Management</Text>
          {usersError && <Text style={{ color: 'red' }}>Error: {usersError}</Text>}
          {usersLoading ? <ActivityIndicator color="#388e3c" /> : null}
          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={[styles.itemRow, isDark && { backgroundColor: '#23272f', borderColor: '#333' }]}> 
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Text style={[styles.itemText, item.is_admin && styles.adminEmail, isDark && { color: '#e0e0e0' }]}>{item.email}</Text>
                  {item.is_admin && (
                    <View style={[styles.adminBadge, isDark && { backgroundColor: '#333' }]}> 
                      <Text style={[styles.adminBadgeText, isDark && { color: '#a5d6a7' }]}>Admin</Text>
                    </View>
                  )}
                </View>
                <View style={{ flexDirection: 'row' }}>
                  <TouchableOpacity onPress={() => toggleAdmin(item.id, item.is_admin)}>
                    <Text style={[styles.actionBtn, isDark && { color: '#81c784' }]}>{item.is_admin ? 'Revoke Admin' : 'Make Admin'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            ListEmptyComponent={usersLoading ? null : <Text style={styles.emptyText}>No users found.</Text>}
            refreshing={usersLoading}
            onRefresh={fetchUsers}
          />
        </View>
      )}
      {tab === 'Scans' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Scans</Text>
          {scansLoading ? <ActivityIndicator color="#388e3c" /> : null}
          <FlatList
            data={scans}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.itemRow}>
                <Text style={styles.itemText}>{item.result || item.id}</Text>
                <TouchableOpacity onPress={() => Alert.alert('Delete Scan?', 'Are you sure?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deleteScan(item.id) },
                ])}>
                  <Text style={styles.deleteBtn}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={scansLoading ? null : <Text style={styles.emptyText}>No scans found.</Text>}
            refreshing={scansLoading}
            onRefresh={fetchScans}
          />
        </View>
      )}
      {tab === 'Events' && (
        <View style={{ flex: 1, padding: 16 }}>
          {eventsLoading ? (
            <ActivityIndicator size="large" color={isDark ? '#66bb6a' : '#388e3c'} />
          ) : eventsError ? (
            <Text style={{ color: '#e53935', textAlign: 'center', marginTop: 20 }}>{eventsError}</Text>
          ) : (
            <FlatList
              data={events}
              keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
              renderItem={({ item }) => (
                <View style={{ backgroundColor: isDark ? '#232323' : '#fff', borderRadius: 14, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 }}>
                  <Text style={{ fontWeight: 'bold', fontSize: 18, color: isDark ? '#66bb6a' : '#388e3c' }}>{item.title}</Text>
                  <Text style={{ color: isDark ? '#aaa' : '#444', marginTop: 4 }}>{item.description}</Text>
                  <Text style={{ color: isDark ? '#bbb' : '#666', marginTop: 4, fontSize: 13 }}>Date: {item.date}</Text>
                  {item.location && <Text style={{ color: isDark ? '#bbb' : '#666', fontSize: 13 }}>Location: {item.location}</Text>}
                </View>
              )}
              ListEmptyComponent={<Text style={{ color: isDark ? '#aaa' : '#888', textAlign: 'center', marginTop: 30 }}>No events found.</Text>}
            />
          )}
        </View>
      )}
      <TouchableOpacity style={styles.refreshBtn} onPress={fetchAll} disabled={refreshing}>
        <Text style={styles.refreshText}>{refreshing ? 'Refreshing...' : 'Refresh'}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    backgroundColor: '#e8f5e9',
    paddingTop: 40,
    width: '100%', // Ensure container takes full width
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#388e3c',
    marginBottom: 16,
  },
  denied: {
    color: '#d32f2f',
    fontWeight: 'bold',
    fontSize: 18,
  },
  tabBar: {
    flexDirection: 'row',
    marginBottom: 12,
    backgroundColor: '#c8e6c9',
    borderRadius: 8,
    overflow: 'hidden',
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 18,
  },
  tabActive: {
    backgroundColor: '#388e3c',
  },
  tabText: {
    color: '#388e3c',
    fontWeight: 'bold',
    fontSize: 16,
  },
  tabTextActive: {
    color: '#fff',
  },
  section: {
    marginBottom: 24,
    paddingHorizontal: 10,
    width: '100%', // Ensure section takes full width
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#388e3c',
    marginBottom: 8,
    marginTop: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 10,
    borderRadius: 12,
    shadowColor: '#388e3c',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
    width: '100%',
    minHeight: 56,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  itemText: {
    flex: 1,
    color: '#222',
    fontSize: 16,
    flexWrap: 'wrap',
    fontFamily: 'System',
  },
  itemAuthor: {
    fontWeight: 'bold',
    color: '#388e3c',
    fontSize: 16,
  },
  deleteBtn: {
    color: '#d32f2f',
    fontWeight: 'bold',
    marginLeft: 12,
  },
  actionBtn: {
    color: '#388e3c',
    fontWeight: 'bold',
    marginLeft: 12,
  },
  emptyText: {
    color: '#888',
    textAlign: 'center',
    marginVertical: 10,
  },
  refreshBtn: {
    backgroundColor: '#388e3c',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    margin: 16,
  },
  refreshText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#388e3c',
    marginBottom: 12,
  },
  modalText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 6,
  },
  modalCloseBtn: {
    alignSelf: 'center',
    marginTop: 18,
    backgroundColor: '#388e3c',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
  modalCloseText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  adminBadge: {
    backgroundColor: '#388e3c',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
    alignSelf: 'center',
  },
  adminBadgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  adminEmail: {
    color: '#388e3c',
    fontWeight: 'bold',
  },
  themeToggleBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  themeToggleText: {
    fontSize: 22,
    color: '#388e3c',
    fontWeight: 'bold',
  },
  logoutBtn: {
    marginLeft: 10,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'transparent',
  },
  logoutText: {
    color: '#d32f2f',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default AdminScreen;
