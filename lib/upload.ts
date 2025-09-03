// lib/upload.ts
import * as FileSystem from 'expo-file-system';
import { supabase } from './supabase';

// If you get "atob is not a function", run:
//   npm i base-64
// and uncomment the next line, then replace globalThis.atob with atob below.
// import { decode as atob } from 'base-64';

function base64ToUint8Array(base64: string) {
  const binary = globalThis.atob(base64); // or: atob(base64)
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Upload a local file (Expo) to Supabase Storage using a signed upload token.
 */
export async function uploadToSignedUrl(
  bucket: string,
  objectKey: string,
  token: string,
  localUri: string,
  mimeType: string,
  onProgress?: (pct: number) => void
) {
  // Read the file as base64 (works across platforms with Expo)
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const bytes = base64ToUint8Array(base64);

  const { data, error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(objectKey, token, bytes, {
      contentType: mimeType,
      upsert: true,
    });

  if (error) throw error;
  if (onProgress) onProgress(100);
  return data;
}