// 건물/하늘 렌더링 전용. city.js 뒤에 로드됨
import * as THREE from 'three';
let seed=5;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);

// 셰이더 밤하늘: 겹친 노이즈 구름, 수평선 광공해
const dome=new THREE.Mesh(new THREE.SphereGeometry(700,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:0}},
vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec2 p=v.xz/(y+.18)*1.4+t*.004;
vec3 c=mix(vec3(.022,.028,.05),vec3(.003,.007,.022),smoothstep(0.,.6,y));
float k=fbm(p+fbm(p*.7)),cl=smoothstep(.42,.75,k),lit=clamp((k-fbm(p+.25))*4.+.5,0.,1.);
vec3 cc=mix(vec3(.012,.015,.027),vec3(.05,.045,.055),lit)+vec3(.07,.035,.018)*(1.-smoothstep(0.,.45,y));
c=mix(c,cc,cl*smoothstep(0.,.08,y));c+=vec3(.09,.052,.032)*pow(1.-y,7.);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));
dome.frustumCulled=false;dome.renderOrder=-1;

// 외벽 재질: 색, 실내조명, 거칠기 맵을 따로 생성
function facade(wall,glass,fw,fh,lit,rough,metal){
 const cv=()=>{const c=document.createElement('canvas');c.width=c.height=512;return c.getContext('2d')};
 const a=cv(),e=cv(),r=cv(),box=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 box(a,wall,0,0,512,512);box(e,'#000',0,0,512,512);box(r,'#ddd',0,0,512,512);
 for(let i=0;i<5000;i++)box(a,`rgba(${rnd()<.5?'0,0,0':'255,255,255'},.06)`,rnd(0,512),rnd(0,512),2,rnd(1,6));
 const W=512/16,H=512/10;
 for(let f=0;f<10;f++){const busy=rnd()<.15;for(let i=0;i<16;i++){
  const x=i*W+(W-fw)/2,y=f*H+(H-fh)/2;
  box(a,'#777c82',x-1,y-1,fw+2,fh+2);box(a,glass,x,y,fw,fh);box(r,rough,x,y,fw,fh);
  if(rnd()<(busy?.75:lit)){const c=rnd()<.7?`hsl(${rnd(30,45)},${rnd(35,60)}%,${rnd(25,62)}%)`:`hsl(210,20%,${rnd(35,65)}%)`;
   box(e,c,x,y,fw,fh);box(e,'rgba(0,0,0,.55)',x,y,fw,fh*rnd(0,.6));box(e,'rgba(0,0,0,.4)',x+rnd(0,fw-6),y+fh*.6,rnd(3,9),fh*.4)}
  box(a,'#4a4f55',x+fw/2,y,1,fh);box(e,'#000',x+fw/2,y,1,fh)}}
 const tex=(g,color)=>{const t=new THREE.CanvasTexture(g.canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(.5,.5);t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;return t};
 const rm=tex(r);
 return new THREE.MeshStandardMaterial({map:tex(a,true),emissiveMap:tex(e,true),emissive:0xffffff,emissiveIntensity:.85,roughnessMap:rm,bumpMap:rm,bumpScale:2,roughness:rough===undefined?1:.95,metalness:metal,envMapIntensity:.9,vertexColors:true});
}

const chunks=[];
function build(scene){
 const styles=[facade('#1b232d','#0c1724',30,46,.28,'#222',.45),facade('#2a231d','#17120e',28,40,.22,'#333',.4),facade('#77746e','#0d131c',20,30,.3,'#2a2a2a',.1),facade('#8a7a66','#10141a',14,34,.34,'#333',.05),facade('#596069','#0b121b',26,24,.25,'#2a2a2a',.5)];
 const ids=new Map(),parts=new Map(),tints=[0xffffff,0xc9d6e2,0xe6d8c6,0xb8bcc0,0xd5e0d8,0xa9b4c4];
 const part=(x,y,z,w,h,d,color,fine)=>{const k=(x/160|0)+','+(z/160|0)+fine;if(!parts.has(k))parts.set(k,{fine,list:[]});parts.get(k).list.push([x,y,z,w,h,d,color])};
 for(const m of [...scene.children]){
  if(!m.isMesh||m.isInstancedMesh||!m.material.emissiveMap){if(m.material?.isMeshBasicMaterial&&m.material.map&&!m.isInstancedMesh&&!m.material.transparent)m.material.color.set(0xb0b0b0);continue}
  if(!ids.has(m.material))ids.set(m.material,ids.size%5);const s=ids.get(m.material);m.material=styles[s];
  const g=m.geometry,p=g.attributes.position,uv=g.attributes.uv,col=new Float32Array(p.count*3),c=new THREE.Color();
  for(let v=0;v+23<p.count;v+=24){
   const b=new THREE.Box3();for(let i=v;i<v+24;i++)b.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i));
   c.set(tints[rnd(0,6)|0]);const ou=(rnd(0,16)|0)/8,ov=(rnd(0,10)|0)/5;
   for(let i=v;i<v+24;i++){c.toArray(col,i*3);uv.setXY(i,uv.getX(i)+ou,uv.getY(i)+ov)}
   const {x:w,y:h,z:d}=b.getSize(new THREE.Vector3()),{x,z}=b.getCenter(new THREE.Vector3()),y0=b.min.y,top=b.max.y;
   const trim=[0x3a424c,0x4a3d30,0x8d8981,0x9c8c76,0x6b737d][s];
   part(x,top+.4,z,w+.8,.8,d+.8,trim);
   if(h<5)continue;
   for(const sx of [-1,1])for(const sz of [-1,1])part(x+sx*w/2,y0+h/2,z+sz*d/2,.7,h,.7,trim);
   if(s>1)for(let y=y0+6.4;y<top-2;y+=6.4)part(x,y,z,w+.5,.25,d+.5,trim,'f');
   else for(let o=-w/2+4;o<w/2-2;o+=4)for(const sz of [-1,1])part(x+o,y0+h/2,z+sz*(d/2+.2),.15,h,.4,trim,'f');
   if(y0===0){part(x,4.2,z,w+2,.35,d+2,0x22252a);part(x,.5,z,w+.6,1,d+.6,0x55524d)}
   for(let i=0;i<3;i++)part(x+rnd(-w,w)*.3,top+1.4,z+rnd(-d,d)*.3,rnd(2,5),rnd(1,2.5),rnd(2,4),0x50555b,'f');
   if(h>60)part(x,top+6,z,.25,11,.25,0x888d93);
  }
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
 }
 const unit=new THREE.BoxGeometry(),mat=new THREE.MeshStandardMaterial({roughness:.65,metalness:.3}),o=new THREE.Object3D(),c=new THREE.Color();
 for(const {fine,list} of parts.values()){
  const m=new THREE.InstancedMesh(unit,mat,list.length);
  list.forEach(([x,y,z,w,h,d,color],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.set(color))});
  m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);if(fine)chunks.push(m);
 }
 scene.add(dome);
}

let built=false;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;build(scene)}
 scene.background=null;dome.position.copy(camera.position);dome.updateMatrixWorld();dome.material.uniforms.t.value=performance.now()/1000;
 renderer.toneMappingExposure=1.05;scene.fog.color.set(0x222533);scene.fog.near=120;scene.fog.far=600;
 for(const m of chunks)m.visible=m.boundingSphere.center.distanceTo(camera.position)<260;
};
