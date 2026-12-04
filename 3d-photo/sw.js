const V = 'wonder3d-v1';
const F = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.ico',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'vendor/three.module.js',
  'vendor/three.core.js',
  'vendor/OrbitControls.js',
  'vendor/SVGLoader.js',
  'vendor/RoomEnvironment.js',
  'vendor/GLTFExporter.js',
  'vendor/STLExporter.js',
  'vendor/OBJExporter.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(F)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => {
      if (n.ok && new URL(e.request.url).origin === location.origin) {
        const c = n.clone();
        caches.open(V).then(x => x.put(e.request, c));
      }
      return n;
    }).catch(() => caches.match('index.html')))
  );
});
