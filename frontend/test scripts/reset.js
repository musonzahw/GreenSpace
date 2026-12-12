import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import Constants from 'expo-constants';

// Remove Supabase client initialization, not needed for FastAPI reset

export default function ResetPasswordScreen({ route }) {
  // If using React Navigation, get params from route
  const phoneNumberParam = route?.params?.phoneNumber || '';
  const codeParam = route?.params?.code || '';
  const [phoneNumber, setPhoneNumber] = useState(phoneNumberParam);
  const [code, setCode] = useState(codeParam);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleReset = async () => {
    setError('');
    setMessage('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      const API_URL = Constants.manifest.extra.FASTAPI_BASE_URL;
      const resp = await fetch(API_URL + '/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone_number: phoneNumber,
          code,
          email,
          new_password: password
        })
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.detail || 'Reset failed');
      } else {
        setMessage('Password updated successfully! You can now sign in with your new password.');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
    setLoading(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>🌱 Greenspace</Text>
        <Text style={styles.subtitle}>Reset Your Password</Text>
        {message ? (
          <Text style={styles.success}>{message}</Text>
        ) : (
          <>
            <TextInput
              placeholder="Phone Number"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              style={styles.input}
              keyboardType="phone-pad"
            />
            <TextInput
              placeholder="Reset Code"
              value={code}
              onChangeText={setCode}
              style={styles.input}
            />
            <TextInput
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextInput
              placeholder="New Password"
              value={password}
              onChangeText={setPassword}
              style={styles.input}
              secureTextEntry
            />
            <TextInput
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              style={styles.input}
              secureTextEntry
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <TouchableOpacity style={styles.button} onPress={handleReset} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Update Password</Text>}
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e8f5e9',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 28,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    elevation: 4,
  },
  title: {
    color: '#4CAF50',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    color: '#333',
    fontSize: 18,
    marginBottom: 18,
  },
  input: {
    width: '100%',
    padding: 12,
    borderColor: '#e0e0e0',
    borderWidth: 1.5,
    borderRadius: 8,
    fontSize: 16,
    marginBottom: 12,
    backgroundColor: '#f9f9f9',
  },
  button: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginTop: 8,
    width: '100%',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  error: {
    color: '#f44336',
    fontSize: 14,
    marginBottom: 8,
    textAlign: 'center',
  },
  success: {
    color: '#4CAF50',
    fontSize: 16,
    textAlign: 'center',
    marginVertical: 16,
  },
});
