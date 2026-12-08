/* When Pigs Fly — 3D test (prototype): the vertical climb, from the farm to space.
   The flight is the game's real climb physics from src/phys.js (lift/drag with thinning air, rocket stages, jet stream,
   obstacles, coins, fuel, hull); this file only adds the 3D look, camera, controls and effects.
   Gameplay stays on one flight plane (z = 0); everything else is scenery.
   Rendering: a backdrop pass (sky, stars, curved Earth, Moon) with its own depth range, then the near scene,
   then our own post-processing (bloom, colour grading, vignette, speed fringes) on Medium and up. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),cl=(v,a,b)=>v<a?a:v>b?b:v,TAU=Math.PI*2,lerp=(a,b,k)=>a+(b-a)*k,rnd=(a,b)=>a+Math.random()*(b-a),sstep=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const FT=3.28084,MPH=2.23694,fmt=n=>Math.round(n).toLocaleString('en-US');
const hs=(a,b)=>{let h=(a|0)*374761393+(b|0)*668265263;h=(h^(h>>>13))*1274126177;return((h^(h>>>16))>>>0)/4294967296};

/* ---------- options (saved in this browser) ---------- */
const OPT=Object.assign({q:'auto',fx:true,shake:true,fps:false,snd:true,post:true,ctl:'hold',pre:'barrel',cam:0},(()=>{try{return JSON.parse(localStorage.getItem('pf3dv')||'{}')}catch(e){return{}}})());
const saveOpt=()=>{try{localStorage.setItem('pf3dv',JSON.stringify(OPT))}catch(e){}};
try{const h=location.hash;if(/auto/i.test(h))OPT.ctl='auto';if(/hold/i.test(h))OPT.ctl='hold';for(const k of['box','barrel','tanker','silo','moon'])if(new RegExp(k).test(h))OPT.pre=k;
  if(/chase/.test(h))OPT.cam=0;if(/rocketcam/.test(h))OPT.cam=1;if(/side/.test(h))OPT.cam=2;const m=/q([0-3])/.exec(h);if(m)OPT.q=m[1];if(/fps/.test(h))OPT.fps=true;if(/nopost/.test(h))OPT.post=false}catch(e){}
/* quality tiers */
const QT=[
  {n:'Low',dpr:1,aa:false,dens:.45,ink:false,part:.4,str:14,glow:false,shadow:false,post:0,deck:90,earth:48,stars:600},
  {n:'Medium',dpr:1.5,aa:false,dens:.7,ink:false,part:.7,str:26,glow:false,shadow:false,post:1,deck:150,earth:64,stars:1200},
  {n:'High',dpr:2,aa:true,dens:1,ink:true,part:1,str:44,glow:true,shadow:false,post:2,deck:220,earth:96,stars:2200},
  {n:'Ultra',dpr:3,aa:true,dens:1.35,ink:true,part:1.4,str:70,glow:true,shadow:true,post:2,deck:300,earth:128,stars:3500}];
let qi=OPT.q==='auto'?2:+OPT.q,Q=QT[qi];

/* ---------- test loadouts (game gear format; later replaced by frames + mounts) ---------- */
const MAXRS={aero:10,fuel:10,thrust:10,hull:8,launch:10,magnet:6,cash:10,boost:6};
const PRE={
  box:{g:{stages:1,launcher:[0,0],body:[0,0],engine:[0,0],fins:[0,0],boost:null},rs:{},n:'Cardboard Box'},
  barrel:{g:{stages:2,launcher:[4,2],body:[3,2],engine:[3,2],fins:[2,2],boost:[1,1]},rs:{},n:'Feed Barrel'},
  tanker:{g:{stages:3,launcher:[6,3],body:[5,3],engine:[5,3],fins:[4,3],boost:[3,2]},rs:{},n:'Milk Tanker'},
  silo:{g:{stages:4,launcher:[7,3],body:[7,3],engine:[7,3],fins:[5,3],boost:[4,3]},rs:{},n:'Silo Capsule'},
  moon:{g:{stages:4,launcher:[7,3],body:[7,3],engine:[7,3],fins:[5,3],boost:[4,3]},rs:MAXRS,n:'Moon Rocket'}};
/* the climb, our own chapters */
const CHAP=[['Treetops',25,'Pip clears the barn roof. The cows look up.'],['Kite Festival',150,'Kites everywhere. Mind the strings!'],['Geese Crossing',350,'A V of geese honks at Pip.'],
  ['Cloud Deck',600,'Into the white...'],['Balloon Fiesta',1100,'Hot-air balloons drift in the sunshine.'],['Storm Top',2500,'Thunder rumbles below. Keep climbing!'],
  ['Jet Stream',4000,'Wind rushes sideways at jet speed.'],['Airliner Lane',7000,'A kid waves from a window.'],['Stratosphere',13000,'The sky turns dark blue. It gets very quiet.'],
  ['Aurora',20000,'Green curtains of light ripple overhead.'],['Satellite Belt',26000,'Satellites drift by. Pip waves.'],['SPACE',30000,'Pigs CAN fly!']];

/* ---------- renderer, scenes, cameras ---------- */
const cv=$('c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:Q.aa,powerPreference:'high-performance'}),builtAA=Q.aa,GL2=R.capabilities.isWebGL2;
R.autoClear=false;
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0xcdeeff,140,1200);
const bg=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(62,1,.3,9000),bgCam=new THREE.PerspectiveCamera(62,1,60,1200000);
const SUNDIR=new THREE.Vector3(-.45,.72,-.53).normalize();
scene.add(new THREE.HemisphereLight(0xffffff,0xd8e8c8,.55));
const sun=new THREE.DirectionalLight(0xfff4dd,.62);sun.position.copy(SUNDIR).multiplyScalar(100);scene.add(sun);scene.add(sun.target);
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:240});sun.shadow.bias=-.002;
const glow=new THREE.PointLight(0xff9a3c,0,14,2);scene.add(glow);
const bolt=new THREE.PointLight(0xdfe8ff,0,900,1.5);scene.add(bolt);
bg.add(new THREE.AmbientLight(0xffffff,.22));const bgSun=new THREE.DirectionalLight(0xffffff,.78);bgSun.position.copy(SUNDIR);bg.add(bgSun);
const fx2=$('fx2').getContext('2d');
function resize(){const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(Q.dpr,devicePixelRatio||1));R.setSize(w,h,false);cam.aspect=bgCam.aspect=w/h;cam.updateProjectionMatrix();bgCam.updateProjectionMatrix();
  const f=$('fx2'),d=Math.min(2,devicePixelRatio||1);f.width=w*d;f.height=h*d;fx2.setTransform(d,0,0,d,0,0);sizePost()}
addEventListener('resize',resize);

/* ---------- materials: toon ramp + rim light, black outline shell ---------- */
const ramp=(()=>{const d=new Uint8Array([95,95,95,255,180,180,180,255,255,255,255,255]);const t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t})();
const RIM={value:new THREE.Color(.75,.85,1)},RIMK={value:.35};
function rimify(m,k){m.onBeforeCompile=s=>{s.uniforms.rimC=RIM;s.uniforms.rimK=k!=null?{value:k}:RIMK;
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 rimC;uniform float rimK;').replace('#include <dithering_fragment>','float rimF=pow(1.0-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.0,1.0),3.0);gl_FragColor.rgb+=rimC*rimF*rimK;\n#include <dithering_fragment>')};return m}
const VC=rimify(new THREE.MeshToonMaterial({vertexColors:true,gradientMap:ramp}));
const INK=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uT:{value:.0055}},
  vertexShader:'uniform float uT;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vec3 n=normalize(normalMatrix*normal);float d=-mv.z;mv.xyz+=n*d*uT*clamp(90.0/d,0.0,1.0);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'void main(){gl_FragColor=vec4(0.12,0.14,0.19,1.0);}'});
const MC={};const M=c=>MC[c]||(MC[c]=rimify(new THREE.MeshToonMaterial({color:c,gradientMap:ramp})));

/* ---------- geometry merging ---------- */
const G={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,14),cyl6:new THREE.CylinderGeometry(.5,.5,1,6),cone:new THREE.ConeGeometry(.5,1,12),
  ico:new THREE.IcosahedronGeometry(1,0),sph:new THREE.SphereGeometry(1,16,12),sphL:new THREE.SphereGeometry(1,8,6),prism:new THREE.CylinderGeometry(.5,.5,1,3),
  torus:new THREE.TorusGeometry(.2,.06,8,16),tail:new THREE.TorusGeometry(.08,.025,6,12,Math.PI*1.6),ring:new THREE.TorusGeometry(1,.06,6,28)};
const NI=new Map(),ni=g=>{let r=NI.get(g);if(!r){r=g.index?g.toNonIndexed():g;NI.set(g,r)}return r};
const _p=new THREE.Vector3(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_s=new THREE.Vector3(),_c=new THREE.Color(),_v=new THREE.Vector3(),_n3=new THREE.Matrix3();
class Bld{constructor(){this.solid=[];this.ink=[];this.base=null}
  at(x,y,z,ry,sc){_p.set(x,y,z);_q.setFromEuler(_e.set(0,ry||0,0));_s.setScalar(sc||1);this.base=new THREE.Matrix4().compose(_p,_q,_s);return this}
  add(g,col,p,r,s,ink){_p.set(...(p||[0,0,0]));_q.setFromEuler(_e.set(...(r||[0,0,0])));if(typeof s==='number')_s.setScalar(s);else _s.set(...(s||[1,1,1]));const m=new THREE.Matrix4().compose(_p,_q,_s);if(this.base)m.premultiply(this.base);
    const e={g:ni(g),m,c:col};this.solid.push(e);if(ink)this.ink.push(e);return this}}
function bake(list){let n=0;for(const e of list)n+=e.g.attributes.position.count;if(!n)return null;
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
  for(const e of list){const pa=e.g.attributes.position,na=e.g.attributes.normal;_n3.getNormalMatrix(e.m);_c.setHex(e.c);
    for(let i=0;i<pa.count;i++,o++){_v.fromBufferAttribute(pa,i).applyMatrix4(e.m);P[o*3]=_v.x;P[o*3+1]=_v.y;P[o*3+2]=_v.z;
      _v.fromBufferAttribute(na,i).applyMatrix3(_n3).normalize();N[o*3]=_v.x;N[o*3+1]=_v.y;N[o*3+2]=_v.z;C[o*3]=_c.r;C[o*3+1]=_c.g;C[o*3+2]=_c.b}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.computeBoundingSphere();return g}
const SHARED=new Set(Object.values(G));
function toGroup(b,mat,ink){const gr=new THREE.Group(),gs=bake(b.solid);if(gs)gr.add(new THREE.Mesh(gs,mat||VC));if(ink!==false){const gi=bake(b.ink);if(gi)gr.add(new THREE.Mesh(gi,INK))}return gr}
function disposeGroup(g){g.traverse(o=>{if(o.isMesh&&o.geometry&&!SHARED.has(o.geometry)&&!o.userData.keepGeo)o.geometry.dispose()})}

/* ---------- prop recipes ---------- */
const P_={
  tree(b,s,ink){b.add(G.cyl6,0x8a5a32,[0,1.2*s,0],0,[.45*s,2.4*s,.45*s],ink);b.add(G.ico,0x4fa93c,[0,3.4*s,0],0,[1.9*s,1.7*s,1.9*s],ink);b.add(G.ico,0x5cb847,[.6*s,3.9*s,.3*s],0,[1.1*s,1*s,1.1*s])},
  pine(b,s,ink){b.add(G.cyl6,0x7a4d2a,[0,.6*s,0],0,[.35*s,1.2*s,.35*s]);b.add(G.cone,0x2f8a4a,[0,3*s,0],0,[2.4*s,4.4*s,2.4*s],ink)},
  barn(b,ink){b.add(G.box,0xc0392b,[0,3,0],0,[9,6,7],ink);b.add(G.prism,0x7f2a22,[0,7.4,0],[Math.PI/2,0,Math.PI/2],[8.6,9.6,4.6],ink);
    b.add(G.box,0xffffff,[0,2.2,3.52],0,[3.6,4.2,.1]);b.add(G.box,0x7f2a22,[0,2.2,3.56],0,[3,3.6,.1]);b.add(G.box,0xffffff,[0,2.2,3.6],[0,0,.8],[4.6,.25,.05]);b.add(G.box,0xffffff,[0,2.2,3.6],[0,0,-.8],[4.6,.25,.05]);
    b.add(G.cyl,0xb8c2cc,[-7.5,5.5,0],0,[4,11,4],ink);b.add(G.sph,0x8e99a5,[-7.5,11,0],0,[2,1.6,2],ink)},
  hay(b,ink){b.add(G.cyl,0xe9c75a,[0,.8,0],[Math.PI/2,0,0],[1.6,1.6,1.6],ink);b.add(G.cyl,0xd4ae45,[0,.8,0],[Math.PI/2,0,0],[1.62,.12,1.62])},
  fence(b,len){const n=Math.max(2,Math.round(len/3));for(let i=0;i<=n;i++)b.add(G.box,0xc98f55,[i*len/n,.6,0],0,[.18,1.2,.18]);b.add(G.box,0xd9a066,[len/2,.95,0],0,[len,.12,.08]);b.add(G.box,0xd9a066,[len/2,.5,0],0,[len,.12,.08])},
  cow(b,ink){b.add(G.box,0xffffff,[0,1.1,0],0,[2,1,.9],ink);b.add(G.box,0x343a40,[.3,1.25,.46],0,[.7,.5,.02]);b.add(G.box,0xffffff,[1.15,1.4,0],0,[.6,.55,.55],ink);b.add(G.box,0xf6a8b8,[1.48,1.28,0],0,[.12,.3,.45]);
    for(const x of[-.7,.7])for(const z of[-.3,.3])b.add(G.box,0xffffff,[x,.35,z],0,[.22,.7,.22])},
  windmillBase(b,s,ink){b.add(G.cyl6,0xe9dcc2,[0,6*s,0],0,[3.4*s,12*s,3.4*s],ink);b.add(G.cone,0x8a5a32,[0,13.4*s,0],0,[4.2*s,3*s,4.2*s],ink);b.add(G.box,0x5c3d23,[0,3*s,1.72*s],0,[1*s,1.8*s,.1*s])}};
const spinners=[];
function sails(s){const hub=new THREE.Group();for(let k=0;k<4;k++){const a=new THREE.Group();a.rotation.z=k*Math.PI/2;const m=new THREE.Mesh(G.box,M(0xf4efe4));m.position.set(0,3*s,0);m.scale.set(1.1*s,6*s,.15*s);a.add(m);hub.add(a)}spinners.push([hub,'z',.6]);return hub}

/* ---------- the farm below: ground, fields, props around the launch tower ---------- */
const TILE=96;
const groundTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
  const C=[['#5cb847','#67c44f'],['#e3bd4a','#efcd63'],['#4aa842','#3f9a3a'],['#8fd25e','#9ddc6a'],['#6fbf4f','#79c957']];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const k=C[(hs(i,j*7+3)*C.length)|0],x0=i*128,y0=j*128,dir=hs(i+9,j)<.5;
    for(let s=0;s<16;s++){g.fillStyle=k[s&1];if(dir)g.fillRect(x0+s*8,y0,8,128);else g.fillRect(x0,y0+s*8,128,8)}
    g.strokeStyle='rgba(60,80,30,.55)';g.lineWidth=3;g.strokeRect(x0+1.5,y0+1.5,125,125)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());return t})();
const GW=TILE*260;groundTex.repeat.set(GW/TILE,GW/TILE);
const farmG=new THREE.Group();scene.add(farmG);
/* the patchwork fields reach ~12 km each way and fade into the round Earth higher up */
const ground=new THREE.Mesh(new THREE.PlaneGeometry(GW,GW),rimify(new THREE.MeshToonMaterial({map:groundTex,gradientMap:ramp,transparent:true}),0));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
function buildFarm(){for(const ch of[...farmG.children]){farmG.remove(ch);disposeGroup(ch)}for(let i=spinners.length-1;i>=0;i--)if(spinners[i][3]==='farm')spinners.splice(i,1);
  const b=new Bld(),ink=Q.ink,D=Q.dens;
  P_.barn(b.at(-34,0,-26,0,1),true);P_.tree(b.at(-16,0,-14,0,1),1.2,true);P_.hay(b.at(10,0,9,0,1),true);P_.hay(b.at(13,0,6,1,1),true);P_.fence(b.at(-46,0,10,0,1),36);P_.windmillBase(b.at(36,0,-40,0,1),1.3,true);
  for(let k=0;k<4;k++)P_.cow(b.at(-20+k*5,0,-4-hs(k,3)*6,hs(k,4)*6,1),true);
  /* the vertical launch tower */
  b.base=null;for(const dx of[-1.3,1.3])for(const dz of[-1.3,1.3])b.add(G.box,0x8a5a32,[dx,3,dz],0,[.35,6,.35],true);
  for(const y of[1.5,3.5,5.5]){b.add(G.box,0xa0693a,[0,y,1.3],0,[2.9,.22,.22]);b.add(G.box,0xa0693a,[0,y,-1.3],0,[2.9,.22,.22])}
  b.add(G.box,0xb07a45,[0,6.1,0],0,[3.2,.3,3.2],true);
  /* countryside around: trees, barns, windmills, hay, cows */
  for(let k=0;k<Math.round(180*D);k++){const a=hs(k,11)*TAU,r=40+Math.pow(hs(k,12),.7)*900,x=Math.cos(a)*r,z=Math.sin(a)*r*.6-60,h=hs(k,13);if(Math.abs(x)<12&&Math.abs(z)<12)continue;b.at(x,0,z,h*TAU,1);
    if(h<.5)P_.tree(b,.8+h,ink);else if(h<.72)P_.pine(b,.7+h*.6,ink);else if(h<.84)P_.hay(b,ink);else if(h<.92)P_.barn(b,ink);else if(h<.97)P_.windmillBase(b,1,ink);else P_.cow(b,ink)}
  b.base=null;farmG.add(toGroup(b));
  const s1=sails(1.3);s1.position.set(36,14.3,-40+2.5);farmG.add(s1);spinners[spinners.length-1][3]='farm'}

/* ---------- backdrop: sky dome, stars, Earth, atmosphere, clouds, Moon, aurora ---------- */
const SKYU={uK:{value:0},uSun:{value:SUNDIR.clone()},uStorm:{value:0}};
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(1000000,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:SKYU,
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w*0.99999;}',
  fragmentShader:`uniform float uK;uniform vec3 uSun;uniform float uStorm;varying vec3 vD;
  void main(){float e=vD.y;float k=uK;
    vec3 zen=mix(vec3(.24,.52,.96),vec3(.06,.16,.45),smoothstep(.15,.55,k));zen=mix(zen,vec3(.005,.008,.03),smoothstep(.45,.95,k));
    vec3 hor=mix(vec3(.72,.88,1.0),vec3(.42,.62,.98),smoothstep(.2,.7,k));hor=mix(hor,vec3(.1,.25,.6),smoothstep(.7,1.0,k));
    float dip=-0.03-0.2*k;float t=clamp((e-dip)/(1.0-dip),0.0,1.0);
    vec3 c=mix(hor,zen,pow(t,0.55));
    float band=exp(-pow((e-dip)*28.0,2.0))*smoothstep(.5,1.,k);c+=vec3(.25,.5,1.0)*band*.6;
    float s=max(dot(vD,uSun),0.0);c+=vec3(1.0,.93,.75)*(pow(s,900.0)*4.0+pow(s,60.0)*.35*(1.0-.4*k)+pow(s,8.0)*.12*(1.0-k));
    c=mix(c,vec3(.32,.35,.42),uStorm*.7);
    gl_FragColor=vec4(c,1.0);}`}));
bg.add(skyDome);
let stars;function buildStars(){if(stars){bg.remove(stars);stars.geometry.dispose()}const n=Q.stars,p=new Float32Array(n*3),c=new Float32Array(n*3);
  for(let i=0;i<n;i++){const u=Math.random()*2-1,a=Math.random()*TAU,s=Math.sqrt(1-u*u);p[i*3]=Math.cos(a)*s*900000;p[i*3+1]=u*900000;p[i*3+2]=Math.sin(a)*s*900000;const w=.7+Math.random()*.3,tint=Math.random();c[i*3]=w*(tint<.15?1:.9);c[i*3+1]=w*.95;c[i*3+2]=w*(tint>.85?1:.92)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));
  stars=new THREE.Points(g,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:0,depthWrite:false}));bg.add(stars)}
/* Earth: stylised (radius 250 km) so the curve shows on the way to space; land under the farm */
const ER=250000;
const earthTex=(()=>{const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d');
  const og=g.createLinearGradient(0,0,0,1024);og.addColorStop(0,'#1d5fa8');og.addColorStop(.5,'#2a78c4');og.addColorStop(1,'#1d5fa8');g.fillStyle=og;g.fillRect(0,0,2048,1024);
  const blob=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();for(let k=0;k<28;k++){const a=k/28*TAU,rr=r*(.7+.3*Math.sin(k*1.7+x)+.15*Math.sin(k*3.1+y));g[k?'lineTo':'moveTo'](x+Math.cos(a)*rr,y+Math.sin(a)*rr*.8)}g.closePath();g.fill()};
  /* the home continent sits at u=.25, v=.5 (right under the farm) */
  for(let i=0;i<70;i++){const x=512+(Math.random()-.5)*620,y=512+(Math.random()-.5)*420;blob(x,y,30+Math.random()*90,['#4f9e3e','#5cb847','#6fae4a','#8fbf5a','#b9a86a'][i%5])}
  for(let n=0;n<7;n++){const cx=Math.random()*2048,cy=200+Math.random()*620;if(Math.abs(cx-512)<500)continue;for(let i=0;i<18;i++)blob(cx+(Math.random()-.5)*300,cy+(Math.random()-.5)*200,20+Math.random()*60,['#5a9a46','#a89060','#7fae54'][i%3])}
  g.fillStyle='#e8f1f8';g.fillRect(0,0,2048,40);g.fillRect(0,984,2048,40);
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t})();
const cloudTex=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
  for(let i=0;i<260;i++){const x=Math.random()*1024,y=40+Math.random()*432,r=6+Math.random()*26;const gr=g.createRadialGradient(x,y,0,x,y,r*2);gr.addColorStop(0,'rgba(255,255,255,.85)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.ellipse(x,y,r*2.2,r,0,0,TAU);g.fill()}
  return new THREE.CanvasTexture(c)})();
const earth=new THREE.Group();bg.add(earth);
let earthBall,earthClouds,atmo;function buildEarth(){for(const m of[earthBall,earthClouds,atmo])if(m){earth.remove(m);m.geometry.dispose()}const s=Q.earth;
  earthBall=new THREE.Mesh(new THREE.SphereGeometry(ER,s,s/2),new THREE.MeshLambertMaterial({map:earthTex}));earthBall.rotation.x=-Math.PI/2;
  earthClouds=new THREE.Mesh(new THREE.SphereGeometry(ER*1.003,s,s/2),new THREE.MeshLambertMaterial({map:cloudTex,transparent:true,opacity:.55,depthWrite:false}));earthClouds.rotation.x=-Math.PI/2;
  atmo=new THREE.Mesh(new THREE.SphereGeometry(ER*1.04,s,s/2),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.0);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-abs(dot(vN,vV)),2.5);gl_FragColor=vec4(vec3(.35,.6,1.0)*f*.85,f*.8);}'}));
  earth.add(earthBall,earthClouds,atmo);earth.position.set(0,-ER-2,0)}
/* the Moon, growing as you climb */
const moonTex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.fillStyle='#c9c9c4';g.fillRect(0,0,512,256);
  for(let i=0;i<140;i++){const x=Math.random()*512,y=Math.random()*256,r=2+Math.pow(Math.random(),2)*22;g.fillStyle=`rgba(${120+Math.random()*30|0},${120+Math.random()*30|0},${118+Math.random()*30|0},.6)`;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();g.strokeStyle='rgba(230,230,225,.5)';g.lineWidth=1.5;g.beginPath();g.arc(x-1,y-1,r,Math.PI*.8,Math.PI*1.8);g.stroke()}
  return new THREE.CanvasTexture(c)})();
const moon=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.MeshLambertMaterial({map:moonTex,emissive:0x5a5a5a}));bg.add(moon);
const MOONDIR=new THREE.Vector3(.32,.4,-.86).normalize();
const auroraM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uT:{value:0},uA:{value:0}},
  vertexShader:'varying vec2 vU;uniform float uT;void main(){vU=uv;vec3 p=position;p.z+=sin(p.x*.00012+uT*.3)*9000.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
  fragmentShader:'varying vec2 vU;uniform float uT;uniform float uA;void main(){float w=sin(vU.x*40.0+uT*.8)*.5+.5;float f=pow(1.0-vU.y,1.5)*smoothstep(0.0,.15,vU.y)*(0.5+0.5*w);vec3 c=mix(vec3(.1,1.0,.45),vec3(.65,.3,1.0),vU.y);gl_FragColor=vec4(c*f*uA,f*uA);}'});
const aurora=new THREE.Group();bg.add(aurora);for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(220000,26000,64,1),auroraM);m.position.set((i-1)*60000,30000+i*4000,-90000-i*25000);m.rotation.y=(i-1)*.35;aurora.add(m)}

/* ---------- near sky: cloud deck, storm, jet-stream ribbons, lightning ---------- */
const DECK=[620,1500];
const deckM=rimify(new THREE.MeshToonMaterial({color:0xf4f7fb,emissive:0x5d6776,gradientMap:ramp,transparent:true,opacity:.9,depthWrite:false}),.35);
const NDECK=300,deck=new THREE.InstancedMesh(G.sph,deckM,NDECK);deck.frustumCulled=false;scene.add(deck);
const stormM=rimify(new THREE.MeshToonMaterial({color:0x5c6474,emissive:0x262b36,gradientMap:ramp,transparent:true,opacity:.95,depthWrite:false}),.3);
const NSTORM=120,storm=new THREE.InstancedMesh(G.sph,stormM,NSTORM);storm.frustumCulled=false;scene.add(storm);
const dummy=new THREE.Object3D();
/* puffs on a grid around the flight column, recentred when Pip drifts sideways */
function layoutPuffs(im,n,y0,y1,cell,seed,scale,cx){const per=Math.ceil(Math.sqrt(n));let i=0;const gx=Math.round(cx/cell)*cell;
  for(let a=0;a<per&&i<n;a++)for(let b2=0;b2<per&&i<n;b2++,i++){const ga=a+Math.round(gx/cell),h=hs(ga,b2*13+seed);const x=gx+(a-per/2)*cell+hs(ga,b2+seed)*cell,z=-(b2-per*.22)*cell+hs(b2,ga+seed)*cell,y=y0+h*(y1-y0);
    const s=scale*(.6+hs(b2,ga*3+seed)*.9);dummy.position.set(x,y,z);dummy.rotation.set(0,h*6,0);dummy.scale.set(s*1.6,s*.7,s*1.3);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix)}
  for(;i<im.count;i++){dummy.scale.setScalar(0);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix)}im.instanceMatrix.needsUpdate=true}
let deckX=1e9,stormX=1e9;
const ribbonM=new THREE.MeshBasicMaterial({color:0xe6f6ff,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false});
const NRIB=40,ribbons=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.12,.12),ribbonM,NRIB);ribbons.frustumCulled=false;scene.add(ribbons);const ribP=[];for(let i=0;i<NRIB;i++)ribP.push({x:0,y:-1e9,z:0,l:30,s:1});
const lightning=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:0xf1f6ff}));lightning.visible=false;lightning.frustumCulled=false;scene.add(lightning);let boltT=0,boltNext=2;

/* ---------- Pip and the rocket ---------- */
const ship=new THREE.Group();scene.add(ship);let flame,flameIn,scarf,nozX=-1.8;
const FLM=new THREE.MeshBasicMaterial({color:0xff8a2a,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
const FLM2=new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false});
function buildShip(g){ship.traverse(o=>{if(o.isMesh&&o.geometry&&!SHARED.has(o.geometry))o.geometry.dispose()});ship.clear();const b=new Bld();
  const bodyCol=[0xd9a066,0xb9c2cc,0x9aa6b2,0xced4da,0xe9ecef,0xf1f3f5,0xffffff,0xffffff][Math.min(7,g.body[0])]||0xb9c2cc,finCol=[0xd9a066,0xb07a45,0x9aa6b2,0x868e96,0xdee2e6,0xe03131,0x3b5bdb][Math.min(6,g.fins[0])];
  b.add(G.box,bodyCol,0,0,[1.6,.75,.75],true);
  if(g.body[0]===0){b.add(G.box,0xc4934f,[0,.38,0],0,[1.62,.05,.25]);b.add(G.box,0xffffff,[.2,0,.39],0,[.5,.3,.02]);b.add(G.box,0xe03131,[.2,0,.4],0,[.3,.08,.02])}
  else{for(const x of[-.6,.6])for(const y of[-.25,.25])b.add(G.sph,0x495057,[x,y,.39],0,[.05,.05,.03]);b.add(G.box,0xe03131,[0,0,.385],0,[1.6,.12,.02]);b.add(G.box,0xffd43b,[0,-.1,.386],0,[1.6,.04,.02])}
  b.add(G.cone,0xe03131,[1.05,0,0],[0,0,-Math.PI/2],[.75,.55,.75],true);
  b.add(G.box,finCol,[-.1,-.2,0],0,[.9,.06,2.6+g.fins[0]*.25],true);b.add(G.box,finCol,[-.75,.35,0],[0,0,-.5],[.5,.5,.06],true);
  const ns=Math.max(1,g.stages);
  if(g.engine){for(let k=0;k<ns;k++){const x=-1.25-k*.95;b.add(G.cyl,k&1?0xffd43b:0xe03131,[x,-.05,0],[0,0,Math.PI/2],[.42,.9,.42],true);b.add(G.cyl,0x1f2430,[x+.2,-.05,0],[0,0,Math.PI/2],[.44,.08,.44])}
    nozX=-1.25-(ns-1)*.95-.55;b.add(G.cone,0x495057,[nozX,-.05,0],[0,0,-Math.PI/2],[.45,.3,.45])}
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
  ship.scale.setScalar(1.25)}

/* ---------- obstacles: one cached model per kind (solid + outline), drawn when near ---------- */
const OBM={};
function obsModel(k){if(OBM[k])return OBM[k];const b=new Bld(),I=true;let anim=null;
  switch(k){
    case 'bird':b.add(G.sph,0x6b4a2b,0,0,[.55,.32,.3],I);b.add(G.sph,0x6b4a2b,[.5,.15,0],0,[.22,.2,.2],I);b.add(G.cone,0xff922b,[.75,.13,0],[0,0,-Math.PI/2],[.08,.18,.08]);b.add(G.box,0x5a3d22,[-.1,.05,.45],[.3,0,0],[.35,.04,.7],I);b.add(G.box,0x5a3d22,[-.1,.05,-.45],[-.3,0,0],[.35,.04,.7],I);b.add(G.sph,0x1f2430,[.6,.2,.12],0,.03);break;
    case 'kite':b.add(G.box,0xe03131,0,[0,0,Math.PI/4],[.9,.9,.04],I);b.add(G.box,0xffd43b,[0,0,.03],[0,0,Math.PI/4],[.45,.45,.04]);for(let i=0;i<5;i++)b.add(G.box,[0x3b5bdb,0xffd43b][i&1],[-.2-i*.12,-.8-i*.3,0],[0,0,.4],[.18,.1,.02]);break;
    case 'paperplane':b.add(G.prism,0xffffff,[0,0,0],[Math.PI/2,0,-Math.PI/2],[.5,1.4,.12],I);b.add(G.box,0xf1f3f5,[-.05,.02,0],0,[1.1,.02,.9],I);break;
    case 'duster':b.add(G.cyl,0xffd43b,[0,0,0],[0,0,Math.PI/2],[.35,1.6,.35],I);b.add(G.box,0xffd43b,[.1,.25,0],0,[.45,.05,2.2],I);b.add(G.box,0xffd43b,[.1,-.15,0],0,[.45,.05,2.2],I);b.add(G.box,0xe03131,[-.75,.2,0],0,[.3,.35,.05],I);b.add(G.box,0x1f2430,[.85,0,0],0,[.05,.7,.1]);break;
    case 'plane':b.add(G.cyl,0xf8f9fa,[0,0,0],[0,0,Math.PI/2],[.35,2,.35],I);b.add(G.sph,0xf8f9fa,[1,0,0],0,[.2,.17,.17]);b.add(G.box,0x3b5bdb,[.1,-.05,0],0,[.45,.05,2.4],I);b.add(G.box,0x3b5bdb,[-.85,.3,0],0,[.35,.45,.05],I);b.add(G.box,0x3b5bdb,[-.85,0,0],0,[.25,.04,.8]);b.add(G.box,0x1c7ed6,[.2,.08,.18],0,[1.2,.08,.01]);break;
    case 'heli':b.add(G.sph,0xe03131,[0,0,0],0,[.6,.45,.4],I);b.add(G.sph,0x9ad1ff,[.35,.1,0],0,[.3,.28,.32]);b.add(G.box,0xe03131,[-.9,.05,0],0,[1,.12,.12],I);b.add(G.box,0x343a40,[0,.5,0],0,[.08,.15,.08]);b.add(G.box,0x343a40,[0,.6,0],0,[2.6,.03,.14]);b.add(G.box,0x343a40,[0,.6,0],[0,Math.PI/2,0],[2.6,.03,.14]);break;
    case 'blimp':b.add(G.sph,0xced4da,0,0,[1,.36,.36],I);b.add(G.box,0xe03131,[-.85,.2,0],0,[.25,.25,.03],I);b.add(G.box,0xe03131,[-.85,0,.2],0,[.25,.03,.25]);b.add(G.box,0xe03131,[-.85,0,-.2],0,[.25,.03,.25]);b.add(G.box,0x495057,[.1,-.4,0],0,[.35,.12,.14]);b.add(G.box,0xffd43b,[0,0,.355],0,[.9,.12,.01]);break;
    case 'hotair':{const c=[0xe03131,0xffd43b,0x2f9e44,0x3b5bdb];for(let i=0;i<4;i++)b.add(G.sph,c[i],[0,.35,0],[0,i*Math.PI/4,0],[.62,.75,.62*(.98-i*.01)],i===0);b.add(G.box,0x8a5a32,[0,-.65,0],0,[.25,.18,.25],I);break}
    case 'balloon':b.add(G.sph,0xff4d6d,[0,0,0],0,[.4,.5,.4],I);b.add(G.cone,0xff4d6d,[0,-.5,0],[Math.PI,0,0],[.08,.1,.08]);b.add(G.box,0xdee2e6,[0,-.95,0],0,[.01,.8,.01]);b.add(G.sph,0xffffff,[-.12,.18,.3],0,[.08,.12,.06]);break;
    case 'jet':b.add(G.cyl,0x868e96,[0,0,0],[0,0,Math.PI/2],[.25,2,.25],I);b.add(G.cone,0x868e96,[1.2,0,0],[0,0,-Math.PI/2],[.25,.5,.25],I);b.add(G.prism,0x868e96,[-.1,0,0],[Math.PI/2,0,Math.PI/2],[1.2,.06,2],I);b.add(G.box,0x495057,[-.85,.3,0],0,[.4,.5,.04],I);b.add(G.sph,0x9ad1ff,[.6,.15,0],0,[.3,.1,.1]);break;
    case 'wballoon':b.add(G.sph,0xf8f9fa,[0,.2,0],0,[.7,.8,.7],I);b.add(G.box,0xdee2e6,[0,-.9,0],0,[.01,.5,.01]);b.add(G.box,0xff922b,[0,-1.2,0],0,[.2,.16,.16],I);break;
    case 'ufo':b.add(G.sph,0xadb5bd,0,0,[1,.22,1],I);b.add(G.sph,0x8ce99a,[0,.2,0],0,[.42,.32,.42],I);for(let i=0;i<6;i++){const a=i/6*TAU;b.add(G.sph,0xffd43b,[Math.cos(a)*.8,-.05,Math.sin(a)*.8],0,.07)}anim='spin';break;
    case 'meteor':b.add(G.ico,0x6b5a4a,0,0,[.8,.7,.75],I);b.add(G.ico,0x51443a,[.3,.25,.2],0,.35);b.add(G.ico,0x51443a,[-.25,-.2,.3],0,.3);anim='tumble';break;
    case 'sat':b.add(G.box,0xffd43b,0,0,[.5,.5,.5],I);b.add(G.box,0x1c4f9c,[0,0,.95],0,[.6,.04,1.2],I);b.add(G.box,0x1c4f9c,[0,0,-.95],0,[.6,.04,1.2],I);b.add(G.cyl,0xdee2e6,[.4,0,0],[0,0,Math.PI/2],[.25,.3,.25]);b.add(G.cone,0xdee2e6,[.65,0,0],[0,0,Math.PI/2],[.5,.2,.5]);anim='spin';break;
    case 'rocket':b.add(G.cyl,0xf8f9fa,0,0,[.3,1.6,.3],I);b.add(G.cone,0xe03131,[0,1.05,0],0,[.3,.5,.3],I);for(let i=0;i<3;i++){const a=i/3*TAU;b.add(G.box,0xe03131,[Math.cos(a)*.2,-.65,Math.sin(a)*.2],[0,-a,0],[.3,.35,.03])}break;
    case 'panel':b.add(G.box,0x1c4f9c,0,0,[1.4,.05,.9],I);for(let i=-2;i<=2;i++)b.add(G.box,0xadb5bd,[i*.28,.03,0],0,[.02,.02,.9]);b.add(G.box,0xadb5bd,[0,0,0],0,[.2,.2,.2],I);anim='tumble';break;
    case 'dust':for(let i=0;i<7;i++)b.add(G.sphL,0xc9a87a,[(hs(i,1)-.5)*1.6,(hs(i,2)-.5)*1,(hs(i,3)-.5)*1],0,.45+hs(i,4)*.35);break;
    default:b.add(G.ico,0xadb5bd,0,0,.8,I)}
  const s=bake(b.solid),i=b.ink.length?bake(b.ink):null;return OBM[k]={s,i,anim}}
const DUSTM=new THREE.MeshToonMaterial({vertexColors:true,gradientMap:ramp,transparent:true,opacity:.55,depthWrite:false});
const obsLive=new Map();
function obsMesh(o){const md=obsModel(o.k),g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const m=new THREE.Mesh(md.s,o.k==='dust'?DUSTM:VC);m.userData.keepGeo=1;inner.add(m);if(md.i&&o.k!=='dust'){const k2=new THREE.Mesh(md.i,INK);k2.userData.keepGeo=1;inner.add(k2)}
  const hb=hbOf(o);g.userData.inner=inner;g.userData.anim=md.anim;inner.scale.set(o.r*hb[0]*1.15,o.r*hb[1]*1.15,o.r*Math.max(hb[0],hb[1])*1.15);if(o.k==='bird'||o.k==='balloon'||o.k==='wballoon'||o.k==='hotair'||o.k==='kite')inner.scale.setScalar(o.r*1.05);
  scene.add(g);return g}

/* ---------- particles, streaks, coins, fuel cans ---------- */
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
const PUFF=new Pool(260,G.ico,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false}));
const SPARK=new Pool(200,G.box,new THREE.MeshBasicMaterial({color:0xffffff,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));
const DEB=new Pool(120,G.ico,M(0xffffff));
const pools=[PUFF,SPARK,DEB];
const NSTR=70,STR=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.05,.05),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}),NSTR);
STR.instanceMatrix.setUsage(THREE.DynamicDrawUsage);STR.frustumCulled=false;scene.add(STR);const strP=[];for(let i=0;i<NSTR;i++)strP.push({x:0,y:-1e9,z:0});
const NCOIN=220,coinG=new THREE.CylinderGeometry(.9,.9,.2,18);coinG.rotateX(Math.PI/2);
const coinIM=new THREE.InstancedMesh(coinG,rimify(new THREE.MeshToonMaterial({color:0xffc928,gradientMap:ramp,emissive:0x7a5200}),.6),NCOIN);coinIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);coinIM.frustumCulled=false;scene.add(coinIM);
const fuelG=(()=>{const b=new Bld();b.add(G.box,0xe03131,0,0,[1,1.3,.6]);b.add(G.box,0xffd43b,[0,0,.31],0,[.6,.5,.02]);b.add(G.box,0x343a40,[0,.8,0],0,[.5,.25,.15]);return bake(b.solid)})();
const NFUEL=12,fuelIM=new THREE.InstancedMesh(fuelG,VC,NFUEL);fuelIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);fuelIM.frustumCulled=false;scene.add(fuelIM);
const fxMeshes=[];
function ringFx(x,y,z,r0,r1,life,col,face){const m=new THREE.Mesh(G.ring,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,depthWrite:false}));m.position.set(x,y,z);if(face==='up')m.rotation.x=Math.PI/2;scene.add(m);
  fxMeshes.push({m,t:0,life,up:(o,f)=>{o.m.scale.setScalar(lerp(r0,r1,1-Math.pow(1-f,3)));o.m.material.opacity=.85*(1-f)}})}

/* ---------- audio ---------- */
const AU={ctx:null,master:null,nb:null,
  init(){if(this.ctx)return;try{const A=window.AudioContext||window.webkitAudioContext;this.ctx=new A()}catch(e){return}const c=this.ctx;this.master=c.createGain();this.master.gain.value=OPT.snd?.8:0;this.master.connect(c.destination);
    const len=c.sampleRate*2,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;this.nb=buf;
    const loop=(type,f,q)=>{const s=c.createBufferSource();s.buffer=buf;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q||1;const g=c.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(this.master);s.start();return{f:fl,g}};
    this.eng=loop('lowpass',300,1.5);this.wind=loop('bandpass',600,.8);
    const o=c.createOscillator();o.type='sawtooth';o.frequency.value=55;const og=c.createGain();og.gain.value=0;const of=c.createBiquadFilter();of.type='lowpass';of.frequency.value=400;o.connect(of);of.connect(og);og.connect(this.master);o.start();this.rum={o,g:og}},
  set(thr,sp,rho){if(!this.ctx)return;const t=this.ctx.currentTime;this.eng.g.gain.setTargetAtTime(thr?.55:0,t,.05);this.eng.f.frequency.setTargetAtTime(thr?260+Math.random()*80:200,t,.05);
    this.rum.g.gain.setTargetAtTime(thr?.12:0,t,.06);this.rum.o.frequency.setTargetAtTime(45+Math.min(40,sp*.15),t,.1);
    this.wind.g.gain.setTargetAtTime(Math.min(.5,sp*sp*rho/22000),t,.1);this.wind.f.frequency.setTargetAtTime(300+Math.min(2200,sp*9),t,.1)},
  tone(f,d,type,v,sl,dl){if(!this.ctx)return;const c=this.ctx,t0=c.currentTime+(dl||0),o=c.createOscillator(),g=c.createGain();o.type=type||'square';o.frequency.setValueAtTime(f,t0);if(sl)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*sl),t0+d);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+d);o.connect(g);g.connect(this.master);o.start(t0);o.stop(t0+d+.05)},
  noise(d,f,type,v,dl,q){if(!this.ctx)return;const c=this.ctx,t0=c.currentTime+(dl||0),s=c.createBufferSource();s.buffer=this.nb;const fl=c.createBiquadFilter();fl.type=type||'lowpass';fl.frequency.value=f;fl.Q.value=q||1;const g=c.createGain();
    g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);s.connect(fl);fl.connect(g);g.connect(this.master);s.start(t0);s.stop(t0+d+.05)},
  sfx(k){if(!this.ctx)return;switch(k){
    case 'launch':this.noise(.8,500,'lowpass',.9);this.tone(120,.5,'sine',.5,.4);this.noise(.4,2500,'bandpass',.3,.05);break;
    case 'boost':this.noise(.6,900,'bandpass',.7,0,.7);this.tone(180,.5,'sawtooth',.15,3);break;
    case 'boom':this.noise(1.4,240,'lowpass',1);this.tone(60,.9,'sine',.7,.5);this.noise(.3,4000,'highpass',.3);break;
    case 'coin':this.tone(1250,.06,'square',.06);this.tone(1870,.09,'square',.05,0,.05);break;
    case 'hit':this.noise(.3,900,'lowpass',.8);this.tone(200,.18,'sawtooth',.18,.5);break;
    case 'pop':this.noise(.08,3000,'highpass',.5);this.tone(520,.2,'sine',.2,2.2);break;
    case 'fuel':this.tone(520,.08,'triangle',.15,1.6);this.tone(780,.1,'triangle',.12,0,.07);break;
    case 'stage':this.tone(300,.08,'square',.12,.5);this.noise(.2,2500,'bandpass',.3);break;
    case 'perfect':[660,880,1320].forEach((f,i)=>this.tone(f,.12,'square',.08,0,i*.05));this.noise(.4,1500,'bandpass',.4,0,.7);break;
    case 'whoosh':this.noise(.5,1400,'bandpass',.45,0,.6);break;
    case 'thunder':this.noise(1.6,180,'lowpass',.9);this.noise(.25,1200,'lowpass',.4);break;
    case 'chapter':[523,659,784,1047].forEach((f,i)=>this.tone(f,.16,'square',.06,0,i*.08));break;
    case 'space':[392,523,659,784,1047,1319].forEach((f,i)=>this.tone(f,.35,'triangle',.1,0,i*.12));break}},
  setOn(on){if(this.master)this.master.gain.value=on?.8:0}};

/* ---------- post-processing (own bloom + grading) ---------- */
const PQ=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),PC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),PS=new THREE.Scene();PQ.frustumCulled=false;PS.add(PQ);
const VS='varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const brightM=new THREE.ShaderMaterial({uniforms:{t:{value:null},th:{value:.86}},vertexShader:VS,fragmentShader:'uniform sampler2D t;uniform float th;varying vec2 vU;void main(){vec3 c=texture2D(t,vU).rgb;float l=dot(c,vec3(.299,.587,.114));gl_FragColor=vec4(c*smoothstep(th,th+.12,l),1.0);}',depthTest:false,depthWrite:false});
const blurM=new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2()}},vertexShader:VS,fragmentShader:'uniform sampler2D t;uniform vec2 d;varying vec2 vU;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316;c+=(texture2D(t,vU+d*3.231).rgb+texture2D(t,vU-d*3.231).rgb)*.070;gl_FragColor=vec4(c,1.0);}',depthTest:false,depthWrite:false});
const compM=new THREE.ShaderMaterial({uniforms:{t:{value:null},b1:{value:null},b2:{value:null},k:{value:.42},ca:{value:0},vig:{value:.3},sat:{value:1.08},hurt:{value:0}},vertexShader:VS,depthTest:false,depthWrite:false,
  fragmentShader:`uniform sampler2D t,b1,b2;uniform float k,ca,vig,sat,hurt;varying vec2 vU;
  void main(){vec2 o=(vU-.5)*ca;vec3 c=vec3(texture2D(t,vU+o).r,texture2D(t,vU).g,texture2D(t,vU-o).b);
    c+=(texture2D(b1,vU).rgb*.7+texture2D(b2,vU).rgb*.9)*k;
    float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=(c-.5)*1.06+.5;
    float v=smoothstep(.95,.3,length(vU-.5));c*=mix(1.0,v,vig);
    c=mix(c,c*vec3(1.3,.55,.55),hurt);
    gl_FragColor=vec4(c,1.0);}`});
let rtS,rtA,rtB,rtC,rtD;
function sizePost(){for(const r of[rtS,rtA,rtB,rtC,rtD])if(r)r.dispose();rtS=rtA=rtB=rtC=rtD=null;if(!Q.post)return;const pr=R.getPixelRatio(),w=Math.max(2,innerWidth*pr|0),h=Math.max(2,innerHeight*pr|0);
  rtS=new THREE.WebGLRenderTarget(w,h,{samples:GL2&&Q.aa?4:0});const dv=Q.post>1?2:4,hw=Math.max(2,w/dv|0),hh=Math.max(2,h/dv|0);
  rtA=new THREE.WebGLRenderTarget(hw,hh);rtB=new THREE.WebGLRenderTarget(hw,hh);rtC=new THREE.WebGLRenderTarget(Math.max(2,hw/2|0),Math.max(2,hh/2|0));rtD=new THREE.WebGLRenderTarget(Math.max(2,hw/2|0),Math.max(2,hh/2|0))}
function pass(mat,target){PQ.material=mat;R.setRenderTarget(target);R.render(PS,PC)}
function renderFrame(post,ca,hurtK){bgCam.position.copy(cam.position);bgCam.quaternion.copy(cam.quaternion);if(bgCam.fov!==cam.fov){bgCam.fov=cam.fov;bgCam.updateProjectionMatrix()}
  const usePost=post&&rtS;R.setRenderTarget(usePost?rtS:null);R.clear();R.render(bg,bgCam);R.clearDepth();R.render(scene,cam);
  if(!usePost)return;
  brightM.uniforms.t.value=rtS.texture;pass(brightM,rtA);
  blurM.uniforms.t.value=rtA.texture;blurM.uniforms.d.value.set(1/rtA.width,0);pass(blurM,rtB);blurM.uniforms.t.value=rtB.texture;blurM.uniforms.d.value.set(0,1/rtA.height);pass(blurM,rtA);
  blurM.uniforms.t.value=rtA.texture;blurM.uniforms.d.value.set(2/rtA.width,0);pass(blurM,rtC);blurM.uniforms.t.value=rtC.texture;blurM.uniforms.d.value.set(0,1/rtC.height);pass(blurM,rtD);
  compM.uniforms.t.value=rtS.texture;compM.uniforms.b1.value=rtA.texture;compM.uniforms.b2.value=rtD.texture;compM.uniforms.ca.value=ca;compM.uniforms.hurt.value=hurtK;pass(compM,null)}

/* ---------- flight state ---------- */
let S,W,K,aimAng=88*Math.PI/180,holding=false,drag=null,keyX=0,shake=0,fovKick=0,flashA=0,hurtA=0,best=0,ended=0,sonic=false,rumble=0,camRoll=0,hint=0,chap=0,lastTh=0,turnRate=0,nextArc=0,nextFuel=0,nextHaz=0;
try{best=+(localStorage.getItem('pf3dv_best')||0)||0}catch(e){}
const keyBest=()=>{try{localStorage.setItem('pf3dv_best',String(best))}catch(e){}};
function reset(){const P0=PRE[OPT.pre];K=statsOf(P0.g,P0.rs);S=newRun(K);S.cur=1;S.mode='story';holding=false;drag=null;keyX=0;
  W=makeWorld(31*12+7);W.k=1;buildShip(P0.g);ship.visible=true;ended=0;sonic=false;chap=0;nextArc=.8;nextFuel=6;nextHaz=4;
  for(const p of pools)p.clear();for(const o of fxMeshes){scene.remove(o.m);if(!o.keep)o.m.material.dispose()}fxMeshes.length=0;for(const s of strP)s.y=-1e9;
  for(const g of obsLive.values())scene.remove(g);obsLive.clear();
  $('res').hidden=true;$('aimUI').hidden=false;$('bBoost').hidden=true;$('bDrop').hidden=true;$('hint').hidden=true;$('banner').hidden=true;camInit=false;syncUI();hud()}
function doLaunch(){if(S.st!=='aim')return;AU.init();if(AU.ctx&&AU.ctx.state!=='running')AU.ctx.resume();launch(S,aimAng);$('aimUI').hidden=true;$('bBoost').hidden=!K.nb;$('bBoost').textContent='BOOST ×'+K.nb;
  kick(.6,10,.25);AU.sfx('launch');for(let i=0;i<Math.round(34*Q.part);i++)PUFF.spawn(rnd(-3,3),rnd(5,7),rnd(-3,3),rnd(-9,9),rnd(-3,2),rnd(-9,9),rnd(1,2),.8,rnd(2,3.4),Math.random()<.5?0xf1e3c8:0xffffff,0,1.6);
  for(let i=0;i<Math.round(20*Q.part);i++)SPARK.spawn(0,6,0,rnd(-8,8),rnd(10,30),rnd(-8,8),rnd(.3,.7),.2,.05,0xffd43b,10,1);hint=4.5;setHint()}
function boost(){if(S&&S.st==='fly'&&!S.end&&useBoost(S)){kick(.5,14,.35);AU.sfx('boost');ringFx(S.x,S.y,0,.6,8,.6,0xbfe8ff);for(let i=0;i<Math.round(18*Q.part);i++)SPARK.spawn(S.x,S.y,0,rnd(-14,14),rnd(-14,14),rnd(-14,14),rnd(.3,.6),.25,.05,0x9fe3ff,0,2);
  $('bBoost').textContent='BOOST ×'+S.boosts;if(!S.boosts)$('bBoost').hidden=true}}
function kick(sh,fov,fl){if(OPT.shake)shake=Math.max(shake,sh);if(OPT.fx)fovKick=Math.max(fovKick,fov);flashA=Math.max(flashA,fl||0)}
function setHint(){const e=$('hint');if(hint>0&&S.st==='fly'){e.innerHTML=OPT.ctl==='hold'?'HOLD: engine on · slide to steer<br><small>Let go to coast and save fuel</small>':'Rockets fire on their own<br><small>Drag left / right to steer</small>';e.hidden=false}else e.hidden=true}
/* timing tap: drop an empty stage at the right moment */
function dropStage(){if(!S||S.st!=='fly'||S.end||S.stage>=S.stages.length-1)return;const left=S.stages[S.stage]/K.fuel;
  if(left<=.2){S.stages[S.stage]=0;S.vx*=1.08;S.vy*=1.08;AU.sfx('perfect');toast('PERFECT DROP!');kick(.35,10,.2);ringFx(S.x,S.y,0,.5,6,.5,0x8ce99a);for(let i=0;i<Math.round(20*Q.part);i++)SPARK.spawn(S.x,S.y,0,rnd(-10,10),rnd(-10,10),rnd(-10,10),rnd(.3,.6),.25,.05,0x8ce99a,0,2);S.perf=(S.perf||0)+1}
  else{S.stages[S.stage]=0;toast('Too early!');AU.sfx('stage')}}

/* ---------- input ---------- */
addEventListener('keydown',e=>{const k=e.key;if(e.repeat||!$('opts').hidden)return;
  if(k===' '||k==='Enter'){if(S.st==='aim')doLaunch();else if(ended)reset();else if(OPT.ctl==='hold')holding=true}
  else if(k==='ArrowLeft'||k==='a'||k==='A'){if(S.st==='aim')$('aDn').onclick();else keyX=-1}else if(k==='ArrowRight'||k==='d'||k==='D'){if(S.st==='aim')$('aUp').onclick();else keyX=1}
  else if((k==='ArrowUp'||k==='w'||k==='W')&&OPT.ctl==='hold')holding=true;else if(k==='b'||k==='B')boost();else if(k==='s'||k==='S'||k==='ArrowDown')dropStage();else if(k==='c'||k==='C'){OPT.cam=(OPT.cam+1)%3;saveOpt();syncUI();camInit=false}});
addEventListener('keyup',e=>{const k=e.key;if(k===' '||k==='Enter'||k==='ArrowUp'||k==='w'||k==='W')holding=false;if((k==='ArrowLeft'||k==='a'||k==='A')&&keyX<0||(k==='ArrowRight'||k==='d'||k==='D')&&keyX>0)keyX=0});
cv.addEventListener('pointerdown',e=>{if(S.st!=='fly'||S.end)return;e.preventDefault();AU.init();if(OPT.ctl==='hold')holding=true;drag={x0:e.clientX,x:e.clientX};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(drag)drag.x=e.clientX});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,()=>{holding=false;drag=null});
$('aUp').onclick=()=>{aimAng=Math.max(60*Math.PI/180,aimAng-4*Math.PI/180)};$('aDn').onclick=()=>{aimAng=Math.min(120*Math.PI/180,aimAng+4*Math.PI/180)};
$('bLaunch').onclick=doLaunch;$('bAgain').onclick=reset;$('bBoost').onclick=boost;$('bDrop').addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();dropStage()});
$('bSnd').onclick=()=>{OPT.snd=!OPT.snd;saveOpt();AU.init();AU.setOn(OPT.snd);syncUI()};
$('bOpt').onclick=()=>{$('opts').hidden=false;paused=true;syncUI()};$('bOptClose').onclick=()=>{$('opts').hidden=true;paused=false;last=0};
const segs={oCtl:v=>{OPT.ctl=v},oPre:v=>{OPT.pre=v;reset()},oCam:v=>{OPT.cam=+v;camInit=false},oQ:v=>{OPT.q=v;setQuality(v==='auto'?2:+v)}};
for(const id in segs)$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>{segs[id](b.dataset.v);saveOpt();syncUI()});
document.querySelectorAll('.tg').forEach(b=>b.onclick=()=>{const k=b.dataset.o;OPT[k]=!OPT[k];saveOpt();syncUI()});
function syncUI(){const on=(id,v)=>$(id).querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===String(v)));
  on('oCtl',OPT.ctl);on('oPre',OPT.pre);on('oCam',OPT.cam);on('oQ',OPT.q);document.querySelectorAll('.tg').forEach(b=>b.classList.toggle('on',!!OPT[b.dataset.o]));
  $('oCtlNote').textContent=OPT.ctl==='hold'?'Hold anywhere: engine on. Slide your finger left/right to steer. Let go to coast and save fuel.':'Rockets fire on their own. Drag left/right anywhere to steer.';
  $('oQNote').textContent=(OPT.q==='auto'?`Auto: now ${Q.n}. Steps down if the frame rate drops. `:'')+(Q.aa!==builtAA?'Smoothing (antialiasing) changes after reloading the page. ':'')+(Q.post?'':'Glow effects are off on Low.');
  $('fps').hidden=!OPT.fps;$('bSnd').textContent=OPT.snd?'🔊':'🔇';$('hFuelC').hidden=!(K&&K.nst)}
function setQuality(i){qi=cl(i,0,3);Q=QT[qi];resize();R.shadowMap.enabled=Q.shadow;sun.castShadow=Q.shadow;
  scene.traverse(o=>{if(o.material&&o.material.isMaterial)o.material.needsUpdate=true});buildFarm();buildStars();buildEarth();deck.count=Math.min(NDECK,Q.deck);deckX=stormX=1e9;for(const s of strP)s.y=-1e9;syncUI()}

/* ---------- path spawns (coin arcs, fuel, hazards ahead of Pip; like the game's) ---------- */
const HZ=[[900,[['bird',1,4],['bird',1,4],['kite',1,6],['paperplane',1,6]]],[6000,[['plane',2,9],['heli',2,9],['blimp',2,14],['hotair',0,8]]],[13000,[['jet',3,10],['jet',3,10],['blimp',2,14]]],
  [20000,[['wballoon',1,6],['jet',3,10]]],[26000,[['ufo',2,8],['meteor',3,7],['rocket',3,7]]],[1e9,[['meteor',3,7],['sat',2,8],['panel',2,10]]]];
const HSP={plane:60,jet:90,heli:14,blimp:8,bird:6,kite:2,paperplane:28,wballoon:3,ufo:20,meteor:40,rocket:6,sat:12,panel:6,hotair:3};
function pathSpawns(){if(S.st!=='fly'||S.end||S.apex)return;const sp=Math.hypot(S.vx,S.vy);if(sp<8)return;const ux=S.vx/sp,uy=S.vy/sp,px=-uy,py=ux,R2=Math.random;
  if(S.t>=nextArc){nextArc=S.t+2.5;const ahead=sp*1.3+20,side=(R2()<.5?-1:1)*(2+R2()*14),v=Math.max(3,Math.round(S.y*.0025)),sx=S.x+ux*ahead+px*side,sy=S.y+uy*ahead+py*side,gap=4+sp*.01;
    for(let i=0;i<5;i++)W.coins.push({x:sx+ux*i*gap+px*Math.sin(i/4*Math.PI)*4,y:sy+uy*i*gap+py*Math.sin(i/4*Math.PI)*4,v})}
  if(S.t>=nextFuel&&S.stage<S.stages.length){nextFuel=S.t+10;const ahead=sp*1.6+30,side=(R2()<.5?-1:1)*(10+R2()*25);W.fuel.push({x:S.x+ux*ahead+px*side,y:S.y+uy*ahead+py*side})}
  if(S.y>60&&S.y<40000&&S.t>=nextHaz){nextHaz=S.t+7+R2()*3;const row=HZ.find(r=>S.y<r[0])[1],[k,dmg,r]=row[(R2()*row.length)|0],ahead=sp*2.3+40,side=(R2()-.5)*30;
    W.obs.push(newObs(k,S.x+ux*ahead+px*side,S.y+uy*ahead+py*side,dmg,r,R2()*7,(R2()<.5?-1:1)*(HSP[k]||4)*.5,(R2()*5)|0,1))}}

/* ---------- per-frame ---------- */
const v3=new THREE.Vector3(),camPos=new THREE.Vector3(),camLook=new THREE.Vector3(),camOffP=new THREE.Vector3(),camOffL=new THREE.Vector3(),tp=new THREE.Vector3(),tl=new THREE.Vector3(),upS=new THREE.Vector3(0,1,0),mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),qs=new THREE.Vector3(1,1,1);let camInit=false;
const wrapA=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a},UPA=Math.PI/2;
function step(dt){if(S.st!=='fly'||S.end)return;const n=Math.min(240,Math.max(1,Math.round(dt*120))),h=1/120,ev=[];
  /* steering: slide/drag sets a target heading around straight up; no input = gently back to straight up */
  let tgt=UPA;if(drag)tgt=UPA-cl((drag.x-drag.x0)/110,-1,1)*.95;else if(keyX)tgt=UPA-keyX*.8;
  for(let i=0;i<n&&!S.end;i++){ev.length=0;if(i%30===0)pathSpawns();
    const pitch=cl(wrapA(tgt-S.th)*3,-1,1);const inp=OPT.ctl==='hold'?{pitch,thr:holding}:{pitch};
    flyStep(S,inp,h,W,ev);stepWorld(W,h);
    /* hold mode: once the climb tops out with the engine off, end the flight like the game does */
    if(OPT.ctl==='hold'&&!S.end&&!holding&&S.vy<0&&S.t>1.5&&S.y<S.maxAlt-Math.max(10,S.maxAlt*.06)){S.end='fall';ev.push(['fall'])}
    for(const e of ev)onEv(e)}
  if(S.end&&!ended)finish()}
function finish(){ended=performance.now();const nb=S.maxAlt>best;best=Math.max(best,S.maxAlt);keyBest();AU.set(false,0,1);$('bBoost').hidden=true;$('bDrop').hidden=true;$('hint').hidden=true;
  if(S.end==='boom'){AU.sfx('boom');kick(1,0,.5);for(let i=0;i<Math.round(40*Q.part);i++)DEB.spawn(S.x,S.y,rnd(-1,1),rnd(-15,15),rnd(-5,20),rnd(-15,15),rnd(1.5,3),rnd(.2,.45),.1,[0xe03131,0xffd43b,0x9aa6b2,0xf2899f][i&3],9.8,.2);
    for(let i=0;i<Math.round(30*Q.part);i++)PUFF.spawn(S.x,S.y,0,rnd(-10,10),rnd(-10,10),rnd(-10,10),rnd(1,2),1,rnd(3,6),i&1?0x495057:0xff922b,0,1.5);ship.visible=false}
  const ch=CHAP.filter(c=>S.maxAlt>=c[1]).pop();
  setTimeout(()=>{$('rT').textContent=S.end==='boom'?'KABOOM!':S.space?'SPACE!':S.maxAlt>5000?'Sky high!':'Nice climb!';$('rAlt').textContent=fmt(S.maxAlt*FT)+' ft';
    $('rInfo').textContent=`${ch?'Reached '+ch[0]+' · ':''}top speed ${fmt(S.maxV*MPH)} mph · ${S.coins} coins${S.perf?` · ${S.perf} perfect drop${S.perf>1?'s':''}`:''}`;
    $('rBest').textContent=nb?'NEW BEST!':'Best '+fmt(best*FT)+' ft';$('res').hidden=false},1300)}
function onEv(e){const k=e[0],a=e[1];
  if(k==='coin'){AU.sfx('coin');for(let i=0;i<5;i++)SPARK.spawn(a.x,a.y,0,rnd(-6,6),rnd(-3,8),rnd(-6,6),rnd(.3,.5),.3,.05,0xffd43b,6,1)}
  else if(k==='fuel'){AU.sfx('fuel');toast('+FUEL');ringFx(a.x,a.y,0,.5,4,.4,0xff922b)}
  else if(k==='stage'){AU.sfx('stage');dropMesh()}
  else if(k==='hit'){AU.sfx('hit');kick(.7,0,0);hurtA=.8;for(let i=0;i<Math.round(16*Q.part);i++)DEB.spawn(S.x,S.y,0,rnd(-10,10),rnd(-6,12),rnd(-10,10),rnd(.8,1.6),rnd(.15,.3),.05,[0x9aa6b2,0xe03131,0xffd43b][i%3],9.8,.3);
    for(let i=0;i<10;i++)SPARK.spawn(S.x,S.y,0,rnd(-14,14),rnd(-14,14),rnd(-14,14),.4,.3,.05,0xfff3b0,0,2);toast(S.hp>1?'OUCH!':'One more hit!')}
  else if(k==='balloon'){AU.sfx('pop');toast('POP! +lift');ringFx(a.x,a.y,0,.5,5,.4,0xff4d6d)}
  else if(k==='bounce'){AU.sfx('whoosh');toast('BOING!');kick(.3,6,0)}
  else if(k==='dust'){toast('Dust cloud: slow!')}
  else if(k==='space'){AU.sfx('space');kick(.4,14,.7)}}
function dropMesh(){const m=new THREE.Mesh(G.cyl,M(S.stage&1?0xffd43b:0xe03131));m.scale.set(.52,1.1,.52);const c=Math.cos(S.th),s=Math.sin(S.th);m.position.set(S.x+c*nozX*1.25,S.y+s*nozX*1.25,0);m.rotation.z=S.th+Math.PI/2;scene.add(m);
  fxMeshes.push({m,t:0,life:4,keep:true,vx:S.vx*.5,vy:S.vy*.5-3,vr:rnd(-5,5),up:(o,f,dt)=>{o.vy-=9.8*dt;o.m.position.x+=o.vx*dt;o.m.position.y+=o.vy*dt;o.m.rotation.z+=o.vr*dt;o.m.rotation.x+=o.vr*.5*dt;
    if(Math.random()<.5)PUFF.spawn(o.m.position.x,o.m.position.y,0,rnd(-1,1),rnd(0,1),rnd(-1,1),.8,.3,1.2,0xced4da,0,2)}})}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;e.style.animation='none';void e.offsetWidth;e.style.animation='';toastT=1.4}
function banner(n,line){const e=$('banner');e.innerHTML=`<small>NOW ENTERING</small><b>${n}</b><span>${line}</span>`;e.hidden=false;e.style.animation='none';void e.offsetWidth;e.style.animation='';clearTimeout(banner.t);banner.t=setTimeout(()=>{e.hidden=true},2700)}
function hud(){const sp=Math.hypot(S.vx,S.vy),y=Math.max(0,S.y);$('hA').textContent=fmt(y*FT);$('hS').textContent=fmt(sp*MPH);$('hC').textContent=S.coins;
  const nx=CHAP.find(c=>c[1]>Math.max(S.maxAlt,y));$('hN').textContent=nx?`${fmt((nx[1]-y)*FT)} ft to ${nx[0]}`:'Beyond space!';
  let h='';if(S.hpMax<=8)for(let i=0;i<S.hpMax;i++)h+=i<S.hp?'❤️':'🤍';else h=`❤️ ${S.hp} / ${S.hpMax}`;$('hHp').textContent=h;
  if(K.nst){let f=0;for(const v of S.stages)f+=v;$('hFuel').style.width=(100*f/(K.fuel*K.nst)).toFixed(1)+'%'}}

function frame(dt,t){
  step(dt);
  const sp=Math.hypot(S.vx,S.vy),aim=S.st==='aim',fly=S.st==='fly'&&!S.end,y=Math.max(0,S.y),rho=rhoAt(y),k=cl(y/SPACE,0,1.2);
  /* ship */
  const th=aim?aimAng:S.th;turnRate=lerp(turnRate,aim?0:wrapA(th-lastTh)/Math.max(dt,1e-3),Math.min(1,dt*6));lastTh=th;
  if(aim)ship.position.set(0,6.85,0);else ship.position.set(S.x,Math.max(.6,S.y),0);
  ship.rotation.set(cl(-turnRate*.15,-.5,.5)+(fly?Math.sin(t*1.7)*.04:0),0,th);
  const thr=fly&&S.thrusting;
  if(flame){flame.visible=flameIn.visible=thr;if(thr){const fl=1+Math.random()*.9,vac=1+k*.7;flame.scale.set(.5*vac,fl*1.5*vac,.5*vac);flameIn.scale.set(.28,fl*.95,.28)}}
  if(scarf)scarf.rotation.z=Math.sin(t*18)*.3*cl(sp*rho/40,0,1)-(sp>20?.15:0);
  const c=Math.cos(th),s2=Math.sin(th),bx=S.x+c*(nozX-.4)*1.25,by=Math.max(.6,S.y)+s2*(nozX-.4)*1.25;
  if(thr){const n=Math.random()<Q.part?2:1;for(let i=0;i<n;i++)PUFF.spawn(bx+rnd(-.2,.2),by+rnd(-.2,.2),rnd(-.3,.3),-c*rnd(4,9)+S.vx*.15,-s2*rnd(4,9)+S.vy*.15,rnd(-1,1),rnd(.9,1.6)*(1-k*.5),.35,rnd(1.4,2.4)*(1+k),Math.random()<.3?0xbfc6cf:0xeef1f4,-.6*rho,1.4);
    if(Math.random()<.6*Q.part)SPARK.spawn(bx,by,0,-c*rnd(8,18)+rnd(-3,3),-s2*rnd(8,18)+rnd(-3,3),rnd(-3,3),rnd(.2,.45),.14,.03,Math.random()<.5?0xffb347:0xfff0a0,4*rho,1);rumble=.06}else rumble=0;
  glow.intensity=thr&&Q.glow?2.4+Math.random()*1.2:0;glow.position.set(bx-c*.6,by-s2*.6,1.2);
  if(Q.shadow){sun.position.set(ship.position.x+SUNDIR.x*100,ship.position.y+SUNDIR.y*100,SUNDIR.z*100);sun.target.position.copy(ship.position)}
  /* sonic boom */
  if(fly&&!sonic&&sp>343&&rho>.05){sonic=true;kick(1,22,.6);AU.sfx('boom');toast('SONIC BOOM!');ringFx(S.x,S.y,0,1,26,.9,0xffffff);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));scene.add(cone);
    fxMeshes.push({m:cone,t:0,life:.9,up:(o,f)=>{o.m.position.set(S.x,S.y,0);o.m.rotation.z=S.th-Math.PI/2;o.m.scale.set(2.2+f*3,3+f*2,2.2+f*3);o.m.material.opacity=.7*(1-f)}})}
  /* chapters */
  if(fly)while(chap<CHAP.length&&S.maxAlt>=CHAP[chap][1]){banner(CHAP[chap][0],CHAP[chap][2]);AU.sfx('chapter');chap++}
  /* timing tap: the DROP button wakes up near the end of a stage (not the last) */
  const canDrop=fly&&S.stages.length>1&&S.stage<S.stages.length-1;const left=canDrop?S.stages[S.stage]/K.fuel:1;
  $('bDrop').hidden=!(canDrop&&left<.4);if(!$('bDrop').hidden){$('bDrop').classList.toggle('hot',left<=.2);$('bDropBar').style.width=(100*(1-left/.4)).toFixed(0)+'%'}
  updateSky(dt,t,y,k);
  for(const p of pools)p.update(dt);
  for(let i=fxMeshes.length-1;i>=0;i--){const o=fxMeshes[i];o.t+=dt;const f=Math.min(1,o.t/o.life);o.up(o,f,dt);if(o.t>=o.life){scene.remove(o.m);if(!o.keep){if(o.m.geometry!==G.ring)o.m.geometry.dispose();o.m.material.dispose()}fxMeshes.splice(i,1)}}
  /* obstacles near Pip */
  for(const o of W.obs){const near=!o.got&&Math.abs(o.y-S.y)<420&&Math.abs(o.x-S.x)<320;let g=obsLive.get(o);
    if(near&&!g){g=obsMesh(o);obsLive.set(o,g)}else if(!near&&g){scene.remove(g);obsLive.delete(o);continue}
    if(!g)continue;const v=obsVel(o);g.position.set(o.x,o.y,0);g.rotation.y=(v[0]||o.sp||1)<0?Math.PI:0;const I=g.userData.inner,an=g.userData.anim;
    if(an==='spin')I.rotation.y+=dt*1.2;else if(an==='tumble'){I.rotation.x+=dt*.9;I.rotation.z+=dt*.6}else if(o.k==='bird')I.rotation.x=Math.sin(t*10+o.ph)*.35;
    if(o.k==='meteor'&&Math.random()<.6*Q.part)SPARK.spawn(o.x,o.y,0,-v[0]*.2+rnd(-2,2),rnd(1,4),rnd(-2,2),.5,.5,.1,0xff922b,0,1)}
  /* coins and fuel near Pip */
  let ci=0;for(const c2 of W.coins){if(c2.got||Math.abs(c2.y-S.y)>260||Math.abs(c2.x-S.x)>200)continue;q.setFromAxisAngle(v3.set(0,1,0),t*3+c2.y*.3);mtx.compose(v3.set(c2.x,c2.y,0),q,qs);coinIM.setMatrixAt(ci++,mtx);if(ci>=NCOIN)break}
  coinIM.count=ci;coinIM.instanceMatrix.needsUpdate=true;
  let fi=0;for(const f of W.fuel){if(f.got||Math.abs(f.y-S.y)>300||Math.abs(f.x-S.x)>220)continue;q.setFromAxisAngle(v3.set(0,1,0),t*2);mtx.compose(v3.set(f.x,f.y+Math.sin(t*3)*.3,0),q,qs.set(1.4,1.4,1.4));qs.set(1,1,1);fuelIM.setMatrixAt(fi++,mtx);if(fi>=NFUEL)break}
  fuelIM.count=fi;fuelIM.instanceMatrix.needsUpdate=true;
  /* camera */
  const u=sp>3?v3.set(S.vx/sp,S.vy/sp,0):v3.set(Math.cos(th),Math.sin(th),0),P=ship.position,cm=OPT.cam,nX=-u.y,nY=u.x;
  if(aim){tp.set(-13,7,20);tl.set(0,9.5,0);upS.set(0,1,0)}
  else if(cm===0){const back=3+Math.min(6,sp*.012),hi=sstep(1200,24000,P.y);tp.set(P.x-u.x*back-3.5,P.y-u.y*back+lerp(-1.5,9,hi),10+Math.min(6,sp*.01));tl.set(P.x+u.x*6+1.5,P.y+u.y*6+lerp(2,-7,hi),-6);upS.set(0,1,0)}
  else if(cm===1){tp.set(P.x-u.x*10,P.y-u.y*10,2.2);tl.set(P.x+u.x*40,P.y+u.y*40,0);upS.set(0,0,-1)}
  else{tp.set(P.x,P.y-2,18+Math.min(20,sp*.04));tl.set(P.x+u.x*6,P.y+u.y*6,0);upS.set(0,1,0)}
  let fov=62;if(!aim&&OPT.fx)fov=62+Math.min(30,sp*.11*(.4+.6*Math.min(1,rho*1.5+.3)));fov+=fovKick;fovKick=Math.max(0,fovKick-dt*30);
  const kk=camInit?Math.min(1,dt*(aim?3:4)):1;camOffP.lerp(tp.sub(P),kk);camOffL.lerp(tl.sub(P),kk);camPos.copy(P).add(camOffP);camLook.copy(P).add(camOffL);camPos.y=Math.max(1.3,camPos.y);camInit=true;
  cam.position.copy(camPos);const sk=(OPT.shake?shake+rumble*cl(sp/60,.3,1):0);if(sk>0){cam.position.x+=rnd(-1,1)*sk;cam.position.y+=rnd(-1,1)*sk;cam.position.z+=rnd(-1,1)*sk*.5}shake=Math.max(0,shake-dt*1.4);
  cam.up.copy(upS);cam.lookAt(camLook);camRoll=lerp(camRoll,cm===1?0:cl(-turnRate*.05,-.15,.15),Math.min(1,dt*3));cam.rotateZ(camRoll);
  cam.fov+=(fov-cam.fov)*Math.min(1,dt*5);cam.updateProjectionMatrix();
  /* speed streaks (fade in thin air) */
  const a=cl((sp-10)/50,0,1)*cl(rho*3+.15,0,1),ns=Q.str;STR.material.opacity=.6*a;
  for(let i=0;i<NSTR;i++){const s=strP[i];if(i>=ns||a<=0){s.y=-1e9}else if(s.y<-1e8||(s.x-cam.position.x)*u.x+(s.y-cam.position.y)*u.y<-4||Math.abs(s.y-P.y)>120||Math.abs(s.x-P.x)>120){
      s.x=P.x+u.x*rnd(20,90)+rnd(-14,14);s.y=P.y+u.y*rnd(20,90)+rnd(-14,14);s.z=rnd(-12,12);if(s.y<.5)s.y=rnd(.5,5)}
    dummy.position.set(s.x,s.y,s.z);dummy.rotation.set(0,0,Math.atan2(u.y,u.x));dummy.scale.set(s.y<-1e8?0:Math.max(.5,sp*.08),1,1);dummy.updateMatrix();STR.setMatrixAt(i,dummy.matrix)}
  STR.instanceMatrix.needsUpdate=true;
  for(const sp2 of spinners)sp2[0].rotation.z+=dt*sp2[2]*3;
  /* screen speed lines */
  fx2.clearRect(0,0,innerWidth,innerHeight);
  const sl=OPT.fx&&fly?cl((sp-80)/160,0,1)*.8*cl(rho*2+.2,0,1)+Math.min(.6,fovKick/20):0;
  if(sl>.02){const w=innerWidth,h=innerHeight,cx=w/2,cy=h/2,R0=Math.hypot(w,h)*.42,R1=Math.hypot(w,h)*.7;fx2.strokeStyle=`rgba(255,255,255,${(.5*sl).toFixed(3)})`;fx2.lineCap='round';
    for(let i=0;i<Math.round(36*sl+6);i++){const ang=Math.random()*TAU,r0=R0+Math.random()*R0*.3;fx2.lineWidth=1+Math.random()*2.5;fx2.beginPath();fx2.moveTo(cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0);fx2.lineTo(cx+Math.cos(ang)*R1,cy+Math.sin(ang)*R1);fx2.stroke()}}
  $('flash').style.opacity=flashA.toFixed(3);flashA=Math.max(0,flashA-dt*2.2);
  const postOn=OPT.post&&Q.post>0;$('hurt').style.opacity=(postOn?0:hurtA).toFixed(3);
  AU.set(thr,fly?sp:0,rho);
  if(!aim)hud();
  if(hint>0){hint-=dt;if(hint<=0||holding||drag)hint=Math.min(hint,.01);setHint()}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').hidden=true}
  renderFrame(postOn,OPT.fx?cl((sp-150)/600,0,1)*.012+Math.min(.01,fovKick*.0006):0,hurtA*.6);hurtA=Math.max(0,hurtA-dt*1.6)}

/* sky, clouds, weather and space around the current altitude */
function updateSky(dt,t,y,k){
  SKYU.uK.value=k;const st=sstep(2000,2300,y)*(1-sstep(3100,3500,y));SKYU.uStorm.value=st;
  const inDeck=sstep(DECK[0]-40,DECK[0]+60,y)*(1-sstep(DECK[0]+200,DECK[0]+320,y));
  const hk=sstep(1500,15000,y);scene.fog.color.setRGB(lerp(.72,.42,hk),lerp(.88,.62,hk),lerp(1,.98,hk)).lerp(_c.setRGB(.92,.94,.97),inDeck).lerp(_c.setRGB(.36,.39,.46),st);
  scene.fog.near=lerp(lerp(160,2500,sstep(1500,20000,y)),12,Math.max(inDeck,st*.6));scene.fog.far=lerp(lerp(1400,9000,sstep(1500,20000,y)),110,Math.max(inDeck,st*.5));
  farmG.visible=cam.position.y<2400;earth.visible=cam.position.y>450;const gf=1-sstep(5500,9500,cam.position.y);ground.visible=gf>.01;ground.material.opacity=gf;ground.material.depthWrite=gf>.99;if(earthClouds)earthClouds.rotation.z+=dt*.002;
  stars.material.opacity=sstep(9000,26000,y);
  moon.position.copy(bgCam.position).addScaledVector(MOONDIR,700000);moon.scale.setScalar(19600*(1+k*2.2));moon.rotation.y=.8;
  auroraM.uniforms.uT.value=t;auroraM.uniforms.uA.value=sstep(15000,20000,y)*(1-sstep(30000,36000,y))*.9;aurora.position.set(bgCam.position.x,0,bgCam.position.z);
  RIM.value.setRGB(lerp(.75,.55,k),lerp(.85,.7,k),1);RIMK.value=lerp(.35,.55,k);
  if(Math.abs(S.x-deckX)>150&&y<DECK[1]+2500){deckX=S.x;layoutPuffs(deck,deck.count,DECK[0],DECK[0]+180,58,7,20,deckX)}deck.visible=y<DECK[1]+3000;
  if(Math.abs(S.x-stormX)>120&&y>1500&&y<4200){stormX=S.x;layoutPuffs(storm,NSTORM,2050,2600,64,19,24,stormX)}storm.visible=y>1400&&y<4500;
  boltT-=dt;if(storm.visible&&y>1700&&y<3300){boltNext-=dt;if(boltNext<=0){boltNext=rnd(1.2,3.5);boltT=.18;makeBolt(S.x+rnd(-80,80),rnd(2150,2500),rnd(-90,-20));AU.sfx('thunder');flashA=Math.max(flashA,.25)}}
  lightning.visible=boltT>0;bolt.intensity=boltT>0?6*(boltT/.18):0;
  const js=sstep(3800,4100,y)*(1-sstep(5400,5800,y));ribbonM.opacity=.35*js;ribbons.visible=js>.01;
  if(ribbons.visible){for(let i=0;i<NRIB;i++){const r=ribP[i];r.x+=dt*(80+r.s*60);if(r.x>S.x+200||Math.abs(r.y-y)>120){r.x=S.x-200-Math.random()*60;r.y=y+rnd(-100,100);r.z=rnd(-60,30);r.l=rnd(20,70);r.s=Math.random()}
      dummy.position.set(r.x,r.y,r.z);dummy.rotation.set(0,0,0);dummy.scale.set(r.l,1+r.s*2,1);dummy.updateMatrix();ribbons.setMatrixAt(i,dummy.matrix)}ribbons.instanceMatrix.needsUpdate=true}}
function makeBolt(x,y0,z){let xx=x,yy=y0;const L=[];while(yy>y0-380){const nx=xx+rnd(-18,18),ny=yy-rnd(20,45);L.push([xx,yy,nx,ny]);xx=nx;yy=ny}
  const b=new Bld();for(const [a1,b1,a2,b2] of L){const dx=a2-a1,dy=b2-b1,len=Math.hypot(dx,dy);b.add(G.box,0xffffff,[(a1+a2)/2,(b1+b2)/2,z],[0,0,Math.atan2(dy,dx)],[len,1.2,1.2])}
  lightning.geometry.dispose();lightning.geometry=bake(b.solid)||new THREE.BufferGeometry();bolt.position.set(x,y0-150,z+20)}

/* ---------- loop ---------- */
let last=0,fpsA=0,fpsN=0,paused=false,lowT=0;
function loop(ts){requestAnimationFrame(loop);if(paused||document.hidden){last=0;return}const t=ts/1000,dt=last?Math.min(.05,t-last):1/60;last=t;
  fpsA+=dt;fpsN++;if(fpsA>1){const fps=fpsN/fpsA;$('fps').textContent=`${Math.round(fps)} fps · ${Q.n} · ${R.info.render.calls} draws`;
    if(OPT.q==='auto'&&S.st==='fly'){if(fps<42)lowT++;else lowT=0;if(lowT>=3&&qi>0){lowT=0;setQuality(qi-1);toast('Graphics: '+Q.n)}}fpsA=fpsN=0}
  R.info.reset();try{frame(dt,t)}catch(e){$('fps').hidden=false;$('fps').textContent='error: '+e.message;throw e}}
R.info.autoReset=false;
document.addEventListener('visibilitychange',()=>{if(AU.ctx){if(document.hidden)AU.ctx.suspend();else if(OPT.snd)AU.ctx.resume()}});
setQuality(qi);reset();requestAnimationFrame(loop);
window.__3d={get S(){return S},cam,R,setQuality,get Q(){return Q},OPT,get holding(){return holding},set holding(v){holding=v},drop:()=>dropStage()};
})();
