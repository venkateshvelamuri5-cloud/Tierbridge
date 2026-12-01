'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';

/* ---------- install prompt store ----------
   Chrome fires `beforeinstallprompt` once, early in the page's life, so it is
   captured at module load and kept here until the user taps "Add". */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let deferred: PromptEvent | null = null;
let installed = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as PromptEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; installed = true; emit(); });
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snapshot = () => (installed ? 'installed' : deferred ? 'ready' : 'none');

type Platform = 'standalone' | 'ios' | 'other';
export function detect(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia('(display-mode: standalone)').matches || nav.standalone) return 'standalone';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios ? 'ios' : 'other';
}

/* ---------- head tags + service worker ----------
   The society layout is a client component, so the per-society manifest and
   iOS tags are added here rather than through Next metadata. */
function upsert(selector: string, tag: 'link' | 'meta', attrs: Record<string, string>) {
  let el = document.head.querySelector(selector) as HTMLElement | null;
  if (!el) { el = document.createElement(tag); el.setAttribute('data-tb-pwa', ''); document.head.appendChild(el); }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
}

export function usePwa(slug: string, name?: string) {
  useEffect(() => {
    upsert('link[rel="manifest"]', 'link', { rel: 'manifest', href: `/${slug}/manifest.webmanifest` });
    upsert('link[rel="apple-touch-icon"]', 'link', { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' });
    upsert('meta[name="apple-mobile-web-app-capable"]', 'meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
    upsert('meta[name="mobile-web-app-capable"]', 'meta', { name: 'mobile-web-app-capable', content: 'yes' });
    upsert('meta[name="apple-mobile-web-app-status-bar-style"]', 'meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    // Opening a payment alert while the app is already open (browsers without client.navigate).
    const onMsg = (e: MessageEvent) => {
      const url = e.data?.type === 'tb-open' ? String(e.data.url || '') : '';
      if (url && new URL(url, location.href).origin === location.origin) location.assign(url);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    // Ask the browser to keep this site's storage (and so the sign-in) even when the phone is low on space.
    if (detect() === 'standalone') navigator.storage?.persist?.().catch(() => {});
    return () => { navigator.serviceWorker?.removeEventListener('message', onMsg); document.head.querySelectorAll('[data-tb-pwa]').forEach((el) => el.remove()); };
  }, [slug]);
  useEffect(() => {
    if (name) upsert('meta[name="apple-mobile-web-app-title"]', 'meta', { name: 'apple-mobile-web-app-title', content: name.length <= 12 ? name : 'Tierbridge' });
  }, [name]);
}

/* ---------- UI ---------- */
function useInstall() {
  const state = useSyncExternalStore(subscribe, snapshot, () => 'none');
  const [platform, setPlatform] = useState<Platform | null>(null);
  useEffect(() => { setPlatform(detect()); }, []);
  const add = async () => {
    if (!deferred) return;
    const e = deferred; deferred = null; emit();
    await e.prompt();
    if ((await e.userChoice).outcome === 'accepted') { installed = true; emit(); }
  };
  return { state, platform, add };
}

const DISMISS_KEY = 'tb-install-dismissed';
const DISMISS_DAYS = 30;

/* Shown once signed in, above the page content. Dismissible for 30 days. */
export function InstallBanner() {
  const { state, platform, add } = useInstall();
  const [hidden, setHidden] = useState(true);
  const [iosHelp, setIosHelp] = useState(false);
  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
      setHidden(Date.now() - at < DISMISS_DAYS * 864e5);
    } catch { setHidden(false); }
  }, []);
  const dismiss = () => { setHidden(true); try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {} };

  if (hidden || !platform || platform === 'standalone' || state === 'installed') return null;
  if (platform !== 'ios' && state !== 'ready') return null;

  return (
    <div className="note install" role="region" aria-label="Add to home screen">
      <img src="/icons/icon-192.png" alt="" width={40} height={40} />
      <div className="install-text">
        <b>Add Tierbridge to your home screen</b>
        <span className="muted">Open it in one tap next time, no searching.</span>
        {platform === 'ios' && iosHelp && <IosSteps />}
      </div>
      <div className="btn-row">
        {platform === 'ios'
          ? !iosHelp && <button className="btn small primary" onClick={() => setIosHelp(true)}>Show me how</button>
          : <button className="btn small primary" onClick={add}>Add</button>}
        <button className="btn small" onClick={dismiss}>Not now</button>
      </div>
    </div>
  );
}

function IosSteps() {
  return (
    <ol className="install-steps">
      <li>Tap the <b>Share</b> button <ShareIcon /> in Safari’s toolbar.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
      <li>Tap <b>Add</b>. The Tierbridge icon appears on your home screen.</li>
    </ol>
  );
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-label="Share icon" style={{ verticalAlign: '-3px' }}>
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* Permanent entry on My account, so a dismissed banner is never a dead end. */
export function InstallPanel() {
  const { state, platform, add } = useInstall();
  if (!platform) return null;
  return (
    <section className="panel">
      <h2>Home screen app</h2>
      {platform === 'standalone' || state === 'installed' ? (
        <p className="muted" style={{ marginTop: 8 }}>Tierbridge is on your home screen. It opens straight to your society.</p>
      ) : (
        <div className="stack" style={{ marginTop: 8 }}>
          <p className="muted">Add Tierbridge to your home screen so it opens straight to your society, without searching for the link.</p>
          {platform === 'ios' ? <IosSteps />
            : state === 'ready' ? <div><button className="btn primary" onClick={add}>Add to home screen</button></div>
            : <p className="muted">Open your browser menu (<b>⋮</b>) and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>}
        </div>
      )}
    </section>
  );
}
