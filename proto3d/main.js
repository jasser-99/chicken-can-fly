/* When Pigs Fly — 3D test (prototype).
   Renders Act 1 in 3D with three.js. The flight itself is the real game code from src/phys.js
   (motionA1, skip, slide, coins), so it flies exactly like the 2D game; only the look and camera change.
   Gameplay stays on one flight plane (z = 0); everything else is scenery. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),cl=(v,a,b)=>v<a?a:v>b?b:v,TAU=Math.PI*2;
const FT=3.28084,MPH=2.23694,fmt=n=>Math.round(n).toLocaleString('en-US');
/* hash-based random so scenery is the same every time */
const hs=(a,b)=>{let h=(a|0)*374761393+(b|0)*668265263;h=(h^(h>>>13))*1274126177;return((h^(h>>>16))>>>0)/4294967296};

/* ---------- gear presets (same format as the game's save.own) ---------- */
const PRE={
  Starter:{stages:1,launcher:[0,0],body:[0,0],engine:null,fins:[0,0],boost:null},
  Mid:{stages:2,launcher:[3,1],body:[3,1],engine:[3,1],fins:[3,1],boost:[1,0]},
  Late:{stages:3,launcher:[6,2],body:[7,2],engine:[6,2],fins:[5,2],boost:[3,1]}};
let preset='Mid',camMode=0,ctl='hold',holding=false;
try{const h=location.hash;if(/buttons/i.test(h))ctl='buttons';if(/starter/i.test(h))preset='Starter';if(/late/i.test(h))preset='Late';if(/behind/i.test(h))camMode=1;if(/side/i.test(h))camMode=2}catch(e){}
const LMK=['Duck Pond','Cornfield','Old Windmill','River Crossing','County Fair'].map((n,i)=>({n,x:a1Need(i,0),i}));
LMK.push({n:'Hay-Bale Wall',x:A1.FINISH*A1.FIN_M/A1.KD,i:5});

/* ---------- renderer, scene, camera ---------- */
const cv=$('c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(2,devicePixelRatio||1));
const scene=new THREE.Scene(),SKY=new THREE.Color(0x8fd3ff);scene.background=SKY;scene.fog=new THREE.Fog(0xcdeeff,140,900);
const cam=new THREE.PerspectiveCamera(60,1,.1,3000);
scene.add(new THREE.HemisphereLight(0xffffff,0xd8e8c8,.55));
const sun=new THREE.DirectionalLight(0xfff4dd,.6);sun.position.set(-40,90,60);scene.add(sun);
function resize(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

/* toon materials with a 3-step ramp, plus black inverted-hull outlines: the comic-book look in 3D */
const ramp=(()=>{const d=new Uint8Array([90,90,90,255,175,175,175,255,255,255,255,255]);const t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t})();
const MC={};const M=c=>MC[c]||(MC[c]=new THREE.MeshToonMaterial({color:c,gradientMap:ramp}));
/* outline shell: pushed out along normals by a fixed on-screen width (thinner far away), drawn back faces only */
const INK=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uT:{value:.0055}},
  vertexShader:'uniform float uT;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vec3 n=normalize(normalMatrix*normal);float d=-mv.z;mv.xyz+=n*d*uT*clamp(70.0/d,0.0,1.0);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'void main(){gl_FragColor=vec4(0.12,0.14,0.19,1.0);}'});
function mesh(geo,col,o){const m=new THREE.Mesh(geo,typeof col==='number'?M(col):col);if(o){if(o.p)m.position.set(...o.p);if(o.r)m.rotation.set(...o.r);if(o.s)m.scale.set(...o.s)}return m}
/* outline: a slightly larger copy of the mesh, black, back faces only */
function inked(m){const g=new THREE.Group();g.add(m);const o=new THREE.Mesh(m.geometry,INK);o.position.copy(m.position);o.rotation.copy(m.rotation);o.scale.copy(m.scale);g.add(o);return g}

/* ---------- ground: a patchwork of crop fields, repeating, kept under the camera ---------- */
const TILE=96;
const groundTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
  const C=[['#5cb847','#67c44f'],['#e3bd4a','#efcd63'],['#4aa842','#3f9a3a'],['#8fd25e','#9ddc6a'],['#6fbf4f','#79c957']];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const k=C[(hs(i,j*7+3)*C.length)|0],x0=i*128,y0=j*128,dir=hs(i+9,j)<.5;
    for(let s=0;s<16;s++){g.fillStyle=k[s&1];if(dir)g.fillRect(x0+s*8,y0,8,128);else g.fillRect(x0,y0+s*8,128,8)}
    g.strokeStyle='rgba(60,80,30,.55)';g.lineWidth=3;g.strokeRect(x0+1.5,y0+1.5,125,125)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=R.capabilities.getMaxAnisotropy();return t})();
const GW=TILE*30,GD=TILE*14;groundTex.repeat.set(GW/TILE,GD/TILE);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(GW,GD),new THREE.MeshToonMaterial({map:groundTex,gradientMap:ramp}));
ground.rotation.x=-Math.PI/2;scene.add(ground);
/* a dirt lane along the flight line so you can see where you will land */
const lane=new THREE.Mesh(new THREE.PlaneGeometry(GW,5),M(0xcaa56a));lane.rotation.x=-Math.PI/2;lane.position.y=.03;scene.add(lane);
/* soft shadow under Pip */
const shadow=new THREE.Mesh(new THREE.CircleGeometry(1.2,24),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.25,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.06;scene.add(shadow);
/* sun disc and distant mountains (kept relative to the camera) */
const sky=new THREE.Group();scene.add(sky);
{const s=new THREE.Mesh(new THREE.CircleGeometry(60,32),new THREE.MeshBasicMaterial({color:0xfff6c4,fog:false}));s.position.set(-300,420,-1500);sky.add(s);
  for(let i=0;i<14;i++){const h=180+hs(i,1)*260,m=new THREE.Mesh(new THREE.ConeGeometry(h*1.4,h,5),new THREE.MeshBasicMaterial({color:i&1?0x9fb6d6:0xaec3df,fog:false}));m.position.set(-1700+i*260+hs(i,2)*80,h/2-20,-1400-hs(i,3)*200);sky.add(m);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(h*.42,h*.3,5),new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));cap.position.set(m.position.x,h-h*.15-20,m.position.z+2);sky.add(cap)}}

/* ---------- scenery props (low poly, toon, outlined) ---------- */
const G={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,12),cyl6:new THREE.CylinderGeometry(.5,.5,1,6),cone:new THREE.ConeGeometry(.5,1,10),
  ico:new THREE.IcosahedronGeometry(1,0),sph:new THREE.SphereGeometry(1,14,10),prism:new THREE.CylinderGeometry(.5,.5,1,3),disc:new THREE.CylinderGeometry(1,1,.1,24)};
const spinners=[];
function tree(s){const g=new THREE.Group();g.add(inked(mesh(G.cyl6,0x8a5a32,{p:[0,1.2*s,0],s:[.45*s,2.4*s,.45*s]})));g.add(inked(mesh(G.ico,0x4fa93c,{p:[0,3.4*s,0],s:[1.9*s,1.7*s,1.9*s]}),.05));return g}
function pine(s){const g=new THREE.Group();g.add(mesh(G.cyl6,0x7a4d2a,{p:[0,.6*s,0],s:[.35*s,1.2*s,.35*s]}));g.add(inked(mesh(G.cone,0x2f8a4a,{p:[0,3*s,0],s:[2.4*s,4.4*s,2.4*s]}),.05));return g}
function barn(){const g=new THREE.Group();g.add(inked(mesh(G.box,0xc0392b,{p:[0,3,0],s:[9,6,7]}),.03));g.add(inked(mesh(G.prism,0x7f2a22,{p:[0,7.4,0],r:[Math.PI/2,0,Math.PI/2],s:[8.6,9.6,4.6]}),.03));
  g.add(mesh(G.box,0xffffff,{p:[0,2.2,3.52],s:[3.6,4.2,.1]}));g.add(mesh(G.box,0x7f2a22,{p:[0,2.2,3.56],s:[3,3.6,.1]}));
  g.add(inked(mesh(G.cyl,0xb8c2cc,{p:[-7.5,5.5,0],s:[4,11,4]}),.03));g.add(inked(mesh(G.sph,0x8e99a5,{p:[-7.5,11,0],s:[2,1.6,2]}),.04));return g}
function hay(){return inked(mesh(G.cyl,0xe9c75a,{p:[0,.8,0],r:[Math.PI/2,0,0],s:[1.6,1.6,1.6]}),.06)}
function fence(len){const g=new THREE.Group();const n=Math.max(2,Math.round(len/3));for(let i=0;i<=n;i++)g.add(mesh(G.box,0xc98f55,{p:[i*len/n,.6,0],s:[.18,1.2,.18]}));
  g.add(mesh(G.box,0xd9a066,{p:[len/2,.95,0],s:[len,.12,.08]}));g.add(mesh(G.box,0xd9a066,{p:[len/2,.5,0],s:[len,.12,.08]}));return g}
function windmill(s){const g=new THREE.Group();g.add(inked(mesh(G.cyl6,0xe9dcc2,{p:[0,6*s,0],s:[3.4*s,12*s,3.4*s]}),.03));g.add(inked(mesh(G.cone,0x8a5a32,{p:[0,13.4*s,0],s:[4.2*s,3*s,4.2*s]}),.03));
  const hub=new THREE.Group();hub.position.set(0,11*s,1.9*s);for(let k=0;k<4;k++){const b=mesh(G.box,0xf4efe4,{p:[0,3*s,0],s:[1.1*s,6*s,.15*s]});const a=new THREE.Group();a.rotation.z=k*Math.PI/2;a.add(b);hub.add(a)}g.add(hub);spinners.push([hub,'z',.6]);return g}
function cloud(s){const g=new THREE.Group();const W=new THREE.MeshToonMaterial({color:0xffffff,emissive:0x8a96a8,gradientMap:ramp,transparent:true,opacity:.95});
  for(let k=0;k<5;k++){const m=new THREE.Mesh(G.sph,W);m.position.set((k-2)*1.6*s,(k%2)*.6*s,hs(k,s*10)*s);m.scale.setScalar((1.4+hs(k,7)*.9)*s);g.add(m)}return g}
function sign(text,x){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#fffbea';g.fillRect(0,0,512,128);g.lineWidth=12;g.strokeStyle='#1f2430';g.strokeRect(6,6,500,116);
  g.fillStyle='#1f2430';g.font='900 64px system-ui,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,68);const t=new THREE.CanvasTexture(c);
  const gr=new THREE.Group();gr.add(mesh(G.box,0x8a5a32,{p:[0,2,0],s:[.3,4,.3]}));const p=new THREE.Mesh(new THREE.PlaneGeometry(6,1.5),new THREE.MeshBasicMaterial({map:t}));p.position.set(0,4.4,.2);gr.add(p);gr.position.set(x,0,6);return gr}

/* Act 1 landmarks, at their real distances, behind the flight line */
const land=new THREE.Group();scene.add(land);
function landmark(L){const g=new THREE.Group(),x=L.x;g.position.set(x,0,0);
  if(L.i===0){const p=mesh(G.disc,0x4aa3df,{p:[0,.05,-14],s:[16,1,9]});g.add(p);for(let k=0;k<5;k++){const d=new THREE.Group();d.add(mesh(G.sph,k?0xffffff:0xffd43b,{s:[.7,.5,.5]}));d.add(mesh(G.sph,k?0xffffff:0xffd43b,{p:[.5,.45,0],s:[.32,.32,.32]}));d.add(mesh(G.cone,0xff922b,{p:[.85,.45,0],r:[0,0,-Math.PI/2],s:[.18,.35,.18]}));d.position.set(-8+k*3.5,.35,-14+(hs(k,4)-.5)*8);g.add(d);spinners.push([d,'bob',k])}
    g.add(tree(1.3).translateX(12).translateZ(-22))}
  if(L.i===1){for(let a=0;a<14;a++)for(let b=0;b<8;b++){const m=mesh(G.cone,(a+b)&1?0xc9b03a:0x8fbf3a,{p:[-20+a*3,1.4,-8-b*3],s:[.9,2.8,.9]});g.add(m)}
    const sc=new THREE.Group();sc.add(mesh(G.box,0x3b5bdb,{p:[0,2.4,0],s:[1.2,1.6,.6]}));sc.add(mesh(G.sph,0xf1d7a8,{p:[0,3.6,0],s:[.5,.5,.5]}));sc.add(mesh(G.cyl,0x8a5a32,{p:[0,4.1,0],s:[1.6,.15,1.6]}));sc.add(mesh(G.box,0x8a5a32,{p:[0,1.6,0],s:[3.2,.2,.2]}));sc.add(mesh(G.box,0x8a5a32,{p:[0,1,0],s:[.2,2,.2]}));sc.position.set(4,0,-5);g.add(sc)}
  if(L.i===2)g.add(windmill(1.7).translateZ(-18));
  if(L.i===3){const r=mesh(G.box,0x3b8fd9,{p:[0,.04,-30],s:[30,.06,90]});g.add(r);g.add(inked(mesh(G.box,0x8a5a32,{p:[0,1.2,-22],s:[34,.5,3]}),.03))}
  if(L.i===4){const w=new THREE.Group();w.position.set(0,14,-24);for(let k=0;k<12;k++){const a=k/12*TAU,s2=new THREE.Group();s2.rotation.z=a;s2.add(mesh(G.box,0xffffff,{p:[6,0,0],s:[12,.25,.25]}));s2.add(inked(mesh(G.box,[0xe8590c,0x3b5bdb,0xffd43b,0x2f9e44][k&3],{p:[12,0,0],s:[1.4,1.2,1.4]}),.05));w.add(s2)}
    g.add(w);spinners.push([w,'z',.25]);g.add(mesh(G.box,0xdee2e6,{p:[-4,7,-24],r:[0,0,.35],s:[.5,15,.5]}));g.add(mesh(G.box,0xdee2e6,{p:[4,7,-24],r:[0,0,-.35],s:[.5,15,.5]}));
    for(let k=0;k<3;k++)g.add(inked(mesh(G.cone,[0xe03131,0xffffff,0x1c7ed6][k],{p:[16+k*7,3,-16],s:[5,6,5]}),.03))}
  if(L.i===5){for(let a=0;a<8;a++)for(let b=0;b<5;b++)g.add(inked(mesh(G.box,0xe9c75a,{p:[0,.8+b*1.6,-6+a*1.6],s:[1.6,1.55,1.55]}),.03))}
  g.add(sign(L.n,0));land.add(g)}
LMK.forEach(landmark);

/* procedural countryside in 120 m chunks, built as you approach and dropped behind you */
const CH=120,chunks=new Map();
function buildChunk(c){const g=new THREE.Group(),x0=c*CH;
  if(x0<-200)return g;
  const near=L=>LMK.some(l=>Math.abs(x0+L-l.x)<55);
  for(let k=0;k<10;k++){const x=hs(c,k*3+1)*CH,z=-(14+hs(c,k*3+2)*160),h=hs(c,k*3+3);if(near(x)&&z>-60)continue;
    const p=h<.45?tree(.8+h):h<.7?pine(.7+h*.6):h<.8?hay():h<.88?barn():h<.94?windmill(1):tree(1.4);p.position.set(x0+x,0,z);p.rotation.y=h*TAU;g.add(p)}
  /* in front of the flight line: low things that sweep past close to the camera */
  for(let k=0;k<6;k++){const x=hs(c,k+50)*CH,z=7+hs(c,k+60)*26,h=hs(c,k+70);if(near(x))continue;
    const p=h<.4?hay():h<.75?fence(6+h*8):tree(.6+h*.5);p.position.set(x0+x,0,z);g.add(p)}
  for(let k=0;k<3;k++){const x=x0+hs(c,k+90)*CH,y=30+hs(c,k+91)*170,z=-28-hs(c,k+92)*110;const cd=cloud(3+hs(c,k+93)*4);cd.position.set(x,y,z);g.add(cd)}
  const hill=new THREE.Mesh(G.sph,M(hs(c,99)<.5?0x6fbf4f:0x5cae46));hill.scale.set(140+hs(c,98)*120,40+hs(c,97)*50,90);hill.position.set(x0+60,-8,-330-hs(c,96)*120);g.add(hill);
  return g}
function updChunks(x){const c0=Math.floor(x/CH)-2,c1=Math.floor(x/CH)+8;for(const [c,g] of chunks)if(c<c0||c>c1){scene.remove(g);chunks.delete(c)}
  for(let c=c0;c<=c1;c++)if(!chunks.has(c)){const g=buildChunk(c);scene.add(g);chunks.set(c,g)}}

/* farm and launch ramp */
{const f=new THREE.Group();const b=barn();b.position.set(-40,0,-22);f.add(b);const t=tree(1.2);t.position.set(-18,0,-12);f.add(t);const h=hay();h.position.set(-10,0,8);f.add(h);
  const fc=fence(30);fc.position.set(-60,0,9);f.add(fc);const w=windmill(1.2);w.position.set(-75,0,-40);f.add(w);scene.add(f)}
const ramp3=new THREE.Group();scene.add(ramp3);
{ramp3.add(inked(mesh(G.box,0xb07a45,{p:[0,0,0],s:[9,.4,2.4]}),.04));ramp3.add(mesh(G.box,0x1f2430,{p:[0,.25,0],s:[9,.1,.15]}))}
const tower=new THREE.Group();scene.add(tower);for(const dz of[-1.1,1.1])tower.add(inked(mesh(G.box,0x8a5a32,{p:[-.5,3,dz],s:[.4,6,.4]}),.06));

/* ---------- Pip and the rocket (built from the gear preset) ---------- */
const ship=new THREE.Group();scene.add(ship);let flame,scarf;
function buildShip(g){ship.clear();
  const bodyCol=[0xd9a066,0xb9c2cc,0x9aa6b2,0xced4da,0xe9ecef,0xf1f3f5,0xffffff,0xffffff][Math.min(7,g.body[0])]||0xb9c2cc,finCol=[0xd9a066,0xb07a45,0x9aa6b2,0x868e96,0xdee2e6,0xe03131,0x3b5bdb][Math.min(6,g.fins[0])];
  ship.add(inked(mesh(G.box,bodyCol,{p:[0,0,0],s:[1.6,.75,.75]}),.05));
  if(g.body[0]===0){ship.add(mesh(G.box,0xc4934f,{p:[0,.38,0],s:[1.62,.05,.25]}));ship.add(mesh(G.box,0xffffff,{p:[.2,0,.39],s:[.5,.3,.02]}))}
  else{for(const x of[-.6,.6])for(const y of[-.25,.25])ship.add(mesh(G.sph,0x495057,{p:[x,y,.39],s:[.05,.05,.03]}));ship.add(mesh(G.box,0xe03131,{p:[0,0,.385],s:[1.6,.12,.02]}))}
  ship.add(inked(mesh(G.cone,0xe03131,{p:[1.05,0,0],r:[0,0,-Math.PI/2],s:[.75,.55,.75]}),.05));
  const wing=inked(mesh(G.box,finCol,{p:[-.1,-.2,0],s:[.9,.06,2.6+g.fins[0]*.25]}),.08);ship.add(wing);
  ship.add(inked(mesh(G.box,finCol,{p:[-.75,.35,0],r:[0,0,-.5],s:[.5,.5,.06]}),.08));
  if(g.engine){for(let k=0;k<Math.max(1,g.stages);k++){const x=-1.25-k*.95;ship.add(inked(mesh(G.cyl,k&1?0xffd43b:0xe03131,{p:[x,-.05,0],r:[0,0,Math.PI/2],s:[.42,.9,.42]}),.06));ship.add(mesh(G.cyl,0x1f2430,{p:[x+.2,-.05,0],r:[0,0,Math.PI/2],s:[.44,.08,.44]}))}
    const nx=-1.25-(Math.max(1,g.stages)-1)*.95-.55;ship.add(mesh(G.cone,0x495057,{p:[nx,-.05,0],r:[0,0,-Math.PI/2],s:[.45,.3,.45]}));
    flame=new THREE.Mesh(G.cone,new THREE.MeshBasicMaterial({color:0xffa94d,transparent:true,opacity:.9}));flame.rotation.z=Math.PI/2;flame.position.set(nx-.7,-.05,0);flame.scale.set(.42,1.2,.42);ship.add(flame)}
  else flame=null;
  /* Pip */
  const pip=new THREE.Group();pip.position.set(.15,.55,0);
  /* Pip the pig: round pink body and head, snout with nostrils, floppy ears, curly tail, goggles */
  const PK=0xf2899f,PKD=0xd9607c;
  pip.add(inked(mesh(G.sph,PK,{p:[0,.15,0],s:[.42,.36,.34]})));
  pip.add(inked(mesh(G.sph,PK,{p:[.32,.56,0],s:[.27,.26,.26]})));
  pip.add(inked(mesh(G.cyl,0xff7f9c,{p:[.6,.5,0],r:[0,0,Math.PI/2],s:[.24,.14,.2]})));
  for(const z of[-.05,.05])pip.add(mesh(G.sph,0x8c3b52,{p:[.675,.5,z],s:[.025,.045,.03]}));
  for(const z of[-.15,.15]){const e=inked(mesh(G.cone,PKD,{p:[.22,.82,z],r:[z>0?.5:-.5,0,.5],s:[.16,.24,.08]}));pip.add(e)}
  pip.add(inked(mesh(new THREE.TorusGeometry(.08,.025,6,12,Math.PI*1.6),PK,{p:[-.42,.28,0],r:[0,0,.6]})));
  for(const z of[-.17,.17]){pip.add(mesh(G.cyl,0x343a40,{p:[.44,.64,z],r:[Math.PI/2,0,0],s:[.16,.05,.16]}));pip.add(mesh(G.sph,0x9ad1ff,{p:[.45,.64,z*1.12],s:[.06,.06,.03]}))}
  pip.add(mesh(G.box,0x343a40,{p:[.32,.64,0],s:[.3,.05,.54]}));
  pip.add(inked(mesh(new THREE.TorusGeometry(.2,.06,8,16),0xe03131,{p:[.22,.36,0],r:[Math.PI/2,0,0]}),.05));
  scarf=new THREE.Group();scarf.position.set(.05,.38,0);for(let k=0;k<4;k++)scarf.add(mesh(G.box,k&1?0xffffff:0xe03131,{p:[-.18-k*.2,0,0],s:[.2,.08,.12]}));pip.add(scarf);
  ship.add(pip);ship.scale.setScalar(1.15)}

/* ---------- coins (instanced), smoke, speed streaks ---------- */
const NCOIN=260,coinG=new THREE.CylinderGeometry(.55,.55,.14,20);coinG.rotateX(Math.PI/2);
const coinIM=new THREE.InstancedMesh(coinG,new THREE.MeshToonMaterial({color:0xffc928,gradientMap:ramp,emissive:0x664400}),NCOIN);coinIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(coinIM);
const smoke=[],SM=70;for(let i=0;i<SM;i++){const m=new THREE.Mesh(G.ico,new THREE.MeshBasicMaterial({color:0xe9ecef,transparent:true,opacity:0,depthWrite:false}));m.visible=false;scene.add(m);smoke.push({m,t:9})}
let smokeI=0;
const streaks=[],NS=46,stG=new THREE.BoxGeometry(1,.05,.05);for(let i=0;i<NS;i++){const m=new THREE.Mesh(stG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false}));m.visible=false;scene.add(m);streaks.push(m)}

/* ---------- flight state (real game physics) ---------- */
let S,W,K,aimAng=25*Math.PI/180,pitch=0,keyP=0,btnP=0,shake=0,lastCoins=0,best=0,ended=0;
function reset(){K=statsOf(PRE[preset],{});S=newRun(K);S.act=1;S.noFall=true;S.cur=1;S.mode='story';S.a1free=true;holding=false;
  W=makeValley(31*7+7);W.obs=[];W.k=1;buildShip(PRE[preset]);ended=0;$('res').hidden=true;$('aimUI').hidden=false;$('fly').hidden=true;
  for(const s of smoke){s.t=9;s.m.visible=false}for(const m of streaks)m.visible=false;camInit=false;
  document.querySelectorAll('[data-pre]').forEach(b=>b.classList.toggle('on',b.dataset.pre===preset));
  document.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('on',+b.dataset.cam===camMode));
  $('bBoost').hidden=!K.nb;setCtl(ctl)}
/* controls: 'hold' = one touch (hold: engine + climb, let go: glide), 'buttons' = nose up / nose down */
function setCtl(c){ctl=c;document.querySelectorAll('[data-ctl]').forEach(b=>b.classList.toggle('on',b.dataset.ctl===ctl));const fl=S&&S.st==='fly'&&!S.end;
  $('bUp').hidden=$('bDn').hidden=ctl==='hold';$('holdHint').hidden=!(ctl==='hold'&&fl&&S.t<4);$('hFuelC').hidden=!K.nst;document.body.classList.toggle('holdOn',ctl==='hold')}
function doLaunch(){if(S.st!=='aim')return;launch(S,aimAng);$('aimUI').hidden=true;$('fly').hidden=false;setCtl(ctl)}
function boost(){if(S&&S.st==='fly'&&!S.end&&useBoost(S)){shake=.35;$('bBoost').textContent='BOOST ×'+S.boosts;if(!S.boosts)$('bBoost').hidden=true}}

/* ---------- input ---------- */
addEventListener('keydown',e=>{const k=e.key;if(e.repeat)return;if(k===' '||k==='Enter'){if(S.st==='aim')doLaunch();else if(ended)reset();else if(ctl==='hold')holding=true}else if(ctl==='hold'&&(k==='ArrowUp'||k==='w'||k==='W'))holding=true;else if(k==='ArrowUp'||k==='w'||k==='W')keyP=1;else if(k==='ArrowDown'||k==='s'||k==='S')keyP=-1;else if(k==='b'||k==='B')boost();else if(k==='c'||k==='C'){camMode=(camMode+1)%3;reset2cam()}});
addEventListener('keyup',e=>{const k=e.key;if(k===' '||k==='Enter'||k==='ArrowUp'||k==='w'||k==='W')holding=false;if((k==='ArrowUp'||k==='w'||k==='W')&&keyP>0||(k==='ArrowDown'||k==='s'||k==='S')&&keyP<0)keyP=0});
function hold(id,v){const b=$(id);const on=e=>{e.preventDefault();btnP=v;b.classList.add('down')},off=()=>{if(btnP===v)btnP=0;b.classList.remove('down')};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off)}
hold('bUp',1);hold('bDn',-1);
cv.addEventListener('pointerdown',e=>{if(ctl==='hold'&&S.st==='fly'&&!S.end){e.preventDefault();holding=true}});
for(const ev of['pointerup','pointercancel','pointerleave'])cv.addEventListener(ev,()=>{holding=false});
document.querySelectorAll('[data-ctl]').forEach(b=>b.onclick=()=>setCtl(b.dataset.ctl));
$('aUp').onclick=()=>{aimAng=Math.min(80,Math.round(aimAng*180/Math.PI)+5)*Math.PI/180};$('aDn').onclick=()=>{aimAng=Math.max(5,Math.round(aimAng*180/Math.PI)-5)*Math.PI/180};
$('bLaunch').onclick=doLaunch;$('bAgain').onclick=reset;$('bBoost').onclick=boost;
document.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>{preset=b.dataset.pre;reset()});
function reset2cam(){camInit=false;document.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('on',+b.dataset.cam===camMode))}
document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>{camMode=+b.dataset.cam;reset2cam()});

/* ---------- per-frame ---------- */
const v3=new THREE.Vector3(),camPos=new THREE.Vector3(),camLook=new THREE.Vector3(),camOffP=new THREE.Vector3(),camOffL=new THREE.Vector3(),mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),qs=new THREE.Vector3(1,1,1);let camInit=false;
const wrapA=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a},GLIDE=-7*Math.PI/180;
function step(dt){if(S.st!=='fly'||S.end)return;const n=Math.min(240,Math.max(1,Math.round(dt*120))),h=1/120,ev=[];
  for(let i=0;i<n&&!S.end;i++){ev.length=0;
    /* hold: engine on and nose up (keep holding to loop); let go: engine off, nose eases to a gentle glide */
    let inp;if(ctl==='hold'){pitch=holding?2.6:cl(wrapA(GLIDE-S.th)*3,-1.6,1.6);inp={pitch,thr:holding}}else{pitch=keyP||btnP;inp={pitch}}
    flyStep(S,inp,h,W,ev);stepWorld(W,h);
    for(const e of ev){if(e[0]==='skip'){shake=.5;toast('Belly bounce!')}else if(e[0]==='stage'){toast('Stage dropped')}else if(e[0]==='loop'){toast(S.loops>1?`Loop ×${S.loops}!`:'Loop-de-loop!')}}}
  if(K.nst){let f=0;for(const v of S.stages)f+=v;$('hFuel').style.width=(100*f/(K.fuel*K.nst)).toFixed(1)+'%'}
  if(S.t>4&&!$('holdHint').hidden)$('holdHint').hidden=true;
  if(S.end&&!ended){ended=performance.now();best=Math.max(best,S.dist);setTimeout(()=>{$('rDist').textContent=fmt(S.dist*FT)+' ft';$('rInfo').textContent=`Top speed ${fmt(S.maxV*MPH)} mph · height ${fmt(S.maxAlt*FT)} ft · ${fmt(S.air)} s · ${S.coins} coins`;$('rBest').textContent='Best '+fmt(best*FT)+' ft';$('res').hidden=false;$('fly').hidden=true},900)}}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;toastT=1.4}

function frame(dt,t){
  step(dt);
  const sp=Math.hypot(S.vx,S.vy),aim=S.st==='aim';
  /* ship pose: the game's 2D state on the z = 0 plane */
  const th=aim?aimAng:S.th;
  if(aim){ship.position.set(-.4+Math.cos(aimAng)*1,6+.7,0)}else ship.position.set(S.x,Math.max(.45,S.y+.2),0);
  ship.rotation.set(0,0,th);ship.rotation.x=aim?0:cl(-pitch*.12,-.3,.3);
  ramp3.position.set(-.4,6,0);ramp3.rotation.z=aimAng;ramp3.visible=true;
  if(flame){const on=S.thrusting&&!S.end;flame.visible=on;if(on)flame.scale.set(.42,1+Math.random()*.8,.42)}
  if(scarf)scarf.rotation.z=Math.sin(t*18)*.25*cl(sp/40,0,1);
  shadow.position.x=ship.position.x;const sh=cl(1-ship.position.y/60,.15,1);shadow.scale.setScalar(.6+(1-sh)*2.5);shadow.material.opacity=.3*sh;
  /* smoke puffs behind the nozzle while burning */
  if(S.thrusting&&!S.end){for(let k=0;k<2;k++){const s=smoke[smokeI=(smokeI+1)%SM];const back=-2.6-(PRE[preset].stages-1)*1.1;s.m.position.set(S.x+Math.cos(th)*back+(Math.random()-.5)*.4,S.y+Math.sin(th)*back+(Math.random()-.5)*.4,(Math.random()-.5)*.6);s.t=0;s.m.visible=true}}
  for(const s of smoke){if(s.t>=9)continue;s.t+=dt;const k=s.t/1.6;if(k>=1){s.t=9;s.m.visible=false;continue}s.m.scale.setScalar(.3+k*1.3);s.m.material.opacity=.7*(1-k)*(1-k)*cl((s.m.position.distanceTo(cam.position)-3)/7,0,1);s.m.position.y+=dt*.6}
  /* coins near Pip */
  let ci=0;const r=Math.max(160,sp*4);
  for(const c of W.coins){if(c.got||c.x<S.x-40||c.x>S.x+r)continue;q.setFromAxisAngle(v3.set(0,1,0),t*3+c.x*.3);mtx.compose(v3.set(c.x,c.y,0),q,qs);coinIM.setMatrixAt(ci++,mtx);if(ci>=NCOIN)break}
  coinIM.count=ci;coinIM.instanceMatrix.needsUpdate=true;
  /* camera */
  const u=sp>2?v3.set(S.vx/sp,S.vy/sp,0):v3.set(Math.cos(th),Math.sin(th),0),P=ship.position;
  let tp,tl,fov=60;
  if(aim){tp=new THREE.Vector3(-14,10,16);tl=new THREE.Vector3(6,6,0)}
  else if(camMode===0){tp=new THREE.Vector3(P.x-7-u.x*2.5,P.y+2.4-u.y*2.5,7.5);tl=new THREE.Vector3(P.x+9*Math.max(.4,u.x),P.y+u.y*5+.6,-1)}
  else if(camMode===1){tp=new THREE.Vector3(P.x-u.x*10,P.y-u.y*10+2.6,1.8);tl=new THREE.Vector3(P.x+u.x*14,P.y+u.y*14+.8,0)}
  else{tp=new THREE.Vector3(P.x+3,P.y+4,15+sp*.05);tl=new THREE.Vector3(P.x+5,P.y+.5,0)}
  if(!aim)fov=60+Math.min(28,sp*.16);
  tp.y=Math.max(1.3,tp.y);
  /* smooth the camera's offset from Pip, not its position, so it never falls behind at speed */
  const k=camInit?Math.min(1,dt*(aim?3:4)):1;camOffP.lerp(tp.sub(P),k);camOffL.lerp(tl.sub(P),k);camPos.copy(P).add(camOffP);camLook.copy(P).add(camOffL);camPos.y=Math.max(1.3,camPos.y);camInit=true;
  cam.position.copy(camPos);if(shake>0){shake=Math.max(0,shake-dt);cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake}
  cam.lookAt(camLook);cam.fov+=(fov-cam.fov)*Math.min(1,dt*3);cam.updateProjectionMatrix();
  /* speed streaks: fixed in the air ahead of Pip, the camera flies through them */
  const a=cl((sp-8)/40,0,1);
  for(const m of streaks){if(!m.visible||m.position.x<cam.position.x-4||Math.abs(m.position.y-P.y)>30){if(a<=0){m.visible=false;continue}
      m.position.set(P.x+u.x*(25+Math.random()*70)+(Math.random()-.5)*8,P.y+u.y*(25+Math.random()*60)+(Math.random()-.5)*16,(Math.random()-.5)*22);if(m.position.y<.5)m.position.y=.5+Math.random()*4;m.visible=true}
    m.scale.x=Math.max(.5,sp*.08);m.rotation.z=Math.atan2(u.y,u.x);m.material.opacity=.55*a}
  /* scenery around the camera */
  const gx=Math.round(cam.position.x/TILE)*TILE;ground.position.x=gx;lane.position.x=gx;sky.position.x=cam.position.x*.97;updChunks(Math.max(P.x,cam.position.x));
  for(const [o,ax,s] of spinners){if(ax==='z')o.rotation.z+=dt*s*3;else o.position.y=.35+Math.sin(t*2+s)*.08}
  /* sky gets a little deeper with height */
  /* HUD */
  if(!aim){$('hD').textContent=fmt(Math.max(0,S.x)*FT);$('hA').textContent=fmt(Math.max(0,S.y)*FT);$('hS').textContent=fmt(sp*MPH);$('hC').textContent=S.coins;
    const nx=LMK.find(l=>l.x>S.x);$('hN').textContent=nx?`${fmt((nx.x-S.x)*FT)} ft to ${nx.n}`:'Past every landmark!'}
  else $('aA').textContent=Math.round(aimAng*180/Math.PI)+'°';
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').hidden=true}
  R.render(scene,cam)}

/* frame loop; pauses when hidden (prototype only: the real game uses the YouTube pause events) */
let last=0,fpsA=0,fpsN=0;
function loop(ts){requestAnimationFrame(loop);const t=ts/1000,dt=last?Math.min(.05,t-last):1/60;last=t;
  fpsA+=dt;fpsN++;if(fpsA>1){$('fps').textContent=Math.round(fpsN/fpsA)+' fps';fpsA=fpsN=0}
  try{frame(dt,t)}catch(e){$('fps').textContent='error: '+e.message;throw e}}
reset();requestAnimationFrame(loop);
window.__3d={get S(){return S},cam,R};
})();
