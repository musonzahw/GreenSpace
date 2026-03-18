import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from './AppText';

interface AnalysisCardProps {
  soilType: string;
  confidence: number;
  date: string;
  onPress?: () => void;
}

const AnalysisCard: React.FC<AnalysisCardProps> = ({ 
  soilType, 
  confidence, 
  date, 
  onPress 
}) => {
  const getSoilColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'sandy loam':
        return '#F4A460';
      case 'clay soil':
        return '#8B4513';
      case 'fertile soil':
        return '#4CAF50';
      case 'barren':
        return '#D2691E';
      case 'semi-vegetative':
        return '#FFA726';
      case 'suspected-fertile':
        return '#66BB6A';
      default:
        return '#9E9E9E';
    }
  };

  const getSoilIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'sandy loam':
        return 'beach';
      case 'clay soil':
        return 'cube';
      case 'fertile soil':
        return 'leaf';
      case 'barren':
        return 'alert';
      case 'semi-vegetative':
        return 'grass';
      case 'suspected-fertile':
        return 'sprout';
      default:
        return 'help-circle';
    }
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconContainer, { backgroundColor: getSoilColor(soilType) }]}>
          <MaterialCommunityIcons 
            name={getSoilIcon(soilType)} 
            size={24} 
            color="#fff" 
          />
        </View>
        <View style={styles.headerInfo}>
          <AppText style={styles.soilType}>{soilType}</AppText>
          <AppText style={styles.date}>{date}</AppText>
        </View>
        <View style={styles.confidenceContainer}>
          <AppText style={styles.confidenceText}>
            {Math.round(confidence * 100)}%
          </AppText>
        </View>
      </View>
      
      <View style={styles.cardBody}>
        <View style={styles.progressBar}>
          <View 
            style={[
              styles.progressFill, 
              { 
                width: `${confidence * 100}%`,
                backgroundColor: getSoilColor(soilType)
              }
            ]} 
          />
        </View>
        <AppText style={styles.confidenceLabel}>
          Analysis Confidence
        </AppText>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  soilType: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  date: {
    fontSize: 12,
    color: '#666',
  },
  confidenceContainer: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333',
  },
  cardBody: {
    marginTop: 8,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#f0f0f0',
    borderRadius: 3,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  confidenceLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
});

export default AnalysisCard;
