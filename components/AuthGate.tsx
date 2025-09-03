// ==========================
// File: components/AuthGate.tsx (recommended)
// Purpose: Gate the app so unauthenticated users are redirected to /login,
//          while allowing routes inside /(auth) to pass through.
// Usage: Wrap your root layout with <AuthGate> … </AuthGate>
// ==========================
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { getSession } from '../lib/auth';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [checking, setChecking] = useState(true);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    (async () => {
      // Allow /(auth) routes (e.g., /(auth)/login) without gating
      const inAuthGroup = segments[0] === '(auth)';
      if (inAuthGroup) {
        setChecking(false);
        return;
      }

      // For all other routes, require a valid session
      const session = await getSession();
      if (!session) {
        router.replace('/(auth)/login');
      }
      setChecking(false);
    })();
  }, [segments]);

  if (checking) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return <>{children}</>;
}