const V='se-v4',CORE=['./','./manifest.webmanifest','./favicon.svg','./icon-192.png','./icon-512.png','./vendor/three/three.module.min.js','./vendor/three/jsm/controls/OrbitControls.js','./vendor/three/jsm/controls/TransformControls.js','./vendor/three/jsm/exporters/GLTFExporter.js','./vendor/three/jsm/exporters/OBJExporter.js','./vendor/three/jsm/exporters/STLExporter.js','./vendor/three/jsm/loaders/GLTFLoader.js','./vendor/three/jsm/utils/BufferGeometryUtils.js','./vendor/three/jsm/loaders/DRACOLoader.js','./vendor/three/jsm/libs/meshopt_decoder.module.js','./vendor/three/jsm/libs/draco/gltf/draco_wasm_wrapper.js','./vendor/three/jsm/libs/draco/gltf/draco_decoder.wasm','./vendor/three/jsm/libs/draco/gltf/draco_decoder.js','./vendor/intro/intro.min.js','./vendor/intro/introjs.min.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r,{ignoreSearch:true});
    const net=fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>null);
    if(hit){net.catch(()=>{});return hit}
    const res=await net;if(res)return res;
    if(r.mode==='navigate')return (await c.match('./'))||Response.error();
    return Response.error()}))});
