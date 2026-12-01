Self-hosting Three.js and Intro.js (run once, from inside the 3d-room folder)

The app loads these three files from this vendor folder first and falls back to the CDN
if they are missing. Download them once and the app no longer needs any CDN:

curl -L -o vendor/three.min.js   https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js
curl -L -o vendor/intro.min.js   https://cdn.jsdelivr.net/npm/intro.js@7.2.0/minified/intro.min.js
curl -L -o vendor/introjs.min.css https://cdn.jsdelivr.net/npm/intro.js@7.2.0/minified/introjs.min.css

The service worker (sw.js) pre-caches these files automatically when they exist.
Fonts still come from Google Fonts and fall back to system fonts when offline.
