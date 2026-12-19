const ON_EK = 'gno-planlayici-';
const CACHE = ON_EK + 'v4';
const DOSYALAR = [
  './', './index.html', './style.css', './app.js', './sw.js', './.nojekyll',
  './manifest.webmanifest', './ikon.svg', './ikon-192.png', './ikon-512.png',
  './lib/mufredat.js', './lib/not.js', './lib/ders-notu.js', './lib/donusum.js', './lib/gecis.js', './lib/transkript.js', './data/yok-4-100.json'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(DOSYALAR);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const anahtarlar = await caches.keys();
    await Promise.all(anahtarlar.filter(k => k.startsWith(ON_EK) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const yanit = await fetch(request);
      if (yanit.ok && yanit.type === 'basic' && !yanit.redirected) {
        await cache.put(request, yanit.clone()).catch(() => {});
      }
      return yanit;
    } catch {
      return await cache.match(request, {ignoreSearch: true}) || Response.error();
    }
  })());
});
