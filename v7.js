// 눈, 물웅덩이, 충돌 손상. v6.js 뒤에 로드됨
import * as THREE from 'three';
const wet=window.MAP==='rain',snow=window.MAP==='snow',rnd=(a=0,b=1)=>a+Math.random()*(b-a);
function canvas(draw){const c=document.createElement('canvas');c.width=c.height=128;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const dot=canvas(g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.5,'rgba(255,255,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)});
// 물웅덩이: 하늘빛이 비치는 불규칙한 모양 (검게 보이지 않도록 조명 영향 없는 재질)
const water=canvas(g=>{for(let i=0;i<14;i++){const x=rnd(40,88),y=rnd(40,88),s=rnd(18,36),r=g.createRadialGradient(x,y,0,x,y,s);r.addColorStop(0,'rgba(165,190,210,.6)');r.addColorStop(.75,'rgba(125,150,172,.45)');r.addColorStop(1,'rgba(125,150,172,0)');g.fillStyle=r;g.fillRect(0,0,128,128)}});

const N=2500,flakes=[...Array(N)].map(()=>[rnd(-25,25),rnd(0,18),rnd(-25,25),rnd(0,7)]);
let fall,smoke,rings=[],built=false,last=0,cool=0;
const dmg={front:0,rear:0,left:0,right:0},names={front:'앞',rear:'뒤',left:'좌',right:'우'};
const hud=document.createElement('div');
hud.style.cssText='position:fixed;left:10px;top:70px;width:74px;padding:6px;border-radius:10px;background:#0009;font-size:11px;text-align:center;color:#fff';
document.body.append(hud);
const color=v=>`hsl(${120-v*1.2},85%,48%)`;
function draw(){
 const r=(k,x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${color(dmg[k])}"/>`;
 const worst=Object.keys(dmg).reduce((a,b)=>dmg[a]>dmg[b]?a:b);
 hud.innerHTML=`<svg width="50" height="84" viewBox="0 0 50 84">${r('front',10,2,30,18)}${r('left',6,22,12,40)}${r('right',32,22,12,40)}${r('rear',10,64,30,18)}<rect x="20" y="24" width="10" height="36" fill="#334"/></svg><br>${dmg[worst]?names[worst]+' 손상 '+Math.round(dmg[worst])+'%':'정상'}`;
}
draw();
function points(n,o){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3).fill(-99),3));const p=new THREE.Points(g,new THREE.PointsMaterial({map:dot,transparent:true,depthWrite:false,...o}));p.frustumCulled=false;p.name='weather';return p}

function build(scene){
 if(wet){const m=new THREE.MeshBasicMaterial({map:water,transparent:true,depthWrite:false});
  const puddles=scene.children.filter(o=>o.isMesh&&o.geometry.type==='CircleGeometry');
  for(const p of puddles){p.material=m;p.scale.multiplyScalar(1.35)}
  const ring=new THREE.RingGeometry(.85,1,20).rotateX(-Math.PI/2);
  if(puddles.length)for(let i=0;i<90;i++){const r=new THREE.Mesh(ring,new THREE.MeshBasicMaterial({color:0xdcecff,transparent:true,depthWrite:false}));r.userData={p:puddles[i%puddles.length],t:Math.random()};scene.add(r);rings.push(r)}}
 if(snow){for(const o of scene.children)if(o.name==='weather')o.visible=false;
  fall=points(N,{size:.22,opacity:.95});scene.add(fall)}
 smoke=points(60,{size:1.1,opacity:.4,color:0x555a60});scene.add(smoke);
}

const previous=THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
 previous.call(this,renderer,scene,camera);
 if(!scene.fog)return;
 if(!built){built=true;build(scene)}
 const now=performance.now()/1000,dt=Math.min(now-last,.05)||.016;last=now;
 if(fall){const a=fall.geometry.attributes.position,c=camera.position;
  flakes.forEach((f,i)=>{f[1]-=dt*2.4;if(f[1]<0)f[1]+=18;a.setXYZ(i,c.x+f[0]+Math.sin(now*1.4+f[3])*.7,f[1],c.z+f[2]+Math.cos(now+f[3])*.5)});a.needsUpdate=true}
 for(const r of rings){const u=r.userData;u.t+=dt*2;if(u.t>=1){u.t=0;r.position.set(u.p.position.x+rnd(-1.8,1.8),.11,u.p.position.z+rnd(-1.8,1.8))}r.scale.setScalar(.08+u.t*.45);r.material.opacity=(1-u.t)*.6}
 const me=window.ME;if(!me||!me.ix||!window.READY)return;
 const p=me.m.position,fx=Math.sin(me.h),fz=Math.cos(me.h);
 // 충돌: 차량끼리 밀림 또는 벽/건물이 위치를 밀어낸 경우
 const wall=p.clone().sub(me.ix),push=me.hit||(wall.length()>.03?wall:null);me.hit=null;cool-=dt;
 if(push&&cool<=0&&me.v>6){cool=.9;
  const f=-(push.x*fx+push.z*fz),l=-(push.x*fz-push.z*fx);
  const part=Math.abs(f)>Math.abs(l)?(f>0?'front':'rear'):(l>0?'left':'right');
  dmg[part]=Math.min(100,dmg[part]+6+me.v*.5);draw();navigator.vibrate?.(80);
 }
 window.PERF=1-(dmg.front*.0035+dmg.rear*.0015);
 me.h+=(dmg.left-dmg.right)*.0008*dt*Math.min(1,me.v/15);
 const s=smoke.geometry.attributes.position;
 for(let i=0;i<60;i++){let y=s.getY(i);
  if(y<0||y>4){if(dmg.front>30&&Math.random()<dmg.front/2500)s.setXYZ(i,p.x+fx*1.8+rnd(-.4,.4),1,p.z+fz*1.8+rnd(-.4,.4));else s.setY(i,-99)}else s.setY(i,y+dt*2.5)}
 s.needsUpdate=true;
};
