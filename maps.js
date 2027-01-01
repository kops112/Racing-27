// 해안, 산악, 설원, 빗속 숲 맵. car.js 뒤에 로드됨
import * as THREE from 'three';
const T='https://raw.githubusercontent.com/mrdoob/three.js/643680ed5fc73ba27e32a6529d59cae8c8b3825c/examples/textures/';
const themes={
 sea:{top:0x2f7fd6,low:0xbfe2f5,cloud:.35,sun:[0xfff6e0,3.2],hemi:1.4,fog:[200,750],ground:0xd9c28f,rough:.7},
 mountain:{top:0x34467a,low:0xf29a55,cloud:.55,sun:[0xffa35c,2.6],hemi:.9,fog:[120,650],ground:0x8a8f55,rough:.75,grass:true},
 snow:{top:0x8e9dab,low:0xdfe6ec,cloud:.8,sun:[0xdfe8ff,1.4],hemi:1.5,fog:[60,380],ground:0xf2f5f8,rough:.4},
 rain:{top:0x20272f,low:0x5d6870,cloud:.95,sun:[0x9fb0c0,.8],hemi:.9,fog:[45,330],ground:0x52663f,rough:.08,grass:true}
};
const id=window.MAP,th=themes[id],W=16;
const pts=new THREE.CatmullRomCurve3(window.PTS.map(p=>new THREE.Vector3(p[0],0,p[1])),true).getSpacedPoints(400);
const box=new THREE.Box3().setFromPoints(pts),mid=box.getCenter(new THREE.Vector3());
const nearest=(x,z)=>{let b=pts[0],m=1e9;for(const p of pts){const d=(p.x-x)**2+(p.z-z)**2;if(d<m){m=d;b=p}}return[b,Math.sqrt(m)]};
let seed=3;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);
const std=o=>new THREE.MeshStandardMaterial(o);
const loader=new THREE.TextureLoader();
const texture=(file,rep,color)=>{const t=loader.load(T+file);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);if(color)t.colorSpace=THREE.SRGBColorSpace;return t};

const dome=new THREE.Mesh(new THREE.SphereGeometry(700,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
uniforms:{t:{value:0},top:{value:new THREE.Color(th.top)},low:{value:new THREE.Color(th.low)},cover:{value:th.cloud}},
vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform float t,cover;uniform vec3 top,low;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec2 p=v.xz/(y+.18)*1.4+t*.01;
vec3 c=mix(low,top,smoothstep(0.,.5,y));float k=fbm(p+fbm(p*.7));
float cl=smoothstep(.8-cover*.55,1.05-cover*.5,k)*smoothstep(0.,.1,y);
float lit=clamp((k-fbm(p+.25))*4.+.5,0.,1.);
c=mix(c,mix(low*.7,mix(low,vec3(1.),.5),lit),cl);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));
dome.frustumCulled=false;dome.renderOrder=-1;

function spots(n,min,max){const r=[];for(let i=0;i<n*8&&r.length<n;i++){const x=rnd(box.min.x-max,box.max.x+max),z=rnd(box.min.z-max,box.max.z+max),d=nearest(x,z)[1];if(d>min&&d<max&&!(id==='sea'&&x>box.max.x+18))r.push([x,z,rnd(.7,1.5)])}return r}
function put(scene,geo,mat,list){const m=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D();list.forEach(([x,z,s],i)=>{o.position.set(x,0,z);o.rotation.y=x+z;o.scale.setScalar(s);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();scene.add(m)}

let water,drops,fall=0;
function build(scene){
 const grass=th.grass&&texture('terrain/grasslight-big.jpg',140,true);
 for(const o of scene.children){
  if(o.isGroup&&nearest(o.position.x,o.position.z)[1]>=20)o.visible=false;
  if(!o.isMesh)continue;
  if(o.geometry.type==='PlaneGeometry')o.material=std({color:grass&&id!=='rain'?0xffe0b0:th.ground,map:grass||null,roughness:id==='rain'?.6:.95});
  else if(o.geometry.attributes.color)o.material=std({vertexColors:true,side:THREE.DoubleSide,roughness:th.rough,metalness:id==='rain'?.5:.1});
 }
 const trunk=std({color:0x5a4030}),rock=std({color:id==='snow'?0xb8c2cc:0x7d766c,flatShading:true});
 if(id==='sea'){
  const normal=texture('waternormals.jpg',14);
  water=new THREE.Mesh(new THREE.PlaneGeometry(600,1200).rotateX(-Math.PI/2),std({color:0x0d6f9c,metalness:.5,roughness:.12,normalMap:normal}));
  water.position.set(box.max.x+322,.08,mid.z);scene.add(water);
  const palms=spots(90,13,50),leaves=std({color:0x2f8a46,flatShading:true,side:THREE.DoubleSide});
  put(scene,new THREE.CylinderGeometry(.2,.35,7,7).translate(0,3.5,0),trunk,palms);
  for(let k=0;k<6;k++)put(scene,new THREE.ConeGeometry(.6,3.8,4).scale(1,1,.15).rotateZ(-1.9).translate(1.8,6.7,0).rotateY(k*1.05),leaves,palms);
 }else{
  const pines=spots(id==='rain'?420:240,13,70),leaf=std({color:id==='snow'?0x5f7a70:0x1f4a2a,flatShading:true});
  put(scene,new THREE.CylinderGeometry(.25,.4,2.4,6).translate(0,1.2,0),trunk,pines);
  [[2.4,3.4,3],[1.9,3,4.8],[1.3,2.6,6.4]].forEach(([r,h,y])=>put(scene,new THREE.ConeGeometry(r,h,9).translate(0,y,0),leaf,pines));
 }
 put(scene,new THREE.DodecahedronGeometry(1.4,1),rock,spots(70,14,55));
 if(id!=='sea'){
  const g=new THREE.RingGeometry(240,520,120,12),p=g.attributes.position,col=[],c=new THREE.Color(),tall=id==='mountain'?95:55;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x);
   const h=Math.max(0,Math.sin((r-240)/280*Math.PI)*tall*(1+.4*Math.sin(a*5)+.25*Math.sin(a*13+r*.03)+.12*Math.sin(a*31-r*.08)));p.setZ(i,h);
   c.set(id==='snow'||h>tall*1.1?0xe8edf2:id==='rain'?0x2e4436:0x5b5a3e).offsetHSL(0,0,rnd(-.04,.04));col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  const hills=new THREE.Mesh(g.rotateX(-Math.PI/2),std({vertexColors:true,flatShading:true,roughness:1}));hills.position.set(mid.x,-.5,mid.z);scene.add(hills);
 }
 if(id==='snow'||id==='rain'){
  const v=[];for(let i=0;i<1500;i++){const x=rnd(-30,30),y=rnd(0,25),z=rnd(-30,30);v.push(x,y,z);if(id==='rain')v.push(x,y+.7,z)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  drops=id==='rain'?new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xaabccc,transparent:true,opacity:.45})):new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:.16}));
  drops.frustumCulled=false;scene.add(drops);
 }
 scene.add(dome);
}

let built=false,last=0;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 if(scene.fog&&!built){built=true;build(scene)}
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 const now=performance.now()/1000,dt=Math.min(now-last,.05);last=now;
 scene.background=null;renderer.toneMappingExposure=1.05;scene.fog.color.set(th.low);[scene.fog.near,scene.fog.far]=th.fog;
 for(const o of scene.children){if(o.isHemisphereLight)o.intensity=th.hemi;if(o.isDirectionalLight){o.color.set(th.sun[0]);o.intensity=th.sun[1]}}
 dome.position.copy(camera.position);dome.updateMatrixWorld();dome.material.uniforms.t.value=now;
 if(water){water.material.normalMap.offset.x+=dt*.02;water.material.normalMap.offset.y+=dt*.01}
 if(drops){fall=(fall+dt*(id==='rain'?22:2.5))%25;drops.position.set(camera.position.x,-fall,camera.position.z);drops.scale.y=1;drops.updateMatrixWorld();
  const a=drops.geometry.attributes.position;for(let i=0;i<a.count;i++){if(a.getY(i)<fall)a.setY(i,a.getY(i)+25);else if(a.getY(i)>fall+26)a.setY(i,a.getY(i)-25)}a.needsUpdate=true}
 // 가드: 코스 바깥 이탈 제한
 const car=scene.children.find(o=>o.isGroup&&o.visible);if(!car)return;
 const [q,d]=nearest(car.position.x,car.position.z),max=W/2+4;
 if(d>max){car.position.x=q.x+(car.position.x-q.x)*max/d;car.position.z=q.z+(car.position.z-q.z)*max/d}
};
