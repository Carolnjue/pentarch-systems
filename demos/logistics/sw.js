/* Pentarch Courier service worker: the app shell is cached so the rider app opens on a weak or missing connection.
   Map tiles are fetched live and are not cached.  by Pentarch Systems */
const CACHE = 'pentarch-courier-v4';
const SHELL = ['./', "css/app.css","css/print.css","fonts/ibm-plex-mono-latin-400-normal.woff2","fonts/ibm-plex-mono-latin-500-normal.woff2","fonts/ibm-plex-mono-latin-600-normal.woff2","fonts/schibsted-grotesk-latin-400-normal.woff2","fonts/schibsted-grotesk-latin-500-normal.woff2","fonts/schibsted-grotesk-latin-600-normal.woff2","fonts/schibsted-grotesk-latin-700-normal.woff2","fonts/schibsted-grotesk-latin-800-normal.woff2","img/icon-192.png","img/icon-512.png","index.html","js/app.js","js/core.js","js/data.js","js/docs.js","js/engine.js","js/icons.js","js/map.js","js/offline.js","js/pay.js","js/routes.js","js/screens-field.js","js/screens-merchant.js","js/screens-money.js","js/screens-ops.js","js/screens-routes.js","js/sim.js","manifest.webmanifest","vendor/JsBarcode.all.min.js","vendor/exceljs.min.js","vendor/images/layers-2x.png","vendor/images/layers.png","vendor/images/marker-icon-2x.png","vendor/images/marker-icon.png","vendor/images/marker-shadow.png","vendor/leaflet.css","vendor/leaflet.js","vendor/qrcode.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first for the page; stale-while-revalidate for the rest
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match('./index.html'))); return; }
  // stale-while-revalidate: serve the cached copy at once, refresh it in the background
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => { const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit); return hit || net; })));
});
