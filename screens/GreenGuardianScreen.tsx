// Welcome to the Green Guardian screen!
// Here, you can report environmental issues in your community and help make a difference.
// Pick an issue type, add a description, and snap a photo if you want—it's all about making it easy to protect your local environment.
// You can view, edit, or delete your past reports, and see inspiring quotes to keep you motivated.
// The design is friendly and clear, with soft backgrounds and simple controls for everyone.
// If you want to tweak features or styles, just update the cards and buttons below.
// This screen is all about empowering you to be a guardian of nature—no tech talk, just real impact!
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Image, ActivityIndicator, Platform, ScrollView, Alert, Animated, Modal } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../supabaseClient';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { useTheme } from '../ThemeContext';
import LottieView from 'lottie-react-native';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';
import AppText from '../components/AppText';

const GUARDIAN_ISSUE_TYPES = [
  'Illegal Landfill',
  'Overflowing Bins',
  'Improper Litter Disposal',
  'Pollution',
  'Deforestation',
  'Other',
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

const GreenGuardianScreen: React.FC = () => {
  const navigation = useNavigation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme.mode === 'dark';
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [lastReport, setLastReport] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [userReports, setUserReports] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [editImage, setEditImage] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [reportToDelete, setReportToDelete] = useState<any>(null);
  const [showAllReports, setShowAllReports] = useState(false);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (success) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        setTimeout(() => {
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }).start();
        }, 1000);
      });
    }
  }, [success]);

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % ENV_QUOTES.length);
    }, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, []);

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Media library permission is required!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Camera permission is required!');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
    }
  };

  // Utility function to upload image to Supabase Storage and return the public URL
  const uploadImageToSupabase = async (uri: string, userId: string | null) => {
    if (!uri) {
      Alert.alert('Upload Error', 'No image URI provided.');
      console.log('[Upload] No image URI provided');
      return null;
    }
    console.log('[Upload] Starting upload for URI:', uri);
    try {
      const fileName = uri.split('/').pop() || `image_${Date.now()}.jpg`;
      const fileExt = fileName.split('.').pop();
      const storagePath = `guardian/${userId || 'anonymous'}_${Date.now()}.${fileExt}`;
      let uploadData;
      let contentType = 'image/jpeg';
      if (uri.startsWith('file://')) {
        // Local file: use expo-file-system to read as base64, then upload as FormData
        try {
          const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
          const formData = new FormData();
          formData.append('file', {
            uri,
            name: fileName,
            type: contentType,
          } as any);
          uploadData = formData;
          console.log('[Upload] FormData created for local file:', formData);
        } catch (fsErr) {
          const errMsg = (fsErr as any).message || JSON.stringify(fsErr);
          Alert.alert('Upload Error', 'Failed to read local image: ' + errMsg);
          console.log('[Upload] Local file read error:', fsErr);
          return null;
        }
      } else {
        // Remote URL: use fetch
        try {
          const response = await fetch(uri);
          const blob = await response.blob();
          uploadData = blob;
          contentType = blob.type;
          console.log('[Upload] Blob created from remote URL:', blob);
        } catch (fetchErr) {
          const errMsg = (fetchErr as any).message || JSON.stringify(fetchErr);
          Alert.alert('Upload Error', 'Failed to fetch image blob: ' + errMsg);
          console.log('[Upload] Image fetch error:', fetchErr);
          return null;
        }
      }
      // Supabase Storage upload
      const { data, error } = await supabase.storage.from('guardian').upload(storagePath, uploadData, {
        cacheControl: '3600',
        upsert: false,
        contentType,
      });
      if (error) {
        Alert.alert('Upload Error', error.message || JSON.stringify(error));
        console.log('[Upload] Supabase Storage upload error:', error);
        return null;
      }
      console.log('[Upload] Upload response data:', data);
      const { data: publicUrlData } = supabase.storage.from('guardian').getPublicUrl(storagePath);
      console.log('[Upload] Public URL data:', publicUrlData);
      return publicUrlData?.publicUrl || null;
    } catch (err) {
      const errMsg = (err as any).message || JSON.stringify(err);
      Alert.alert('Upload Error', errMsg);
      console.log('[Upload] Image upload error:', err);
      return null;
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    setSuccess(false);
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      let imageUrl = null;
      if (image) {
        imageUrl = await uploadImageToSupabase(image, user?.id || null);
        if (!imageUrl) throw new Error('Failed to upload image.');
      }
      const reportData = {
        user_id: user?.id || null,
        issue_type: issueType,
        description,
        image_url: imageUrl,
        created_at: new Date().toISOString(),
      };
      const { error } = await supabase.from('greenspace_guardian').insert([
        reportData
      ]);
      if (error) throw error;
      setLastReport(reportData);
      setSuccess(true);
      setIssueType('');
      setDescription('');
      setImage(null);
      setTimeout(() => {
        setSuccess(false);
        navigation.goBack();
      }, 1200);
    } catch (e: any) {
      setError(e.message || 'Failed to submit report.');
      Alert.alert('Submit Error', e.message || JSON.stringify(e));
      console.log('Submit error:', e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewReports = async () => {
    setModalVisible(true);
    setLoadingReports(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) {
        setUserReports([]);
        setLoadingReports(false);
        return;
      }
      const { data, error } = await supabase
        .from('greenspace_guardian')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) {
        setUserReports([]);
      } else {
        setUserReports(data || []);
      }
    } catch (err) {
      setUserReports([]);
    }
    setLoadingReports(false);
  };

  const handleEditReport = (report: any) => {
    setSelectedReport(report);
    setEditDescription(report.description);
    setEditImage(report.image_url || null);
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedReport) return;
    setEditLoading(true);
    try {
      let imageUrl = editImage;
      // If image is a local URI, upload to Supabase
      if (editImage && editImage.startsWith('file://')) {
        const { data: { user } } = await supabase.auth.getUser();
        imageUrl = await uploadImageToSupabase(editImage, user?.id || null);
        if (!imageUrl) throw new Error('Failed to upload image.');
      }
      const { error } = await supabase
        .from('greenspace_guardian')
        .update({ description: editDescription, image_url: imageUrl })
        .eq('id', selectedReport.id);
      if (error) throw error;
      // Refresh reports
      await handleViewReports();
      setEditModalVisible(false);
      setSelectedReport(null);
    } catch (e: any) {
      Alert.alert('Edit Error', e.message || 'Failed to edit report.');
    }
    setEditLoading(false);
  };

  const handleDeleteReport = (report: any) => {
    setReportToDelete(report);
    setDeleteModalVisible(true);
  };

  const confirmDeleteReport = async () => {
    if (!reportToDelete) return;
    try {
      const { error } = await supabase
        .from('greenspace_guardian')
        .delete()
        .eq('id', reportToDelete.id);
      if (error) throw error;
      await handleViewReports();
      setSelectedReport(null);
    } catch (e: any) {
      Alert.alert('Delete Error', e.message || 'Failed to delete report.');
    }
    setDeleteModalVisible(false);
    setReportToDelete(null);
  };

  React.useEffect(() => {
    if (modalVisible) setShowAllReports(false);
  }, [modalVisible]);

  return (
    <View style={{ flex: 1 }}>
      {/* Single seamless background image for entire screen */}
      <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', zIndex: 0 }]} 
        resizeMode="cover"
      />
      {/* Main content rendered above background */}
      {/* Solid Green Header */}
      <View style={{ backgroundColor: 'transparent', paddingTop: 48, paddingBottom: 44, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, shadowColor: theme.primary, shadowOpacity: 0.12, shadowRadius: 10, elevation: 8 }}>
        <LottieView
          source={require('../assets/shield.json')}
          autoPlay
          loop
          style={{ width: 110, height: 110, backgroundColor: 'transparent', marginBottom: 8 }}
        />
        <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 6 }}>Green Guardian</AppText>
        <AppText style={{ fontSize: 16, color: '#fff', opacity: 0.85 }}>Report environmental issues and help protect your community</AppText>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', top: 56, left: 16, backgroundColor: '#fff', borderRadius: 20, padding: 4 }}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
        <View style={{ position: 'absolute', top: 56, right: 16 }}>
          <TouchableOpacity onPress={toggleTheme} style={{ padding: 6, borderRadius: 20, backgroundColor: '#fff', elevation: 2 }}>
            <MaterialCommunityIcons name={isDark ? "white-balance-sunny" : "moon-waning-crescent"} size={26} color={theme.primary} />
          </TouchableOpacity>
        </View>
      </View>
      {/* Main Content Card Overlapping Header */}
      <View style={{
        backgroundColor: isDark ? '#181A20' : '#e0e0e0', // darker for dark mode, subtle for light
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        padding: 24,
        marginTop: -32, // moved even closer, more overlap
        marginHorizontal: 0,
        shadowColor: theme.primary, // subtle green shadow
        shadowOpacity: 0.18,
        shadowRadius: 18,
        elevation: 12,
        flex: 1,
        minHeight: 0,
      }}>
        {/* Divider for extra clarity */}
        <View style={{ height: 12 }} />
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">


        {/* Rotating Environmental Quote */}
        <View style={[styles.quoteBox, { backgroundColor: isDark ? '#232323' : '#e8f5e9', borderColor: isDark ? '#333' : '#b2dfdb', borderWidth: 1 }]}> 
          <AppText style={{ color: isDark ? '#fff' : '#388e3c', fontSize: 16, fontStyle: 'italic', textAlign: 'center' }}>
            {ENV_QUOTES[quoteIdx]}
          </AppText>
        </View>
        <View style={[styles.cardBox, { backgroundColor: theme.card, borderWidth: 0, borderColor: 'transparent' }]}>
          <AppText style={styles.title}>Report Environmental Issue</AppText>
          <AppText style={{ color: theme.text, fontWeight: 'bold', marginBottom: 6 }}>Issue Type</AppText>
          <View style={styles.issueTypeRow}>
            {GUARDIAN_ISSUE_TYPES.map(type => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.issueTypeBtn,
                  issueType === type
                    ? { backgroundColor: '#388e3c' }
                    : isDark
                      ? { backgroundColor: '#232323', borderWidth: 1, borderColor: '#444' }
                      : { backgroundColor: '#e0e0e0' },
                ]}
                onPress={() => setIssueType(type)}
              >
                <AppText style={{ color: issueType === type ? '#fff' : isDark ? '#eee' : '#222', fontWeight: 'bold' }}>{type}</AppText>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={[styles.input, { color: theme.text, backgroundColor: theme.card, fontFamily: 'SFProDisplaySemibold' }]}
            placeholder="Description (required)"
            placeholderTextColor="#888"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />
          <View style={styles.imageRow}>
            <TouchableOpacity style={styles.imageBtnCamera} onPress={handleTakePhoto}>
              <MaterialCommunityIcons name="camera" size={22} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.imageBtnGallery} onPress={handlePickImage}>
              <MaterialCommunityIcons name="image-multiple" size={22} color="#fff" />
            </TouchableOpacity>
            {image && (
              <View style={styles.imagePreviewBox}>
                <Image source={{ uri: image }} style={styles.imagePreview} />
              </View>
            )}
          </View>
          {error && <AppText style={styles.errorText}>{error}</AppText>}
          {success && (
            <Animated.View style={[styles.successBox, { opacity: fadeAnim }]}> 
              <MaterialCommunityIcons name="check-circle" size={28} color="#43cea2" />
              <AppText style={styles.successText}>Report submitted!</AppText>
            </Animated.View>
          )}
        </View>
        {/* Button Row: View All Reports (left, smaller) and Submit (right, larger) */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.viewReportsBtn}
            onPress={handleViewReports}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="eye" size={22} color="#fff" style={{ marginRight: 6 }} />
            <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>View All Reports</AppText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: submitting || !issueType || !description ? '#a5d6a7' : '#388e3c' }]}
            onPress={handleSubmit}
            disabled={submitting || !issueType || !description}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="send" size={22} color="#fff" style={{ marginRight: 6 }} />
                <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 17 }}>Submit</AppText>
              </>
            )}
          </TouchableOpacity>
        </View>
        </ScrollView>
      </View>
      {/* Modal remains unchanged */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <View style={{ width: '92%', maxWidth: 440, borderRadius: 32, backgroundColor: theme.card, alignItems: 'center', paddingTop: 44, paddingBottom: 18, position: 'relative', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, elevation: 12 }}>
            {/* Floating Icon */}
            <View style={{ position: 'absolute', top: -48, alignSelf: 'center', backgroundColor: theme.primary, borderRadius: 48, width: 96, height: 96, justifyContent: 'center', alignItems: 'center', borderWidth: 6, borderColor: theme.card, zIndex: 10 }}>
              <MaterialCommunityIcons name="book-open-variant" size={54} color={theme.card} />
            </View>
            <AppText style={{ fontWeight: 'bold', fontSize: 24, color: theme.primary, marginTop: 8, marginBottom: 2, textAlign: 'center' }}>Your Reports</AppText>
            <AppText style={{ color: theme.text + '99', fontSize: 15, marginBottom: 12, textAlign: 'center' }}>View and manage your reports</AppText>
            <View style={{ width: '100%', alignItems: 'center', paddingHorizontal: 12 }}>
              {loadingReports ? (
                <ActivityIndicator size="large" color={theme.primary} style={{ marginVertical: 20 }} />
              ) : userReports.length === 0 ? (
                <AppText style={{ marginBottom: 6, color: '#888', fontSize: 16 }}>No reports submitted yet.</AppText>
              ) : (
                <>
                  <ScrollView style={{ maxHeight: 340, width: '100%' }} contentContainerStyle={{ alignItems: 'center', paddingBottom: 8 }}>
                    {(showAllReports ? userReports : userReports.slice(0, 2)).map((report, idx) => (
                      <View key={report.id || idx} style={{ width: '98%', backgroundColor: isDark ? '#181A20' : '#f5f5f5', borderRadius: 18, padding: 14, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, elevation: 2, borderWidth: 1, borderColor: isDark ? '#333' : '#e0e0e0' }}>
                        <AppText style={{ fontWeight: 'bold', color: theme.primary, fontSize: 16, marginBottom: 4 }}>
                          <MaterialCommunityIcons name="alert-decagram" size={18} color={theme.primary} />  {report.issue_type}
                        </AppText>
                        <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 2 }}>{report.description}</AppText>
                        <AppText style={{ fontSize: 12, color: '#888', marginBottom: 2 }}>
                          <MaterialCommunityIcons name="calendar" size={13} color="#888" />  {new Date(report.created_at).toLocaleString()}
                        </AppText>
                        {report.image_url && (
                          <Image source={{ uri: report.image_url }} style={{ width: '100%', height: 110, borderRadius: 10, marginTop: 8, marginBottom: 4, borderWidth: 1, borderColor: theme.primary + '33' }} />
                        )}
                        <View style={{ flexDirection: 'row', marginTop: 10, justifyContent: 'flex-end', gap: 10 }}>
                          <TouchableOpacity onPress={() => handleEditReport(report)} style={{ backgroundColor: theme.primary, borderRadius: 22, paddingVertical: 8, paddingHorizontal: 22, marginRight: 0, elevation: 1 }}>
                            <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 15 }}>Edit</AppText>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteReport(report)} style={{ backgroundColor: '#E53935', borderRadius: 22, paddingVertical: 8, paddingHorizontal: 22, elevation: 1 }}>
                            <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>Delete</AppText>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                  {userReports.length > 2 && !showAllReports && (
                    <TouchableOpacity onPress={() => setShowAllReports(true)} style={{ marginTop: 2, marginBottom: 2, backgroundColor: theme.primary, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 28, alignSelf: 'center' }}>
                      <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 15 }}>See More Reports</AppText>
                    </TouchableOpacity>
                  )}
                  {showAllReports && userReports.length > 2 && (
                    <TouchableOpacity onPress={() => setShowAllReports(false)} style={{ marginTop: 2, marginBottom: 2, backgroundColor: theme.primary, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 28, alignSelf: 'center' }}>
                      <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 15 }}>Show Less</AppText>
                    </TouchableOpacity>
                  )}
                </>
              )}
              <TouchableOpacity onPress={() => { setModalVisible(false); setShowAllReports(false); }} style={{ backgroundColor: '#E53935', borderRadius: 18, padding: 14, alignItems: 'center', marginTop: 10, width: '100%', elevation: 2 }}>
                <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 17 }}>Close</AppText>
              </TouchableOpacity>
            </View>
            {/* Detailed Report Modal/Card remains unchanged */}
            <Modal
              visible={!!selectedReport}
              animationType="fade"
              transparent={true}
              onRequestClose={() => setSelectedReport(null)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' }}>
                <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 0, width: '90%', maxWidth: 370, alignItems: 'center', elevation: 10, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 4 } }}>
                  <LinearGradient colors={[theme.primary, theme.secondary]} style={{ width: '100%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingVertical: 16, paddingHorizontal: 24, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name="notebook" size={40} color={theme.card} style={{ marginRight: 10 }} />
                    <AppText style={{ fontWeight: 'bold', fontSize: 20, color: theme.card, textAlign: 'center' }}>Report Details</AppText>
                  </LinearGradient>
                  <View style={{ width: '100%', height: 1, backgroundColor: theme.primary, marginBottom: 0 }} />
                  <View style={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8, width: '100%', alignItems: 'center' }}>
                    {selectedReport && (
                      <>
                        <AppText style={{ fontWeight: 'bold', color: theme.primary, marginBottom: 6, fontSize: 16 }}>Issue Type: {selectedReport.issue_type}</AppText>
                        <AppText style={{ marginBottom: 10, textAlign: 'center', color: theme.text, fontSize: 15 }}>Description: {selectedReport.description}</AppText>
                        <AppText style={{ fontSize: 13, color: '#888', marginBottom: 10 }}>Date Reported: {new Date(selectedReport.created_at).toLocaleString()}</AppText>
                        {selectedReport.image_url && (
                          <Image source={{ uri: selectedReport.image_url }} style={{ width: 220, height: 140, borderRadius: 14, marginBottom: 12 }} />
                        )}
                      </>
                    )}
                    <TouchableOpacity onPress={() => setSelectedReport(null)} style={{ backgroundColor: theme.primary, borderRadius: 10, padding: 12, alignItems: 'center', marginTop: 6, width: '100%', elevation: 2 }}>
                      <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Close</AppText>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </Modal>
          </View>
        </View>
      </Modal>
      {/* Edit Report Modal */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <View style={{ width: '92%', maxWidth: 440, borderRadius: 32, backgroundColor: theme.card, alignItems: 'center', paddingTop: 44, paddingBottom: 18, position: 'relative', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, elevation: 12 }}>
            {/* Floating Edit Icon */}
            <View style={{ position: 'absolute', top: -50, alignSelf: 'center', backgroundColor: '#FFD600', borderRadius: 50, width: 100, height: 100, justifyContent: 'center', alignItems: 'center', borderWidth: 4, borderColor: theme.card, zIndex: 10 }}>
              <MaterialCommunityIcons name="pencil" size={52} color={theme.card} />
            </View>
            <AppText style={{ fontWeight: 'bold', fontSize: 24, color: '#FFD600', marginTop: 8, marginBottom: 2, textAlign: 'center' }}>Edit Report</AppText>
            <AppText style={{ color: theme.text + '99', fontSize: 15, marginBottom: 12, textAlign: 'center' }}>Update your report details</AppText>
            <View style={{ width: '100%', alignItems: 'center', paddingHorizontal: 12 }}>
              <AppText style={{ color: theme.text, fontWeight: 'bold', marginBottom: 6, alignSelf: 'flex-start', marginLeft: 6 }}>Description</AppText>
              <View style={{ width: '100%', backgroundColor: isDark ? '#181A20' : '#f5f5f5', borderRadius: 14, borderWidth: 1, borderColor: isDark ? '#333' : '#e0e0e0', marginBottom: 14 }}>
                <TextInput
                  style={{ color: theme.text, fontSize: 16, padding: 12, minHeight: 60, borderRadius: 14, fontFamily: 'SFProDisplaySemibold' }}
                  placeholder="Description"
                  placeholderTextColor="#888"
                  value={editDescription}
                  onChangeText={setEditDescription}
                  multiline
                  numberOfLines={3}
                />
              </View>
              <AppText style={{ color: theme.text, fontWeight: 'bold', marginBottom: 6, alignSelf: 'flex-start', marginLeft: 6 }}>Image</AppText>
              {editImage ? (
                <Image source={{ uri: editImage }} style={{ width: '100%', height: 120, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#FFD600' }} />
              ) : (
                <View style={{ width: '100%', height: 120, borderRadius: 12, backgroundColor: isDark ? '#232323' : '#e0e0e0', marginBottom: 8, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="image-off" size={38} color={'#FFD60077'} />
                </View>
              )}
              <TouchableOpacity onPress={handlePickImage} style={{ backgroundColor: '#FFD600', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 28, alignSelf: 'center', marginBottom: 16 }}>
                <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 15 }}>Change Image</AppText>
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 10, gap: 12 }}>
                <TouchableOpacity
                  onPress={() => {
                    setEditModalVisible(false);
                    setModalVisible(true); // Reopen the Your Reports modal
                    setSelectedReport(null); // Ensure report detail modal is closed
                  }}
                  style={{ backgroundColor: '#E53935', borderRadius: 18, paddingVertical: 14, flex: 1, alignItems: 'center' }}
                  disabled={editLoading}
                >
                  <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 17 }}>Cancel</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveEdit}
                  style={{ backgroundColor: '#FFD600', borderRadius: 18, paddingVertical: 14, flex: 1, alignItems: 'center' }}
                  disabled={editLoading}
                >
                  {editLoading ? <ActivityIndicator color="#fff" /> : <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 17 }}>Save</AppText>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
      {/* Delete Report Custom Modal */}
      <DeleteConfirmationModal
        visible={deleteModalVisible}
        onDelete={confirmDeleteReport}
        onCancel={() => { setDeleteModalVisible(false); setReportToDelete(null); }}
        title="Delete Report"
        warningText="Are you sure you want to delete this report? This action cannot be undone."
        deleteText="Delete"
        cancelText="Cancel"
        isDarkMode={isDark}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  header: {
    paddingTop: Platform.OS === 'android' ? 25 : 0,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 4,
  },
  backButton: {
    padding: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  container: {
    padding: 16,
    paddingBottom: 80,
    flexGrow: 1,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logoText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#388e3c',
  },
  quoteBox: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  cardBox: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#388e3c',
  },
  issueTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  issueTypeBtn: {
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    marginBottom: 8,
    elevation: 2,
  },
  input: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f5f5f5',
    marginBottom: 16,
    elevation: 1,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  imageBtnCamera: {
    backgroundColor: '#388e3c',
    borderRadius: 50,
    padding: 10,
    marginRight: 12,
    elevation: 2,
  },
  imageBtnGallery: {
    backgroundColor: '#388e3c',
    borderRadius: 50,
    padding: 10,
    elevation: 2,
  },
  imagePreviewBox: {
    borderRadius: 12,
    overflow: 'hidden',
    marginLeft: 12,
    elevation: 2,
  },
  imagePreview: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  errorText: {
    color: '#e53935',
    fontSize: 14,
    marginTop: 8,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    elevation: 1,
  },
  successText: {
    color: '#43cea2',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  viewReportsBtn: {
    backgroundColor: '#185a9d',
    width: '40%',
    height: 48,
    borderRadius: 25,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  submitBtn: {
    width: '50%', // reduced from 60% to 50%
    height: 48,
    borderRadius: 25,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});

export default GreenGuardianScreen;
