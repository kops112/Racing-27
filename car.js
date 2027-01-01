// 차량 재질/그림자, 밝기, 하늘. 물리와 조작은 바꾸지 않음
import * as THREE from 'three';
import {FlakesTexture} from 'three/addons/textures/FlakesTexture.js';
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js';

const flakes=new THREE.CanvasTexture(new FlakesTexture());
flakes.wrapS=flakes.wrapT=THREE.RepeatWrapping;flakes.repeat.set(10,6);
const cache=new Map(),cached=(k,f)=>cache.get(k)||cache.set(k,f()).get(k);

function skyTexture(){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d'),img=g.createImageData(1024,512),n=new SimplexNoise();
 for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
  const t=Math.min(1,y/256),a=x/1024*Math.PI*2,nx=Math.cos(a)*3,nz=Math.sin(a)*3,ny=y/60;
  let v=n.noise3d(nx,ny,nz)*.6+n.noise3d(nx*3,ny*3,nz*3)*.3+n.noise3d(nx*8,ny*8,nz*8)*.1;
  v=Math.max(0,Math.min(1,(v-.05)*2))*(1-t*t);
  const base=[90+130*t,160+75*t,240+10*t],i=(y*1024+x)*4;
  for(let k=0;k<3;k++)img.data[i+k]=base[k]+(255-base[k])*v;img.data[i+3]=255;
 }
 g.putImageData(img,0,0);const tex=new THREE.CanvasTexture(c);tex.mapping=THREE.EquirectangularReflectionMapping;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
const sky=skyTexture();

function physical(m){
 const p=new THREE.MeshPhysicalMaterial();
 if(m.isMeshPhysicalMaterial)p.copy(m);
 else{THREE.MeshStandardMaterial.prototype.copy.call(p,m);p.defines={STANDARD:'',PHYSICAL:''}}
 return p;
}
const upgrade=(m,kind)=>cached(m.uuid+kind,()=>{
 const p=physical(m);
 if(kind==='paint'){p.clearcoat=1;p.clearcoatRoughness=.04;p.metalness=Math.max(p.metalness,.5);p.roughness=.32;p.envMapIntensity=1.3;if(!p.normalMap){p.normalMap=flakes;p.normalScale.set(.08,.08)}}
 if(kind==='glass'){p.transmission=0;p.transparent=true;p.opacity=Math.min(p.opacity,.35);p.roughness=.03;p.metalness=0;p.envMapIntensity=1.6;p.depthWrite=false}
 if(kind==='rubber'){p.metalness=0;p.roughness=.92;p.clearcoat=0;p.envMapIntensity=.35}
 if(kind==='metal'){p.metalness=1;p.roughness=Math.min(p.roughness,.28)}
 return p;
});
function kindOf(o){
 const m=o.material,n=m.name||o.name;
 if(/tire|tyre|rubber/i.test(n))return'rubber';
 if(/lamp|light|emiss/i.test(n))return null;
 if(m.transmission>0||/glass|window|windshield/i.test(n))return'glass';
 if(/paint|body/i.test(n))return'paint';
 if(/rim|chrome|metal|steel|alumin|brake|disc|caliper|mirror/i.test(n))return'metal';
 return null;
}
const meshesOf=o=>{const a=[];o.traverse(m=>{if(m.isMesh&&m.parent.name!=='contact'&&!Array.isArray(m.material))a.push(m)});return a};

function blob(inner,alpha){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 const r=g.createRadialGradient(64,64,inner,64,64,64);r.addColorStop(0,`rgba(0,0,0,${alpha})`);r.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=r;g.fillRect(0,0,128,128);
 return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
}
const bodyMat=blob(18,.32),tireMat=blob(6,.55),plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
function shadow(car){
 const pos=car.position.clone(),rot=car.rotation.y;
 car.position.set(0,0,0);car.rotation.y=0;car.updateMatrixWorld(true);
 const s=new THREE.Box3().setFromObject(car).getSize(new THREE.Vector3());
 const g=new THREE.Group();g.name='contact';
 const add=(mat,x,y,z,w,l)=>{const m=new THREE.Mesh(plane,mat);m.position.set(x,y,z);m.scale.set(w,1,l);g.add(m)};
 add(bodyMat,0,.085,0,s.x*1.25,s.z*1.15);
 for(const x of [-1,1])for(const z of [-1,1])add(tireMat,x*s.x*.38,.095,z*s.z*.31,s.x*.3,s.z*.24);
 car.add(g);car.position.copy(pos);car.rotation.y=rot;
}

// 상대 차: 내 차 모델을 복제하고 도장 색만 변경
function rival(model,color){
 const copy=model.clone(true),list=meshesOf(copy);
 let paint=new Set(list.filter(o=>kindOf(o)==='paint').map(o=>o.material));
 if(!paint.size){const total=new Map();for(const o of list)if(!kindOf(o))total.set(o.material,(total.get(o.material)||0)+o.geometry.attributes.position.count);
  const top=[...total].sort((a,b)=>b[1]-a[1])[0];if(top)paint=new Set([top[0]])}
 for(const o of list){o.castShadow=false;if(paint.has(o.material)){const src=o.material;o.material=cached(src.uuid+color,()=>{const p=src.clone();p.map=null;p.color.set(color);return p})}}
 return copy;
}

const note=document.createElement('div');note.textContent='차량 불러오는 중…';
note.style.cssText='position:fixed;top:55%;width:100%;text-align:center;font-weight:800;text-shadow:0 2px 4px #000';document.body.append(note);
const started=performance.now(),colors=[0x1456d9,0xf2b705,0x12a150];

const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 renderer.toneMappingExposure=1.3;scene.background=sky;scene.fog.color.set(0xcfe2f5);scene.fog.near=140;
 for(const o of scene.children){if(o.isHemisphereLight)o.intensity=1.2;if(o.isDirectionalLight){o.intensity=2.8;const s=o.shadow;if(s.camera.right!==28){Object.assign(s.camera,{left:-28,right:28,top:28,bottom:-28});s.camera.updateProjectionMatrix();s.bias=-.0003;s.normalBias=.03}}}
 const cars=scene.children.filter(o=>o.isGroup&&o.visible&&o.children.length);
 const player=cars.find(c=>!c.userData.rival&&meshesOf(c).length>20);
 if(!player){
  const wait=performance.now()-started<30000;for(const c of cars)c.children[0].visible=!wait;
  note.hidden=!wait;return;
 }
 note.hidden=true;
 if(!player.getObjectByName('contact')){
  player.children[0].visible=true;
  for(const o of meshesOf(player)){const k=kindOf(o);if(k)o.material=upgrade(o.material,k);o.castShadow=k!=='glass';o.receiveShadow=true}
  shadow(player);
 }
 let n=0;
 for(const c of cars){if(c===player)continue;const color=colors[n++%3];
  if(c.userData.rival)continue;
  c.clear();c.add(rival(player.children[0],color));c.userData.rival=true;shadow(c);
 }
};
