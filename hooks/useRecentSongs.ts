import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProcessedSong } from '@/types/song';

const RECENT_SONGS_KEY = '@karaoke_recent_songs';

export function useRecentSongs() {
  const [recentSongs, setRecentSongs] = useState<ProcessedSong[]>([]);

  useEffect(() => {
    loadRecentSongs();
  }, []);

  const loadRecentSongs = async () => {
    try {
      const stored = await AsyncStorage.getItem(RECENT_SONGS_KEY);
      if (stored) {
        const songs = JSON.parse(stored);
        setRecentSongs(songs.slice(0, 3)); // Only keep 3 most recent
      }
    } catch (error) {
      console.error('Failed to load recent songs:', error);
    }
  };

  const addRecentSong = async (song: ProcessedSong) => {
    try {
      const newRecentSongs = [song, ...recentSongs.filter(s => s.id !== song.id)].slice(0, 3);
      setRecentSongs(newRecentSongs);
      await AsyncStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(newRecentSongs));
    } catch (error) {
      console.error('Failed to save recent song:', error);
    }
  };

  return {
    recentSongs,
    addRecentSong,
  };
}