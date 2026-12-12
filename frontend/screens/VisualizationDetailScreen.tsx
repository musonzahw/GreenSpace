import React, { useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, StyleSheet, Dimensions, Share, Alert } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useTheme } from '../ThemeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from '../components/AppText';

interface VisualizationItem {
  id: string;
  filename: string;
  url: string;
  timestamp: string;
  size: number;
  type: 'detection' | 'segmentation' | 'heatmap' | 'layer_boundaries';
  analysis_data?: any;
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const VisualizationDetailScreen: React.FC = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { theme, isDarkMode } = useTheme();
  
  const { visualization } = route.params as { visualization: VisualizationItem };
  const [imageLoading, setImageLoading] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(false);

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
      case 'detection': return 'Detection Analysis';
      case 'segmentation': return 'Segmentation Map';
      case 'heatmap': return 'Fertility Heatmap';
      case 'layer_boundaries': return 'Layer Boundaries';
      default: return 'Unknown Type';
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Soil Analysis Visualization\nType: ${getTypeLabel(visualization.type)}\nDate: ${new Date(visualization.timestamp).toLocaleDateString()}\n\nImage: ${visualization.url}`,
        url: visualization.url,
        title: 'Soil Analysis Visualization'
      });
    } catch (error) {
      console.error('Share failed:', error);
      Alert.alert('Error', 'Failed to share visualization');
    }
  };

  const handleDownload = () => {
    Alert.alert(
      'Download Image',
      'This would download the visualization to your device. (Feature coming soon)',
      [{ text: 'OK' }]
    );
  };

  const renderAnalysisData = () => {
    if (!visualization.analysis_data) {
      return (
        <View style={[styles.analysisContainer, { backgroundColor: theme.card }]}>
          <Text style={[styles.analysisTitle, { color: theme.text }]}>
            📊 Analysis Data
          </Text>
          <Text style={[styles.noDataText, { color: theme.text + '60' }]}>
            No detailed analysis data available for this visualization.
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.analysisContainer, { backgroundColor: theme.card }]}>
        <Text style={[styles.analysisTitle, { color: theme.text }]}>
          📊 Analysis Data
        </Text>
        
        {Object.entries(visualization.analysis_data).map(([key, value]) => (
          <View key={key} style={styles.analysisRow}>
            <Text style={[styles.analysisKey, { color: theme.text + '80' }]}>
              {key.replace(/_/g, ' ').toUpperCase()}:
            </Text>
            <Text style={[styles.analysisValue, { color: theme.text }]}>
              {typeof value === 'object' ? JSON.stringify(value) : String(value)}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.text} />
        </TouchableOpacity>
        
        <View style={styles.headerContent}>
          <Text style={[styles.title, { color: theme.text }]}>
            {getTypeLabel(visualization.type)}
          </Text>
          <View style={styles.typeContainer}>
            <View style={[styles.typeBadge, { backgroundColor: getTypeColor(visualization.type) }]}>
              <Text style={styles.typeText}>{visualization.type}</Text>
            </View>
          </View>
        </View>
        
        <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
          <MaterialCommunityIcons name="share" size={24} color={theme.text} />
        </TouchableOpacity>
      </View>

      {/* Main Image */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: visualization.url }}
          style={styles.mainImage}
          resizeMode="contain"
          onLoad={() => setImageLoading(false)}
          onError={() => {
            setImageLoading(false);
            console.error('Failed to load visualization image');
          }}
        />
        
        {imageLoading && (
          <View style={styles.loadingOverlay}>
            <MaterialCommunityIcons name="image" size={60} color={theme.text + '40'} />
            <Text style={[styles.loadingText, { color: theme.text + '60' }]}>
              Loading visualization...
            </Text>
          </View>
        )}
      </View>

      {/* Image Info */}
      <View style={[styles.infoContainer, { backgroundColor: theme.card }]}>
        <Text style={[styles.filename, { color: theme.text }]}>
          {visualization.filename}
        </Text>
        
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: theme.text + '80' }]}>
            Date:
          </Text>
          <Text style={[styles.infoValue, { color: theme.text }]}>
            {new Date(visualization.timestamp).toLocaleString()}
          </Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: theme.text + '80' }]}>
            Type:
          </Text>
          <Text style={[styles.infoValue, { color: getTypeColor(visualization.type) }]}>
            {getTypeLabel(visualization.type)}
          </Text>
        </View>
        
        {visualization.size > 0 && (
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.text + '80' }]}>
              Size:
            </Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {(visualization.size / 1024).toFixed(1)} KB
            </Text>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionContainer}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.primary }]}
          onPress={handleShare}
        >
          <MaterialCommunityIcons name="share" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Share</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: '#44e97b' }]}
          onPress={handleDownload}
        >
          <MaterialCommunityIcons name="download" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Download</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}
          onPress={() => setShowAnalysis(!showAnalysis)}
        >
          <MaterialCommunityIcons 
            name={showAnalysis ? "chart-bar" : "chart-line"} 
            size={20} 
            color={theme.text} 
          />
          <Text style={[styles.actionButtonText, { color: theme.text }]}>
            {showAnalysis ? 'Hide' : 'Show'} Analysis
          </Text>
        </TouchableOpacity>
      </View>

      {/* Analysis Data */}
      {showAnalysis && renderAnalysisData()}

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: theme.text + '40' }]}>
          Soil Analysis Visualization System
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 40,
  },
  backButton: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  typeContainer: {
    alignItems: 'center',
  },
  typeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  shareButton: {
    padding: 8,
  },
  imageContainer: {
    margin: 20,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f5f5f5',
    minHeight: 300,
    position: 'relative',
  },
  mainImage: {
    width: screenWidth - 40,
    height: (screenWidth - 40) * 0.75,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
  },
  infoContainer: {
    margin: 20,
    padding: 20,
    borderRadius: 12,
  },
  filename: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 20,
    marginBottom: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 8,
  },
  analysisContainer: {
    margin: 20,
    padding: 20,
    borderRadius: 12,
  },
  analysisTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
  },
  noDataText: {
    fontSize: 14,
    fontStyle: 'italic',
  },
  analysisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  analysisKey: {
    fontSize: 12,
    flex: 1,
  },
  analysisValue: {
    fontSize: 12,
    fontWeight: '500',
    flex: 2,
    textAlign: 'right',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  footerText: {
    fontSize: 12,
  },
});

export default VisualizationDetailScreen;
