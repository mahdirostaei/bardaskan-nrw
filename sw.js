const APP_CACHE = 'sayal-fanavar-app-v4';
const LIB_CACHE = 'sayal-fanavar-libs-v4';
const TILE_CACHE = 'sayal-fanavar-tiles-v4';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './logo.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(CORE_ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  const keep = new Set([APP_CACHE, LIB_CACHE, TILE_CACHE]);
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => !keep.has(k)).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;

  // 1. Map tiles: Cache-first (fast + works offline in field!)
  if (url.includes('tile.openstreetmap.org') || url.includes('arcgisonline.com') || url.includes('basemaps.cartocdn.com')) {
    e.respondWith(
      caches.open(TILE_CACHE).then(async cache => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        try {
          const res = await fetch(e.request);
          if (res && (res.status === 200 || res.type === 'opaque')) {
            cache.put(e.request, res.clone());
          }
          return res;
        } catch {
          return cached || new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // 2. External CDN Libraries (Leaflet, MarkerCluster, Font): Cache-first once fetched
  if (url.includes('cdn.jsdelivr.net') || url.includes('cdnjs.cloudflare.com') || url.includes('unpkg.com')) {
    e.respondWith(
      caches.open(LIB_CACHE).then(async cache => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        try {
          const res = await fetch(e.request);
          if (res && (res.status === 200 || res.type === 'opaque')) {
            cache.put(e.request, res.clone());
          }
          return res;
        } catch {
          return cached || new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // 3. App Shell (same origin): Network-first with immediate offline cache fallback
  if (url.startsWith(self.location.origin)) {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(APP_CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match(e.request))
    );
  }
});
