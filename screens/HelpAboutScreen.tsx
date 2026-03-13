
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useTheme } from '../ThemeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const HelpAboutScreen = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<any>();

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: theme.background }]}> 
      <View style={styles.headerRow}>
        <TouchableOpacity style={[styles.backButton, { backgroundColor: theme.card }]} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[styles.header, { color: theme.primary }]}>Help & About</Text>
      </View>
      <View style={[styles.heroCard, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <MaterialCommunityIcons name="leaf" size={48} color={theme.primary} style={{ marginBottom: 8 }} />
        <Text style={[styles.heroTitle, { color: theme.primary }]}>Welcome to Greenspace!</Text>
        <Text style={[styles.heroSubtitle, { color: theme.text, opacity: 0.8 }]}>Your guide to a greener, more connected community.</Text>
        <View style={{ marginTop: 12, alignItems: 'center' }}>
          <MaterialCommunityIcons name="image-search" size={28} color={theme.primary} style={{ marginBottom: 2 }} />
          <Text style={{ color: theme.primary, fontWeight: 'bold', fontSize: 15, textAlign: 'center' }}>
            Now featuring an AI-powered image recognition engine!
          </Text>
          <Text style={{ color: theme.primary, fontSize: 13, textAlign: 'center', opacity: 0.8 }}>
            Instantly identify plants and trees using your camera or photos.
          </Text>
        </View>
      </View>
      <View style={[styles.card, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <Text style={[styles.sectionTitle, { color: theme.primary }]}>How to Use the App</Text>
        <View style={styles.guideList}>
          <View style={styles.guideItem}><MaterialCommunityIcons name="view-dashboard" size={20} color={theme.primary} /><Text style={[styles.guideText, { color: theme.text }]}> Dashboard: See your stats and quick links.</Text></View>
          <View style={styles.guideItem}><MaterialCommunityIcons name="forum" size={20} color={theme.primary} /><Text style={[styles.guideText, { color: theme.text }]}> Forum: Post, comment, and connect with others.</Text></View>
          <View style={styles.guideItem}><MaterialCommunityIcons name="map" size={20} color={theme.primary} /><Text style={[styles.guideText, { color: theme.text }]}> Map: Explore green spaces and events.</Text></View>
          <View style={styles.guideItem}><MaterialCommunityIcons name="account-circle" size={20} color={theme.primary} /><Text style={[styles.guideText, { color: theme.text }]}> Profile: Edit your info and see your activity.</Text></View>
          <View style={styles.guideItem}><MaterialCommunityIcons name="lock" size={20} color={theme.primary} /><Text style={[styles.guideText, { color: theme.text }]}> Change Password: Keep your account secure.</Text></View>
        </View>
        <Text style={[styles.sectionTitle, { color: theme.primary }]}>FAQ</Text>
        <View style={styles.faqItem}><Text style={[styles.faqQ, { color: theme.primary }]}>How do I post in the forum?</Text><Text style={[styles.faqA, { color: theme.text }]}>Go to the Forum tab and use the input at the bottom to post a message.</Text></View>
        <View style={styles.faqItem}><Text style={[styles.faqQ, { color: theme.primary }]}>How do I edit my profile?</Text><Text style={[styles.faqA, { color: theme.text }]}>Tap 'Edit Profile' in your Profile screen.</Text></View>
        <View style={styles.faqItem}><Text style={[styles.faqQ, { color: theme.primary }]}>How do I log out?</Text><Text style={[styles.faqA, { color: theme.text }]}>Tap the 'Logout' button in your Profile screen.</Text></View>
        <Text style={[styles.sectionTitle, { color: theme.primary }]}>Contact & Credits</Text>
        <View style={styles.contactRow}>
          <MaterialCommunityIcons name="phone" size={20} color={theme.primary} />
          <TouchableOpacity onPress={() => Linking.openURL('tel:+263785800241')}><Text style={[styles.contactText, { color: theme.primary }]}>+263785800241</Text></TouchableOpacity>
          <Text style={[styles.contactText, { color: theme.primary }]}> / </Text>
          <TouchableOpacity onPress={() => Linking.openURL('tel:+263718679151')}><Text style={[styles.contactText, { color: theme.primary }]}>+263718679151</Text></TouchableOpacity>
        </View>
        <Text style={[styles.credit, { color: theme.text, opacity: 0.7 }]}>Made By The Javascript Sage (Witness Musonza){"\n"}Copyright 2025</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', padding: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 18 },
  backButton: { backgroundColor: '#fff', borderRadius: 20, padding: 4, marginRight: 8, elevation: 2 },
  header: { fontSize: 22, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  heroCard: { backgroundColor: '#e8f5e9', borderRadius: 18, padding: 22, width: '100%', alignItems: 'center', marginBottom: 18, shadowColor: '#388e3c', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 },
  heroTitle: { fontSize: 22, fontWeight: 'bold', color: '#388e3c', marginBottom: 4 },
  heroSubtitle: { fontSize: 15, color: '#388e3c', opacity: 0.8, textAlign: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 22, width: '100%', shadowColor: '#388e3c', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 },
  sectionTitle: { fontSize: 17, fontWeight: 'bold', color: '#388e3c', marginTop: 12, marginBottom: 6 },
  guideList: { marginBottom: 10 },
  guideItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  guideText: { fontSize: 15, color: '#222', marginLeft: 8 },
  faqItem: { marginBottom: 8 },
  faqQ: { fontWeight: 'bold', color: '#388e3c', fontSize: 15 },
  faqA: { color: '#222', fontSize: 15, marginLeft: 4 },
  contactRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 8 },
  contactText: { color: '#388e3c', fontSize: 15, fontWeight: 'bold', marginHorizontal: 4 },
  credit: { color: '#888', fontSize: 14, textAlign: 'center', marginTop: 18, fontStyle: 'italic' },
});

export default HelpAboutScreen;
