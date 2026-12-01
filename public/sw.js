// Tierbridge service worker. Kept deliberately small: money data is always
// fetched live, so nothing but the offline page and icons is cached.
const CACHE = 'tb-shell-v1';
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icons/icon-192.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});

// ---------- Payment alerts (web push) ----------
// The server sends { title, body, url, tag }. Tapping the alert opens that page
// inside the installed app (or focuses it if it is already open).
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Tierbridge', {
    body: d.body || '',
    tag: d.tag || 'tierbridge',
    renotify: true,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: d.url || '/' },
    actions: d.tag && d.tag.indexOf('tb-pay-') === 0 ? [{ action: 'review', title: 'Check and verify' }] : [],
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).origin !== self.location.origin) continue;
      try { await w.focus(); } catch (e) {}
      if ('navigate' in w) { try { await w.navigate(url); return; } catch (e) {} }
      w.postMessage({ type: 'tb-open', url });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
