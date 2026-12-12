// This screen shows all the comments you've made in the forum. You can tap on any comment to view the related post, or report a comment if needed.
import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useTheme } from '../ThemeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const ForumCommentsScreen = ({ route }: any) => {
  const { comments } = route.params;
  const { theme } = useTheme();
  const navigation = useNavigation<any>();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}> 
      <View style={[styles.header, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
        <TouchableOpacity style={[styles.backButton, { backgroundColor: theme.background }]} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>My Forum Comments</Text>
      </View>
      <FlatList
        data={comments}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.commentCard, { backgroundColor: theme.card, shadowColor: theme.primary }]}
            onPress={() => navigation.navigate('Forum', { postId: item.message_id })}
          >
            <Text style={[styles.comment, { color: theme.primary }]}>{item.comment}</Text>
            <Text style={[styles.postTitle, { color: theme.text }]} numberOfLines={1}>On: {item.forum_messages?.message || 'Forum Post'}</Text>
            <Text style={[styles.timestamp, { color: theme.text }]}>{new Date(item.created_at).toLocaleString()}</Text>
            {/* Tap here if you need to report this comment. */}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}
              onPress={() => navigation.navigate('Reports', {
                prefillType: 'forum_comment',
                prefillContent: { id: item.id, username: item.username, comment: item.comment }
              })}
            >
              <MaterialCommunityIcons name="flag" size={16} color="#d32f2f" />
              <Text style={{ color: '#d32f2f', marginLeft: 2, fontSize: 12 }}>Report</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={{ color: theme.text, textAlign: 'center', marginTop: 32 }}>No comments yet.</Text>}
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 0, backgroundColor: '#f8fff8' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 18, backgroundColor: '#e8f5e9', borderBottomLeftRadius: 18, borderBottomRightRadius: 18, elevation: 2, marginBottom: 8 },
  backButton: { backgroundColor: '#fff', borderRadius: 20, padding: 4, marginRight: 8, elevation: 2 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', flex: 1, textAlign: 'center', marginRight: 32 },
  commentCard: { backgroundColor: '#fff', borderRadius: 18, padding: 18, marginHorizontal: 16, marginBottom: 14, shadowColor: '#388e3c', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 },
  comment: { fontSize: 15, fontWeight: 'bold', marginBottom: 6 },
  postTitle: { color: '#388e3c', fontSize: 13, marginBottom: 2 },
  timestamp: { color: '#888', fontSize: 13 },
});

export default ForumCommentsScreen;
