import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, Image, TouchableOpacity, StyleSheet, Alert, RefreshControl, Dimensions, ScrollView, ImageBackground } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../ThemeContext';
import { BACKEND_URL } from '@env';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from '../components/AppText';
import LoadingSpinner from '../components/LoadingSpinner';
import LottieView from 'lottie-react-native';

interface VisualizationItem {
  id: string;
  filename: string;
  url: string;
  timestamp: string;
  size: number;
  type: 'detection' | 'segmentation' | 'heatmap' | 'layer_boundaries';
  analysis_data?: any;
}

const { width: screenWidth } = Dimensions.get('window');
const imageWidth = (screenWidth - 40) / 2;

const VisualizationGalleryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { theme, isDarkMode } = useTheme();
  
  const [visualizations, setVisualizations] = useState<VisualizationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedType, setSelectedType] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const imagesPerPage = 20;

  // Fetch visualizations from backend
  const fetchVisualizations = async () => {
    try {
      setError(null);
      
      // Get list of visualization files
      const response = await fetch(`${BACKEND_URL}/visualizations/list`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch visualizations: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Backend returns data directly as an array, not wrapped in visualizations property
      if (Array.isArray(data)) {
        const formattedVisualizations: VisualizationItem[] = data.map((viz: any, index: number) => {
          const imageUrl = viz.url.startsWith('http') ? viz.url : `${BACKEND_URL}${viz.url}`;
          console.log(`[GALLERY] Processing image: ${viz.filename} -> ${imageUrl}`);
          
          return {
            id: viz.filename || `viz_${index}`,
            filename: viz.filename || `visualization_${index}.jpg`,
            url: imageUrl,
            timestamp: viz.timestamp || new Date().toISOString(),
            size: viz.size || 0,
            type: viz.type || 'detection',
            analysis_data: viz.analysis_data
          };
        });
        
        setVisualizations(formattedVisualizations);
        console.log(`[GALLERY] Loaded ${formattedVisualizations.length} visualizations`);
        console.log(`[GALLERY] First image URL: ${formattedVisualizations[0]?.url}`);
      } else if (data.visualizations && Array.isArray(data.visualizations)) {
        // Fallback for different API format
        const formattedVisualizations: VisualizationItem[] = data.visualizations.map((viz: any, index: number) => {
          const imageUrl = viz.url.startsWith('http') ? viz.url : `${BACKEND_URL}${viz.url}`;
          console.log(`[GALLERY] Processing image (wrapped): ${viz.filename} -> ${imageUrl}`);
          
          return {
            id: viz.filename || `viz_${index}`,
            filename: viz.filename || `visualization_${index}.jpg`,
            url: imageUrl,
            timestamp: viz.timestamp || new Date().toISOString(),
            size: viz.size || 0,
            type: viz.type || 'detection',
            analysis_data: viz.analysis_data
          };
        });
        
        setVisualizations(formattedVisualizations);
        console.log(`[GALLERY] Loaded ${formattedVisualizations.length} visualizations (wrapped format)`);
      } else {
        console.log(`[GALLERY] Unexpected data format:`, data);
        // Fallback: create mock data if API doesn't support listing
        const mockVisualizations: VisualizationItem[] = [
          {
            id: 'viz_1',
            filename: 'sample_1.jpg',
            url: `${BACKEND_URL}/visualizations/sample_1.jpg`,
            timestamp: new Date().toISOString(),
            size: 0,
            type: 'detection'
          }
        ];
        setVisualizations(mockVisualizations);
      }
      
    } catch (error) {
      console.error('[GALLERY] Error fetching visualizations:', error);
      setError('Failed to load visualizations. Please check your connection.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchVisualizations();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchVisualizations();
  };

  const renderVisualizationItem = ({ item }: { item: VisualizationItem }) => (
    <TouchableOpacity
      style={[
        styles.imageContainer, 
        { 
          backgroundColor: isDarkMode ? theme.card : '#fffDEE',
          shadowColor: theme.primary + '55',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.18,
          shadowRadius: 12,
          elevation: 6
        }
      ]}
      onPress={() => handleImagePress(item)}
    >
      <Image
        source={{ uri: item.url }}
        style={styles.visualizationImage}
        resizeMode="cover"
        onError={(error) => {
          console.log(`[GALLERY] Failed to load image: ${item.url}`, error);
          console.log(`[GALLERY] Error details:`, JSON.stringify(error));
          // Try loading a known working image as fallback
          console.log(`[GALLERY] Trying fallback image...`);
        }}
        onLoad={() => console.log(`[GALLERY] Loaded image: ${item.url}`)}
        onLoadStart={() => console.log(`[GALLERY] Starting to load: ${item.url}`)}
        onLoadEnd={() => console.log(`[GALLERY] Finished loading: ${item.url}`)}
      />
      
      <View style={[styles.imageInfo, { backgroundColor: isDarkMode ? theme.card : '#fffDEE' }]}>
        <AppText style={[styles.filename, { color: theme.text, fontSize: 12 }]}>
          {item.filename.length > 20 ? item.filename.substring(0, 20) + '...' : item.filename}
        </AppText>
        
        <View style={styles.typeContainer}>
          <View style={[styles.typeBadge, { backgroundColor: getTypeColor(item.type) }]}>
            <AppText style={styles.typeText}>{getTypeLabel(item.type)}</AppText>
          </View>
        </View>
        
        <AppText style={[styles.timestamp, { color: theme.text + '80', fontSize: 10 }]}>
          {new Date(item.timestamp).toLocaleDateString()}
        </AppText>
      </View>
    </TouchableOpacity>
  );

  const handleImagePress = (item: VisualizationItem) => {
    navigation.navigate('VisualizationDetail', { visualization: item });
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'detection': return '#44e97b';
      case 'segmentation': return '#ff6b6b';
      case 'heatmap': return '#ffd93d';
      case 'layer_boundaries': return '#6bcf7f';
      default: return theme.primary;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'detection': return 'Detection';
      case 'segmentation': return 'Segmentation';
      case 'heatmap': return 'Heatmap';
      case 'layer_boundaries': return 'Layers';
      default: return 'Unknown';
    }
  };

  const filteredVisualizations = selectedType === 'all' 
    ? visualizations 
    : visualizations.filter(viz => viz.type === selectedType);

  // Pagination logic
  const indexOfLastImage = currentPage * imagesPerPage;
  const indexOfFirstImage = indexOfLastImage - imagesPerPage;
  const currentImages = filteredVisualizations.slice(indexOfFirstImage, indexOfLastImage);
  const totalPages = Math.ceil(filteredVisualizations.length / imagesPerPage);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedType]);

  const renderHeader = () => (
    <View style={{ 
      paddingTop: 54, 
      paddingBottom: 32, 
      alignItems: 'center', 
      borderBottomLeftRadius: 32, 
      borderBottomRightRadius: 32, 
      marginBottom: -28, 
      position: 'relative', 
      width: '100%' 
    }}>
      {/* Back Button */}
      <TouchableOpacity
        style={{ position: 'absolute', top: 52, left: 18, zIndex: 10, backgroundColor: theme.card + 'CC', borderRadius: 22, padding: 6 }}
        onPress={() => navigation.goBack()}
      >
        <MaterialCommunityIcons name="arrow-left" size={32} color="#fff" />
      </TouchableOpacity>
      
      {/* scan.json Lottie animation, slightly smaller size */}
      <LottieView
        source={require('../assets/scan.json')}
        autoPlay
        loop
        style={{ width: 90, height: 90, marginBottom: 12, backgroundColor: 'transparent' }}
      />
      <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', letterSpacing: 1, marginBottom: 2 }}>Sage V1 Visualization Gallery</AppText>
      <AppText style={{ fontSize: 16, color: '#e8fce8', opacity: 0.92, textAlign: 'center', fontWeight: '500', letterSpacing: 0.2, marginBottom: 2, maxWidth: 300, alignSelf: 'center', paddingHorizontal: 8 }}>
        {filteredVisualizations.length} total visualizations • Page {currentPage} of {totalPages}
      </AppText>
      
      {/* Filter buttons */}
      <View style={[
        styles.filterContainer, 
        { 
          backgroundColor: isDarkMode ? theme.card : '#fff',
          shadowColor: theme.primary + '55',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.14,
          shadowRadius: 8,
          elevation: 4
        }
      ]}>
        {['all', 'detection', 'segmentation', 'heatmap', 'layer_boundaries'].map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.filterButton,
              selectedType === type && { backgroundColor: theme.primary }
            ]}
            onPress={() => setSelectedType(type)}
          >
            <AppText style={[
              styles.filterText,
              { color: selectedType === type ? '#fff' : theme.text }
            ]}>
              {type === 'all' ? 'All' : getTypeLabel(type)}
            </AppText>
          </TouchableOpacity>
        ))}
      </View>

      {/* Pagination controls */}
      {totalPages > 1 && (
        <View style={[
          styles.paginationContainer,
          { 
            backgroundColor: isDarkMode ? theme.card : '#fff',
            shadowColor: theme.primary + '55',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.14,
            shadowRadius: 8,
            elevation: 4
          }
        ]}>
          <TouchableOpacity
            style={[
              styles.paginationButton,
              currentPage === 1 && { opacity: 0.5 }
            ]}
            onPress={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
          >
            <MaterialCommunityIcons name="chevron-left" size={20} color={theme.text} />
          </TouchableOpacity>
          
          <AppText style={[styles.paginationText, { color: theme.text }]}>
            {currentPage} / {totalPages}
          </AppText>
          
          <TouchableOpacity
            style={[
              styles.paginationButton,
              currentPage === totalPages && { opacity: 0.5 }
            ]}
            onPress={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
          >
            <MaterialCommunityIcons name="chevron-right" size={20} color={theme.text} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-start', marginTop: -15 }}>
        <View style={{ 
          backgroundColor: isDarkMode ? theme.card : '#fffDEE', 
          borderRadius: 24, 
          paddingVertical: 40, 
          paddingHorizontal: 10, 
          alignItems: 'center', 
          width: '100%', 
          maxWidth: '100%', 
          alignSelf: 'stretch', 
          minHeight: 720, 
          shadowColor: theme.primary + '55', 
          shadowOffset: { width: 0, height: 4 }, 
          shadowOpacity: 0.18, 
          shadowRadius: 12, 
          elevation: 6, 
          marginTop: 16 
        }}>
          <LoadingSpinner />
          <AppText style={[styles.loadingText, { color: theme.text }]}>
            Loading visualizations...
          </AppText>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-start', marginTop: -15 }}>
        <View style={{ 
          backgroundColor: isDarkMode ? theme.card : '#fffDEE', 
          borderRadius: 24, 
          paddingVertical: 40, 
          paddingHorizontal: 10, 
          alignItems: 'center', 
          width: '100%', 
          maxWidth: '100%', 
          alignSelf: 'stretch', 
          minHeight: 720, 
          shadowColor: theme.primary + '55', 
          shadowOffset: { width: 0, height: 4 }, 
          shadowOpacity: 0.18, 
          shadowRadius: 12, 
          elevation: 6, 
          marginTop: 16 
        }}>
          <View style={{ 
            paddingTop: 54, 
            paddingBottom: 32, 
            alignItems: 'center', 
            borderBottomLeftRadius: 32, 
            borderBottomRightRadius: 32, 
            marginBottom: -28, 
            position: 'relative', 
            width: '100%' 
          }}>
            <TouchableOpacity
              style={{ position: 'absolute', top: 52, left: 18, zIndex: 10, backgroundColor: theme.card + 'CC', borderRadius: 22, padding: 6 }}
              onPress={() => navigation.goBack()}
            >
              <MaterialCommunityIcons name="arrow-left" size={32} color="#fff" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.errorContainer}>
            <MaterialCommunityIcons name="alert-circle" size={60} color="#ff6b6b" />
            <AppText style={[styles.errorText, { color: theme.text }]}>
              {error}
            </AppText>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: theme.primary }]}
              onPress={onRefresh}
            >
              <AppText style={styles.retryText}>Retry</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <ImageBackground
      source={require('../assets/rizza.jpg')}
      style={{ flex: 1, width: '100%', height: '100%' }}
      resizeMode="cover"
    >
      <ScrollView
        contentContainerStyle={{
          alignItems: 'center',
          flexGrow: 1,
          minHeight: Dimensions.get('window').height,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-start', marginTop: -15 }}>
          <View style={{ 
            backgroundColor: isDarkMode ? theme.card : '#fffDEE', 
            borderRadius: 24, 
            paddingVertical: 40, 
            paddingHorizontal: 10, 
            alignItems: 'center', 
            width: '100%', 
            maxWidth: '100%', 
            alignSelf: 'stretch', 
            minHeight: 720, 
            shadowColor: theme.primary + '55', 
            shadowOffset: { width: 0, height: 4 }, 
            shadowOpacity: 0.18, 
            shadowRadius: 12, 
            elevation: 6, 
            marginTop: 16 
          }}>
            <FlatList
              data={currentImages}
              renderItem={renderVisualizationItem}
              keyExtractor={(item) => item.id}
              numColumns={2}
              ListHeaderComponent={renderHeader()}
              contentContainerStyle={styles.listContainer}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <MaterialCommunityIcons name="image-off" size={60} color={theme.text + '40'} />
                  <AppText style={[styles.emptyText, { color: theme.text + '60' }]}>
                    {filteredVisualizations.length === 0 ? 'No visualizations found' : 'No images on this page'}
                  </AppText>
                  <AppText style={[styles.emptySubtext, { color: theme.text + '40' }]}>
                    {filteredVisualizations.length === 0 
                      ? 'Take some soil analysis photos to see them here' 
                      : `Showing page ${currentPage} of ${totalPages}`
                    }
                  </AppText>
                </View>
              }
            />
          </View>
        </View>
      </ScrollView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 54,
    paddingBottom: 32,
    alignItems: 'center',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    marginBottom: 20,
    position: 'relative',
    width: '100%',
  },
  backButton: {
    position: 'absolute',
    top: 52,
    left: 18,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 22,
    padding: 6,
  },
  headerContent: {
    alignItems: 'center',
    marginTop: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 20,
  },
  filterContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginHorizontal: 20,
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#e0e0e0',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '500',
  },
  listContainer: {
    padding: 10,
  },
  imageContainer: {
    margin: 5,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  visualizationImage: {
    width: imageWidth,
    height: imageWidth * 0.75,
  },
  imageInfo: {
    padding: 8,
  },
  filename: {
    fontWeight: '600',
    marginBottom: 4,
  },
  typeContainer: {
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  typeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 10,
  },
  loadingText: {
    marginTop: 20,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  errorText: {
    marginTop: 20,
    textAlign: 'center',
    fontSize: 16,
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    marginTop: 12,
    marginHorizontal: 10,
  },
  paginationButton: {
    padding: 8,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationText: {
    fontSize: 14,
    fontWeight: '600',
    marginHorizontal: 16,
  },
});

export default VisualizationGalleryScreen;
