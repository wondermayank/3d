const $=id=>document.getElementById(id),LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}};
const HI={'Take a tour':'टूर देखें','Your model':'आपका मॉडल','Print settings':'प्रिंट सेटिंग्स','Estimate':'अनुमान','Try sample cube':'सैंपल क्यूब','Copy summary':'सारांश कॉपी करें','STL units':'STL इकाई','Scale (%)':'स्केल (%)','Material':'मटेरियल','Density (g/cm3)':'घनत्व (g/cm3)','Wall count':'दीवारों की संख्या','Currency':'मुद्रा','Filament price per kg':'फिलामेंट कीमत प्रति किलो','Profit margin (%)':'मुनाफ़ा (%)','Quantity':'मात्रा','Model volume':'मॉडल आयतन','Filament weight':'फिलामेंट वज़न','Filament length':'फिलामेंट लंबाई','Print time':'प्रिंट समय','Material cost':'मटेरियल लागत','Cost per part':'प्रति पीस लागत','Total cost':'कुल लागत','Drop STL, OBJ or 3MF files here':'STL, OBJ या 3MF फ़ाइल यहाँ डालें','Batch and quote':'बैच और कोटेशन','Print quote':'कोटेशन प्रिंट करें','Copy share link':'शेयर लिंक कॉपी करें','Clear batch':'बैच साफ़ करें','Shop name':'दुकान का नाम','Delivery fee':'डिलीवरी शुल्क','Printer type':'प्रिंटर प्रकार','Printer':'प्रिंटर','Layer height (mm)':'लेयर ऊँचाई (mm)','Electricity rate per kWh':'बिजली दर प्रति kWh','Power (watts)':'बिजली (वाट)','Calibrate':'कैलिब्रेट करें','Remove':'हटाएँ','Dark mode':'डार्क मोड','Light mode':'लाइट मोड','Item':'आइटम','Weight':'वज़न','Time':'समय','Per part':'प्रति पीस','Total':'कुल','Volume, weight and cost from any STL':'किसी भी STL से आयतन, वज़न और लागत','Add a model to begin':'शुरू करने के लिए मॉडल जोड़ें','Preview appears here':'प्रीव्यू यहाँ दिखेगा'};
let lang=LS('lang')||'en',items=[],cur=0,spin=true,rx=-.5,ry=.7,cal=+LS('cal')||1,lastE=null,lastErr='';
const T=s=>lang==='hi'&&HI[s]||s,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(m,t){const d=document.createElement('div');d.className='toast '+(t||'');d.textContent=m;$('toasts').appendChild(d);setTimeout(()=>d.remove(),4800)}
/* parsers */
function parseSTL(buf){const dv=new DataView(buf);
 if(buf.byteLength>=84){const n=dv.getUint32(80,true);if(n>0&&84+n*50===buf.byteLength){const a=new Float32Array(n*9);let o=84,k=0;for(let i=0;i<n;i++){o+=12;for(let j=0;j<9;j++){a[k++]=dv.getFloat32(o,true);o+=4}o+=2}return a}}
 const re=/vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g,t=new TextDecoder().decode(buf),o=[];let m;while((m=re.exec(t)))o.push(+m[1],+m[2],+m[3]);
 if(!o.length||o.length%9)throw 0;return Float32Array.from(o)}
function parseOBJ(t){const v=[],o=[];for(const l of t.split('\n')){const p=l.trim().split(/\s+/);if(p[0]==='v')v.push([+p[1],+p[2],+p[3]]);else if(p[0]==='f'){const ix=p.slice(1).map(s=>{const n=parseInt(s);return n<0?v.length+n:n-1});for(let i=1;i<ix.length-1;i++)for(const j of[ix[0],ix[i],ix[i+1]]){if(!v[j])throw 0;o.push(...v[j])}}}if(!o.length)throw 0;return Float32Array.from(o)}
async function parse3MF(buf){const dv=new DataView(buf),u8=new Uint8Array(buf),o=[];let e=buf.byteLength-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw 0;
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
 for(let i=0;i<n;i++){const m=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true),name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));p+=46+nl+el+cl;if(!/\.model$/i.test(name))continue;
  const s=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);let d=u8.subarray(s,s+cs);if(m===8)d=new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const x=new DOMParser().parseFromString(new TextDecoder().decode(d),'application/xml');
  for(const me of x.getElementsByTagName('mesh')){const V=[...me.getElementsByTagName('vertex')].map(a=>[+a.getAttribute('x'),+a.getAttribute('y'),+a.getAttribute('z')]);for(const t of me.getElementsByTagName('triangle'))for(const k of['v1','v2','v3'])o.push(...V[+t.getAttribute(k)])}}
 if(!o.length)throw 0;return Float32Array.from(o)}
/* analysis */
function analyze(a){let v=0,s=0;const mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0];
 for(let i=0;i<a.length;i+=9){const ax=a[i],ay=a[i+1],az=a[i+2],bx=a[i+3],by=a[i+4],bz=a[i+5],cx=a[i+6],cy=a[i+7],cz=a[i+8];
  v+=(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6;
  const ux=bx-ax,uy=by-ay,uz=bz-az,wx=cx-ax,wy=cy-ay,wz=cz-az;s+=.5*Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx);
  for(let j=0;j<9;j+=3)for(let k=0;k<3;k++){const p=a[i+j+k];if(p<mn[k])mn[k]=p;if(p>mx[k])mx[k]=p}}
 if(![v,s,...mn,...mx].every(isFinite))throw 0;
 let ov=0;for(let i=0;i<a.length;i+=9){const ux=a[i+3]-a[i],uy=a[i+4]-a[i+1],wx=a[i+6]-a[i],wy=a[i+7]-a[i+1],uz=a[i+5]-a[i+2],wz=a[i+8]-a[i+2],c=ux*wy-uy*wx,ar=.5*Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,c);
  if(ar>0&&c/(2*ar)<-.7071){const h=(a[i+2]+a[i+5]+a[i+8])/3-mn[2];if(h>.3)ov+=.5*Math.abs(c)*h*.12}}
 return{V:Math.abs(v),sv:v,A:s,mn,mx,ov,d:[mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]]}}
function health(a,b){const o=[],n=a.length/9;if(b.sv<0)o.push('Normals look flipped (inside-out mesh). Volume was corrected.');
 if(n<=4e5){const ids=new Map(),ed=new Map(),id=i=>{const k=Math.round(a[i]*1e3)+','+Math.round(a[i+1]*1e3)+','+Math.round(a[i+2]*1e3);let v=ids.get(k);if(v===undefined){v=ids.size;ids.set(k,v)}return v};
  for(let t=0;t<n;t++){const v=[id(t*9),id(t*9+3),id(t*9+6)];for(let j=0;j<3;j++){const p=v[j],q=v[(j+1)%3];if(p===q)continue;const k=p<q?p*2097152+q:q*2097152+p;ed.set(k,(ed.get(k)||0)+1)}}
  let op=0,nm=0;ed.forEach(c=>{if(c===1)op++;else if(c>2)nm++});if(op)o.push(op+' open edges: the mesh has holes, so volume may be off.');if(nm)o.push(nm+' non-manifold edges: fix them in your slicer.')}
 return o}
async function addFile(f){
 const ext=((f.name.match(/\.(\w+)$/)||[])[1]||'').toLowerCase();
 if(!['stl','obj','3mf'].includes(ext))return toast('Only STL, OBJ and 3MF files are supported. Export your model in one of these formats.');
 if(f.size>2e8)return toast('File is larger than 200 MB. Simplify the mesh and try again.');
 try{const buf=await f.arrayBuffer();if(!buf.byteLength)throw 0;
  const a=ext==='stl'?parseSTL(buf):ext==='obj'?parseOBJ(new TextDecoder().decode(buf)):await parse3MF(buf),b=analyze(a);if(b.V<=0)throw 1;
  items.push({name:f.name,tris:a,b,h:health(a,b)});cur=items.length-1;spin=true;
  if(Math.max(...b.d)>1000&&$('unit').value==='1')toast('This model is over 1000 mm wide. If it was exported in metres or inches, change STL units.','warn');else toast('Loaded '+f.name,'ok');
  calc()}catch(e){toast(e===1?'This model has no enclosed volume. Check that the mesh is closed and try again.':'Could not read '+f.name+'. Export it again as binary or ASCII STL, OBJ or 3MF.')}}
async function pick(fl){for(const f of fl)await addFile(f)}
function cube(){const s=20,P=[[0,0,0],[s,0,0],[s,s,0],[0,s,0],[0,0,s],[s,0,s],[s,s,s],[0,s,s]],F=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[2,3,7],[2,7,6],[1,2,6],[1,6,5],[3,0,4],[3,4,7]];
 return 'solid cube\n'+F.map(f=>'facet normal 0 0 0\nouter loop\n'+f.map(i=>'vertex '+P[i].join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid'}
/* estimate */
const R={scale:[1,1000],den:[.5,5],wal:[1,20],sup:[0,200],prc:[0,1e7],hr:[0,1e6],mk:[0,1000],qty:[1,1e4],lh:[.01,1],lw:[.1,2],tb:[0,20],pspd:[5,500],watts:[10,5000],kwh:[0,1000],cure:[.5,120],wash:[0,1e5],gst:[0,100],dlv:[0,1e6]};
function F(){const f={},bad=[];for(const k in R){const el=$(k),v=parseFloat(el.value);if(!isFinite(v)||v<R[k][0]||v>R[k][1]){el.setAttribute('aria-invalid','true');bad.push(k)}else{el.removeAttribute('aria-invalid');f[k]=v}}
 if(bad.length){const s=bad.join();if(s!==lastErr)toast('Some settings are empty or out of range. Check the fields marked in red.');lastErr=s;return null}lastErr='';return f}
function est(it,f){const k=parseFloat($('unit').value)*f.scale/100,V=it.b.V*k**3,A=it.b.A*k*k,H=it.b.d[2]*k,resin=$('tech').value==='r',inf=+$('inf').value/100;
 let core=V;if(!resin){const shell=Math.min(V,A*f.wal*f.lw+2*f.tb*f.lh*V/Math.max(H,.1));core=shell+(V-shell)*inf}
 const sv=$('auto').checked?it.b.ov*k**3:0,used=core*(1+f.sup/100)+sv,gr=used/1000*f.den,
  hrs=resin?H/f.lh*(f.cure+4)/3600:used/(f.lw*f.lh*f.pspd*.7)/3600,mat=gr*cal/1000*f.prc,el=hrs*f.watts/1000*f.kwh,
  part=(mat+el+hrs*f.hr+(resin?f.wash:0))*(1+f.mk/100);
 return{V,A,gr,g:gr*cal,len:used/2.405/1000*cal,hrs,mat,el,part,sv,d:it.b.d.map(x=>x*k)}}
function calc(){
 const ids=['rVol','rWt','rLen','rTime','rMat','rPart','rTot'];
 $('hint').textContent=items.length?items[cur].name+' - drag to rotate':T('Preview appears here');
 $('calv').textContent='Calibration x'+cal.toFixed(2);
 if(!items.length){ids.forEach(i=>$(i).textContent='-');['dims','tri','area'].forEach(i=>$(i).textContent='-');$('rNote').textContent=T('Add a model to begin');$('tbl').innerHTML='';$('health').textContent='';lastE=null;return}
 const f=F();if(!f)return;
 const c=$('cur').value,m=x=>c+x.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}),tm=h=>Math.floor(h)+' h '+Math.round(h%1*60)+' min',it=items[cur],e=est(it,f);lastE=e;
 $('rVol').textContent=(e.V/1000).toFixed(2)+' cm3';$('rWt').textContent=e.g.toFixed(1)+' g';$('rLen').textContent=$('tech').value==='r'?'-':e.len.toFixed(2)+' m';
 $('rTime').textContent=tm(e.hrs);$('rMat').textContent=m(e.mat);$('rPart').textContent=m(e.part);
 $('dims').textContent=e.d.map(x=>x.toFixed(1)).join(' x ')+' mm';$('tri').textContent=(it.tris.length/9).toLocaleString();$('area').textContent=(e.A/100).toFixed(1)+' cm2';
 const msgs=[...it.h],B=$('prn').value.split(',').map(Number),d=e.d;
 if(Math.max(...d)<5)msgs.push('Tiny part (under 5 mm). Check STL units.');
 if(!((d[0]<=B[0]&&d[1]<=B[1]||d[0]<=B[1]&&d[1]<=B[0])&&d[2]<=B[2]))msgs.push('Does not fit the '+$('prn').selectedOptions[0].text+' bed. Scale to about '+Math.floor(Math.min(B[0]/d[0],B[1]/d[1],B[2]/d[2])*100)+'% or split the model.');
 if(msgs.length&&!it.w){it.w=1;toast(msgs[0],'warn')}
 $('health').textContent=msgs.length?msgs.join(' '):'Mesh looks healthy and fits the bed.';
 let sub=0;const rows=items.map((x,i)=>{const q=est(x,f),l=q.part*f.qty;sub+=l;return `<tr data-i="${i}" class="${i===cur?'on':''}"><td>${esc(x.name)}</td><td>${q.g.toFixed(1)} g</td><td>${tm(q.hrs)}</td><td>${m(q.part)}</td><td>${m(l)}</td><td><button class="btn rm" data-r="${i}" type="button">${T('Remove')}</button></td></tr>`}).join('');
 $('tbl').innerHTML=`<thead><tr>${['Item','Weight','Time','Per part','Total'].map(h=>'<th>'+T(h)+'</th>').join('')}<th></th></tr></thead><tbody>${rows}</tbody>`;
 const gs=(sub+f.dlv)*f.gst/100;$('rTot').textContent=m(sub+f.dlv+gs);$('rNote').textContent=items.length+' file(s) x '+f.qty+(f.gst?', GST '+f.gst+'%':'')+(f.dlv?', delivery '+m(f.dlv):'')}
/* quote and share */
function quote(){if(!items.length)return toast('Add at least one model to create a quote.');const f=F();if(!f)return;
 const c=$('cur').value,m=x=>c+x.toFixed(2);let sub=0;
 const rows=items.map(it=>{const e=est(it,f),l=e.part*f.qty;sub+=l;return `<tr><td>${esc(it.name)}</td><td>${f.qty}</td><td>${m(e.part)}</td><td>${m(l)}</td></tr>`}).join(''),g=(sub+f.dlv)*f.gst/100;
 const html=`<!doctype html><meta charset="utf-8"><title>Quote</title><style>body{font:15px Arial,sans-serif;margin:40px;color:#111}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:10px;border-bottom:1px solid #ccc;text-align:left}.r{text-align:right}</style><h1>${esc($('shop').value||'3D Print Quote')}</h1><p>Quote date: ${new Date().toLocaleDateString()}</p><table><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr>${rows}</table><p class="r">Subtotal: ${m(sub)}<br>Delivery: ${m(f.dlv)}<br>GST (${f.gst}%): ${m(g)}<br><b>Total: ${m(sub+f.dlv+g)}</b></p><p>Prepared with 3d.wondermayank.in/3d-printing</p>`;
 const fr=document.createElement('iframe');fr.style.cssText='position:fixed;width:0;height:0;border:0';document.body.appendChild(fr);fr.contentDocument.write(html);fr.contentDocument.close();
 setTimeout(()=>{fr.contentWindow.focus();fr.contentWindow.print();setTimeout(()=>fr.remove(),3000)},300);toast('Choose Save as PDF in the print window.','ok')}
const IDS=['unit','scale','mat','den','inf','wal','sup','auto','tech','prn','lh','lw','tb','pspd','watts','kwh','cure','wash','cur','prc','hr','mk','qty','shop','gst','dlv'];
const gv=e=>e.type==='checkbox'?(e.checked?'1':'0'):e.value,sv=(e,v)=>{if(e.type==='checkbox')e.checked=v==='1';else e.value=v};
const persist=()=>LS('pr',JSON.stringify(Object.fromEntries(IDS.map(i=>[i,gv($(i))]))));
const pdef=()=>{const p=$('prn').value.split(',');$('watts').value=p[3];$('pspd').value=p[4]};
/* theme and language */
function theme(t){document.documentElement.dataset.theme=t;LS('theme',t);$('theme').textContent=T(t==='dark'?'Light mode':'Dark mode')}
function tr(){document.querySelectorAll('label:not(.nt),h2,small,.btn:not(.nt),.sub:not(.nt),.drop b,.note:not(.nt)').forEach(el=>{if(el.children.length)return;if(!el.dataset.en)el.dataset.en=el.textContent;const t=el.dataset.en;el.textContent=lang==='hi'&&HI[t]?HI[t]:t})}
function setLang(l){lang=l;LS('lang',l);document.documentElement.lang=l;$('lang').textContent=l==='hi'?'English':'हिन्दी';tr();theme(document.documentElement.dataset.theme||'light');calc()}
/* init */
try{const P=JSON.parse(LS('pr')||'{}');IDS.forEach(i=>{if(i in P)sv($(i),P[i])})}catch(e){}
const H=new URLSearchParams(location.hash.slice(1));IDS.forEach(i=>{if(H.has(i))sv($(i),H.get(i))});$('infv').textContent=$('inf').value;
document.querySelectorAll('input:not(#file),select').forEach(el=>el.addEventListener('input',()=>{const id=el.id;
 if(id==='inf')$('infv').textContent=el.value;if(id==='mat')$('den').value=el.value;if(id==='prn')pdef();
 if(id==='tech'){const r=el.value==='r';$('lh').value=r?.05:.2;$('den').value=r?1.1:$('mat').value;$('prn').selectedIndex=r?3:0;pdef()}
 persist();calc()}));
const drop=$('drop'),fi=$('file');
drop.onclick=()=>fi.click();drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fi.click()}};
fi.onchange=()=>{pick([...fi.files]);fi.value=''};
['dragover','dragenter'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,()=>drop.classList.remove('over')));
drop.addEventListener('drop',e=>{e.preventDefault();pick([...e.dataTransfer.files])});
$('sample').onclick=()=>addFile(new File([cube()],'sample-cube-20mm.stl'));
$('copy').onclick=async()=>{if(!items.length)return toast('Nothing to copy yet. Add a model first.');
 const t=`3D print estimate for ${items[cur].name}\nSize: ${$('dims').textContent}\nVolume: ${$('rVol').textContent}\nWeight: ${$('rWt').textContent}\nTime: ${$('rTime').textContent}\nTotal cost: ${$('rTot').textContent}\nMade with 3d.wondermayank.in/3d-printing`;
 try{await navigator.clipboard.writeText(t);toast('Summary copied','ok')}catch(e){toast('Copy is blocked by your browser. Select the numbers and copy them manually.')}};
$('quote').onclick=quote;
$('clr').onclick=()=>{items=[];cur=0;calc()};
$('link').onclick=async()=>{const p=new URLSearchParams();IDS.forEach(i=>p.set(i,gv($(i))));try{await navigator.clipboard.writeText(location.origin+location.pathname+'#'+p);toast('Share link copied. Models are not included, only settings.','ok')}catch(e){toast('Copy is blocked by your browser.')}};
$('calb').onclick=()=>{const a=parseFloat($('act').value);
 if(!a||a<=0){cal=1;LS('cal','1');toast('Calibration reset','ok');return calc()}
 const f=F();if(!f||!items.length)return toast('Add a model first, then enter the real printed weight.');
 cal=Math.min(3,Math.max(.3,a/est(items[cur],f).gr));LS('cal',String(cal));toast('Calibration saved: x'+cal.toFixed(2),'ok');calc()};
$('tbl').onclick=e=>{const r=e.target.closest('[data-r]');if(r){items.splice(+r.dataset.r,1);cur=Math.max(0,Math.min(cur,items.length-1));return calc()}const t=e.target.closest('tr[data-i]');if(t){cur=+t.dataset.i;spin=true;calc()}};
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('lang').onclick=()=>setLang(lang==='hi'?'en':'hi');
/* shaded preview */
const cv=$('cv'),cx=cv.getContext('2d');let drag=null;
cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];spin=false;cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!drag)return;ry+=(e.clientX-drag[0])*.01;rx+=(e.clientY-drag[1])*.01;drag=[e.clientX,e.clientY]});
cv.addEventListener('pointerup',()=>drag=null);
function draw(){const w=cv.clientWidth,h=cv.clientHeight,d=devicePixelRatio||1;if(cv.width!==Math.round(w*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
 cx.setTransform(d,0,0,d,0,0);cx.clearRect(0,0,w,h);
 if(items.length){const it=items[cur],b=it.b,a=it.tris;if(spin)ry+=.006;
  const dk=document.documentElement.dataset.theme==='dark',col=dk?[110,163,255]:[29,95,216],c=b.mn.map((m,i)=>(m+b.mx[i])/2),sc=Math.min(w,h)*.34/(Math.max(...b.d)/2),sx=Math.sin(rx),cxr=Math.cos(rx),sy=Math.sin(ry),cy=Math.cos(ry);
  const V=(x,y,z)=>{x-=c[0];const Y=z-c[2],Z=-(y-c[1]),x1=x*cy+Z*sy,z1=-x*sy+Z*cy;return[x1,Y*cxr-z1*sx,Y*sx+z1*cxr]},S=p=>[w/2+p[0]*sc,h/2-p[1]*sc];
  const n=a.length/9,st=Math.max(1,Math.ceil(n/4000)),L=[.35,.55,.76],list=[];
  for(let t=0;t<n;t+=st){const i=t*9,p=[V(a[i],a[i+1],a[i+2]),V(a[i+3],a[i+4],a[i+5]),V(a[i+6],a[i+7],a[i+8])],u=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],v=[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]],
   nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],l=Math.hypot(nx,ny,nz)||1;
   list.push([(p[0][2]+p[1][2]+p[2][2])/3,Math.abs((nx*L[0]+ny*L[1]+nz*L[2])/l),p])}
  list.sort((x,y)=>x[0]-y[0]);cx.lineWidth=.6;
  for(const q of list){const s=.3+.7*q[1],cl=`rgb(${col.map(x=>Math.round(x*s)).join(',')})`,P=q[2].map(S);cx.fillStyle=cx.strokeStyle=cl;cx.beginPath();cx.moveTo(P[0][0],P[0][1]);cx.lineTo(P[1][0],P[1][1]);cx.lineTo(P[2][0],P[2][1]);cx.closePath();cx.fill();cx.stroke()}
  const K=i=>S(V(i&1?b.mx[0]:b.mn[0],i&2?b.mx[1]:b.mn[1],i&4?b.mx[2]:b.mn[2]));cx.strokeStyle=dk?'rgba(200,215,230,.7)':'rgba(60,80,100,.7)';cx.fillStyle=cx.strokeStyle;cx.lineWidth=1;cx.setLineDash([4,4]);cx.font='600 11px Figtree,sans-serif';
  for(let i=0;i<8;i++)for(const bt of[1,2,4])if(!(i&bt)){const A=K(i),B=K(i|bt);cx.beginPath();cx.moveTo(A[0],A[1]);cx.lineTo(B[0],B[1]);cx.stroke();
   if(lastE&&i===0){const ax=bt===1?0:bt===2?1:2;cx.fillText((ax===2?'Z ':ax?'Y ':'X ')+lastE.d[ax].toFixed(1)+' mm',(A[0]+B[0])/2+4,(A[1]+B[1])/2-4)}}
  cx.setLineDash([])}
 requestAnimationFrame(draw)}
draw();
function tour(){if(typeof introJs!=='function')return toast('The guided tour could not load. Refresh the page and try again.');introJs().setOptions({showProgress:true,showBullets:false,scrollToElement:true,exitOnOverlayClick:false}).start()}
$('tour').onclick=tour;
if(LS('3dph-tour')===null){LS('3dph-tour','1');setTimeout(tour,700)}
theme(LS('theme')||'light');if(lang==='hi')setLang('hi');else tr();calc();
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
if('launchQueue' in window)launchQueue.setConsumer(async p=>{for(const h of p.files)addFile(await h.getFile())});
(async()=>{if(/[?&]shared=/.test(location.search)&&window.caches){try{const c=await caches.open('3dph-share');for(const r of await c.keys()){const bl=await(await c.match(r)).blob();await c.delete(r);await addFile(new File([bl],decodeURIComponent(r.url.split('/').pop())))}history.replaceState(null,'',location.pathname)}catch(e){toast('Could not open the shared file.')}}})();
