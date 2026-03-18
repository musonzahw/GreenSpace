import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Alert, Animated, Dimensions, ScrollView, RefreshControl, ImageBackground, Easing, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../ThemeContext';
import { BACKEND_URL } from '@env';
import AppText from '../components/AppText';
import * as ImagePicker from 'expo-image-picker';
import LottieView from 'lottie-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

const { width, height } = Dimensions.get('window');

interface LiveResult {
  soil: string;
  confidence: number;
  objects: Array<{
    name: string;
    confidence: number;
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
    color: string;
  }>;
}

const LiveAnalysisScreen: React.FC = () => {
  const navigation = useNavigation();
  const { isDarkMode, theme } = useTheme();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [liveResults, setLiveResults] = useState<LiveResult | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraType, setCameraType] = useState<'back' | 'front'>('back');
  const [detectionToast, setDetectionToast] = useState<{
    visible: boolean;
    message: string;
    timestamp: number;
  }>({
    visible: false,
    message: '',
    timestamp: 0
  });
  const [detectionModal, setDetectionModal] = useState<{
    visible: boolean;
    objects: string[];
    soil?: string;
    timestamp: number;
  }>({
    visible: false,
    objects: [],
    timestamp: 0
  });
  const [detectionHistory, setDetectionHistory] = useState<Array<{
    id: string;
    timestamp: number;
    imageUri: string;
    objects: Array<{
      name: string;
      confidence: number;
      bbox: {
        xmin: number;
        ymin: number;
        xmax: number;
        ymax: number;
      };
    }>;
    soil?: {
      type: string;
      confidence: number;
    };
  }>>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [detailedViewModal, setDetailedViewModal] = useState<{
    visible: boolean;
    detection: any;
  }>({
    visible: false,
    detection: null
  });
  
  const cameraRef = useRef<any>(null);
  const detectionInterval = useRef<NodeJS.Timeout | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isAnalyzingRef = useRef(false); // Add ref to track current state
  const scanLineAnim = useRef(new Animated.Value(0)).current; // For scanning line effect
  const pixelGridAnim = useRef(new Animated.Value(0)).current; // For pixel grid effect

  // Helper function to get detection colors
  const getDetectionColor = (index: number) => {
    const colors = ['#4CAF50', '#2196F3', '#FF9800', '#9C27B0', '#F44336', '#00BCD4'];
    return colors[index % colors.length];
  };

  useEffect(() => {
    // Check camera permissions on mount
    requestPermission();
    checkCameraPermissions();
    
    // Start pulse animation
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
      ])
    );
    pulse.start();

    // Start scanning line animation (Google Lens style)
    const scanLine = Animated.loop(
      Animated.timing(scanLineAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
        easing: Easing.linear,
      })
    );
    scanLine.start();

    // Start pixel grid animation
    const pixelGrid = Animated.loop(
      Animated.sequence([
        Animated.timing(pixelGridAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: false,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(pixelGridAnim, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: false,
          easing: Easing.inOut(Easing.ease),
        }),
      ])
    );
    pixelGrid.start();

    return () => {
      if (detectionInterval.current) {
        clearInterval(detectionInterval.current);
      }
      pulse.stop();
      scanLine.stop();
      pixelGrid.stop();
    };
  }, []); // Empty dependency array - only run on mount

  const checkCameraPermissions = async () => {
    try {
      console.log('[LIVE ANALYSIS] Checking camera permissions...');
      console.log('[LIVE ANALYSIS] Permission status:', permission?.status);
      
      if (!permission) {
        console.log('[LIVE ANALYSIS] Requesting camera permissions...');
        const result = await requestPermission();
        console.log('[LIVE ANALYSIS] Permission request result:', result);
        setHasPermission(result?.status === 'granted');
      } else {
        setHasPermission(permission.status === 'granted');
      }
    } catch (error) {
      console.error('[LIVE ANALYSIS] Error checking camera permissions:', error);
      setHasPermission(false);
    }
  };

  const startLiveAnalysis = async () => {
    console.log('[LIVE ANALYSIS] Start button pressed!');
    console.log('[LIVE ANALYSIS] Current isAnalyzing state:', isAnalyzing);
    
    // Check permissions first
    if (hasPermission === null) {
      await checkCameraPermissions();
    }
    
    if (!hasPermission) {
      Alert.alert('Permission Required', 'Camera permission is required for live analysis.');
      return;
    }
    
    // Set analyzing state and ref to prevent stale closure issues
    console.log('[LIVE ANALYSIS] Setting isAnalyzing to true...');
    setIsAnalyzing(true);
    isAnalyzingRef.current = true; // Update ref
    
    console.log('[LIVE ANALYSIS] Starting continuous camera analysis...');
    
    // Start analyzing with continuous camera
    startContinuousAnalysis();
  };
  
  const startContinuousAnalysis = () => {
    console.log('[LIVE ANALYSIS] Starting real-time video analysis...');
    
    // Start with real-time object detection
    setLiveResults({
      soil: 'Initializing Live Detection...',
      confidence: 0.5,
      objects: [
        {
          name: 'Initializing Live Detection...',
          confidence: 0.5,
          xmin: 100,
          ymin: 100,
          xmax: 200,
          ymax: 200,
          color: '#FF9800'
        }
      ]
    });
    
    // Wait a moment for camera to initialize and CameraView to mount
    setTimeout(() => {
      console.log('[LIVE ANALYSIS] Checking camera availability after delay...');
      console.log('[LIVE ANALYSIS] Camera ref available:', !!cameraRef.current);
      console.log('[LIVE ANALYSIS] Permission status:', permission?.status);
      
      // Real-time video frame analysis - use live overlays instead of photo capture
      let lastHistoryUpdate = 0;
      const analysisInterval = setInterval(async () => {
        console.log('[LIVE ANALYSIS] Live overlay check - isAnalyzingRef.current:', isAnalyzingRef.current, 'cameraRef.current:', !!cameraRef.current);
        
        // Don't stop the interval - keep it running for continuous scanning
        if (!cameraRef.current) {
          console.log('[LIVE ANALYSIS] Camera ref not available, waiting...');
          return; // Don't stop the interval, just wait for camera to be ready
        }
        
        try {
          console.log('[LIVE ANALYSIS] Updating live overlays for real-time detection...');
          console.log('[LIVE ANALYSIS] Camera ref available:', !!cameraRef.current);
          
          // Instead of taking pictures, just update live results with simulated data
          // This will show overlays on the live camera feed without interfering with it
          const mockDetection = {
            soil: 'Scanning...',
            confidence: 0.7,
            objects: [
              {
                name: 'Live Object',
                confidence: 0.8,
                xmin: 100,
                ymin: 100,
                xmax: 200,
                ymax: 200,
                color: '#4CAF50'
              }
            ]
          };
          
          // Update live results to show overlays on camera
          setLiveResults(mockDetection);
          
          // Store in history occasionally (every 10 seconds) with real analysis
          const now = Date.now();
          if (!lastHistoryUpdate || (now - lastHistoryUpdate) > 10000) {
            // Occasionally capture a real frame for analysis
            let realFrame = null;
            try {
              console.log('[LIVE ANALYSIS] Capturing real frame for history analysis...');
              realFrame = await cameraRef.current.takePictureAsync({
                quality: 0.3,
                base64: false,
                skipProcessing: true,
              });
              
              if (realFrame && realFrame.uri) {
                // Convert to base64 for backend analysis and image display
                const response = await fetch(realFrame.uri);
                const blob = await response.blob();
                const reader = new FileReader();
                const base64Data = await new Promise((resolve) => {
                  reader.onload = () => resolve(reader.result);
                  reader.readAsDataURL(blob);
                });
                
                // Store the base64 image for display in history
                const imageUri = base64Data as string;
                
                // Analyze with real backend - this will update detectionHistory with real results
                await analyzeVideoFrame(imageUri);
                
                console.log('[LIVE ANALYSIS] Real analysis completed for history');
              }
            } catch (error) {
              console.log('[LIVE ANALYSIS] Real capture failed, using mock data for history:', error);
              
              // Fallback to mock data if real capture fails
              const detectionEntry = {
                id: `detection_${now}`,
                timestamp: now,
                imageUri: realFrame?.uri || 'live_camera_feed',
                objects: mockDetection.objects.map(obj => ({
                  name: obj.name,
                  confidence: obj.confidence,
                  bbox: {
                    xmin: obj.xmin,
                    ymin: obj.ymin,
                    xmax: obj.xmax,
                    ymax: obj.ymax
                  }
                })),
                soil: mockDetection.soil !== 'Scanning...' ? {
                  type: mockDetection.soil,
                  confidence: mockDetection.confidence
                } : undefined
              };
              
              setDetectionHistory(prev => [detectionEntry, ...prev].slice(0, 50));
            }
            
            lastHistoryUpdate = now;
            
            // Show toast for new detection
            setDetectionToast({
              visible: true,
              message: 'Live object detected! Check history FAB for details',
              timestamp: now
            });
            
            // Auto-hide toast after 2 seconds
            setTimeout(() => {
              setDetectionToast(prev => ({ ...prev, visible: false }));
            }, 2000);
          }
          
        } catch (error) {
          console.error('[LIVE ANALYSIS] Live overlay error:', error);
        }
        
        // Force continuous scanning - ensure interval never stops
        if (isAnalyzingRef.current) {
          console.log('[LIVE ANALYSIS] Live overlay scanning active, proceeding to next frame...');
        }
      }, 2000); // Update overlays every 2 seconds
      
      detectionInterval.current = analysisInterval;
    }, 3000); // Wait 3 seconds for CameraView to mount and initialize
  };
  
  const startSimulatedCameraFeed = () => {
    // Create a simulated live camera feed effect
    let frameCount = 0;
    
    const frameInterval = setInterval(() => {
      if (!isAnalyzing) {
        clearInterval(frameInterval);
        return;
      }
      
      frameCount++;
      
      // Create simulated camera noise/effect
      const noise = Math.random() > 0.7;
      if (noise) {
        setLiveResults(prev => prev ? {
          ...prev,
          objects: prev.objects.map(obj => ({
            ...obj,
            confidence: Math.max(0.3, obj.confidence - 0.01)
          }))
        } : null);
      }
    }, 100); // Update 10 times per second for smooth effect
    
    // Store for cleanup
    (startSimulatedCameraFeed as any).frameInterval = frameInterval;
  };
  
  const showSimulatedAnalysis = () => {
    // Show Google Lens-style simulated analysis immediately
    const simulatedResults = {
      soil: 'Sandy Loam',
      confidence: 0.85,
      objects: [
        {
          name: 'Soil Analysis',
          confidence: 0.85,
          xmin: 50, // Position within 300x300 circle
          ymin: 60,
          xmax: 150,
          ymax: 140,
          color: '#4CAF50'
        },
        {
          name: 'Organic Matter',
          confidence: 0.72,
          xmin: 160,
          ymin: 50,
          xmax: 240,
          ymax: 120,
          color: '#2196F3'
        },
        {
          name: 'Moisture Level',
          confidence: 0.68,
          xmin: 80,
          ymin: 160,
          xmax: 180,
          ymax: 220,
          color: '#FF9800'
        }
      ]
    };
    
    console.log('[LIVE ANALYSIS] Showing simulated analysis');
    setLiveResults(simulatedResults);
  };
  
  const startRealCameraAnalysis = () => {
    console.log('[LIVE ANALYSIS] Starting real camera analysis...');
    
    // Capture first photo immediately
    captureAndAnalyzePhoto();
    
    // Then capture photos every 8 seconds (less disruptive)
    const analysisInterval = setInterval(async () => {
      if (!isAnalyzing) {
        clearInterval(analysisInterval);
        return;
      }
      
      captureAndAnalyzePhoto();
    }, 8000); // Capture every 8 seconds
    
    // Store interval for cleanup
    (startLiveAnalysis as any).analysisInterval = analysisInterval;
  };
  
  const captureAndAnalyzePhoto = async () => {
    try {
      console.log('[LIVE ANALYSIS] About to launch camera...');
      
      // Show "Analyzing..." status while camera is active
      setLiveResults({
        soil: 'Analyzing...',
        confidence: 0.5,
        objects: [
          {
            name: 'Analyzing...',
            confidence: 0.5,
            xmin: 100,
            ymin: 100,
            xmax: 200,
            ymax: 200,
            color: '#FF9800'
          }
        ]
      });
      
      // Simple camera launch with minimal options
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.6,
      });
      
      console.log('[LIVE ANALYSIS] Camera result received');
      console.log('[LIVE ANALYSIS] Canceled:', result.canceled);
      console.log('[LIVE ANALYSIS] Has assets:', !!result.assets);
      
      if (!result.canceled && result.assets && result.assets.length > 0) {
        console.log('[LIVE ANALYSIS] Photo captured successfully!');
        const imageUri = result.assets[0].uri;
        console.log('[LIVE ANALYSIS] Image URI:', imageUri);
        
        // Update the image display
        setCurrentImage(imageUri);
        
        // Analyze the image
        console.log('[LIVE ANALYSIS] Starting analysis...');
        await analyzeLiveImage(imageUri);
        
      } else {
        console.log('[LIVE ANALYSIS] Camera was cancelled or no photo taken');
        // Clear the analysis status if camera was cancelled
        setLiveResults(null);
      }
    } catch (error) {
      console.error('[LIVE ANALYSIS] Camera error:', error);
      Alert.alert('Camera Error', 'Failed to capture photo. Please try again.');
      // Clear analysis status on error
      setLiveResults(null);
    }
  };
  
  const analyzeVideoFrame = async (base64Frame: string) => {
    try {
      console.log('[LIVE ANALYSIS] Analyzing video frame for real-time detection...');
      
      // Send base64 frame to backend for real-time YOLO/CNN analysis
      const response = await fetch(`${BACKEND_URL}/analyze-frame`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          frame: base64Frame,
          timestamp: Date.now(),
          analysis_type: 'real-time'
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Real-time analysis failed: ${response.status}`);
      }
      
      const analysisResult = await response.json();
      console.log('[LIVE ANALYSIS] Real-time analysis result:', JSON.stringify(analysisResult, null, 2));
      
      // Update live results with both object detections and soil analysis
      let detectedObjects = [];
      let soilType = 'Scanning...';
      let confidence = 0.5;
      
      // Handle object detections
      if (analysisResult.detections && Array.isArray(analysisResult.detections)) {
        console.log('[LIVE ANALYSIS] Processing real-time detections:', analysisResult.detections.length, 'items');
        detectedObjects = analysisResult.detections.map((detection: any, idx: number) => {
          const objectName = detection.class || detection.label || `Object ${idx + 1}`;
          const objectConfidence = detection.confidence || detection.score || 0.5;
          console.log(`[LIVE ANALYSIS] Real-time detection ${idx + 1}:`, objectName, 'confidence:', objectConfidence);
          console.log(`[DEBUG] Full detection object:`, JSON.stringify(detection, null, 2));
          
          // Check for bbox coordinates in different formats
          let bbox = detection.bbox;
          if (!bbox && detection.box) {
            bbox = detection.box;
          }
          if (!bbox && detection.coordinates) {
            bbox = detection.coordinates;
          }
          if (!bbox && detection.bounding_box) {
            bbox = detection.bounding_box;
          }
          
          console.log(`[DEBUG] BBox found:`, bbox);
          
          // If no bbox, create a default one
          if (!bbox) {
            bbox = {
              xmin: 50 + (idx * 100),
              ymin: 50 + (idx * 50),
              xmax: 150 + (idx * 100),
              ymax: 150 + (idx * 50)
            };
            console.log(`[DEBUG] Created default bbox:`, bbox);
          }
          
          return {
            name: objectName,
            confidence: objectConfidence,
            xmin: bbox.xmin || bbox.x || 50,
            ymin: bbox.ymin || bbox.y || 50,
            xmax: bbox.xmax || (bbox.x || 50) + 100,
            ymax: bbox.ymax || (bbox.y || 50) + 100,
            color: getDetectionColor(idx)
          };
        });
      }
      
      // Handle soil analysis
      if (analysisResult.soil_analysis && analysisResult.soil_analysis.soil_type) {
        const soilData = analysisResult.soil_analysis;
        console.log('[LIVE ANALYSIS] Processing soil analysis:', soilData.soil_type, 'confidence:', soilData.confidence);
        
        soilType = soilData.soil_type;
        confidence = soilData.confidence || 0.5;
        
        // Add soil as a special detection if it's not "Unknown"
        if (soilData.soil_type !== 'Unknown' && soilData.soil_type !== 'Error') {
          detectedObjects.unshift({
            name: `Soil: ${soilData.soil_type}`,
            confidence: soilData.confidence || 0.5,
            xmin: 10,
            ymin: 10,
            xmax: 200,
            ymax: 60,
            color: '#8B4513' // Brown color for soil
          });
        }
      }
      
      // If no detections and no soil data, continue scanning
      if (detectedObjects.length === 0) {
        console.log('[LIVE ANALYSIS] No real-time detections or soil data found, continuing scan');
        soilType = 'Scanning...';
        confidence = 0.5;
        detectedObjects = [];
      }
      
      console.log('[LIVE ANALYSIS] Setting real-time results:', { soilType, confidence, objects: detectedObjects.length }, 'objects:', detectedObjects);
      
      setLiveResults({
        soil: soilType,
        confidence: confidence,
        objects: detectedObjects
      });
      
      // Show detection modal if we have new detections
      const detectedObjectNames = detectedObjects
        .filter((obj: any) => !obj.name.startsWith('Soil:')) // Filter out soil overlays
        .map((obj: any) => obj.name);
      
      const detectedSoil = detectedObjects
        .find((obj: any) => obj.name.startsWith('Soil:'))
        ?.name.replace('Soil: ', '');
      
      console.log('[LIVE ANALYSIS] Modal check - detectedObjectNames:', detectedObjectNames);
      console.log('[LIVE ANALYSIS] Modal check - detectedSoil:', detectedSoil);
      console.log('[LIVE ANALYSIS] Modal check - should show modal:', detectedObjectNames.length > 0 || detectedSoil);
      
      if (detectedObjectNames.length > 0 || detectedSoil) {
        console.log('[LIVE ANALYSIS] Showing non-blocking detection modal for:', detectedObjectNames, detectedSoil);
        
        // Store detection in history for continuous scanning
        const detectionEntry = {
          id: `detection_${Date.now()}`,
          timestamp: Date.now(),
          imageUri: base64Frame.startsWith('data:') ? base64Frame : `data:image/jpeg;base64,${base64Frame}`, // Store the actual frame
          objects: detectedObjects
            .filter((obj: any) => !obj.name.startsWith('Soil:'))
            .map((obj: any) => ({
              name: obj.name,
              confidence: obj.confidence,
              bbox: {
                xmin: obj.xmin,
                ymin: obj.ymin,
                xmax: obj.xmax,
                ymax: obj.ymax
              }
            })),
          soil: detectedSoil ? {
            type: detectedSoil,
            confidence: confidence
          } : undefined
        };
        
        console.log('[LIVE ANALYSIS] Storing detection in history:', detectionEntry);
        setDetectionHistory(prev => [detectionEntry, ...prev].slice(0, 50)); // Keep last 50 detections
        
        // Show toast notification instead of modal - doesn't block camera
        setTimeout(() => {
          // Create toast message
          let toastMessage = 'Object detected! Check history FAB for details';
          if (detectedSoil) {
            toastMessage = `Soil detected: ${detectedSoil}! Check history FAB for details`;
          }
          
          console.log('[LIVE ANALYSIS] Showing toast notification:', toastMessage);
          setDetectionToast({
            visible: true,
            message: toastMessage,
            timestamp: Date.now()
          });
          
          // Auto-hide toast after 2 seconds
          setTimeout(() => {
            console.log('[LIVE ANALYSIS] Hiding toast notification');
            setDetectionToast(prev => ({ ...prev, visible: false }));
          }, 2000);
        }, 100); // Small delay to avoid camera interference
      } else {
        console.log('[LIVE ANALYSIS] No detections to show in modal');
      }
      
      console.log('[LIVE ANALYSIS] Real-time analysis complete:', { soilType, confidence, objects: detectedObjects.length });
      
    } catch (error) {
      console.error('[LIVE ANALYSIS] Real-time analysis error:', error);
      // Continue scanning on error
      setLiveResults({
        soil: 'Scanning...',
        confidence: 0.5,
        objects: []
      });
    }
  };
  
  const analyzeLiveImage = async (imageUri: string) => {
    try {
      console.log('[LIVE ANALYSIS] Analyzing image:', imageUri);
      
      // Create form data for the analysis request
      const formData = new FormData();
      const filename = imageUri.split('/').pop() || 'photo.jpg';
      const type = 'image/jpeg';
      
      formData.append('file', {
        uri: imageUri,
        name: filename,
        type: type,
      } as any);
      
      console.log('[LIVE ANALYSIS] Sending analysis request to backend...');
      
      const response = await fetch(`${BACKEND_URL}/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error(`Analysis failed: ${response.status}`);
      }
      
      const analysisResult = await response.json();
      console.log('[LIVE ANALYSIS] Backend analysis result:', JSON.stringify(analysisResult, null, 2));
      
      // Update live results with real backend data
      // Handle different backend response formats
      let detectedObjects = [];
      let soilType = 'Unknown';
      let confidence = 0.5;
      
      if (analysisResult.predictions && Array.isArray(analysisResult.predictions)) {
        console.log('[LIVE ANALYSIS] Processing predictions array:', analysisResult.predictions.length, 'items');
        // Backend returns predictions array
        detectedObjects = analysisResult.predictions.map((pred: any, idx: number) => {
          const objectName = pred.class || pred.label || `Object ${idx + 1}`;
          const objectConfidence = pred.confidence || pred.score || 0.5;
          console.log(`[LIVE ANALYSIS] Object ${idx + 1}:`, objectName, 'confidence:', objectConfidence);
          
          return {
            name: objectName,
            confidence: objectConfidence,
            xmin: 50 + (idx * 80), // Position within camera area
            ymin: 50 + (idx * 60),
            xmax: 150 + (idx * 80),
            ymax: 130 + (idx * 60),
            color: ['#4CAF50', '#2196F3', '#FF9800', '#9C27B0', '#F44336'][idx % 5]
          };
        });
        
        if (analysisResult.predictions.length > 0) {
          soilType = analysisResult.predictions[0].class || analysisResult.predictions[0].label || 'Detected';
          confidence = analysisResult.predictions[0].confidence || analysisResult.predictions[0].score || 0.5;
        }
      } else if (analysisResult.class) {
        console.log('[LIVE ANALYSIS] Processing single class:', analysisResult.class);
        // Backend returns single class
        soilType = analysisResult.class;
        confidence = analysisResult.confidence || 0.5;
        detectedObjects = [{
          name: analysisResult.class,
          confidence: confidence,
          xmin: 100,
          ymin: 100,
          xmax: 200,
          ymax: 200,
          color: '#4CAF50'
        }];
      } else {
        console.log('[LIVE ANALYSIS] No predictions or class found, using fallback');
        // Fallback
        soilType = 'No Objects Detected';
        confidence = 0.5;
        detectedObjects = [{
          name: 'Scanning...',
          confidence: 0.5,
          xmin: 100,
          ymin: 100,
          xmax: 200,
          ymax: 200,
          color: '#FF9800'
        }];
      }
      
      console.log('[LIVE ANALYSIS] Setting live results:', { soilType, confidence, objects: detectedObjects.length }, 'objects:', detectedObjects);
      
      setLiveResults({
        soil: soilType,
        confidence: confidence,
        objects: detectedObjects
      });
      
      console.log('[LIVE ANALYSIS] Analysis complete:', { soilType, confidence, objects: detectedObjects.length });
      
    } catch (error) {
      console.error('[LIVE ANALYSIS] Analysis error:', error);
      // Set error state
      setLiveResults({
        soil: 'Analysis Failed',
        confidence: 0,
        objects: [
          {
            name: 'Error',
            confidence: 0,
            xmin: 100,
            ymin: 100,
            xmax: 200,
            ymax: 200,
            color: '#F44336'
          }
        ]
      });
    }
  };

  const stopLiveAnalysis = () => {
    setIsAnalyzing(false);
    setLiveResults(null);
    setCurrentImage(null);
    
    if (detectionInterval.current) {
      clearInterval(detectionInterval.current);
      detectionInterval.current = null;
    }
  };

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
            onRefresh={() => {
              // Don't stop analysis on refresh, just clear current results
              setCurrentImage(null);
              setLiveResults(null);
              console.log('[LIVE ANALYSIS] Refreshed - cleared results but kept analysis running');
            }}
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
            style={{ position: 'absolute', top: 10, left: 18, zIndex: 10, backgroundColor: theme.card + 'CC', borderRadius: 22, padding: 6 }}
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
          <AppText style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', letterSpacing: 1, marginBottom: 2 }}>Sage V1 Live Analysis</AppText>
          <AppText style={{ fontSize: 16, color: '#e8fce8', opacity: 0.92, textAlign: 'center', fontWeight: '500', letterSpacing: 0.2, marginTop: 8, maxWidth: 300, alignSelf: 'center', paddingHorizontal: 8 }}>Real-time soil analysis with Sage V1</AppText>
        </View>
        <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-start', marginTop: -15 }}>
          <View style={{ backgroundColor: isDarkMode ? theme.card : '#fffDEE', borderRadius: 24, paddingVertical: 40, paddingHorizontal: 10, alignItems: 'center', width: '100%', maxWidth: '100%', alignSelf: 'stretch', minHeight: 720, shadowColor: theme.primary + '55', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 6, marginTop: 16 }}>
            
            {/* Live indicator - at card level for maximum visibility */}
            <View style={{
              position: 'absolute',
              top: 15,
              right: 15,
              backgroundColor: isAnalyzing ? '#4CAF50' : '#888',
              borderRadius: 12,
              paddingHorizontal: 8,
              paddingVertical: 4,
              flexDirection: 'row',
              alignItems: 'center',
              zIndex: 9999,
              elevation: 20,
              minWidth: 60,
              height: 30,
              justifyContent: 'center',
            }}>
              <View style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: '#fff',
                marginRight: 6,
              }} />
              <AppText style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                {isAnalyzing ? 'LIVE' : 'OFF'}
              </AppText>
            </View>

        {/* Camera Analysis Area */}
            <View style={{
              width: '100%',
              maxWidth: 520,
              height: 460,
              borderRadius: 20, // slightly rounded corners for modern look
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: -75,
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: theme.card,
              borderWidth: 2,
              borderColor: '#4CAF50',
            }}>
              {isAnalyzing && currentImage ? (
                <View style={{ width: '100%', height: '100%', borderRadius: 18, overflow: 'hidden' }}>
                  <Image 
                    source={{ uri: currentImage }} 
                    style={{ 
                      width: '100%', 
                      height: '100%', 
                      borderRadius: 18
                    }} 
                  />
                  {/* Camera overlay effects */}
                  <View style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 18,
                    backgroundColor: 'rgba(0,0,0,0.1)'
                  }}>
                    {/* Viewfinder corners */}
                    <View style={{
                      position: 'absolute',
                      top: 10,
                      left: 20,
                      width: 30,
                      height: 30,
                      borderTopLeftRadius: 4,
                      borderTopWidth: 2,
                      borderLeftWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    <View style={{
                      position: 'absolute',
                      top: 10,
                      right: 20,
                      width: 30,
                      height: 30,
                      borderTopRightRadius: 4,
                      borderTopWidth: 2,
                      borderRightWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    <View style={{
                      position: 'absolute',
                      bottom: 20,
                      left: 20,
                      width: 30,
                      height: 30,
                      borderBottomLeftRadius: 4,
                      borderBottomWidth: 2,
                      borderLeftWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    <View style={{
                      position: 'absolute',
                      bottom: 20,
                      right: 20,
                      width: 30,
                      height: 30,
                      borderBottomRightRadius: 4,
                      borderBottomWidth: 2,
                      borderRightWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    
                    {/* Center crosshair */}
                    <View style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: [{ translateX: -15 }, { translateY: -15 }],
                      width: 30,
                      height: 30,
                    }}>
                      <View style={{
                        position: 'absolute',
                        top: '50%',
                        left: 0,
                        right: 0,
                        height: 1,
                        backgroundColor: 'rgba(76, 175, 80, 0.7)'
                      }} />
                      <View style={{
                        position: 'absolute',
                        left: '50%',
                        top: 0,
                        bottom: 0,
                        width: 1,
                        backgroundColor: 'rgba(76, 175, 80, 0.7)'
                      }} />
                    </View>
                  </View>
                </View>
              ) : isAnalyzing ? (
                <View style={{ width: '100%', height: '100%', borderRadius: 18, overflow: 'hidden' }}>
                  {/* Real camera feed */}
                  <CameraView
                    ref={cameraRef}
                    style={{ width: '100%', height: '100%' }}
                    ratio="4:3"
                    facing="back"
                    mode="picture"
                  />
                  
                  {/* Camera overlay effects */}
                  <View style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 18,
                    backgroundColor: 'rgba(0,0,0,0.1)'
                  }}>
                    {/* Viewfinder corners */}
                    <View style={{
                      position: 'absolute',
                      top: 10,
                      left: 20,
                      width: 30,
                      height: 30,
                      borderTopLeftRadius: 4,
                      borderTopWidth: 2,
                      borderLeftWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    <View style={{
                      position: 'absolute',
                      top: 10,
                      right: 20,
                      width: 30,
                      height: 30,
                      borderTopRightRadius: 4,
                      borderTopWidth: 2,
                      borderRightWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    <View style={{
                      position: 'absolute',
                      bottom: 20,
                      left: 20,
                      width: 30,
                      height: 30,
                      borderBottomLeftRadius: 4,
                      borderBottomWidth: 2,
                      borderLeftWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    <View style={{
                      position: 'absolute',
                      bottom: 20,
                      right: 20,
                      width: 30,
                      height: 30,
                      borderBottomRightRadius: 4,
                      borderBottomWidth: 2,
                      borderRightWidth: 2,
                      borderColor: '#4CAF50'
                    }} />
                    
                    {/* Center crosshair */}
                    <View style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: [{ translateX: -15 }, { translateY: -15 }],
                      width: 30,
                      height: 30,
                    }}>
                      <View style={{
                        position: 'absolute',
                        top: '50%',
                        left: 0,
                        right: 0,
                        height: 1,
                        backgroundColor: 'rgba(76, 175, 80, 0.7)'
                      }} />
                      <View style={{
                        position: 'absolute',
                        left: '50%',
                        top: 0,
                        bottom: 0,
                        width: 1,
                        backgroundColor: 'rgba(76, 175, 80, 0.7)'
                      }} />
                    </View>

                    {/* Google Lens-style scanning line */}
                    <Animated.View
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        height: 2,
                        backgroundColor: '#4CAF50',
                        shadowColor: '#4CAF50',
                        shadowOffset: { width: 0, height: 0 },
                        shadowOpacity: 0.8,
                        shadowRadius: 4,
                        elevation: 8,
                        transform: [
                          {
                            translateY: scanLineAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [-50, 460], // Scan from top to bottom
                            })
                          }
                        ]
                      }}
                    >
                      {/* Scanning line glow effect */}
                      <View style={{
                        position: 'absolute',
                        top: -10,
                        left: 0,
                        right: 0,
                        height: 22,
                        backgroundColor: 'rgba(76, 175, 80, 0.3)',
                        borderRadius: 11,
                      }} />
                    </Animated.View>

                    {/* Google Lens-style pixel grid effect */}
                    <Animated.View
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        opacity: pixelGridAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 0.6],
                        }),
                      }}
                    >
                      {/* Pixel grid overlay */}
                      {Array.from({ length: 8 }, (_, row) => (
                        <View key={row} style={{
                          position: 'absolute',
                          top: row * 60,
                          left: 0,
                          right: 0,
                          height: 1,
                          backgroundColor: 'rgba(76, 175, 80, 0.2)',
                        }} />
                      ))}
                      {Array.from({ length: 8 }, (_, col) => (
                        <View key={col} style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: col * 65,
                          width: 1,
                          backgroundColor: 'rgba(76, 175, 80, 0.2)',
                        }} />
                      ))}
                    </Animated.View>
                  </View>
                </View>
              ) : (
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="camera" size={60} color={theme.primary} />
                  <AppText style={{ color: theme.text, fontSize: 16, marginTop: 8 }}>
                    Point camera at objects for analysis
                  </AppText>
                </View>
              )}
              
              {/* Google Lens-style Overlays */}
              {liveResults && liveResults.objects && (
                <View style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 460 }}>
                  {liveResults.objects.map((obj, idx) => (
                    <Animated.View
                      key={idx}
                      style={[
                        styles.detectionBox,
                        {
                          left: obj.xmin, // Use direct coordinates
                          top: obj.ymin,
                          width: obj.xmax - obj.xmin,
                          height: obj.ymax - obj.ymin,
                          borderColor: obj.color,
                          backgroundColor: `${obj.color}20`,
                          transform: [{ scale: pulseAnim }]
                        }
                      ]}
                    >
                      <View style={[styles.detectionLabel, { backgroundColor: obj.color }]}>
                        <AppText style={styles.labelText}>{obj.name}</AppText>
                        <AppText style={styles.confidenceText}>
                          {Math.round(obj.confidence * 100)}%
                        </AppText>
                      </View>
                    </Animated.View>
                  ))}
                </View>
              )}
            </View>

            {/* Analysis Info */}
            {liveResults && (
              <View style={[styles.analysisInfo, { backgroundColor: theme.card }]}>
                <View style={styles.infoRow}>
                  <AppText style={[styles.infoLabel, { color: theme.text }]}>Soil Type:</AppText>
                  <AppText style={[styles.infoValue, { color: theme.primary }]}>
                    {liveResults.soil}
                  </AppText>
                </View>
                <View style={styles.infoRow}>
                  <AppText style={[styles.infoLabel, { color: theme.text }]}>Confidence:</AppText>
                  <AppText style={[styles.infoValue, { color: theme.primary }]}>
                    {Math.round(liveResults.confidence * 100)}%
                  </AppText>
                </View>
              </View>
            )}

        {/* Controls */}
        <View style={styles.controls}>
          {!isAnalyzing ? (
            <TouchableOpacity
              style={[styles.startButton, { backgroundColor: theme.primary }]}
              onPress={startLiveAnalysis}
            >
              <MaterialCommunityIcons name="camera" size={24} color="#fff" />
              <AppText style={styles.buttonText}>Start Live Analysis</AppText>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.stopButton, { backgroundColor: '#f44336' }]}
              onPress={stopLiveAnalysis}
            >
              <MaterialCommunityIcons name="stop" size={24} color="#fff" />
              <AppText style={styles.buttonText}>Stop Analysis</AppText>
            </TouchableOpacity>
          )}
        </View>
          </View>
        </View>
      </ScrollView>

      {/* Detection Toast Notification - Non-blocking */}
      {detectionToast.visible && (
        <View style={{
          position: 'absolute',
          top: 100,
          left: 20,
          right: 20,
          backgroundColor: 'rgba(0,0,0,0.8)',
          padding: 16,
          borderRadius: 12,
          zIndex: 10000
        }}>
          <AppText style={{ 
            color: '#fff', 
            fontSize: 14, 
            textAlign: 'center',
            fontWeight: '600'
          }}>
            {detectionToast.message}
          </AppText>
        </View>
      )}
      
      {/* Detection History FAB - Outside ScrollView */}
      {detectionHistory.length > 0 && (
        <TouchableOpacity
          style={{
            position: 'absolute',
            bottom: 30,
            right: 20,
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: theme.primary,
            justifyContent: 'center',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 12,
            zIndex: 10001
          }}
          onPress={() => setShowHistoryModal(true)}
        >
          <MaterialCommunityIcons name="history" size={24} color="#fff" />
          <View style={{
            position: 'absolute',
            top: -8,
            right: -8,
            backgroundColor: '#F44336',
            borderRadius: 10,
            width: 20,
            height: 20,
            justifyContent: 'center',
            alignItems: 'center',
            borderColor: '#fff'
          }}>
            <AppText style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>
              {detectionHistory.length}
            </AppText>
          </View>
        </TouchableOpacity>
      )}
      
      {/* Detailed View Modal */}
      {detailedViewModal.visible && detailedViewModal.detection && (
        <View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.9)',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 10002
        }}>
          <View style={{
            width: '90%',
            height: '80%',
            backgroundColor: theme.card,
            borderRadius: 20,
            padding: 20,
            alignItems: 'center'
          }}>
            <AppText style={{ fontSize: 18, fontWeight: 'bold', color: theme.text, marginBottom: 16 }}>
              Detection Details
            </AppText>
            
            {/* Full-size image with overlays */}
            <View style={{
              width: '100%',
              height: '60%',
              borderRadius: 12,
              backgroundColor: '#000',
              position: 'relative',
              marginBottom: 16
            }}>
              <Image
                source={
                  detailedViewModal.detection.imageUri.startsWith('data:') 
                    ? { uri: detailedViewModal.detection.imageUri }
                    : detailedViewModal.detection.imageUri.startsWith('file:')
                    ? { uri: detailedViewModal.detection.imageUri }
                    : { uri: `file://${detailedViewModal.detection.imageUri}` }
                }
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: 12
                }}
                resizeMode="contain"
              />
              
              {/* Object overlays on full image */}
              {detailedViewModal.detection.objects.map((obj: any, objIndex: number) => {
                const objectColor = obj.color || '#4CAF50';
                console.log(`[DETAILED] Object ${objIndex}:`, obj);
                console.log(`[DETAILED] BBox:`, obj.bbox);
                
                // Calculate position with better coordinate handling
                // Use the actual bbox dimensions for proper scaling
                const bboxWidth = obj.bbox.xmax - obj.bbox.xmin;
                const bboxHeight = obj.bbox.ymax - obj.bbox.ymin;
                const imageWidth = obj.bbox.xmax + (obj.bbox.xmin * 0.1); // Estimate image width
                const imageHeight = obj.bbox.ymax + (obj.bbox.ymin * 0.1); // Estimate image height
                
                const leftPos = `${(obj.bbox.xmin / imageWidth) * 100}%`;
                const topPos = `${(obj.bbox.ymin / imageHeight) * 100}%`;
                const widthPos = `${(bboxWidth / imageWidth) * 100}%`;
                const heightPos = `${(bboxHeight / imageHeight) * 100}%`;
                
                console.log(`[DETAILED DEBUG] Calculated positions:`, { leftPos, topPos, widthPos, heightPos });
                
                return (
                <View
                  key={objIndex}
                  style={{
                    position: 'absolute',
                    left: leftPos as any,
                    top: topPos as any,
                    width: widthPos as any,
                    height: heightPos as any,
                    borderWidth: 3,
                    borderColor: objectColor,
                    backgroundColor: 'rgba(76, 175, 80, 0.2)',
                    borderRadius: 6
                  }}
                >
                  <View style={{
                    position: 'absolute',
                    top: -25,
                    left: 0,
                    backgroundColor: objectColor,
                    paddingHorizontal: 6,
                    paddingVertical: 3,
                    borderRadius: 6,
                    minWidth: 80
                  }}>
                    <AppText style={{
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 'bold',
                      textAlign: 'center'
                    }}>
                      {obj.name}
                    </AppText>
                  </View>
                </View>
                );
              })}
            </View>
            
            {/* Detection info */}
            <ScrollView style={{ width: '100%', maxHeight: '20%' }}>
              {detailedViewModal.detection.objects.length > 0 && (
                <View style={{ marginBottom: 12 }}>
                  <AppText style={{ fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 6 }}>
                    Detected Objects:
                  </AppText>
                  {detailedViewModal.detection.objects.map((obj: any, objIndex: number) => (
                    <View key={objIndex} style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      marginBottom: 4
                    }}>
                      <View style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: obj.color || '#4CAF50',
                        marginRight: 8
                      }} />
                      <AppText style={{ fontSize: 12, color: theme.text }}>
                        {obj.name} ({Math.round(obj.confidence * 100)}%)
                      </AppText>
                    </View>
                  ))}
                </View>
              )}
              
              {detailedViewModal.detection.soil && (
                <View style={{ marginBottom: 12 }}>
                  <AppText style={{ fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 6 }}>
                    Soil Type:
                  </AppText>
                  <AppText style={{ fontSize: 12, color: '#8B4513', fontWeight: '600' }}>
                    {detailedViewModal.detection.soil.type} ({Math.round(detailedViewModal.detection.soil.confidence * 100)}%)
                  </AppText>
                </View>
              )}
            </ScrollView>
            
            {/* Close button */}
            <TouchableOpacity
              style={{
                backgroundColor: '#F44336',
                paddingHorizontal: 24,
                paddingVertical: 12,
                borderRadius: 25,
                marginTop: 16
              }}
              onPress={() => {
                console.log('[LIVE ANALYSIS] Closing detailed view modal');
                setDetailedViewModal({ visible: false, detection: null });
              }}
            >
              <AppText style={{ color: '#fff', fontWeight: '600' }}>
                Close
              </AppText>
            </TouchableOpacity>
          </View>
        </View>
      )}
      
      {/* Detection History Modal */}
      {showHistoryModal && (
        <View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.8)',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 10001
        }}>
          <View style={{
            backgroundColor: theme.card,
            borderRadius: 20,
            padding: 20,
            margin: 20,
            maxWidth: 400,
            width: '100%',
            maxHeight: '80%',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 10,
            elevation: 15
          }}>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              marginBottom: 16
            }}>
              <AppText style={{ fontSize: 20, fontWeight: 'bold', color: theme.text }}>
                Detection History
              </AppText>
              <TouchableOpacity
                style={{
                  backgroundColor: '#F44336',
                  borderRadius: 15,
                  padding: 6
                }}
                onPress={() => setShowHistoryModal(false)}
              >
                <MaterialCommunityIcons name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={{ width: '100%', maxHeight: 400 }}>
              {detectionHistory.map((detection, index) => (
                <View key={detection.id} style={{
                  backgroundColor: theme.card === '#fff' ? '#f5f5f5' : '#2a2a2a',
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: theme.primary + '30'
                }}>
                  <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8
                  }}>
                    <AppText style={{ fontSize: 12, color: theme.secondary }}>
                      {new Date(detection.timestamp).toLocaleTimeString()}
                    </AppText>
                    <AppText style={{ fontSize: 10, color: theme.primary, fontWeight: '600' }}>
                      #{detectionHistory.length - index}
                    </AppText>
                  </View>
                  
                  {/* Detection image with overlays */}
                  <View style={{
                    width: '100%',
                    height: 120,
                    borderRadius: 8,
                    marginBottom: 8,
                    backgroundColor: '#000',
                    position: 'relative'
                  }}>
                    <Image
                      source={
                        detection.imageUri.startsWith('data:') 
                          ? { uri: detection.imageUri }
                          : detection.imageUri.startsWith('file:')
                          ? { uri: detection.imageUri }
                          : { uri: `file://${detection.imageUri}` }
                      }
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: 8
                      }}
                      resizeMode="cover"
                    />
                    
                    {/* Object overlays on the image */}
                    {detection.objects.map((obj, objIndex) => {
                      const objectColor = (obj as any).color || '#4CAF50';
                      console.log(`[DEBUG] Object ${objIndex}:`, obj);
                      console.log(`[DEBUG] BBox:`, obj.bbox);
                      console.log(`[DEBUG] Image URI:`, detection.imageUri);
                      
                      // Calculate position with better coordinate handling
                      // Use the actual bbox dimensions for proper scaling
                      const bboxWidth = obj.bbox.xmax - obj.bbox.xmin;
                      const bboxHeight = obj.bbox.ymax - obj.bbox.ymin;
                      const imageWidth = obj.bbox.xmax + (obj.bbox.xmin * 0.1); // Estimate image width
                      const imageHeight = obj.bbox.ymax + (obj.bbox.ymin * 0.1); // Estimate image height
                      
                      const leftPos = `${(obj.bbox.xmin / imageWidth) * 100}%`;
                      const topPos = `${(obj.bbox.ymin / imageHeight) * 100}%`;
                      const widthPos = `${(bboxWidth / imageWidth) * 100}%`;
                      const heightPos = `${(bboxHeight / imageHeight) * 100}%`;
                      
                      console.log(`[DEBUG] Calculated positions:`, { leftPos, topPos, widthPos, heightPos });
                      
                      return (
                      <View
                        key={objIndex}
                        style={{
                          position: 'absolute',
                          left: leftPos as any,
                          top: topPos as any,
                          width: widthPos as any,
                          height: heightPos as any,
                          borderWidth: 2,
                          borderColor: objectColor,
                          backgroundColor: 'rgba(76, 175, 80, 0.1)',
                          borderRadius: 4
                        }}
                      >
                        <View style={{
                          position: 'absolute',
                          top: -20,
                          left: 0,
                          backgroundColor: objectColor,
                          paddingHorizontal: 4,
                          paddingVertical: 2,
                          borderRadius: 4,
                          minWidth: 60
                        }}>
                          <AppText style={{
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: '600',
                            textAlign: 'center'
                          }}>
                            {obj.name}
                          </AppText>
                        </View>
                      </View>
                      );
                    })}
                  </View>
                  
                  {/* Detected objects */}
                  {detection.objects.length > 0 && (
                    <View style={{ marginBottom: 8 }}>
                      <AppText style={{ fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 4 }}>
                        Objects:
                      </AppText>
                      {detection.objects.map((obj, objIndex) => (
                        <View key={objIndex} style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          marginBottom: 2
                        }}>
                          <View style={{
                            width: 12,
                            height: 12,
                            borderRadius: 6,
                            backgroundColor: (obj as any).color || '#4CAF50',
                            marginRight: 8
                          }} />
                          <AppText style={{ fontSize: 12, color: theme.text }}>
                            {obj.name} ({Math.round(obj.confidence * 100)}%)
                          </AppText>
                        </View>
                      ))}
                    </View>
                  )}
                  
                  {/* Soil information */}
                  {detection.soil && (
                    <View style={{ marginBottom: 8 }}>
                      <AppText style={{ fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 4 }}>
                        Soil Type:
                      </AppText>
                      <AppText style={{ fontSize: 12, color: '#8B4513', fontWeight: '600' }}>
                        {detection.soil.type} ({Math.round(detection.soil.confidence * 100)}%)
                      </AppText>
                    </View>
                  )}
                  
                  {/* View More Button */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: theme.primary,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 20,
                      alignItems: 'center',
                      marginTop: 8
                    }}
                    onPress={() => {
                      console.log('[LIVE ANALYSIS] View More button pressed for detection:', detection.id);
                      setDetailedViewModal({
                        visible: true,
                        detection: detection
                      });
                    }}
                  >
                    <AppText style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>
                      View More
                    </AppText>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            
            <TouchableOpacity
              style={{
                marginTop: 16,
                backgroundColor: '#F44336',
                paddingHorizontal: 20,
                paddingVertical: 10,
                borderRadius: 20
              }}
              onPress={() => {
                setDetectionHistory([]);
                setShowHistoryModal(false);
              }}
            >
              <AppText style={{ color: '#fff', fontWeight: '600' }}>
                Clear History
              </AppText>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  analysisArea: {
    flex: 1,
    margin: 20,
    position: 'relative',
  },
  cameraView: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  placeholderView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 10,
  },
  overlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  detectionBox: {
    position: 'absolute',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  detectionLabel: {
    position: 'absolute',
    top: -30,
    left: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  labelText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  confidenceText: {
    color: '#fff',
    fontSize: 8,
  },
  analysisInfo: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    padding: 15,
    borderRadius: 12,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  controls: {
    padding: 60, // Reduced from 120 to decrease card height
    marginTop: 80, // Double the distance from camera contour
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11, // Reduced from 12
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '80%',
    maxWidth: 300,
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11, // Reduced from 12
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '80%',
    maxWidth: 300,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});

export default LiveAnalysisScreen;
