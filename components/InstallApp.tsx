'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Modal } from '@/components/ui';
import { appShortName } from '@/lib/appName';

/* ---------- install prompt store ----------
   Chrome fires `beforeinstallprompt` once, early in the page's life, so it is
   captured at module load and kept here until the user taps "Install". */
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

type Platform = 'standalone' | 'ios' | 'android' | 'desktop';
function detect(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia('(display-mode: standalone)').matches || nav.standalone) return 'standalone';
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/android|mobi/i.test(ua)) return 'android';
  return 'desktop';
}

/* Registers the service worker (offline page). The manifest and iPhone tags
   come from the society layout's metadata. */
export function usePwa() {
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
}

function useInstall() {
  const state = useSyncExternalStore(subscribe, snapshot, () => 'none');
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [help, setHelp] = useState(false);
  useEffect(() => { setPlatform(detect()); }, []);
  const done = platform === 'standalone' || state === 'installed';
  // Phones always get the option; computers only when the browser can install.
  const offer = !!platform && !done && (platform !== 'desktop' || state === 'ready');
  const install = async () => {
    if (!deferred) { setHelp(true); return; }
    const e = deferred; deferred = null; emit();
    await e.prompt();
    if ((await e.userChoice).outcome === 'accepted') { installed = true; emit(); }
  };
  return { platform, done, offer, install, help, closeHelp: () => setHelp(false) };
}

function HelpModal({ open, onClose, platform, name }: { open: boolean; onClose: () => void; platform: Platform | null; name: string }) {
  return (
    <Modal open={open} onClose={onClose} title={`Add ${appShortName(name)} to your home screen`}>
      {platform === 'ios' ? (
        <ol className="install-steps">
          <li>Tap the <b>Share</b> button <ShareIcon /> at the bottom of Safari (in Chrome, it’s next to the address bar).</li>
          <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
          <li>Tap <b>Add</b>. The <b>{appShortName(name)}</b> icon appears on your home screen.</li>
        </ol>
      ) : (
        <ol className="install-steps">
          <li>Tap the browser menu <b>⋮</b> at the top right (in Samsung Internet, <b>☰</b> at the bottom).</li>
          <li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
          <li>Tap <b>Install</b>. The <b>{appShortName(name)}</b> icon appears on your home screen.</li>
        </ol>
      )}
      <div className="btn-row" style={{ marginTop: 16 }}><button className="btn primary" onClick={onClose}>Got it</button></div>
    </Modal>
  );
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-label="Share icon" style={{ verticalAlign: '-3px' }}>
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* Header button on every society page, for every signed-in user. */
export function InstallButton({ name }: { name: string }) {
  const { platform, offer, install, help, closeHelp } = useInstall();
  if (!offer) return null;
  return (
    <>
      <button className="btn small primary install-btn" onClick={install}><DownloadIcon /> Install app</button>
      <HelpModal open={help} onClose={closeHelp} platform={platform} name={name} />
    </>
  );
}

const DISMISS_KEY = 'tb-install-dismissed';
const DISMISS_DAYS = 7;

/* Card at the top of the society's Home page and under the sign-in form.
   "Not now" hides the card for a week; the header button stays. */
export function InstallCard({ name, compact }: { name: string; compact?: boolean }) {
  const { platform, offer, install, help, closeHelp } = useInstall();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try { setHidden(Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_DAYS * 864e5); }
    catch { setHidden(false); }
  }, []);
  const dismiss = () => { setHidden(true); try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {} };
  if (!offer || (hidden && !compact)) return null;
  const short = appShortName(name);
  return (
    <div className={`note install${compact ? ' compact' : ''}`} role="region" aria-label="Install the app">
      <img src="/icons/icon-192.png" alt="" width={40} height={40} />
      <div className="install-text">
        <b>Install the {short} app</b>
        <span className="muted">One tap from your home screen, no searching for the link.</span>
      </div>
      <div className="btn-row">
        <button className="btn small primary" onClick={install}><DownloadIcon /> Install</button>
        {!compact && <button className="btn small" onClick={dismiss}>Not now</button>}
      </div>
      <HelpModal open={help} onClose={closeHelp} platform={platform} name={name} />
    </div>
  );
}

/* Permanent entry on My account. */
export function InstallPanel({ name }: { name: string }) {
  const { platform, done, offer, install, help, closeHelp } = useInstall();
  if (!platform) return null;
  const short = appShortName(name);
  return (
    <section className="panel">
      <h2>Home screen app</h2>
      {done ? (
        <p className="muted" style={{ marginTop: 8 }}>The {short} app is on your home screen. It opens straight to your society.</p>
      ) : (
        <div className="stack" style={{ marginTop: 8 }}>
          <p className="muted">Install the {short} app so it opens straight to your society from your home screen.</p>
          {offer
            ? <div><button className="btn primary" onClick={install}><DownloadIcon /> Install app</button></div>
            : <p className="muted">Open this page on your phone to install it.</p>}
        </div>
      )}
      <HelpModal open={help} onClose={closeHelp} platform={platform} name={name} />
    </section>
  );
}
