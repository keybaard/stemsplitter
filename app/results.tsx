// /Users/bardkristiankylland/Documents/CODING/StemSplitter/app/results.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward,
  Volume2,
  VolumeX,
  Download,
  Share as ShareIcon 
} from 'lucide-react-native';
import { Audio } from 'expo-av';
import { getJob } from '@/lib/api';
import Slider from '@react-native-community/slider';
import { useProcessedSongs } from '@/hooks/useProcessedSongs';
import { ProcessedSong } from '@/types/song';
import * as FileSystem from 'expo-file-system';

type TrackType = 'vocals' | 'drums' | 'bass' | 'other';

interface AudioTrack {
  sound: Audio.Sound | null;
  volume: number;
  isMuted: boolean;
}

export default function ResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  // Aksepter både jobId/sangId og direkte URIs fra History som fallback
  const {
    jobId,
    songId,
    vocalsUri: vocalsUriParam,
    drumsUri: drumsUriParam,
    bassUri: bassUriParam,
    karaokeUri: karaokeUriParam,
    processedDate: processedDateParam,
    songTitle: songTitleParam,
    duration: durationParam,
  } = params as Record<string, string | undefined>;

  const { getSongById, addSong } = useProcessedSongs();

  const [jobData, setJobData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);       // ms
  const [position, setPosition] = useState(0);       // ms
  const [tracks, setTracks] = useState<Record<TrackType, AudioTrack>>({
    vocals: { sound: null, volume: 1.0, isMuted: false },
    drums: { sound: null, volume: 1.0, isMuted: false },
    bass: { sound: null, volume: 1.0, isMuted: false },
    other: { sound: null, volume: 1.0, isMuted: false },
  });

  // Fix the timeout type issue
  const positionUpdateInterval = useRef<number | null>(null);

  // Load job data when component mounts
  useEffect(() => {
    if (jobId || songId) {
      loadJobData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, songId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupAudio();
      if (positionUpdateInterval.current) {
        clearInterval(positionUpdateInterval.current);
      }
    };
  }, []);

  useEffect(() => {
    const setupAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });
      } catch (error) {
        console.error('Failed to set audio mode:', error);
      }
    };
    setupAudio();
  }, []);

  const loadJobData = async () => {
    try {
      setLoading(true);
      
      if (jobId) {
        console.log('📥 Loading from job:', jobId);
        const job = await getJob(jobId as string);
        console.log('📋 Job data received:', { 
          id: job.id, 
          status: job.status, 
          hasSignedUrls: !!job.signed_urls 
        });
        
        setJobData(job);
        
        if (job.status === 'done') {
          console.log('✅ Job is done, initializing audio tracks...');
          await initializeAudioTracks(job);
          
          // Lagre i history etter at audio er lastet
          console.log('💾 Adding song to history...');
          await addSongToHistory(job);
        } else {
          console.log('⏳ Job not done yet, status:', job.status);
        }
      } else if (songId) {
        // 1) Prøv fra history-store
        const song = await getSongById(songId as string);
        if (song) {
          const newJobData = {
            id: song.id,
            status: 'done',
            created_at: song.processedDate,
            signed_urls: {
              vocals: song.vocalsUri,
              drums:  song.drumsUri || song.vocalsUri,
              bass:   song.bassUri  || song.vocalsUri,
              other:  song.karaokeUri
            },
            localPaths: song.localPaths
          };
          setJobData(newJobData);
          await initializeAudioTracks(newJobData);
          return;
        }

        // 2) Fallback: bruk rute-parametere (file://) sendt fra History
        if (vocalsUriParam || karaokeUriParam || drumsUriParam || bassUriParam) {
          const newJobData = {
            id: (songId as string) || 'history-item',
            status: 'done',
            created_at: processedDateParam || new Date().toISOString(),
            signed_urls: {
              vocals: vocalsUriParam,
              drums:  drumsUriParam || vocalsUriParam,
              bass:   bassUriParam  || vocalsUriParam,
              other:  karaokeUriParam,
            },
            localPaths: {
              vocals: vocalsUriParam,
              drums:  drumsUriParam || vocalsUriParam,
              bass:   bassUriParam  || vocalsUriParam,
              other:  karaokeUriParam,
            },
            title: songTitleParam,
            durationSeconds: durationParam ? Number(durationParam) : 0,
          };
          setJobData(newJobData);
          await initializeAudioTracks(newJobData);
          return;
        }

        // Ingen data å spille av
        Alert.alert('Error', 'Song not found in history.');
        return;
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      Alert.alert('Error', 'Failed to load audio data.');
    } finally {
      setLoading(false);
    }
  };

  const initializeAudioTracks = async (job: any, existingSong?: ProcessedSong) => {
    try {
      const newTracks = { ...tracks };
      
      // Preferer lokale paths hvis finnes, ellers signed urls
      const audioUrls = job.localPaths || job.signed_urls || {};
      
      for (const [trackName, url] of Object.entries(audioUrls)) {
        if (trackName in tracks && url) {
          console.log(` Loading ${trackName} from: ${url}`);
          
          const { sound } = await Audio.Sound.createAsync(
            { uri: url as string },
            { shouldPlay: false, volume: tracks[trackName as TrackType].volume }
          );
          
          newTracks[trackName as TrackType] = {
            ...newTracks[trackName as TrackType],
            sound
          };

          // Prøv å hente varighet fra første spor (helst vocals)
          if (trackName === 'vocals') {
            const status = await sound.getStatusAsync();
            if (status.isLoaded && status.durationMillis) {
              setDuration(status.durationMillis);
            }
          }
        }
      }
      
      setTracks(newTracks);
      console.log('✅ Audio tracks initialized successfully');

      // Fallback: hvis duration fortsatt 0, prøv hvilket som helst spor
      if (duration === 0) {
        for (const track of Object.values(newTracks)) {
          if (track.sound) {
            try {
              const status = await track.sound.getStatusAsync();
              if (status.isLoaded && status.durationMillis) {
                setDuration(status.durationMillis);
                console.log(' Duration set to:', status.durationMillis);
                break;
              }
            } catch (error) {
              console.error('Failed to get track status:', error);
            }
          }
        }
      }
    } catch (error) {
      console.error('❌ Failed to initialize audio tracks:', error);
      // ikke kast videre
    }
  };

  const cleanupAudio = async () => {
    for (const track of Object.values(tracks)) {
      if (track.sound) {
        await track.sound.unloadAsync();
      }
    }
  };

  const handlePlayPause = async () => {
    try {
      if (isPlaying) {
        // Pause all tracks
        for (const track of Object.values(tracks)) {
          if (track.sound) {
            await track.sound.pauseAsync();
          }
        }
        setIsPlaying(false);
        if (positionUpdateInterval.current) {
          clearInterval(positionUpdateInterval.current);
        }
      } else {
        // Play all tracks
        for (const track of Object.values(tracks)) {
          if (track.sound) {
            await track.sound.playAsync();
          }
        }
        setIsPlaying(true);
        
        // Start position updates
        positionUpdateInterval.current = setInterval(async () => {
          const firstTrack =
            tracks.vocals.sound ||
            tracks.other.sound ||
            tracks.drums.sound ||
            tracks.bass.sound;
          if (firstTrack) {
            const status = await firstTrack.getStatusAsync();
            if (status.isLoaded) {
              setPosition(status.positionMillis || 0);
            }
          }
        }, 100) as unknown as number;
      }
    } catch (error) {
      console.error('Playback error:', error);
      Alert.alert('Playback Error', 'Could not control playback.');
    }
  };

  const seekTo = async (newPosition: number) => {
    try {
      for (const track of Object.values(tracks)) {
        if (track.sound) {
          await track.sound.setPositionAsync(newPosition);
        }
      }
      setPosition(newPosition);
    } catch (error) {
      console.error('Seek error:', error);
    }
  };

  const skipTime = async (seconds: number) => {
    const newPosition = Math.max(0, Math.min(duration, position + (seconds * 1000)));
    await seekTo(newPosition);
  };

  const updateTrackVolume = async (trackName: TrackType, volume: number) => {
    try {
      const newTracks = { ...tracks };
      newTracks[trackName] = { ...newTracks[trackName], volume };
      
      if (newTracks[trackName].sound) {
        await newTracks[trackName].sound!.setVolumeAsync(volume);
      }
      
      setTracks(newTracks);
    } catch (error) {
      console.error('Volume update error:', error);
    }
  };

  const toggleTrackMute = async (trackName: TrackType) => {
    try {
      const newTracks = { ...tracks };
      const track = newTracks[trackName];
      track.isMuted = !track.isMuted;
      
      if (track.sound) {
        await track.sound.setVolumeAsync(track.isMuted ? 0 : track.volume);
      }
      
      setTracks(newTracks);
    } catch (error) {
      console.error('Mute toggle error:', error);
    }
  };

  const formatTime = (millis: number) => {
    const seconds = Math.floor(millis / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const downloadAndStoreAudio = async (job: any) => {
    try {
      const localPaths: Record<string, string> = {};
      
      for (const [stemName, url] of Object.entries(job.signed_urls || {})) {
        if (url) {
          const ext = (url as string).split('?')[0].split('.').pop() || 'mp3';
          const fileName = `${job.id}_${stemName}.${ext}`;
          const localUri = `${FileSystem.documentDirectory}audio/${fileName}`;
          
          // Create audio directory if it doesn't exist
          const audioDir = `${FileSystem.documentDirectory}audio`;
          const dirInfo = await FileSystem.getInfoAsync(audioDir);
          if (!dirInfo.exists) {
            await FileSystem.makeDirectoryAsync(audioDir, { intermediates: true });
          }
          
          // Download the file
          console.log(` Downloading ${stemName}...`);
          await FileSystem.downloadAsync(url as string, localUri);
          localPaths[stemName] = localUri;
          console.log(`✅ ${stemName} downloaded to: ${localUri}`);
        }
      }
      
      return localPaths;
    } catch (error) {
      console.error('❌ Failed to download audio files:', error);
      throw error;
    }
  };

  const addSongToHistory = async (job: any) => {
    try {
      console.log('🚀 Starting download process for job:', job.id);
      console.log(' Signed URLs:', job.signed_urls);
      
      // Download files to local storage first
      const localPaths = await downloadAndStoreAudio(job);
      console.log('📱 Local paths saved:', localPaths);
      
      const songData: ProcessedSong = {
        id: job.id,
        title: `Processed Audio - ${new Date(job.created_at).toLocaleDateString()}`,
        duration: duration ? Math.round(duration / 1000) : 0, // history viser sekunder
        vocalsUri: localPaths.vocals || '',
        drumsUri: localPaths.drums || '',
        bassUri: localPaths.bass || '',
        karaokeUri: localPaths.other || '',
        processedDate: job.created_at,
        localPaths: localPaths,
      };
      
      console.log('💾 Saving song data to history:', songData);
      await addSong(songData);
      console.log('✅ Song successfully added to history!');
    } catch (error) {
      console.error('❌ Failed to add song to history:', error);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={24} color="#000" />
          </TouchableOpacity>
          <Text style={styles.title}>Loading...</Text>
        </View>
        <View style={styles.loadingContainer}>
          <Text>Loading processed audio...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!jobData || jobData.status !== 'done') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={24} color="#000" />
          </TouchableOpacity>
          <Text style={styles.title}>Processing...</Text>
        </View>
        <View style={styles.loadingContainer}>
          <Text>Audio is still being processed. Please wait...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.title}>Audio Mixer</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Main Playback Controls */}
        <View style={styles.playbackSection}>
          <View style={styles.progressContainer}>
            <Text style={styles.timeText}>{formatTime(position)}</Text>
            <Slider
              style={styles.progressSlider}
              minimumValue={0}
              maximumValue={duration}
              value={position}
              onSlidingComplete={seekTo}
              minimumTrackTintColor="#4C8BF5"
              maximumTrackTintColor="#E0E0E0"
            />
            <Text style={styles.timeText}>{formatTime(duration)}</Text>
          </View>

          <View style={styles.controls}>
            <TouchableOpacity style={styles.skipButton} onPress={() => skipTime(-10)}>
              <SkipBack size={24} color="#4C8BF5" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.playButton} onPress={handlePlayPause}>
              {isPlaying ? <Pause size={32} color="#fff" /> : <Play size={32} color="#fff" />}
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.skipButton} onPress={() => skipTime(10)}>
              <SkipForward size={24} color="#4C8BF5" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Track Volume Controls */}
        <View style={styles.tracksSection}>
          <Text style={styles.sectionTitle}>Track Mix</Text>
          
          {Object.entries(tracks).map(([trackName, track]) => (
            <View key={trackName} style={styles.trackRow}>
              <View style={styles.trackInfo}>
                <Text style={styles.trackName}>{trackName.charAt(0).toUpperCase() + trackName.slice(1)}</Text>
                <TouchableOpacity 
                  style={styles.muteButton} 
                  onPress={() => toggleTrackMute(trackName as TrackType)}
                >
                  {track.isMuted ? <VolumeX size={16} color="#FF6B6B" /> : <Volume2 size={16} color="#4C8BF5" />}
                </TouchableOpacity>
              </View>
              
              <View style={styles.volumeControl}>
                <Slider
                  style={styles.volumeSlider}
                  minimumValue={0}
                  maximumValue={1}
                  value={track.volume}
                  onValueChange={(value: number) => updateTrackVolume(trackName as TrackType, value)}
                  minimumTrackTintColor="#4C8BF5"
                  maximumTrackTintColor="#E0E0E0"
                />
                <Text style={styles.volumeText}>{Math.round(track.volume * 100)}%</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.actionButton}>
            <Download size={20} color="#4C8BF5" />
            <Text style={styles.actionText}>Download Mix</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionButton}>
            <ShareIcon size={20} color="#4C8BF5" />
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: '#eee' 
  },
  backButton: { marginRight: 16 },
  title: { fontSize: 20, fontWeight: '600' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { flex: 1 },
  
  // Playback Section
  playbackSection: { padding: 20, backgroundColor: '#f8f9fa' },
  progressContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 20 
  },
  timeText: { fontSize: 12, color: '#666', width: 40 },
  progressSlider: { flex: 1, marginHorizontal: 10 },
  controls: { 
    flexDirection: 'row', 
    justifyContent: 'center', 
    alignItems: 'center', 
    gap: 20 
  },
  skipButton: { padding: 10 },
  playButton: { 
    width: 60, 
    height: 60, 
    borderRadius: 30, 
    backgroundColor: '#4C8BF5', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  
  // Tracks Section
  tracksSection: { padding: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 20 },
  trackRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 20,
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 10
  },
  trackInfo: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    width: 80 
  },
  trackName: { fontSize: 14, fontWeight: '500', marginRight: 8 },
  muteButton: { padding: 4 },
  volumeControl: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginLeft: 20 
  },
  volumeSlider: { flex: 1, marginRight: 15 },
  volumeText: { fontSize: 12, color: '#666', width: 35 },
  
  // Actions
  actions: { 
    flexDirection: 'row', 
    justifyContent: 'space-around', 
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#eee'
  },
  actionButton: { alignItems: 'center', gap: 8 },
  actionText: { color: '#4C8BF5', fontSize: 14 },
});