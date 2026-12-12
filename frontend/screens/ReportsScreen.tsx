import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Alert, StyleSheet, Image, Modal, FlatList, Dimensions, ImageBackground, ScrollView } from 'react-native';
import { useTheme } from '../ThemeContext';
import { supabase } from '../supabaseClient';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import AppText from '../components/AppText';

const REPORT_TYPES = [
  { label: 'Forum Post (forum_messages)', value: 'forum_post' },
  { label: 'Forum Comment (forum_comments)', value: 'forum_comment' },
  { label: 'Event', value: 'event' },
  { label: 'Message', value: 'chat_message' },
];

const REPORT_REASONS = [
  "Violence, abuse, and criminal exploitation",
  "Hate and harassment",
  "Suicide and self-harm",
  "Disordered eating and unhealthy body image",
  "Dangerous activities and challenges",
  "Nudity and sexual content",
  "Shocking and graphic content",
  "Misinformation",
  "Deceptive behavior and spam",
  "Regulated goods and activities",
  "Frauds and scams",
  "Sharing personal information",
  "Counterfeits and intellectual property",
  "Undisclosed branded content",
  "Other",
    "Undisclosed"
];

const ReportsScreen: React.FC = () => {
  const [showMyReportsModal, setShowMyReportsModal] = useState(false);
  const [myReports, setMyReports] = useState<any[]>([]);
  const [loadingMyReports, setLoadingMyReports] = useState(false);

  // Get current user ID from Supabase auth
  const [userId, setUserId] = useState<string | null>(null);
  React.useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id || null);
    });
  }, []);

  // Fetch user's own reports
  const fetchMyReports = async () => {
    if (!userId) return;
    setLoadingMyReports(true);
    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .eq('reporter_id', userId)
      .order('created_at', { ascending: false });
    if (!error && data) setMyReports(data);
    setLoadingMyReports(false);
  };

  // Refetch when toggling or userId changes
  React.useEffect(() => {
    if (showMyReportsModal && userId) fetchMyReports();
  }, [showMyReportsModal, userId]);
  const { theme } = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const { prefillType, prefillContent } = (route as any).params || {};
  const [type, setType] = useState(REPORT_TYPES[0].value);
  const [contentId, setContentId] = useState('');
  const [reason, setReason] = useState('');
  const [selectedReason, setSelectedReason] = useState('');
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [showContentModal, setShowContentModal] = useState(false);
  const [searchContent, setSearchContent] = useState('');
  const [contentList, setContentList] = useState<any[]>([]);
  const [selectedContent, setSelectedContent] = useState<any | null>(null);
  const [showTypeModal, setShowTypeModal] = useState(false);
  // New field for full description
  const [description, setDescription] = useState('');

  // Fetch posts/comments/events when type changes
  React.useEffect(() => {
    if (type === 'forum_post') {
      supabase.from('forum_messages').select('id, username, message').then(({ data }) => setContentList(data || []));
    } else if (type === 'forum_comment') {
      supabase.from('forum_comments').select('id, username, comment').then(({ data }) => setContentList(data || []));
    } else if (type === 'event') {
      supabase.from('events').select('id, title, created_by_username').then(({ data }) => setContentList(data || []));
    } else {
      setContentList([]);
    }
    setSelectedContent(null);
    setContentId('');
  }, [type]);

  // Prefill type and content if provided
  React.useEffect(() => {
    if (prefillType) setType(prefillType);
    if (prefillContent) {
      setSelectedContent(prefillContent);
      setContentId(prefillContent.id);
    }
  }, [prefillType, prefillContent]);

  const pickImageFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImageUri(result.assets[0].uri);
    }
  };

  const pickImageFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Camera permission is required.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadImageToSupabase = async (uri: string, userId: string | null) => {
    if (!uri) return null;
    try {
      const fileName = uri.split('/').pop() || `report_${Date.now()}.jpg`;
      const fileExt = fileName.split('.').pop();
      const storagePath = `reports/${userId || 'anonymous'}_${Date.now()}.${fileExt}`;
      const response = await fetch(uri);
      const blob = await response.blob();
      const { data, error } = await supabase.storage.from('reports').upload(storagePath, blob, {
        cacheControl: '3600',
        upsert: false,
        contentType: blob.type,
      });
      if (error) {
        console.log('Supabase Storage upload error:', error);
        return null;
      }
      const { data: publicUrlData } = supabase.storage.from('reports').getPublicUrl(storagePath);
      return publicUrlData?.publicUrl || null;
    } catch (err) {
      console.log('Image upload error:', err);
      return null;
    }
  };

  const handleSubmit = async () => {
    const finalReason = selectedReason === 'Other' ? reason : selectedReason;
    const finalContentId = selectedContent ? selectedContent.id : contentId;
    if (!type || !finalContentId || !finalReason || !userId) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }
    setSubmitting(true);
    let imageUrl = null;
    if (imageUri) {
      imageUrl = await uploadImageToSupabase(imageUri, userId);
    }
    const { error } = await supabase.from('reports').insert([
      {
        type,
        content_id: finalContentId,
        reporter_id: userId,
        reason: finalReason,
        image_url: imageUrl,
        description: description,
      },
    ]);
    setSubmitting(false);
    if (!error) {
      Alert.alert('Report submitted', 'Thank you for your feedback.');
      setContentId('');
      setReason('');
      setSelectedReason('');
      setImageUri(null);
      setSelectedContent(null);
    } else {
      Alert.alert('Error', 'Failed to submit report.');
    }
  };

  return (
    <View style={{ flex: 1, width: '100%', height: '100%' }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        {/* Header: Use rizza background for top header only */}
        <View style={{ position: 'relative', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, marginBottom: -28 }}>
          <Image
            source={require('../assets/rizza.jpg')}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, zIndex: 0 }}
            resizeMode="cover"
          />
          <View style={{ paddingTop: 54, paddingBottom: 32, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, position: 'relative', zIndex: 1 }}>
            {/* Back Button */}
            <TouchableOpacity
              style={{ position: 'absolute', top: 52, left: 18, zIndex: 10, backgroundColor: theme.card + 'CC', borderRadius: 22, padding: 6 }}
              onPress={() => navigation.goBack()}
            >
              <MaterialCommunityIcons name="arrow-left" size={32} color="#fff" />
            </TouchableOpacity>
            {/* Illustration */}
            <LottieView
              source={require('../assets/report.json')}
              autoPlay
              loop
              style={{ width: 80, height: 80, backgroundColor: 'transparent', marginBottom: 12 }}
            />
            <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', letterSpacing: 1, marginBottom: 2 }}>Submit a Report</AppText>
            <AppText style={{ fontSize: 16, color: '#e8fce8', opacity: 0.92, textAlign: 'center', fontWeight: '500', letterSpacing: 0.2, marginBottom: 2, maxWidth: 300, alignSelf: 'center', paddingHorizontal: 8 }}>Help us keep the community safe by reporting issues</AppText>
          </View>
        </View>
        {/* My Reports Modal */}
        <Modal
          visible={showMyReportsModal}
          animationType="slide"
          transparent
          onRequestClose={() => setShowMyReportsModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[modalContentStyle(theme), { maxHeight: 420, width: '90%', alignSelf: 'center', borderWidth: 2, borderColor: theme.primary + '55' }]}> 
              <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 12, textAlign: 'center' }}>My Sent Reports</AppText>
              {loadingMyReports ? (
                <AppText style={{ color: theme.text, textAlign: 'center', marginVertical: 12 }}>Loading...</AppText>
              ) : myReports.length === 0 ? (
                <AppText style={{ color: theme.text, textAlign: 'center', marginVertical: 12 }}>No reports sent yet.</AppText>
              ) : (
                <FlatList
                  data={myReports}
                  keyExtractor={item => item.id?.toString() ?? Math.random().toString()}
                  renderItem={({ item }) => (
                    <View style={{ backgroundColor: theme.card, borderRadius: 12, padding: 12, marginVertical: 6, shadowColor: theme.primary + '22', shadowOpacity: 0.08, shadowRadius: 2, elevation: 1 }}>
                      <AppText style={{ color: theme.primary, fontWeight: 'bold' }}>Type: <AppText style={{ color: theme.text }}>{item.type}</AppText></AppText>
                      <AppText style={{ color: theme.text }}>Content ID: {item.content_id}</AppText>
                      <AppText style={{ color: theme.text }}>Reason: {item.reason}</AppText>
                      {item.description ? <AppText style={{ color: theme.text }}>Description: {item.description}</AppText> : null}
                      <AppText style={{ color: theme.text, fontSize: 12, opacity: 0.7 }}>Sent: {new Date(item.created_at).toLocaleString()}</AppText>
                    </View>
                  )}
                  contentContainerStyle={{ paddingBottom: 12 }}
                  style={{ width: '100%' }}
                />
              )}
              <TouchableOpacity onPress={() => setShowMyReportsModal(false)} style={{ marginTop: 14, alignItems: 'center' }}>
                <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Close</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        {/* Main Form Card */}
        <View style={{ backgroundColor: theme.mode === 'dark' ? theme.card : '#fffDEE', borderRadius: 32, paddingVertical: 44, paddingHorizontal: 22, alignItems: 'center', width: '96%', maxWidth: 480, alignSelf: 'center', shadowColor: theme.primary + '99', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.22, shadowRadius: 24, elevation: 12, marginTop: 0, minHeight: 800 }}>
          <View style={styles.formGroup}>
            <AppText style={[styles.label, { color: theme.text }]}>Content</AppText>
            {(type === 'forum_post' || type === 'forum_comment' || type === 'event') ? (
              <TouchableOpacity
                style={[
                  inputStyle(theme),
                  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', minWidth: 0, marginLeft: 0, marginRight: 0 }
                ]}
                onPress={() => setShowContentModal(true)}
              >
                <AppText style={{ color: selectedContent ? theme.text : (theme.mode === 'dark' ? '#aaa' : theme.text + '99'), fontSize: 16 }}>
                  {selectedContent
                    ? (type === 'forum_post'
                        ? `${selectedContent.username}: ${selectedContent.message}`
                        : type === 'forum_comment'
                          ? `${selectedContent.username}: ${selectedContent.comment}`
                          : type === 'event'
                            ? `${selectedContent.title} (${selectedContent.created_by_username || 'Unknown'})`
                            : '')
                    : `Select a ${type === 'forum_post' ? 'post' : type === 'forum_comment' ? 'comment' : type === 'event' ? 'event' : 'content'}`}
                </AppText>
                <MaterialCommunityIcons name="chevron-down" size={22} color={theme.primary} />
              </TouchableOpacity>
            ) : (
              <TextInput
                style={[
                  inputStyle(theme),
                  { width: '100%', minWidth: 0, marginLeft: 0, marginRight: 0, fontFamily: 'SFProDisplaySemibold' }
                ]}
                value={contentId}
                onChangeText={setContentId}
                placeholder="Enter the ID of the content"
                placeholderTextColor={theme.mode === 'dark' ? '#aaa' : theme.text + '99'}
              />
            )}
          </View>
          <View style={styles.formGroup}>
            <AppText style={[styles.label, { color: theme.text }]}>Reason</AppText>
            <TouchableOpacity
              style={[
                inputStyle(theme),
                { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', minWidth: 0, marginLeft: 0, marginRight: 0 }
              ]}
              onPress={() => setShowReasonModal(true)}
            >
              <AppText style={{ color: selectedReason ? theme.text : (theme.mode === 'dark' ? '#aaa' : theme.text + '99'), fontSize: 16 }}>
                {selectedReason ? selectedReason : 'Select a reason'}
              </AppText>
              <MaterialCommunityIcons name="chevron-down" size={22} color={theme.primary} />
            </TouchableOpacity>
            {selectedReason === 'Other' && (
              <TextInput
                style={[
                  inputStyle(theme),
                  { marginTop: 8, width: '100%', minWidth: 0, marginLeft: 0, marginRight: 0, fontFamily: 'SFProDisplaySemibold' }
                ]}
                value={reason}
                onChangeText={setReason}
                placeholder="Describe the issue"
                placeholderTextColor={theme.mode === 'dark' ? '#aaa' : theme.text + '99'}
                multiline
              />
            )}
            {/* Full Description Field */}
            <View style={{ marginTop: 12 }}>
              <AppText style={[styles.label, { color: theme.text }]}>Description</AppText>
              <TextInput
                style={[
                  inputStyle(theme),
                  { minHeight: 60, maxHeight: 120, width: '100%', textAlignVertical: 'top', fontFamily: 'SFProDisplaySemibold' }
                ]}
                value={description}
                onChangeText={setDescription}
                placeholder="Write in full what is being reported..."
                placeholderTextColor={theme.mode === 'dark' ? '#aaa' : theme.text + '99'}
                multiline
              />
            </View>
          </View>
          <View style={{ flexDirection: 'row', marginBottom: 12, alignItems: 'center', justifyContent: 'center' }}>
            <TouchableOpacity onPress={pickImageFromGallery} style={{ marginRight: 18, alignItems: 'center' }}>
              <MaterialCommunityIcons name="image" size={28} color={theme.primary} />
              <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 13, marginTop: 2 }}>
                Gallery
              </AppText>
            </TouchableOpacity>
            <TouchableOpacity onPress={pickImageFromCamera} style={{ alignItems: 'center' }}>
              <MaterialCommunityIcons name="camera" size={28} color={theme.primary} />
              <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 13, marginTop: 2 }}>
                Camera
              </AppText>
            </TouchableOpacity>
          </View>
          {imageUri && (
            <Image source={{ uri: imageUri }} style={{ width: 120, height: 120, borderRadius: 10, marginBottom: 10 }} />
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', width: '100%', marginTop: 24, marginBottom: 10 }}>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: theme.primary, marginRight: 12 }]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 17 }}>
                {submitting ? 'Submitting...' : 'Submit Report'}
              </AppText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: theme.primary, marginLeft: 12 }]}
              onPress={() => setShowMyReportsModal(true)}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                View My Sent Reports
              </AppText>
            </TouchableOpacity>
          </View>
        </View>
        {/* Reason Modal */}
        <Modal visible={showReasonModal} animationType="slide" transparent onRequestClose={() => setShowReasonModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={modalContentStyle(theme)}> 
              <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 12, textAlign: 'center' }}>Select a reason</AppText>
              <FlatList
                data={REPORT_REASONS}
                keyExtractor={item => item}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.mode === 'dark' ? '#333' : '#eee' }}
                    onPress={() => {
                      setSelectedReason(item);
                      setShowReasonModal(false);
                    }}
                  >
                    <AppText style={{ fontSize: 16, color: theme.text }}>{item}</AppText>
                  </TouchableOpacity>
                )}
              />
              <TouchableOpacity onPress={() => setShowReasonModal(false)} style={{ marginTop: 10, alignItems: 'center' }}>
                <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Cancel</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        {/* Content Modal */}
        <Modal visible={showContentModal} animationType="slide" transparent onRequestClose={() => setShowContentModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[modalContentStyle(theme), { borderWidth: 2, borderColor: theme.primary + '55' }]}> 
              <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 12, textAlign: 'center' }}>Select {type === 'forum_post' ? 'a post' : type === 'forum_comment' ? 'a comment' : type === 'event' ? 'an event' : 'content'}</AppText>
              <TextInput
                style={[inputStyle(theme), { marginBottom: 10, fontFamily: 'SFProDisplaySemibold' }]}
                value={searchContent}
                onChangeText={setSearchContent}
                placeholder={`Search by author or text...`}
                placeholderTextColor={theme.mode === 'dark' ? '#aaa' : theme.text + '99'}
              />
              <FlatList
                data={contentList.filter(item => {
                  let text = '';
                  if (type === 'forum_post') text = `${item.username} ${item.message}`;
                  else if (type === 'forum_comment') text = `${item.username} ${item.comment}`;
                  else if (type === 'event') text = `${item.title} ${item.created_by_username || ''}`;
                  return text.toLowerCase().includes(searchContent.toLowerCase());
                })}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={{
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: theme.mode === 'dark' ? '#333' : '#eee',
                      backgroundColor: selectedContent && selectedContent.id === item.id ? theme.secondary + '33' : theme.card,
                    }}
                    onPress={() => {
                      setSelectedContent(item);
                      setShowContentModal(false);
                    }}
                  >
                    <AppText style={{ fontSize: 16, color: theme.text, fontWeight: selectedContent && selectedContent.id === item.id ? 'bold' : 'normal' }}>
                      {type === 'forum_post'
                        ? `${item.username}: ${item.message}`
                        : type === 'forum_comment'
                          ? `${item.username}: ${item.comment}`
                          : type === 'event'
                            ? `${item.title} (${item.created_by_username || 'Unknown'})`
                            : ''}
                    </AppText>
                  </TouchableOpacity>
                )}
              />
              <TouchableOpacity onPress={() => setShowContentModal(false)} style={{ marginTop: 10, alignItems: 'center' }}>
                <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Cancel</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        {/* Type Modal */}
        <Modal visible={showTypeModal} animationType="slide" transparent onRequestClose={() => setShowTypeModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[modalContentStyle(theme), { borderWidth: 2, borderColor: theme.primary + '55' }]}>
              <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 12, textAlign: 'center' }}>Select a type</AppText>
              <FlatList
                data={REPORT_TYPES}
                keyExtractor={item => item.value}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={{
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: theme.mode === 'dark' ? '#333' : '#eee',
                      backgroundColor: type === item.value ? theme.secondary + '33' : theme.card,
                    }}
                    onPress={() => {
                      setType(item.value);
                      setShowTypeModal(false);
                    }}
                  >
                    <AppText style={{ fontSize: 16, color: theme.text, fontWeight: type === item.value ? 'bold' : 'normal' }}>{item.label}</AppText>
                  </TouchableOpacity>
                )}
              />
              <TouchableOpacity onPress={() => setShowTypeModal(false)} style={{ marginTop: 10, alignItems: 'center' }}>
                <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Cancel</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </View>
  );
};

// Define a type for the theme object
interface Theme {
  card: string;
  text: string;
  primary: string;
  secondary?: string;
  mode?: string;
}

// Dynamic style functions (outside StyleSheet.create)
const inputStyle = (theme: Theme) => ({
  borderRadius: 8,
  borderWidth: 1,
  borderColor: theme.mode === 'dark' ? '#444' : '#ccc',
  padding: 10,
  fontSize: 16,
  backgroundColor: theme.card,
  color: theme.text,
});
const windowWidth = Dimensions.get('window').width;
const windowHeight = Dimensions.get('window').height;
const modalContentStyle = (theme: Theme) => ({
  width: windowWidth * 0.9,
  maxHeight: windowHeight * 0.8,
  borderRadius: 18,
  padding: 18,
  backgroundColor: theme.card,
});
const cardStyle = (theme: Theme) => ({
  backgroundColor: theme.card,
  borderRadius: 18,
  padding: 18,
  marginBottom: 14,
  shadowColor: theme.primary,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.08,
  shadowRadius: 6,
  elevation: 2,
});

const styles = StyleSheet.create({
  container: { flex: 1, padding: 18 },
  title: { fontSize: 26, fontWeight: 'bold', marginBottom: 0, textAlign: 'center' },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 16, fontWeight: 'bold', marginBottom: 6 },
  submitBtn: { borderRadius: 16, paddingVertical: 18, paddingHorizontal: 24, alignItems: 'center', marginTop: 24, marginBottom: 10, minWidth: 180 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.2)', justifyContent: 'center', alignItems: 'center' },
});

export default ReportsScreen;