// ==========================
// File: app/(auth)/login.tsx
// Purpose: Simple email + 6-digit OTP login screen (English strings)
// Requires: expo-router
// ==========================
import { useState } from 'react';
import { View, Text, TextInput, Button, Alert } from 'react-native';
import { sendOtpToEmail, verifyEmailOtp, getSession } from '../../lib/auth';
import { useRouter } from 'expo-router';

export default function LoginScreen() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSendCode() {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      Alert.alert('Missing email', 'Please enter your email address.');
      return;
    }
    try {
      setLoading(true);
      await sendOtpToEmail(cleanEmail);
      setStep('code');
      Alert.alert('Code sent', 'Check your email for the 6-digit code.');
    } catch (e: any) {
      console.error(e);
      Alert.alert('Failed to send code', e?.message ?? 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function onVerify() {
    const cleanEmail = email.trim();
    const token = code.trim();
    if (!token) {
      Alert.alert('Missing code', 'Please enter the 6-digit code.');
      return;
    }
    try {
      setLoading(true);
      await verifyEmailOtp(cleanEmail, token);
      const session = await getSession();
      if (session) {
        router.replace('/'); // go to your main screen/stack
      } else {
        Alert.alert('Login failed', 'Could not establish a session. Please try again.');
      }
    } catch (e: any) {
      console.error(e);
      Alert.alert('Invalid or expired code', e?.message ?? 'Please request a new code and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '600' }}>Sign in</Text>

      {step === 'email' ? (
        <>
          <Text style={{ opacity: 0.8 }}>Enter your email address to receive a one-time code.</Text>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            style={{ borderWidth: 1, padding: 10, borderRadius: 8 }}
          />
          <Button title={loading ? 'Sending…' : 'Send code'} onPress={onSendCode} disabled={loading} />
        </>
      ) : (
        <>
          <Text style={{ opacity: 0.8 }}>Enter the 6-digit code we emailed you.</Text>
          <TextInput
            keyboardType="number-pad"
            placeholder="123456"
            value={code}
            onChangeText={setCode}
            maxLength={6}
            style={{ borderWidth: 1, padding: 10, borderRadius: 8, letterSpacing: 4 }}
          />
          <Button title={loading ? 'Verifying…' : 'Verify and sign in'} onPress={onVerify} disabled={loading} />
          <View style={{ height: 8 }} />
          <Button title="Resend code" onPress={onSendCode} disabled={loading} />
        </>
      )}
    </View>
  );
}