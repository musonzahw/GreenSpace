import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  Animated,
  Easing,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';
import AppText from '../components/AppText';
import { useNavigation, RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigationTypes';

const MultiLayerAnalysisScreen = ({ route }: { route: RouteProp<RootStackParamList, 'MultiLayerAnalysis'> }) => {
  const navigation = useNavigation();
  const { isDarkMode, theme } = useTheme();
  const { analysis } = route.params || {};
  const [backButtonPressed, setBackButtonPressed] = useState(false);
  const [validationMode, setValidationMode] = useState(false);
  const [validationResults, setValidationResults] = useState(null);
  const [validationInProgress, setValidationInProgress] = useState(false);

  const handleBackPress = () => {
    setBackButtonPressed(true);
    setTimeout(() => {
      navigation.goBack();
    }, 150);
  };

  const runValidationTest = async () => {
    // Get the image URI from the analysis data or navigation params
    const imageUri = analysis?.image_uri || route.params?.imageUri;
    
    if (!imageUri) {
      Alert.alert('No Image', 'Please select an image first for validation.');
      return;
    }

    setValidationInProgress(true);
    setValidationMode(true);
    
    try {
      const BACKEND_URL = 'http://10.11.16.120:8080';
      
      // Create form data for validation
      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        type: 'image/jpeg',
        name: 'validation_image.jpg',
      } as any);
      formData.append('num_tests', '5');

      console.log('[FRONTEND DEBUG] Starting accuracy validation...');

      const response = await fetch(`${BACKEND_URL}/validate-accuracy`, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const result = await response.json();
      
      if (result.success) {
        console.log('[FRONTEND DEBUG] Validation completed:', result.validation_result);
        setValidationResults(result.validation_result);
      } else {
        Alert.alert('Validation Failed', result.error || 'Unknown error occurred');
      }
    } catch (error) {
      console.error('Validation error:', error);
      Alert.alert('Validation Failed', 'Failed to validate accuracy. Please try again.');
    } finally {
      setValidationInProgress(false);
    }
  };

  if (!analysis?.multi_layer_analysis) {
    return (
      <View style={[styles.container, { backgroundColor: isDarkMode ? theme.background : '#f5f5f5' }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <MaterialCommunityIcons 
              name="arrow-left" 
              size={24} 
              color={isDarkMode ? theme.text : '#333'} 
            />
          </TouchableOpacity>
          <AppText style={[styles.headerTitle, { color: isDarkMode ? theme.text : '#333' }]}>
            Multi-Layer Analysis
          </AppText>
          <View style={styles.placeholder} />
        </View>
        
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons name="alert-circle" size={48} color="#e94444" />
          <AppText style={[styles.errorText, { color: isDarkMode ? theme.text : '#333' }]}>
            No multi-layer analysis data available
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: isDarkMode ? theme.background : '#f5f5f5' }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <MaterialCommunityIcons 
            name="arrow-left" 
            size={24} 
            color={isDarkMode ? theme.text : '#333'} 
          />
        </TouchableOpacity>
        <AppText style={[styles.headerTitle, { color: isDarkMode ? theme.text : '#333' }]}>
          Multi-Layer Soil Analysis
        </AppText>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Overview Section */}
        <View style={[styles.section, { backgroundColor: isDarkMode ? theme.card : '#fff' }]}>
          <AppText style={[styles.sectionTitle, { color: isDarkMode ? theme.text : '#333' }]}>
            🌱 Analysis Overview
          </AppText>
          
          <View style={styles.overviewCards}>
            <View style={[styles.overviewCard, { backgroundColor: '#232b2f', borderColor: '#44e97b33' }]}>
              <AppText style={styles.overviewLabel}>Scanning Depth</AppText>
              <AppText style={styles.overviewValue}>
                📏 {analysis.multi_layer_analysis.multi_layer_analysis?.scanning_depth?.depth_centimeters 
                  ? `${analysis.multi_layer_analysis.scanning_depth.depth_centimeters.toFixed(0)}cm` 
                  : 'Surface'}
              </AppText>
            </View>
            
            <View style={[styles.overviewCard, { backgroundColor: '#232b2f', borderColor: '#44e97b33' }]}>
              <AppText style={styles.overviewLabel}>Depth Category</AppText>
              <AppText style={styles.overviewValue}>
                {analysis.multi_layer_analysis.multi_layer_analysis?.scanning_depth?.depth_category || 'Surface'}
              </AppText>
            </View>
            
            <View style={[styles.overviewCard, { backgroundColor: '#1a2f1a', borderColor: '#44e97b55' }]}>
              <AppText style={styles.overviewLabel}>Depth Analysis</AppText>
              <AppText style={[styles.overviewValue, { fontSize: 12 }]}>
                {analysis.multi_layer_analysis.multi_layer_analysis?.scanning_depth?.depth_description || 'Surface analysis'}
              </AppText>
            </View>
            
            <View style={[styles.overviewCard, { backgroundColor: '#2a1f2a', borderColor: '#44e97b44' }]}>
              <AppText style={styles.overviewLabel}>Layers Detected</AppText>
              <AppText style={styles.overviewValue}>
                {analysis.multi_layer_analysis.multi_layer_analysis?.num_layers || 0}
              </AppText>
            </View>
          </View>
        </View>

        {/* Accuracy Validation Section */}
        <View style={[styles.section, { backgroundColor: isDarkMode ? theme.card : '#fff' }]}>
          <AppText style={[styles.sectionTitle, { color: isDarkMode ? theme.text : '#333' }]}>
            🧪 Accuracy Validation
          </AppText>
          
          <TouchableOpacity
            style={[styles.validateButton, { 
              backgroundColor: validationInProgress ? '#666' : '#44e97b',
              opacity: backButtonPressed ? 0.7 : 1 
            }]}
            onPress={runValidationTest}
            disabled={validationInProgress}
          >
            <AppText style={styles.validateButtonText}>
              {validationInProgress ? '⏳ Validating...' : '🧪 Validate Accuracy'}
            </AppText>
          </TouchableOpacity>
          
          {validationResults && (
            <View style={[styles.validationResults, { backgroundColor: '#232b2f', borderColor: '#44e97b33' }]}>
              <AppText style={[styles.validationTitle, { color: '#44e97b' }]}>
                📊 Validation Results
              </AppText>
              
              <View style={styles.validationMetrics}>
                <View style={styles.metricRow}>
                  <AppText style={styles.metricLabel}>Overall Accuracy:</AppText>
                  <AppText style={[
                    styles.metricValue, 
                    { color: validationResults.validation_summary.overall_accuracy_score >= 80 ? '#44e97b' : 
                              validationResults.validation_summary.overall_accuracy_score >= 70 ? '#e9e944' : '#e94444' }
                  ]}>
                    {validationResults.validation_summary.overall_accuracy_score}%
                  </AppText>
                </View>
                
                <View style={styles.metricRow}>
                  <AppText style={styles.metricLabel}>Fertility Consistency:</AppText>
                  <AppText style={[
                    styles.metricValue,
                    { color: validationResults.validation_summary.fertility_consistency >= 80 ? '#44e97b' : '#e94444' }
                  ]}>
                    {validationResults.validation_summary.fertility_consistency}%
                  </AppText>
                </View>
                
                <View style={styles.metricRow}>
                  <AppText style={styles.metricLabel}>Layer Detection Consistency:</AppText>
                  <AppText style={[
                    styles.metricValue,
                    { color: validationResults.validation_summary.layer_detection_consistency >= 80 ? '#44e97b' : '#e94444' }
                  ]}>
                    {validationResults.validation_summary.layer_detection_consistency}%
                  </AppText>
                </View>
              </View>
              
              {validationResults.recommendations && (
                <View style={styles.recommendations}>
                  <AppText style={styles.recommendationsTitle}>📝 Recommendations:</AppText>
                  {validationResults.recommendations.map((rec: string, index: number) => (
                    <AppText key={index} style={[styles.recommendationText, { color: isDarkMode ? theme.text : '#333' }]}>
                      {rec}
                    </AppText>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        {/* Comprehensive Fertility */}
        {analysis?.comprehensive_fertility && (
          <View style={[styles.section, { backgroundColor: isDarkMode ? theme.card : '#fff' }]}>
            <AppText style={[styles.sectionTitle, { color: isDarkMode ? theme.text : '#333' }]}>
              📊 Overall Fertility Assessment
            </AppText>
            
            {/* Main CNN Fertility Score */}
            <View style={[styles.fertilityCard, { backgroundColor: '#1e3a1e', borderColor: '#44e97b55' }]}>
              <AppText style={[styles.fertilityLevel, { 
                color: (analysis.fertility >= 80) ? '#44e97b' : 
                      (analysis.fertility >= 60) ? '#e9e944' : 
                      (analysis.fertility >= 30) ? '#e9e944' : '#e94444' 
              }]}>
                {analysis.fertility ? `${analysis.fertility}%` : 'Unknown'}
              </AppText>
              
              <View style={[styles.scoreContainer, { backgroundColor: '#232b2f' }]}>
                <AppText style={styles.scoreLabel}>CNN Fertility</AppText>
                <AppText style={styles.scoreValue}>
                  {analysis.fertility || 0}%
                </AppText>
              </View>
              
              <AppText style={styles.assessmentText}>
                Based on CNN analysis of surface layer
              </AppText>
            </View>
            
            {/* Comprehensive Assessment */}
            <View style={[styles.fertilityCard, { backgroundColor: '#2a1a2a', borderColor: '#44e97b33' }]}>
              <AppText style={[styles.fertilityLevel, { 
                color: analysis.comprehensive_fertility.overall_fertility?.includes('High') ? '#44e97b' : 
                      analysis.comprehensive_fertility.overall_fertility?.includes('Low') ? '#e94444' : '#e9e944' 
              }]}>
                {analysis.comprehensive_fertility.overall_fertility || 'Unknown'}
              </AppText>
              
              <AppText style={styles.assessmentText}>
                {analysis.comprehensive_fertility.assessment || 'No assessment available'}
              </AppText>
            </View>
          </View>
        )}

        {/* Layer-by-Layer Analysis */}
        {analysis.multi_layer_analysis.multi_layer_analysis?.layers && (
          <View style={[styles.section, { backgroundColor: isDarkMode ? theme.card : '#fff' }]}>
            <AppText style={[styles.sectionTitle, { color: isDarkMode ? theme.text : '#333' }]}>
              🔍 Layer-by-Layer Analysis
            </AppText>
            
            {analysis.multi_layer_analysis.multi_layer_analysis.layers.map((layer: any, index: number) => (
              <View key={index} style={[styles.layerCard, { backgroundColor: '#232b2f', borderColor: '#44e97b33' }]}>
                <View style={styles.layerHeader}>
                  <View style={styles.layerTitleContainer}>
                    <MaterialCommunityIcons 
                      name={layer.type === 'organic_layer' ? 'leaf' : 
                            layer.type === 'clay_layer' ? 'cube' :
                            layer.type === 'sandy_layer' ? 'grain' :
                            layer.type === 'topsoil' ? 'terrain' : 'layers'} 
                      size={20} 
                      color="#44e97b" 
                      style={{ marginRight: 8 }} 
                    />
                    <AppText style={styles.layerTitle}>
                      {layer.type?.replace('_', ' ').toUpperCase() || 'Unknown'}
                    </AppText>
                  </View>
                  
                  <AppText style={[styles.fertilityTag, { 
                    color: layer.fertility_level?.includes('High') ? '#44e97b' : 
                          layer.fertility_level?.includes('Low') ? '#e94444' : '#e9e944' 
                  }]}>
                    {layer.fertility_level || 'Unknown'}
                  </AppText>
                </View>
                
                <View style={styles.layerDetails}>
                  <View style={styles.detailRow}>
                    <AppText style={styles.detailLabel}>Depth:</AppText>
                    <AppText style={styles.detailValue}>
                      {layer.start_y || 0}-{layer.end_y || 0}px
                    </AppText>
                  </View>
                  <View style={styles.detailRow}>
                    <AppText style={styles.detailLabel}>Thickness:</AppText>
                    <AppText style={styles.detailValue}>
                      {layer.thickness_pixels || 0}px
                    </AppText>
                  </View>
                </View>

                {layer.composition && (
                  <View style={styles.compositionContainer}>
                    <AppText style={styles.compositionTitle}>Composition:</AppText>
                    <View style={styles.compositionRow}>
                      <View style={styles.compositionItem}>
                        <AppText style={[styles.compositionValue, { color: '#8B4513' }]}>
                          {((layer.composition.organic_matter || 0) * 100).toFixed(0)}%
                        </AppText>
                        <AppText style={styles.compositionLabel}>Organic</AppText>
                      </View>
                      <View style={styles.compositionItem}>
                        <AppText style={[styles.compositionValue, { color: '#D2691E' }]}>
                          {((layer.composition.clay_content || 0) * 100).toFixed(0)}%
                        </AppText>
                        <AppText style={styles.compositionLabel}>Clay</AppText>
                      </View>
                      <View style={styles.compositionItem}>
                        <AppText style={[styles.compositionValue, { color: '#F4A460' }]}>
                          {((layer.composition.sand_content || 0) * 100).toFixed(0)}%
                        </AppText>
                        <AppText style={styles.compositionLabel}>Sand</AppText>
                      </View>
                      <View style={styles.compositionItem}>
                        <AppText style={[styles.compositionValue, { color: '#BC8F8F' }]}>
                          {((layer.composition.silt_content || 0) * 100).toFixed(0)}%
                        </AppText>
                        <AppText style={styles.compositionLabel}>Silt</AppText>
                      </View>
                    </View>
                  </View>
                )}

                {layer.recommendations && layer.recommendations.length > 0 && (
                  <View style={[styles.recommendationsContainer, { backgroundColor: '#1a2f1a' }]}>
                    <AppText style={styles.recommendationsTitle}>Recommendations:</AppText>
                    {layer.recommendations.slice(0, 3).map((rec: string, idx: number) => (
                      <AppText key={idx} style={styles.recommendationText}>
                        • {rec}
                      </AppText>
                    ))}
                    {layer.recommendations.length > 3 && (
                      <AppText style={styles.moreText}>
                        +{layer.recommendations.length - 3} more recommendations
                      </AppText>
                    )}
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Visual Analysis */}
        {analysis.multi_layer_analysis.visualizations && (
          <View style={[styles.section, { backgroundColor: isDarkMode ? theme.card : '#fff' }]}>
            <AppText style={[styles.sectionTitle, { color: isDarkMode ? theme.text : '#333' }]}>
              📸 Visual Analysis
            </AppText>
            
            {analysis.multi_layer_analysis.visualizations.layer_boundaries && (
              <View style={styles.visualizationContainer}>
                <AppText style={[styles.visualizationTitle, { color: isDarkMode ? theme.text : '#333' }]}>
                  Layer Boundaries
                </AppText>
                <Image 
                  source={{ uri: `${process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:5000'}${analysis.multi_layer_analysis.visualizations.layer_boundaries}` }} 
                  style={styles.visualizationImage} 
                  resizeMode="contain" 
                />
              </View>
            )}

            {analysis.multi_layer_analysis.visualizations.fertility_heatmap && (
              <View style={styles.visualizationContainer}>
                <AppText style={[styles.visualizationTitle, { color: isDarkMode ? theme.text : '#333' }]}>
                  Fertility Heatmap
                </AppText>
                <Image 
                  source={{ uri: `${process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:5000'}${analysis.multi_layer_analysis.visualizations.fertility_heatmap}` }} 
                  style={styles.visualizationImage} 
                  resizeMode="contain" 
                />
              </View>
            )}
          </View>
        )}

        {/* Management Recommendations */}
        {analysis.multi_layer_analysis.layer_recommendations && (
          <View style={[styles.section, { backgroundColor: isDarkMode ? theme.card : '#fff' }]}>
            <AppText style={[styles.sectionTitle, { color: isDarkMode ? theme.text : '#333' }]}>
              📋 Management Recommendations
            </AppText>
            
            {analysis.multi_layer_analysis.layer_recommendations.priority_actions && (
              <View style={[styles.recommendationCard, { backgroundColor: '#2d1b1b', borderColor: '#e9444433' }]}>
                <AppText style={styles.recommendationCardTitle}>⚠️ Priority Actions</AppText>
                {analysis.multi_layer_analysis.layer_recommendations.priority_actions.map((action: string, index: number) => (
                  <AppText key={index} style={styles.recommendationItemText}>
                    • {action}
                  </AppText>
                ))}
              </View>
            )}

            {analysis.multi_layer_analysis.layer_recommendations.short_term_goals && (
              <View style={[styles.recommendationCard, { backgroundColor: '#1b2d2b', borderColor: '#44e97b33' }]}>
                <AppText style={styles.recommendationCardTitle}>🎯 Short-Term Goals</AppText>
                {analysis.multi_layer_analysis.layer_recommendations.short_term_goals.map((goal: string, index: number) => (
                  <AppText key={index} style={styles.recommendationItemText}>
                    • {goal}
                  </AppText>
                ))}
              </View>
            )}

            {analysis.multi_layer_analysis.layer_recommendations.long_term_management && (
              <View style={[styles.recommendationCard, { backgroundColor: '#1b1f2d', borderColor: '#2196F333' }]}>
                <AppText style={styles.recommendationCardTitle}>🔄 Long-Term Strategy</AppText>
                {analysis.multi_layer_analysis.layer_recommendations.long_term_management.map((strategy: string, index: number) => (
                  <AppText key={index} style={styles.recommendationItemText}>
                    • {strategy}
                  </AppText>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  backButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginHorizontal: 16,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  overviewCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overviewCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    marginHorizontal: 5,
  },
  overviewLabel: {
    color: '#fff',
    fontSize: 12,
    marginBottom: 4,
  },
  overviewValue: {
    color: '#44e97b',
    fontWeight: 'bold',
    fontSize: 24,
  },
  fertilityCard: {
    borderRadius: 15,
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  fertilityLevel: {
    fontWeight: 'bold',
    fontSize: 20,
    marginBottom: 12,
  },
  scoreContainer: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
    minWidth: 120,
  },
  scoreLabel: {
    color: '#fff',
    fontSize: 12,
    marginBottom: 4,
  },
  scoreValue: {
    color: '#44e97b',
    fontWeight: 'bold',
    fontSize: 16,
  },
  assessmentText: {
    color: '#888',
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  layerCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  layerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  layerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  layerTitle: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  fertilityTag: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  layerDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  detailLabel: {
    color: '#888',
    fontSize: 11,
  },
  detailValue: {
    color: '#888',
    fontSize: 11,
  },
  compositionContainer: {
    marginTop: 8,
  },
  compositionTitle: {
    color: '#888',
    fontSize: 11,
    marginBottom: 8,
  },
  compositionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  compositionItem: {
    alignItems: 'center',
  },
  compositionValue: {
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  compositionLabel: {
    color: '#666',
    fontSize: 9,
  },
  recommendationsContainer: {
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
  },
  recommendationsTitle: {
    color: '#44e97b',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  recommendationText: {
    color: '#ccc',
    fontSize: 9,
    marginBottom: 1,
  },
  moreText: {
    color: '#888',
    fontSize: 8,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 4,
  },
  visualizationContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  visualizationTitle: {
    fontSize: 14,
    marginBottom: 8,
  },
  visualizationImage: {
    width: width * 0.8,
    height: 180,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#44e97b33',
  },
  recommendationCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  recommendationCardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  recommendationItemText: {
    color: '#fff',
    fontSize: 11,
    marginBottom: 4,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
  },
});

export default MultiLayerAnalysisScreen;
