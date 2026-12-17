// حساباتي — يجعل التطبيق يعمل دون إنترنت.
// عند كل تحديث للتطبيق يتغيّر رقم الإصدار هنا.
const VERSION = 'hesabati-v1.4.0';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'app.css',
  'app.js',
  'ledger.js',
  'format.js',
  'store.js',
  'security.js',
  'cloud.js',
  'cloud-config.js',
  'plex-arabic-400.woff2',
  'plex-arabic-500.woff2',
  'plex-arabic-600.woff2',
  'plex-latin-400.woff2',
  'plex-latin-500.woff2',
  'plex-latin-600.woff2',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('index.html').then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
