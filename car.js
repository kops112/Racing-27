// 차량 재질/그림자 전용. 모델 형상, 색상, 물리는 바꾸지 않음
import * as THREE from 'three';
import {FlakesTexture} from 'three/addons/textures/FlakesTexture.js';

const flakes=new THREE.CanvasTexture(new FlakesTexture());
flakes.wrapS=flakes.wrapT=THREE.RepeatWrapping;flakes.repeat.set(10,6);
const cache=new Map();

function physical(m){
 const p=new THREE.MeshPhysicalMaterial();
 if(m.isMeshPhysicalMaterial)p.copy(m);
 else{THREE.MeshStandardMaterial.prototype.copy.call(p,m);p.defines={STANDARD:'',PHYSICAL:''}}
 return p;
}
function upgrade(m,kind){
 const key=m.uuid+kind;if(cache.has(key))return cache.get(key);
 const p=physical(m);
 if(kind==='paint'){p.clearcoat=1;p.clearcoatRoughness=.04;p.metalness=Math.max(p.metalness,.55);p.roughness=.32;p.envMapIntensity=1.1;if(!p.normalMap){p.normalMap=flakes;p.normalScale.set(.08,.08)}}
 if(kind==='glass'){p.transmission=0;p.transparent=true;p.opacity=Math.min(p.opacity,.35);p.roughness=.03;p.metalness=0;p.ior=1.5;p.envMapIntensity=1.6;p.depthWrite=false}
 if(kind==='rubber'){p.metalness=0;p.roughness=.92;p.clearcoat=0;p.envMapIntensity=.35}
 if(kind==='metal'){p.metalness=1;p.roughness=Math.min(p.roughness,.28);p.envMapIntensity=1.2}
 if(kind==='truck'){p.clearcoat=.7;p.clearcoatRoughness=.08;p.roughness=.45;p.metalness=.15}
 cache.set(key,p);return p;
}
function kindOf(mesh,detailed){
 const m=mesh.material;let names=(m.name||'')+' '+mesh.name+' '+(mesh.parent?.name||'');
 if(!detailed)return /wheel|tire|tyre/i.test(names)?'rubber':'truck';
 const n=m.name||names;
 if(/tire|tyre|rubber/i.test(n))return'rubber';
 if(/lamp|light|emiss/i.test(n))return null;
 if(m.transmission>0||/glass|window|windshield/i.test(n))return'glass';
 if(/paint|body/i.test(n))return'paint';
 if(/rim|chrome|metal|steel|alumin|brake|disc|caliper|mirror/i.test(n))return'metal';
 return null;
}

function blob(inner,alpha){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 const r=g.createRadialGradient(64,64,inner,64,64,64);r.addColorStop(0,`rgba(0,0,0,${alpha})`);r.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=r;g.fillRect(0,0,128,128);
 return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
}
const bodyMat=blob(18,.42),tireMat=blob(6,.65),plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);

function setup(car){
 const pos=car.position.clone(),rot=car.rotation.y;
 car.position.set(0,0,0);car.rotation.y=0;car.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(car),size=box.getSize(new THREE.Vector3());
 const meshes=[],wheels=[];car.traverse(o=>{if(o.isMesh)meshes.push(o)});
 const detailed=meshes.length>20;
 for(const o of meshes){
  if(Array.isArray(o.material))continue;
  const kind=kindOf(o,detailed);
  if(kind)o.material=upgrade(o.material,kind);
  o.castShadow=kind!=='glass';o.receiveShadow=true;
  if(!detailed&&kind==='rubber')wheels.push(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()));
 }
 if(wheels.length!==4){wheels.length=0;for(const x of [-1,1])for(const z of [-1,1])wheels.push(new THREE.Vector3(x*size.x*.38,0,z*size.z*.31))}
 const contact=new THREE.Group();contact.name='contact';
 const add=(mat,x,y,z,w,l)=>{const m=new THREE.Mesh(plane,mat);m.position.set(x,y,z);m.scale.set(w,1,l);contact.add(m)};
 add(bodyMat,0,.085,0,size.x*1.25,size.z*1.15);
 for(const w of wheels)add(tireMat,w.x,.095,w.z,size.x*.3,size.z*.24);
 car.add(contact);car.position.copy(pos);car.rotation.y=rot;car.updateMatrixWorld(true);
}

const previous=THREE.Scene.prototype.onBeforeRender;
let tuned=false;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!tuned){
  const sun=scene.children.find(o=>o.isDirectionalLight);
  if(sun){tuned=true;const s=sun.shadow;Object.assign(s.camera,{left:-28,right:28,top:28,bottom:-28});s.camera.updateProjectionMatrix();s.bias=-.0003;s.normalBias=.03}
 }
 for(const o of scene.children)if(o.isGroup&&o.visible&&o.children.length&&!o.getObjectByName('contact'))setup(o);
};
