import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../ThemeContext';
import AppText from '../components/AppText';

const VerificationScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { theme } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}> 
      <AppText style={[styles.header, { color: theme.primary }]}>Verify Your Email</AppText>
      <AppText style={[styles.text, { color: theme.text }]}>A verification link has been sent to your email address. Please check your inbox and click the link to activate your account.</AppText>
      <AppText style={[styles.text, { color: theme.text, marginTop: 12 }]}>After verifying, return here and sign in to continue.</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  header: { fontSize: 26, fontWeight: 'bold', marginBottom: 18 },
  text: { fontSize: 16, textAlign: 'center', marginBottom: 6 },
});

export default VerificationScreen;