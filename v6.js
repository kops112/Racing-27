// 가짜 타이어 자국 제거, 돌/나무 질감, 차량 광택, 비/눈/물보라. 마지막에 로드됨
import * as THREE from 'three';
const id=window.MAP,wet=id==='rain',snow=id==='snow';
const rnd=(a=0,b=1)=>a+Math.random()*(b-a);
const flake=new THREE.TextureLoader().load('https://raw.githubusercontent.com/mrdoob/three.js/643680ed5fc73ba27e32a6529d59cae8c8b3825c/examples/textures/sprites/snowflake1.png');
function soft(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}
function tex(base,paint,rx,ry){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,256,256);paint(g);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t}
const line=(g,x,y,dx,dy,w,v)=>{g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.stroke()};
const rock=tex('#aaa',g=>{for(let i=0;i<2500;i++){const v=rnd(90,210)|0;g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.arc(rnd(0,256),rnd(0,256),rnd(1,6),0,7);g.fill()}for(let i=0;i<25;i++){let x=rnd(0,256),y=rnd(0,256);for(let k=0;k<6;k++){const dx=rnd(-15,15),dy=rnd(0,18);line(g,x,y,dx,dy,1.5,55);x+=dx;y+=dy}}},2,2);
const bark=tex('#999',g=>{for(let i=0;i<700;i++)line(g,rnd(0,256),rnd(0,256),rnd(-3,3),rnd(12,50),rnd(1,4),rnd(50,210)|0)},3,2);
const needles=tex('#888',g=>{for(let i=0;i<2600;i++)line(g,rnd(0,256),rnd(0,256),rnd(-7,7),rnd(3,14),1.5,rnd(40,255)|0)},5,3);

function skin(scene){
 for(const m of [...scene.children]){
  const mat=m.material;
  if(m.isMesh&&mat?.isMeshBasicMaterial&&mat.transparent&&[0x08080a,0x050507].includes(mat.color.getHex())){scene.remove(m);continue}
  if(!m.isInstancedMesh)continue;
  const type=m.geometry.type,p=m.geometry.parameters;let t;
  if(type==='DodecahedronGeometry')t=rock;
  else if(type==='ConeGeometry'||type==='IcosahedronGeometry')t=needles;
  else if(type==='CylinderGeometry'&&p.radiusBottom>=.3)t=bark;
  if(!t)continue;
  mat.map=mat.bumpMap=t;mat.bumpScale=6;mat.roughness=.95;mat.flatShading=false;mat.needsUpdate=true;
 }
}

const N=wet?2200:1800,data=[...Array(N)].map(()=>[rnd(-28,28),rnd(0,22),rnd(-28,28),rnd(0,7)]);
let weather;
function makeWeather(scene){
 for(const o of scene.children)if((o.isLineSegments||o.isPoints)&&[3000,1500].includes(o.geometry.attributes.position.count))o.visible=false;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*(wet?6:3)),3));
 weather=wet?new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xbfd0e0,transparent:true,opacity:.35,depthWrite:false}))
  :new THREE.Points(g,new THREE.PointsMaterial({map:flake,size:.28,transparent:true,opacity:.9,depthWrite:false}));
 weather.frustumCulled=false;weather.name='weather';scene.add(weather);
}

let built=false,last=0,glossed;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;skin(scene);if(wet||snow)makeWeather(scene);
  for(const o of scene.children)if(o.isPoints&&o.name!=='weather'){o.material.map=soft();o.material.size=snow?.3:.22;o.material.opacity=.5;o.material.needsUpdate=true}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight)}
 const car=scene.children.find(o=>o.isGroup&&o.visible&&o.getObjectByName('contact'));
 if(window.READY&&car&&glossed!==car){glossed=car;for(const c of scene.children)if(c.isGroup)c.traverse(o=>{const m=o.material;if(o.isMesh&&m?.clearcoat>0){m.clearcoatRoughness=.015;m.roughness=Math.min(m.roughness,.24);m.envMapIntensity=2.1}})}
 const now=performance.now()/1000,dt=Math.min(now-last,.05)||.016;last=now;
 if(!weather)return;
 const a=weather.geometry.attributes.position,c=camera.position;
 data.forEach((d,i)=>{
  d[1]-=dt*(wet?24:2.2);if(d[1]<0)d[1]+=22;
  const sway=wet?0:Math.sin(now*1.3+d[3])*.6,x=c.x+d[0]+sway,z=c.z+d[2]+(wet?0:Math.cos(now+d[3])*.4);
  if(wet){a.setXYZ(i*2,x,d[1],z);a.setXYZ(i*2+1,x+.07,d[1]+.8,z)}else a.setXYZ(i,x,d[1],z);
 });
 a.needsUpdate=true;
};
