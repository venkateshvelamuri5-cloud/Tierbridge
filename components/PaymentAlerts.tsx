'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSociety } from '@/lib/society';
import { db, friendly, must } from '@/lib/supabase';
import { VAPID_PUBLIC_KEY } from '@/lib/config';
import { detect } from './InstallApp';
import { Badge, useToast } from './ui';

/* Payment alerts: an admin opts in on this phone, and gets a notification the
   moment a resident marks a payment. Tapping it opens that payment to verify. */

type State = 'checking' | 'unsupported' | 'ios-browser' | 'blocked' | 'off' | 'on';

const keyBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (!existing) await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}

export function usePaymentAlerts() {
  const s = useSociety();
  const toast = useToast();
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);
  const sid = s.society.id;

  const check = useCallback(async () => {
    if (!VAPID_PUBLIC_KEY) { setState('unsupported'); return; }
    if (!supported()) { setState(detect() === 'ios' ? 'ios-browser' : 'unsupported'); return; }
    if (Notification.permission === 'denied') { setState('blocked'); return; }
    try {
      const sub = await (await registration()).pushManager.getSubscription();
      if (!sub || Notification.permission !== 'granted') { setState('off'); return; }
      const on = must(await db().rpc('push_is_on', { p_society: sid, p_endpoint: sub.endpoint }));
      setState(on ? 'on' : 'off');
    } catch { setState('off'); }
  }, [sid]);
  useEffect(() => { check(); }, [check]);

  const turnOn = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setState(perm === 'denied' ? 'blocked' : 'off'); return; }
      const reg = await registration();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
      const j = sub.toJSON();
      must(await db().rpc('push_subscribe', { p_society: sid, p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_user_agent: navigator.userAgent }));
      setState('on'); toast('Payment alerts are on for this phone');
    } catch (e) { toast(friendly(e), true); } finally { setBusy(false); }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) { await db().rpc('push_unsubscribe', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
      setState('off'); toast('Payment alerts are off for this phone');
    } catch (e) { toast(friendly(e), true); } finally { setBusy(false); }
  };

  const test = async () => {
    setBusy(true);
    try { must(await db().rpc('push_test', { p_society: sid })); toast('Test alert sent. It should arrive in a few seconds.'); }
    catch (e) { toast(friendly(e), true); } finally { setBusy(false); }
  };

  return { state, busy, turnOn, turnOff, test, show: s.isAdmin && !!s.me && !!VAPID_PUBLIC_KEY };
}

function IosHint() {
  const s = useSociety();
  return <p className="muted">On iPhone, alerts work from the home screen app. Add Tierbridge to your home screen (see <Link href={`/${s.society.slug}/account`}>My account</Link>), open it from there, and turn alerts on.</p>;
}

/* Full panel for My account. */
export function PaymentAlertsPanel() {
  const a = usePaymentAlerts();
  if (!a.show || a.state === 'checking') return null;
  return (
    <section className="panel">
      <h2>Payment alerts</h2>
      <div className="stack" style={{ marginTop: 8 }}>
        <p className="muted">Get a notification on this phone the moment a resident marks a payment. Tap it to see the payment and verify it.</p>
        {a.state === 'on' && <div className="btn-row"><Badge status="verified">✓ On for this phone</Badge><button className="btn small" disabled={a.busy} onClick={a.test}>Send a test alert</button><button className="btn small" disabled={a.busy} onClick={a.turnOff}>Turn off</button></div>}
        {a.state === 'off' && <div><button className="btn primary" disabled={a.busy} onClick={a.turnOn}>Turn on payment alerts</button></div>}
        {a.state === 'blocked' && <p className="muted">Notifications are blocked for Tierbridge on this phone. Allow them in your phone’s settings (or the browser’s site settings), then come back here.</p>}
        {a.state === 'ios-browser' && <IosHint />}
        {a.state === 'unsupported' && <p className="muted">This browser can’t show alerts. Try Chrome on Android, or the home screen app on iPhone.</p>}
      </div>
    </section>
  );
}

const DISMISS_KEY = 'tb-alerts-dismissed';

/* Short prompt at the top of Payments, for admins who haven't decided yet. */
export function PaymentAlertsPrompt() {
  const a = usePaymentAlerts();
  const [hidden, setHidden] = useState(true);
  useEffect(() => { try { setHidden(!!localStorage.getItem(DISMISS_KEY)); } catch { setHidden(false); } }, []);
  if (!a.show || hidden || (a.state !== 'off' && a.state !== 'ios-browser')) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem(DISMISS_KEY, '1'); } catch {} };
  return (
    <div className="note" style={{ marginBottom: 16 }} role="region" aria-label="Payment alerts">
      <div className="stack" style={{ gap: 8 }}>
        <b>Get an alert when a resident pays</b>
        {a.state === 'off'
          ? <span className="muted">We’ll notify this phone the moment a payment is marked, so you can verify it right away.</span>
          : <IosHint />}
        <div className="btn-row">
          {a.state === 'off' && <button className="btn small primary" disabled={a.busy} onClick={a.turnOn}>Turn on alerts</button>}
          <button className="btn small" onClick={dismiss}>Not now</button>
        </div>
      </div>
    </div>
  );
}
