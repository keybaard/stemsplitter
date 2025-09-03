// /Users/bardkristiankylland/Documents/CODING/StemSplitter/app/(tabs)/index.tsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Upload, Music, Mic } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ProcessedSong } from '@/types/song';
import { useRecentSongs } from '@/hooks/useRecentSongs';

export default function HomeScreen() {
  const router = useRouter();
  const { recentSongs } = useRecentSongs();

  async function onImportSong() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['audio/*'],
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;

    const file = res.assets[0];
    const uri = file.uri;
    const name = file.name ?? 'audiofile';

    // 🚀 Navigate to processing and pass the file right away
    router.push(`/processing?uri=${encodeURIComponent(uri)}&name=${encodeURIComponent(name)}`);
  }

  const handleRecentSongPress = (song: ProcessedSong) => {
    router.push({
      pathname: '/results',
      params: {
        songTitle: song.title,
        duration: song.duration.toString(),
        karaokeUri: song.karaokeUri,
        vocalsUri: song.vocalsUri,
        processedDate: song.processedDate,
      },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Karaoke Remix</Text>
          <Text style={styles.subtitle}>
            Transform any song into karaoke tracks
          </Text>
        </View>

        <TouchableOpacity
          style={styles.importButton}
          onPress={onImportSong}
        >
          <Upload color="#FFFFFF" size={24} />
          <Text style={styles.importButtonText}>
            Import Song
          </Text>
        </TouchableOpacity>

        <View style={styles.featuresSection}>
          <Text style={styles.sectionTitle}>What you'll get</Text>
          
          <View style={styles.featureCard}>
            <Music color="#007AFF" size={24} />
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>Karaoke Track</Text>
              <Text style={styles.featureDescription}>
                Music without vocals for singing along
              </Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <Mic color="#007AFF" size={24} />
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>Vocals Only</Text>
              <Text style={styles.featureDescription}>
                Isolated vocals for practice and learning
              </Text>
            </View>
          </View>
        </View>

        {recentSongs.length > 0 && (
          <View style={styles.recentSection}>
            <Text style={styles.sectionTitle}>Recent</Text>
            {recentSongs.slice(0, 3).map((song) => (
              <TouchableOpacity
                key={song.id}
                style={styles.recentItem}
                onPress={() => handleRecentSongPress(song)}
              >
                <View style={styles.recentItemContent}>
                  <Text style={styles.recentItemTitle} numberOfLines={1}>
                    {song.title}
                  </Text>
                  <Text style={styles.recentItemDate}>
                    {new Date(song.processedDate).toLocaleDateString()}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 24,
    alignItems: 'center',
    marginTop: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 22,
  },
  importButton: {
    backgroundColor: '#007AFF',
    margin: 24,
    padding: 20,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  importButtonDisabled: {
    backgroundColor: '#8E8E93',
    shadowOpacity: 0,
  },
  importButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 12,
  },
  featuresSection: {
    padding: 24,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 16,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  featureText: {
    marginLeft: 16,
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 14,
    color: '#8E8E93',
    lineHeight: 20,
  },
  recentSection: {
    padding: 24,
    paddingTop: 0,
  },
  recentItem: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  recentItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recentItemTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1C1C1E',
    flex: 1,
    marginRight: 12,
  },
  recentItemDate: {
    fontSize: 14,
    color: '#8E8E93',
  },
});