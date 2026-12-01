'use client';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

let client: SupabaseClient<any, 'tb', any> | null = null;

export function db() {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      db: { schema: 'tb' },
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tierbridge-auth' },
    });
  }
  return client;
}

// For public pages (sign-up, society search, the sign-in screen). It never sends the
// visitor's saved session, so an old or broken sign-in in this browser can't make
// public lookups fail (which used to leave the sign-up layouts empty).
let anon: SupabaseClient<any, 'tb', any> | null = null;
export function publicDb() {
  if (!anon) {
    anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      db: { schema: 'tb' },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'tierbridge-public' },
    });
  }
  return anon;
}

// Calls a public database function. If the sessionless call fails, tries once more with
// the normal client, so a problem with either one doesn't block sign-up or search.
export async function publicRpc(fn: string, args: Record<string, any> = {}): Promise<{ data: any; error: any }> {
  const first = await publicDb().rpc(fn, args).then((r) => r, (e) => ({ data: null, error: e }));
  if (!first.error) return first;
  console.error(`${fn} failed`, first.error);
  const second = await db().rpc(fn, args).then((r) => r, (e) => ({ data: null, error: e }));
  if (second.error) console.error(`${fn} failed again`, second.error);
  return second.error ? first : second;
}

// For a function that changes data: retries with the normal client only when the request
// never ran (network or API error), never after the database itself refused it.
export async function publicRpcOnce(fn: string, args: Record<string, any>): Promise<{ data: any; error: any }> {
  const first = await publicDb().rpc(fn, args).then((r) => r, (e) => ({ data: null, error: e }));
  const ranInDb = first.error?.code && !/^PGRST/.test(first.error.code);
  if (!first.error || ranInDb) return first;
  console.error(`${fn} failed`, first.error);
  const second = await db().rpc(fn, args).then((r) => r, (e) => ({ data: null, error: e }));
  return second;
}

// True when the server rejected the saved sign-in (expired, revoked or from an old key).
export const isAuthError = (e: any) => /JWT|jwt|Invalid Refresh Token|refresh_token|401|PGRST30/.test(`${e?.message || ''} ${e?.code || ''} ${e?.status || ''}`);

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
  if (/JWT expired|invalid JWT|Invalid Refresh Token/i.test(m)) return 'Your sign-in has expired. Sign out and sign in again.';
  if (/Failed to fetch/i.test(m)) return 'Could not reach the server. Check your connection and try again.';
  return m;
}
