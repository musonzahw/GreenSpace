import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';

// Define expected params type for route
interface ResultScreenParams {
  vegetation: number;
  green: number;
  fertility: number;
  recommendation: string;
  reason: string;
  soil_type?: string; // Add soil_type as optional
}

const ResultScreen = () => {
  const navigation = useNavigation();
  // Use typed route
  const route = useRoute<RouteProp<Record<string, ResultScreenParams>, string>>();
  const { vegetation, green, fertility, recommendation, reason, soil_type } = route.params || {};

  // Icon and color based on recommendation
  let icon = 'check-circle';
  let iconColor = '#388e3c';
  let title = 'Safe to Plant Trees!';
  let details = reason || 'Soil fertility and vegetation are suitable.';
  if (recommendation === 'unsafe') {
    icon = 'close-circle';
    iconColor = '#d32f2f';
    title = 'Not Recommended';
    details = reason || 'Barren land detected. Not recommended for planting.';
  } else if (recommendation === 'possible') {
    icon = 'help-circle';
    iconColor = '#fbc02d';
    title = 'Moderate Probability';
    details = reason || 'Some vegetation detected. There is a moderate probability for planting trees, but soil improvement or further analysis is recommended.';
  } else if (recommendation === 'moderate') {
    icon = 'alert-circle';
    iconColor = '#fbc02d';
    title = 'Caution';
    details = reason || 'Some vegetation present, but not optimal. Consider soil improvement.';
  } else if (recommendation === 'good') {
    icon = 'check-circle';
    iconColor = '#388e3c';
    title = 'Great for Planting!';
    details = reason || 'Land has healthy vegetation. Good for planting trees.';
  }

  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        {/* @ts-ignore: icon name is valid at runtime */}
        <MaterialCommunityIcons name={icon as any} size={64} color={iconColor} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Vegetation %: <Text style={styles.value}>{vegetation}</Text></Text>
        <Text style={styles.label}>Green %: <Text style={styles.value}>{green}</Text></Text>
        <Text style={styles.label}>Fertility %: <Text style={styles.value}>{fertility}</Text></Text>
        {soil_type && (
          <Text style={styles.label}>Soil Type: <Text style={styles.value}>{soil_type}</Text></Text>
        )}
      </View>
      <Text style={[styles.details, { color: iconColor }]}>{details}</Text>
      <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
        <Text style={styles.buttonText}>Back to Dashboard</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e8f5e9' },
  iconCircle: { backgroundColor: '#fff', borderRadius: 50, padding: 16, marginBottom: 10, elevation: 3 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#388e3c', marginBottom: 10 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 24, marginBottom: 18, width: 260, alignItems: 'center', shadowColor: '#388e3c', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  label: { fontSize: 18, color: '#388e3c', marginBottom: 6 },
  value: { fontWeight: 'bold', color: '#1976d2' },
  details: { fontSize: 17, fontWeight: 'bold', marginBottom: 18, textAlign: 'center' },
  button: { backgroundColor: '#388e3c', padding: 14, borderRadius: 10 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});

export default ResultScreen;
