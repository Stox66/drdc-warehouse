// Keeps a copy of the app itself so it opens quickly. Inventory never goes through here.
const C = 'drdc-w-1';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'vendor/zxing.min.js', 'vendor/jspdf.umd.min.js', 'vendor/jspdf.plugin.autotable.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('drdc-w-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // newest version first, saved copy when offline
  e.respondWith(fetch(r).then(x => {
    if (x.ok) { const y = x.clone(); caches.open(C).then(c => c.put(r.mode === 'navigate' ? './' : r, y)); }
    return x;
  }).catch(() => caches.match(r.mode === 'navigate' ? './' : r, { cacheName: C }).then(x => x || Response.error())));
});
