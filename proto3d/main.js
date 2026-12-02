/* When Pigs Fly — 3D test (prototype).
   Renders Act 1 in 3D with three.js. The flight itself is the real game code from src/phys.js
   (motionA1, skip, slide, coins), so it flies like the 2D game; only the look, camera, controls and effects differ.
   Gameplay stays on one flight plane (z = 0); everything else is scenery.
   Performance: static scenery is merged per chunk (one solid mesh + one outline mesh), particles/streaks/birds are instanced. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),cl=(v,a,b)=>v<a?a:v>b?b:v,TAU=Math.PI*2,lerp=(a,b,k)=>a+(b-a)*k,rnd=(a,b)=>a+Math.random()*(b-a);
const FT=3.28084,MPH=2.23694,fmt=n=>Math.round(n).toLocaleString('en-US');
/* hash-based random so scenery is the same every time */
const hs=(a,b)=>{let h=(a|0)*374761393+(b|0)*668265263;h=(h^(h>>>13))*1274126177;return((h^(h>>>16))>>>0)/4294967296};

/* ---------- options (saved in this browser) ---------- */
const OPT=Object.assign({q:'auto',fx:true,shake:true,fps:false,snd:true,ctl:'hold',pre:'Mid',cam:0},(()=>{try{return JSON.parse(localStorage.getItem('pf3d')||'{}')}catch(e){return{}}})());
const saveOpt=()=>{try{localStorage.setItem('pf3d',JSON.stringify(OPT))}catch(e){}};
try{const h=location.hash;if(/buttons|auto/i.test(h))OPT.ctl='auto';if(/hold/i.test(h))OPT.ctl='hold';if(/starter/i.test(h))OPT.pre='Starter';if(/mid/i.test(h))OPT.pre='Mid';if(/late/i.test(h))OPT.pre='Late';if(/behind/i.test(h))OPT.cam=1;if(/side/i.test(h))OPT.cam=2;if(/chase/i.test(h))OPT.cam=0;
  const m=/q([0-3])/.exec(h);if(m)OPT.q=m[1];if(/fps/.test(h))OPT.fps=true}catch(e){}
/* quality tiers: resolution cap, antialias, scenery density, outlines on scenery, particles, streaks, fog, extras */
const QT=[
  {n:'Low',dpr:1,aa:false,dens:.45,ink:false,part:.4,str:14,fog:[90,480],glow:false,shadow:false,clouds:1},
  {n:'Medium',dpr:1.5,aa:false,dens:.7,ink:false,part:.7,str:26,fog:[120,700],glow:false,shadow:false,clouds:2},
  {n:'High',dpr:2,aa:true,dens:1,ink:true,part:1,str:44,fog:[140,900],glow:true,shadow:false,clouds:3},
  {n:'Ultra',dpr:3,aa:true,dens:1.35,ink:true,part:1.4,str:70,fog:[160,1200],glow:true,shadow:true,clouds:4}];
let qi=OPT.q==='auto'?2:+OPT.q,Q=QT[qi];

/* ---------- gear presets (same format as the game's save.own) ---------- */
const PRE={
  Starter:{stages:1,launcher:[0,0],body:[0,0],engine:null,fins:[0,0],boost:null},
  Mid:{stages:2,launcher:[3,1],body:[3,1],engine:[3,1],fins:[3,1],boost:[1,0]},
  Late:{stages:3,launcher:[6,2],body:[7,2],engine:[6,2],fins:[5,2],boost:[3,1]}};
const LMK=['Duck Pond','Cornfield','Old Windmill','River Crossing','County Fair'].map((n,i)=>({n,x:a1Need(i,0),i}));
LMK.push({n:'Hay-Bale Wall',x:A1.FINISH*A1.FIN_M/A1.KD,i:5});

/* ---------- renderer, scene, camera ---------- */
const cv=$('c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:Q.aa,powerPreference:'high-performance'});
const builtAA=Q.aa;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x8fd3ff);scene.fog=new THREE.Fog(0xcdeeff,Q.fog[0],Q.fog[1]);
const cam=new THREE.PerspectiveCamera(62,1,.3,3000);
scene.add(new THREE.HemisphereLight(0xffffff,0xd8e8c8,.55));
const sun=new THREE.DirectionalLight(0xfff4dd,.6);sun.position.set(-40,90,60);scene.add(sun);scene.add(sun.target);
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:200});sun.shadow.bias=-.002;
const glow=new THREE.PointLight(0xff9a3c,0,14,2);scene.add(glow);
function resize(){const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(Q.dpr,devicePixelRatio||1));R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
  const f=$('fx2'),d=Math.min(2,devicePixelRatio||1);f.width=w*d;f.height=h*d;fx2.setTransform(d,0,0,d,0,0)}
const fx2=$('fx2').getContext('2d');
addEventListener('resize',resize);

/* toon look: a 3-step ramp, black outlines from a back-face shell pushed out along normals (fixed width on screen) */
const ramp=(()=>{const d=new Uint8Array([90,90,90,255,175,175,175,255,255,255,255,255]);const t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t})();
const VC=new THREE.MeshToonMaterial({vertexColors:true,gradientMap:ramp});
const CLOUDM=new THREE.MeshToonMaterial({vertexColors:true,gradientMap:ramp,emissive:0x8a96a8,transparent:true,opacity:.82,depthWrite:false});
const INK=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uT:{value:.0055}},
  vertexShader:'uniform float uT;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vec3 n=normalize(normalMatrix*normal);float d=-mv.z;mv.xyz+=n*d*uT*clamp(70.0/d,0.0,1.0);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'void main(){gl_FragColor=vec4(0.12,0.14,0.19,1.0);}'});
const MC={};const M=c=>MC[c]||(MC[c]=new THREE.MeshToonMaterial({color:c,gradientMap:ramp}));

/* ---------- geometry merging: many coloured parts -> one mesh (and one outline mesh) ---------- */
const G={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,12),cyl6:new THREE.CylinderGeometry(.5,.5,1,6),cone:new THREE.ConeGeometry(.5,1,10),cone5:new THREE.ConeGeometry(.5,1,5),
  ico:new THREE.IcosahedronGeometry(1,0),sph:new THREE.SphereGeometry(1,12,9),sphL:new THREE.SphereGeometry(1,8,6),prism:new THREE.CylinderGeometry(.5,.5,1,3),disc:new THREE.CylinderGeometry(1,1,.1,24),
  torus:new THREE.TorusGeometry(.2,.06,8,16),tail:new THREE.TorusGeometry(.08,.025,6,12,Math.PI*1.6)};
const NI=new Map(),ni=g=>{let r=NI.get(g);if(!r){r=g.index?g.toNonIndexed():g;NI.set(g,r)}return r};
const _p=new THREE.Vector3(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_s=new THREE.Vector3(),_c=new THREE.Color(),_v=new THREE.Vector3(),_n3=new THREE.Matrix3();
class Bld{constructor(){this.solid=[];this.ink=[];this.base=null}
  at(x,y,z,ry,sc){_p.set(x,y,z);_q.setFromEuler(_e.set(0,ry||0,0));_s.setScalar(sc||1);this.base=new THREE.Matrix4().compose(_p,_q,_s);return this}
  add(g,col,p,r,s,ink){_p.set(...(p||[0,0,0]));_q.setFromEuler(_e.set(...(r||[0,0,0])));_s.set(...(s||[1,1,1]));const m=new THREE.Matrix4().compose(_p,_q,_s);if(this.base)m.premultiply(this.base);
    const e={g:ni(g),m,c:col};this.solid.push(e);if(ink)this.ink.push(e);return this}}
function bake(list){let n=0;for(const e of list)n+=e.g.attributes.position.count;if(!n)return null;
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
  for(const e of list){const pa=e.g.attributes.position,na=e.g.attributes.normal;_n3.getNormalMatrix(e.m);_c.setHex(e.c);
    for(let i=0;i<pa.count;i++,o++){_v.fromBufferAttribute(pa,i).applyMatrix4(e.m);P[o*3]=_v.x;P[o*3+1]=_v.y;P[o*3+2]=_v.z;
      _v.fromBufferAttribute(na,i).applyMatrix3(_n3).normalize();N[o*3]=_v.x;N[o*3+1]=_v.y;N[o*3+2]=_v.z;C[o*3]=_c.r;C[o*3+1]=_c.g;C[o*3+2]=_c.b}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.computeBoundingSphere();return g}
/* turn a builder into a group: solid mesh (+ outline mesh when wanted) */
function toGroup(b,mat,ink){const gr=new THREE.Group(),gs=bake(b.solid);if(gs)gr.add(new THREE.Mesh(gs,mat||VC));if(ink!==false){const gi=bake(b.ink);if(gi)gr.add(new THREE.Mesh(gi,INK))}return gr}
function disposeGroup(g){g.traverse(o=>{if(o.isMesh&&o.geometry&&!Object.values(G).includes(o.geometry))o.geometry.dispose()})}

/* ---------- prop recipes (add parts to a builder in local coordinates) ---------- */
const P_={
  tree(b,s,ink){b.add(G.cyl6,0x8a5a32,[0,1.2*s,0],0,[.45*s,2.4*s,.45*s],ink);b.add(G.ico,0x4fa93c,[0,3.4*s,0],0,[1.9*s,1.7*s,1.9*s],ink);b.add(G.ico,0x5cb847,[.6*s,3.9*s,.3*s],0,[1.1*s,1*s,1.1*s])},
  pine(b,s,ink){b.add(G.cyl6,0x7a4d2a,[0,.6*s,0],0,[.35*s,1.2*s,.35*s]);b.add(G.cone,0x2f8a4a,[0,3*s,0],0,[2.4*s,4.4*s,2.4*s],ink)},
  barn(b,ink){b.add(G.box,0xc0392b,[0,3,0],0,[9,6,7],ink);b.add(G.prism,0x7f2a22,[0,7.4,0],[Math.PI/2,0,Math.PI/2],[8.6,9.6,4.6],ink);
    b.add(G.box,0xffffff,[0,2.2,3.52],0,[3.6,4.2,.1]);b.add(G.box,0x7f2a22,[0,2.2,3.56],0,[3,3.6,.1]);b.add(G.box,0xffffff,[0,2.2,3.6],[0,0,.8],[4.6,.25,.05]);b.add(G.box,0xffffff,[0,2.2,3.6],[0,0,-.8],[4.6,.25,.05]);
    b.add(G.cyl,0xb8c2cc,[-7.5,5.5,0],0,[4,11,4],ink);b.add(G.sph,0x8e99a5,[-7.5,11,0],0,[2,1.6,2],ink)},
  hay(b,ink){b.add(G.cyl,0xe9c75a,[0,.8,0],[Math.PI/2,0,0],[1.6,1.6,1.6],ink);b.add(G.cyl,0xd4ae45,[0,.8,0],[Math.PI/2,0,0],[1.62,.12,1.62])},
  fence(b,len){const n=Math.max(2,Math.round(len/3));for(let i=0;i<=n;i++)b.add(G.box,0xc98f55,[i*len/n,.6,0],0,[.18,1.2,.18]);b.add(G.box,0xd9a066,[len/2,.95,0],0,[len,.12,.08]);b.add(G.box,0xd9a066,[len/2,.5,0],0,[len,.12,.08])},
  balloon(b,s,ink){const c=[0xe03131,0xffd43b,0x3b5bdb,0x2f9e44][(s*10|0)&3];b.add(G.sph,c,[0,6*s,0],0,[3*s,3.6*s,3*s],ink);b.add(G.sph,0xffffff,[0,6*s,0],0,[3.05*s,1*s,3.05*s]);
    b.add(G.box,0x8a5a32,[0,1*s,0],0,[1.2*s,1*s,1.2*s],ink);for(const d of[-.5,.5])for(const e of[-.5,.5])b.add(G.box,0x5c3d23,[d*s,2.3*s,e*s],0,[.05,2.4*s,.05])},
  cloud(b,s,seed){for(let k=0;k<6;k++)b.add(G.sphL,0xffffff,[(k-2.5)*1.5*s,(k%2)*.7*s+hs(seed,k)*.4*s,(hs(seed,k+9)-.5)*1.6*s],0,[(1.3+hs(seed,k+3)*.9)*s,(1.1+hs(seed,k+5)*.7)*s,(1.3+hs(seed,k+7)*.8)*s])},
  windmillBase(b,s,ink){b.add(G.cyl6,0xe9dcc2,[0,6*s,0],0,[3.4*s,12*s,3.4*s],ink);b.add(G.cone,0x8a5a32,[0,13.4*s,0],0,[4.2*s,3*s,4.2*s],ink);b.add(G.box,0x5c3d23,[0,3*s,1.72*s],0,[1*s,1.8*s,.1*s])}};
/* animated parts stay their own small groups */
const spinners=[];
function sails(s){const hub=new THREE.Group();for(let k=0;k<4;k++){const a=new THREE.Group();a.rotation.z=k*Math.PI/2;const m=new THREE.Mesh(G.box,M(0xf4efe4));m.position.set(0,3*s,0);m.scale.set(1.1*s,6*s,.15*s);a.add(m);hub.add(a)}spinners.push([hub,'z',.6]);return hub}

/* ---------- ground: a patchwork of crop fields, repeating, kept under the camera ---------- */
const TILE=96;
const groundTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
  const C=[['#5cb847','#67c44f'],['#e3bd4a','#efcd63'],['#4aa842','#3f9a3a'],['#8fd25e','#9ddc6a'],['#6fbf4f','#79c957']];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const k=C[(hs(i,j*7+3)*C.length)|0],x0=i*128,y0=j*128,dir=hs(i+9,j)<.5;
    for(let s=0;s<16;s++){g.fillStyle=k[s&1];if(dir)g.fillRect(x0+s*8,y0,8,128);else g.fillRect(x0,y0+s*8,128,8)}
    g.strokeStyle='rgba(60,80,30,.55)';g.lineWidth=3;g.strokeRect(x0+1.5,y0+1.5,125,125)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
const GW=TILE*30,GD=TILE*14;groundTex.repeat.set(GW/TILE,GD/TILE);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(GW,GD),new THREE.MeshToonMaterial({map:groundTex,gradientMap:ramp}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const lane=new THREE.Mesh(new THREE.PlaneGeometry(GW,5),M(0xcaa56a));lane.rotation.x=-Math.PI/2;lane.position.y=.03;lane.receiveShadow=true;scene.add(lane);
/* mud trail left by belly slides */
const mudM=new THREE.MeshBasicMaterial({color:0x5e3b1e});
const mudTrail=new THREE.Mesh(new THREE.PlaneGeometry(1,2.2),mudM);mudTrail.rotation.x=-Math.PI/2;mudTrail.position.y=.06;mudTrail.visible=false;scene.add(mudTrail);
const mudSplats=[];
const shadow=new THREE.Mesh(new THREE.CircleGeometry(1.2,24),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.25,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.07;scene.add(shadow);
/* sun disc and distant mountains: one merged backdrop, kept relative to the camera */
const sky=new THREE.Group();scene.add(sky);
{const s=new THREE.Mesh(new THREE.CircleGeometry(60,32),new THREE.MeshBasicMaterial({color:0xfff6c4,fog:false}));s.position.set(-300,420,-1500);sky.add(s);
  const b=new Bld();for(let i=0;i<14;i++){const h=180+hs(i,1)*260,x=-1700+i*260+hs(i,2)*80,z=-1400-hs(i,3)*200;b.add(G.cone5,i&1?0x9fb6d6:0xaec3df,[x,h/2-20,z],0,[h*2.8,h,h*2.8]);b.add(G.cone5,0xffffff,[x,h-h*.15-20,z+2],0,[h*.84,h*.3,h*.84])}
  const m=new THREE.Mesh(bake(b.solid),new THREE.MeshBasicMaterial({vertexColors:true,fog:false}));sky.add(m)}

/* ---------- Act 1 landmarks, at their real distances, behind the flight line ---------- */
const land=new THREE.Group();scene.add(land);
function sign(text){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#fffbea';g.fillRect(0,0,512,128);g.lineWidth=12;g.strokeStyle='#1f2430';g.strokeRect(6,6,500,116);
  g.fillStyle='#1f2430';g.font='900 64px system-ui,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,68);const t=new THREE.CanvasTexture(c);
  const p=new THREE.Mesh(new THREE.PlaneGeometry(6,1.5),new THREE.MeshBasicMaterial({map:t}));p.position.set(0,4.4,6.2);return p}
function landmark(L){const g=new THREE.Group(),b=new Bld();g.position.set(L.x,0,0);
  b.add(G.box,0x8a5a32,[0,2,6],0,[.3,4,.3]);
  if(L.i===0){b.add(G.disc,0x4aa3df,[0,.05,-14],0,[16,1,9]);b.add(G.disc,0x2f86c4,[0,.04,-14],0,[16.6,1,9.6]);P_.tree(b.at(12,0,-22,0,1.3),1,true);b.base=null;
    for(let k=0;k<5;k++){const d=new THREE.Group();const db=new Bld();db.add(G.sph,k?0xffffff:0xffd43b,0,0,[.7,.5,.5],true);db.add(G.sph,k?0xffffff:0xffd43b,[.5,.45,0],0,[.32,.32,.32],true);db.add(G.cone,0xff922b,[.85,.45,0],[0,0,-Math.PI/2],[.18,.35,.18]);
      d.add(toGroup(db));d.position.set(-8+k*3.5,.35,-14+(hs(k,4)-.5)*8);g.add(d);spinners.push([d,'bob',k])}}
  if(L.i===1){for(let a=0;a<14;a++)for(let c2=0;c2<8;c2++)b.add(G.cone,(a+c2)&1?0xc9b03a:0x8fbf3a,[-20+a*3,1.4,-8-c2*3],0,[.9,2.8,.9]);
    b.add(G.box,0x3b5bdb,[4,2.4,-5],0,[1.2,1.6,.6],true);b.add(G.sph,0xf1d7a8,[4,3.6,-5],0,[.5,.5,.5],true);b.add(G.cyl,0x8a5a32,[4,4.1,-5],0,[1.6,.15,1.6]);b.add(G.box,0x8a5a32,[4,1.6,-5],0,[3.2,.2,.2]);b.add(G.box,0x8a5a32,[4,1,-5],0,[.2,2,.2])}
  if(L.i===2){P_.windmillBase(b.at(0,0,-18,0,1),1.7,true);b.base=null;const h=sails(1.7);h.position.set(0,11*1.7,-18+1.9*1.7);g.add(h)}
  if(L.i===3){b.add(G.box,0x3b8fd9,[0,.04,-30],0,[30,.06,90]);b.add(G.box,0x8a5a32,[0,1.2,-22],0,[34,.5,3],true);for(const x of[-14,-5,5,14])b.add(G.box,0x5c3d23,[x,.5,-22],0,[.6,1.6,.6])}
  if(L.i===4){const w=new THREE.Group();w.position.set(0,14,-24);const wb=new Bld();for(let k=0;k<12;k++){const a=k/12*TAU;wb.add(G.box,0xffffff,[Math.cos(a)*6,Math.sin(a)*6,0],[0,0,a],[12,.25,.25]);wb.add(G.box,[0xe8590c,0x3b5bdb,0xffd43b,0x2f9e44][k&3],[Math.cos(a)*12,Math.sin(a)*12,0],0,[1.4,1.2,1.4],true)}
    w.add(toGroup(wb));g.add(w);spinners.push([w,'z',.25]);b.add(G.box,0xdee2e6,[-4,7,-24],[0,0,.35],[.5,15,.5]);b.add(G.box,0xdee2e6,[4,7,-24],[0,0,-.35],[.5,15,.5]);
    for(let k=0;k<3;k++)b.add(G.cone,[0xe03131,0xffffff,0x1c7ed6][k],[16+k*7,3,-16],0,[5,6,5],true)}
  if(L.i===5){for(let a=0;a<8;a++)for(let c2=0;c2<5;c2++)b.add(G.box,(a+c2)&1?0xe9c75a:0xdcb64d,[0,.8+c2*1.6,-6+a*1.6],0,[1.6,1.55,1.55],true)}
  g.add(toGroup(b));g.add(sign(L.n));land.add(g)}
LMK.forEach(landmark);

/* ---------- procedural countryside in 120 m chunks, built ahead and dropped behind ---------- */
const CH=120,chunks=new Map(),pathClouds=[];
function buildChunk(c){const g=new THREE.Group(),x0=c*CH,b=new Bld(),cb=new Bld(),ink=Q.ink,D=Q.dens;
  g.userData.clouds=[];
  if(x0<-200)return g;
  const near=X=>LMK.some(l=>Math.abs(x0+X-l.x)<55);
  for(let k=0;k<Math.round(12*D);k++){const x=hs(c,k*3+1)*CH,z=-(14+hs(c,k*3+2)*170),h=hs(c,k*3+3);if(near(x)&&z>-60)continue;b.at(x0+x,0,z,h*TAU,1);
    if(h<.45)P_.tree(b,.8+h,ink);else if(h<.7)P_.pine(b,.7+h*.6,ink);else if(h<.8)P_.hay(b,ink);else if(h<.88)P_.barn(b,ink);else if(h<.94){P_.windmillBase(b,1,ink);const s2=sails(1);s2.position.set(x0+x,11,z+1.9);s2.rotation.y=0;g.add(s2)}else P_.tree(b,1.4,ink)}
  /* in front of the flight line: low things that sweep past close to the camera */
  for(let k=0;k<Math.round(7*D);k++){const x=hs(c,k+50)*CH,z=6+hs(c,k+60)*28,h=hs(c,k+70);if(near(x))continue;b.at(x0+x,0,z,0,1);
    if(h<.4)P_.hay(b,ink);else if(h<.75)P_.fence(b,6+h*8);else P_.tree(b,.6+h*.5,ink)}
  /* hot-air balloons drifting above the fields */
  if(hs(c,120)<.35*D){b.at(x0+hs(c,121)*CH,25+hs(c,122)*120,-20-hs(c,123)*60,0,1);P_.balloon(b,1+hs(c,124)*.6,ink)}
  b.base=null;
  /* background clouds and, now and then, a cloud right on the flight path to punch through */
  for(let k=0;k<Q.clouds;k++){const x=x0+hs(c,k+90)*CH,y=30+hs(c,k+91)*200,z=-30-hs(c,k+92)*110,s=3+hs(c,k+93)*4;cb.at(x,y,z,0,1);P_.cloud(cb,s,c*7+k)}
  if(hs(c,130)<.55){const x=x0+hs(c,131)*CH,y=22+hs(c,132)*180,s=3.5+hs(c,133)*2.5;cb.at(x,y,0,0,1);P_.cloud(cb,s,c*11);g.userData.clouds.push({x,y,r:s*4.2,hit:false})}
  cb.base=null;
  g.add(toGroup(b,VC,ink));const cg=bake(cb.solid);if(cg)g.add(new THREE.Mesh(cg,CLOUDM));
  const hill=new THREE.Mesh(G.sphL,M(hs(c,99)<.5?0x6fbf4f:0x5cae46));hill.scale.set(140+hs(c,98)*120,40+hs(c,97)*50,90);hill.position.set(x0+60,-8,-330-hs(c,96)*120);g.add(hill);
  return g}
const dropSpin=g=>{for(let i=spinners.length-1;i>=0;i--)if(spinners[i][0].parent===g)spinners.splice(i,1)};
function updChunks(x){const c0=Math.floor(x/CH)-2,c1=Math.floor(x/CH)+7;for(const [c,g] of chunks)if(c<c0||c>c1){scene.remove(g);disposeGroup(g);dropSpin(g);chunks.delete(c)}
  for(let c=c0;c<=c1;c++)if(!chunks.has(c)){const g=buildChunk(c);scene.add(g);chunks.set(c,g)}}
function rebuildChunks(){for(const [c,g] of chunks){scene.remove(g);disposeGroup(g);dropSpin(g)}chunks.clear()}

/* farm and launch ramp */
{const b=new Bld();P_.barn(b.at(-40,0,-22,0,1),true);P_.tree(b.at(-18,0,-12,0,1),1.2,true);P_.hay(b.at(-10,0,8,0,1),true);P_.fence(b.at(-60,0,9,0,1),30);P_.windmillBase(b.at(-75,0,-40,0,1),1.2,true);
  b.base=null;for(const dz of[-1.1,1.1])b.add(G.box,0x8a5a32,[-.5,3,dz],0,[.4,6,.4],true);scene.add(toGroup(b));const s2=sails(1.2);s2.position.set(-75,13.2,-40+2.3);scene.add(s2)}
const ramp3=new THREE.Group();scene.add(ramp3);{const b=new Bld();b.add(G.box,0xb07a45,0,0,[9,.4,2.4],true);b.add(G.box,0x1f2430,[0,.25,0],0,[9,.1,.15]);ramp3.add(toGroup(b))}

/* ---------- Pip and the rocket (built from the gear preset, merged) ---------- */
const ship=new THREE.Group();scene.add(ship);let flame,flameIn,scarf,nozX=-1.8;
const FLM=new THREE.MeshBasicMaterial({color:0xff8a2a,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
const FLM2=new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false});
function buildShip(g){ship.traverse(o=>{if(o.isMesh&&o.geometry&&!Object.values(G).includes(o.geometry))o.geometry.dispose()});ship.clear();const b=new Bld();
  const bodyCol=[0xd9a066,0xb9c2cc,0x9aa6b2,0xced4da,0xe9ecef,0xf1f3f5,0xffffff,0xffffff][Math.min(7,g.body[0])]||0xb9c2cc,finCol=[0xd9a066,0xb07a45,0x9aa6b2,0x868e96,0xdee2e6,0xe03131,0x3b5bdb][Math.min(6,g.fins[0])];
  b.add(G.box,bodyCol,0,0,[1.6,.75,.75],true);
  if(g.body[0]===0){b.add(G.box,0xc4934f,[0,.38,0],0,[1.62,.05,.25]);b.add(G.box,0xffffff,[.2,0,.39],0,[.5,.3,.02]);b.add(G.box,0xe03131,[.2,0,.4],0,[.3,.08,.02])}
  else{for(const x of[-.6,.6])for(const y of[-.25,.25])b.add(G.sph,0x495057,[x,y,.39],0,[.05,.05,.03]);b.add(G.box,0xe03131,[0,0,.385],0,[1.6,.12,.02]);b.add(G.box,0xffd43b,[0,-.1,.386],0,[1.6,.04,.02])}
  b.add(G.cone,0xe03131,[1.05,0,0],[0,0,-Math.PI/2],[.75,.55,.75],true);
  b.add(G.box,finCol,[-.1,-.2,0],0,[.9,.06,2.6+g.fins[0]*.25],true);b.add(G.box,finCol,[-.75,.35,0],[0,0,-.5],[.5,.5,.06],true);
  const ns=Math.max(1,g.stages);
  if(g.engine){for(let k=0;k<ns;k++){const x=-1.25-k*.95;b.add(G.cyl,k&1?0xffd43b:0xe03131,[x,-.05,0],[0,0,Math.PI/2],[.42,.9,.42],true);b.add(G.cyl,0x1f2430,[x+.2,-.05,0],[0,0,Math.PI/2],[.44,.08,.44])}
    nozX=-1.25-(ns-1)*.95-.55;b.add(G.cone,0x495057,[nozX,-.05,0],[0,0,-Math.PI/2],[.45,.3,.45])}
  /* Pip the pig */
  const PK=0xf2899f,PKD=0xd9607c,px=.15,py=.55;
  b.add(G.sph,PK,[px,py+.15,0],0,[.42,.36,.34],true);b.add(G.sph,PK,[px+.32,py+.56,0],0,[.27,.26,.26],true);
  b.add(G.cyl,0xff7f9c,[px+.6,py+.5,0],[0,0,Math.PI/2],[.24,.14,.2],true);for(const z of[-.05,.05])b.add(G.sph,0x8c3b52,[px+.675,py+.5,z],0,[.025,.045,.03]);
  for(const z of[-.15,.15])b.add(G.cone,PKD,[px+.22,py+.82,z],[z>0?.5:-.5,0,.5],[.16,.24,.08],true);
  b.add(G.tail,PK,[px-.42,py+.28,0],[0,0,.6],0,true);
  for(const z of[-.17,.17]){b.add(G.cyl,0x343a40,[px+.44,py+.64,z],[Math.PI/2,0,0],[.16,.05,.16]);b.add(G.sph,0x9ad1ff,[px+.45,py+.64,z*1.12],0,[.06,.06,.03])}
  b.add(G.box,0x343a40,[px+.32,py+.64,0],0,[.3,.05,.54]);b.add(G.torus,0xe03131,[px+.22,py+.36,0],[Math.PI/2,0,0],0,true);
  const body=toGroup(b);body.children.forEach(m=>{m.castShadow=true});ship.add(body);
  const sb=new Bld();for(let k=0;k<4;k++)sb.add(G.box,k&1?0xffffff:0xe03131,[-.18-k*.2,0,0],0,[.2,.08,.12]);scarf=toGroup(sb,VC,false);scarf.position.set(px+.05,py+.38,0);ship.add(scarf);
  if(g.engine){flame=new THREE.Mesh(G.cone,FLM);flame.rotation.z=Math.PI/2;flame.position.set(nozX-.75,-.05,0);ship.add(flame);flameIn=new THREE.Mesh(G.cone,FLM2);flameIn.rotation.z=Math.PI/2;flameIn.position.set(nozX-.45,-.05,0);ship.add(flameIn)}
  else flame=flameIn=null;
  ship.scale.setScalar(1.15)}

/* ---------- instanced particle pools ---------- */
const dummy=new THREE.Object3D();
class Pool{constructor(n,geo,mat){this.n=n;this.m=new THREE.InstancedMesh(geo,mat,n);this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.m.frustumCulled=false;this.p=[];this.i=0;
    for(let i=0;i<n;i++){this.p.push({a:0});this.m.setColorAt(i,_c.setHex(0xffffff));dummy.scale.setScalar(0);dummy.updateMatrix();this.m.setMatrixAt(i,dummy.matrix)}scene.add(this.m)}
  spawn(x,y,z,vx,vy,vz,life,s0,s1,col,g,dr){const i=this.i,p=this.p[i];this.i=(i+1)%this.n;p.a=1;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.t=0;p.life=life;p.s0=s0;p.s1=s1;p.g=g||0;p.dr=dr||0;p.r=Math.random()*6;p.vr=rnd(-5,5);
    this.m.setColorAt(i,_c.setHex(col));this.m.instanceColor.needsUpdate=true}
  clear(){for(const p of this.p)p.a=0}
  update(dt){for(let i=0;i<this.n;i++){const p=this.p[i];if(!p.a){if(p.wasA){dummy.scale.setScalar(0);dummy.updateMatrix();this.m.setMatrixAt(i,dummy.matrix);p.wasA=0}continue}
      p.wasA=1;p.t+=dt;if(p.t>=p.life){p.a=0;dummy.scale.setScalar(0);dummy.updateMatrix();this.m.setMatrixAt(i,dummy.matrix);continue}
      const d=Math.max(0,1-p.dr*dt);p.vx*=d;p.vy*=d;p.vz*=d;p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.1&&p.g>0){p.y=.1;p.vy=Math.abs(p.vy)*.25;p.vx*=.6;p.vz*=.6}p.r+=p.vr*dt;
      const f=p.t/p.life,s=lerp(p.s0,p.s1,f)*(f>.7?(1-f)/.3:1);dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.r,p.r*.7,0);dummy.scale.setScalar(Math.max(0,s));dummy.updateMatrix();this.m.setMatrixAt(i,dummy.matrix)}
    this.m.instanceMatrix.needsUpdate=true}}
const PUFF=new Pool(220,G.ico,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false}));
const SPARK=new Pool(160,G.box,new THREE.MeshBasicMaterial({color:0xffffff,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));
const MUD=new Pool(160,G.ico,new THREE.MeshToonMaterial({color:0xffffff,gradientMap:ramp}));
const pools=[PUFF,SPARK,MUD];
/* speed streaks: fixed in the air ahead, the camera flies through them */
const NSTR=70,STR=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.05,.05),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}),NSTR);
STR.instanceMatrix.setUsage(THREE.DynamicDrawUsage);STR.frustumCulled=false;scene.add(STR);const strP=[];for(let i=0;i<NSTR;i++)strP.push({x:0,y:-999,z:0});
/* birds: instanced bodies + wings, flocks crossing the valley */
const NB=72,birdB=new THREE.InstancedMesh(G.sphL,M(0x343a40),NB),birdW=new THREE.InstancedMesh(G.box,M(0x495057),NB*2);for(const m of[birdB,birdW]){m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;scene.add(m)}
const birds=[];let birdChunk=-99;
/* rings (shockwaves) and short-lived meshes (vapor cone, dropped stages) */
const fxMeshes=[];
function ring(x,y,z,r0,r1,life,col,rx){const m=new THREE.Mesh(new THREE.TorusGeometry(1,.08,6,32),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,depthWrite:false}));m.position.set(x,y,z);if(rx!=null)m.rotation.set(rx,0,0);else m.rotation.y=Math.PI/2;scene.add(m);
  fxMeshes.push({m,t:0,life,up:(o,f)=>{o.m.scale.setScalar(lerp(r0,r1,1-Math.pow(1-f,3)));o.m.material.opacity=.85*(1-f)}})}

/* ---------- audio (synthesized, no files) ---------- */
const AU={ctx:null,master:null,nb:null,
  init(){if(this.ctx)return;try{const A=window.AudioContext||window.webkitAudioContext;this.ctx=new A()}catch(e){return}const c=this.ctx;this.master=c.createGain();this.master.gain.value=OPT.snd?.8:0;this.master.connect(c.destination);
    const len=c.sampleRate*2,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;this.nb=buf;
    const loop=(type,f,q)=>{const s=c.createBufferSource();s.buffer=buf;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q||1;const g=c.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(this.master);s.start();return{f:fl,g}};
    this.eng=loop('lowpass',300,1.5);this.wind=loop('bandpass',600,.8);
    const o=c.createOscillator();o.type='sawtooth';o.frequency.value=55;const og=c.createGain();og.gain.value=0;const of=c.createBiquadFilter();of.type='lowpass';of.frequency.value=400;o.connect(of);of.connect(og);og.connect(this.master);o.start();this.rum={o,g:og}},
  set(thr,sp,y){if(!this.ctx)return;const t=this.ctx.currentTime;this.eng.g.gain.setTargetAtTime(thr?.55:0,t,.05);this.eng.f.frequency.setTargetAtTime(thr?260+Math.random()*80:200,t,.05);
    this.rum.g.gain.setTargetAtTime(thr?.12:0,t,.06);this.rum.o.frequency.setTargetAtTime(45+Math.min(40,sp*.15),t,.1);
    this.wind.g.gain.setTargetAtTime(Math.min(.5,sp*sp/22000),t,.1);this.wind.f.frequency.setTargetAtTime(300+Math.min(2200,sp*9),t,.1)},
  tone(f,d,type,v,sl,dl){if(!this.ctx)return;const c=this.ctx,t0=c.currentTime+(dl||0),o=c.createOscillator(),g=c.createGain();o.type=type||'square';o.frequency.setValueAtTime(f,t0);if(sl)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*sl),t0+d);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+d);o.connect(g);g.connect(this.master);o.start(t0);o.stop(t0+d+.05)},
  noise(d,f,type,v,dl,q){if(!this.ctx)return;const c=this.ctx,t0=c.currentTime+(dl||0),s=c.createBufferSource();s.buffer=this.nb;const fl=c.createBiquadFilter();fl.type=type||'lowpass';fl.frequency.value=f;fl.Q.value=q||1;const g=c.createGain();
    g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);s.connect(fl);fl.connect(g);g.connect(this.master);s.start(t0);s.stop(t0+d+.05)},
  sfx(k){if(!this.ctx)return;switch(k){
    case 'launch':this.noise(.8,500,'lowpass',.9);this.tone(120,.5,'sine',.5,.4);this.noise(.4,2500,'bandpass',.3,.05);break;
    case 'boost':this.noise(.6,900,'bandpass',.7,0,.7);this.tone(180,.5,'sawtooth',.15,3);break;
    case 'boom':this.noise(1.4,240,'lowpass',1);this.tone(60,.9,'sine',.7,.5);this.noise(.3,4000,'highpass',.3);break;
    case 'coin':this.tone(1250,.06,'square',.06);this.tone(1870,.09,'square',.05,0,.05);break;
    case 'squeal':this.tone(620,.22,'sawtooth',.12,2.1);this.tone(930,.18,'square',.06,1.7,.04);break;
    case 'splat':this.noise(.3,420,'lowpass',.8);this.tone(100,.15,'sine',.3,.6);break;
    case 'stage':this.tone(300,.08,'square',.12,.5);this.noise(.2,2500,'bandpass',.3);break;
    case 'whoosh':this.noise(.5,1400,'bandpass',.45,0,.6);break;
    case 'loop':[523,659,784].forEach((f,i)=>this.tone(f,.14,'square',.07,0,i*.07));break}},
  setOn(on){if(this.master)this.master.gain.value=on?.8:0}};

/* ---------- flight state (real game physics) ---------- */
let S,W,K,aimAng=25*Math.PI/180,pitch=0,keyP=0,holding=false,drag=null,dragP=0,shake=0,fovKick=0,flashA=0,best=0,ended=0,lastCoins=0,sonic=false,slideX0=null,rumble=0,pitchRate=0,lastTh=0,camRoll=0,hint=0;
function reset(){K=statsOf(PRE[OPT.pre],{});S=newRun(K);S.act=1;S.noFall=true;S.cur=1;S.mode='story';S.a1free=true;holding=false;drag=null;dragP=0;keyP=0;
  W=makeValley(31*7+7);W.obs=[];W.k=1;buildShip(PRE[OPT.pre]);ended=0;sonic=false;slideX0=null;lastCoins=0;mudTrail.visible=false;for(const m of mudSplats){scene.remove(m)}mudSplats.length=0;
  for(const p of pools)p.clear();for(const o of fxMeshes){scene.remove(o.m);o.m.geometry.dispose();o.m.material.dispose()}fxMeshes.length=0;for(const s of strP)s.y=-999;
  $('res').hidden=true;$('aimUI').hidden=false;$('bBoost').hidden=true;$('hint').hidden=true;camInit=false;syncUI()}
function doLaunch(){if(S.st!=='aim')return;AU.init();if(AU.ctx&&AU.ctx.state!=='running')AU.ctx.resume();launch(S,aimAng);$('aimUI').hidden=true;$('bBoost').hidden=!K.nb;$('bBoost').textContent='BOOST ×'+K.nb;
  /* launch burst */
  kick(.55,10,.25);AU.sfx('launch');const x=-.4,y=6;for(let i=0;i<Math.round(28*Q.part);i++)PUFF.spawn(x+rnd(-2,2),y+rnd(-1,1),rnd(-1.5,1.5),rnd(-8,4),rnd(-1,5),rnd(-4,4),rnd(.8,1.6),.6,rnd(1.4,2.6),Math.random()<.5?0xf1e3c8:0xffffff,0,2);
  for(let i=0;i<Math.round(20*Q.part);i++)SPARK.spawn(x,y,0,rnd(5,25)*Math.cos(aimAng)+rnd(-5,5),rnd(5,25)*Math.sin(aimAng)+rnd(-5,5),rnd(-5,5),rnd(.3,.7),.18,.05,0xffd43b,10,1);
  hint=4;setHint()}
function boost(){if(S&&S.st==='fly'&&!S.end&&useBoost(S)){kick(.45,14,.35);AU.sfx('boost');ring(S.x,S.y,0,.6,7,.6,0xbfe8ff);for(let i=0;i<Math.round(16*Q.part);i++)SPARK.spawn(S.x,S.y,0,rnd(-12,12),rnd(-12,12),rnd(-12,12),rnd(.3,.6),.25,.05,0x9fe3ff,0,2);
  $('bBoost').textContent='BOOST ×'+S.boosts;if(!S.boosts)$('bBoost').hidden=true}}
function kick(sh,fov,fl){if(OPT.shake)shake=Math.max(shake,sh);if(OPT.fx)fovKick=Math.max(fovKick,fov);flashA=Math.max(flashA,fl||0)}
function setHint(){const e=$('hint');if(hint>0&&S.st==='fly'){e.innerHTML=OPT.ctl==='hold'?'HOLD anywhere: engine on, climb<br><small>Let go: glide down · keep holding to loop</small>':'DRAG up / down to steer<br><small>Rockets fire on their own</small>';e.hidden=false}else e.hidden=true}

/* ---------- input ---------- */
const UP=k=>k==='ArrowUp'||k==='w'||k==='W',DN=k=>k==='ArrowDown'||k==='s'||k==='S';
addEventListener('keydown',e=>{const k=e.key;if(e.repeat||!$('opts').hidden)return;
  if(k===' '||k==='Enter'){if(S.st==='aim')doLaunch();else if(ended)reset();else if(OPT.ctl==='hold')holding=true}
  else if(S.st==='aim'&&UP(k))$('aUp').onclick();else if(S.st==='aim'&&DN(k))$('aDn').onclick();
  else if(OPT.ctl==='hold'&&UP(k))holding=true;else if(UP(k))keyP=1;else if(DN(k))keyP=-1;else if(k==='b'||k==='B')boost();else if(k==='c'||k==='C'){OPT.cam=(OPT.cam+1)%3;saveOpt();syncUI();camInit=false}});
addEventListener('keyup',e=>{const k=e.key;if(k===' '||k==='Enter'||UP(k))holding=false;if(UP(k)&&keyP>0||DN(k)&&keyP<0)keyP=0});
cv.addEventListener('pointerdown',e=>{if(S.st!=='fly'||S.end)return;e.preventDefault();AU.init();if(OPT.ctl==='hold')holding=true;else drag={y0:e.clientY,y:e.clientY};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(drag)drag.y=e.clientY});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,()=>{holding=false;drag=null});
$('aUp').onclick=()=>{aimAng=Math.min(80,Math.round(aimAng*180/Math.PI)+5)*Math.PI/180};$('aDn').onclick=()=>{aimAng=Math.max(5,Math.round(aimAng*180/Math.PI)-5)*Math.PI/180};
$('bLaunch').onclick=doLaunch;$('bAgain').onclick=reset;$('bBoost').onclick=boost;
$('bSnd').onclick=()=>{OPT.snd=!OPT.snd;saveOpt();AU.init();AU.setOn(OPT.snd);syncUI()};
$('bOpt').onclick=()=>{$('opts').hidden=false;paused=true;syncUI()};$('bOptClose').onclick=()=>{$('opts').hidden=true;paused=false;last=0};
const segs={oCtl:v=>{OPT.ctl=v},oPre:v=>{OPT.pre=v;reset()},oCam:v=>{OPT.cam=+v;camInit=false},oQ:v=>{OPT.q=v;setQuality(v==='auto'?2:+v)}};
for(const id in segs)$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>{segs[id](b.dataset.v);saveOpt();syncUI()});
document.querySelectorAll('.tg').forEach(b=>b.onclick=()=>{const k=b.dataset.o;OPT[k]=!OPT[k];saveOpt();syncUI()});
function syncUI(){const on=(id,v)=>$(id).querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===String(v)));
  on('oCtl',OPT.ctl);on('oPre',OPT.pre);on('oCam',OPT.cam);on('oQ',OPT.q);document.querySelectorAll('.tg').forEach(b=>b.classList.toggle('on',!!OPT[b.dataset.o]));
  $('oCtlNote').textContent=OPT.ctl==='hold'?'Hold anywhere: engine on and climb (keep holding to loop). Let go: engine off, glide.':'Rockets fire on their own. Drag up or down anywhere to steer; keep dragging up to loop.';
  $('oQNote').textContent=(OPT.q==='auto'?`Auto: now ${Q.n}. Steps down if the frame rate drops. `:'')+(Q.aa!==builtAA?'Smoothing (antialiasing) changes after reloading the page.':'');
  $('fps').hidden=!OPT.fps;$('bSnd').textContent=OPT.snd?'🔊':'🔇';$('hFuelC').hidden=!(K&&K.nst)}
function setQuality(i){qi=cl(i,0,3);Q=QT[qi];scene.fog.near=Q.fog[0];scene.fog.far=Q.fog[1];resize();
  R.shadowMap.enabled=Q.shadow;sun.castShadow=Q.shadow;scene.traverse(o=>{if(o.material&&o.material.isMaterial)o.material.needsUpdate=true});
  rebuildChunks();for(let i=0;i<NSTR;i++)strP[i].y=-999;syncUI()}

/* ---------- per-frame ---------- */
const v3=new THREE.Vector3(),camPos=new THREE.Vector3(),camLook=new THREE.Vector3(),camOffP=new THREE.Vector3(),camOffL=new THREE.Vector3(),tp=new THREE.Vector3(),tl=new THREE.Vector3(),mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),qs=new THREE.Vector3(1,1,1);let camInit=false;
const wrapA=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a},GLIDE=-7*Math.PI/180;
function step(dt){if(S.st!=='fly'||S.end)return;const n=Math.min(240,Math.max(1,Math.round(dt*120))),h=1/120,ev=[];
  if(OPT.ctl==='auto')dragP=drag?cl((drag.y0-drag.y)/55,-1,1):0;
  for(let i=0;i<n&&!S.end;i++){ev.length=0;
    let inp;
    /* hold: engine on and nose up (keep holding to loop); let go: engine off, nose eases to a gentle glide */
    if(OPT.ctl==='hold'){pitch=holding?2.6:cl(wrapA(GLIDE-S.th)*3,-1.6,1.6);inp={pitch,thr:holding}}
    /* auto: the game's own auto-burning stages; drag sets how hard the nose turns */
    else{pitch=(keyP||dragP)*2.2;inp={pitch}}
    flyStep(S,inp,h,W,ev);stepWorld(W,h);
    for(const e of ev)onEv(e)}
  if(K.nst){let f=0;for(const v of S.stages)f+=v;$('hFuel').style.width=(100*f/(K.fuel*K.nst)).toFixed(1)+'%'}
  if(S.end&&!ended){ended=performance.now();best=Math.max(best,S.dist);AU.set(false,0,0);$('bBoost').hidden=true;$('hint').hidden=true;
    setTimeout(()=>{$('rDist').textContent=fmt(S.dist*FT)+' ft';$('rInfo').textContent=`Top speed ${fmt(S.maxV*MPH)} mph · height ${fmt(S.maxAlt*FT)} ft · ${fmt(S.air)} s · ${S.coins} coins${S.loops?` · ${S.loops} loop${S.loops>1?'s':''}`:''}`;$('rBest').textContent='Best '+fmt(best*FT)+' ft';$('res').hidden=false},1100)}}
function onEv(e){const k=e[0];
  if(k==='skip'){kick(.5,6,.1);AU.sfx('splat');AU.sfx('squeal');toast('Belly bounce!');mudBurst(S.x,1);const m=new THREE.Mesh(new THREE.CircleGeometry(2.4,16),mudM);m.rotation.x=-Math.PI/2;m.scale.set(1.4,.8,1);m.position.set(S.x,.055,0);scene.add(m);mudSplats.push(m)}
  else if(k==='stage'){AU.sfx('stage');toast('Stage dropped');dropStage()}
  else if(k==='loop'){AU.sfx('loop');toast(S.loops>1?`Loop ×${S.loops}!`:'Loop-de-loop!');kick(.2,4,0)}
  else if(k==='coin'){AU.sfx('coin');for(let i=0;i<5;i++)SPARK.spawn(e[1].x,e[1].y,0,rnd(-6,6),rnd(-3,8),rnd(-6,6),rnd(.3,.5),.22,.05,0xffd43b,6,1)}}
function mudBurst(x,k){for(let i=0;i<Math.round(26*Q.part*k);i++)MUD.spawn(x+rnd(-1,1),.4,rnd(-1,1),rnd(-6,10)+S.vx*.15,rnd(4,13),rnd(-6,6),rnd(.8,1.5),rnd(.18,.38),rnd(.12,.3),Math.random()<.6?0x6b4423:0x8a6038,22,.5);
  for(let i=0;i<Math.round(10*Q.part*k);i++)PUFF.spawn(x+rnd(-1.5,1.5),.6,rnd(-1,1),rnd(-3,3),rnd(1,3),rnd(-2,2),rnd(.6,1.1),.6,rnd(1.6,2.6),0xa98058,0,2)}
function dropStage(){const m=new THREE.Mesh(G.cyl,M(S.stage&1?0xffd43b:0xe03131));m.scale.set(.48,1,.48);m.position.set(S.x+Math.cos(S.th)*nozX,S.y+Math.sin(S.th)*nozX,0);m.rotation.z=S.th+Math.PI/2;scene.add(m);
  const o={m,t:0,life:5,vx:S.vx*.55,vy:S.vy*.55-2,vr:rnd(-6,6),up:(o,f,dt)=>{o.vy-=9.8*dt;o.m.position.x+=o.vx*dt;o.m.position.y+=o.vy*dt;o.m.rotation.z+=o.vr*dt;o.m.rotation.x+=o.vr*.5*dt;
    if(Math.random()<.5)PUFF.spawn(o.m.position.x,o.m.position.y,0,rnd(-1,1),rnd(0,1),rnd(-1,1),.8,.3,1.2,0xced4da,0,2);if(o.m.position.y<.3){o.m.position.y=.3;o.vy=Math.abs(o.vy)*.3;o.vx*=.5}}};o.keep=true;fxMeshes.push(o)}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;e.style.animation='none';void e.offsetWidth;e.style.animation='';toastT=1.4}

function frame(dt,t){
  step(dt);
  const sp=Math.hypot(S.vx,S.vy),aim=S.st==='aim',fly=S.st==='fly'&&!S.end;
  /* ship pose: the game's 2D state on the z = 0 plane */
  const th=aim?aimAng:S.th;pitchRate=lerp(pitchRate,aim?0:wrapA(th-lastTh)/Math.max(dt,1e-3),Math.min(1,dt*6));lastTh=th;
  if(aim)ship.position.set(-.4+Math.cos(aimAng)*1,6+.7,0);else ship.position.set(S.x,Math.max(.45,S.y+.2),0);
  ship.rotation.set(cl(-pitchRate*.08,-.4,.4),0,th);
  ramp3.position.set(-.4,6,0);ramp3.rotation.z=aimAng;
  const thr=fly&&S.thrusting;
  if(flame){flame.visible=flameIn.visible=thr;if(thr){const fl=1+Math.random()*.9;flame.scale.set(.5,fl*1.4,.5);flameIn.scale.set(.28,fl*.9,.28)}}
  if(scarf)scarf.rotation.z=Math.sin(t*18)*.3*cl(sp/40,0,1)-(sp>20?.15:0);
  /* engine: smoke, embers, glow light and a constant rumble */
  const c=Math.cos(th),s2=Math.sin(th),bx=S.x+c*(nozX-.4)*1.15,by=Math.max(.5,S.y+.2)+s2*(nozX-.4)*1.15;
  if(thr){const n=Math.random()<Q.part?2:1;for(let k=0;k<n;k++)PUFF.spawn(bx+rnd(-.2,.2),by+rnd(-.2,.2),rnd(-.3,.3),-c*rnd(4,9)+S.vx*.2,-s2*rnd(4,9)+S.vy*.2+rnd(0,1),rnd(-1,1),rnd(.9,1.6),.35,rnd(1.4,2.4),Math.random()<.3?0xbfc6cf:0xeef1f4,-.6,1.4);
    if(Math.random()<.6*Q.part)SPARK.spawn(bx,by,0,-c*rnd(8,18)+rnd(-3,3),-s2*rnd(8,18)+rnd(-3,3),rnd(-3,3),rnd(.2,.45),.14,.03,Math.random()<.5?0xffb347:0xfff0a0,4,1);
    rumble=.06}else rumble=0;
  glow.intensity=thr&&Q.glow?2.2+Math.random()*1.2:0;glow.position.set(bx-c*.6,by-s2*.6,1.2);
  /* skimming the ground fast: dust and grass spray */
  if(fly&&S.y<3&&sp>14&&!S.sliding&&Math.random()<.7*Q.part)PUFF.spawn(S.x-rnd(0,2),.4,rnd(-1,1),-rnd(2,6),rnd(.5,2),rnd(-2,2),rnd(.5,1),.4,rnd(1.2,2),0xd8c39a,0,2);
  /* belly slide: mud spray and a mud trail */
  if(S.sliding){if(slideX0==null){slideX0=S.x;AU.sfx('squeal');AU.sfx('splat');toast('Belly slide!');kick(.35,0,0)}
    if(S.vx>1&&Math.random()<.9){MUD.spawn(S.x-1,.4,rnd(-.8,.8),-S.vx*rnd(.1,.4)+rnd(-2,2),rnd(3,8),rnd(-3,3),rnd(.6,1),rnd(.16,.3),.1,0x6b4423,20,.5);if(Math.random()<.4)PUFF.spawn(S.x-1.5,.5,0,-S.vx*.2,1,0,.8,.5,1.8,0xa98058,0,2)}
    mudTrail.visible=true;const L=Math.max(.5,S.x-slideX0);mudTrail.scale.set(L,1,1);mudTrail.position.x=slideX0+L/2}
  shadow.position.x=ship.position.x;const sh=cl(1-ship.position.y/60,.15,1);shadow.scale.setScalar(.6+(1-sh)*2.5);shadow.material.opacity=.3*sh;shadow.visible=!Q.shadow;
  /* sonic boom */
  if(fly&&!sonic&&sp>343){sonic=true;kick(1,22,.6);AU.sfx('boom');toast('SONIC BOOM!');ring(S.x,S.y,0,1,26,.9,0xffffff);ring(S.x,S.y,0,.5,14,.6,0xdff6ff);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));scene.add(cone);
    fxMeshes.push({m:cone,t:0,life:.9,up:(o,f)=>{o.m.position.set(S.x,S.y,0);o.m.rotation.z=S.th+Math.PI/2;o.m.scale.set(2.2+f*3,3+f*2,2.2+f*3);o.m.material.opacity=.7*(1-f)}})}
  /* clouds on the flight path: punch through them */
  for(const gr of chunks.values())for(const C of gr.userData.clouds){if(C.hit)continue;if(Math.abs(S.x-C.x)<C.r*.8&&Math.abs(S.y-C.y)<C.r*.45){C.hit=true;AU.sfx('whoosh');flashA=Math.max(flashA,.35);kick(.15,5,0);
      for(let i=0;i<Math.round(18*Q.part);i++)PUFF.spawn(S.x+rnd(-3,3),S.y+rnd(-2,2),rnd(-3,3),S.vx*rnd(.1,.4)+rnd(-4,4),rnd(-3,3),rnd(-5,5),rnd(.8,1.5),1,rnd(2.5,4),0xffffff,0,1.5)}}
  for(const p of pools)p.update(dt);
  for(let i=fxMeshes.length-1;i>=0;i--){const o=fxMeshes[i];o.t+=dt;const f=Math.min(1,o.t/o.life);o.up(o,f,dt);if(o.t>=o.life){scene.remove(o.m);if(!o.keep){o.m.geometry.dispose();o.m.material.dispose()}fxMeshes.splice(i,1)}}
  /* coins near Pip */
  let ci=0;const r=Math.max(160,sp*4);
  for(const c2 of W.coins){if(c2.got||c2.x<S.x-40||c2.x>S.x+r)continue;q.setFromAxisAngle(v3.set(0,1,0),t*3+c2.x*.3);mtx.compose(v3.set(c2.x,c2.y,0),q,qs);coinIM.setMatrixAt(ci++,mtx);if(ci>=NCOIN)break}
  coinIM.count=ci;coinIM.instanceMatrix.needsUpdate=true;
  /* camera: offset from Pip is smoothed (never falls behind), field of view widens with speed, slight roll when turning */
  const u=sp>2?v3.set(S.vx/sp,S.vy/sp,0):v3.set(Math.cos(th),Math.sin(th),0),P=ship.position,cm=OPT.cam;
  if(aim){tp.set(-14,10,16);tl.set(6,6,0)}
  else if(cm===0){tp.set(P.x-6.5-u.x*2.5,P.y+2.4-u.y*2.5,7.5);tl.set(P.x+5.5*Math.max(.4,u.x),P.y+u.y*4+.5,-1)}
  else if(cm===1){tp.set(P.x-u.x*9,P.y-u.y*9+2.4,1.6);tl.set(P.x+u.x*14,P.y+u.y*14+.8,0)}
  else{tp.set(P.x+3,P.y+4,15+sp*.05);tl.set(P.x+5,P.y+.5,0)}
  let fov=62;if(!aim&&OPT.fx)fov=62+Math.min(32,sp*.19);fov+=fovKick;fovKick=Math.max(0,fovKick-dt*30);
  const k=camInit?Math.min(1,dt*(aim?3:4)):1;camOffP.lerp(tp.sub(P),k);camOffL.lerp(tl.sub(P),k);camPos.copy(P).add(camOffP);camLook.copy(P).add(camOffL);camPos.y=Math.max(1.3,camPos.y);camInit=true;
  cam.position.copy(camPos);const sk=(OPT.shake?shake+rumble*cl(sp/60,.3,1):0);if(sk>0){cam.position.x+=rnd(-1,1)*sk;cam.position.y+=rnd(-1,1)*sk;cam.position.z+=rnd(-1,1)*sk*.5}shake=Math.max(0,shake-dt*1.4);
  cam.lookAt(camLook);camRoll=lerp(camRoll,cm===1?0:cl(pitchRate*.03,-.12,.12),Math.min(1,dt*3));cam.rotateZ(camRoll);
  cam.fov+=(fov-cam.fov)*Math.min(1,dt*5);cam.updateProjectionMatrix();
  /* speed streaks */
  const a=cl((sp-8)/40,0,1),ns=Q.str;STR.material.opacity=.6*a;
  for(let i=0;i<NSTR;i++){const s=strP[i];if(i>=ns||a<=0){s.y=-999}else if(s.y<-900||(s.x-cam.position.x)*u.x+(s.y-cam.position.y)*u.y<-4||Math.abs(s.y-P.y)>40||Math.abs(s.x-P.x)>140){
      s.x=P.x+u.x*rnd(20,90)+rnd(-8,8);s.y=P.y+u.y*rnd(20,70)+rnd(-14,14);s.z=rnd(-12,12);if(s.y<.5)s.y=rnd(.5,5)}
    dummy.position.set(s.x,s.y,s.z);dummy.rotation.set(0,0,Math.atan2(u.y,u.x));dummy.scale.set(s.y<-900?0:Math.max(.5,sp*.09),1,1);dummy.updateMatrix();STR.setMatrixAt(i,dummy.matrix)}
  STR.instanceMatrix.needsUpdate=true;
  /* birds: a flock crosses ahead every few hundred metres */
  const bc=Math.floor(P.x/260);if(bc!==birdChunk&&fly){birdChunk=bc;if(Math.random()<.8){const n=5+((Math.random()*5)|0),x=P.x+u.x*90+rnd(20,60),y=Math.max(8,P.y+rnd(-10,25)),z=rnd(-20,10),dir=Math.random()<.5?-1:1;
      for(let i=0;i<n;i++){if(birds.length>=NB)birds.shift();birds.push({x:x-Math.abs(i-n/2)*2.2*dir,y:y-Math.abs(i-n/2)*1.1,z:z+(i-n/2)*1.6,vx:dir*rnd(7,10),ph:Math.random()*6})}}}
  for(let i=0;i<NB;i++){const b=birds[i];if(!b){dummy.scale.setScalar(0);dummy.updateMatrix();birdB.setMatrixAt(i,dummy.matrix);birdW.setMatrixAt(i*2,dummy.matrix);birdW.setMatrixAt(i*2+1,dummy.matrix);continue}
    b.x+=b.vx*dt;const fl=Math.sin(t*12+b.ph)*.8,dir=Math.sign(b.vx);
    dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,dir>0?0:Math.PI,0);dummy.scale.set(.5,.26,.26);dummy.updateMatrix();birdB.setMatrixAt(i,dummy.matrix);
    for(const sd of[-1,1]){dummy.position.set(b.x,b.y+.05,b.z+sd*.4);dummy.rotation.set(sd*fl,0,0);dummy.scale.set(.35,.04,.8);dummy.updateMatrix();birdW.setMatrixAt(i*2+(sd>0?1:0),dummy.matrix)}}
  birdB.instanceMatrix.needsUpdate=birdW.instanceMatrix.needsUpdate=true;
  /* scenery around the camera, shadow camera follows Pip */
  const gx=Math.round(cam.position.x/TILE)*TILE;ground.position.x=gx;lane.position.x=gx;sky.position.x=cam.position.x*.97;updChunks(Math.max(P.x,cam.position.x));
  if(Q.shadow){sun.position.set(P.x-40,P.y+90,60);sun.target.position.copy(P)}
  for(const [o,ax,sp2] of spinners){if(ax==='z')o.rotation.z+=dt*sp2*3;else o.position.y=.35+Math.sin(t*2+sp2)*.08}
  /* sky deepens with height */
  const hk=cl(P.y/600,0,1);scene.background.setRGB(lerp(.56,.32,hk),lerp(.83,.6,hk),lerp(1,.98,hk));
  /* screen-space speed lines and flash */
  fx2.clearRect(0,0,innerWidth,innerHeight);
  const sl=OPT.fx&&fly?cl((sp-70)/120,0,1)*.8+Math.min(.6,fovKick/20):0;
  if(sl>.02){const w=innerWidth,h=innerHeight,cx=w/2,cy=h/2,R0=Math.hypot(w,h)*.42,R1=Math.hypot(w,h)*.7;fx2.strokeStyle=`rgba(255,255,255,${(.5*sl).toFixed(3)})`;fx2.lineCap='round';
    for(let i=0;i<Math.round(36*sl+6);i++){const ang=Math.random()*TAU,r0=R0+Math.random()*R0*.3;fx2.lineWidth=1+Math.random()*2.5;fx2.beginPath();fx2.moveTo(cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0);fx2.lineTo(cx+Math.cos(ang)*R1,cy+Math.sin(ang)*R1);fx2.stroke()}}
  $('flash').style.opacity=flashA.toFixed(3);flashA=Math.max(0,flashA-dt*2.2);
  /* audio */
  AU.set(thr,fly?sp:0,S.y);
  /* HUD */
  if(!aim){$('hD').textContent=fmt(Math.max(0,S.x)*FT);$('hA').textContent=fmt(Math.max(0,S.y)*FT);$('hS').textContent=fmt(sp*MPH);$('hC').textContent=S.coins;
    const nx=LMK.find(l=>l.x>S.x);$('hN').textContent=nx?`${fmt((nx.x-S.x)*FT)} ft to ${nx.n}`:'Past every landmark!'}
  else $('aA').textContent=Math.round(aimAng*180/Math.PI)+'°';
  if(hint>0){hint-=dt;if(hint<=0||holding||drag)hint=Math.min(hint,.01);setHint()}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').hidden=true}
  R.render(scene,cam)}

/* coins (instanced) */
const NCOIN=260,coinG=new THREE.CylinderGeometry(.55,.55,.14,16);coinG.rotateX(Math.PI/2);
const coinIM=new THREE.InstancedMesh(coinG,new THREE.MeshToonMaterial({color:0xffc928,gradientMap:ramp,emissive:0x664400}),NCOIN);coinIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);coinIM.frustumCulled=false;scene.add(coinIM);

/* frame loop; stops while hidden or in the menu (prototype: the real game uses the YouTube pause events) */
let last=0,fpsA=0,fpsN=0,paused=false,lowT=0;
function loop(ts){requestAnimationFrame(loop);if(paused||document.hidden){last=0;return}const t=ts/1000,dt=last?Math.min(.05,t-last):1/60;last=t;
  fpsA+=dt;fpsN++;if(fpsA>1){const fps=fpsN/fpsA;$('fps').textContent=`${Math.round(fps)} fps · ${Q.n} · ${R.info.render.calls} draws`;
    /* auto graphics: step down when the frame rate stays low */
    if(OPT.q==='auto'&&S.st==='fly'){if(fps<42)lowT++;else lowT=0;if(lowT>=3&&qi>0){lowT=0;setQuality(qi-1);toast('Graphics: '+Q.n)}}
    fpsA=fpsN=0}
  try{frame(dt,t)}catch(e){$('fps').hidden=false;$('fps').textContent='error: '+e.message;throw e}}
document.addEventListener('visibilitychange',()=>{if(AU.ctx){if(document.hidden)AU.ctx.suspend();else if(OPT.snd)AU.ctx.resume()}});
setQuality(qi);reset();requestAnimationFrame(loop);
window.__3d={get S(){return S},cam,R,setQuality,get Q(){return Q},OPT,get holding(){return holding},set holding(v){holding=v}};
})();
