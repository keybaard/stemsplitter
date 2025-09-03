// /Users/bardkristiankylland/Documents/CODING/StemSplitter/app/(tabs)/history.tsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Play, Download, Share as ShareIcon, Trash2 } from 'lucide-react-native';
import { ProcessedSong } from '@/types/song';
import { useProcessedSongs } from '@/hooks/useProcessedSongs';

export default function HistoryScreen() {
  const router = useRouter();
  const { songs, removeSong } = useProcessedSongs();

  const handlePlay = (song: ProcessedSong) => {
    // Vi sender både songId (primær) og URI/metadata (fallback).
    router.push({
      pathname: '/results',
      params: {
        songId: song.id,
        // Fallback-parametre i tilfelle store ikke er hydrert helt enda:
        vocalsUri: song.vocalsUri,
        drumsUri: song.drumsUri,
        bassUri: song.bassUri,
        karaokeUri: song.karaokeUri,
        processedDate: song.processedDate,
        songTitle: song.title,
        duration: String(song.duration ?? 0),
      },
    });
  };

  const handleSave = (song: ProcessedSong) => {
    // TODO: Implementer faktisk fil-eksport til Files-appen om ønskelig.
    Alert.alert('Saved', `${song.title} saved to your Files app!`);
  };

  const handleShare = async (song: ProcessedSong) => {
    try {
      await Share.share({
        message: `Check out this processed audio: ${song.title}`,
        title: song.title,
      });
    } catch (error) {
      Alert.alert('Share Error', 'Could not share file.');
    }
  };

  const handleDelete = (song: ProcessedSong) => {
    Alert.alert(
      'Delete Song',
      `Are you sure you want to delete "${song.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeSong(song.id),
        },
      ]
    );
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor((seconds || 0) / 60);
    const secs = (seconds || 0) % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  if (songs.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>History</Text>
        </View>
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateTitle}>No songs yet</Text>
          <Text style={styles.emptyStateSubtitle}>
            Process a song to see it here
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <Text style={styles.subtitle}>
          {songs.length} song{songs.length !== 1 ? 's' : ''}
        </Text>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {songs.map((song) => (
          <View key={song.id} style={styles.songCard}>
            <TouchableOpacity 
              style={styles.songInfo} 
              onPress={() => handlePlay(song)}
            >
              <Text style={styles.songTitle} numberOfLines={1}>
                {song.title}
              </Text>
              <View style={styles.songMeta}>
                <Text style={styles.songDuration}>
                  {formatDuration(song.duration)}
                </Text>
                <Text style={styles.songDate}>
                  {formatDate(song.processedDate)}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.songActions}>
              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => handlePlay(song)}
              >
                <Play color="#007AFF" size={20} />
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => handleSave(song)}
              >
                <Download color="#007AFF" size={20} />
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => handleShare(song)}
              >
                <ShareIcon color="#007AFF" size={20} />
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => handleDelete(song)}
              >
                <Trash2 color="#FF3B30" size={20} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    padding: 24,
    paddingBottom: 16,
    backgroundColor: '#F2F2F7',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#8E8E93',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 24,
  },
  songCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  songInfo: {
    marginBottom: 12,
  },
  songTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 6,
  },
  songMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  songDuration: {
    fontSize: 14,
    color: '#8E8E93',
  },
  songDate: {
    fontSize: 14,
    color: '#8E8E93',
  },
  songActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: '#E5E5EA',
  },
  actionButton: {
    padding: 12,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
  },
});