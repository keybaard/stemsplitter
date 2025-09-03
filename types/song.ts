export interface ProcessedSong {
  id: string;
  title: string;
  duration: number;
  vocalsUri: string;
  drumsUri: string;
  bassUri: string;
  karaokeUri: string;
  processedDate: string;
  localPaths?: Record<string, string>; // Add this for local file paths
}

export interface UserAccount {
  id: string;
  email: string;
  isPremium: boolean;
  dailyUsage: number;
  lastUsageReset: string;
}

export interface AppSettings {
  outputFormat: 'mp3' | 'wav';
  bitrate: '128' | '192' | '320';
  defaultSaveLocation: string;
}