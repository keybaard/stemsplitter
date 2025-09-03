// /Users/bardkristiankylland/Documents/CODING/StemSplitter/hooks/useProcessedSongs.ts
import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProcessedSong } from '@/types/song';

const STORAGE_KEY = 'processedSongs';

export function useProcessedSongs() {
  const [songs, setSongs] = useState<ProcessedSong[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Initial load/hydration
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          setSongs(JSON.parse(stored));
        }
      } catch (error) {
        console.error('Failed to load songs:', error);
      } finally {
        setIsHydrated(true);
      }
    })();
  }, []);

  const persist = useCallback(async (list: ProcessedSong[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      setSongs(list);
    } catch (error) {
      console.error('Failed to persist songs:', error);
    }
  }, []);

  const addSong = useCallback(async (song: ProcessedSong) => {
    try {
      const idx = songs.findIndex(s => s.id === song.id);
      const next = idx >= 0 ? [...songs.slice(0, idx), song, ...songs.slice(idx + 1)] : [...songs, song];
      await persist(next);
      console.log('Song saved to history:', song.title);
    } catch (error) {
      console.error('Failed to add song:', error);
    }
  }, [persist, songs]);

  const updateSong = useCallback(async (id: string, patch: Partial<ProcessedSong>) => {
    const idx = songs.findIndex(s => s.id === id);
    if (idx < 0) return;
    const updated: ProcessedSong = { ...songs[idx], ...patch };
    const next = [...songs.slice(0, idx), updated, ...songs.slice(idx + 1)];
    await persist(next);
  }, [persist, songs]);

  const getSongById = useCallback((id: string): ProcessedSong | null => {
    const song = songs.find(s => s.id === id);
    return song || null;
  }, [songs]);

  const removeSong = useCallback(async (id: string) => {
    try {
      const next = songs.filter(s => s.id !== id);
      await persist(next);
    } catch (error) {
      console.error('Failed to remove song:', error);
    }
  }, [persist, songs]);

  // Optional: manual reload if needed
  const loadSongs = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) setSongs(JSON.parse(stored));
      if (!isHydrated) setIsHydrated(true);
    } catch (error) {
      console.error('Failed to load songs:', error);
    }
  }, [isHydrated]);

  return {
    songs,
    addSong,
    updateSong,
    getSongById,
    removeSong,
    loadSongs,
    isHydrated,
  };
}