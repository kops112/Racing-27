// AI 회피, 차체 찌그러짐, 피트 스톱, 타이어 마모. v8.js 뒤에 로드됨
import * as THREE from 'three';
const pts=new THREE.CatmullRomCurve3(window.PTS.map(p=>new THREE.Vector3(p[0],0,p[1])),true).getSpacedPoints(500);
const t=pts[21].clone().sub(pts[19]).normalize(),pit=pts[20].clone().add(new THREE.Vector3(t.z,0,-t.x).multiplyScalar(5.2));

function avoid(cars,dt){
 for(const c of cars.slice(1)){
  c.lane??=c.off;let blocked=false;
  const fx=Math.sin(c.h),fz=Math.cos(c.h);
  for(const o of cars){if(o===c)continue;
   const dx=o.m.position.x-c.m.position.x,dz=o.m.position.z-c.m.position.z,ahead=dx*fx+dz*fz,left=dx*fz-dz*fx;
   if(ahead<-3||ahead>20||Math.abs(left)>4.2)continue;
   blocked=true;c.off+=(left>0?-1:1)*dt*9;
   if(ahead>0&&ahead<9&&Math.abs(left)<2.8)c.v*=1-dt*2.5;
  }
  if(!blocked)c.off+=(c.lane-c.off)*dt*.4;
  c.off=Math.max(-6,Math.min(6,c.off));
 }
}

// 손상 부위의 정점을 안쪽으로 우그러뜨림 (차마다 geometry를 복제해서 사용)
function dent(car,d){
 const body=car.children[0];if(!body||!car.getObjectByName('contact'))return false;
 car.updateMatrixWorld(true);const inv=car.matrixWorld.clone().invert(),v=new THREE.Vector3();
 body.traverse(m=>{
  if(!m.isMesh||m.geometry.attributes.position.normalized||/wheel|tire|tyre|rim/i.test(m.name+m.material.name))return;
  if(!m.userData.orig){m.userData.orig=m.geometry;m.geometry=m.geometry.clone()}
  const src=m.userData.orig.attributes.position,out=m.geometry.attributes.position;
  const rel=inv.clone().multiply(m.matrixWorld),back=rel.clone().invert();
  for(let i=0;i<src.count;i++){
   v.fromBufferAttribute(src,i).applyMatrix4(rel);
   const n=Math.sin(v.x*7+v.y*11)*Math.sin(v.z*6+v.x*3),k=.55+.45*n;
   const f=d.front/100*Math.max(0,(v.z-1.1)/1.4),b=d.rear/100*Math.max(0,(-v.z-1.1)/1.4);
   const l=d.left/100*Math.max(0,(v.x-.5)/.7),r=d.right/100*Math.max(0,(-v.x-.5)/.7);
   v.z+=(b-f)*.7*k;v.x+=(r-l)*.4*k;v.y-=(f+b)*.25*Math.max(0,n)*(v.y>.6?1:0);
   v.applyMatrix4(back);out.setXYZ(i,v.x,v.y,v.z);
  }
  out.needsUpdate=true;m.geometry.computeBoundingSphere();
 });
 return true;
}

const hud=document.createElement('div');
hud.style.cssText='position:fixed;right:10px;top:84px;width:92px;padding:6px;border-radius:10px;background:#0009;font-size:12px;font-weight:800;text-align:center;color:#fff';
const info=document.createElement('div');
info.style.cssText='position:fixed;top:20%;width:100%;text-align:center;font-size:22px;font-weight:900;color:#ffd21f;text-shadow:0 2px 6px #000;pointer-events:none';
document.body.append(hud,info);

function pitStop(scene){
 const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');
 g.fillStyle='#ffd21f';g.fillRect(0,0,256,128);g.fillStyle='#111';g.font='bold 80px sans-serif';g.textAlign='center';g.fillText('PIT',128,92);
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const yaw=Math.atan2(t.x,t.z);
 const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=yaw;scene.add(m)};
 add(new THREE.PlaneGeometry(6,10).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffd21f,transparent:true,opacity:.4,depthWrite:false}),pit.x,.12,pit.z);
 add(new THREE.BoxGeometry(4,2,.2),new THREE.MeshBasicMaterial({map}),pit.x,5,pit.z);
 for(const s of [-2,2])add(new THREE.BoxGeometry(.2,5,.2),new THREE.MeshStandardMaterial({color:0x999999}),pit.x+t.z*s*1.6,2.5,pit.z-t.x*s*1.6);
}

let built=false,last=0,wear=0,service=0,prev,done=false;const level=new Map();
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;pitStop(scene)}
 const cars=window.CARS,D=window.DMG;if(!cars||!D)return;
 const now=performance.now()/1000,dt=Math.min(now-last,.05)||.016;last=now;
 const me=cars[0],p=me.m.position;
 cars.forEach((c,i)=>{
  const a=c.dmg||0,d=i?{front:a,rear:a*.5,left:i%2?a*.7:0,right:i%2?0:a*.7}:D;
  const key=[d.front,d.rear,d.left,d.right].map(x=>Math.ceil(x/12)).join();
  if(level.get(c.m)!==key&&(key!=='0,0,0,0'||level.has(c.m))&&dent(c.m,d))level.set(c.m,key);
 });
 if(!window.GO)return;
 avoid(cars,dt);
 if(prev)wear=Math.min(100,wear+Math.min(3,p.distanceTo(prev))/25);prev=p.clone();
 const inPit=Math.hypot(p.x-pit.x,p.z-pit.z)<5.5;
 const need=wear>1||Object.values(D).some(x=>x>0);
 if(inPit&&me.v<6&&need&&!done){
  service+=dt;me.v=0;info.textContent='정비 중… '+Math.max(0,3.5-service).toFixed(1)+'초';
  if(service>=3.5){wear=0;service=0;done=true;for(const k in D)D[k]=0;window.DRAW();window.PERF=1}
 }else{service=0;if(!inPit)done=false;
  info.textContent=done?'정비 완료! 출발하세요':wear>=100?'타이어 한계! 피트에 정차하세요':wear>70?'피트 스톱 필요':''}
 window.PERF=(window.PERF??1)*(wear>=100?.4:1-Math.max(0,wear-50)*.004);
 hud.innerHTML='타이어 '+Math.round(100-wear)+'%<div style="height:7px;background:#444;margin-top:4px"><div style="height:7px;width:'+(100-wear)+'%;background:hsl('+(120-wear*1.2)+',85%,48%)"></div></div>피트 '+Math.round(Math.hypot(p.x-pit.x,p.z-pit.z))+'m';
};
