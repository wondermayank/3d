import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const $=s=>document.querySelector(s),ANALYTICS_URL='',FONT_BASE='https://cdn.jsdelivr.net/fontsource/fonts/';
const track=(e,d)=>{try{ANALYTICS_URL&&navigator.sendBeacon(ANALYTICS_URL,JSON.stringify({e,d}))}catch(_){}};
const IC={err:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v5M12 16.5h.01"/></svg>',ok:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l3 3 5-6"/></svg>'};
function toast(m,t='err'){const e=document.createElement('div');e.className='toast '+(t==='err'?'':t);e.setAttribute('role',t==='ok'?'status':'alert');e.innerHTML=(t==='ok'?IC.ok:IC.err)+'<span></span><button aria-label="Dismiss">&times;</button>';e.querySelector('span').textContent=m;e.querySelector('button').onclick=()=>e.remove();$('#toasts').append(e);setTimeout(()=>e.remove(),5500)}
addEventListener('error',()=>toast('Something went wrong. Please try again.'));
addEventListener('unhandledrejection',()=>toast('An unexpected error occurred. Please try again.'));
const hide=()=>$('#load').classList.add('off');addEventListener('DOMContentLoaded',()=>setTimeout(hide,400));setTimeout(hide,1200);
const dc=()=>document.documentElement.dataset.theme==='dark'?'#9A7AFB':'#70a1fc';
const FN={'Anton':['anton',400],'Bebas Neue':['bebas-neue',400],'Bungee':['bungee',400],'Righteous':['righteous',400],'Orbitron':['orbitron',700],'Roboto Slab':['roboto-slab',700],'Playfair Display':['playfair-display',700],'Abril Fatface':['abril-fatface',400],'Pacifico':['pacifico',400],'Lobster':['lobster',400],'Dancing Script':['dancing-script',700],'Permanent Marker':['permanent-marker',400]};
const P={Matte:{r:.85},Glossy:{m:.1,r:.08,cc:1,env:1.2},Metal:{m:1,r:.22,env:1.5},Silver:{m:1,r:.15,cc:.4,env:1.6,color:'#e2e8f0'},Gold:{m:1,r:.16,cc:.5,env:1.6,color:'#f5c542'},'Rose Gold':{m:1,r:.18,cc:.4,env:1.5,color:'#e0a899'},Bronze:{m:1,r:.24,cc:.3,env:1.5,color:'#cd7f32'},Chrome:{m:1,r:.05,cc:1,env:1.8,color:'#ffffff'},Glass:{r:.03,tr:1,th:.8,env:1.4},Neon:{r:.4,em:1},Marble:{r:.25,cc:.6,tx:'marble',color:'#f2f2f2'},Wood:{r:.7,tx:'wood',color:'#c68a4f'},Toon:{},Wireframe:{wf:1}};
const NOTE={Glass:'Glass looks best in this preview. Many viewers show it solid after export.',Wireframe:'Wireframe is preview only and is not saved in exports.',Toon:'Toon is exported as a standard material.',Neon:'The glow is saved, but some viewers need bloom to show it.',Marble:'Textures are saved in GLB only, not STL or OBJ.',Wood:'Textures are saved in GLB only, not STL or OBJ.'};
const DEF=document.body.dataset.def||'Thunder',reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const sl=(i,l,a,b,s,v)=>`<label for="${i}">${l}<output id="o_${i}">${v}</output></label><input type="range" id="${i}" min="${a}" max="${b}" step="${s}" value="${v}">`;
const g=(n,t,h)=>`<div class="f" data-step="${n}" data-intro="${t}">${h}</div>`;
const tg=(i,l,p)=>`<button class="chip" id="${i}" aria-pressed="${p}">${l}</button>`;
$('#panel').innerHTML=
g(2,'Type your text, or upload an SVG or image to extrude it.',`<label for="txt">Text</label><textarea id="txt" rows="2" maxlength="40" spellcheck="false">${DEF}</textarea><div class="row"><button class="chip" id="svgb">Upload SVG / Image</button><button class="chip" id="svgx" hidden>Remove logo</button></div><div id="imgopt" hidden><div class="row" style="margin-top:8px">${tg('rmbg','Remove background',true)}${tg('imgcol','Original colours',true)}</div>`+sl('bgtol','Bg tolerance',5,120,5,35)+`</div><input type="file" id="svg" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp,image/gif" hidden>`)+
g(3,'Pick a font and a style.',`<label for="font">Font</label><select id="font">${Object.keys(FN).map(k=>`<option>${k}</option>`).join('')}</select><div class="row">${tg('ital','Italic',false)}${tg('spin','Auto-spin',!reduce)}${tg('perf','Performance',false)}</div>`)+
g(4,'Shape it: depth, bevel, smoothness, letter and line spacing, plus an optional base plate.',sl('depth','Depth',.05,2,.05,.5)+sl('bevel','Bevel',0,1,.05,.4)+sl('seg','Smoothness',2,16,1,8)+sl('sp','Letter spacing',-.05,.5,.01,.02)+sl('ln','Line spacing',.8,2,.05,1.3)+`<div class="row">${tg('plate','Base plate',false)}</div>`)+
g(5,'Choose a material finish. A note appears when a finish exports differently.',`<span class="lb">Material</span><div class="row" id="mats"></div><p class="note" id="mn"></p>`)+
g(6,'Pick colours. Turn on Gradient to blend Colour 1 into Colour 2.',`<span class="lb">Colour 1</span><div class="row" id="cols" style="align-items:center"><input type="color" id="col" aria-label="Colour 1"></div><span class="lb">Colour 2 (gradient and plate)</span><div class="row" style="align-items:center"><input type="color" id="col2" value="#F7B8CB" aria-label="Colour 2">${tg('grad','Gradient',false)}</div>`)+
g(7,'Stage options: background colour, light angle, light intensity and ground shadow.',`<div class="row" style="align-items:center"><input type="color" id="bg" value="#eef3ff" aria-label="Stage colour"><button class="chip" id="bgx">Reset stage</button>${tg('shadow','Ground shadow',false)}</div>`+sl('lt','Light intensity',0,4,.1,2.2)+sl('la','Light angle',-180,180,5,27))+
g(8,'Export a GLB, STL or OBJ model, or a PNG at 1x, 2x or 4x with a transparent or solid background.',`<div class="row"><select id="fmt" aria-label="Model format"><option value="glb">GLB</option><option value="stl">STL</option><option value="obj">OBJ</option></select><button class="btn pri" id="exp">Export model</button></div><div class="row"><select id="sc" aria-label="PNG size"><option value="1">PNG 1x</option><option value="2">2x</option><option value="4">4x</option></select><select id="pb" aria-label="PNG background"><option value="t">Transparent</option><option value="s">Stage colour</option></select><button class="btn" id="png">Save PNG</button></div>`)+
g(9,'Share a link to your design, or save it in this browser and load it later.',`<div class="row"><button class="btn" id="share">Share link</button><button class="btn" id="sv">Save</button><button class="btn" id="ld">Load</button></div>`);
const v=i=>$('#'+i).value,n=i=>+v(i),on=i=>$('#'+i).getAttribute('aria-pressed')==='true',st=t=>$('#status').textContent=t;
$('#font').value='Anton';$('#col').value=dc();
let cur='Glossy',userCol=false,logo=null,logoImg=null,lastFont='Anton',timer,renderer,ctl;
$('#theme').onclick=()=>{const d=document.documentElement,x=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=x;try{localStorage.setItem('theme',x)}catch(e){}if(!userCol){$('#col').value=dc();applyMat();if(on('grad'))queue()}};
try{renderer=new THREE.WebGLRenderer({canvas:$('#cv'),antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){toast('Your browser or device does not support WebGL, so the 3D preview cannot run.')}
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,.1,100),key=new THREE.DirectionalLight(0xffffff,2.2),fill=new THREE.DirectionalLight(0xc7d8ff,.65),rim=new THREE.DirectionalLight(0xfff1d6,.85),group=new THREE.Group();
cam.position.set(0,0,11);fill.position.set(-7,-3,5);rim.position.set(0,6,-9);scene.add(key,fill,rim,new THREE.AmbientLight(0xffffff,.35),group);
const sh=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.ShadowMaterial({opacity:.28}));sh.rotation.x=-Math.PI/2;sh.receiveShadow=true;sh.visible=false;scene.add(sh);
key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:40});
const pr=()=>{if(!renderer)return;renderer.setPixelRatio(on('perf')?1:Math.min(devicePixelRatio,2));size()};
function size(){const s=$('.stage');if(!renderer)return;renderer.setSize(s.clientWidth,s.clientHeight,false);cam.aspect=s.clientWidth/s.clientHeight;cam.updateProjectionMatrix()}
if(renderer){renderer.shadowMap.enabled=true;renderer.toneMapping=THREE.ACESFilmicToneMapping;scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
ctl=new OrbitControls(cam,renderer.domElement);ctl.enableDamping=true;ctl.autoRotate=!reduce;ctl.autoRotateSpeed=2.5;ctl.minDistance=4;ctl.maxDistance=25;ctl.listenToKeyEvents(renderer.domElement);
new ResizeObserver(size).observe($('.stage'));pr();renderer.setAnimationLoop(()=>{ctl.update();renderer.render(scene,cam)})}
const lp=()=>{const a=n('la')*Math.PI/180;key.position.set(Math.sin(a)*8,6,Math.cos(a)*8);key.intensity=n('lt')};
const mat=new THREE.MeshPhysicalMaterial(),toon=new THREE.MeshToonMaterial(),pm=new THREE.MeshPhysicalMaterial({metalness:.2,roughness:.4}),tx={};
function mkTex(k){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),im=x.createImageData(256,256);for(let i=0;i<65536;i++){const X=i%256/256*6.2832,Y=(i/256|0)/256*6.2832;let t;if(k==='marble'){t=.5+.5*Math.sin(X*2+3*Math.sin(Y)+Math.sin(X+Y*2)*1.2);t=.72+.28*t**3}else{t=.55+.45*(.5+.5*Math.sin(Y*10+2*Math.sin(X*2)))}im.data.set([t*255,t*255,t*255,255],i*4)}x.putImageData(im,0,0);const T=new THREE.CanvasTexture(c);T.wrapS=T.wrapT=THREE.RepeatWrapping;T.colorSpace=THREE.SRGBColorSpace;return T}
function applyMat(){const p=P[cur],gr=on('grad')||(!!logoImg&&on('imgcol')),c=v('col');mat.color.set(gr?'#fff':c);mat.vertexColors=gr;mat.metalness=p.m||0;mat.roughness=p.r??.5;mat.clearcoat=p.cc||0;mat.envMapIntensity=p.env??1;mat.transmission=p.tr||0;mat.thickness=p.th||0;mat.wireframe=!!p.wf;mat.emissive.set(p.em?c:'#000');mat.emissiveIntensity=1.2;mat.map=p.tx?(tx[p.tx]??=mkTex(p.tx)):null;toon.color.set(gr?'#fff':c);toon.vertexColors=gr;pm.color.set(v('col2'));mat.needsUpdate=toon.needsUpdate=true;group.children.forEach(m=>{if(!m.userData.plate)m.material=cur==='Toon'?toon:mat})}
const mp=()=>{$('#mats').innerHTML=Object.keys(P).map(k=>`<button class="chip" aria-pressed="${k===cur}" data-m="${k}">${k}</button>`).join('');$('#mn').textContent=NOTE[cur]||''};mp();
$('#mats').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;cur=b.dataset.m;if(P[cur].color){$('#col').value=P[cur].color;userCol=true;if(logoImg&&on('imgcol')&&['Silver','Gold','Rose Gold','Bronze','Chrome','Metal'].includes(cur)){$('#imgcol').setAttribute('aria-pressed','false')}}mp();applyMat();if(on('grad'))queue()};
['#70a1fc','#9A7AFB','#F7B8CB','#FBE99C','#22c55e','#f97316','#ef4444','#e5e7eb'].forEach(c=>{const b=document.createElement('button');b.className='sw';b.style.background=c;b.setAttribute('aria-label','Colour '+c);b.onclick=()=>{$('#col').value=c;userCol=true;applyMat();if(on('grad'))queue()};$('#cols').append(b)});
const fc={},getFont=k=>fc[k]||(fc[k]=new Promise((ok,no)=>opentype.load(FONT_BASE+FN[k][0]+'@latest/latin-'+FN[k][1]+'-normal.woff',(e,f)=>e?(delete fc[k],no(e)):ok(f))));
function shapes(font,t){const p=font.getPath(t,0,0,1,{letterSpacing:n('sp')}),s=new THREE.ShapePath();p.commands.forEach(c=>{const m={M:()=>s.moveTo(c.x,-c.y),L:()=>s.lineTo(c.x,-c.y),Q:()=>s.quadraticCurveTo(c.x1,-c.y1,c.x,-c.y),C:()=>s.bezierCurveTo(c.x1,-c.y1,c.x2,-c.y2,c.x,-c.y),Z:()=>s.currentPath&&s.currentPath.closePath()}[c.type];m&&m()});return s.toShapes()}
function plate(bx,d){const w=bx.max.x-bx.min.x+1.2,h=bx.max.y-bx.min.y+1,r=Math.min(.45,h/3),x=(bx.max.x+bx.min.x)/2-w/2,y=(bx.max.y+bx.min.y)/2-h/2,s=new THREE.Shape();s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);const m=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.25,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:2}),pm);m.position.z=-d/2-.28;m.userData.plate=true;m.castShadow=true;return m}
async function build(){
 const lines=v('txt').split('\n').map(s=>s.trim()).filter(Boolean);
 if(!logo&&!logoImg&&!lines.length)return toast('Please type some text or upload an SVG or image.');
 let font;
 if(!logo&&!logoImg){st('Downloading font...');try{font=await getFont(v('font'))}catch(e){st('');toast(`Could not load "${v('font')}". Check your connection or pick another font.`);$('#font').value=lastFont;return}st('');if(lastFont!==v('font'))track('font',v('font'));lastFont=v('font')}
 const d=n('depth'),b=n('bevel'),pf=on('perf'),o={depth:d,bevelEnabled:b>0,bevelThickness:.06*b,bevelSize:.04*b,bevelSegments:pf?1:3,curveSegments:pf?3:n('seg')},ms=[];
 const add=(gm,y)=>{gm.computeBoundingBox();const x=gm.boundingBox;gm.translate(-(x.max.x+x.min.x)/2,0,-d/2);const m=new THREE.Mesh(gm,mat);m.castShadow=true;m.position.y=y;ms.push(m)};
 if(logo)add(new THREE.ExtrudeGeometry(logo,o),0);
 else if(logoImg)add(imageToGeometry(logoImg,d,pf?64:128,on('rmbg'),n('bgtol')),0);
 else{lines.forEach((l,i)=>{const s=shapes(font,l);if(!s.length)return;const gm=new THREE.ExtrudeGeometry(s,o);if(on('ital'))gm.applyMatrix4(new THREE.Matrix4().makeShear(.25,0,0,0,0,0));add(gm,-i*n('ln'))});
  if(!ms.length)return toast('This font has no glyphs for those characters. Try letters and numbers or another font.');
  if(ms.length<lines.length)toast('Some lines had unsupported characters and were skipped.','warn')}
 if(on('grad')&&!(logoImg&&on('imgcol'))){const a=new THREE.Color(v('col')),c=new THREE.Color(v('col2')),t=new THREE.Color(),x0=Math.min(...ms.map(m=>m.geometry.boundingBox.min.x)),x1=Math.max(...ms.map(m=>m.geometry.boundingBox.max.x));ms.forEach(m=>{const p=m.geometry.attributes.position,arr=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){t.copy(a).lerp(c,(p.getX(i)-x0)/(x1-x0||1));arr.set([t.r,t.g,t.b],i*3)}m.geometry.setAttribute('color',new THREE.BufferAttribute(arr,3))})}
 group.children.forEach(m=>m.geometry.dispose());group.clear();group.scale.setScalar(1);ms.forEach(m=>group.add(m));
 let bx=new THREE.Box3().setFromObject(group);const cy=(bx.max.y+bx.min.y)/2;ms.forEach(m=>m.position.y-=cy);bx=new THREE.Box3().setFromObject(group);
 const pl=on('plate');if(pl)group.add(plate(bx,d));
 const s=Math.min(1.8,6/Math.max(bx.max.x-bx.min.x+(pl?1.2:0),1));group.scale.setScalar(s);sh.position.y=(bx.min.y-(pl?.5:0)-.3)*s;applyMat();
}
const queue=()=>{clearTimeout(timer);timer=setTimeout(build,140)};
['txt','font','depth','bevel','seg','sp','ln','col2','bgtol'].forEach(i=>$('#'+i).addEventListener('input',queue));
document.querySelectorAll('input[type=range]').forEach(r=>r.addEventListener('input',()=>$('#o_'+r.id).textContent=r.value));
['lt','la'].forEach(i=>$('#'+i).addEventListener('input',lp));
$('#col').oninput=()=>{userCol=true;applyMat();if(on('grad'))queue()};
$('#bg').oninput=e=>$('.stage').style.background=e.target.value;$('#bgx').onclick=()=>$('.stage').style.background='';
['ital','spin','grad','plate','shadow','perf','rmbg','imgcol'].forEach(id=>{const b=$('#'+id);b.onclick=()=>{b.setAttribute('aria-pressed',!on(id));id==='spin'?ctl&&(ctl.autoRotate=on('spin')):id==='shadow'?sh.visible=on('shadow'):id==='perf'?(pr(),queue()):id==='imgcol'?(applyMat(),queue()):queue()}});
$('#svgb').onclick=()=>$('#svg').click();
$('#svgx').onclick=()=>{logo=null;logoImg=null;$('#svgx').hidden=true;$('#imgopt').hidden=true;queue()};
function strokeToShape(subPath,hw){
 const raw=subPath.getPoints(16),pts=[];
 for(const p of raw)if(!pts.length||Math.hypot(p.x-pts[pts.length-1].x,p.y-pts[pts.length-1].y)>1e-4)pts.push(p);
 if(pts.length<2)return null;
 let closed=false;
 if(pts.length>=3&&Math.hypot(pts[0].x-pts[pts.length-1].x,pts[0].y-pts[pts.length-1].y)<1e-3){pts.pop();closed=true}
 const n=pts.length,L=[],R=[];
 for(let i=0;i<n;i++){
  const prev=pts[closed?(i-1+n)%n:Math.max(0,i-1)],next=pts[closed?(i+1)%n:Math.min(n-1,i+1)];
  let dx=next.x-prev.x,dy=next.y-prev.y,len=Math.hypot(dx,dy)||1;
  dx/=len;dy/=len;const nx=-dy,ny=dx;
  L.push(new THREE.Vector2(pts[i].x+nx*hw,pts[i].y+ny*hw));
  R.push(new THREE.Vector2(pts[i].x-nx*hw,pts[i].y-ny*hw));
 }
 if(closed){
  const outer=Math.abs(THREE.ShapeUtils.area(L))>=Math.abs(THREE.ShapeUtils.area(R))?L:R;
  const inner=outer===L?R:L;
  const s=new THREE.Shape(outer);s.holes.push(new THREE.Path(inner.reverse()));return s;
 }
 return new THREE.Shape([...L,...R.reverse()]);
}
function removeBgAlpha(d,W,H,tol){
 const corners=[[0,0],[W-1,0],[0,H-1],[W-1,H-1]];
 let transCorners=0;
 for(const[cx,cy]of corners)if(d[(cy*W+cx)*4+3]<200)transCorners++;
 if(transCorners>=2)return;
 let br=0,bg=0,bb=0;
 for(const[cx,cy]of corners){const k=(cy*W+cx)*4;br+=d[k];bg+=d[k+1];bb+=d[k+2]}
 br/=4;bg/=4;bb/=4;
 const vis=new Uint8Array(W*H),q=new Int32Array(W*H);let qh=0,qt=0;
 const push=(x,y)=>{const idx=y*W+x;if(vis[idx])return;const k=idx*4;if(d[k+3]<25||Math.hypot(d[k]-br,d[k+1]-bg,d[k+2]-bb)<=tol){vis[idx]=1;q[qt++]=idx}};
 for(let x=0;x<W;x++){push(x,0);push(x,H-1)}
 for(let y=1;y<H-1;y++){push(0,y);push(W-1,y)}
 while(qh<qt){
  const idx=q[qh++],x=idx%W,y=(idx/W)|0;
  d[idx*4+3]=0;
  if(x>0)push(x-1,y);if(x<W-1)push(x+1,y);
  if(y>0)push(x,y-1);if(y<H-1)push(x,y+1);
 }
}
function imageToGeometry(img,depth,res,rmBg,tol){
 const iw=img.naturalWidth||img.width||1,ih=img.naturalHeight||img.height||1;
 const W=iw>=ih?res:Math.max(8,Math.round(res*iw/ih)),H=ih>=iw?res:Math.max(8,Math.round(res*ih/iw));
 const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.clearRect(0,0,W,H);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,W,H);
 const d=ctx.getImageData(0,0,W,H).data,n=W*H;
 if(rmBg)removeBgAlpha(d,W,H,tol);
 const h=new Float32Array(n),solid=new Uint8Array(n);
 for(let i=0;i<n;i++){
  const a=d[i*4+3];solid[i]=a>25?1:0;
  const lum=(.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2])/255;
  h[i]=solid[i]?depth*(.22+.78*lum):0;
 }
 const sx=3.2/(W-1),sy=sx,hh=(H-1)*sy/2,hw=(W-1)*sx/2;
 const pos=[],uv=[],col=[],tc=new THREE.Color();
 const V=(i,j,z)=>[i*sx-hw,(H-1-j)*sy-hh,z];
 const U=(i,j)=>[i/(W-1),1-j/(H-1)];
 const C=(i,j)=>{const k=(j*W+i)*4;tc.setRGB(d[k]/255,d[k+1]/255,d[k+2]/255,THREE.SRGBColorSpace);return[tc.r,tc.g,tc.b]};
 const T=(a,b,c2,ua,ub,uc,ca,cb,cc)=>{
  pos.push(...a,...b,...c2);uv.push(...ua,...ub,...uc);col.push(...ca,...cb,...cc);
 };
 const active=new Uint8Array((W-1)*(H-1));
 let anyActive=false;
 for(let j=0;j<H-1;j++)for(let i=0;i<W-1;i++){
  if(solid[j*W+i]+solid[j*W+i+1]+solid[(j+1)*W+i]+solid[(j+1)*W+i+1]>=3){active[j*(W-1)+i]=1;anyActive=true}
 }
 if(!anyActive)active.fill(1);
 for(let j=0;j<H-1;j++)for(let i=0;i<W-1;i++){
  if(!active[j*(W-1)+i])continue;
  const f00=V(i,j,h[j*W+i]),f10=V(i+1,j,h[j*W+i+1]),f01=V(i,j+1,h[(j+1)*W+i]),f11=V(i+1,j+1,h[(j+1)*W+i+1]);
  const b00=V(i,j,0),b10=V(i+1,j,0),b01=V(i,j+1,0),b11=V(i+1,j+1,0);
  const u00=U(i,j),u10=U(i+1,j),u01=U(i,j+1),u11=U(i+1,j+1);
  const c00=C(i,j),c10=C(i+1,j),c01=C(i,j+1),c11=C(i+1,j+1);
  T(f00,f01,f10,u00,u01,u10,c00,c01,c10);T(f10,f01,f11,u10,u01,u11,c10,c01,c11);
  T(b00,b10,b01,u00,u10,u01,c00,c10,c01);T(b10,b11,b01,u10,u11,u01,c10,c11,c01);
  const wall=(i1,j1,i2,j2)=>{
   const p=V(i1,j1,h[j1*W+i1]),q=V(i2,j2,h[j2*W+i2]),bp=V(i1,j1,0),bq=V(i2,j2,0),up=U(i1,j1),uq=U(i2,j2),cp=C(i1,j1),cq=C(i2,j2);
   T(bp,q,bq,up,uq,uq,cp,cq,cq);T(bp,p,q,up,up,uq,cp,cp,cq);
  };
  if(j===0||!active[(j-1)*(W-1)+i])wall(i,j,i+1,j);
  if(j===H-2||!active[(j+1)*(W-1)+i])wall(i+1,j+1,i,j+1);
  if(i===W-2||!active[j*(W-1)+i+1])wall(i+1,j,i+1,j+1);
  if(i===0||!active[j*(W-1)+i-1])wall(i,j+1,i,j);
 }
 const gm=new THREE.BufferGeometry();
 gm.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 gm.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 gm.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 gm.computeVertexNormals();
 return gm;
}
$('#svg').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const isSvg=f.type==='image/svg+xml'||/\.svg$/i.test(f.name||'');const isImg=f.type.startsWith('image/')||/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name||'');if(!isSvg&&isImg){if(f.size>25e6)return toast('Image is larger than 25 MB.');const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);logo=null;logoImg=im;$('#svgx').hidden=false;$('#imgopt').hidden=false;track('image');build()};im.onerror=()=>{URL.revokeObjectURL(u);toast('Could not read that image. Try a JPG, PNG, WebP or SVG file.')};im.src=u;return}try{if(f.size>2e6)throw 0;const data=new SVGLoader().parse(await f.text()),sh2=[];data.paths.forEach(p=>{const st=p.userData?.style||{};if(st.fill!=='none'&&st.fill!=='transparent')SVGLoader.createShapes(p).forEach(s=>{if(s.getPoints(8).length>=3)sh2.push(s)});if(st.stroke&&st.stroke!=='none'&&st.stroke!=='transparent'){const hw=Math.max(parseFloat(st.strokeWidth)||1,.5)/2;p.subPaths.forEach(sp=>{const s=strokeToShape(sp,hw);if(s)sh2.push(s)})}});if(!sh2.length)data.paths.forEach(p=>p.subPaths.forEach(sp=>{const s=strokeToShape(sp,1);if(s)sh2.push(s)}));if(!sh2.length)throw 0;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;const sampled=sh2.map(s=>({pts:s.getPoints(24),holes:s.holes.map(h=>h.getPoints(24))}));for(const item of sampled)for(const p of item.pts){if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.y<y0)y0=p.y;if(p.y>y1)y1=p.y}const k=3/Math.max(x1-x0,y1-y0,1e-6),T=p=>new THREE.Vector2((p.x-(x0+x1)/2)*k,-(p.y-(y0+y1)/2)*k);logo=sampled.filter(item=>item.pts.length>=3).map(item=>{const m=new THREE.Shape(item.pts.map(T));m.holes=item.holes.filter(h=>h.length>=3).map(h=>new THREE.Path(h.map(T)));return m});if(!logo.length)throw 0;logoImg=null;$('#svgx').hidden=false;$('#imgopt').hidden=true;track('svg');build()}catch(err){toast('That SVG could not be read. Use a valid SVG file under 2 MB.')}};
const slug=()=>(v('txt').trim().split('\n')[0].toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'3d-text');
const save=(b,nm)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nm;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('#exp').onclick=()=>{
 if(!group.children.length)return toast('Nothing to export yet. Type some text first.');
 const f=v('fmt'),done=(b,x)=>{save(b,slug()+x);toast('Exported '+slug()+x,'ok');track('export',f)};
 if(NOTE[cur]&&['Glass','Wireframe','Toon'].includes(cur))toast(NOTE[cur],'warn');
 try{group.updateMatrixWorld(true);
  if(f==='glb')new GLTFExporter().parse(group,r=>done(new Blob([r],{type:'model/gltf-binary'}),'.glb'),()=>toast('Export failed. Please try again.'),{binary:true});
  else if(f==='stl')done(new Blob([new STLExporter().parse(group,{binary:true})]),'.stl');
  else done(new Blob([new OBJExporter().parse(group)],{type:'text/plain'}),'.obj')}catch(e){toast('Export failed. Please try again.')}};
function snap(k,solid){const s=$('.stage'),w=s.clientWidth,h=s.clientHeight;renderer.setPixelRatio(1);renderer.setSize(w*k,h*k,false);renderer.render(scene,cam);const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const x=c.getContext('2d');if(solid){x.fillStyle=getComputedStyle(s).backgroundColor;x.fillRect(0,0,c.width,c.height)}x.drawImage(renderer.domElement,0,0);pr();return c}
$('#png').onclick=()=>{if(!renderer)return toast('The preview is unavailable, so a snapshot cannot be taken.');try{snap(+v('sc'),v('pb')==='s').toBlob(b=>b?(save(b,slug()+'.png'),toast('PNG saved.','ok'),track('png')):toast('Could not create the PNG. Try a smaller size.'))}catch(e){pr();toast('Could not create the PNG. Try a smaller size.')}};
const IDS=['txt','font','depth','bevel','seg','sp','ln','lt','la','col','col2','fmt','sc','pb'],TG=['ital','spin','grad','plate','shadow','perf'];
const gs=()=>({v:Object.fromEntries(IDS.map(i=>[i,v(i)])),t:Object.fromEntries(TG.map(i=>[i,on(i)])),m:cur,u:userCol});
function ap(s){IDS.forEach(i=>{if(s.v[i]!=null){$('#'+i).value=s.v[i];const o=$('#o_'+i);if(o)o.textContent=s.v[i]}});TG.forEach(i=>$('#'+i).setAttribute('aria-pressed',!!s.t[i]));if(P[s.m])cur=s.m;userCol=!!s.u;if(!FN[v('font')])$('#font').value=lastFont;mp();lp();if(ctl)ctl.autoRotate=on('spin');sh.visible=on('shadow');pr();build()}
$('#share').onclick=async()=>{history.replaceState(null,'','#d='+btoa(unescape(encodeURIComponent(JSON.stringify(gs())))));try{await navigator.clipboard.writeText(location.href);toast('Link copied. Anyone with it sees your design.','ok')}catch(e){toast('Could not copy automatically. Copy the link from the address bar.','warn')}track('share')};
$('#sv').onclick=()=>{try{localStorage.setItem('d3',JSON.stringify(gs()));toast('Design saved in this browser.','ok')}catch(e){toast('Could not save. Browser storage may be blocked.')}};
$('#ld').onclick=()=>{try{const s=localStorage.getItem('d3');if(!s)return toast('No saved design found yet. Press Save first.');ap(JSON.parse(s))}catch(e){toast('The saved design could not be loaded.')}};
let dp;addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;$('#inst').hidden=false});
$('#inst').onclick=async()=>{if(!dp)return;dp.prompt();await dp.userChoice;dp=null;$('#inst').hidden=true;track('install')};
function tour(){if(!window.introJs)return toast('The guided tour could not be loaded. Check your connection.');const d=()=>{try{localStorage.setItem('tour3d','1')}catch(e){}};introJs().setOptions({nextLabel:'Next',prevLabel:'Back',doneLabel:'Done',showProgress:true,scrollToElement:true}).oncomplete(d).onexit(d).start()}
$('#help').onclick=tour;
lp();applyMat();
let first=null;try{first=location.hash.startsWith('#d=')?JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3))))):null}catch(e){toast('That share link could not be read, so the default design was loaded.','warn')}
if(first)ap(first);else build().then(()=>{let s;try{s=localStorage.getItem('tour3d')}catch(e){}if(!s)setTimeout(tour,900)});
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{}));
