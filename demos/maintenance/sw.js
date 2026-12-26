/* Pentarch Maintain service worker: the app shell is cached so the technician app opens and works with no network.
   Actions taken offline are queued in the app (field.js) and synced when the connection returns.  by Pentarch Systems */
const CACHE = 'pentarch-maintain-v2';
const SHELL = ['./', "css/app.css","css/print.css","fonts/hanken-grotesk-latin-400-normal.woff2","fonts/hanken-grotesk-latin-500-normal.woff2","fonts/hanken-grotesk-latin-600-normal.woff2","fonts/hanken-grotesk-latin-700-normal.woff2","fonts/hanken-grotesk-latin-800-normal.woff2","fonts/jetbrains-mono-latin-400-normal.woff2","fonts/jetbrains-mono-latin-500-normal.woff2","fonts/jetbrains-mono-latin-600-normal.woff2","img/icon-192.png","img/icon-512.png","index.html","js/app.js","js/core.js","js/data.js","js/docs.js","js/field.js","js/icons.js","js/logic.js","js/screens-assets.js","js/screens-stores.js","js/screens-work.js","manifest.webmanifest","vendor/exceljs.min.js","vendor/qrcode.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first for the page; stale-while-revalidate for the rest
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match('./index.html'))); return; }
  // stale-while-revalidate: serve the cached copy at once, refresh it in the background
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => { const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit); return hit || net; })));
});
