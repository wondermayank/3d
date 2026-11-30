/* WonderFX v2 - particle engine by wondermayank (wondermayank.in) */
(function(g){'use strict';
var TAU=Math.PI*2,D=g.document,REG={},CAP=/Mobi|Android/i.test(g.navigator.userAgent)?700:1800,RM=!!(g.matchMedia&&g.matchMedia('(prefers-reduced-motion: reduce)').matches),C=['#ff5d8f','#ffd166','#06d6a0','#4cc9f0','#b388ff'];
function merge(){return Object.assign.apply(Object,[{}].concat([].slice.call(arguments)))}
var DEF={shape:'circle',pattern:'random',count:100,speed:6,size:3,gravity:.07,life:90,spread:360,colors:['#ff595e','#ffca3a','#8ac926','#1982c4','#ffffff'],trail:true,rocket:false,crackle:false,twinkle:false,double:false,drag:.97,wind:0,turb:0,bounce:0,spin:.2,tlen:.5,se:1,cend:'',glow:false,sound:false,emit:-1,emitP:.35,sub:false,emoji:'✨',text:'',pts:null,delay:0,dx:0,dy:0,on:true};
var P={confetti:merge(DEF,{shape:'rect',count:120,speed:8,size:6,gravity:.25,life:140,spread:120,colors:C,trail:false,drag:.975,spin:.5}),firework:merge(DEF,{count:120,rocket:true,crackle:true}),sparkles:merge(DEF,{shape:'star',count:40,speed:2.5,size:5,gravity:-.02,life:70,colors:['#fff3b0','#ffd166','#ffffff','#f4a8ff'],trail:false,twinkle:true,drag:.965})};
var CR=merge(DEF,{life:14,size:1.4,gravity:0,drag:.94,colors:['#ffffff'],trail:false});
function rng(s){s=s>>>0||1;return function(){s=(s+0x6D2B79F5)>>>0;var t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function rgb(h){var m=/^#([0-9a-f]{6})$/i.exec(h||'');return m?[parseInt(m[1].slice(0,2),16),parseInt(m[1].slice(2,4),16),parseInt(m[1].slice(4),16)]:[255,255,255]}
var AC;function snd(k){if(AC===0||g.WonderFX&&g.WonderFX.mute)return;try{AC=AC||new(g.AudioContext||g.webkitAudioContext)();var t=AC.currentTime,n=AC.sampleRate*(k?.7:1)|0,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0),i,s=AC.createBufferSource(),f=AC.createBiquadFilter(),v=AC.createGain();for(i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,k?1.2:3);s.buffer=b;f.type='lowpass';f.frequency.setValueAtTime(k?500:1400,t);f.frequency.exponentialRampToValueAtTime(k?3500:70,t+(k?.7:.9));v.gain.value=k?.12:.4;s.connect(f);f.connect(v);v.connect(AC.destination);s.start()}catch(e){AC=0}}
var TC={};function textPts(t){if(TC[t])return TC[t];var c=D.createElement('canvas'),x,w,sz=60,d,o=[],j,st;c.width=240;c.height=80;x=c.getContext('2d');x.font='bold 60px system-ui,Arial';w=x.measureText(t).width;sz=Math.min(60,60*228/Math.max(w,1));x.font='bold '+sz+'px system-ui,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(t,120,40);d=x.getImageData(0,0,240,80).data;for(j=0;j<19200;j+=2){if(d[j*4+3]>128&&((j%240)%3===0)&&(((j/240)|0)%3===0))o.push([((j%240)-120)/120,(((j/240)|0)-40)/120])}st=Math.ceil(o.length/450);return TC[t]=o.filter(function(_,i){return i%st===0})}
function Engine(c){var s=this;s.c=c;s.x=c.getContext('2d');s.p=[];s.run=false;s.ts=1;s.paused=false;s.once=false;s.fps=60;s.peak=0;s.lt=0;s.force=false;s.R=Math.random;s.t=function(){s.tick()};s.rs();D.addEventListener('visibilitychange',function(){if(!D.hidden&&s.p.length)s.go()})}
Engine.prototype.rs=function(){var d=Math.min(g.devicePixelRatio||1,2),r=this.c.getBoundingClientRect();this.w=r.width;this.h=r.height;this.c.width=r.width*d;this.c.height=r.height*d;this.x.setTransform(d,0,0,d,0,0)};
Engine.prototype.play=function(cfg,x,y){if(RM&&!this.force)return;x=x==null?this.w/2:x;y=y==null?this.h*.4:y;this.R=cfg&&cfg.seed?rng(cfg.seed):Math.random;this._p(cfg,x,y);this.go()};
Engine.prototype._p=function(cfg,x,y){var s=this;
 if(cfg&&cfg.layers){var ls=cfg.layers;ls.forEach(function(l){if(l.on===false||l.sub)return;var c=merge(l,{layers:null}),e=ls[l.emit];if(e)c._e=merge(DEF,e,{layers:null,rocket:false,emit:-1,double:false,count:Math.min(e.count||12,14)});var f=function(){s._p(c,x+(l.dx||0),y+(l.dy||0));s.go()};l.delay>0?setTimeout(f,l.delay):f()});return}
 cfg=merge(DEF,cfg||{});
 if(cfg.rocket){this.p.push({rk:1,x:x,y:this.h,vx:0,vy:-Math.sqrt(2*.25*Math.max(this.h-y,40)),g:.25,cfg:cfg});if(cfg.sound)snd(1)}else this.burst(cfg,x,y);
 if(cfg.double){var c2=merge(cfg,{count:Math.round(cfg.count*.6),double:false});setTimeout(function(){s._p(c2,x+30,y);s.go()},cfg.rocket?500:350)}};
Engine.prototype.burst=function(c,x,y){var n=c.count,i,a,v,t,m,R=this.R,pt;if(c.sound)snd(0);
 if(c.pattern==='text'||c.pattern==='img'){pt=c.pattern==='img'?(c.pts||[]):textPts(c.text||'WOW');v=c.speed*22*(1-c.drag);for(i=0;i<pt.length;i++)this.add(c,x,y,pt[i][0]*v,pt[i][1]*v);return}
 for(i=0;i<n;i++){
  if(c.pattern==='heart'){t=i/n*TAU;m=c.speed/14;this.add(c,x,y,16*Math.pow(Math.sin(t),3)*m,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*m);continue}
  if(c.pattern==='ring'){a=i/n*TAU;v=c.speed}else{a=-Math.PI/2+(R()-.5)*c.spread*Math.PI/180;v=c.speed*(.3+R()*.7)}
  this.add(c,x,y,Math.cos(a)*v,Math.sin(a)*v)}};
Engine.prototype.add=function(c,x,y,vx,vy){if(this.p.length>CAP)return;var R=this.R,l=c.life*(.7+R()*.6),cl=c.colors&&c.colors.length?c.colors:C,col=cl[R()*cl.length|0];
 this.p.push({x:x,y:y,vx:vx,vy:vy,g:c.gravity,d:c.drag,w:c.wind,tb:c.turb,bn:c.bounce,life:l,max:l,col:col,c0:rgb(col),c1:c.cend?rgb(c.cend):null,size:c.size*(.6+R()*.8),se:c.se,sh:c.shape,em:c.emoji,tf:c.trail?.5-.45*c.tlen:0,gl:c.glow,tw:c.twinkle,cr:c.crackle,ec:c._e,ep:c.emitP,rot:R()*TAU,vr:(R()-.5)*c.spin*2})};
Engine.prototype.go=function(){if(!this.run){this.run=true;g.requestAnimationFrame(this.t)}};
function star(x,s){x.beginPath();for(var i=0;i<8;i++){var r=i%2?s*.35:s*1.4,a=i*Math.PI/4;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill()}
Engine.prototype.tick=function(){if(D.hidden){this.run=false;return}
 var n=g.performance.now(),d0=this.lt?n-this.lt:16.7,x=this.x,p=this.p,R=this.R,dt=this.paused?(this.once?1:0):this.ts,tf=1,i,q,al,s,f,k;this.lt=n;if(d0>0)this.fps+=(1000/d0-this.fps)*.08;this.once=false;
 for(i=0;i<p.length;i++){f=p[i].rk?.3:p[i].tf;if(f&&f<tf)tf=f}
 x.globalAlpha=1;x.globalCompositeOperation='source-over';
 if(tf<1){x.globalCompositeOperation='destination-out';x.fillStyle='rgba(0,0,0,'+tf+')';x.fillRect(0,0,this.w,this.h);x.globalCompositeOperation='source-over'}else x.clearRect(0,0,this.w,this.h);
 for(i=p.length-1;i>=0;i--){q=p[i];
  if(q.rk){q.vy+=q.g*dt;q.y+=q.vy*dt;x.fillStyle='#fff';x.beginPath();x.arc(q.x,q.y,2.2,0,TAU);x.fill();if(q.vy>=0){p.splice(i,1);this.burst(q.cfg,q.x,q.y)}continue}
  k=Math.pow(q.d,dt);q.vx=q.vx*k+q.w*dt;q.vy=q.vy*k+q.g*dt;if(q.tb){q.vx+=(R()-.5)*q.tb*dt;q.vy+=(R()-.5)*q.tb*dt}
  q.x+=q.vx*dt;q.y+=q.vy*dt;q.rot+=q.vr*dt;q.life-=dt;
  if(q.bn&&q.y>this.h-4&&q.vy>0){q.y=this.h-4;q.vy*=-q.bn;q.vx*=.9}
  if(q.life<=0||(q.y>this.h+40&&!q.bn)||q.y<-300||q.x<-300||q.x>this.w+300){if(q.life<=0&&p.length<CAP){if(q.cr&&R()<.3)for(k=0;k<3;k++)this.add(CR,q.x,q.y,(R()-.5)*3,(R()-.5)*3);if(q.ec&&R()<q.ep)this.burst(q.ec,q.x,q.y)}p.splice(i,1);continue}
  al=q.life/q.max;f=1-al;if(q.tw)al*=.55+.45*Math.sin(q.life*.7);s=q.size*(1+(q.se-1)*f);
  x.globalAlpha=Math.max(al,0);x.globalCompositeOperation=q.gl?'lighter':'source-over';
  x.fillStyle=q.c1?'rgb('+(q.c0[0]+(q.c1[0]-q.c0[0])*f|0)+','+(q.c0[1]+(q.c1[1]-q.c0[1])*f|0)+','+(q.c0[2]+(q.c1[2]-q.c0[2])*f|0)+')':q.col;
  if(q.sh==='circle'){x.beginPath();x.arc(q.x,q.y,Math.max(s,.1),0,TAU);x.fill()}
  else{x.save();x.translate(q.x,q.y);x.rotate(q.rot);if(q.sh==='rect')x.fillRect(-s/2,-s/4,s,s/2);else if(q.sh==='star')star(x,s);else{x.font=(s*4|0)+'px serif';x.textAlign='center';x.textBaseline='middle';x.fillText(q.em,0,0)}x.restore()}}
 x.globalAlpha=1;x.globalCompositeOperation='source-over';if(p.length>this.peak)this.peak=p.length;
 if(p.length)g.requestAnimationFrame(this.t);else{this.run=false;x.clearRect(0,0,this.w,this.h)}};
var ov;function overlay(){if(ov)return ov;var c=D.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:99999';D.body.appendChild(c);ov=new Engine(c);g.addEventListener('resize',function(){ov.rs()});return ov}
var W=g.WonderFX={presets:P,DEF:DEF,Engine:Engine,mute:true,define:function(n,c){REG[n]=c},boom:function(){snd(0)},
 play:function(c,x,y){if(typeof c==='string')c=REG[c]||P[c]||P.firework;overlay().play(c,x,y)},
 preset:function(n,x,y){W.play(P[n]||P.firework,x,y)},
 bind:function(c,t,ms){var r=function(){return[g.innerWidth*(.2+Math.random()*.6),g.innerHeight*(.2+Math.random()*.4)]};
  if(t==='click')D.addEventListener('click',function(e){W.play(c,e.clientX,e.clientY)});
  else if(t==='timer')setInterval(function(){var a=r();W.play(c,a[0],a[1])},ms||4000);
  else if(t==='scroll'){var d=0;g.addEventListener('scroll',function(){if(!d&&g.scrollY>g.innerHeight*.3){d=1;W.play(c)}})}
  else setTimeout(function(){W.play(c)},300)}};
D.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-wfx]');if(t)W.play(t.getAttribute('data-wfx'),e.clientX,e.clientY)});
})(window);
