// /Users/bardkristiankylland/Documents/CODING/StemSplitter/app/processing.tsx

import { useEffect, useRef, useState } from 'react';
import { View, Text, Button, Alert, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';

import { createJob, getJob, startProcessing } from '../lib/api';
import { uploadToSignedUrl } from '../lib/upload';

/** Guess mime type from filename */
function guessMimeType(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.flac')) return 'audio/flac';
  return 'application/octet-stream';
}

export default function ProcessingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ uri?: string }>();

  const [localUri, setLocalUri] = useState<string | null>(params.uri ?? null);
  const [filename, setFilename] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle'|'queued'|'uploaded'|'processing'|'done'|'error'>('idle');
  const pollRef = useRef<number | null>(null);

  // Clean up poller on unmount
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  async function pickFile() {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['audio/*'], multiple: false });
      if (res.canceled) return;
      const file = res.assets[0];
      setLocalUri(file.uri);
      setFilename(file.name ?? 'audiofile');
    } catch (e: any) {
      console.error(e);
      Alert.alert('File picker error', e?.message ?? 'Could not pick a file.');
    }
  }

  async function startJobFlow() {
    try {
      if (!localUri) {
        Alert.alert('No file', 'Please pick an audio file first.');
        return;
      }

      const name = filename ?? localUri.split('/').pop() ?? 'audiofile';
      const mimeType = guessMimeType(name);

      // 1) Create job in backend
      const job = await createJob({
        filename: name,
        mimeType,
        model: 'uvr-mdx',
        stems: ['vocals', 'drums', 'bass', 'other'],
      });
      setJobId(job.jobId);
      setStatus('queued');

      // 2) Upload original audio via signed upload token
      await uploadToSignedUrl(job.bucket, job.objectKey, job.uploadToken, localUri, mimeType, (pct) => setUploadPct(pct));
      setStatus('uploaded');

      // 3) Tell backend to start AI processing (Replicate/worker)
      await startProcessing(job.jobId);
      setStatus('processing');

      // 4) Poll job status until done/error
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        try {
          const j = await getJob(job.jobId);
          setStatus(j.status);
          if (typeof j.progress === 'number') setUploadPct(j.progress);

          if (j.status === 'done') {
            clearInterval(pollRef.current!);
            console.log('🎉 Job completed, redirecting to results...');
            router.replace(`/results?jobId=${job.jobId}`);
          }
          if (j.status === 'error') {
            clearInterval(pollRef.current!);
            Alert.alert('Processing error', 'The job failed to process. Please try another file.');
          }
        } catch (e) {
          console.error(e);
        }
      }, 3000);
    } catch (e: any) {
      console.error(e);
      Alert.alert('Upload/Job error', e?.message ?? 'Something went wrong while creating or uploading the job.');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Process Audio</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Selected file</Text>
        <Text style={styles.value}>{localUri ? (filename ?? localUri.split('/').pop()) : 'None'}</Text>

        {!localUri && <Button title="Pick audio file" onPress={pickFile} />}
        {localUri && <Button title="Start processing" onPress={startJobFlow} />}
      </View>

      {status !== 'idle' && (
        <View style={styles.card}>
          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>
            {status === 'queued' && 'Queued'}
            {status === 'uploaded' && 'Uploaded (waiting for processing)'}
            {status === 'processing' && 'Processing…'}
            {status === 'done' && 'Done'}
            {status === 'error' && 'Error'}
          </Text>

          <View style={styles.progressWrap}>
            <View
              style={[
                styles.progressBar,
                { width: `${Math.max(uploadPct, status === 'processing' ? 10 : uploadPct)}%` },
              ]}
            />
          </View>

          {(status === 'processing') && (
            <View style={{ marginTop: 8, alignItems: 'center' }}>
              <ActivityIndicator />
              <Text style={{ marginTop: 6, opacity: 0.7 }}>Checking job status…</Text>
            </View>
          )}

          {jobId && <Text style={styles.jobId}>Job ID: {jobId}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 16 },
  title: { fontSize: 22, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 10 },
  label: { fontSize: 14, opacity: 0.7 },
  value: { fontSize: 16 },
  progressWrap: { height: 12, backgroundColor: '#eee', borderRadius: 8, overflow: 'hidden', marginTop: 6 },
  progressBar: { height: '100%', backgroundColor: '#4C8BF5' },
  jobId: { marginTop: 8, fontSize: 12, opacity: 0.6 },
});