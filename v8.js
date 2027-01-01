// 차량 간 충돌, AI 손상, 컷신, 차량 모양 손상 표시. v7.js 뒤에 로드됨
import * as THREE from 'three';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),dir=c=>V(Math.sin(c.h),0,Math.cos(c.h));

// 모든 차를 앞뒤 두 개의 원으로 보고 겹침을 해소
function collide(cars){
 for(let a=0;a<cars.length;a++)for(let b=a+1;b<cars.length;b++){
  const A=cars[a],B=cars[b];let hit=null;
  for(const i of [-1.4,1.4])for(const j of [-1.4,1.4]){
   const d=A.m.position.clone().addScaledVector(dir(A),i).sub(B.m.position.clone().addScaledVector(dir(B),j));d.y=0;
   const l=d.length();
   if(l<2.3&&l>.001){d.multiplyScalar((2.3-l)/l);A.m.position.addScaledVector(d,.5);B.m.position.addScaledVector(d,-.5);hit=d.normalize()}
  }
  if(!hit)continue;
  const rel=dir(A).multiplyScalar(A.v).sub(dir(B).multiplyScalar(B.v)).length();
  if(rel<4)continue;
  for(const [c,n] of [[A,a],[B,b]]){
   c.v*=.93;
   if(n===0){c.hit=hit.clone().multiplyScalar(c===A?1:-1)}
   else if((c.cool||0)<performance.now()){c.cool=performance.now()+900;c.dmg=Math.min(100,(c.dmg||0)+5+rel*.6)}
  }
 }
 for(const c of cars.slice(1)){c.base??=c.max;c.max=c.base*(1-(c.dmg||0)*.004)}
}

const N=90,arr=new Float32Array(N*3).fill(-99),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(arr,3));
const puff=document.createElement('canvas');puff.width=puff.height=64;{const g=puff.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(90,92,98,.8)');r.addColorStop(1,'rgba(90,92,98,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}
const smoke=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(puff),size:1.6,transparent:true,depthWrite:false}));smoke.frustumCulled=false;smoke.name='weather';

// 손상 표시: 실제 차량 모델을 위에서 본 모양을 부위별로 색칠
const mini=new THREE.WebGLRenderer({alpha:true,antialias:true});mini.setSize(60,104);mini.domElement.style.cssText='display:block;margin:auto';
const miniScene=new THREE.Scene(),miniCam=new THREE.OrthographicCamera(-1.6,1.6,2.75,-2.75,.1,50);
miniCam.position.set(0,20,0);miniCam.up.set(0,0,1);miniCam.lookAt(0,0,0);
const u={f:{value:new THREE.Color()},b:{value:new THREE.Color()},l:{value:new THREE.Color()},r:{value:new THREE.Color()}};
miniScene.overrideMaterial=new THREE.ShaderMaterial({uniforms:u,
 vertexShader:'varying vec3 p;varying vec3 n;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:'uniform vec3 f,b,l,r;varying vec3 p;varying vec3 n;void main(){vec3 c=p.z>1.1?f:p.z<-1.2?b:p.x>0.?l:r;gl_FragColor=vec4(c*(.45+.55*abs(n.y)),1.);\n#include <colorspace_fragment>\n}'});
let model;
function hudUpdate(me){
 const svg=[...document.querySelectorAll('div>svg')].find(s=>s.querySelectorAll('rect').length===5);
 const body=me.m.children[0];if(!svg||!body||!me.m.getObjectByName('contact'))return;
 if(mini.domElement.parentNode===svg.parentNode&&model?.userData.from===body)return;
 if(model?.userData.from!==body){if(model)miniScene.remove(model);model=body.clone(true);model.userData={from:body};miniScene.add(model)}
 const fill=[...svg.querySelectorAll('rect')].map(r=>r.getAttribute('fill'));
 [u.f,u.l,u.r,u.b].forEach((x,i)=>x.value.setStyle(fill[i]));
 svg.style.display='none';svg.parentNode.prepend(mini.domElement);mini.render(miniScene,miniCam);
}

// 컷신
const bars=document.createElement('div');
bars.style.cssText='position:fixed;inset:0;border-top:11vh solid #000;border-bottom:11vh solid #000;display:none;align-items:flex-end;justify-content:center;font-weight:900;font-size:20px;color:#fff;text-shadow:0 2px 6px #000;pointer-events:none';
document.body.append(bars);
let intro=0,finish=0,skip=false,built=false,last=0;
addEventListener('pointerdown',()=>{if(intro&&!window.GO)skip=true});

const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;scene.add(smoke)}
 const cars=window.CARS;if(!cars)return;
 const now=performance.now()/1000,dt=Math.min(now-last,.05)||.016;last=now;
 const me=cars[0],msg=document.getElementById('msg');
 if(window.GO)collide(cars);
 cars.slice(1).forEach((c,k)=>{for(let i=k*30;i<k*30+30;i++){let y=arr[i*3+1];
  if(y<0||y>4){if((c.dmg||0)>25&&Math.random()<c.dmg/2000){const p=c.m.position.clone().addScaledVector(dir(c),1.8);arr.set([p.x+Math.random()-.5,1,p.z+Math.random()-.5],i*3)}else arr[i*3+1]=-99}else arr[i*3+1]=y+dt*2.4}});
 geo.attributes.position.needsUpdate=true;
 hudUpdate(me);
 if(!window.READY)return;
 intro||=now;
 if(!window.GO&&(skip||now-intro>6))window.GO=true;
 const done=msg.textContent.includes('완주');finish=done?finish||now:0;
 const cut=!window.GO||(done&&now-finish<12);
 bars.style.display=cut?'flex':'none';msg.style.visibility=window.GO?'':'hidden';
 bars.textContent=done?'FINISH':'화면을 누르면 건너뜁니다';
 if(!cut)return;
 const t=done?now-finish:now-intro,p=me.m.position;
 const angle=me.h+(done?t*.5:2.4-t*.9),radius=done?9:Math.max(6.5,14-t*1.4),height=done?2.2:1.2+Math.max(0,3-t)*1.4;
 camera.position.set(p.x+Math.sin(angle)*radius,p.y+height,p.z+Math.cos(angle)*radius);
 camera.lookAt(p.x,p.y+.8,p.z);camera.updateMatrixWorld();
};
