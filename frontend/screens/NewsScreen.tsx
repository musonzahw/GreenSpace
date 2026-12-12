import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, ActivityIndicator, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { sharedStyles } from '../sharedStyles';
import FloatingThemeToggle from '../FloatingThemeToggle';
import { useTheme } from '../ThemeContext';
import LottieView from 'lottie-react-native';
import { RootStackParamList } from '../navigationTypes';

const NewsScreen: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const [news, setNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchNews() {
      setLoading(true);
      setError('');
      try {
        // Broader query, no post-fetch filtering
        const response = await fetch('https://newsapi.org/v2/everything?q=environment%20OR%20climate&sortBy=publishedAt&language=en&pageSize=15&apiKey=a4bc718512c04896bb3572ad486e47dd');
        const json = await response.json();
        if (json.status === 'ok') {
          setNews(json.articles);
        } else {
          setError('Failed to load news.');
        }
      } catch (e) {
        setError('Failed to load news.');
      }
      setLoading(false);
    }
    fetchNews();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {/* Single seamless background image for entire screen */}
      <Image
        source={require('../assets/rizza.jpg')}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', zIndex: 0 }]} 
        resizeMode="cover"
      />
      {/* Main content rendered above background */}
      {/* Solid Green Header */}
      <View style={{ backgroundColor: 'transparent', paddingTop: 48, paddingBottom: 44, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, shadowColor: theme.primary, shadowOpacity: 0.12, shadowRadius: 10, elevation: 8 }}>
        <LottieView
          source={require('../assets/news.json')}
          autoPlay
          loop
          style={{ width: 80, height: 80, backgroundColor: 'transparent', marginBottom: 8 }}
        />
        <Text style={{ fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 6 }}>News</Text>
        <Text style={{ fontSize: 16, color: '#fff', opacity: 0.85 }}>Latest environmental news</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ position: 'absolute', top: 56, left: 16, backgroundColor: '#fff', borderRadius: 20, padding: 4 }}>
          <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
        </TouchableOpacity>
        <View style={{ position: 'absolute', top: 56, right: 16 }}>
          <FloatingThemeToggle topbar />
        </View>
      </View>
      {/* Main Content Card Overlapping Header */}
      <View style={{
        backgroundColor: theme.card || '#181A20',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        padding: 0,
        marginTop: -32, // moved closer, more overlap
        marginHorizontal: 0,
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        elevation: 8,
        flex: 1,
        minHeight: 0,
      }}>
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {loading ? (
          <ActivityIndicator color={theme.primary} size={32} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={{ color: '#e53935', textAlign: 'center', marginTop: 40 }}>{error}</Text>
        ) : news.length === 0 ? (
          <Text style={{ color: '#888', textAlign: 'center', marginTop: 40 }}>No news articles found.</Text>
        ) : (
          news.map((article, idx) => (
            <View
              key={article.url || idx}
              style={[styles.card, { backgroundColor: theme.card, shadowColor: theme.primary }]}
            >
              {article.urlToImage && (
                <Image source={{ uri: article.urlToImage }} style={[styles.newsImage, { backgroundColor: theme.background }]} />
              )}
              <Text style={[styles.title, { color: theme.primary }]}>{article.title}</Text>
              <View style={styles.metaRow}>
                <Text style={[styles.source, { color: theme.primary }]}>{article.source?.name}</Text>
                <Text style={[styles.date, { color: isDark ? '#bbb' : '#888' }]}>{new Date(article.publishedAt).toLocaleDateString()}</Text>
              </View>
              <Text style={[styles.summary, { color: theme.text }]}>{article.description}</Text>
              {article.url && (
                <TouchableOpacity
                  style={styles.readMoreRow}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('WebViewScreen', { url: article.url as string })}
                >
                  <Text style={[styles.readMore, { color: theme.primary }]}>View Article</Text>
                  <MaterialCommunityIcons name="open-in-new" size={18} color={theme.primary} />
                </TouchableOpacity>
              )}
            </View>
          ))
        )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  ...sharedStyles,
  backButton: {
    borderRadius: 20,
    padding: 4,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    marginLeft: 12,
    letterSpacing: 1,
  },
  list: {
    padding: 18,
    paddingBottom: 80,
  },
  newsImage: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  source: {
    fontWeight: '600',
    fontSize: 13,
  },
  date: {
    fontSize: 13,
  },
  summary: {
    fontSize: 15,
    marginBottom: 10,
  },
  readMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  readMore: {
    fontWeight: 'bold',
    marginRight: 6,
    fontSize: 15,
  },
});

export default NewsScreen;
