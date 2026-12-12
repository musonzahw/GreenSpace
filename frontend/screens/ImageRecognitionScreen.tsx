import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated, Dimensions, Share, Alert, Image, ImageBackground, Easing, Modal, RefreshControl } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../ThemeContext';
import { BACKEND_URL } from '@env';
import LottieView from 'lottie-react-native';
import { supabase } from '../supabaseClient';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigationTypes';
import Slider from '@react-native-community/slider';
import { ProgressChart } from 'react-native-chart-kit';
import AppText from '../components/AppText';
import { Camera } from 'expo-camera';
import io from 'socket.io-client';

const ImageRecognitionScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { navigate } = useNavigation();
  const { theme, isDarkMode, toggleTheme } = useTheme();
  const [image, setImage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [showResultCard, setShowResultCard] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [enlargeModalVisible, setEnlargeModalVisible] = useState(false);
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [hasSeenDisclaimer, setHasSeenDisclaimer] = useState(false);
  const [multiDepthMode, setMultiDepthMode] = useState(false);
  const [isMultiDepthTransitioning, setIsMultiDepthTransitioning] = useState(false);
  // --- Multi-Depth Sampling Modal ---
  const [showMultiDepthInstructions, setShowMultiDepthInstructions] = useState(false);
  const [currentDepthSelection, setCurrentDepthSelection] = useState<{ depthKey: string; label: string } | null>(null);
  const [showMultiDepthInfoModal, setShowMultiDepthInfoModal] = useState(false);
  const [showDetailedAnalysisModal, setShowDetailedAnalysisModal] = useState(false);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [depthImages, setDepthImages] = useState({
    surface: null,
    depth_2in: null,
    depth_6in: null,
    depth_12in: null
  });
  const [uploadProgress, setUploadProgress] = useState({
    surface: 0,
    depth_2in: 0,
    depth_6in: 0,
    depth_12in: 0
  });
  const [showRateLimitModal, setShowRateLimitModal] = useState(false);
  const [sliderValue, setSliderValue] = useState(0.5);
  const [showSlider, setShowSlider] = useState(false);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [dotStep, setDotStep] = useState(0);
  const dotIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [backendDone, setBackendDone] = useState(false);
  const [progressDone, setProgressDone] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [showNetworkErrorModal, setShowNetworkErrorModal] = useState(false);
  const [livePreview, setLivePreview] = useState(false);
  const [liveResults, setLiveResults] = useState(null);
  const cameraRef = useRef<any>(null);
  const socketRef = useRef<any>(null);
  const [showEnhancedDetails, setShowEnhancedDetails] = useState(false);
  const sheetAnim = useRef(new Animated.Value(0)).current;

  // Image picker functions
  const pickImageFromGallery = async () => {
    console.log('[DEBUG] pickImageFromGallery called');
    setResult(null);
    setAnalysis(null);
    setError(null);
    
    // Show disclaimer only on first scan
    if (!hasSeenDisclaimer) {
      console.log('[DEBUG] Showing disclaimer modal');
      setShowDisclaimerModal(true);
    } else {
      console.log('[DEBUG] Proceeding to image picker');
      // Proceed directly to image picker
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Media library permission is required.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        console.log('[DEBUG] Image selected:', result.assets[0].uri);
        setImage(result.assets[0].uri);
        setResult(null);
        setAnalysis(null);
        setError(null);
      }
    }
  };

  const pickImageFromCamera = async () => {
    setResult(null);
    setAnalysis(null);
    setError(null);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Camera permission is required.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
      setResult(null);
      setAnalysis(null);
      setError(null);
    }
  };

  const startProgress = () => {
    setProgress(0);
    progressAnim.setValue(0);
    setProgressDone(false);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 7000,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    }).start(() => {
      setProgress(100);
      setProgressDone(true);
    });
    // Pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.7, duration: 600, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: false })
      ])
    ).start();
    // Animated dots
    setDotStep(0);
    if (dotIntervalRef.current) clearInterval(dotIntervalRef.current);
    dotIntervalRef.current = setInterval(() => {
      setDotStep((prev) => (prev + 1) % 4);
    }, 400);
    // Progress percent
    let pct = 0;
    const interval = setInterval(() => {
      pct += 1 + Math.random() * 3;
      if (pct >= 100) pct = 100;
      setProgress(Math.floor(pct));
      if (pct === 100) clearInterval(interval);
    }, 200);
    return interval;
  };

  const analyzeImage = async (uri: string) => {
    console.log('[FRONTEND DEBUG] Starting image analysis...');
    console.log('[FRONTEND DEBUG] BACKEND_URL:', BACKEND_URL);
    console.log('[FRONTEND DEBUG] Image URI:', uri);
    
    setProcessing(true);
    setError(null);
    setAnalysis(null);
    setProgress(0);
    setShowResultCard(false);
    setShowScanModal(false);
    setBackendDone(false);
    setProgressDone(false);
    let interval = startProgress();
    try {
      console.log('[FRONTEND DEBUG] Starting image analysis...');
      console.log('[FRONTEND DEBUG] Backend URL:', BACKEND_URL);
      console.log('[FRONTEND DEBUG] Image URI:', image);
      
      // Create form data for the image
      const formData = new FormData();
      const localUri = image;
      const filename = localUri.split('/').pop() || 'photo.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image';
      
      formData.append('file', {
        uri: localUri,
        name: filename,
        type: type,
      } as any);
      
      formData.append('visualize', 'true'); // Always request visualization
      formData.append('multi_layer', 'true'); // Enable multi-layer analysis
      
      console.log('[FRONTEND DEBUG] Sending analyze request...');
      const response = await fetch(`${BACKEND_URL}/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json',
        },
        body: formData,
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Server error: ${response.status} - ${text}`);
      }
      const result = await response.json();
      console.log('[FRONTEND DEBUG] Analysis result:', JSON.stringify(result, null, 2));
      // --- Custom handling for unidentified category ---
      if (
        result.reason === 'Failed to analyse image. Unidentified category.' ||
        (result.recommendation === null && result.reason && result.reason.toLowerCase().includes('unidentified category'))
      ) {
        setProcessing(false);
        setShowResultCard(false);
        setBackendDone(false);
        setProgressDone(false);
        setAnalysis(null);
        setShowFailedModal(true);
        return;
      }
      setAnalysis(result);
      setAnalysisData(result); // Store for detailed modal
      setBackendDone(true);
      // setShowResultCard(true); // <-- Remove this line to prevent showing result card before modal
    } catch (e: any) {
      let errorMsg = 'Failed to analyze image.';
      // Detect rate limit error from backend response
      if (e && e.message && (e.message.includes('rate limit') || e.message.includes('429'))) {
        errorMsg = 'You have reached the maximum number of analysis attempts allowed per hour. Please wait and try again later.';
        setShowRateLimitModal(true);
        setProcessing(false); // Stop analysis
        setProgressDone(false); 
        setBackendDone(false); 
        if (dotIntervalRef.current) clearInterval(dotIntervalRef.current); // Stop animated dots
      } else if (
        e &&
        (e.message?.includes('Network request failed') ||
          e.message?.includes('Failed to fetch') ||
          e.message?.includes('NetworkError') ||
          e.message?.includes('timeout') ||
          e.message?.includes('Network Unreachable') ||
          e.message?.includes('Could not connect') ||
          e.message?.includes('Network connection lost'))
      ) {
        setShowNetworkErrorModal(true);
        setProcessing(false);
        setProgressDone(false);
        setBackendDone(false);
        if (dotIntervalRef.current) clearInterval(dotIntervalRef.current);
        return;
      }
      setError(errorMsg);
      setBackendDone(true);
    } finally {
      // No UI update here, wait for both backend and progress
    }
  };

  // --- NEW: Effect to show modal only when both backend and progress are done ---
  React.useEffect(() => {
    // Prevent scan modal if rate limit modal is active
    if (showRateLimitModal) {
      if (showScanModal) setShowScanModal(false);
      if (processing) setProcessing(false);
      if (dotIntervalRef.current) clearInterval(dotIntervalRef.current);
      return;
    }
    // Always show scan modal after successful scan
    if (backendDone && progressDone && analysis && image) {
      setProcessing(false);
      setShowScanModal(true);
      if (dotIntervalRef.current) clearInterval(dotIntervalRef.current);
    }
  }, [backendDone, progressDone, analysis, image, showRateLimitModal]);

  // --- Save scan to Supabase after analysis ---
  const saveScanToSupabase = async (imageUri: string, analysis: any) => {
    try {
      // Get user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not logged in');
      // Upload image to scans bucket
      const fileName = `scan_${user.id}_${Date.now()}.jpg`;
      let uploadData;
      // Always use fetch + arrayBuffer for both local and remote URIs
      const response = await fetch(imageUri);
      uploadData = await response.arrayBuffer();
      const { error: uploadError } = await supabase.storage.from('scans').upload(fileName, uploadData, {
        contentType: 'image/jpeg',
        upsert: false,
      });
      if (uploadError) throw uploadError;
      // Get public URL
      const { data: publicUrlData } = supabase.storage.from('scans').getPublicUrl(fileName);
      const imageUrl = publicUrlData?.publicUrl;
      // Insert into scans table
      const { error: insertError } = await supabase.from('scans').insert({
        user_id: user.id,
        image_url: imageUrl,
        analysis_result: analysis,
      });
      if (insertError) throw insertError;
      // Show alert and navigate
      Alert.alert(
        'Scan Saved',
        'Scan details now available in Scans screen. Navigate to view?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Go to Scans', onPress: () => navigation.navigate('Scans') },
        ]
      );
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save scan.');
    }
  };

  // --- NEW: Effect to save scan after analysis and show alert ---
  React.useEffect(() => {
    if (backendDone && progressDone && analysis && image && !showRateLimitModal) {
      saveScanToSupabase(image, analysis);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendDone, progressDone, analysis, image, showRateLimitModal]);

  // Save as PDF using expo-print
  const handleSaveResults = async () => {
    setShowScanModal(false);
    try {
      let imageUrl = analysis && analysis.visualization_url ? `${BACKEND_URL}${analysis.visualization_url}` : image;
      let htmlContent = `
        <h1>Scan Details</h1>
        ${imageUrl ? `<img src="${imageUrl}" style="width:220px;height:220px;border-radius:14px;" />` : ''}
        <p><b>Status:</b> ${analysis && analysis.reason && analysis.reason.toLowerCase().includes('person') ? 'Warning: Person Detected' : 'Scan Complete'}</p>
        <p><b>Details:</b> ${analysis && analysis.reason ? analysis.reason : 'N/A'}</p>
        <p><b>Date:</b> ${new Date().toLocaleString()}</p>
      `;
      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      Alert.alert('PDF Saved', `Scan details saved to PDF.\nLocation: ${uri}`);
    } catch (e) {
      Alert.alert('Error', 'Failed to save PDF.');
    }
  };

  // Save as PDF to local storage and share
  const handleSaveAndShare = async () => {
    try {
      let imageUrl = analysis && analysis.visualization_url ? `${BACKEND_URL}${analysis.visualization_url}` : image;
      let statusText = (analysis && analysis.reason && analysis.reason.toLowerCase().includes('person'))
        ? 'Warning: Person Detected'
        : 'Scan Complete';
      let statusColor = (analysis && analysis.reason && analysis.reason.toLowerCase().includes('person'))
        ? '#d32f2f'
        : '#388e3c';
      let recommendation = analysis && analysis.recommendation;
      let recommendationText =
        (analysis && analysis.reason && analysis.reason.toLowerCase().includes('person'))
          ? 'Person Detected - Vegetation Analysis Skipped'
          : recommendation === 'unsafe' ? 'Not Recommended'
          : recommendation === 'possible' ? 'Moderate Probability'
          : recommendation === 'moderate' ? 'Caution'
          : 'Safe to Plant Trees!';
      let htmlContent = `
        <html>
        <head>
          <meta charset='utf-8'>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; background: #f4f8f6; margin: 0; padding: 0; }
            .header { background: linear-gradient(90deg, #43e97b 0%, #38f9d7 100%); color: #fff; padding: 24px 0 16px 0; text-align: center; border-top-left-radius: 18px; border-top-right-radius: 18px; }
            .header-icon { font-size: 48px; margin-bottom: 8px; }
            .container { max-width: 420px; margin: 32px auto; background: #fff; border-radius: 18px; box-shadow: 0 4px 24px rgba(60,180,120,0.10); overflow: hidden; }
            .section { padding: 24px 32px 16px 32px; }
            .status { font-size: 22px; font-weight: bold; color: ${statusColor}; margin-bottom: 8px; }
            .recommendation { font-size: 18px; font-weight: bold; margin-bottom: 12px; color: #1976d2; }
            .details { font-size: 16px; margin-bottom: 8px; }
            .img-preview { width: 220px; height: 220px; border-radius: 14px; object-fit: cover; margin: 0 auto 18px auto; display: block; border: 2px solid #43e97b; box-shadow: 0 2px 8px rgba(60,180,120,0.10); }
            .footer { background: #f4f8f6; color: #888; text-align: center; font-size: 14px; padding: 12px 0 10px 0; border-bottom-left-radius: 18px; border-bottom-right-radius: 18px; }
          </style>
        </head>
        <body>
          <div class='container'>
            <div class='header'>
              <div class='header-icon'>🌱</div>
              <div style='font-size: 28px; font-weight: bold;'>Sage V1 Model Scan Report</div>
            </div>
            <div class='section'>
              ${imageUrl ? `<img src='${imageUrl}' class='img-preview' />` : ''}
              <div class='status'>${statusText}</div>
              <div class='recommendation'>${recommendationText}</div>
              <div class='details'><b>Model:</b> Sage V1</div>
              <div class='details'><b>Details:</b> ${analysis && analysis.reason ? analysis.reason : 'N/A'}</div>
              <div class='details'><b>Date:</b> ${new Date().toLocaleString()}</div>
            </div>
            <div class='footer'>Sage V1 by Greenspace App &copy; ${new Date().getFullYear()}</div>
          </div>
        </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('PDF Saved', `Scan details saved to local storage.\nLocation: ${uri}`);
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to save or share PDF.');
    }
  };

  // --- Soil Type Display Function ---
  const getSoilTypeDisplay = (cnnLabel: string, soilType: string) => {
    // Use CNN prediction for more accurate soil type display
    if (cnnLabel === 'barren') return 'Barren Soil';
    if (cnnLabel === 'semi-vegetative') return 'Semi-Vegetative Soil';
    if (cnnLabel === 'suspected-fertile') return 'Fertile Soil';
    if (cnnLabel === 'vegetative') return 'Vegetative Soil';
    
    // Fallback to backend soil type
    return soilType ? soilType.charAt(0).toUpperCase() + soilType.slice(1) : 'Unknown';
  };

  // --- Fertility Level Display Function ---
  const getFertilityLevel = (fertility: number) => {
    if (fertility >= 60) return 'High Fertility';
    if (fertility >= 40) return 'Medium Fertility';
    if (fertility >= 20) return 'Moderate Fertility';
    return 'Low Fertility';
  };

  // --- Color Scheme Function ---
  const getSoilColorScheme = (cnnLabel: string) => {
    switch (cnnLabel) {
      case 'suspected-fertile':
      case 'vegetative':
        return {
          primary: '#44e97b',    // Green
          accent: '#44e97b33',
          text: '#44e97b',
          bg: '#1a2f1a'
        };
      case 'semi-vegetative':
        return {
          primary: '#e9e944',    // Yellow
          accent: '#e9e94433',
          text: '#e9e944',
          bg: '#2f2f1a'
        };
      case 'barren':
        return {
          primary: '#e94444',    // Red
          accent: '#e9444433',
          text: '#e94444',
          bg: '#2f1a1a'
        };
      default:
        return {
          primary: '#44e97b',    // Default green
          accent: '#44e97b33',
          text: '#44e97b',
          bg: '#1a1f1f'
        };
    }
  };

  // --- Sheet Animation Functions ---
  const openSheet = () => {
    setShowEnhancedDetails(true);
    Animated.timing(sheetAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  };

  const closeSheet = () => {
    Animated.timing(sheetAnim, {
      toValue: 0,
      duration: 250,
      easing: Easing.in(Easing.ease),
      useNativeDriver: false,
    }).start(() => {
      setShowEnhancedDetails(false);
    });
  };

  // --- Sheet Style ---
  const sheetStyle = {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: Dimensions.get('window').height * 0.75, // 75% of screen height
    backgroundColor: isDarkMode ? theme.card : '#1a1f1f',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 15,
    zIndex: 1001,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    transform: [
      {
        translateY: sheetAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [Dimensions.get('window').height * 0.75, 0],
        }),
      },
    ],
  };

  const startScanningAfterDisclaimer = async () => {
    setShowDisclaimerModal(false);
    setHasSeenDisclaimer(true); // Mark disclaimer as seen
    
    // Save to persistent storage
    try {
      await AsyncStorage.setItem('@has_seen_disclaimer', 'true');
    } catch (error) {
      console.log('Error saving disclaimer status:', error);
    }
    
    if (multiDepthMode) {
      // Multi-depth mode - pick multiple images
      await pickMultiDepthImages();
    } else {
      // Single image mode - proceed as before
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Media library permission is required.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImage(result.assets[0].uri);
        setResult(null);
        setAnalysis(null);
        setError(null);
      }
    }
  };

  const pickMultiDepthImages = async () => {
    // For multi-depth mode, first pick the surface image, then show depth sampling
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Media library permission is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
      setResult(null);
      setAnalysis(null);
      setError(null);
      
      // Then show instructions for depth sampling
      setShowMultiDepthInstructions(true);
    }
  };

  const proceedWithMultiDepthSampling = async () => {
    setShowMultiDepthInstructions(false);
    const depthLabels = {
      surface: 'Surface Sample (Top layer)',
      depth_2in: 'Shallow Sample (2-6 inches deep)', 
      depth_6in: 'Medium Sample (6-12 inches deep)',
      depth_12in: 'Deep Sample (12+ inches deep)'
    };

    const newDepthImages = { ...depthImages };
    const newUploadProgress = { ...uploadProgress };

    for (const [depthKey, label] of Object.entries(depthLabels)) {
      try {
        // Reset progress for this depth
        setUploadProgress(prev => ({ ...prev, [depthKey]: 0 }));
        
        // Show depth selection modal
        setCurrentDepthSelection({ depthKey, label });
        
        // Wait for user selection
        await new Promise((resolve) => {
          const waitForSelection = () => {
            if (!currentDepthSelection) {
              resolve(null);
            } else {
              setTimeout(waitForSelection, 100);
            }
          };
          waitForSelection();
        });
      } catch (error) {
        console.error(`Error picking ${depthKey} image:`, error);
        Alert.alert('Error', `Failed to select ${label} image`);
      }
    }
  };

  const captureDepthImage = async (depthKey: string, label: string, newDepthImages: any) => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Camera permission is required.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        newDepthImages[depthKey as keyof typeof depthImages] = result.assets[0].uri;
        setDepthImages(newDepthImages);
        
        // Simulate upload progress
        let progress = 0;
        const progressInterval = setInterval(() => {
          progress += 10;
          setUploadProgress(prev => ({ ...prev, [depthKey]: progress }));
          if (progress >= 100) {
            clearInterval(progressInterval);
          }
        }, 100);
      }
    } catch (error) {
      console.error(`Error capturing ${depthKey} image:`, error);
      Alert.alert('Error', `Failed to capture ${label} image`);
    }
  };

  const selectDepthImageFromGallery = async (depthKey: string, label: string, newDepthImages: any) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Media library permission is required.');
        return;
      }
      
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      
      if (!result.canceled && result.assets && result.assets.length > 0) {
        newDepthImages[depthKey as keyof typeof depthImages] = result.assets[0].uri;
        setDepthImages(newDepthImages);
        
        // Simulate upload progress
        let progress = 0;
        const progressInterval = setInterval(() => {
          progress += 10;
          setUploadProgress(prev => ({ ...prev, [depthKey]: progress }));
          if (progress >= 100) {
            clearInterval(progressInterval);
          }
        }, 100);
      }
    } catch (error) {
      console.error(`Error selecting ${depthKey} image:`, error);
      Alert.alert('Error', `Failed to select ${label} image`);
    }
  };

  const analyzeMultiDepthImages = async (images: any) => {
    setProcessing(true);
    setError(null);
    setProgress(0);
    
    try {
      const formData = new FormData();
      
      // Add all depth images
      Object.entries(images).forEach(([depthKey, imageUri]) => {
        if (imageUri) {
          const uri = imageUri;
          const name = uri.split('/').pop();
          formData.append(depthKey, {
            uri,
            name: `${depthKey}_${name}`,
            type: 'image/jpeg',
          } as any);
        }
      });

      const response = await fetch(`${BACKEND_URL}/analyze`, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      // Add multi_layer parameter for enhanced analysis
      formData.append('multi_layer', 'true');

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('[FRONTEND DEBUG] Multi-depth analysis result:', JSON.stringify(result, null, 2));
      
      setAnalysis(result);
      setAnalysisData(result); // Store for detailed modal
      setBackendDone(true);
      
      // Show scan complete modal
      setShowScanModal(true);
      
    } catch (error) {
      console.error('Multi-depth analysis error:', error);
      setError('Failed to analyze multi-depth images. Please try again.');
      setShowFailedModal(true);
    } finally {
      setProcessing(false);
      setProgress(0);
    }
  };

  const toggleMultiDepthMode = () => {
    setIsMultiDepthTransitioning(true);
    
    // Show transition for 500ms, then toggle the mode
    setTimeout(() => {
      setMultiDepthMode(!multiDepthMode);
      setIsMultiDepthTransitioning(false);
      
      // Show info modal when turning ON
      if (!multiDepthMode) {
        setShowMultiDepthInfoModal(true);
      }
      
      // Reset depth images when turning off
      if (multiDepthMode) {
        setDepthImages({
          surface: null,
          depth_2in: null,
          depth_6in: null,
          depth_12in: null
        });
        setUploadProgress({
          surface: 0,
          depth_2in: 0,
          depth_6in: 0,
          depth_12in: 0
        });
      }
    }, 500);
  };

  // Get button color based on state
  const getMultiDepthButtonColor = () => {
    if (isMultiDepthTransitioning) {
      return '#FFD700'; // Yellow when turning on/off
    } else if (multiDepthMode) {
      return '#44e97b'; // Green when active
    } else {
      return '#e94444'; // Red when off
    }
  };

  // Get button text and icon color
  const getMultiDepthButtonTextColor = () => {
    return isMultiDepthTransitioning || multiDepthMode ? '#fff' : '#fff';
  };

  // Depth labels for multi-depth sampling
  const depthLabels = {
    surface: 'Surface Sample (Top layer)',
    depth_2in: 'Shallow Sample (2-6 inches deep)', 
    depth_6in: 'Medium Sample (6-12 inches deep)',
    depth_12in: 'Deep Sample (12+ inches deep)'
  };
  const reasonText = typeof analysis?.reason === 'string' ? analysis.reason.toLowerCase() : '';
  const objectKeywords = [
    'object', 'cellphone', 'phone', 'laptop', 'car', 'bottle', 'bag', 'tv', 'remote', 'keyboard', 'mouse', 'book', 'chair', 'table', 'cup', 'bicycle', 'motorcycle', 'truck', 'bus', 'cat', 'dog', 'animal',
    'monitor', 'screen', 'computer', 'device', 'electronic', 'metal', 'panel', 'box', 'wire', 'cable', 'equipment'
  ];
  const personDetected = /person|human/.test(reasonText); // Match 'person' or 'human'
  // NEW: treat any reason mentioning object/monitor/screen/etc as object warning
  const objectDetected = !personDetected && (
    objectKeywords.some(word => reasonText.includes(word)) ||
    /object|monitor|screen|computer|device|electronic|metal|panel|box|wire|cable|equipment/.test(reasonText)
  );
  const isWarning = personDetected || objectDetected || (!analysis?.recommendation && analysis?.reason);

  // --- Live Preview Setup ---
  const startLivePreview = async () => {
    console.log('[LIVE PREVIEW DEBUG] Starting live preview...');
    console.log('[LIVE PREVIEW DEBUG] BACKEND_URL:', BACKEND_URL);
    
    try {
      // Check camera permissions first
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      console.log('[LIVE PREVIEW DEBUG] Camera permission status:', status);
      
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Camera permission is required for live preview.');
        return;
      }
      
      setLivePreview(true);
      console.log('[LIVE PREVIEW DEBUG] Live preview state set to true');
      
      // Set up socket connection
      if (!socketRef.current) {
        console.log('[SOCKET DEBUG] Creating socket connection...');
        socketRef.current = io(BACKEND_URL);
        console.log('[SOCKET DEBUG] Socket created:', socketRef.current);
        
        socketRef.current.on('connect', () => {
          console.log('[SOCKET DEBUG] Socket connected successfully');
        });
        
        socketRef.current.on('connect_error', (error: any) => {
          console.error('[SOCKET DEBUG] Socket connection error:', error);
        });
        
        socketRef.current.on('live_preview_result', (data: any) => {
          console.log('[SOCKET DEBUG] Received live preview result:', data);
          setLiveResults(data);
        });
        
        socketRef.current.on('disconnect', () => {
          console.log('[SOCKET DEBUG] Socket disconnected');
        });
      }

      // Start Google Lens-style continuous analysis
      startGoogleLensStylePreview();
      
    } catch (error) {
      console.error('[LIVE PREVIEW DEBUG] Error in startLivePreview:', error);
      setLivePreview(false);
    }
  };
  
  const startGoogleLensStylePreview = () => {
    console.log('[LIVE PREVIEW DEBUG] Starting Google Lens-style preview...');
    
    // Simulate real-time object detection with overlays
    const mockDetections = [
      {
        name: 'Soil Analysis',
        confidence: 0.95,
        xmin: 50,
        ymin: 80,
        xmax: 120,
        ymax: 140,
        color: '#4CAF50'
      },
      {
        name: 'Organic Matter',
        confidence: 0.85,
        xmin: 150,
        ymin: 60,
        xmax: 200,
        ymax: 100,
        color: '#2196F3'
      },
      {
        name: 'Moisture Level',
        confidence: 0.90,
        xmin: 80,
        ymin: 150,
        xmax: 140,
        ymax: 190,
        color: '#FF9800'
      }
    ];
    
    // Update live results every 2 seconds to simulate real-time detection
    const detectionInterval = setInterval(() => {
      if (!livePreview) {
        clearInterval(detectionInterval);
        return;
      }
      
      setLiveResults({
        soil: 'Sandy Loam',
        confidence: 0.78,
        objects: mockDetections
      });
    }, 2000);
    
    // Store interval for cleanup
    (startLivePreview as any).detectionInterval = detectionInterval;
  };

  const stopLivePreview = () => {
    setLivePreview(false);
    setLiveResults(null);
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  };

  React.useEffect(() => {
    let interval: any;
    console.log('[LIVE PREVIEW DEBUG] useEffect triggered, livePreview:', livePreview, 'cameraRef.current:', !!cameraRef.current);
    
    if (livePreview && cameraRef.current) {
      console.log('[LIVE PREVIEW DEBUG] Starting frame capture interval...');
      interval = setInterval(async () => {
        try {
          if (cameraRef.current) {
            console.log('[LIVE PREVIEW DEBUG] Capturing frame...');
            const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.3 });
            console.log('[LIVE PREVIEW DEBUG] Frame captured, base64 length:', photo.base64?.length);
            
            if (socketRef.current && photo.base64) {
              console.log('[LIVE PREVIEW DEBUG] Emitting frame to server...');
              socketRef.current.emit('live_preview_frame', { image: photo.base64 });
              console.log('[LIVE PREVIEW DEBUG] Frame emitted successfully');
            } else {
              console.log('[LIVE PREVIEW DEBUG] No socket or base64 data');
            }
          }
        } catch (error) {
          console.error('[LIVE PREVIEW DEBUG] Error capturing frame:', error);
        }
      }, 1000); // 1 frame per second
    } else {
      console.log('[LIVE PREVIEW DEBUG] Not starting interval - livePreview:', livePreview, 'cameraRef.current:', !!cameraRef.current);
    }
    
    return () => { 
      if (interval) {
        console.log('[LIVE PREVIEW DEBUG] Cleaning up interval');
        clearInterval(interval); 
      }
    };
  }, [livePreview]);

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
            refreshing={false}
            onRefresh={() => { setImage(null); setAnalysis(null); setError(null); setShowResultCard(false); }}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        {/* Header: Use rizza background, no solid color overlay */}
        <View style={{ paddingTop: 54, paddingBottom: 32, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, marginBottom: -28, position: 'relative', width: '100%' }}>
          {/* Back Button */}
          <TouchableOpacity
            style={{ position: 'absolute', top: 52, left: 18, zIndex: 10, backgroundColor: theme.card + 'CC', borderRadius: 22, padding: 6 }}
            onPress={() => navigation.navigate('Dashboard')}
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
          <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', letterSpacing: 1, marginBottom: 2 }}>Sage V1 Image Recognition</AppText>
          <AppText style={{ fontSize: 16, color: '#e8fce8', opacity: 0.92, textAlign: 'center', fontWeight: '500', letterSpacing: 0.2, marginBottom: 2, maxWidth: 300, alignSelf: 'center', paddingHorizontal: 8 }}>Analyze soil images with Sage V1</AppText>
        </View>
        <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-start', marginTop: -15 }}>
          <View style={{ backgroundColor: isDarkMode ? theme.card : '#fffDEE', borderRadius: 24, paddingVertical: 40, paddingHorizontal: 10, alignItems: 'center', width: '100%', maxWidth: '100%', alignSelf: 'stretch', minHeight: 720, shadowColor: theme.primary + '55', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 6, marginTop: 16 }}>
            {/* Drop zone / Image preview */}
            <View style={{
              width: 300,
              height: 300,
              borderRadius: 150, // fully rounded (circle)
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 18,
              position: 'relative',
            }}>
              {/* Outer Lottie ring animation, always visible but only animates when processing */}
              <LottieView
                source={require('../assets/scan-advanced.json')}
                autoPlay={processing}
                loop={processing}
                style={{
                  position: 'absolute',
                  width: 300,
                  height: 300,
                  top: 0,
                  left: 0,
                  zIndex: 0,
                  pointerEvents: 'none',
                }}
              />
              {/* NEW: Scan progress animation overlay (SCAN PROGRESS.json) when processing */}
              {processing && (
                <LottieView
                  source={require('../assets/SCAN PROGRESS.json')}
                  autoPlay
                  loop
                  style={{
                    position: 'absolute',
                    width: 180,
                    height: 180,
                    top: 60,
                    left: 60,
                    zIndex: 5,
                    backgroundColor: 'transparent',
                    pointerEvents: 'none',
                  }}
                />
              )}
              {/* Circular border and background */}
              <View style={{
                position: 'absolute',
                width: 300,
                height: 300,
                borderRadius: 150,
                borderWidth: 2,
                borderColor: theme.primary + '55',
                borderStyle: 'dashed',
                backgroundColor: isDarkMode ? theme.background : '#f8f8f8',
                zIndex: 1,
              }} />
              {/* Always show the image if selected */}
              {image && (
                <>
                  <Image
                    source={image ? { uri: image } : undefined}
                    style={{
                      width: 296,
                      height: 296,
                      borderRadius: 148, // fully round
                      opacity: processing ? 0.55 : 1,
                      position: 'absolute',
                      top: 2,
                      left: 2,
                      zIndex: 2,
                      resizeMode: 'cover', // ensure it fills the cutout
                    }}
                  />
                  {/* Enlarge button overlay */}
                  <TouchableOpacity
                    style={{ position: 'absolute', top: 18, right: 18, zIndex: 3, backgroundColor: '#fff', borderRadius: 22, padding: 6, opacity: 0.85 }}
                    onPress={() => setEnlargeModalVisible(true)}
                  >
                    <MaterialCommunityIcons name="magnify-plus" size={28} color={theme.primary} />
                  </TouchableOpacity>
                </>
              )}
              {/* Overlay loader and progress bar if processing */}
              {processing && (
                <>
                  {/* Centered analyzing status overlay */}
                  <View style={{
                    position: 'absolute',
                    top: '40%',
                    left: 0,
                    right: 0,
                    alignItems: 'center',
                    zIndex: 10,
                  }}>
                    <View style={{
                      backgroundColor: theme.card,
                      borderRadius: 22,
                      paddingVertical: 10,
                      paddingHorizontal: 32,
                      shadowColor: theme.primary,
                      shadowOpacity: 0.18,
                      shadowRadius: 8,
                      elevation: 8,
                      minWidth: 120,
                      maxWidth: 220,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: theme.primary + '33',
                      opacity: 0.97,
                    }}>
                      <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18 }}>
                        {progress < 10 && `Uploading image${'.'.repeat(dotStep + 1)}`}
                        {progress >= 10 && progress <= 80 && `Analyzing${'.'.repeat(dotStep + 1)}`}
                        {progress > 80 && progress < 100 && `Almost done${'.'.repeat(dotStep + 1)}`}
                        {progress === 100 && 'Finishing...'}
                      </AppText>
                    </View>
                  </View>
                </>
              )}
              {/* If not processing and analysis result, show result image */}
              {!processing && analysis && analysis.visualization_url && (
                <Image source={{ uri: `${BACKEND_URL}${analysis.visualization_url}` }} style={{ width: 220, height: 220, borderRadius: 14, position: 'absolute', top: 40, left: 40, zIndex: 2 }} resizeMode="contain" />
              )}
              {/* If no image and not processing, show placeholder text */}
              {!image && !processing && !analysis && (
                <AppText style={{ color: theme.primary + '99', fontSize: 16, textAlign: 'center', zIndex: 2 }}>Tap Camera or Gallery to select an image</AppText>
              )}
            </View>
            {/* Camera & Gallery Buttons - side by side, slightly smaller, less space, moved further below scan area */}
            {!showResultCard && (
              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 24, marginBottom: 20, width: '100%', minHeight: 80 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.secondary,
                    borderRadius: 45, // pill shape
                    width: 150,
                    height: 48,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    shadowColor: theme.primary,
                    shadowOpacity: 0.14,
                    shadowRadius: 8,
                    elevation: 8,
                    marginRight: 16,
                    paddingHorizontal: 12,
                    paddingVertical: 0,
                  }}
                  onPress={pickImageFromCamera}
                  disabled={processing}
                >
                  <MaterialCommunityIcons name="camera" size={24} color={theme.primary} style={{ marginRight: 8 }} />
                  <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Camera</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.secondary,
                    borderRadius: 45, // pill shape
                    width: 150,
                    height: 48,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    shadowColor: theme.primary,
                    shadowOpacity: 0.14,
                    shadowRadius: 8,
                    elevation: 8,
                    marginLeft: 0,
                    paddingHorizontal: 12,
                    paddingVertical: 0,
                  }}
                  onPress={pickImageFromGallery}
                  disabled={processing}
                >
                  <MaterialCommunityIcons name="image" size={24} color={theme.primary} style={{ marginRight: 8 }} />
                  <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 16 }}>Gallery</AppText>
                </TouchableOpacity>
              </View>
            )}

            {/* Multi-Depth Mode Toggle */}
            <View style={{ alignItems: 'center', marginTop: 10, marginBottom: 10 }}>
              <TouchableOpacity
                style={{
                  backgroundColor: getMultiDepthButtonColor(),
                  borderRadius: 20,
                  paddingVertical: 10,
                  paddingHorizontal: 20,
                  flexDirection: 'row',
                  alignItems: 'center',
                  shadowColor: getMultiDepthButtonColor(),
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  elevation: 4,
                  opacity: isMultiDepthTransitioning ? 0.8 : 1,
                }}
                onPress={toggleMultiDepthMode}
                disabled={processing || isMultiDepthTransitioning}
              >
                <MaterialCommunityIcons 
                  name={isMultiDepthTransitioning ? "cog" : multiDepthMode ? "layers-triple" : "layers"} 
                  size={20} 
                  color={getMultiDepthButtonTextColor()} 
                  style={{ marginRight: 8, ...(isMultiDepthTransitioning && { 
                    transform: [{ rotate: '45deg' }] 
                  })}} 
                />
                <AppText style={{ 
                  color: getMultiDepthButtonTextColor(), 
                  fontWeight: 'bold', 
                  fontSize: 14 
                }}>
                  {isMultiDepthTransitioning ? 'Switching...' : multiDepthMode ? 'Multi-Depth Mode ON' : 'Multi-Depth Mode OFF'}
                </AppText>
              </TouchableOpacity>
            </View>

            {/* Proceed/Cancel buttons when image is selected */}
            {image && !showResultCard && (
              <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10, marginBottom: 28 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.primary,
                    borderRadius: 18,
                    paddingVertical: 12,
                    paddingHorizontal: 32,
                    marginRight: 18,
                    shadowColor: theme.primary,
                    shadowOpacity: 0.13,
                    shadowRadius: 6,
                    elevation: 4,
                  }}
                  onPress={() => {
                    console.log('[ANALYSIS] Proceed button pressed');
                    if (image) {
                      analyzeImage(image);
                    }
                  }}
                  disabled={processing}
                >
                  <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 17 }}>Proceed</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.secondary,
                    borderRadius: 18,
                    paddingVertical: 12,
                    paddingHorizontal: 32,
                    shadowColor: theme.primary,
                    shadowOpacity: 0.08,
                    shadowRadius: 6,
                    elevation: 2,
                  }}
                  onPress={() => {
                    setImage(null);
                    setResult(null);
                    setAnalysis(null);
                    setError(null);
                  }}
                  disabled={processing}
                >
                  <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 17 }}>Cancel</AppText>
                </TouchableOpacity>
              </View>
            )}

            {/* Live Analysis Button */}
            {!showResultCard && !image && (
              <View style={{ alignItems: 'center', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.primary,
                    borderRadius: 18,
                    paddingVertical: 12,
                    paddingHorizontal: 32,
                    shadowColor: theme.primary,
                    shadowOpacity: 0.14,
                    shadowRadius: 8,
                    elevation: 8,
                  }}
                  onPress={() => {
                    console.log('[LIVE ANALYSIS] Navigate to Live Analysis screen');
                    navigate('LiveAnalysis');
                  }}
                >
                  <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 16 }}>
                    🔍 Live Analysis
                  </AppText>
                </TouchableOpacity>
              </View>
            )}

            {/* Toast-style status notifications for scan stages (bottom) */}
            {/* Removed duplicate status toast at the bottom. Only the centered overlay in the image preview area remains. */}

            {/* Toast-style progress bar notification (bottom) */}
            {processing && (
              <View style={{
                position: 'absolute',
                bottom: 36,
                left: 0,
                right: 0,
                alignItems: 'center',
                zIndex: 999,
              }}>
                <View style={{
                  backgroundColor: theme.card,
                  borderRadius: 18,
                  paddingVertical: 14,
                  paddingHorizontal: 32,
                  shadowColor: theme.primary,
                  shadowOpacity: 0.18,
                  shadowRadius: 8,
                  elevation: 8,
                  minWidth: 220,
                  maxWidth: 340,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: theme.primary + '33',
                }}>
                  <View style={{ width: 180, height: 14, borderRadius: 7, backgroundColor: theme.primary + '22', overflow: 'hidden', borderWidth: 1, borderColor: theme.primary + '33' }}>
                    <Animated.View style={{
                      height: 14,
                      borderRadius: 7,
                      width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                      backgroundColor: theme.primary,
                      opacity: 0.85
                    }} />
                  </View>
                  <AppText style={{ color: theme.primary + '99', fontWeight: 'bold', fontSize: 14, marginTop: 4 }}>{progress}%</AppText>
                </View>
              </View>
            )}

            {/* Result Card only shown after user taps 'View Scan Details' */}
            {showResultCard && analysis && (() => {
              // Debug log
              console.log('Analysis result:', analysis);

              return (
                <Animated.View style={[styles.resultCard, {
                  backgroundColor: isDarkMode ? theme.card : '#181c1f',
                  borderRadius: 28,
                  padding: 24,
                  marginTop: 24,
                  width: 340,
                  alignItems: 'center',
                  shadowColor: theme.primary,
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: 0.18,
                  shadowRadius: 18,
                  elevation: 10,
                  borderWidth: 2,
                  borderColor: analysis.recommendation === 'unsafe' ? '#d32f2f' : analysis.recommendation === 'possible' ? '#fbc02d' : '#44e97b',
                }]}> 
                  {/* Top Icon or Main Image */}
                  {/* Show Lottie animation for barren or semi-vegetative results, otherwise show icon */}
                  {personDetected ? (
                    <LottieView
                      source={require('../assets/person.json')}
                      autoPlay
                      loop={false}
                      style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                    />
                  ) : objectDetected ? (
                    <LottieView
                      source={require('../assets/report.json')}
                      autoPlay
                      loop={false}
                      style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                    />
                  ) : analysis?.cnn_soil_pred_label && analysis.cnn_soil_pred_label.toLowerCase().includes('barren') ? (
                    <LottieView
                      source={require('../assets/barren.json')}
                      autoPlay
                      loop={false}
                      style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                    />
                  ) : analysis?.cnn_soil_pred_label && analysis.cnn_soil_pred_label.toLowerCase().includes('semi-vegetative') ? (
                    <LottieView
                      source={require('../assets/semi-vegetative.json')}
                      autoPlay
                      loop={false}
                      style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                    />
                  ) : analysis?.cnn_soil_pred_label && analysis.cnn_soil_pred_label.toLowerCase().includes('suspected fertile') ? (
                    <LottieView
                      source={require('../assets/checkmark.json')}
                      autoPlay
                      loop={false}
                      style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                    />
                  ) : (
                    <View style={{ backgroundColor: '#232b2f', borderRadius: 50, padding: 16, marginBottom: 10, elevation: 3, alignSelf: 'center' }}>
                      {isWarning ? (
                        <MaterialCommunityIcons name="alert-circle" size={48} color="#d32f2f" />
                      ) : (
                        <MaterialCommunityIcons name={
                          analysis.recommendation === 'unsafe' ? 'close-circle' :
                          analysis.recommendation === 'possible' ? 'help-circle' :
                          analysis.recommendation === 'moderate' ? 'alert-circle' :
                          'check-circle'
                        } size={48} color={
                          analysis.recommendation === 'unsafe' ? '#d32f2f' :
                          analysis.recommendation === 'possible' || analysis.recommendation === 'moderate' ? '#fbc02d' :
                          '#44e97b'
                        } />
                      )}
                    </View>
                  )
                  }
                  <AppText style={{
                    fontSize: 20,
                    fontWeight: 'bold',
                    color: '#44e97b',
                    marginBottom: 6,
                    textAlign: 'center',
                    letterSpacing: 0.2,
                  }}>
                    {analysis?.cnn_soil_pred_label
                      ? `Soil Type: ${analysis.cnn_soil_pred_label}`
                      : 'Soil Type: Unknown'}
                  </AppText>
                  <AppText style={{
                    fontSize: 26,
                    fontWeight: 'bold',
                    color: isWarning ? '#d32f2f' : (analysis.recommendation === 'unsafe' ? '#d32f2f' : '#44e97b'),
                    marginBottom: 8,
                    textAlign: 'center',
                    letterSpacing: 0.2,
                  }}>
                    {personDetected
                      ? 'Person Detected - Vegetation Analysis Skipped'
                      : objectDetected
                      ? 'Object Detected - Vegetation Analysis Skipped'
                      : analysis.recommendation === 'unsafe' ? 'Not Recommended'
                      : analysis.recommendation === 'possible' ? 'Moderate Probability'
                      : analysis.recommendation === 'moderate' ? 'Caution'
                      : 'Safe to Plant Trees!'}
                  </AppText>
                  {/* Only show details if not a person/object-detected warning */}
                  {!isWarning && (
                    <View style={{ width: '100%', marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="leaf" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                        <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>Vegetation %:</AppText>
                        <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>{analysis.vegetation}</AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="grass" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                        <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>Green %:</AppText>
                        <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>{analysis.green}</AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="sprout" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                        <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>Fertility %:</AppText>
                        <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>{analysis.fertility}</AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="ruler" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                        <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>Scan Depth:</AppText>
                        <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>
                          {analysis.multi_layer_analysis?.scanning_depth?.depth_centimeters 
                            ? `${analysis.multi_layer_analysis.scanning_depth.depth_centimeters.toFixed(0)}cm` 
                            : 'Surface'}
                        </AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="brain" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                        <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>CNN Confidence:</AppText>
                        <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>{(analysis.cnn_soil_pred_prob * 100).toFixed(1)}%</AppText>
                      </View>
                      {analysis.mean_color && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                          <MaterialCommunityIcons name="palette" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                          <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>Mean Color:</AppText>
                          <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>{Array.isArray(analysis.mean_color) ? `RGB(${analysis.mean_color.map((v: number) => Math.round(v)).join(', ')})` : analysis.mean_color}</AppText>
                        </View>
                      )}
                      {analysis.laplacian_variance !== undefined && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                          <MaterialCommunityIcons name="texture-box" size={22} color="#44e97b" style={{ marginRight: 8 }} />
                          <AppText style={{ fontSize: 17, color: '#fff', fontWeight: 'bold', flex: 1 }}>Texture:</AppText>
                          <AppText style={{ fontSize: 17, color: '#44e97b', fontWeight: 'bold' }}>{analysis.laplacian_variance.toFixed(2)}</AppText>
                        </View>
                      )}
                    </View>
                  )}
                  <AppText style={{
                    fontSize: 16,
                    fontWeight: 'bold',
                    marginBottom: 16,
                    textAlign: 'center',
                    color: isWarning ? '#d32f2f' : (analysis.recommendation === 'unsafe' ? '#d32f2f' : '#44e97b'),
                    opacity: 0.93,
                  }}>
                    {analysis.reason || 'No specific reason provided.'}
                  </AppText>
                  {/* --- Advanced Visualizations inside Result Card --- */}
                  {analysis?.segmentation_overlay_url && (
                    <View style={{ marginBottom: 10, alignItems: 'center' }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', marginBottom: 4 }}>Segmentation Overlay</AppText>
                      <Image source={{ uri: `${BACKEND_URL}${analysis.segmentation_overlay_url}` }} style={{ width: 180, height: 180, borderRadius: 14, marginBottom: 8 }} resizeMode="contain" />
                    </View>
                  )}
                  {analysis?.green_mask_url && (
                    <View style={{ marginBottom: 10, alignItems: 'center' }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', marginBottom: 4 }}>Green Mask</AppText>
                      <Image source={{ uri: `${BACKEND_URL}${analysis.green_mask_url}` }} style={{ width: 180, height: 180, borderRadius: 14, marginBottom: 8 }} resizeMode="contain" />
                    </View>
                  )}
                  {analysis?.brown_mask_url && (
                    <View style={{ marginBottom: 10, alignItems: 'center' }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', marginBottom: 4 }}>Brown Mask</AppText>
                      <Image source={{ uri: `${BACKEND_URL}${analysis.brown_mask_url}` }} style={{ width: 180, height: 180, borderRadius: 14, marginBottom: 8 }} resizeMode="contain" />
                    </View>
                  )}
                  <TouchableOpacity
                    style={{ backgroundColor: '#44e97b', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 12, marginTop: 8, width: 220 }}
                    onPress={() => { setShowResultCard(false); setImage(null); setAnalysis(null); setError(null); }}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Scan Another</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.secondary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
                    onPress={handleSaveAndShare}
                  >
                    <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Share as PDF</AppText>
                  </TouchableOpacity>
                  {/* View More Details Button */}
                  {analysis?.enhanced_soil_analysis && (
                    <TouchableOpacity
                      style={{ backgroundColor: '#232b2f', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 38, marginBottom: 8, width: 220, borderWidth: 1, borderColor: '#44e97b55' }}
                      onPress={openSheet}
                    >
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>
                        View Phase 1 Details
                      </AppText>
                    </TouchableOpacity>
                  )}
                  {/* Visualization Gallery Button */}
                  <TouchableOpacity
                    style={{ backgroundColor: '#6bcf7f', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 38, marginBottom: 8, width: 220, borderWidth: 1, borderColor: '#44e97b' }}
                    onPress={() => navigation.navigate('VisualizationGallery')}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>
                      📸 View All Visualizations
                    </AppText>
                  </TouchableOpacity>
                  {/* Multi-Layer Analysis Button - Only show when multi-depth mode is ON */}
                  {multiDepthMode && analysis?.multi_layer_analysis && (
                    <TouchableOpacity
                      style={{ backgroundColor: '#1a2f1a', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 38, marginBottom: 8, width: 220, borderWidth: 1, borderColor: '#44e97b' }}
                      onPress={() => navigation.navigate('MultiLayerAnalysis', { analysis, imageUri: image })}
                    >
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>
                        🌱 Multi-Layer Analysis
                      </AppText>
                    </TouchableOpacity>
                  )}
                  
                  {/* FAB for Detailed Analysis */}
                  <TouchableOpacity
                    style={{
                      position: 'absolute',
                      bottom: 20,
                      right: 20,
                      backgroundColor: '#44e97b',
                      borderRadius: 28,
                      width: 56,
                      height: 56,
                      justifyContent: 'center',
                      alignItems: 'center',
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.3,
                      shadowRadius: 8,
                      elevation: 8,
                      borderWidth: 2,
                      borderColor: '#fff',
                    }}
                    onPress={() => setShowDetailedAnalysisModal(true)}
                  >
                    <MaterialCommunityIcons name="chart-line" size={24} color="#fff" />
                  </TouchableOpacity>
                </Animated.View>
              );
            })()}
            {error && (
              <AppText style={{ color: '#d32f2f', fontWeight: 'bold', marginTop: 12, textAlign: 'center' }}>{error}</AppText>
            )}
            {/* Button to open slider comparison */}
            {showResultCard && analysis && analysis.visualization_url && image && !showSlider && (
              <TouchableOpacity
                style={{ marginTop: 10, backgroundColor: theme.primary, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 24, alignSelf: 'center' }}
                onPress={() => setShowSlider(true)}
              >
                <AppText style={{ color: '#fff', fontWeight: 'bold' }}>Compare Before/After</AppText>
              </TouchableOpacity>
            )}
            {/* Comparison Modal */}
            {analysis && analysis.visualization_url && image && (
              <Modal
                visible={showSlider}
                transparent
                animationType="fade"
                onRequestClose={() => setShowSlider(false)}
              >
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                  <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 24, alignItems: 'center', width: 340, maxWidth: '95%' }}>
                    <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, marginBottom: 10 }}>Before / After Comparison</AppText>
                    <View style={{ width: 260, height: 260, position: 'relative', borderRadius: 18, overflow: 'hidden', backgroundColor: '#222', borderWidth: 2, borderColor: '#44e97b55', marginBottom: 12 }}>
                      {/* Original Image (left side) */}
                      <Image source={image ? { uri: image } : undefined} style={{ width: 260, height: 260, position: 'absolute', left: 0, top: 0 }} resizeMode="cover" />
                      {/* Processed Image (right side, revealed by slider) */}
                      <View style={{ position: 'absolute', left: 0, top: 0, width: 260 * sliderValue, height: 260, overflow: 'hidden' }}>
                        <Image source={{ uri: `${BACKEND_URL}${analysis.visualization_url}` }} style={{ width: 260, height: 260 }} resizeMode="cover" />
                      </View>
                      {/* Slider handle */}
                      <View style={{ position: 'absolute', left: 260 * sliderValue - 12, top: 0, width: 24, height: 260, alignItems: 'center', justifyContent: 'center', zIndex: 2 }}>
                        <View style={{ width: 4, height: 260, backgroundColor: '#44e97b', borderRadius: 2 }} />
                      </View>
                    </View>
                    <Slider
                      style={{ width: 260, marginTop: 0, marginBottom: 10 }}
                      minimumValue={0}
                      maximumValue={1}
                      value={sliderValue}
                      onValueChange={setSliderValue}
                      minimumTrackTintColor="#44e97b"
                      maximumTrackTintColor="#eee"
                      thumbTintColor="#44e97b"
                    />
                    <AppText style={{ color: theme.primary, fontWeight: 'bold', marginTop: 8, marginBottom: 6 }}>Analysis Metrics</AppText>
                    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                      <ProgressChart
                        data={{
                          labels: ['Vegetation', 'Green', 'Fertility'],
                          data: [
                            Math.max(0, Math.min(1, Number(analysis.vegetation) / 100)),
                            Math.max(0, Math.min(1, Number(analysis.green) / 100)),
                            Math.max(0, Math.min(1, Number(analysis.fertility) / 100)),
                          ],
                        }}
                        width={260}
                        height={220}
                        strokeWidth={18}
                        radius={60}
                        chartConfig={{
                          backgroundColor: '#222',
                          backgroundGradientFrom: '#232b2f',
                          backgroundGradientTo: '#232b2f',
                          color: (opacity = 1) => `rgba(68,233,123, ${opacity})`,
                          labelColor: () => '#fff',
                        }}
                        hideLegend={false}
                        style={{ marginVertical: 8, borderRadius: 12 }}
                      />
                    </View>
                    {/* Custom legend */}
                    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 8 }}>
                        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#44e97b', marginRight: 6 }} />
                        <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>Vegetation</AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 8 }}>
                        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#44e9e9', marginRight: 6 }} />
                        <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>Green</AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 8 }}>
                        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#e9e944', marginRight: 6 }} />
                        <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>Fertility</AppText>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={{ marginTop: 18, backgroundColor: theme.primary, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 32 }}
                      onPress={() => setShowSlider(false)}
                    >
                      <AppText style={{ color: '#fff', fontWeight: 'bold' }}>Close Comparison</AppText>
                    </TouchableOpacity>
                  </View>
                </View>
              </Modal>
            )}

            {/* Shortcut to Scans screen */}
            <TouchableOpacity
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                backgroundColor: theme.primary,
                borderRadius: 22,
                padding: 8,
                zIndex: 20,
                elevation: 8,
              }}
              onPress={() => navigation.navigate('Scans')}
              activeOpacity={0.85}
              accessibilityLabel="Go to Scans"
            >
              <MaterialCommunityIcons name="history" size={28} color={theme.card} />
            </TouchableOpacity>

            {/* Disclaimer Modal */}
            <Modal
              visible={showDisclaimerModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowDisclaimerModal(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <View style={{
                  backgroundColor: theme.card,
                  borderRadius: 20,
                  padding: 30,
                  margin: 20,
                  maxWidth: 350,
                  alignItems: 'center',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.25,
                  shadowRadius: 10,
                  elevation: 5,
                }}>
                  <MaterialCommunityIcons name="information" size={48} color={theme.primary} style={{ marginBottom: 15 }} />
                  <AppText style={{ color: theme.text, fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 15 }}>
                    Soil Analysis Disclaimer
                  </AppText>
                  <AppText style={{ color: theme.text, fontSize: 14, textAlign: 'center', marginBottom: 20, lineHeight: 20 }}>
                    Some soil analysis results may vary based on environmental factors. This analysis provides guidance but should not replace professional soil testing.
                  </AppText>
                  <TouchableOpacity
                    style={{
                      backgroundColor: theme.primary,
                      borderRadius: 25,
                      paddingVertical: 12,
                      paddingHorizontal: 30,
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                    onPress={startScanningAfterDisclaimer}
                  >
                    <MaterialCommunityIcons name="camera" size={20} color="#fff" style={{ marginRight: 8 }} />
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                      Start Scanning
                    </AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>

            {/* Scan Complete Modal: Always appears after successful scan */}
            <Modal
              visible={showScanModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowScanModal(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 320, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
                  <LottieView
                    source={require('../assets/checkmark.json')}
                    autoPlay
                    loop={false}
                    style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                  />
                  <AppText style={{ fontSize: 24, fontWeight: 'bold', color: theme.primary, marginBottom: 12, textAlign: 'center' }}>Scan Complete!</AppText>
                  <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>Tap below to view your scan results.</AppText>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
                    onPress={() => { setShowScanModal(false); setShowResultCard(true); }}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>View Scan Details</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
            {/* Rate Limit Modal: uses rate limit animation */}
            <Modal
              visible={showRateLimitModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowRateLimitModal(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 320, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
                  <LottieView
                    source={require('../assets/rate limit.json')}
                    autoPlay
                    loop={false}
                    style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                  />
                  <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Rate Limit Reached</AppText>
                  <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>You have reached the maximum number of scans allowed per hour. Please wait and try again later.</AppText>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
                    onPress={() => setShowRateLimitModal(false)}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>OK</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
            {/* Enlarge Image Modal */}
            <Modal
              visible={enlargeModalVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setEnlargeModalVisible(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <TouchableOpacity style={{ position: 'absolute', top: 40, right: 20, zIndex: 10 }} onPress={() => setEnlargeModalVisible(false)}>
                  <MaterialCommunityIcons name="close-circle" size={32} color="#fff" />
                </TouchableOpacity>
                <Image
                  source={image ? { uri: image } : undefined}
                  style={{ width: '90%', height: '90%', borderRadius: 16 }}
                  resizeMode="contain"
                />
              </View>
            </Modal>
            {/* Failed Analysis Modal: shows when analysis fails due to unidentified category */}
            <Modal
              visible={showFailedModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowFailedModal(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 340, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
                  <LottieView
                    source={require('../assets/failed.json')}
                    autoPlay
                    loop={false}
                    style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                  />
                  <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Analysis Failed</AppText>
                  <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>
                    The image could not be analyzed. This usually happens if the photo is too blurry, too dark, or does not clearly show a soil or land area. Please try again with a clearer image of the soil or land surface, avoiding people or objects in the frame.
                  </AppText>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
                    onPress={() => { setShowFailedModal(false); setImage(null); setAnalysis(null); setError(null); }}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Try Again</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
            {/* Network Error Modal: shows when backend/network is unreachable */}
            <Modal
              visible={showNetworkErrorModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowNetworkErrorModal(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 340, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
                  <LottieView
                    source={require('../assets/failed.json')}
                    autoPlay
                    loop={false}
                    style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                  />
                  <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Network Unreachable</AppText>
                  <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>
                    The app could not connect to the analysis server. Please check your internet connection or try again later. If the problem persists, the backend may be temporarily unavailable.
                  </AppText>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
                    onPress={() => { setShowNetworkErrorModal(false); if (image) analyzeImage(image); }}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Retry</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.secondary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 0, width: 220 }}
                    onPress={() => { setShowNetworkErrorModal(false); setImage(null); setAnalysis(null); setError(null); }}
                  >
                    <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Close</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          </View>
        </View>
      </ScrollView>

      {/* Phase 1 Details Bottom Sheet */}
      {showEnhancedDetails && (
        <>
          {/* Overlay */}
          <TouchableOpacity
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: '#00000066',
              zIndex: 1000,
            }}
            activeOpacity={1}
            onPress={closeSheet}
          />
          
          {/* Sheet Container */}
          <Animated.View
            style={[
              sheetStyle,
              { backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg }
            ]}
          >
            {/* Sheet Header */}
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 20,
              borderBottomWidth: 1,
              borderBottomColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').accent,
            }}>
              <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 18 }}>
                🧪 Phase 1 Soil Analysis
              </AppText>
              <TouchableOpacity
                style={{ padding: 4 }}
                onPress={closeSheet}
              >
                <MaterialCommunityIcons name="close" size={24} color={getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text} />
              </TouchableOpacity>
            </View>

          {/* Sheet Content */}
          <ScrollView style={{ flex: 1, padding: 20 }} showsVerticalScrollIndicator={false}>
              {/* Scanned Image */}
              <View style={{ marginBottom: 20 }}>
                <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                  Scanned Image
                </AppText>
                <Image
                  source={image ? { uri: image } : undefined}
                  style={{
                    width: '100%',
                    height: 200,
                    borderRadius: 12,
                    backgroundColor: '#232b2f',
                  }}
                  resizeMode="cover"
                />
              </View>

              {/* Soil Classification */}
              <View style={{ marginBottom: 20 }}>
                <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                  Classification Scores
                </AppText>
                <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                  {Object.entries(analysis?.enhanced_soil_analysis?.classification_scores || {}).map(([soilType, score]) => (
                    <View key={soilType} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <AppText style={{ color: '#ccc', fontSize: 14, textTransform: 'capitalize' }}>
                        {soilType}
                      </AppText>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={{
                          width: 60,
                          height: 6,
                          backgroundColor: '#333',
                          borderRadius: 3,
                          marginRight: 8,
                          overflow: 'hidden',
                        }}>
                          <View style={{
                            width: `${(score as number) * 100}%`,
                            height: '100%',
                            backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').primary,
                            borderRadius: 3,
                          }} />
                        </View>
                        <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 14, minWidth: 40 }}>
                          {(score as number).toFixed(3)}
                        </AppText>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              {/* Soil Type Information */}
              <View style={{ marginBottom: 20 }}>
                <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                  Soil Type Analysis
                </AppText>
                <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Soil Composition:</AppText>
                    <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                      {getSoilTypeDisplay(analysis?.cnn_soil_pred_label, analysis?.enhanced_soil_analysis?.soil_type)}
                    </AppText>
                  </View>
                </View>
              </View>

              {/* Soil Composition */}
              <View style={{ marginBottom: 20 }}>
                <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                  Soil Composition
                </AppText>
                <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Sandy Loam:</AppText>
                    <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 14 }}>
                      {((analysis?.enhanced_soil_analysis?.classification_scores?.sandy || 0) * 100).toFixed(1)}%
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Clay:</AppText>
                    <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 14 }}>
                      {((analysis?.enhanced_soil_analysis?.classification_scores?.clay || 0) * 100).toFixed(1)}%
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Loam:</AppText>
                    <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 14 }}>
                      {((analysis?.enhanced_soil_analysis?.classification_scores?.loam || 0) * 100).toFixed(1)}%
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Sandy:</AppText>
                    <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 14 }}>
                      {((analysis?.enhanced_soil_analysis?.classification_scores?.sandy || 0) * 100).toFixed(1)}%
                    </AppText>
                  </View>
                </View>
              </View>

              {/* Fertility Information */}
              <View style={{ marginBottom: 20 }}>
                <AppText style={{ color: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').text, fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                  Fertility Analysis
                </AppText>
                <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Level:</AppText>
                    <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                      {getFertilityLevel(Number(analysis?.fertility) || 0)}
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <AppText style={{ color: '#ccc', fontSize: 14 }}>Confidence:</AppText>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{
                        width: 60,
                        height: 6,
                        backgroundColor: '#333',
                        borderRadius: 3,
                        marginRight: 8,
                        overflow: 'hidden',
                      }}>
                        <View style={{
                          width: `${Math.min(100, Number(analysis?.fertility) || 0)}%`,
                          height: '100%',
                          backgroundColor: '#44e97b',
                          borderRadius: 3,
                        }} />
                      </View>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14, minWidth: 40 }}>
                        {Number(analysis?.fertility || 0).toFixed(1)}%
                      </AppText>
                    </View>
                  </View>
                </View>
              </View>

              {/* Color Features */}
              {analysis?.enhanced_soil_analysis?.color_features && (
                <View style={{ marginBottom: 20 }}>
                  <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                    Color Analysis
                  </AppText>
                  <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Avg Lightness:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.color_features.avg_lightness?.toFixed(2)}
                      </AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Color Variance:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.color_features.color_variance?.toFixed(2)}
                      </AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Avg Saturation:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.color_features.avg_saturation?.toFixed(2)}
                      </AppText>
                    </View>
                  </View>
                </View>
              )}

              {/* Texture Features */}
              {analysis?.enhanced_soil_analysis?.texture_features && (
                <View style={{ marginBottom: 20 }}>
                  <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                    Texture Analysis
                  </AppText>
                  <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Contrast:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.texture_features.contrast?.toFixed(3)}
                      </AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Entropy:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.texture_features.entropy?.toFixed(3)}
                      </AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Homogeneity:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.texture_features.homogeneity?.toFixed(3)}
                      </AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>Energy:</AppText>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14 }}>
                        {analysis.enhanced_soil_analysis.texture_features.energy?.toFixed(3)}
                      </AppText>
                    </View>
                  </View>
                </View>
              )}

              {/* CNN Probability */}
              {analysis?.cnn_soil_pred_prob && (
                <View style={{ marginBottom: 20 }}>
                  <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
                    Model Confidence
                  </AppText>
                  <View style={{ backgroundColor: getSoilColorScheme(analysis?.cnn_soil_pred_label || '').bg, borderRadius: 8, padding: 12 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <AppText style={{ color: '#ccc', fontSize: 14 }}>CNN Confidence:</AppText>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={{
                          width: 60,
                          height: 6,
                          backgroundColor: '#333',
                          borderRadius: 3,
                          marginRight: 8,
                          overflow: 'hidden',
                        }}>
                          <View style={{
                            width: `${(analysis.cnn_soil_pred_prob * 100)}%`,
                            height: '100%',
                            backgroundColor: '#44e97b',
                            borderRadius: 3,
                          }} />
                        </View>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 14, minWidth: 45 }}>
                          {(analysis.cnn_soil_pred_prob * 100).toFixed(1)}%
                        </AppText>
                      </View>
                    </View>
                  </View>
                </View>
              )}

              {/* Additional padding at bottom */}
              <View style={{ height: 40 }} />
            </ScrollView>
          </Animated.View>
        </>
      )}
      {/* Scan Complete Modal: Always appears after successful scan */}
      <Modal
        visible={showScanModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowScanModal(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 320, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
            <LottieView
              source={require('../assets/checkmark.json')}
              autoPlay
              loop={false}
              style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
            />
            <AppText style={{ fontSize: 24, fontWeight: 'bold', color: theme.primary, marginBottom: 12, textAlign: 'center' }}>Scan Complete!</AppText>
            <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>Tap below to view your scan results.</AppText>
            <TouchableOpacity
              style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
              onPress={() => { setShowScanModal(false); setShowResultCard(true); }}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>View Scan Details</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Rate Limit Modal: uses rate limit animation */}
      <Modal
        visible={showRateLimitModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRateLimitModal(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 320, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
            <LottieView
              source={require('../assets/rate limit.json')}
              autoPlay
              loop={false}
              style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
            />
            <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Rate Limit Reached</AppText>
            <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>You have reached the maximum number of scans allowed per hour. Please wait and try again later.</AppText>
            <TouchableOpacity
              style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
              onPress={() => setShowRateLimitModal(false)}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>OK</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Enlarge Image Modal */}
      <Modal
        visible={enlargeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEnlargeModalVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
          <TouchableOpacity style={{ position: 'absolute', top: 40, right: 20, zIndex: 10 }} onPress={() => setEnlargeModalVisible(false)}>
            <MaterialCommunityIcons name="close-circle" size={32} color="#fff" />
          </TouchableOpacity>
          <Image
            source={image ? { uri: image } : undefined}
            style={{ width: '90%', height: '90%', borderRadius: 16 }}
            resizeMode="contain"
          />
        </View>
      </Modal>
      {/* Failed Analysis Modal: shows when analysis fails due to unidentified category */}
      <Modal
        visible={showFailedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFailedModal(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 340, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
            <LottieView
              source={require('../assets/failed.json')}
              autoPlay
              loop={false}
              style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
            />
            <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Analysis Failed</AppText>
            <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>
              The image could not be analyzed. This usually happens if the photo is too blurry, too dark, or does not clearly show a soil or land area. Please try again with a clearer image of the soil or land surface, avoiding people or objects in the frame.
            </AppText>
            <TouchableOpacity
              style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
              onPress={() => { setShowFailedModal(false); setImage(null); setAnalysis(null); setError(null); }}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Try Again</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Network Error Modal: shows when backend/network is unreachable */}
      <Modal
        visible={showNetworkErrorModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNetworkErrorModal(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 340, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
            <LottieView
              source={require('../assets/failed.json')}
              autoPlay
              loop={false}
              style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
            />
            <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Network Unreachable</AppText>
            <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>
              The app could not connect to the analysis server. Please check your internet connection or try again later. If the problem persists, the backend may be temporarily unavailable.
            </AppText>
            <TouchableOpacity
              style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
              onPress={() => { setShowNetworkErrorModal(false); if (image) analyzeImage(image); }}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Retry</AppText>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ backgroundColor: theme.secondary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 0, width: 220 }}
              onPress={() => { setShowNetworkErrorModal(false); setImage(null); setAnalysis(null); setError(null); }}
            >
              <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Close</AppText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
            {/* Network Error Modal: shows when backend/network is unreachable */}
            <Modal
              visible={showNetworkErrorModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowNetworkErrorModal(false)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000A' }}>
                <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 32, alignItems: 'center', width: 340, shadowColor: theme.primary, shadowOpacity: 0.18, shadowRadius: 18, elevation: 10 }}>
                  <LottieView
                    source={require('../assets/failed.json')}
                    autoPlay
                    loop={false}
                    style={{ width: 120, height: 120, marginBottom: 18, backgroundColor: 'transparent' }}
                  />
                  <AppText style={{ fontSize: 24, fontWeight: 'bold', color: '#d32f2f', marginBottom: 12, textAlign: 'center' }}>Network Unreachable</AppText>
                  <AppText style={{ fontSize: 16, color: '#444', marginBottom: 18, textAlign: 'center' }}>
                    The app could not connect to the analysis server. Please check your internet connection or try again later. If the problem persists, the backend may be temporarily unavailable.
                  </AppText>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 8, width: 220 }}
                    onPress={() => { setShowNetworkErrorModal(false); if (image) analyzeImage(image); }}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Retry</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.secondary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 38, marginBottom: 0, width: 220 }}
                    onPress={() => { setShowNetworkErrorModal(false); setImage(null); setAnalysis(null); setError(null); }}
                  >
                    <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>Close</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
            {/* Live Preview UI */}
            {livePreview && (
              <View style={{ marginTop: 10 }}>
                <View style={{ 
                  width: 300, 
                  height: 300, 
                  borderRadius: 24, 
                  backgroundColor: '#f0f0f0', 
                  justifyContent: 'center', 
                  alignItems: 'center',
                  borderWidth: 2,
                  borderColor: theme.primary + '33',
                  borderStyle: 'dashed',
                  overflow: 'hidden'
                }}>
                  {image ? (
                    <Image 
                      source={{ uri: image }} 
                      style={{ width: '100%', height: '100%', borderRadius: 22 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={{ alignItems: 'center' }}>
                      <AppText style={{ color: '#666', fontSize: 16, fontWeight: 'bold' }}>🔷 Live Preview</AppText>
                      <AppText style={{ color: '#999', fontSize: 12, marginTop: 8 }}>Point camera at soil...</AppText>
                    </View>
                  )}
                  
                  {/* Google Lens-style real-time overlays */}
                  {liveResults && liveResults.objects && liveResults.objects.length > 0 && (
                    <View style={{ position: 'absolute', top: 0, left: 0, width: 300, height: 300 }}>
                      {liveResults.objects.map((obj: any, idx: number) => (
                        <View key={idx} style={{ 
                          position: 'absolute', 
                          left: obj.xmin, 
                          top: obj.ymin, 
                          width: obj.xmax - obj.xmin, 
                          height: obj.ymax - obj.ymin,
                          backgroundColor: 'rgba(255,255,255,0.1)', 
                          borderRadius: 4,
                          borderColor: obj.color,
                          borderWidth: 2,
                          borderStyle: 'dashed'
                        }}>
                          <View style={{ 
                            position: 'absolute', 
                            top: -25, 
                            left: 0, 
                            backgroundColor: obj.color,
                            paddingHorizontal: 6, 
                            paddingVertical: 2, 
                            borderRadius: 3 
                          }}>
                            <AppText style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>
                              {obj.name}
                            </AppText>
                            <AppText style={{ color: '#fff', fontSize: 8 }}>
                              {Math.round(obj.confidence * 100)}%
                            </AppText>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                  
                  {/* Live status indicator */}
                  <View style={{ alignItems: 'center', marginTop: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ 
                        width: 8, 
                        height: 8, 
                        borderRadius: 4, 
                        backgroundColor: '#44e97b', 
                        marginRight: 6 
                      }} />
                      <AppText style={{ color: '#666', fontSize: 12 }}>
                        {image ? 'Analyzing soil...' : 'Point camera to analyze'}
                      </AppText>
                    </View>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10, gap: 10 }}>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.primary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 24 }}
                    onPress={() => {
                      // Capture new photo immediately
                      startGoogleLensStylePreview();
                    }}
                  >
                    <AppText style={{ color: theme.card, fontWeight: 'bold', fontSize: 14 }}>📷 Capture Now</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: theme.secondary, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 24 }}
                    onPress={stopLivePreview}
                  >
                    <AppText style={{ color: theme.primary, fontWeight: 'bold', fontSize: 14 }}>⏹️ Stop Live</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            
            {/* Multi-Depth Info Modal */}
            {showMultiDepthInfoModal && (
              <View style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1000,
              }}>
                <View style={{
                  backgroundColor: isDarkMode ? theme.card : '#fff',
                  borderRadius: 20,
                  padding: 30,
                  margin: 20,
                  maxWidth: 400,
                  width: '90%',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.3,
                  shadowRadius: 20,
                  elevation: 10,
                  borderWidth: 1,
                  borderColor: '#44e97b33',
                }}>
                  <View style={{ alignItems: 'center', marginBottom: 20 }}>
                    <MaterialCommunityIcons name="layers-triple" size={48} color="#44e97b" />
                    <AppText style={{ 
                      color: isDarkMode ? theme.text : '#333', 
                      fontWeight: 'bold', 
                      fontSize: 20, 
                      marginTop: 10,
                      textAlign: 'center'
                    }}>
                      Multi-Depth Mode Active
                    </AppText>
                    <AppText style={{ 
                      color: '#888', 
                      fontSize: 12, 
                      marginTop: 5,
                      textAlign: 'center'
                    }}>
                      Comprehensive soil layer analysis
                    </AppText>
                  </View>
                  
                  <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                    {/* Mode Overview */}
                    <View style={{ 
                      backgroundColor: '#232b2f', 
                      padding: 20, 
                      borderRadius: 15, 
                      marginBottom: 20,
                      borderWidth: 1,
                      borderColor: '#44e97b33'
                    }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 12, textAlign: 'center' }}>
                        🌱 What is Multi-Depth Analysis?
                      </AppText>
                      <AppText style={{ color: '#fff', fontSize: 14, lineHeight: 20, marginBottom: 12 }}>
                        Multi-depth analysis allows you to examine soil at different layers, providing comprehensive insights into soil structure, fertility variations, and composition changes with depth.
                      </AppText>
                      <View style={{ backgroundColor: '#1a2f1a', padding: 12, borderRadius: 8 }}>
                        <AppText style={{ color: '#44e97b', fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Perfect for:</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11 }}>
                          • Agricultural field analysis{'\n'}
                          • Garden soil assessment{'\n'}
                          • Construction site evaluation{'\n'}
                          • Research and education
                        </AppText>
                      </View>
                    </View>

                    {/* Sampling Guide */}
                    <View style={{ marginBottom: 20 }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 12 }}>
                        📋 How to Collect Samples
                      </AppText>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>Step 1: Prepare Tools</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11, marginBottom: 8 }}>
                          You'll need: Shovel or soil probe, Clean containers, Camera phone, Labels
                        </AppText>
                      </View>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>Step 2: Collect Samples</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11, marginBottom: 8 }}>
                          Dig to required depths and place each layer in separate containers
                        </AppText>
                      </View>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>Step 3: Photograph</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11, marginBottom: 8 }}>
                          Take clear photos of each sample with good lighting
                        </AppText>
                      </View>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>Step 4: Analyze</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11 }}>
                          Upload all 4 depth samples for comprehensive analysis
                        </AppText>
                      </View>
                    </View>

                    {/* Depth Information */}
                    <View style={{ marginBottom: 20 }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 12 }}>
                        📏 Depth Layers Explained
                      </AppText>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 4 }}>🌱 Surface Sample</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11 }}>
                          Top layer - Organic matter, surface nutrients, recent decomposition
                        </AppText>
                      </View>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 4 }}>📏 Shallow Sample</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11 }}>
                          2-6 inches deep - Root zone, active soil layer, biological activity
                        </AppText>
                      </View>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 4 }}>⛏️ Medium Sample</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11 }}>
                          6-12 inches deep - Subsoil, mineral accumulation, root penetration
                        </AppText>
                      </View>
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', marginBottom: 4 }}>🔬 Deep Sample</AppText>
                        <AppText style={{ color: '#ccc', fontSize: 11 }}>
                          12+ inches deep - Parent material influence, deep soil structure
                        </AppText>
                      </View>
                    </View>

                    {/* Action Button */}
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#44e97b',
                        borderRadius: 15,
                        paddingVertical: 16,
                        paddingHorizontal: 24,
                        alignItems: 'center',
                        shadowColor: '#44e97b',
                        shadowOpacity: 0.3,
                        shadowRadius: 8,
                        elevation: 4,
                        marginBottom: 20,
                      }}
                      onPress={() => {
                        setShowMultiDepthInfoModal(false);
                        pickMultiDepthImages();
                      }}
                    >
                      <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                        🚀 Start Multi-Depth Sampling
                      </AppText>
                    </TouchableOpacity>
                  </ScrollView>
                  
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                    <TouchableOpacity
                      style={{
                        backgroundColor: isDarkMode ? '#333' : '#f0f0f0',
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 20,
                        flex: 1,
                      }}
                      onPress={() => {
                        setShowMultiDepthInfoModal(false);
                        // Turn off multi-depth mode when cancel is pressed
                        setMultiDepthMode(false);
                        // Reset depth images and progress
                        setDepthImages({
                          surface: null,
                          depth_2in: null,
                          depth_6in: null,
                          depth_12in: null
                        });
                        setUploadProgress({
                          surface: 0,
                          depth_2in: 0,
                          depth_6in: 0,
                          depth_12in: 0
                        });
                      }}
                    >
                      <AppText style={{ 
                        color: isDarkMode ? theme.text : '#666', 
                        fontWeight: 'bold', 
                        fontSize: 14,
                        textAlign: 'center'
                      }}>
                        Cancel
                      </AppText>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
            
            {/* Multi-Depth Instructions Modal */}
            {showMultiDepthInstructions && (
              <View style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1000,
              }}>
                <View style={{
                  backgroundColor: isDarkMode ? theme.card : '#fff',
                  borderRadius: 20,
                  padding: 30,
                  margin: 20,
                  maxWidth: 400,
                  width: '90%',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.3,
                  shadowRadius: 20,
                  elevation: 10,
                  borderWidth: 1,
                  borderColor: '#44e97b33',
                }}>
                  <View style={{ alignItems: 'center', marginBottom: 20 }}>
                    <MaterialCommunityIcons name="layers-triple" size={48} color="#44e97b" />
                    <AppText style={{ 
                      color: isDarkMode ? theme.text : '#333', 
                      fontWeight: 'bold', 
                      fontSize: 20, 
                      marginTop: 10,
                      textAlign: 'center'
                    }}>
                      Multi-Depth Soil Sampling
                    </AppText>
                    <AppText style={{ 
                      color: '#888', 
                      fontSize: 12, 
                      marginTop: 5,
                      textAlign: 'center'
                    }}>
                      Comprehensive layer analysis
                    </AppText>
                  </View>
                  
                  <View style={{ marginBottom: 25 }}>
                    <AppText style={{ 
                      color: isDarkMode ? theme.text : '#333', 
                      fontSize: 14, 
                      lineHeight: 20,
                      marginBottom: 15
                    }}>
                      For accurate multi-layer analysis:
                    </AppText>
                    <View style={{ marginLeft: 10 }}>
                      <AppText style={{ color: isDarkMode ? theme.text : '#333', fontSize: 13, marginBottom: 8 }}>
                        🌱 <AppText style={{ fontWeight: 'bold' }}>Collect samples</AppText> at different depths
                      </AppText>
                      <AppText style={{ color: isDarkMode ? theme.text : '#333', fontSize: 13, marginBottom: 8 }}>
                        📦 <AppText style={{ fontWeight: 'bold' }}>Place each sample</AppText> in separate containers
                      </AppText>
                      <AppText style={{ color: isDarkMode ? theme.text : '#333', fontSize: 13, marginBottom: 8 }}>
                        📸 <AppText style={{ fontWeight: 'bold' }}>Photograph each sample</AppText> individually
                      </AppText>
                      <AppText style={{ color: isDarkMode ? theme.text : '#333', fontSize: 13, marginBottom: 8 }}>
                        💡 <AppText style={{ fontWeight: 'bold' }}>Ensure good lighting</AppText> and clear visibility
                      </AppText>
                    </View>
                  </View>
                  
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                    <TouchableOpacity
                      style={{
                        backgroundColor: isDarkMode ? '#333' : '#f0f0f0',
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 20,
                        flex: 1,
                      }}
                      onPress={() => setShowMultiDepthInstructions(false)}
                    >
                      <AppText style={{ 
                        color: isDarkMode ? theme.text : '#666', 
                        fontWeight: 'bold', 
                        fontSize: 14,
                        textAlign: 'center'
                      }}>
                        Cancel
                      </AppText>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#44e97b',
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 20,
                        flex: 1,
                        shadowColor: '#44e97b',
                        shadowOpacity: 0.3,
                        shadowRadius: 8,
                        elevation: 4,
                      }}
                      onPress={proceedWithMultiDepthSampling}
                    >
                      <AppText style={{ 
                        color: '#fff', 
                        fontWeight: 'bold', 
                        fontSize: 14,
                        textAlign: 'center'
                      }}>
                        Start Sampling
                      </AppText>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}

            {/* Depth Selection Modal */}
            {currentDepthSelection && (
              <View style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1001,
              }}>
                <View style={{
                  backgroundColor: isDarkMode ? theme.card : '#fff',
                  borderRadius: 20,
                  padding: 25,
                  margin: 20,
                  maxWidth: 350,
                  width: '90%',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.3,
                  shadowRadius: 20,
                  elevation: 10,
                  borderWidth: 1,
                  borderColor: '#44e97b33',
                }}>
                  <View style={{ alignItems: 'center', marginBottom: 20 }}>
                    <MaterialCommunityIcons name="camera" size={36} color="#44e97b" />
                    <AppText style={{ 
                      color: isDarkMode ? theme.text : '#333', 
                      fontWeight: 'bold', 
                      fontSize: 18, 
                      marginTop: 10,
                      textAlign: 'center'
                    }}>
                      Select Image Source
                    </AppText>
                    <AppText style={{ 
                      color: '#888', 
                      fontSize: 12, 
                      marginTop: 5,
                      textAlign: 'center'
                    }}>
                      {currentDepthSelection.label}
                    </AppText>
                  </View>
                  
                  <View style={{ marginBottom: 20 }}>
                    <AppText style={{ 
                      color: isDarkMode ? theme.text : '#333', 
                      fontSize: 13, 
                      textAlign: 'center',
                      marginBottom: 15,
                      lineHeight: 18
                    }}>
                      You can photograph a soil sample in a jar/dug out, or choose from gallery.
                    </AppText>
                  </View>
                  
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                    <TouchableOpacity
                      style={{
                        backgroundColor: isDarkMode ? '#333' : '#f0f0f0',
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 15,
                        flex: 1,
                        alignItems: 'center',
                      }}
                      onPress={() => {
                        setCurrentDepthSelection(null);
                      }}
                    >
                      <MaterialCommunityIcons name="close" size={20} color={isDarkMode ? theme.text : '#666'} />
                      <AppText style={{ 
                        color: isDarkMode ? theme.text : '#666', 
                        fontWeight: 'bold', 
                        fontSize: 12,
                        marginTop: 5
                      }}>
                        Cancel
                      </AppText>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#2196F3',
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 15,
                        flex: 1,
                        alignItems: 'center',
                        shadowColor: '#2196F3',
                        shadowOpacity: 0.3,
                        shadowRadius: 8,
                        elevation: 4,
                      }}
                      onPress={async () => {
                        const { depthKey, label } = currentDepthSelection;
                        await captureDepthImage(depthKey, label, depthImages);
                        setCurrentDepthSelection(null);
                      }}
                    >
                      <MaterialCommunityIcons name="camera" size={20} color="#fff" />
                      <AppText style={{ 
                        color: '#fff', 
                        fontWeight: 'bold', 
                        fontSize: 12,
                        marginTop: 5
                      }}>
                        📷 Take Photo
                      </AppText>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#44e97b',
                        borderRadius: 12,
                        paddingVertical: 12,
                        paddingHorizontal: 15,
                        flex: 1,
                        alignItems: 'center',
                        shadowColor: '#44e97b',
                        shadowOpacity: 0.3,
                        shadowRadius: 8,
                        elevation: 4,
                      }}
                      onPress={async () => {
                        const { depthKey, label } = currentDepthSelection;
                        await selectDepthImageFromGallery(depthKey, label, depthImages);
                        setCurrentDepthSelection(null);
                      }}
                    >
                      <MaterialCommunityIcons name="image" size={20} color="#fff" />
                      <AppText style={{ 
                        color: '#fff', 
                        fontWeight: 'bold', 
                        fontSize: 12,
                        marginTop: 5
                      }}>
                        🖼️ Gallery
                      </AppText>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
            
            {/* Detailed Analysis Modal */}
            {showDetailedAnalysisModal && (() => {
              const dataToUse = analysisData || analysis;
              console.log('[DEBUG] Modal rendering, dataToUse:', dataToUse);
              
              if (!dataToUse) {
                return (
                  <View style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: 1001,
                  }}>
                    <View style={{
                      backgroundColor: isDarkMode ? theme.card : '#fff',
                      borderRadius: 20,
                      padding: 30,
                      alignItems: 'center',
                    }}>
                      <AppText style={{ color: '#d32f2f', fontSize: 16, marginBottom: 20 }}>
                        No analysis data available
                      </AppText>
                      <TouchableOpacity
                        style={{
                          backgroundColor: '#44e97b',
                          borderRadius: 12,
                          paddingVertical: 14,
                          paddingHorizontal: 24,
                        }}
                        onPress={() => setShowDetailedAnalysisModal(false)}
                      >
                        <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                          Close
                        </AppText>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }
              
              return (
              <View style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1001,
              }}>
                <View style={{
                  backgroundColor: isDarkMode ? theme.card : '#fff',
                  borderRadius: 20,
                  padding: 20,
                  margin: 20,
                  width: '95%',
                  maxWidth: 420,
                  maxHeight: '85%',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.3,
                  shadowRadius: 20,
                  elevation: 10,
                  borderWidth: 1,
                  borderColor: '#44e97b33',
                }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <MaterialCommunityIcons name="chart-detailed" size={28} color="#44e97b" style={{ marginRight: 12 }} />
                      <View>
                        <AppText style={{ color: isDarkMode ? theme.text : '#333', fontWeight: 'bold', fontSize: 18 }}>
                          Detailed Analysis
                        </AppText>
                        <AppText style={{ color: '#888', fontSize: 12 }}>
                          Complete soil analysis results
                        </AppText>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => setShowDetailedAnalysisModal(false)} style={{ padding: 8 }}>
                      <MaterialCommunityIcons name="close" size={24} color="#888" />
                    </TouchableOpacity>
                  </View>
                  
                  <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                    {/* Basic Results */}
                    <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>🎯 Basic Results</AppText>
                      <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                        <AppText style={{ fontWeight: 'bold' }}>Classification:</AppText> {dataToUse.cnn_soil_pred_label || 'N/A'}
                      </AppText>
                      <AppText style={{ color: '#fff', fontSize: 13 }}>
                        <AppText style={{ fontWeight: 'bold' }}>Soil-like:</AppText> {dataToUse.soil_like_percent?.toFixed(2)}%
                      </AppText>
                    </View>

                    {/* Enhanced Soil Analysis */}
                    {dataToUse.enhanced_soil_analysis && (
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>🔬 Enhanced Analysis</AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Soil Type:</AppText> {dataToUse.enhanced_soil_analysis.soil_type || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Fertility Level:</AppText> {dataToUse.enhanced_soil_analysis.fertility_level || 'N/A'}
                        </AppText>
                      </View>
                    )}

                    {/* Comprehensive Fertility */}
                    {dataToUse.comprehensive_fertility && (
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>📊 Comprehensive Fertility</AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Assessment:</AppText> {dataToUse.comprehensive_fertility.assessment || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Overall Fertility:</AppText> {dataToUse.comprehensive_fertility.overall_fertility || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Weighted Score:</AppText> {((dataToUse.comprehensive_fertility.weighted_score || 0) * 100).toFixed(1)}%
                        </AppText>
                      </View>
                    )}

                    {/* Multi-Layer Analysis */}
                    {dataToUse.multi_layer_analysis && (
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>🌱 Multi-Layer Analysis</AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Analysis Mode:</AppText> {dataToUse.multi_layer_analysis.analysis_mode || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>CNN Score:</AppText> {analysis.fertility || 0}%
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Number of Layers:</AppText> {dataToUse.multi_layer_analysis.multi_layer_analysis?.num_layers || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Total Depth:</AppText> {dataToUse.multi_layer_analysis.multi_layer_analysis?.total_soil_depth_estimate || 'N/A'}
                        </AppText>
                      </View>
                    )}

                    {/* Color Features */}
                    {dataToUse.enhanced_soil_analysis?.color_features && (
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>🎨 Color Analysis</AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Average RGB:</AppText> R:{Math.round(dataToUse.enhanced_soil_analysis.color_features.avg_r || 0)} G:{Math.round(dataToUse.enhanced_soil_analysis.color_features.avg_g || 0)} B:{Math.round(dataToUse.enhanced_soil_analysis.color_features.avg_b || 0)}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Color Variance:</AppText> {Math.round(dataToUse.enhanced_soil_analysis.color_features.color_variance || 0)}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Average Lightness:</AppText> {Math.round(dataToUse.enhanced_soil_analysis.color_features.avg_lightness || 0)}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Average Saturation:</AppText> {Math.round(dataToUse.enhanced_soil_analysis.color_features.avg_saturation || 0)}
                        </AppText>
                      </View>
                    )}

                    {/* Texture Features */}
                    {dataToUse.enhanced_soil_analysis?.texture_features && (
                      <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>🔍 Texture Analysis</AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Contrast:</AppText> {dataToUse.enhanced_soil_analysis.texture_features.contrast?.toFixed(2) || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Energy:</AppText> {dataToUse.enhanced_soil_analysis.texture_features.energy?.toFixed(3) || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Entropy:</AppText> {dataToUse.enhanced_soil_analysis.texture_features.entropy?.toFixed(2) || 'N/A'}
                        </AppText>
                        <AppText style={{ color: '#fff', fontSize: 13 }}>
                          <AppText style={{ fontWeight: 'bold' }}>Homogeneity:</AppText> {dataToUse.enhanced_soil_analysis.texture_features.homogeneity?.toFixed(3) || 'N/A'}
                        </AppText>
                      </View>
                    )}

                    {/* Vegetation & NDVI */}
                    <View style={{ backgroundColor: '#232b2f', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b33' }}>
                      <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>🌿 Vegetation Analysis</AppText>
                      <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                        <AppText style={{ fontWeight: 'bold' }}>Vegetation:</AppText> {dataToUse.vegetation?.toFixed(2) || 'N/A'}
                      </AppText>
                      <AppText style={{ color: '#fff', fontSize: 13, marginBottom: 5 }}>
                        <AppText style={{ fontWeight: 'bold' }}>Green Index:</AppText> {dataToUse.green?.toFixed(2) || 'N/A'}
                      </AppText>
                      <AppText style={{ color: '#fff', fontSize: 13 }}>
                        <AppText style={{ fontWeight: 'bold' }}>NDVI:</AppText> {dataToUse.ndvi?.toFixed(3) || 'N/A'}
                      </AppText>
                    </View>

                    {/* Analysis Reason */}
                    {dataToUse.reason && (
                      <View style={{ backgroundColor: '#1a2f1a', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#44e97b55' }}>
                        <AppText style={{ color: '#44e97b', fontWeight: 'bold', fontSize: 16, marginBottom: 10 }}>💡 Analysis Reason</AppText>
                        <AppText style={{ color: '#fff', fontSize: 13, lineHeight: 18 }}>
                          {dataToUse.reason}
                        </AppText>
                      </View>
                    )}
                  </ScrollView>
                  
                  {/* Close Button */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#44e97b',
                      borderRadius: 12,
                      paddingVertical: 14,
                      paddingHorizontal: 24,
                      alignItems: 'center',
                      marginTop: 15,
                    }}
                    onPress={() => setShowDetailedAnalysisModal(false)}
                  >
                    <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                      Close
                    </AppText>
                  </TouchableOpacity>
                </View>
              </View>
              );
            })()}
          </ImageBackground>
        );
  };

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 8,
  },
  backButton: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 6,
    marginRight: 12,
    shadowColor: '#388e3c',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  headerTitle: { fontSize: 28, fontWeight: 'bold', letterSpacing: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 26,
    padding: 28,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 8,
    width: 340,
    marginVertical: 24,
    marginHorizontal: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 16,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  buttonWrapper: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
    elevation: 2,
    minWidth: 80,
  },
  imagePreview: {
    width: 220,
    height: 220,
    borderRadius: 16,
    marginBottom: 18,
    borderWidth: 2,
    borderColor: '#eee',
  },
  resultCard: {
    borderRadius: 16,
    padding: 18,
    marginTop: 16,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
});

export default ImageRecognitionScreen;
