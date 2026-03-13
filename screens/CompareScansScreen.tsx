import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Dimensions, TouchableOpacity } from 'react-native';
import { useTheme } from '../ThemeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import LottieView from 'lottie-react-native';


type Scan = {
  id: string;
  image_url?: string;
  analysis_result?: {
    recommendation?: string;
    result?: string;
    vegetation?: number;
    green?: number;
    fertility?: number;
    [key: string]: any;
  };
  created_at?: string;
  [key: string]: any;
};

type RouteParams = {
  scans: Scan[];
};

const metricLabels: { [key: string]: string } = {
  vegetation: 'Vegetation',
  green: 'Green %',
  fertility: 'Fertility',
};

const metricColors: { [key: string]: string } = {
  vegetation: '#4CAF50',
  green: '#2196F3',
  fertility: '#FFC107',
};
/*the main purpose of the compare scans screen is to compare scans visually for a better understanding of past vs recent scans clearly showing green, fertility and vegetation
it gets the scan data via the root params list that navigates to the Scans Screen
*metric labels are fertility, green and vegetation percentages and metric colors are color codes for indicators
useRoute(), it gives access to the parameters passed to this screen when navigating.
scans is an array of Scan objects passed from the previous screen ie the scans being compared are being taken from ScansScreen for comparisonn
if no scans are passed then an empty array is returned
Object.keys(metricLabels) returns an array ['vegetation', 'green', 'fertility'] and This allows the component to loop through metrics dynamically when displaying bars and values
* */
const CompareScansScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<Record<string, RouteParams>, string>>();
  const scans = route.params?.scans || [];
  const metrics = Object.keys(metricLabels);
  const screenWidth = Dimensions.get('window').width;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>

      <View style={{ position: 'relative', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, marginBottom: 0 }}>
        <Image
          source={require('../assets/rizza.jpg')}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, zIndex: 0 }}
          resizeMode="cover"
        />
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0,0,0,0.38)',
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
            zIndex: 1,
          }}
        />
        <View style={{ paddingTop: 28, paddingBottom: 18, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, position: 'relative', zIndex: 2, shadowColor: theme.primary, shadowOpacity: 0.12, shadowRadius: 10, elevation: 8 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', top: 36, left: 16, backgroundColor: '#fff', borderRadius: 20, padding: 4 }}>
            <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
          </TouchableOpacity>
          <LottieView
            source={require('../assets/scan.json')}
            autoPlay
            loop
            style={{ width: 120, height: 120, backgroundColor: 'transparent', marginBottom: 10 }}
          />
          <Text style={{ fontSize: 32, fontWeight: 'bold', color: '#fff', marginBottom: 8 }}>Compare Scans</Text>
          <Text style={{ fontSize: 18, color: '#fff', opacity: 0.85 }}>See differences and similarities between your scans</Text>
        </View>
      </View>

      <View style={{ flex: 1, justifyContent: 'flex-start' }}>
        <View style={{
          backgroundColor: '#232323',
          borderRadius: 28,
          padding: 18,
          marginTop: -1,
          marginHorizontal: 12,
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 16,
          elevation: 10,
          minHeight: 0,
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 18 }}>
            {scans.map((scan, idx) => (
              <View key={scan.id} style={{
                backgroundColor: '#181A20',
                borderRadius: 18,
                padding: 14,
                alignItems: 'center',
                width: 140,
                marginHorizontal: 6,
                shadowColor: theme.primary,
                shadowOpacity: 0.10,
                shadowRadius: 6,
                elevation: 3,
              }}>
                {scan.image_url ? (
                  <Image source={{ uri: scan.image_url }} style={{ width: 70, height: 70, borderRadius: 10, marginBottom: 6 }} resizeMode="cover" />
                ) : (
                  <View style={{ width: 70, height: 70, borderRadius: 10, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                    <MaterialCommunityIcons name="image-off-outline" size={32} color={theme.primary + '77'} />
                  </View>
                )}
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13, marginBottom: 2 }}>{`Scan #${idx + 1}`}</Text>
                <Text style={{ color: '#bbb', fontSize: 10, marginBottom: 4 }}>{scan.created_at ? new Date(scan.created_at).toLocaleString() : ''}</Text>
                <Text style={{ color: '#4CAF50', fontWeight: 'bold', fontSize: 12, marginBottom: 2 }}>{scan.analysis_result?.recommendation || 'N/A'}</Text>
                {metrics.map(metric => (
                  <View key={metric} style={{ marginBottom: 2 }}>
                    <Text style={{ color: metricColors[metric], fontWeight: 'bold', fontSize: 11 }}>{metricLabels[metric]}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
                      <View style={{ height: 6, width: 40, backgroundColor: '#232323', borderRadius: 4, marginRight: 4 }}>
                        <View style={{
                          height: 6,
                          width: Math.max(4, Math.min(40, (scan.analysis_result?.[metric] || 0) * 40)),
                          backgroundColor: metricColors[metric],
                          borderRadius: 4,
                        }} />
                      </View>
                      <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 10 }}>{scan.analysis_result?.[metric] ?? 'N/A'}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>

          {scans.length >= 2 && (
            <View style={{
              backgroundColor: '#181A20',
              borderRadius: 18,
              marginHorizontal: 8,
              marginTop: 24,
              padding: 18,
              shadowColor: theme.primary,
              shadowOpacity: 0.13,
              shadowRadius: 8,
              elevation: 5,
              alignItems: 'center',
            }}>
              <Text style={{ color: '#4CAF50', fontWeight: 'bold', fontSize: 18, marginBottom: 8 }}>
                Comparison Summary
              </Text>
              <Text style={{ color: '#fff', fontSize: 15, textAlign: 'center', marginBottom: 8 }}>
                {`You are comparing ${scans.length} scans. Below are the key differences and similarities:`}
              </Text>
              {metrics.map(metric => {
                const values = scans.map(scan => scan.analysis_result?.[metric] ?? 'N/A');
                const allEqual = values.every(v => v === values[0]);
                return (
                  <View key={metric} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <MaterialCommunityIcons name={allEqual ? 'check-circle-outline' : 'alert-circle-outline'} size={18} color={allEqual ? '#4CAF50' : '#FFC107'} style={{ marginRight: 6 }} />
                    <Text style={{ color: '#fff', fontSize: 14 }}>
                      {metricLabels[metric]}: {allEqual ? 'All scans are similar' : `Values: ${values.join(' vs ')}`}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          <View style={{ marginTop: 24, alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>Metrics Legend</Text>
            <View style={{ flexDirection: 'row', gap: 18 }}>
              {metrics.map(metric => (
                <View key={metric} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16 }}>
                  <View style={{ width: 16, height: 16, backgroundColor: metricColors[metric], borderRadius: 8, marginRight: 6 }} />
                  <Text style={{ color: '#fff', fontSize: 14 }}>{metricLabels[metric]}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: 8,
    marginBottom: 10,
    alignItems: 'center',
    shadowOpacity: 0.10,
    shadowRadius: 4,
    elevation: 3,
    minHeight: 160,
    maxHeight: 250,
  },
  imageSmall: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginBottom: 4,
  },
});

export default CompareScansScreen;
