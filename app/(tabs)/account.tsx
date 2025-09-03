// /Users/bardkristiankylland/Documents/CODING/StemSplitter/app/(tabs)/account.tsx
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, Crown, Settings, CircleHelp as HelpCircle, Shield, ChevronRight } from 'lucide-react-native';
import { sendOtpToEmail, verifyEmailOtp, getSession } from '@/lib/auth';

// --- Email OTP Block ---

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

const RESEND_COOLDOWN_SEC = 60;

export function EmailOtpBlock({ onSignedIn }: { onSignedIn?: () => void }) {
  const [step, setStep] = useState<'email'|'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!cooldown) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [cooldown]);

  const canSend   = useMemo(() => isValidEmail(email) && !loading && cooldown === 0, [email, loading, cooldown]);
  const canVerify = useMemo(() => code.trim().length === 6 && !loading, [code, loading]);

  async function onSendCode() {
    setErrorMsg(null);
    if (!isValidEmail(email)) { setErrorMsg('Please enter a valid email address.'); return; }
    try {
      setLoading(true);
      await sendOtpToEmail(email.trim());
      setStep('code');
      setCooldown(RESEND_COOLDOWN_SEC);
      Alert.alert('Code sent', 'Check your inbox for the 6-digit code.');
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Failed to send code. Check your email settings and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function onVerify() {
    setErrorMsg(null);
    if (code.trim().length !== 6) { setErrorMsg('Enter the 6-digit code.'); return; }
    try {
      setLoading(true);
      await verifyEmailOtp(email.trim(), code.trim());
      const s = await getSession();
      if (s) {
        Alert.alert('Signed in', 'You are now signed in.');
        onSignedIn?.(); // let parent refresh usage/subscription
      } else {
        setErrorMsg('Could not establish a session. Please try again.');
      }
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Invalid or expired code. Please request a new one.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={otpStyles.block}>
      <Text style={otpStyles.title}>Sign in</Text>
      <Text style={otpStyles.subtitle}>Use a one-time code sent to your email.</Text>

      {step === 'email' ? (
        <>
          <Text style={otpStyles.label}>Email</Text>
          <TextInput
            style={otpStyles.input}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          {errorMsg ? <Text style={otpStyles.error}>{errorMsg}</Text> : null}

          <Pressable style={[otpStyles.button, !canSend && otpStyles.buttonDisabled]} onPress={onSendCode} disabled={!canSend}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={otpStyles.buttonText}>Send code</Text>}
          </Pressable>
        </>
      ) : (
        <>
          <Text style={otpStyles.label}>Enter 6-digit code</Text>
          <TextInput
            style={[otpStyles.input, { letterSpacing: 4, textAlign: 'center' }]}
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
            value={code}
            onChangeText={setCode}
          />
          {errorMsg ? <Text style={otpStyles.error}>{errorMsg}</Text> : null}

          <Pressable style={[otpStyles.button, !canVerify && otpStyles.buttonDisabled]} onPress={onVerify} disabled={!canVerify}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={otpStyles.buttonText}>Verify & sign in</Text>}
          </Pressable>

          <Pressable style={otpStyles.linkButton} onPress={onSendCode} disabled={loading || cooldown > 0}>
            <Text style={[otpStyles.linkText, (loading || cooldown > 0) && { opacity: 0.5 }]}>
              Resend code {cooldown > 0 ? `(${cooldown}s)` : ''}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const otpStyles = StyleSheet.create({
  block:    { gap: 12 },
  title:    { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 13, opacity: 0.7 },
  label:    { fontSize: 13, opacity: 0.7 },
  input: {
    borderWidth: 1, borderColor: '#e5e5e5', borderRadius: 12, padding: 12, fontSize: 16, backgroundColor: '#fcfcfc',
  },
  button: {
    height: 48, borderRadius: 12, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  linkButton: { paddingVertical: 6, alignItems: 'center' },
  linkText: { fontSize: 14, textDecorationLine: 'underline', color: '#111827' },
  error: { color: '#b00020', fontSize: 13, marginTop: -4 },
});

// --- End Email OTP Block ---

export default function AccountScreen() {
  const router = useRouter();
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [dailyUsage, setDailyUsage] = useState(0);

  // Called after successful OTP sign-in
  const handleSignedIn = async () => {
    setIsSignedIn(true);
    // Optionally, fetch user info, premium status, and usage here
    // For demo, just set dummy values
    setIsPremium(false);
    setDailyUsage(0);
  };

  const handleUpgradeToPremium = () => {
    Alert.alert(
      'Go Premium',
      'Unlock unlimited processing and higher quality exports for $4.99/month.',
      [
        { text: 'Maybe Later', style: 'cancel' },
        { 
          text: 'Subscribe', 
          onPress: () => {
            setIsPremium(true);
            Alert.alert('Welcome to Premium!', 'You now have unlimited access.');
          }
        },
      ]
    );
  };

  const handleSettings = () => {
    Alert.alert('Settings', 'Settings screen would open here.');
  };

  const handleHelp = () => {
    Alert.alert('Help & Support', 'Support@karaokeremix.com\n\nFAQ and help articles would be available here.');
  };

  const handlePrivacy = () => {
    Alert.alert('Privacy', 'Privacy policy and data handling information would be displayed here.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Account</Text>
        </View>

        {!isSignedIn ? (
          <View style={styles.signInSection}>
            <View style={styles.signInCard}>
              <User color="#8E8E93" size={48} />
              <Text style={styles.signInTitle}>Sign In Required</Text>
              <Text style={styles.signInSubtitle}>
                Sign in to sync your songs across devices and access your full processing history.
              </Text>
              <EmailOtpBlock onSignedIn={handleSignedIn} />
            </View>
          </View>
        ) : (
          <View style={styles.userSection}>
            <View style={styles.userCard}>
              <View style={styles.userInfo}>
                <View style={styles.avatar}>
                  <User color="#FFFFFF" size={24} />
                </View>
                <View>
                  <Text style={styles.userName}>John Doe</Text>
                  <Text style={styles.userEmail}>john@example.com</Text>
                </View>
              </View>
              
              {isPremium ? (
                <View style={styles.premiumBadge}>
                  <Crown color="#FFD700" size={16} />
                  <Text style={styles.premiumText}>Premium</Text>
                </View>
              ) : (
                <TouchableOpacity style={styles.upgradeButton} onPress={handleUpgradeToPremium}>
                  <Crown color="#FF9500" size={16} />
                  <Text style={styles.upgradeText}>Go Premium</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.usageCard}>
              <Text style={styles.usageTitle}>Today's Usage</Text>
              <View style={styles.usageBar}>
                <View 
                  style={[
                    styles.usageProgress, 
                    { width: isPremium ? '20%' : `${(dailyUsage / 1) * 100}%` }
                  ]} 
                />
              </View>
              <Text style={styles.usageText}>
                {isPremium ? 'Unlimited processing' : `${dailyUsage}/1 songs processed`}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem} onPress={handleSettings}>
            <View style={styles.menuItemLeft}>
              <Settings color="#8E8E93" size={24} />
              <Text style={styles.menuItemText}>Settings</Text>
            </View>
            <ChevronRight color="#C7C7CC" size={20} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleHelp}>
            <View style={styles.menuItemLeft}>
              <HelpCircle color="#8E8E93" size={24} />
              <Text style={styles.menuItemText}>Help & Support</Text>
            </View>
            <ChevronRight color="#C7C7CC" size={20} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handlePrivacy}>
            <View style={styles.menuItemLeft}>
              <Shield color="#8E8E93" size={24} />
              <Text style={styles.menuItemText}>Privacy</Text>
            </View>
            <ChevronRight color="#C7C7CC" size={20} />
          </TouchableOpacity>
        </View>

        {!isPremium && isSignedIn && (
          <View style={styles.promoSection}>
            <TouchableOpacity style={styles.promoCard} onPress={handleUpgradeToPremium}>
              <Crown color="#FFD700" size={32} />
              <Text style={styles.promoTitle}>Upgrade to Premium</Text>
              <Text style={styles.promoSubtitle}>
                Unlimited processing, higher quality exports, and priority support.
              </Text>
              <View style={styles.promoPrice}>
                <Text style={styles.promoPriceText}>$4.99/month</Text>
              </View>
            </TouchableOpacity>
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
    paddingBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  signInSection: {
    padding: 24,
    paddingTop: 0,
  },
  signInCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  signInTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1C1C1E',
    marginTop: 16,
    marginBottom: 8,
  },
  signInSubtitle: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  userSection: {
    padding: 24,
    paddingTop: 0,
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  userEmail: {
    fontSize: 14,
    color: '#8E8E93',
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  premiumText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF9500',
    marginLeft: 4,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  upgradeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF9500',
    marginLeft: 4,
  },
  usageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  usageTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  usageBar: {
    height: 6,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    marginBottom: 8,
  },
  usageProgress: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  usageText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  menuSection: {
    padding: 24,
    paddingTop: 8,
  },
  menuItem: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuItemText: {
    fontSize: 16,
    color: '#1C1C1E',
    marginLeft: 16,
  },
  promoSection: {
    padding: 24,
    paddingTop: 0,
  },
  promoCard: {
    backgroundColor: '#007AFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  promoTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 12,
    marginBottom: 8,
  },
  promoSubtitle: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 22,
    opacity: 0.9,
    marginBottom: 16,
  },
  promoPrice: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  promoPriceText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
});