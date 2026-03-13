import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert } from 'react-native';
import { useTheme } from '../ThemeContext';

const ChangePasswordScreen: React.FC<{ onSave: (oldPass: string, newPass: string) => void; onCancel: () => void }> = ({ onSave, onCancel }) => {
  const { theme } = useTheme();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSave = () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match.');
      return;
    }
    onSave(oldPassword, newPassword);
  };

  return (
    <View style={styles.overlay}>
      <View style={[styles.card, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <Text style={[styles.header, { color: theme.primary }]}>Change Password</Text>
        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          value={oldPassword}
          onChangeText={setOldPassword}
          placeholder="Current Password"
          placeholderTextColor={theme.text + '99'}
          secureTextEntry
        />
        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New Password"
          placeholderTextColor={theme.text + '99'}
          secureTextEntry
        />
        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm New Password"
          placeholderTextColor={theme.text + '99'}
          secureTextEntry
        />
        <View style={styles.buttonRow}>
          <TouchableOpacity style={[styles.button, { backgroundColor: theme.primary }]} onPress={handleSave}>
            <Text style={styles.buttonText}>Save</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, { backgroundColor: theme.background, borderWidth: 1, borderColor: theme.primary }]} onPress={onCancel}>
            <Text style={[styles.buttonText, { color: theme.primary }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#0007',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  card: {
    width: 340,
    maxWidth: '90%',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 8,
  },
  header: { fontSize: 22, fontWeight: 'bold', marginBottom: 24 },
  input: { width: '100%', maxWidth: 300, height: 48, borderRadius: 12, paddingHorizontal: 16, marginBottom: 18, fontSize: 16 },
  buttonRow: { flexDirection: 'row', gap: 16, marginTop: 8 },
  button: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 32, marginHorizontal: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});

export default ChangePasswordScreen;
