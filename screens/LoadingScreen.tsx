import React, { useRef, useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import FacebookIndicator from '../components/FacebookIndicator';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../App';
import LottieView from 'lottie-react-native';
import AppText from '../components/AppText';

const LoadingScreen: React.FC = () => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [showButton, setShowButton] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 900,
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(() => setShowButton(true), 2500);
    return () => clearTimeout(timer);
  }, [fadeAnim]);

  const handleGoHome = () => {
    navigation.navigate('Home');
  };

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' }}>
      <Image
        source={require('../assets/rizza.jpg')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        blurRadius={2}
      />
      <Animated.View style={[{ alignItems: 'center', justifyContent: 'center', opacity: fadeAnim }]}>  
        <LottieView
          source={require('../assets/LEAF.json')}
          autoPlay
          loop
          style={{ width: 200, height: 200, backgroundColor: 'transparent' }}
        />
        <FacebookIndicator color="#43a047" />
        <AppText style={styles.fbTitle}>Greenspace</AppText>
        {showButton && (
          <Animated.View style={{ marginTop: 30, width: 220, alignSelf: 'center', opacity: fadeAnim }}>
            <View style={styles.modernButtonShadow}>
              <AppText
                onPress={handleGoHome}
                style={styles.modernButton}
                accessibilityRole="button"
              >
                <MaterialCommunityIcons name="arrow-right-circle" size={24} color="#fff" style={{ marginRight: 8 }} />
                Take Me to Home Page
              </AppText>
            </View>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  fbTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 14,
    letterSpacing: 1.2,
    textAlign: 'center',
    fontFamily: 'SFProDisplaySemibold',
  },
  modernButton: {
    backgroundColor: '#43a047',
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
    borderRadius: 30,
    paddingVertical: 16,
    paddingHorizontal: 28,
    textAlign: 'center',
    overflow: 'hidden',
    shadowColor: '#43a047',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    letterSpacing: 1.1,
    marginBottom: 4,
    fontFamily: 'SFProDisplaySemibold',
  },
  modernButtonShadow: {
    borderRadius: 30,
    shadowColor: '#43a047',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 8,
    backgroundColor: 'transparent',
  },
});

export default LoadingScreen;
