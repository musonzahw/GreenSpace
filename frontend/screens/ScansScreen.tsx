// This screen lets you view, search, and manage all your image scans. You can select scans, compare them, or delete them if you want. Tap a scan to see more details or use the buttons to explore features like image recognition and comparing scans.
import React, { useState, useEffect } from 'react';
import { View, TextInput, TouchableOpacity, Image, Modal as RNModal, ActivityIndicator, StyleSheet, FlatList } from 'react-native';
import { useTheme } from '../ThemeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useIsFocused, NavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LottieView from 'lottie-react-native';
import { supabase } from '../supabaseClient';
import AppText from '../components/AppText';
import { RootStackParamList } from '../navigationTypes';

const ScansScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isFocused = useIsFocused();
  const [activeTab, setActiveTab] = useState<'main' | 'rejected'>('main');
  const [search, setSearch] = useState('');
  const [showDetails, setShowDetails] = useState<{ [id: string]: boolean }>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [modalImageUrl, setModalImageUrl] = useState<string | null>(null);
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState<boolean | 'multi'>(false);
  const [scanToDelete, setScanToDelete] = useState<any>(null);
  const [selectedScanIds, setSelectedScanIds] = useState<string[]>([]);
  const [viewFormat, setViewFormat] = useState<'list' | 'icon' | 'tile'>('list');
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedScan, setSelectedScan] = useState<any>(null);

  useEffect(() => {
    const fetchUserAndScans = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setError('Not logged in');
          setLoading(false);
          return;
        }
        setUserId(user.id);
        const { data, error } = await supabase
          .from('scans')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setScans(data || []);
      } catch (e: any) {
        setError(e.message || 'Failed to load scans');
      } finally {
        setLoading(false);
      }
    };
    if (isFocused) {
      fetchUserAndScans();
    }
  }, [isFocused]);

  const filteredScans = scans.filter(scan =>
    (activeTab === 'main' ? !scan.rejected : scan.rejected) &&
    ((scan.analysis_result?.recommendation || '').toLowerCase().includes(search.toLowerCase()) ||
      (scan.analysis_result?.result || '').toLowerCase().includes(search.toLowerCase()) ||
      (scan.notes || '').toLowerCase().includes(search.toLowerCase()))
  );

  // This function helps turn scan recommendation codes into friendly text for you.
  function getRecommendationText(rec: string | undefined): string {
    if (!rec) return 'No recommendation.';
    switch (rec.toLowerCase()) {
      case 'unsafe': return 'Not Recommended';
      case 'possible': return 'Moderate Probability';
      case 'moderate': return 'Caution';
      case 'safe':
      case 'good':
      case 'fertile':
      case 'vegetative': return 'Safe to Plant Trees!';
      case 'barren': return 'Barren Land';
      default: return rec.charAt(0).toUpperCase() + rec.slice(1);
    }
  }

  // This lets you select or unselect scans for comparing or deleting.
  const toggleSelectScan = (id: string) => {
    setSelectedScanIds(prev =>
      prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
    );
  };

  const selectedScans = scans.filter(scan => selectedScanIds.includes(scan.id));

  return (
    <View style={{ flex: 1 }}>
      {/* Single seamless background image for entire screen */}
      <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%', zIndex: 0 }]} 
        resizeMode="cover"
      />
      {/* Main content rendered above background */}
      {/* Header with Lottie, title, subtitle, back, theme toggle */}
      <View style={{ backgroundColor: 'transparent', paddingTop: 48, paddingBottom: 28, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, shadowColor: theme.primary, shadowOpacity: 0.12, shadowRadius: 10, elevation: 8 }}>
        <LottieView
          source={require('../assets/scan.json')}
          autoPlay
          loop
          style={{ width: 110, height: 110, backgroundColor: 'transparent', marginBottom: -12 }}
        />
        <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 4 }}>Scans</AppText>
        <AppText style={{ fontSize: 15, color: '#fff', opacity: 0.85 }}>View and manage your image scans here</AppText>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', top: 56, left: 16, backgroundColor: '#fff', borderRadius: 20, padding: 4 }}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
      </View>
      {/* Main card */}
      <View style={{
        backgroundColor: theme.card || '#181A20',
        borderRadius: 28,
        padding: 24,
        marginTop: -20, 
        marginHorizontal: 0,
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        elevation: 8,
        flex: 1,
        minHeight: 0,
      }}>
        {/* Search bar */}
        <View style={[styles.searchBarWrapper, { backgroundColor: theme.card, shadowColor: theme.primary }] }>
          <MaterialCommunityIcons name="magnify" size={22} color={theme.primary} />
          <TextInput
            style={[styles.searchBar, { color: theme.text, fontFamily: 'SFProDisplaySemibold' }]}
            placeholder="Search scans..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor={theme.primary + '99'}
          />
        </View>
        {/* Tabs */}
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
            <AppText style={{ color: activeTab === 'main' ? theme.card : theme.primary, fontWeight: 'bold' }}>My Scans</AppText>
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
            <AppText style={{ color: activeTab === 'rejected' ? theme.card : theme.primary, fontWeight: 'bold' }}>Rejected</AppText>
          </TouchableOpacity>
        </View>
        {/* Format selector */}
        <View style={{
  flexDirection: 'row',
  justifyContent: 'flex-end',
  alignItems: 'center',
  marginBottom: 10,
}}>
  <TouchableOpacity onPress={() => setViewFormat('list')} style={{ marginHorizontal: 6 }}>
    <MaterialCommunityIcons name="format-list-bulleted" size={28} color={viewFormat === 'list' ? theme.primary : theme.text} />
  </TouchableOpacity>
  <TouchableOpacity onPress={() => setViewFormat('icon')} style={{ marginHorizontal: 6 }}>
    <MaterialCommunityIcons name="view-grid" size={28} color={viewFormat === 'icon' ? theme.primary : theme.text} />
  </TouchableOpacity>
  <TouchableOpacity onPress={() => setViewFormat('tile')} style={{ marginHorizontal: 6 }}>
    <MaterialCommunityIcons name="view-module" size={28} color={viewFormat === 'tile' ? theme.primary : theme.text} />
  </TouchableOpacity>
</View>
        {/* Loading/Error */}
        {loading ? (
          <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 32 }} />
        ) : error ? (
          <AppText style={{ color: 'red', textAlign: 'center', marginTop: 32 }}>{error}</AppText>
        ) : (
          <>
            {viewFormat === 'list' && (
              <FlatList
                data={filteredScans}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={<AppText style={{ color: theme.text, textAlign: 'center', marginTop: 24 }}>No scans found.</AppText>}
                renderItem={({ item }) => (
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {/* Checkbox for selection */}
                    <TouchableOpacity onPress={() => toggleSelectScan(item.id)} style={{ marginRight: 8 }}>
                      {selectedScanIds.includes(item.id) ? (
                        <MaterialCommunityIcons name="checkbox-marked" size={28} color={theme.primary} />
                      ) : (
                        <MaterialCommunityIcons name="checkbox-blank-outline" size={28} color={theme.primary} />
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => { setSelectedScan(item); setDetailModalVisible(true); }} activeOpacity={0.85} style={{ flex: 1 }}>
                      <View style={[styles.eventCard, { backgroundColor: theme.card, shadowColor: theme.primary, borderWidth: 1, borderColor: theme.primary + '22' }] }>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <AppText style={[styles.eventTitle, { color: theme.primary }]}>Scan</AppText>
                          <TouchableOpacity
                            onPress={() => {
                              setScanToDelete(item);
                              setDeleteModalVisible(true);
                            }}
                            style={{ padding: 4, marginLeft: 8 }}
                          >
                            <MaterialCommunityIcons name="trash-can-outline" size={22} color={theme.primary} />
                          </TouchableOpacity>
                        </View>
                        <View style={styles.eventMeta}>
                          <MaterialCommunityIcons name="calendar" size={18} color={theme.primary} />
                          <AppText style={[styles.eventMetaText, { color: theme.primary }]}>{item.created_at ? new Date(item.created_at).toLocaleString() : ''}</AppText>
                        </View>
                        {showDetails[item.id] && (
                          <View style={[styles.detailedCard, { backgroundColor: theme.background }] }>
                            {/* Scan Image */}
                            <TouchableOpacity
                              onPress={() => {
                                setModalImageUrl(item.image_url || null);
                                setImageModalVisible(true);
                              }}
                              disabled={!item.image_url}
                              activeOpacity={item.image_url ? 0.8 : 1}
                              style={{ alignItems: 'center', marginBottom: 12 }}
                            >
                              {item.image_url ? (
                                <>
                                  <Image source={{ uri: item.image_url }} style={{ width: 180, height: 180, borderRadius: 12 }} resizeMode="cover" />
                                  <AppText style={{ color: theme.primary, fontSize: 10, marginTop: 2, marginBottom: 2 }}>{item.image_url}</AppText>
                                  <Image source={{ uri: 'https://lnefwwezpuworsnadqfn.supabase.co/storage/v1/object/public/scans/scan_aeb109fc-3f57-497b-8239-7d6a0a010a3e_1755247432403.jpg' }} style={{ width: 60, height: 60, borderRadius: 8, marginTop: 4 }} />
                                </>
                              ) : (
                                <View style={{ width: 180, height: 180, borderRadius: 12, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}>
                                  <MaterialCommunityIcons name="image-off-outline" size={48} color={theme.primary + '77'} />
                                  <AppText style={{ color: theme.primary + '77', marginTop: 8 }}>No Image</AppText>
                                </View>
                              )}
                              {item.image_url && <AppText style={{ color: theme.primary, marginTop: 4, fontSize: 13 }}>Tap to view full image</AppText>}
                            </TouchableOpacity>
                            <AppText style={{ fontWeight: 'bold', fontSize: 18, color: theme.primary, marginBottom: 6 }}>Recommendation</AppText>
                            <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10 }}>{getRecommendationText(item.analysis_result?.recommendation)}</AppText>
                            <AppText style={{ fontWeight: 'bold', fontSize: 16, color: theme.primary, marginBottom: 4 }}>Raw Result</AppText>
                            <AppText style={{ color: theme.text, fontSize: 15, marginBottom: 10 }}>{item.analysis_result?.result || JSON.stringify(item.analysis_result) || 'No result.'}</AppText>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  </View>
                )}
              />
            )}
            {viewFormat === 'icon' && (
              <FlatList
                data={filteredScans}
                keyExtractor={item => item.id}
                numColumns={4}
                contentContainerStyle={{ paddingBottom: 180, paddingTop: 0, paddingHorizontal: 0 }}
                ListEmptyComponent={<AppText style={{ color: theme.text, textAlign: 'center', marginTop: 24 }}>No scans found.</AppText>}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => { setSelectedScan(item); setDetailModalVisible(true); }}
                    style={{ flex: 1, margin: 6, alignItems: 'center' }}
                    activeOpacity={0.85}
                  >
                    <View style={{ alignItems: 'center', justifyContent: 'center', backgroundColor: theme.card, borderRadius: 16, padding: 8, borderWidth: 1, borderColor: theme.primary + '22', elevation: 2 }}>
                      {item.image_url ? (
                        <Image source={{ uri: item.image_url }} style={{ width: 60, height: 60, borderRadius: 12 }} resizeMode="cover" />
                      ) : (
                        <MaterialCommunityIcons name="image-off-outline" size={36} color={theme.primary + '77'} />
                      )}
                      <AppText style={{ color: theme.primary, fontSize: 10, marginTop: 2 }} numberOfLines={1}>Scan</AppText>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
            {viewFormat === 'tile' && (
              <FlatList
                data={filteredScans}
                keyExtractor={item => item.id}
                numColumns={2}
                contentContainerStyle={{ paddingBottom: 180, paddingTop: 0, paddingHorizontal: 0 }}
                ListEmptyComponent={<AppText style={{ color: theme.text, textAlign: 'center', marginTop: 24 }}>No scans found.</AppText>}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => { setSelectedScan(item); setDetailModalVisible(true); }}
                    style={{ flex: 1, margin: 8, alignItems: 'center' }}
                    activeOpacity={0.85}
                  >
                    <View style={{ backgroundColor: theme.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: theme.primary + '22', elevation: 3, width: '100%', alignItems: 'center' }}>
                      {item.image_url ? (
                        <Image source={{ uri: item.image_url }} style={{ width: 120, height: 120, borderRadius: 14 }} resizeMode="cover" />
                      ) : (
                        <MaterialCommunityIcons name="image-off-outline" size={60} color={theme.primary + '77'} />
                      )}
                      <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 15, marginTop: 8 }} numberOfLines={1}>Scan</AppText>
                      <AppText style={{ color: theme.text, fontSize: 12, marginTop: 2 }} numberOfLines={2}>{getRecommendationText(item.analysis_result?.recommendation)}</AppText>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
            {/* Compare Selected Button (only in list/tile view) */}
            {(viewFormat === 'list' || viewFormat === 'tile') && selectedScanIds.length >= 2 && (
              <TouchableOpacity
                style={{
                  backgroundColor: theme.primary,
                  borderRadius: 22,
                  paddingVertical: 14,
                  paddingHorizontal: 32,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 12,
                  marginBottom: 8,
                  alignSelf: 'center',
                  shadowColor: theme.primary,
                  shadowOpacity: 0.18,
                  shadowRadius: 8,
                  elevation: 8,
                }}
                onPress={() => navigation.navigate('CompareScans', { scans: selectedScans })}
              >
                <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>Compare Selected ({selectedScanIds.length})</AppText>
              </TouchableOpacity>
            )}
            {/* Delete Selected Button (multi-select) */}
            {selectedScanIds.length > 0 && (
              <TouchableOpacity
                style={{
                  backgroundColor: 'red',
                  borderRadius: 22,
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 6,
                  marginBottom: 8,
                  alignSelf: 'center',
                  shadowColor: 'red',
                  shadowOpacity: 0.18,
                  shadowRadius: 8,
                  elevation: 8,
                }}
                onPress={() => setDeleteModalVisible('multi')}
              >
                <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Delete Selected ({selectedScanIds.length})</AppText>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
      {/* Image Modal */}
      <RNModal
        visible={imageModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setImageModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity
            style={{ position: 'absolute', top: 48, right: 24, zIndex: 2, backgroundColor: '#fff', borderRadius: 20, padding: 6 }}
            onPress={() => setImageModalVisible(false)}
          >
            <MaterialCommunityIcons name="close" size={32} color={theme.primary} />
          </TouchableOpacity>
          {modalImageUrl ? (
            <Image source={{ uri: modalImageUrl }} style={{ width: 320, height: 320, borderRadius: 18, borderWidth: 2, borderColor: theme.primary }} resizeMode="contain" />
          ) : (
            <View style={{ width: 320, height: 320, borderRadius: 18, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name="image-off-outline" size={64} color={theme.primary + '77'} />
              <AppText style={{ color: theme.primary + '77', marginTop: 8 }}>No Image</AppText>
            </View>
          )}
        </View>
      </RNModal>
      {/* Delete Confirmation Modal (single or multi) */}
      <RNModal
        visible={deleteModalVisible === true || deleteModalVisible === 'multi'}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 28, alignItems: 'center', width: 320, maxWidth: '90%' }}>
            <LottieView
              source={require('../assets/DELETE.json')}
              autoPlay
              loop={false}
              style={{ width: 80, height: 80, marginBottom: 12, backgroundColor: 'transparent' }}
            />
            <AppText style={{ fontSize: 20, fontWeight: 'bold', color: theme.primary, marginBottom: 10 }}>
              {deleteModalVisible === 'multi' ? `Delete ${selectedScanIds.length} Scans?` : 'Delete Scan?'}
            </AppText>
            <AppText style={{ color: theme.text, fontSize: 16, textAlign: 'center', marginBottom: 24 }}>
              {deleteModalVisible === 'multi'
                ? 'Are you sure you want to delete all selected scans? This action cannot be undone.'
                : 'Are you sure you want to delete this scan? This action cannot be undone.'}
            </AppText>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
              <TouchableOpacity
                style={{ backgroundColor: theme.primary, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 28, marginRight: 8 }}
                onPress={async () => {
                  if (deleteModalVisible === 'multi') {
                    // Multi-delete
                    await supabase.from('scans').delete().in('id', selectedScanIds);
                    setScans(scans => scans.filter(s => !selectedScanIds.includes(s.id)));
                    setSelectedScanIds([]);
                  } else if (scanToDelete) {
                    // Single delete
                    await supabase.from('scans').delete().eq('id', scanToDelete.id);
                    setScans(scans => scans.filter(s => s.id !== scanToDelete.id));
                  }
                  setDeleteModalVisible(false);
                  setScanToDelete(null);
                }}
              >
                <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Delete</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ backgroundColor: theme.card, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 28, borderWidth: 1, borderColor: theme.primary }}
                onPress={() => {
                  setDeleteModalVisible(false);
                  setScanToDelete(null);
                }}
              >
                <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Cancel</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </RNModal>
      {/* Detailed Scan Modal */}
<RNModal
  visible={detailModalVisible}
  transparent={true}
  animationType="slide"
  onRequestClose={() => setDetailModalVisible(false)}
>
  <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
    {selectedScan && (
      <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 28, width: '90%', alignItems: 'center', elevation: 10 }}>
        {selectedScan.image_url ? (
          <Image source={{ uri: selectedScan.image_url }} style={{ width: 220, height: 220, borderRadius: 18, marginBottom: 16, borderWidth: 2, borderColor: theme.primary }} resizeMode="cover" />
        ) : (
          <MaterialCommunityIcons name="image-off-outline" size={80} color={theme.primary + '77'} style={{ marginBottom: 16 }} />
        )}
        <AppText style={{ fontWeight: 'bold', fontSize: 22, color: theme.primary, marginBottom: 8 }}>Scan Details</AppText>
        <AppText style={{ color: theme.text, fontSize: 16, marginBottom: 6 }}><AppText style={{ fontWeight: 'bold' }}>Created:</AppText> {selectedScan.created_at ? new Date(selectedScan.created_at).toLocaleString() : 'N/A'}</AppText>
        <AppText style={{ color: theme.text, fontSize: 16, marginBottom: 6 }}><AppText style={{ fontWeight: 'bold' }}>Recommendation:</AppText> {getRecommendationText(selectedScan.analysis_result?.recommendation)}</AppText>
        <AppText style={{ color: theme.text, fontSize: 16, marginBottom: 6 }}><AppText style={{ fontWeight: 'bold' }}>Raw Result:</AppText> {selectedScan.analysis_result?.result || JSON.stringify(selectedScan.analysis_result) || 'No result.'}</AppText>
        <AppText style={{ color: theme.text, fontSize: 16, marginBottom: 6 }}><AppText style={{ fontWeight: 'bold' }}>Notes:</AppText> {selectedScan.notes || 'No notes.'}</AppText>
        <TouchableOpacity style={{ backgroundColor: theme.primary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, marginTop: 18, alignItems: 'center' }} onPress={() => setDetailModalVisible(false)}>
          <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>Close</AppText>
        </TouchableOpacity>
        {/* Share to Forum button */}
        <TouchableOpacity
          style={{ backgroundColor: theme.secondary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, marginTop: 12, alignItems: 'center' }}
          onPress={() => {
            if (selectedScan) {
              navigation.navigate('Forum', {
                scan: {
                  image_url: selectedScan.image_url,
                  analysis_result: selectedScan.analysis_result,
                  created_at: selectedScan.created_at,
                  notes: selectedScan.notes || '',
                }
              });
              setDetailModalVisible(false);
            }
          }}
        >
          <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Share to Forum</AppText>
        </TouchableOpacity>
      </View>
    )}
  </View>
</RNModal>
      {/* Floating action buttons for navigation */}
      <View style={{ position: 'absolute', bottom: 32, right: 24, flexDirection: 'column', alignItems: 'flex-end', zIndex: 20 }}>
        {/* ImageRecognitionScreen button */}
        <TouchableOpacity
          style={{
            marginBottom: 16,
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
          }}
          onPress={() => navigation.navigate('ImageRecognition')}
        >
          <MaterialCommunityIcons name="image-search" size={32} color={theme.card} />
        </TouchableOpacity>
        {/* CompareScansScreen button (enabled only if 2+ scans selected) */}
        <TouchableOpacity
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: selectedScanIds.length >= 2 ? theme.primary : theme.card,
            justifyContent: 'center',
            alignItems: 'center',
            elevation: 6,
            shadowColor: theme.primary,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.18,
            shadowRadius: 8,
            opacity: selectedScanIds.length >= 2 ? 1 : 0.5,
          }}
          onPress={() => {
            if (selectedScanIds.length >= 2) {
              navigation.navigate('CompareScans', { scans: selectedScans });
            }
          }}
          disabled={selectedScanIds.length < 2}
        >
          <MaterialCommunityIcons name="compare" size={32} color={selectedScanIds.length >= 2 ? theme.card : theme.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    marginHorizontal: 18,
    marginTop: 10,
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
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 180,
  },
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
    marginRight: 8,
  },
  detailedCard: {
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    marginBottom: 4,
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
    marginTop: -32,
    paddingTop: 32,
    paddingBottom: 24,
    alignItems: 'center',
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 8,
  },
});

export default ScansScreen;
