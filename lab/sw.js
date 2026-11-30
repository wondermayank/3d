const CACHE = 'wonderlab-v3';
const ASSETS = [
  './',
  './index.html',
  './css/ui.css',
  './manifest.webmanifest',
  './favicon.svg',
  './js/main.js',
  './js/scene.js',
  './js/controls.js',
  './js/physics.js',
  './js/gravity.js',
  './js/chemistry.js',
  './js/periodic.js',
  './js/almari.js',
  './js/book.js',
  './js/notebook.js',
  './js/ui.js',
  './js/storage.js',
  './js/zones.js',
  './js/extras.js',
  './js/audio.js',
  './js/worker.js',
  './data/elements.json',
  './data/compounds.json',
  './data/reactions.json',
  './data/chemistry_ref.json',
  './data/book.json',
  './data/equipment.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});
