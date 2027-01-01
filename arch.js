// 건축물 외관과 밤하늘. city.js 뒤에 로드됨 (렌더링 전용)
import * as THREE from 'three';
const wave=new THREE.TextureLoader().load('https://raw.githubusercontent.com/mrdoob/three.js/643680ed5fc73ba27e32a6529d59cae8c8b3825c/examples/textures/waternormals.jpg');
wave.wrapS=wave.wrapT=THREE.RepeatWrapping;
const NOISE=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}`;

const facade=new THREE.MeshStandardMaterial({normalMap:wave,normalScale:new THREE.Vector2(.035,.035),envMapIntensity:.7});
facade.onBeforeCompile=s=>{
 s.vertexShader='attribute float seed;varying float vS;varying vec3 vW,vN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=seed;vW=position;vN=normal;');
 s.fragmentShader='varying float vS;varying vec3 vW,vN;\n'+NOISE+s.fragmentShader
 .replace('#include <color_fragment>',`
  float type=floor(fract(vS*7.31)*4.);
  vec2 size=type<.5?vec2(1.6,3.4):type<1.5?vec2(2.8,3.2):type<2.5?vec2(2.2,3.6):vec2(4.2,3.4);
  vec2 frame=type<.5?vec2(.05,.06):type<1.5?vec2(.22,.24):type<2.5?vec2(.24,.07):vec2(.03,.24);
  vec2 uvw=vec2(abs(vN.x)>.5?vW.z:vW.x,vW.y)/size,cell=floor(uvw),f=fract(uvw),aa=fwidth(uvw);
  float side=1.-step(.5,abs(vN.y));
  float glass=smoothstep(frame.x-aa.x,frame.x+aa.x,min(f.x,1.-f.x))*smoothstep(frame.y-aa.y,frame.y+aa.y,min(f.y,1.-f.y));
  float far=smoothstep(.25,.8,max(aa.x,aa.y));
  glass=mix(glass,(1.-2.*frame.x)*(1.-2.*frame.y),far)*side;
  vec3 wall=type<.5?vec3(.05,.06,.07):type<1.5?vec3(.22,.21,.19):type<2.5?vec3(.28,.23,.17):vec3(.12,.13,.14);
  wall*=.75+.5*fract(vS*3.7);
  wall*=.85+.3*n(vec2(uvw.x*size.x,vW.y)*1.7);
  diffuseColor.rgb=mix(wall,vec3(.012,.018,.025),glass);`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(type>2.5?.45:.85,.1,glass);')
 .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(type>2.5?.7:0.,.2,glass);')
 .replace('#include <emissivemap_fragment>',`
  float r=h(cell+vS*91.),floorOn=h(vec2(cell.y,vS*13.));
  float on=step(.72,r*.75+floorOn*.35);
  vec3 lamp=mix(vec3(1.,.62,.28),vec3(.62,.76,1.),step(.68,h(cell*1.7+vS)));
  float inside=(.25+.75*h(cell+3.))*(.55+.45*smoothstep(.1,.9,f.y))*(.75+.25*n(uvw*vec2(5.,3.)));
  vec3 light=lamp*on*inside*.8;
  totalEmissiveRadiance=mix(light,lamp*.09,far)*glass;
  if(vW.y<4.2)totalEmissiveRadiance=vec3(1.,.72,.42)*glass*(.35+.65*h(vec2(cell.x,vS)))*.9;
  totalEmissiveRadiance+=wall*vec3(.16,.11,.07)*exp(-vW.y*.12)*side;
  diffuseColor.rgb*=mix(.55,1.,smoothstep(0.,7.,vW.y));`);
};

const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:0}},
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
 fragmentShader:`uniform float t;varying vec3 d;${NOISE}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);
  vec3 c=mix(vec3(.028,.038,.075),vec3(.006,.011,.032),smoothstep(0.,.6,y));
  vec3 glow=vec3(.17,.095,.055)*exp(-y*7.);c+=glow;
  vec2 p=v.xz/(y+.18);
  float a=fbm(p*1.3+t*.006),b=fbm(p*1.3+vec2(.12,.18)+t*.006);
  float cover=smoothstep(.46,.72,a)*smoothstep(0.,.12,y);
  vec3 cloud=mix(vec3(.022,.027,.045),vec3(.09,.07,.07),clamp((a-b)*5.+.4,0.,1.))+glow*.5;
  c+=vec3(.5)*step(.997,h(floor(v.xz/(y+.4)*420.)))*(1.-cover)*smoothstep(.15,.5,y);
  c=mix(c,cloud,cover*.85);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
const dome=new THREE.Mesh(new THREE.SphereGeometry(600,32,16),skyMat);dome.renderOrder=-1;dome.frustumCulled=false;

const chunks=new Map();
function detail(x,y,z,w,h,d,tone){const k=(x/160|0)+','+(z/160|0);if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push([x,y,z,w,h,d,tone])}
function decorate(b,s){
 const w=b.max.x-b.min.x,h=b.max.y-b.min.y,d=b.max.z-b.min.z,x=(b.max.x+b.min.x)/2,z=(b.max.z+b.min.z)/2,y=b.min.y+h/2,top=b.max.y;
 if(h<8)return;
 detail(x,top+.3,z,w+.7,.6,d+.7,0x6a6a68);
 for(const i of [-1,1])for(const j of [-1,1])detail(x+i*w/2,y,z+j*d/2,.6,h,.6,0x4b4e54);
 if(s*5%1<.5)for(let u=-w/2+4;u<w/2-2;u+=4.4)for(const j of [-1,1])detail(x+u,y,z+j*(d/2+.2),.22,h,.4,0x777a80);
 else for(let v=b.min.y+7;v<top-3;v+=10.2)detail(x,v,z,w+.5,.3,d+.5,0x55585e);
 for(let i=0;i<3;i++)detail(x+(s*(i+3)*7%1-.5)*w*.6,top+1.2,z+(s*(i+5)*11%1-.5)*d*.6,2+i,1.4+s*2,2.5,0x3d4148);
 if(h>55)detail(x,top+6,z,.2,12,.2,0x888888);
}
function build(scene){
 let id=0;
 for(const o of scene.children){
  if(!o.isMesh||o.isInstancedMesh)continue;
  if(o.material.isMeshBasicMaterial&&o.material.map)o.material.color.setScalar(.7);
  if(!o.material.emissiveMap)continue;
  const g=o.geometry,p=g.attributes.position,seed=new Float32Array(p.count);
  for(let i=0;i<p.count;i+=24){
   const s=(++id*.61803)%1,box=new THREE.Box3(),v=new THREE.Vector3();
   for(let k=i;k<i+24;k++){seed[k]=s;box.expandByPoint(v.fromBufferAttribute(p,k))}
   decorate(box,s);
  }
  g.setAttribute('seed',new THREE.BufferAttribute(seed,1));o.material=facade;
 }
 const cube=new THREE.BoxGeometry(),mat=new THREE.MeshStandardMaterial({roughness:.7,metalness:.25}),m=new THREE.Object3D(),c=new THREE.Color();
 for(const [k,list] of chunks){
  const mesh=new THREE.InstancedMesh(cube,mat,list.length);
  list.forEach(([x,y,z,w,h,d,tone],i)=>{m.position.set(x,y,z);m.scale.set(w,h,d);m.updateMatrix();mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,c.set(tone))});
  mesh.computeBoundingSphere();scene.add(mesh);chunks.set(k,mesh);
 }
 scene.add(dome);
}

let built=false;
const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;build(scene)}
 renderer.toneMappingExposure=1.1;scene.fog.color.setRGB(.045,.037,.05);scene.fog.near=110;scene.fog.far=620;
 dome.position.copy(camera.position);dome.updateMatrixWorld();skyMat.uniforms.t.value=performance.now()/1000;
 for(const mesh of chunks.values())mesh.visible=mesh.boundingSphere.center.distanceTo(camera.position)<300;
};
