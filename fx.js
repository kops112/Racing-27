// 출발 게이트, 물웅덩이/물보라, 눈보라/타이어 자국, 두바이 맵. 마지막에 로드됨
import * as THREE from 'three';
const id=window.MAP,wet=id==='rain',snow=id==='snow',dubai=id==='dubai';
const pts=new THREE.CatmullRomCurve3(window.PTS.map(p=>new THREE.Vector3(p[0],0,p[1])),true).getSpacedPoints(400);
const nearest=(x,z)=>{let b=pts[0],m=1e9;for(const p of pts){const d=(p.x-x)**2+(p.z-z)**2;if(d<m){m=d;b=p}}return[b,Math.sqrt(m)]};
let seed=9;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);
const std=o=>new THREE.MeshStandardMaterial(o),o3=new THREE.Object3D();
const puddles=[];let spray,vel,marks,mark=0,next=0,lastPos,last=0;

function build(scene){
 const a=pts[0],steel=std({color:0x22262e,metalness:.8,roughness:.4});
 const add=(w,h,d,x,y,z,m)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=true;scene.add(b)};
 for(const s of [-1,1])add(.6,7,.6,a.x+s*9,3.5,a.z,steel);
 const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d');
 for(let i=0;i<32;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?'#fff':'#111';g.fillRect(i*16,j*16,16,16)}
 g.fillStyle='#c1121f';g.fillRect(96,8,320,48);g.fillStyle='#fff';g.font='bold 32px sans-serif';g.textAlign='center';g.fillText('START / FINISH',256,44);
 const banner=new THREE.CanvasTexture(c);banner.colorSpace=THREE.SRGBColorSpace;
 add(18.6,1.6,.3,a.x,7,a.z,std({map:banner}));
 if(dubai){
  for(const o of scene.children){if(!o.isMesh)continue;if(o.geometry.type==='PlaneGeometry')o.material=std({color:0xd8b778,roughness:1});else if(o.geometry.attributes.color)o.material=std({vertexColors:true,side:THREE.DoubleSide,roughness:.65,metalness:.15})}
  const towers=[0x7fa6c4,0xb9a27c,0x6f8f8a].map(color=>std({color,metalness:.85,roughness:.18}));
  for(let n=0,t=0;n<70&&t<900;t++){const x=rnd(-170,310),z=rnd(-260,340);if(nearest(x,z)[1]<32)continue;n++;
   let y=0,w=rnd(12,22);const levels=rnd(2,5)|0,m=towers[n%3],round=n%2;
   for(let k=0;k<levels;k++){const h=rnd(14,34),geo=round?new THREE.CylinderGeometry(w*.46,w*.5,h,20):new THREE.BoxGeometry(w,h,w*.8);const b=new THREE.Mesh(geo,m);b.position.set(x,y+h/2,z);scene.add(b);add(w*1.04,.5,w*(round?1.04:.84),x,y+h,z,steel);y+=h;w*=.72}
   add(.4,14,.4,x,y+7,z,steel)}
  const rails=[];for(let i=0;i<400;i+=2)for(const s of [-1,1]){const p=pts[i],q=pts[i+1],dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz);rails.push([p.x-dz/l*s*13,p.z+dx/l*s*13,Math.atan2(dx,dz),l*2.1])}
  const rm=new THREE.InstancedMesh(new THREE.BoxGeometry(.2,.5,1),std({color:0xd0d4da,metalness:.8,roughness:.3}),rails.length);
  rails.forEach(([x,z,r,l],i)=>{o3.position.set(x,.7,z);o3.rotation.set(0,r,0);o3.scale.set(1,1,l);o3.updateMatrix();rm.setMatrixAt(i,o3.matrix)});rm.computeBoundingSphere();scene.add(rm);
 }
 if(wet){const m=std({color:0x3a444c,metalness:1,roughness:.02,transparent:true,opacity:.75,depthWrite:false});
  for(let i=12;i<400;i+=23){const p=pts[i],r=rnd(2,4),d=new THREE.Mesh(new THREE.CircleGeometry(r,24).rotateX(-Math.PI/2),m);d.position.set(p.x+rnd(-4,4),.09,p.z+rnd(-4,4));d.scale.z=rnd(.5,1.4);scene.add(d);puddles.push([d.position,r])}}
 if(wet||snow){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(900).fill(-99),3));vel=[...Array(300)].map(()=>[0,0,0,0]);
  spray=new THREE.Points(geo,new THREE.PointsMaterial({color:wet?0xbfd2e0:0xffffff,size:.3,transparent:true,opacity:.55,depthWrite:false}));spray.frustumCulled=false;scene.add(spray);
 }
 if(snow){marks=new THREE.InstancedMesh(new THREE.PlaneGeometry(.45,1.3).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x566273,transparent:true,opacity:.45,depthWrite:false}),600);marks.count=0;marks.frustumCulled=false;scene.add(marks)}
}

let built=false;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 if(dubai&&scene.fog&&!built)for(const o of scene.children)if(o.isGroup&&nearest(o.position.x,o.position.z)[1]>=20)o.visible=false;
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;build(scene)}
 const now=performance.now()/1000,dt=Math.min(now-last,.05)||.016;last=now;
 const car=scene.children.find(o=>o.isGroup&&o.visible);if(!car)return;
 const p=car.position;
 if(dubai){scene.fog.color.set(0xe8d3ad);scene.fog.near=200;scene.fog.far=750;const [q,d]=nearest(p.x,p.z);if(d>12){p.x=q.x+(p.x-q.x)*12/d;p.z=q.z+(p.z-q.z)*12/d}}
 if(!spray)return;
 lastPos||=p.clone();const speed=Math.min(60,p.distanceTo(lastPos)/dt);lastPos.copy(p);
 const fx=Math.sin(car.rotation.y),fz=Math.cos(car.rotation.y);
 const deep=puddles.some(([c,r])=>Math.hypot(c.x-p.x,c.z-p.z)<r);
 const a=spray.geometry.attributes.position;
 let born=speed>6?Math.ceil(speed/(deep?3:12)):0;
 while(born--){const i=next++%300,s=rnd()<.5?-1:1;a.setXYZ(i,p.x-fx*1.8+fz*s,.25,p.z-fz*1.8-fx*s);vel[i]=[rnd(-2,2)-fx*speed*.12,rnd(1,deep?8:3.5),rnd(-2,2)-fz*speed*.12,rnd(.3,.8)]}
 for(let i=0;i<300;i++){const v=vel[i];if(v[3]<=0){a.setY(i,-99);continue}v[3]-=dt;v[1]-=12*dt;a.setXYZ(i,a.getX(i)+v[0]*dt,a.getY(i)+v[1]*dt,a.getZ(i)+v[2]*dt)}
 a.needsUpdate=true;spray.material.size=deep?.55:.3;
 if(marks&&speed>3&&(!marks.prev||marks.prev.distanceTo(p)>1.1)){marks.prev=p.clone();
  for(const s of [-1,1]){const i=mark++%600;o3.position.set(p.x-fx*1.5+fz*s*.9,.1,p.z-fz*1.5-fx*s*.9);o3.rotation.set(0,car.rotation.y,0);o3.scale.set(1,1,1);o3.updateMatrix();marks.setMatrixAt(i,o3.matrix)}
  marks.count=Math.min(600,mark);marks.instanceMatrix.needsUpdate=true}
};
