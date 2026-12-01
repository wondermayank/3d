/* 3D Model Converter — service worker (offline support)
 * By WonderMayank — https://wondermayank.in */
const VERSION = 'v1.0.0';
const SHELL = `wm3d-shell-${VERSION}`;
const CDN = 'wm3d-cdn-v1';
const SHELL_FILES = [
  './', 'index.html', 'css/style.css', 'js/app.js', 'js/engine.js', 'js/exporters.js', 'js/toast.js',
  'logo.svg', 'favicon.svg', 'favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest', 'og-image.png',
];
const CDN_PRECACHE = [
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/intro.js@7.2.0/minified/intro.min.js',
  'https://cdn.jsdelivr.net/npm/intro.js@7.2.0/minified/introjs.min.css',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    const d = await caches.open(CDN);
    await Promise.all(CDN_PRECACHE.map((u) => fetch(u, { mode: 'cors' }).then((r) => r.ok && d.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('wm3d-shell-') && k !== SHELL).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.type !== 'CACHE_URLS' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const c = await caches.open(CDN);
    await Promise.all(d.urls.filter((u) => /^https:\/\/cdn\.jsdelivr\.net\//.test(u)).map(async (u) => {
      if (await c.match(u)) return;
      try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch { /* ignore */ }
    }));
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === 'https://cdn.jsdelivr.net') {           // versioned CDN files: cache-first
    e.respondWith((async () => {
      const c = await caches.open(CDN);
      const hit = await c.match(req.url);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok && (r.type === 'cors' || r.type === 'basic')) c.put(req.url, r.clone());
        return r;
      } catch (err) { return Response.error(); }
    })());
    return;
  }

  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {                              // pages: network first, offline fallback
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        const c = await caches.open(SHELL);
        c.put('index.html', r.clone());
        return r;
      } catch {
        return (await caches.match('index.html', { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {                                // own assets: stale-while-revalidate
    const c = await caches.open(SHELL);
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || Response.error();
  })());
});
