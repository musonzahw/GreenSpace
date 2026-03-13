
import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useTheme } from '../ThemeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const ForumPostsScreen = ({ route }: any) => {
  const { posts } = route.params;
  const { theme } = useTheme();
  const navigation = useNavigation<any>();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}> 
      <View style={[styles.header, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <TouchableOpacity style={[styles.backButton, { backgroundColor: theme.background }]} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>My Forum Posts</Text>
      </View>
      <FlatList
        data={posts}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.postCard, { backgroundColor: theme.card, shadowColor: theme.primary }]}
            onPress={() => navigation.navigate('Forum', { postId: item.id })}
          >
            <Text style={[styles.title, { color: theme.primary }]}>{item.message}</Text>
            <Text style={[styles.timestamp, { color: theme.text }]}>{new Date(item.created_at).toLocaleString()}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={{ color: '#888', textAlign: 'center', marginTop: 32 }}>No posts yet.</Text>}
        contentContainerStyle={{ paddingBottom: 32, backgroundColor: theme.background }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 0, backgroundColor: '#f8fff8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, elevation: 2, marginBottom: 8 },
  backButton: { borderRadius: 20, padding: 4, marginRight: 8, elevation: 2 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', flex: 1, textAlign: 'center', marginRight: 32 },
  postCard: { borderRadius: 18, padding: 18, marginHorizontal: 16, marginBottom: 14, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 },
  title: { fontSize: 16, fontWeight: 'bold', marginBottom: 6 },
  timestamp: { fontSize: 13 },
});

export default ForumPostsScreen;
