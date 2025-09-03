// lib/api.ts
import Constants from 'expo-constants';
import { supabase } from './supabase';

const extra = (Constants.expoConfig?.extra ?? {}) as any;
const API_BASE: string = extra.EXPO_PUBLIC_API_BASE_URL || '';

if (!API_BASE) {
  console.warn('API_BASE_URL is not set in app.json -> extra');
}

export type CreateJobParams = {
  filename: string;
  mimeType: string;
  model?: string;
  stems?: string[];
};

export type CreateJobResponse = {
  jobId: string;
  bucket: string;
  objectKey: string;
  signedUrlPath: string;
  uploadToken: string;
  expectedContentType: string;
};
console.log('API_BASE', API_BASE, '→ calling', '/create_job'); // eller /process_job, /get_job


export async function createJob(params: CreateJobParams) {
  try {
    // Wait a bit for Supabase to be ready
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const session = (await supabase.auth.getSession()).data.session;
    if (!session) throw new Error('Not authenticated');

    const res = await fetch(`${API_BASE}/create_job`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error('API Error:', res.status, errorText);
      throw new Error(`API Error ${res.status}: ${errorText}`);
    }
    
    return (await res.json()) as CreateJobResponse;
  } catch (error) {
    console.error('createJob error:', error);
    throw error;
  }
}

export type JobRecord = {
  id: string;
  status: string;
  progress: number;
  result?: any;
  signed_urls?: Record<string, string>;
};

export async function getJob(jobId: string) {
  try {
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const session = (await supabase.auth.getSession()).data.session;
    if (!session) throw new Error('Not authenticated');

    const res = await fetch(`${API_BASE}/get_job?id=${jobId}`, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error('API Error:', res.status, errorText);
      throw new Error(`API Error ${res.status}: ${errorText}`);
    }

    return (await res.json()) as JobRecord;
  } catch (error) {
    console.error('getJob error:', error);
    throw error;
  }
}

export async function startProcessing(jobId: string, modelVersion?: string) {
  try {
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const session = (await supabase.auth.getSession()).data.session;
    if (!session) throw new Error('Not authenticated');

    const res = await fetch(`${API_BASE}/process_job`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ jobId, modelVersion }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error('API Error:', res.status, errorText);
      throw new Error(`API Error ${res.status}: ${errorText}`);
    }

    return await res.json();
  } catch (error) {
    console.error('startProcessing error:', error);
    throw error;
  }
}