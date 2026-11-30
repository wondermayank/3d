/* WonderFX - tiny particle engine by wondermayank (wondermayank.in) */
(function(g){'use strict';
var TAU=Math.PI*2,C=['#ff5d8f','#ffd166','#06d6a0','#4cc9f0','#b388ff'];
var P={
confetti:{shape:'rect',pattern:'random',count:120,speed:8,size:6,gravity:.25,life:140,spread:120,colors:C,trail:false,rocket:false,crackle:false,twinkle:false,double:false},
firework:{shape:'circle',pattern:'random',count:120,speed:6,size:3,gravity:.07,life:90,spread:360,colors:['#ff595e','#ffca3a','#8ac926','#1982c4','#ffffff'],trail:true,rocket:true,crackle:true,twinkle:false,double:false},
sparkles:{shape:'star',pattern:'random',count:40,speed:2.5,size:5,gravity:-.02,life:70,spread:360,colors:['#fff3b0','#ffd166','#ffffff','#f4a8ff'],trail:false,rocket:false,crackle:false,twinkle:true,double:false}};
function merge(a,b){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];return o}
function R(){return Math.random()}
function Engine(c){var s=this;this.c=c;this.x=c.getContext('2d');this.p=[];this.run=false;this.t=function(){s.tick()};this.rs()}
Engine.prototype.rs=function(){var d=Math.min(g.devicePixelRatio||1,2),r=this.c.getBoundingClientRect();this.w=r.width;this.h=r.height;this.c.width=r.width*d;this.c.height=r.height*d;this.x.setTransform(d,0,0,d,0,0)};
Engine.prototype.play=function(cfg,x,y){var s=this;x=x==null?this.w/2:x;y=y==null?this.h*.4:y;
 if(cfg&&cfg.layers){cfg.layers.forEach(function(l){if(l.on===false)return;var f=function(){s.play(merge(l,{layers:null}),x+(l.dx||0),y+(l.dy||0))};l.delay>0?setTimeout(f,l.delay):f()});return}
 cfg=merge(P.firework,cfg||{});
 if(cfg.rocket)this.p.push({rk:1,x:x,y:this.h,vx:0,vy:-Math.sqrt(2*.25*Math.max(this.h-y,40)),g:.25,cfg:cfg,col:'#fff'});
 else this.burst(cfg,x,y);
 if(cfg.double)setTimeout(function(){s.p.push(0);s.p.pop();if(cfg.rocket)s.p.push({rk:1,x:x+40,y:s.h,vx:0,vy:-Math.sqrt(2*.25*Math.max(s.h-y+30,40)),g:.25,cfg:merge(cfg,{count:Math.round(cfg.count*.6),double:false}),col:'#fff'});else s.burst(merge(cfg,{count:Math.round(cfg.count*.6)}),x,y);s.go()},cfg.rocket?500:350);
 this.go()};
Engine.prototype.burst=function(c,x,y){var n=c.count,i,a,s,t,m;
 for(i=0;i<n;i++){
  if(c.pattern==='heart'){t=i/n*TAU;m=c.speed/14;this.add(c,x,y,16*Math.pow(Math.sin(t),3)*m,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*m);continue}
  if(c.pattern==='ring'){a=i/n*TAU;s=c.speed}
  else{a=-Math.PI/2+(R()-.5)*c.spread*Math.PI/180;s=c.speed*(.3+R()*.7)}
  this.add(c,x,y,Math.cos(a)*s,Math.sin(a)*s)}};
Engine.prototype.add=function(c,x,y,vx,vy){var l=c.life*(.7+R()*.6),cl=c.colors&&c.colors.length?c.colors:C;
 this.p.push({x:x,y:y,vx:vx,vy:vy,g:c.gravity,d:c.shape==='rect'?.975:.965,life:l,max:l,col:cl[Math.floor(R()*cl.length)],size:c.size*(.6+R()*.8),shape:c.shape,tr:c.trail,tw:c.twinkle,cr:c.crackle,rot:R()*TAU,vr:(R()-.5)*.35})};
Engine.prototype.go=function(){if(!this.run){this.run=true;g.requestAnimationFrame(this.t)}};
function star(x,s){x.beginPath();for(var i=0;i<8;i++){var r=i%2?s*.35:s*1.4,a=i*Math.PI/4;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill()}
Engine.prototype.tick=function(){var x=this.x,p=this.p,i,q,tr=false,al;
 for(i=0;i<p.length;i++)if(p[i].tr||p[i].rk){tr=true;break}
 x.globalAlpha=1;
 if(tr){x.globalCompositeOperation='destination-out';x.fillStyle='rgba(0,0,0,.22)';x.fillRect(0,0,this.w,this.h);x.globalCompositeOperation='source-over'}else x.clearRect(0,0,this.w,this.h);
 for(i=p.length-1;i>=0;i--){q=p[i];
  if(!q)continue;
  if(q.rk){q.vy+=q.g;q.y+=q.vy;x.fillStyle='#fff';x.beginPath();x.arc(q.x,q.y,2.2,0,TAU);x.fill();if(q.vy>=0){p.splice(i,1);this.burst(q.cfg,q.x,q.y)}continue}
  q.vx*=q.d;q.vy*=q.d;q.vy+=q.g;q.x+=q.vx;q.y+=q.vy;q.rot+=q.vr;q.life--;
  if(q.life<=0||q.y>this.h+30||q.y<-200){if(q.cr&&q.life<=0&&R()<.3)for(var k=0;k<3;k++)p.push({x:q.x,y:q.y,vx:(R()-.5)*3,vy:(R()-.5)*3,g:0,d:.94,life:14,max:14,col:'#fff',size:1.4,shape:'circle'});p.splice(i,1);continue}
  al=q.life/q.max;if(q.tw)al*=.55+.45*Math.sin(q.life*.7);
  x.globalAlpha=Math.max(al,0);x.fillStyle=q.col;
  if(q.shape==='rect'){x.save();x.translate(q.x,q.y);x.rotate(q.rot);x.fillRect(-q.size/2,-q.size/4,q.size,q.size/2);x.restore()}
  else if(q.shape==='star'){x.save();x.translate(q.x,q.y);x.rotate(q.rot*.3);star(x,q.size);x.restore()}
  else{x.beginPath();x.arc(q.x,q.y,q.size,0,TAU);x.fill()}}
 x.globalAlpha=1;
 if(p.length)g.requestAnimationFrame(this.t);else{this.run=false;x.clearRect(0,0,this.w,this.h)}};
var ov;function overlay(){if(ov)return ov;var c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:99999';document.body.appendChild(c);ov=new Engine(c);g.addEventListener('resize',function(){ov.rs()});return ov}
g.WonderFX={presets:P,Engine:Engine,play:function(cfg,x,y){overlay().play(cfg,x,y)},preset:function(n,x,y){overlay().play(P[n]||P.firework,x,y)}};
})(window);
