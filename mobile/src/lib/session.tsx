import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginEmail, normaliseLogin } from './config';
import { db, friendly, must } from './supabase';

export type SavedSociety = { id?: string; slug: string; name: string; city: string; flats?: number };
type Status = 'loading' | 'signed-out' | 'needs-password' | 'ready';

type Ctx = {
  status: Status;
  session: Session | null;
  society: SavedSociety | null;
  chooseSociety: (s: SavedSociety | null) => Promise<void>;
  signIn: (loginId: string, password: string) => Promise<void>;
  passwordSet: () => void;
  signOut: () => Promise<void>;
};

const KEY = 'tierbridge-app-society';
const SessionCtx = createContext<Ctx | null>(null);
export const useSession = () => { const c = useContext(SessionCtx); if (!c) throw new Error('No session'); return c; };

// The society part of a login's hidden email, e.g. "green-park" in 101-owner@green-park.tierbridge-login.example.com
const slugOfEmail = (email?: string | null) => (email || '').split('@')[1]?.split('.')[0] || '';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [society, setSociety] = useState<SavedSociety | null>(null);

  // Works out where to send the person: sign-in, choose a password, or into the app.
  const settle = useCallback(async (sess: Session | null, soc: SavedSociety | null) => {
    setSession(sess);
    if (!sess || !soc) { setStatus('signed-out'); return; }
    if (slugOfEmail(sess.user.email) !== soc.slug) { await db.auth.signOut(); setSession(null); setStatus('signed-out'); return; }
    try {
      const me = must(await db.from('members').select('must_change_password, active').eq('user_id', sess.user.id).maybeSingle()) as any;
      if (!me || !me.active) { await db.auth.signOut(); setSession(null); setStatus('signed-out'); return; }
      setStatus(me.must_change_password ? 'needs-password' : 'ready');
    } catch {
      // Offline at launch: let them in with what was saved; screens show their own errors.
      setStatus('ready');
    }
  }, []);

  useEffect(() => {
    (async () => {
      let soc: SavedSociety | null = null;
      try { const raw = await AsyncStorage.getItem(KEY); soc = raw ? JSON.parse(raw) : null; } catch { soc = null; }
      setSociety(soc);
      const { data } = await db.auth.getSession();
      await settle(data.session, soc);
    })();
    const { data: sub } = db.auth.onAuthStateChange((event, sess) => {
      if (event === 'SIGNED_OUT') { setSession(null); setStatus('signed-out'); }
      else if (event === 'TOKEN_REFRESHED') setSession(sess);
    });
    return () => sub.subscription.unsubscribe();
  }, [settle]);

  const chooseSociety = useCallback(async (s: SavedSociety | null) => {
    setSociety(s);
    try { if (s) await AsyncStorage.setItem(KEY, JSON.stringify(s)); else await AsyncStorage.removeItem(KEY); } catch { /* storage full */ }
  }, []);

  const signIn = useCallback(async (loginId: string, password: string) => {
    if (!society) throw new Error('Choose your society first.');
    const id = normaliseLogin(loginId);
    if (!id || !password) throw new Error('Enter your login ID and password.');
    const { data, error } = await db.auth.signInWithPassword({ email: loginEmail(society.slug, id), password });
    if (error) throw new Error(friendly(error));
    await settle(data.session, society);
  }, [society, settle]);

  const value = useMemo<Ctx>(() => ({
    status, session, society, chooseSociety, signIn,
    passwordSet: () => setStatus('ready'),
    signOut: async () => { await db.auth.signOut(); setSession(null); setStatus('signed-out'); },
  }), [status, session, society, chooseSociety, signIn]);

  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
