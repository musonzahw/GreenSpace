import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, Image, ActivityIndicator, Platform } from 'react-native';
import { useTheme } from '../ThemeContext';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { supabase } from '../supabaseClient';

const EditProfileScreen: React.FC<{ onSave: (name: string, email: string, avatarUrl?: string) => void; name: string; email: string; avatarUrl?: string; onCancel: () => void }> = ({ onSave, name: initialName, email: initialEmail, avatarUrl: initialAvatarUrl, onCancel }) => {
  const { theme } = useTheme();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl || null);
  const [uploading, setUploading] = useState(false);

  const handlePickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow access to your media library.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets || !result.assets[0]?.uri) return;
    setUploading(true);
    try {
      const uri = result.assets[0].uri;
      const fileName = `${name.replace(/\s/g, '_')}_${Date.now()}.jpg`;
      let blob;
      if (Platform.OS === 'android' && uri.startsWith('content://')) {
        // Use expo-file-system for Android content URIs
        const fileInfo = await FileSystem.getInfoAsync(uri);
        if (!fileInfo.exists) throw new Error('File does not exist');
        const fileUri = fileInfo.uri;
        const fileString = await FileSystem.readAsStringAsync(fileUri, { encoding: FileSystem.EncodingType.Base64 });
        const byteCharacters = atob(fileString);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        blob = new Blob([byteArray], { type: 'image/jpeg' });
      } else {
        const response = await fetch(uri);
        if (!response.ok) throw new Error('Failed to fetch image from device.');
        blob = await response.blob();
      }
      const { data, error } = await supabase.storage.from('avatars').upload(fileName, blob, {
        cacheControl: '3600',
        upsert: true,
        contentType: blob.type,
      });
      if (error) throw error;
      const { publicUrl } = supabase.storage.from('avatars').getPublicUrl(fileName).data;
      setAvatarUrl(publicUrl);
      Alert.alert('Success', 'Avatar updated!');
    } catch (e) {
      console.error('Avatar upload error:', e);
      let message = 'Could not upload avatar.';
      if (typeof e === 'object' && e && 'message' in e) message = (e as any).message;
      Alert.alert('Upload failed', message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.overlay}>
      <View style={[styles.card, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <Text style={[styles.header, { color: theme.primary }]}>Edit Profile</Text>
        {/* Avatar preview and upload */}
        <TouchableOpacity onPress={handlePickAvatar} style={{ alignItems: 'center', marginBottom: 18 }}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={{ width: 80, height: 80, borderRadius: 40, marginBottom: 6, borderWidth: 2, borderColor: theme.primary }} />
          ) : (
            <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#e0e0e0', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
              <Text style={{ color: '#888', fontSize: 32 }}>+</Text>
            </View>
          )}
          <Text style={{ color: theme.primary, fontSize: 15, textDecorationLine: 'underline' }}>{uploading ? 'Uploading...' : 'Change Avatar'}</Text>
        </TouchableOpacity>
        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          value={name}
          onChangeText={setName}
          placeholder="Name"
          placeholderTextColor={theme.text + '99'}
        />
        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={theme.text + '99'}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <View style={styles.buttonRow}>
          <TouchableOpacity style={[styles.button, { backgroundColor: theme.primary }]} onPress={() => onSave(name, email, avatarUrl || undefined)} disabled={uploading}>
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

export default EditProfileScreen;
