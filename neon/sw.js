/* Neon Sign Maker service worker – offline-first app shell */
const VERSION = "neon-v1.1.0";
const CORE = [
  "./", "index.html", "manifest.webmanifest", "favicon.svg", "favicon.ico",
  "favicon-16.png", "favicon-32.png", "apple-touch-icon.png", "og-image.png",
  "icons/icon-96.png", "icons/icon-192.png", "icons/icon-512.png",
  "icons/maskable-192.png", "icons/maskable-512.png",
  "vendor/intro.min.js", "vendor/introjs.min.css",
  "fonts/outfit-latin-400-normal.woff2", "fonts/outfit-latin-600-normal.woff2", "fonts/outfit-latin-700-normal.woff2",
  "fonts/orbitron-latin-400-normal.woff2", "fonts/orbitron-latin-700-normal.woff2",
  "fonts/monoton-latin-400-normal.woff2", "fonts/tilt-neon-latin-400-normal.woff2",
  "fonts/neonderthaw-latin-400-normal.woff2", "fonts/pacifico-latin-400-normal.woff2",
  "fonts/bungee-inline-latin-400-normal.woff2", "fonts/audiowide-latin-400-normal.woff2",
  "fonts/yellowtail-latin-400-normal.woff2", "fonts/lobster-latin-400-normal.woff2",
  "fonts/press-start-2p-latin-400-normal.woff2", "fonts/sacramento-latin-400-normal.woff2",
  "fonts/righteous-latin-400-normal.woff2"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("neon-") && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Pages: network first so updates arrive, fall back to cache offline.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put("index.html", copy));
        return res;
      }).catch(() => caches.match("index.html").then(r => r || caches.match("./")))
    );
    return;
  }

  // Assets: cache first, then network (and remember it).
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
