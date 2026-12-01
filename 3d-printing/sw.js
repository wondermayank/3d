const V='3dph-v2',A=['./','index.html','app.js','introjs.min.js','introjs.min.css','manifest.webmanifest','favicon.svg','favicon.ico','icon-192.png','icon-512.png','og-image.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method==='POST'&&/share-target$/.test(e.request.url)){e.respondWith((async()=>{const fd=await e.request.formData(),c=await caches.open('3dph-share');let n=0;for(const f of fd.getAll('files'))await c.put(self.registration.scope+'shared/'+(n++)+'/'+encodeURIComponent(f.name),new Response(f));return Response.redirect('./?shared='+n,303)})());return}
 if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok&&(n.type==='basic'||/fonts\.(googleapis|gstatic)\.com/.test(e.request.url))){const c=n.clone();caches.open(V).then(x=>x.put(e.request,c))}return n}).catch(()=>caches.match('index.html'))))});
