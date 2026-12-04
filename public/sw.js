// Zyron HQ service worker: shows notifications (including Web Push when HQ is closed)
// and opens the right screen when one is tapped. It does not cache anything.
const ICON = 'assets/icon-192.png';
const strictBrowser = () => /Safari/.test(self.navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS/.test(self.navigator.userAgent);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil((async () => {
    // Chrome/Firefox let us skip the banner when the person is already looking at HQ. Safari always needs one.
    if (!strictBrowser()) {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (wins.some((c) => c.visibilityState === 'visible' && c.focused) && !d.important) return;
    }
    await self.registration.showNotification(d.title || 'Zyron HQ', {
      body: d.body || '', icon: ICON, tag: d.tag || undefined, requireInteraction: !!d.important,
      data: { view: d.view || 'chat', channel: d.channel || '' }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of wins) {
      if ('focus' in c) { await c.focus(); c.postMessage({ type: 'zyron-open', view: d.view, channel: d.channel }); return; }
    }
    await self.clients.openWindow('./#' + (d.view || 'chat'));
  })());
});
