// 야간 도시: 도로, 건물(충돌), 조명. car.js 뒤에 로드됨
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const BRICK='https://raw.githubusercontent.com/mrdoob/three.js/643680ed5fc73ba27e32a6529d59cae8c8b3825c/examples/textures/brick_diffuse.jpg';
const G=80,X=[...Array(9)].map((_,i)=>80+(i-4)*G),Z=[...Array(9)].map((_,i)=>10+(i-4)*G),RW=14;
const pts=new THREE.CatmullRomCurve3([[0,0],[0,90],[40,140],[110,130],[120,70],[70,40],[90,-20],[150,-60],[110,-120],[30,-110],[0,-60]].map(p=>new THREE.Vector3(p[0],0,p[1])),true).getSpacedPoints(300);
const trackDist=(x,z)=>Math.sqrt(pts.reduce((m,p)=>Math.min(m,(p.x-x)**2+(p.z-z)**2),1e9));
let seed=11;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);
const boxes=[],std=o=>new THREE.MeshStandardMaterial(o);
const near=(v,list)=>list.some(l=>Math.abs(v-l)<RW/2);
window.onRoad=p=>p.x>X[0]-7&&p.x<X[8]+7&&p.z>Z[0]-7&&p.z<Z[8]+7&&(near(p.x,X)||near(p.z,Z));

function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function night(lights){const t=tex(1024,512,g=>{const s=g.createLinearGradient(0,0,0,300);s.addColorStop(0,'#050a1c');s.addColorStop(1,'#33264a');g.fillStyle=s;g.fillRect(0,0,1024,512);for(let i=0;i<350;i++){g.fillStyle='#cdd';g.fillRect(rnd(0,1024),rnd(0,200),1,1)}if(lights)for(let i=0;i<60;i++){g.fillStyle=`hsl(${rnd(0,360)},80%,65%)`;g.fillRect(rnd(0,1024),rnd(180,300),rnd(4,30),rnd(4,14))}});t.mapping=THREE.EquirectangularReflectionMapping;return t}
const sky=night(false),env=night(true);
const facade=(wall,hue,ratio,w)=>tex(128,128,g=>{g.fillStyle=wall;g.fillRect(0,0,128,128);for(let y=4;y<128;y+=16)for(let x=4;x<128;x+=w){g.fillStyle=rnd()<ratio?`hsl(${hue+rnd(-10,10)},70%,${rnd(55,80)}%)`:'#0a0f18';g.fillRect(x,y,w-5,10)}});

function instances(scene,geo,mat,list){const m=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D();list.forEach((t,i)=>{o.position.set(t[0],t[1],t[2]);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.computeBoundingSphere();scene.add(m)}

function build(scene){
 for(const o of [...scene.children]){
  if(o.isGroup&&trackDist(o.position.x,o.position.z)>=20)o.visible=false;
  if(!o.isMesh)continue;
  if(o.geometry.type==='PlaneGeometry')o.material=std({color:0x1b1d23,roughness:.35,metalness:.45});
  else if(o.geometry.attributes.color)o.material=std({vertexColors:true,side:THREE.DoubleSide,roughness:.3,metalness:.4});
 }
 // 건물 외벽 5종
 const styles=[['#111a28',205,.45,14],['#222026',40,.4,20],['#0d1f22',180,.3,11],['#2a2220',30,.55,26]].map(a=>{const t=facade(...a);return std({map:t,emissiveMap:t,emissive:0x999999,metalness:.6,roughness:.2})});
 const brick=new THREE.TextureLoader().load(BRICK);brick.wrapS=brick.wrapT=THREE.RepeatWrapping;brick.colorSpace=THREE.SRGBColorSpace;
 styles.push(std({map:brick,emissiveMap:facade('#000',38,.25,24),emissive:0xffffff,roughness:.85}));
 const signs=['24시 편의점','HOTEL','카페','NEON 27','노래연습장'].map((s,i)=>new THREE.MeshBasicMaterial({map:tex(256,64,g=>{g.fillStyle='#0a0612';g.fillRect(0,0,256,64);g.fillStyle=g.shadowColor=`hsl(${i*70+320},100%,65%)`;g.shadowBlur=12;g.font='bold 36px sans-serif';g.textAlign='center';g.fillText(s,128,45)})}));
 const groups=new Map(),put=(mat,geo,x,z)=>{const k=mat.uuid+(x>80)+(z>10);if(!groups.has(k))groups.set(k,[mat,[]]);groups.get(k)[1].push(geo)};
 const block=(mat,w,h,d,x,y,z)=>{const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,n=g.attributes.normal;for(let i=0;i<uv.count;i++){const top=Math.abs(n.getY(i))>.5;uv.setXY(i,top?0:uv.getX(i)*(Math.abs(n.getX(i))>.5?d:w)/16,top?0:uv.getY(i)*h/16)}put(mat,g.translate(x,y+h/2,z),x,z)};
 for(let i=-1;i<9;i++)for(let j=-1;j<9;j++){
  const bx=X[0]+i*G+G/2,bz=Z[0]+j*G+G/2,outer=i<0||j<0||i>7||j>7,downtown=Math.hypot(bx-200,bz-90)<170;
  for(const dx of [-16,16])for(const dz of [-16,16]){
   const x=bx+dx,z=bz+dz,w=rnd(18,27),d=rnd(18,27);
   if(trackDist(x,z)<Math.hypot(w,d)/2+11)continue;
   const h=outer?rnd(30,70):downtown?rnd(40,120):rnd(9,34),mat=styles[downtown?rnd(0,3)|0:rnd(1,5)|0];
   block(mat,w,h,d,x,0,z);
   if(h>55)block(mat,w*.65,h*.3,d*.65,x,h,z);else block(styles[1],w*.3,2,d*.3,x+rnd(-4,4),h,z);
   boxes.push([x,z,w/2,d/2]);
   if(rnd()<.45){const s=signs[rnd(0,5)|0],f=dz<0?-1:1;const g=new THREE.PlaneGeometry(12,3);if(f<0)g.rotateY(Math.PI);put(s,g.translate(x,rnd(4,8),z+f*(d/2+.1)),x,z)}
  }
 }
 for(const [mat,list] of groups.values())scene.add(new THREE.Mesh(mergeGeometries(list),mat));
 // 인도, 차선, 가로등, 신호등, 가로수
 const walk=[],dashX=[],dashZ=[],poles=[],lamps=[],pools=[],sp=[],red=[],green=[],trunk=[],leaf=[];
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)walk.push([X[i]+G/2,.01,Z[j]+G/2]);
 for(const x of X)for(let z=Z[0];z<Z[8];z+=8)if(!near(z,Z)&&trackDist(x,z)>9)dashZ.push([x,.04,z]);
 for(const z of Z)for(let x=X[0];x<X[8];x+=8)if(!near(x,X)&&trackDist(x,z)>9)dashX.push([x,.04,z]);
 const lamp=(x,z)=>{if(trackDist(x,z)<10)return;poles.push([x,4,z]);lamps.push([x,8,z]);pools.push([x,.06,z])};
 for(const x of X)for(let z=Z[0]+20;z<Z[8];z+=40)lamp(x+8,z);
 for(const z of Z)for(let x=X[0]+40;x<X[8];x+=40)if(!near(x,X))lamp(x,z+8);
 for(const x of X)for(const z of Z){if(trackDist(x+8,z+8)<10)continue;sp.push([x+8,3,z+8]);((x+z)/G&1?red:green).push([x+8,6,z+8])}
 for(const x of X)for(let z=Z[0]+30;z<Z[8];z+=40)if(trackDist(x-9,z)>11){trunk.push([x-9,1.5,z]);leaf.push([x-9,4.2,z])}
 const pole=std({color:0x4a505c,metalness:.8,roughness:.4}),white=new THREE.MeshBasicMaterial({color:0x9a9a90});
 instances(scene,new THREE.BoxGeometry(G-RW,.02,G-RW),std({color:0x34363f,roughness:.8}),walk);
 instances(scene,new THREE.BoxGeometry(.25,.02,4),white,dashZ);instances(scene,new THREE.BoxGeometry(4,.02,.25),white,dashX);
 instances(scene,new THREE.CylinderGeometry(.12,.18,8,6),pole,poles);
 instances(scene,new THREE.SphereGeometry(.45,8,6),new THREE.MeshBasicMaterial({color:0xffe2a0}),lamps);
 const glow=tex(64,64,g=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,200,120,.45)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});
 instances(scene,new THREE.PlaneGeometry(18,18).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),pools);
 instances(scene,new THREE.CylinderGeometry(.1,.1,6,6),pole,sp);
 for(const [c,l] of [[0xff2222,red],[0x22ff66,green]])instances(scene,new THREE.BoxGeometry(.5,1,.5),new THREE.MeshBasicMaterial({color:c}),l);
 instances(scene,new THREE.CylinderGeometry(.2,.3,3,6),std({color:0x3b2d22}),trunk);
 instances(scene,new THREE.IcosahedronGeometry(1.7,1),std({color:0x1f4a2c,flatShading:true}),leaf);
}

const head=new THREE.SpotLight(0xfff1d0,500,70,.55,.6,1.6);let built=false;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;build(scene);scene.add(head,head.target)}
 renderer.toneMappingExposure=1.15;scene.background=sky;scene.environment=env;scene.fog.color.set(0x241d38);scene.fog.near=90;scene.fog.far=520;
 for(const o of scene.children){if(o.isHemisphereLight){o.intensity=.9;o.color.set(0x8f9fe0)}if(o.isDirectionalLight){o.intensity=.8;o.color.set(0xa8baff)}}
 const car=scene.children.find(o=>o.isGroup&&o.visible);if(!car)return;
 const p=car.position,R=2;
 p.x=THREE.MathUtils.clamp(p.x,X[0]-5,X[8]+5);p.z=THREE.MathUtils.clamp(p.z,Z[0]-5,Z[8]+5);
 for(const [x,z,hx,hz] of boxes){const dx=p.x-x,dz=p.z-z,ox=hx+R-Math.abs(dx),oz=hz+R-Math.abs(dz);if(ox>0&&oz>0){if(ox<oz)p.x+=Math.sign(dx)*ox;else p.z+=Math.sign(dz)*oz}}
 const fx=Math.sin(car.rotation.y),fz=Math.cos(car.rotation.y);
 head.position.set(p.x+fx*2,1.3,p.z+fz*2);head.target.position.set(p.x+fx*20,0,p.z+fz*20);
};
