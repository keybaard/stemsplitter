import { useEffect } from 'react';

declare global {
  interface Window {
    frameworkReady?: () => void;
  }
}

export function useFrameworkReady() {
  useEffect(() => {
    // Fix: Use hardcoded URL instead of env var
    console.log("Supabase URL:", 'https://huygkcvmfzayxqhcounw.supabase.co');
    
    window.frameworkReady?.();
  }, []);
}