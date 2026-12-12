import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, ImageBackground, Dimensions, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from '../components/AppText';
import { useTheme } from '../ThemeContext';
import { useNavigation } from '@react-navigation/native';

const FAQS = [
  {
    question: 'How do I use the Image Recognition feature?',
    answer: 'Tap the Image Recognition card on the dashboard, then choose to take a photo or pick one from your gallery. The app will analyze the image and show you the results.'
  },
  {
    question: 'How do I reset my password?',
    answer: 'Go to the Profile screen, tap Change Password, and follow the instructions.'
  },
  {
    question: 'How do I report an issue?',
    answer: 'Tap the Green Guardian card on the dashboard to access the reporting feature.'
  },
  {
    question: 'How do I view my notifications?',
    answer: 'Tap the three-dot menu at the top right and select Notifications.'
  },
  {
    question: 'How do I log out?',
    answer: 'Open the three-dot menu and tap Logout. Confirm in the modal to log out.'
  },
];

const HEADER_IMAGE = require('../assets/rizza.jpg'); // Changed to rizza.jpg
const HEADER_HEIGHT = Dimensions.get('window').height * 0.28;

const FaqScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ImageBackground
        source={HEADER_IMAGE}
        style={[styles.headerImage, { height: HEADER_HEIGHT }]}
        imageStyle={{ borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}
        resizeMode="cover"
      >
        <View style={styles.headerOverlay} />
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={30} color="#fff" />
          </TouchableOpacity>
          <MaterialCommunityIcons name="help-circle" size={54} color="#fff" style={{ marginBottom: 8 }} />
          <AppText style={styles.headerTitle}>FAQ</AppText>
        </View>
      </ImageBackground>
      <View style={[styles.cardContainer, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
          {FAQS.map((faq, idx) => (
            <View
              key={faq.question}
              style={[
                styles.card,
                {
                  backgroundColor: theme.background,
                  borderLeftWidth: 5,
                  borderLeftColor: openIndex === idx ? theme.primary : '#43cea2',
                  shadowColor: theme.primary,
                },
              ]}
            >
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}
                onPress={() => setOpenIndex(openIndex === idx ? null : idx)}
                activeOpacity={0.85}
              >
                <AppText style={{ fontSize: 18, fontWeight: 'bold', color: theme.text, flex: 1 }}>{faq.question}</AppText>
                <MaterialCommunityIcons name={openIndex === idx ? 'chevron-up' : 'chevron-down'} size={30} color={theme.primary} />
              </TouchableOpacity>
              {openIndex === idx && (
                <View style={{ marginTop: 14, paddingLeft: 2, paddingRight: 2 }}>
                  <AppText style={{ color: theme.text, fontSize: 16, lineHeight: 22 }}>{faq.answer}</AppText>
                </View>
              )}
            </View>
          ))}
          <View style={{ height: 10 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 16 }}>
            <TouchableOpacity
              style={[
                {
                  flex: 1,
                  backgroundColor: theme.primary,
                  borderRadius: 24,
                  paddingVertical: 14,
                  alignItems: 'center',
                  marginRight: 8,
                  shadowColor: theme.primary,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.18,
                  shadowRadius: 6,
                  elevation: 3,
                },
              ]}
              onPress={() => {
                // Open email client with prefilled support email
                const email = 'musonzahw@gmail.com';
                const subject = encodeURIComponent('App Support Query');
                const body = encodeURIComponent('Please describe your issue or question here.');
                const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`;
                import('react-native').then(({ Linking }) => Linking.openURL(mailtoUrl));
              }}
              activeOpacity={0.85}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Email Support</AppText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                {
                  flex: 1,
                  backgroundColor: theme.primary,
                  borderRadius: 24,
                  paddingVertical: 14,
                  alignItems: 'center',
                  marginLeft: 8,
                  shadowColor: theme.primary,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.18,
                  shadowRadius: 6,
                  elevation: 3,
                },
              ]}
              onPress={() => {
                // Open SMS app with prefilled number
                const phone = '0785800241';
                const body = encodeURIComponent('Hi, I need help with the app:');
                const smsUrl = Platform.OS === 'ios' ? `sms:${phone}&body=${body}` : `sms:${phone}?body=${body}`;
                import('react-native').then(({ Linking }) => Linking.openURL(smsUrl));
              }}
              activeOpacity={0.85}
            >
              <AppText style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>SMS Support</AppText>
            </TouchableOpacity>
          </View>
          <View style={{ height: 30 }} />
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerImage: {
    width: '100%',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  headerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerContent: {
    alignItems: 'center',
    paddingBottom: 18,
    paddingTop: Platform.OS === 'android' ? 32 : 18,
  },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 32 : 18,
    left: 18,
    zIndex: 2,
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderRadius: 20,
    padding: 4,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  cardContainer: {
    flex: 1,
    marginTop: -20,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingBottom: 0,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
    minHeight: 200,
  },
  card: {
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
});

export default FaqScreen;
