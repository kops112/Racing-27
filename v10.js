// F1식 피트 레인, AI 타이어 마모/피트인, 합성 사운드. v9.js 뒤에 로드됨
import * as THREE from 'three';
const pts=new THREE.CatmullRomCurve3(window.PTS.map(p=>new THREE.Vector3(p[0],0,p[1])),true).getSpacedPoints(500).slice(0,500);
const normal=i=>{const a=pts[(i+1)%500],b=pts[(i+499)%500];return new THREE.Vector3(a.z-b.z,0,b.x-a.x).normalize()};
const at=(i,o,y=0)=>pts[i].clone().addScaledVector(normal(i),o).setY(y);

function ribbon(scene,from,to,o1,o2,y1,y2,color){
 const v=[];for(let i=from;i<to;i++){const a=at(i,o1,y1),b=at(i,o2,y2),c=at(i+1,o1,y1),d=at(i+1,o2,y2);for(const p of [a,b,c,b,d,c])v.push(p.x,p.y,p.z)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();
 scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.8,side:THREE.DoubleSide})));
}
function box(scene,i,o,y,w,h,l,color){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),new THREE.MeshStandardMaterial({color,roughness:.5,metalness:.3}));
 const a=pts[(i+1)%500].clone().sub(pts[i]);m.position.copy(at(i,o,y));m.rotation.y=Math.atan2(a.x,a.z);m.castShadow=true;scene.add(m);
}
function pitLane(scene){
 ribbon(scene,3,47,8.4,12.8,.08,.08,0x2b2e34);
 ribbon(scene,3,47,8.5,8.7,.11,.11,0xffffff);ribbon(scene,3,47,12.5,12.7,.11,.11,0xffffff);
 ribbon(scene,11,39,8.2,8.2,0,1.1,0xd8dde3);ribbon(scene,11,39,8.2,8.2,1.1,1.35,0xc1121f);
 const teams=[0xc1121f,0x1456d9,0xf2b705,0x12a150];
 teams.forEach((c,k)=>{const i=k?14+k*6:24;
  ribbon(scene,i-2,i+2,9.1,11.9,.12,.12,c);
  box(scene,i,17,3.9,6,.4,8.5,c);box(scene,i,19.8,2,.4,4,8.5,0x20242b);box(scene,i,17,4.5,.3,1,8.5,0xeeeeee);
  for(const [o,d] of [[13.6,-2],[13.6,2],[14.3,0]]){const j=i+d;box(scene,j,o,.75,.5,1.5,.5,c);box(scene,j,o,1.75,.4,.4,.4,0xeeeeee)}
  for(const d of [-2,2]){box(scene,i+d,15,.45,1,.9,1,0x111111)}
 });
 box(scene,4,8.6,3,.3,6,.3,0x999999);box(scene,4,13,3,.3,6,.3,0x999999);box(scene,4,10.8,6,4.7,1.2,.3,0xffd21f);
}

// 피트 벽: 뚫고 지나가지 못함
function wall(c){
 const p=c.m.position;let best=-1,m=1e9;for(let i=9;i<42;i++){const d=(pts[i].x-p.x)**2+(pts[i].z-p.z)**2;if(d<m){m=d;best=i}}
 if(best<11||best>39)return;
 const n=normal(best),lat=(p.x-pts[best].x)*n.x+(p.z-pts[best].z)*n.z;
 c.side=Math.abs(lat-8.2)>1.2?lat>8.2:(c.side??false);
 const target=c.side?Math.max(lat,9.4):Math.min(lat,7);
 if(Math.abs(lat-8.2)<1.2)p.addScaledVector(n,target-lat);
}

function aiTyres(cars,dt){
 cars.slice(1).forEach((c,k)=>{
  const p=c.m.position;if(c.prevP)c.wear=Math.min(100,(c.wear||0)+Math.min(3,p.distanceTo(c.prevP))/(52+k*5));c.prevP=p.clone();
  c.v*=1-Math.max(0,(c.wear||0)-60)*.00006;
  const i=c.i;if(c.wear>65&&(i>470||i<6))c.pit=true;
  if(!c.pit)return;
  c.off=10.6;const stop=14+(k+1)*6;
  if(c.served&&i>36&&i<100){c.pit=c.served=false;c.off=c.lane??0;return}
  if(i>stop-9&&i<44)c.v=Math.min(c.v,16);
  if(!c.served&&p.distanceTo(at(stop,10.6))<3.5){c.v=0;c.wait=(c.wait||0)+dt;if(c.wait>2.8){c.served=true;c.wait=0;c.wear=0}}
 });
}

// 합성 사운드: 엔진(기어 변속), 바람, 타이어 마찰, 충돌, 비, 피트 렌치, 신호음
const ac=new AudioContext();addEventListener('pointerdown',()=>ac.resume());
const out=ac.createDynamicsCompressor();out.connect(ac.destination);
const master=ac.createGain();master.connect(out);
const gain=(to,v=0)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g};
const filter=(type,f,to,q=1)=>{const n=ac.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n};
const engine=gain(master),low=filter('lowpass',800,engine,2),shaper=ac.createWaveShaper();
shaper.curve=Float32Array.from({length:256},(_,i)=>Math.tanh((i/128-1)*3));shaper.connect(low);
const oscs=[['sawtooth',1,.5],['square',.5,.35],['sawtooth',1.5,.2],['triangle',2.01,.2]].map(([type,mul,v])=>{const o=ac.createOscillator();o.type=type;o.connect(gain(shaper,v));o.start();return[o,mul]});
const buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);buf.getChannelData(0).forEach((_,i,a)=>a[i]=Math.random()*2-1);
const noise=()=>{const s=ac.createBufferSource();s.buffer=buf;s.loop=true;s.start();return s};
const layer=(type,f,q)=>{const g=gain(master);noise().connect(filter(type,f,g,q));return g};
const wind=layer('lowpass',700,.5),skid=layer('bandpass',1700,9),rain=layer('highpass',2500,.5),rumble=layer('lowpass',130,1);
function hit(f,len,v){const g=gain(master,v),s=noise();s.connect(filter('lowpass',f,g));g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+len);s.stop(ac.currentTime+len)}
function beep(f,len){const o=ac.createOscillator(),g=gain(master,.18);o.frequency.value=f;o.connect(g);g.gain.setTargetAtTime(0,ac.currentTime+len,.03);o.start();o.stop(ac.currentTime+len+.2)}
document.addEventListener('visibilitychange',()=>document.hidden?ac.suspend():ac.resume());
let gear=0,damage=0,count='',wrench=0;
function sound(me,dt){
 const t=ac.currentTime,set=(g,v)=>g.gain.setTargetAtTime(v,t,.06),v=me.v;
 master.gain.value=window.SOUND===false?0:1;
 const edges=[0,9,17,25,33,56];let g=0;while(g<4&&v>edges[g+1])g++;
 const rpm=.28+.72*Math.min(1,Math.max(0,(v-edges[g])/(edges[g+1]-edges[g])));
 if(g!==gear){if(g>gear)hit(900,.12,.25);gear=g}
 const gas=v>(me.pv??0)+.002;me.pv=v;
 for(const [o,mul] of oscs)o.frequency.setTargetAtTime((38+rpm*125+g*7)*mul,t,.04);
 low.frequency.setTargetAtTime(350+rpm*(gas?2600:1100),t,.08);
 set(engine,gas?.2:.11);set(wind,Math.min(.25,v*v/7000));set(rumble,Math.min(.3,v/110));
 set(skid,Math.abs(me.s||0)>.65&&v>24?.16:0);set(rain,window.MAP==='rain'?.06:0);
 const total=Object.values(window.DMG||{}).reduce((a,b)=>a+b,0);if(total>damage){hit(1400,.45,.8);hit(150,.3,1)}damage=total;
 wrench-=dt;if(wrench<=0&&document.body.textContent.includes('정비 중')){wrench=.38;for(let k=0;k<5;k++)setTimeout(()=>beep(900+k*60,.025),k*35)}
 const m=document.getElementById('msg').textContent;if(m!==count){count=m;if(/^[123]$/.test(m))beep(440,.18);if(m==='GO!')beep(880,.6)}
}

let built=false,last=0;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;pitLane(scene)}
 const cars=window.CARS;if(!cars)return;
 const now=performance.now()/1000,dt=Math.min(now-last,.05)||.016;last=now;
 if(window.GO){aiTyres(cars,dt);cars.forEach(wall);const me=cars[0];if(me.m.position.distanceTo(at(24,10.6))<30&&me.v>16)me.v=16}
 if(window.READY)sound(cars[0],dt);
};
