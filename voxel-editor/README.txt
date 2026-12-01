VOXEL EDITOR  -  by WonderMayank (https://wondermayank.in)
Live: https://3d.wondermayank.in/voxel-editor/

DEPLOY
1. Upload this whole "voxel-editor" folder to your web root so it is served at
   https://3d.wondermayank.in/voxel-editor/
2. Serve over HTTPS (needed for the PWA install and the service worker).
3. Open the URL once while online. After that the editor works offline.

FILES
index.html            app shell, SEO, Open Graph and Twitter tags
css/style.css         neumorphic theme (light + dark)
js/elements.js        the 600+ block library (614 built in)
js/engine.js          Three.js renderer, orbit camera, voxel ray traversal
js/app.js             tools, undo/redo, toasts, tour, save/export, PWA
sw.js                 service worker (offline cache)
manifest.webmanifest  PWA manifest
og-image.png          1200x630 social preview
favicon.ico / .svg    favicons;  icons/ holds PWA + apple-touch icons
robots.txt, sitemap.xml, llms.txt

LIBRARIES (loaded from cdnjs, then cached by the service worker)
Three.js r128, Intro.js 7.2.0, Google Fonts (Unbounded, Manrope, JetBrains Mono)

AFTER EDITING FILES: bump VERSION in sw.js so returning users get the update.
