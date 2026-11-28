/* EgyDoseRx service worker — offline-first app shell.
   Bump VERSION whenever you deploy a new index.html so every device refreshes its saved copy. */
const VERSION = 'v7';
const CACHE = 'egydose-shell-' + VERSION;
const PAGE = new URL('./index.html', self.registration.scope).href;
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/fonts.css',
  './fonts/ibm-plex-mono-latin-400-normal.woff2',
  './fonts/ibm-plex-mono-latin-500-normal.woff2',
  './fonts/ibm-plex-mono-latin-600-normal.woff2',
  './fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  './fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2',
  './fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  './fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2',
  './fonts/ibm-plex-sans-latin-400-normal.woff2',
  './fonts/ibm-plex-sans-latin-500-normal.woff2',
  './fonts/ibm-plex-sans-latin-600-normal.woff2',
  './fonts/ibm-plex-sans-latin-700-normal.woff2',
  './fonts/instrument-serif-latin-400-normal.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(PRECACHE); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('egydose-shell-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Pages: network first (always the newest when online), saved copy when offline or slow.
async function pageResponse(event) {
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then(function (res) {
    if (res && res.ok) { cache.put(PAGE, res.clone()); }
    return res;
  });
  const timeout = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 4000); });
  try {
    const res = await Promise.race([network, timeout]);
    if (res && res.ok) return res;
  } catch (e) { /* offline */ }
  const saved = await cache.match(PAGE);
  if (saved) { event.waitUntil(network.catch(function () {})); return saved; }
  return network;
}

// Everything else on this site (fonts, icons, manifest): saved copy first.
async function assetResponse(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // data syncs (GitHub) go straight to the network
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isPage) { event.respondWith(pageResponse(event)); return; }
  event.respondWith(assetResponse(req));
});
