// 아스팔트, 밝기, 전 차량 바퀴 물보라, 색상, 로딩 완료 판정. 마지막에 로드됨
import * as THREE from 'three';
const id=window.MAP,wet=id==='rain',snow=id==='snow',opt=window.OPT;
const pts=new THREE.CatmullRomCurve3(window.PTS.map(p=>new THREE.Vector3(p[0],0,p[1])),true).getSpacedPoints(500);
const rnd=(a=0,b=1)=>a+Math.random()*(b-a);

function asphalt(){
 const S=512,h=document.createElement('canvas');h.width=h.height=S;const g=h.getContext('2d');
 g.fillStyle='#777';g.fillRect(0,0,S,S);
 for(let i=0;i<22000;i++){const v=rnd(55,190)|0;g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.arc(rnd(0,S),rnd(0,S),rnd(.6,2.6),0,7);g.fill()}
 const src=g.getImageData(0,0,S,S).data,n=document.createElement('canvas');n.width=n.height=S;const ng=n.getContext('2d'),img=ng.createImageData(S,S),H=(x,y)=>src[(((y+S)%S)*S+(x+S)%S)*4]/255;
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const v=new THREE.Vector3((H(x-1,y)-H(x+1,y))*2,(H(x,y+1)-H(x,y-1))*2,1).normalize(),i=(y*S+x)*4;img.data.set([v.x*127+128,v.y*127+128,v.z*127+128,255],i)}
 ng.putImageData(img,0,0);
 const c=document.createElement('canvas');c.width=c.height=S;const cg=c.getContext('2d');cg.filter='brightness(.75)';cg.drawImage(h,0,0);cg.filter='none';
 for(let i=0;i<40;i++){cg.fillStyle=`rgba(${rnd()<.5?'0,0,0':'190,185,175'},${rnd(.04,.12)})`;cg.beginPath();cg.ellipse(rnd(0,S),rnd(0,S),rnd(20,90),rnd(8,40),rnd(0,3),0,7);cg.fill()}
 const tex=cv=>{const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=16;return t};
 const map=tex(c);map.colorSpace=THREE.SRGBColorSpace;return[map,tex(n)];
}
function strip(scene,off,w,from,to,color,opacity){
 const v=[];for(let i=from;i<to;i++){const P=(k,o)=>{const a=pts[k%500],b=pts[(k+1)%500],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return[a.x-dz/l*o,.065,a.z+dx/l*o]};const a=P(i,off),b=P(i,off+w),c=P(i+1,off),d=P(i+1,off+w);v.push(...a,...b,...c,...b,...d,...c)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
 scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide})));
}
function road(scene){
 const [map,normal]=asphalt();
 const mat=new THREE.MeshStandardMaterial({map,normalMap:normal,normalScale:new THREE.Vector2(1.2,1.2),roughness:wet?.28:.88,metalness:wet?.35:0,color:snow?0xdde4ee:0xffffff,side:THREE.DoubleSide,envMapIntensity:wet?1:.35});
 for(const m of [...scene.children]){const c=m.geometry?.attributes.color;if(!m.isMesh||m.isInstancedMesh||!c||c.count<600)continue;
  m.geometry.computeBoundingBox();if(m.geometry.boundingBox.max.y>.1||c.getX(100)>.2)continue;
  const p=m.geometry.attributes.position,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=p.getX(i)/8;uv[i*2+1]=p.getZ(i)/8}
  m.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));m.material=mat}
 for(const o of [-2.4,-1.5,1,1.9])strip(scene,o,.45,0,500,0x08080a,.28);
 for(let i=40;i<500;i+=115)strip(scene,rnd()<.5?-7:.4,6.4,i,i+22,0x050507,.22);
}

function paint(car){
 const list=[];car.children[0].traverse(o=>{if(o.isMesh&&!Array.isArray(o.material))list.push(o)});
 let body=list.filter(o=>/paint|body/i.test(o.material.name));
 if(!body.length){const solid=list.filter(o=>!o.material.transparent&&!/tire|tyre|rubber|glass|light|lamp|rim|wheel/i.test(o.material.name));solid.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count);body=solid.slice(0,1)}
 const f={metal:[.85,.28,1],pearl:[.45,.18,1],matte:[.2,.85,0]}[opt.finish];
 for(const o of body){const m=o.material.clone();m.map=null;m.color.set(opt.paint);[m.metalness,m.roughness,m.clearcoat]=f;if(opt.finish==='pearl'){m.iridescence=.7;m.iridescenceIOR=1.4}o.material=m}
 for(const o of list)if(/rim|wheel/i.test(o.material.name+o.name)&&!/tire|tyre|rubber/i.test(o.material.name)){const m=o.material.clone();m.map=null;m.color.set(opt.wheel);m.metalness=1;m.roughness=.3;o.material=m}
}

const MAX=1600,pos=new Float32Array(MAX*3).fill(-99),vel=[...Array(MAX)].map(()=>[0,0,0,0]),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
const spray=new THREE.Points(geo,new THREE.PointsMaterial({color:snow?0xffffff:0xc4d8ea,size:.17,transparent:true,opacity:.65,depthWrite:false}));spray.frustumCulled=false;
let next=0,built=false,last=0,painted,readyAt=0;const prev=new Map(),started=performance.now();

const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;road(scene);if(wet||snow)scene.add(spray)}
 const night=id==='city';renderer.toneMappingExposure=night?1.45:1.15;
 for(const o of scene.children)if(o.isHemisphereLight){o.intensity=Math.max(o.intensity,night?2.2:1.4);o.groundColor.set(0x6a6a72)}
 const now=performance.now(),dt=Math.min((now-last)/1000,.05)||.016;last=now;
 const cars=scene.children.filter(o=>o.isGroup&&o.visible&&o.getObjectByName('contact'));
 if(cars[0]&&painted!==cars[0]){painted=cars[0];paint(cars[0])}
 if(!window.READY){if(cars.length===4)readyAt||=now+1500;if((readyAt&&now>readyAt)||now-started>40000)window.READY=true}
 if(!(wet||snow))return;
 for(const car of cars){const p=car.position,q=prev.get(car);prev.set(car,p.clone());if(!q)continue;
  const speed=Math.min(60,p.distanceTo(q)/dt);if(speed<5)continue;
  const fx=Math.sin(car.rotation.y),fz=Math.cos(car.rotation.y);
  for(const z of [-1.6,1.5])for(const x of [-1,1])for(let k=0;k<(z<0?3:1);k++){const i=next++%MAX;pos.set([p.x+fx*z+fz*x*1.05,.2,p.z+fz*z-fx*x*1.05],i*3);
   vel[i]=[fz*x*rnd(0,2.5)-fx*speed*rnd(-.05,.2),rnd(.5,1+speed*.08),-fx*x*rnd(0,2.5)-fz*speed*rnd(-.05,.2),rnd(.2,.7)]}}
 for(let i=0;i<MAX;i++){const v=vel[i];if(v[3]<=0){pos[i*3+1]=-99;continue}v[3]-=dt;v[1]-=11*dt;for(let k=0;k<3;k++)pos[i*3+k]+=v[k]*dt}
 geo.attributes.position.needsUpdate=true;
};
