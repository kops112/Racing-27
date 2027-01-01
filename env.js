// 배경/렌더링 전용. 차량, 물리, 조작, 카메라는 건드리지 않음
import * as THREE from 'three';
const TEX='https://raw.githubusercontent.com/mrdoob/three.js/643680ed5fc73ba27e32a6529d59cae8c8b3825c/examples/textures/terrain/';
const W=16,N=500;
const curve=new THREE.CatmullRomCurve3([[0,0],[0,90],[40,140],[110,130],[120,70],[70,40],[90,-20],[150,-60],[110,-120],[30,-110],[0,-60]].map(p=>new THREE.Vector3(p[0],0,p[1])),true);
const pts=curve.getSpacedPoints(N).slice(0,N);
const side=i=>{const a=pts[(i+1)%N],c=pts[(i-1+N)%N];return new THREE.Vector3(a.z-c.z,0,c.x-a.x).normalize()};
const dist=(x,z)=>Math.sqrt(pts.reduce((m,p)=>Math.min(m,(p.x-x)**2+(p.z-z)**2),1e9));
let seed=7;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);
const std=o=>new THREE.MeshStandardMaterial(o);
function canvasTex(w,h,draw,rep=1){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;return t}
const grain=(base,range,n)=>canvasTex(512,512,(g,w,h)=>{g.fillStyle=`rgb(${base},${base},${base})`;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=base+rnd(-range,range)|0;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(rnd(0,w),rnd(0,h),rnd(1,3),rnd(1,3))}for(let i=0;i<25;i++){g.fillStyle=`rgba(0,0,0,${rnd(.02,.09)})`;g.beginPath();g.ellipse(rnd(0,w),rnd(0,h),rnd(10,60),rnd(4,25),rnd(0,3),0,7);g.fill()}});

function ribbon(scene,from,to,y,mat,keep=()=>true,vertical=0){
 const v=[],uv=[];
 for(let i=0;i<N;i++){if(!keep(i))continue;const j=(i+1)%N;
  const P=(k,o,h)=>{const p=pts[k].clone().addScaledVector(side(k),o);p.y=h;return p};
  const a=P(i,from,y),b=P(i,to,y+vertical),c=P(j,from,y),d=P(j,to,y+vertical);
  for(const p of [a,b,c,b,d,c]){v.push(p.x,p.y,p.z);uv.push(p.x/6,p.z/6)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m;
}
function instances(scene,geo,mat,list,shadow){
 const m=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D(),c=new THREE.Color();
 list.forEach((t,i)=>{o.position.set(t.x,t.y||0,t.z);o.rotation.y=t.r||0;o.scale.set(t.s||1,t.sy||t.s||1,t.s||1);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(t.c)m.setColorAt(i,c.set(t.c))});
 m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);return m;
}
function triangles(count,make){const v=[];for(let i=0;i<count;i++)v.push(...make());const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g}
function spots(n,min,max){const r=[];while(r.length<n){const x=rnd(-90,240),z=rnd(-210,230),d=dist(x,z);if(d>min&&d<max)r.push({x,z,r:rnd(0,6.28)})}return r}

const grassChunks=[];
function build(renderer,scene){
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 scene.fog=new THREE.Fog(0xb4c4d4,90,650);
 const road=grain(205,50,26000),rough=grain(215,40,9000);
 const tl=new THREE.TextureLoader();
 const gmap=tl.load(TEX+'grasslight-big.jpg'),gnm=tl.load(TEX+'grasslight-big-nm.jpg');
 for(const t of [gmap,gnm]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(140,140);t.anisotropy=8}gmap.colorSpace=THREE.SRGBColorSpace;
 for(const o of [...scene.children]){
  if(o.isGroup&&dist(o.position.x,o.position.z)>=20)o.visible=false;
  if(!o.isMesh)continue;
  if(o.geometry.type==='PlaneGeometry')o.material=std({map:gmap,normalMap:gnm,roughness:1});
  else if(o.geometry.attributes.color){o.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:o.geometry.attributes.position.count},(_,i)=>[o.geometry.attributes.position.getX(i)/7,o.geometry.attributes.position.getZ(i)/7]).flat(),2));
   o.material=std({vertexColors:true,side:THREE.DoubleSide,map:road,bumpMap:road,bumpScale:1.5,roughnessMap:rough,roughness:.85,envMapIntensity:.6})}
 }
 const paint=std({color:0xe8e6da,map:grain(225,30,12000),roughness:.45,side:THREE.DoubleSide});
 for(const o of [-W/2+.5,W/2-.75])ribbon(scene,o,o+.25,.07,paint);
 ribbon(scene,-.12,.12,.07,paint,i=>i%8<4);
 const dirt=std({color:0x8a7152,map:rough,bumpMap:rough,bumpScale:3,roughness:1,side:THREE.DoubleSide});
 ribbon(scene,-W/2-3.5,-W/2-1.2,.02,dirt);ribbon(scene,W/2+1.2,W/2+3.5,.02,dirt);
 const steel=std({color:0xb8bec6,metalness:.9,roughness:.35,side:THREE.DoubleSide});
 const posts=[],poles=[],lamps=[];
 for(const s of [-1,1]){const o=s*(W/2+5);ribbon(scene,o,o,.55,steel,()=>true,.4);
  for(let i=0;i<N;i+=4){const p=pts[i].clone().addScaledVector(side(i),o);posts.push({x:p.x,y:.45,z:p.z})}}
 for(let i=10;i<N;i+=28){const p=pts[i].clone().addScaledVector(side(i),W/2+7);poles.push({x:p.x,y:4,z:p.z});lamps.push({x:p.x,y:8.1,z:p.z})}
 instances(scene,new THREE.BoxGeometry(.15,.9,.15),steel,posts);
 instances(scene,new THREE.CylinderGeometry(.12,.18,8,8),steel,poles,true);
 instances(scene,new THREE.BoxGeometry(1.2,.25,.5),std({color:0x333840,emissive:0x554a30}),lamps);

 // 3D 나무: 줄기 + 잎 삼각형, 3가지 형태
 const trees=spots(210,17,75),bark=std({color:0x5a4332,map:rough,bumpMap:rough,bumpScale:4,roughness:1});
 const leaf=std({roughness:.8,side:THREE.DoubleSide});
 [[2.8,2.6,5],[2,4,6],[3.6,2.2,4.5]].forEach(([rx,ry,cy],k)=>{
  const crown=triangles(420,()=>{let x,y,z;do{x=rnd(-1,1);y=rnd(-1,1);z=rnd(-1,1)}while(x*x+y*y+z*z>1);x*=rx;y=y*ry+cy;z*=rx;return[x,y,z,x+rnd(-.6,.6),y+rnd(-.3,.5),z+rnd(-.6,.6),x+rnd(-.6,.6),y+rnd(-.5,.3),z+rnd(-.6,.6)]});
  const list=trees.filter((_,i)=>i%3===k).map(t=>({...t,s:rnd(.7,1.5),c:new THREE.Color().setHSL(rnd(.22,.33),rnd(.35,.6),rnd(.16,.3))}));
  instances(scene,crown,leaf,list,true);
  instances(scene,new THREE.CylinderGeometry(.18,.4,cy,7).translate(0,cy/2,0),bark,list.map(t=>({...t,c:null})),true);
 });
 // 풀잎: 구역별 인스턴싱 + 거리 컬링
 const tuft=triangles(14,()=>{const x=rnd(-.5,.5),z=rnd(-.5,.5);return[x-.05,0,z,x+.05,0,z,x+rnd(-.2,.2),rnd(.3,.75),z+rnd(-.2,.2)]});
 const cells={};for(const t of spots(3500,W/2+5.5,26))(cells[(t.x/50|0)+','+(t.z/50|0)]||=[]).push({...t,s:rnd(.7,1.4),c:new THREE.Color().setHSL(rnd(.2,.3),.5,rnd(.22,.36))});
 for(const l of Object.values(cells)){const m=instances(scene,tuft,leaf,l);grassChunks.push(m)}
 // 바위
 const rock=new THREE.IcosahedronGeometry(1,2),p=rock.attributes.position;
 for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),k=1+.25*Math.sin(v.x*5+v.y*3)+.15*Math.sin(v.z*9);v.multiplyScalar(k);p.setXYZ(i,v.x,v.y,v.z)}rock.computeVertexNormals();
 instances(scene,rock,std({color:0x85827a,map:rough,bumpMap:rough,bumpScale:5,roughness:.95,flatShading:true}),spots(70,16,60).map(t=>({...t,s:rnd(.5,2.2),sy:rnd(.4,1.4)})),true);
 // 유리 건물
 const win=canvasTex(128,256,g=>{g.fillStyle='#b9b4aa';g.fillRect(0,0,128,256);for(let y=8;y<256;y+=24)for(let x=8;x<128;x+=24){g.fillStyle=`hsl(208,30%,${rnd(22,55)}%)`;g.fillRect(x,y,17,16)}});
 const glass=std({map:win,metalness:.55,roughness:.18,envMapIntensity:1.4});
 for(const t of spots(16,40,85)){const h=rnd(10,32),b=new THREE.Mesh(new THREE.BoxGeometry(rnd(8,14),h,rnd(8,14)),glass);b.position.set(t.x,h/2,t.z);b.rotation.y=t.r;b.castShadow=b.receiveShadow=true;scene.add(b)}
 // 원경 산
 const g=new THREE.RingGeometry(270,540,128,14),q=g.attributes.position,col=[],c=new THREE.Color();
 for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x),t=(r-270)/270;
  const h=Math.max(0,Math.sin(t*Math.PI)*(45+22*Math.sin(a*5)+13*Math.sin(a*13+r*.03)+7*Math.sin(a*31-r*.08)));q.setZ(i,h);
  c.set(h>52?0x77736b:0x3e5a34).offsetHSL(0,0,rnd(-.04,.04));col.push(c.r,c.g,c.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const hills=new THREE.Mesh(g,std({vertexColors:true,roughness:1,flatShading:true}));hills.rotation.x=-Math.PI/2;hills.position.set(70,-.5,10);scene.add(hills);
}

let done=false;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 if(!scene.fog)return;
 if(!done){done=true;build(renderer,scene)}
 for(const m of grassChunks)m.visible=m.boundingSphere.center.distanceTo(camera.position)<110;
};
