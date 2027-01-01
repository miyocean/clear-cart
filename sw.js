// sw.js — offline shell. Bump CACHE version when you replace a model file.
const CACHE = 'clearcart-v1';
const ASSETS = ['./','./scanner.html','./scanner.js','./capture-queue.js',
                './detector.onnx','./clip_image.onnx','./catalog.json'];

self.addEventListener('install', e => { e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(ASSETS.map(a => c.add(a).catch(err => console.warn('sw skip', a, err))));
  await self.skipWaiting();
})()); });

self.addEventListener('activate', e => { e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()); });

async function fetchAndCache(req) {
  const res = await fetch(req);
  if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
  return res;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url    = new URL(e.request.url);
  const isModel = url.pathname.endsWith('.onnx');
  const isCdn   = url.origin !== location.origin;   // jsdelivr = the ORT runtime
  if (isModel || isCdn) {          // big/stable: cache-first
    e.respondWith(caches.match(e.request).then(hit => hit || fetchAndCache(e.request)));
  } else {                         // our code: network-first, cache as offline fallback
    e.respondWith(fetchAndCache(e.request).catch(() => caches.match(e.request)));
  }
});
