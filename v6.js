// 바위/나무 질감, 페달 버튼, 가짜 타이어 자국 제거, 차량 광택, 비/눈/물보라. 마지막에 로드됨
import * as THREE from 'three';
const id=window.MAP,rnd=(a=0,b=1)=>a+Math.random()*(b-a);
const S='https://raw.githubusercontent.com/mrdoob/three.js/643680ed5fc73ba27e32a6529d59cae8c8b3825c/examples/textures/sprites/';
const tl=new THREE.TextureLoader(),flake=tl.load(S+'snowflake1.png'),disc=tl.load(S+'disc.png');

const css=document.createElement('style');css.textContent='#n,#b{border-radius:14px;font-size:15px;width:84px;box-shadow:inset 0 -8px 0 #0006}#n{height:130px;background:linear-gradient(#3ddc84,#137a43)}#b{height:96px;right:116px;background:linear-gradient(#ff5a5a,#9b1111)}#l,#r{border-radius:18px;font-size:30px;background:#0009}button:active{transform:scale(.93);filter:brightness(1.4)}';
document.head.append(css);document.getElementById('n').textContent='엑셀';document.getElementById('b').textContent='브레이크';

function noise(base,vary,streak){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,256,256);
 for(let i=0;i<5000;i++){g.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${rnd(.05,vary)})`;g.fillRect(rnd(0,256),rnd(0,256),rnd(1,5),streak?rnd(8,50):rnd(1,6))}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
const rockTex=noise('#8a847a',.35),barkTex=noise('#5b4331',.4,true);barkTex.repeat.set(2,1);

function foliage(box,count,cone){
 const v=[],col=[],w=(box.max.x-box.min.x)/2,h=box.max.y-box.min.y,mid=(box.max.y+box.min.y)/2;
 for(let i=0;i<count;i++){const t=Math.random(),a=rnd(0,6.28),y=box.min.y+t*h,r=(cone?w*(1-t):w*Math.sqrt(Math.max(0,1-((y-mid)/(h/2))**2)))*rnd(.55,1.1),x=Math.cos(a)*r,z=Math.sin(a)*r,s=w*.22,k=rnd(.55,1.25);
  v.push(x,y,z,x+rnd(-s,s),y-rnd(0,s),z+rnd(-s,s),x*1.25+rnd(-s,s)*.5,y-s*.6,z*1.25);for(let j=0;j<3;j++)col.push(k,k,k)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}
function nature(o){
 const t=o.geometry.type,m=o.material;o.geometry.computeBoundingBox();
 if(t==='DodecahedronGeometry'){const g=new THREE.IcosahedronGeometry(1.4,3),p=g.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);v.multiplyScalar(1+.22*Math.sin(v.x*3.1+v.z*1.7)+.14*Math.sin(v.y*5.3+v.x*4)+.07*Math.sin(v.z*11+v.y*9));v.y*=.75;p.setXYZ(i,v.x,v.y,v.z)}
  g.computeVertexNormals();o.geometry=g;o.material=new THREE.MeshStandardMaterial({color:id==='snow'?0xd5dde6:0xffffff,map:rockTex,bumpMap:rockTex,bumpScale:6,roughness:.95,flatShading:true})}
 else if(t==='IcosahedronGeometry'||(t==='ConeGeometry'&&o.geometry.parameters.radialSegments>6)){
  o.geometry=foliage(o.geometry.boundingBox,t==='ConeGeometry'?170:350,t==='ConeGeometry');
  o.material=new THREE.MeshStandardMaterial({color:id==='snow'?0x8fb0a4:0x2f6a34,vertexColors:true,roughness:.85,side:THREE.DoubleSide})}
 else if(t==='CylinderGeometry'&&[0x5a4030,0x3b2d22].includes(m.color.getHex()))o.material=new THREE.MeshStandardMaterial({map:barkTex,bumpMap:barkTex,bumpScale:5,roughness:1});
}

const N=2500;let weather,vel;
function makeWeather(scene){
 if(id!=='rain'&&id!=='snow')return;
 const rain=id==='rain',n=rain?2:1,a=new Float32Array(N*3*n),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));
 vel=[...Array(N)].map(()=>({x:rnd(-25,25),y:rnd(0,22),z:rnd(-25,25),v:rain?rnd(28,40):rnd(1.2,3),p:rnd(0,6)}));
 weather=rain?new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xc5d6e6,transparent:true,opacity:.35,depthWrite:false}))
  :new THREE.Points(g,new THREE.PointsMaterial({map:flake,size:.28,transparent:true,depthWrite:false,alphaTest:.05}));
 weather.frustumCulled=false;weather.userData.mine=true;scene.add(weather);
}

let built=false,last=0;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;renderer.setPixelRatio(Math.min(devicePixelRatio,2));makeWeather(scene)}
 for(const o of scene.children){
  if(o.userData.done||o.userData.mine)continue;
  if(o.isInstancedMesh){o.userData.done=true;nature(o)}
  else if(o.isPoints){o.userData.done=true;const n=o.geometry.attributes.position.count;
   if(n===1600){Object.assign(o.material,{map:disc,size:.3,opacity:.35});o.material.needsUpdate=true}else o.visible=false}
  else if(o.isLineSegments){o.userData.done=true;o.visible=false}
  else if(o.isMesh&&o.material.isMeshBasicMaterial&&[0x08080a,0x050507].includes(o.material.color.getHex())){o.visible=false;o.userData.done=true}
  else if(o.isGroup&&o.visible&&o.getObjectByName('contact')){o.userData.done=true;
   o.traverse(c=>{const m=c.material;if(c.isMesh&&m?.isMeshPhysicalMaterial&&m.clearcoat>.5){m.clearcoatRoughness=.015;m.roughness=Math.min(m.roughness,.24);m.envMapIntensity=2}})}
 }
 if(!weather)return;
 const now=performance.now()/1000,dt=Math.min(now-last,.05);last=now;
 const a=weather.geometry.attributes.position.array,rain=id==='rain',c=camera.position;
 vel.forEach((d,i)=>{d.y-=d.v*dt;if(d.y<0)d.y+=22;
  const x=c.x+d.x+(rain?d.y*.12:Math.sin(now+d.p)*.6),z=c.z+d.z+(rain?0:Math.cos(now*.7+d.p)*.6);
  if(rain)a.set([x,d.y,z,x+.1,d.y+.8,z],i*6);else a.set([x,d.y,z],i*3)});
 weather.geometry.attributes.position.needsUpdate=true;
};
