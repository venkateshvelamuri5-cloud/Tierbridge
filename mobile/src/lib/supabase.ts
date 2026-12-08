import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

export const db: SupabaseClient<any, 'tb', any> = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  db: { schema: 'tb' },
  auth: {
    storage: AsyncStorage,
    storageKey: 'tierbridge-app-auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

// Refresh the sign-in only while the app is open, as Supabase recommends for mobile apps.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') db.auth.startAutoRefresh();
    else db.auth.stopAutoRefresh();
  });
}

// Public lookups (society search) never send a saved session, so a stale sign-in can't break them.
export const publicDb: SupabaseClient<any, 'tb', any> = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  db: { schema: 'tb' },
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

export function must<T>(res: { data: T; error: any }): T {
  if (res.error) throw res.error;
  return res.data;
}

export function friendly(e: any): string {
  const m: string = e?.message || String(e);
  if (/Invalid login credentials/i.test(m)) return 'That login ID or password is wrong.';
  if (/payments_check/.test(m)) return 'Enter the UTR or reference number (at least 6 characters) for UPI and bank payments.';
  if (/duplicate key/.test(m)) return 'That already exists.';
  if (/row-level security/i.test(m)) return 'You are not allowed to do that.';
  if (/JWT expired|invalid JWT|Invalid Refresh Token/i.test(m)) return 'Your sign-in has expired. Please sign in again.';
  if (/Network request failed|Failed to fetch/i.test(m)) return 'Could not reach Tierbridge. Check your internet connection and try again.';
  return m;
}
