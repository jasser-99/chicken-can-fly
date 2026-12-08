/* Records reference climbs from the JavaScript game (src/phys.js) for the C# port to match.
   Run from the repo root: node unity/CoreTests/make_golden.js  ->  unity/CoreTests/golden.json */
const path=require('path'),fs=require('fs');
const P=require(path.join(__dirname,'..','..','src','phys.js'));
const MAXRS={aero:10,fuel:10,thrust:10,hull:8,launch:10,magnet:6,cash:10,boost:6};
const PRE={
  box:{g:{stages:1,launcher:[0,0],body:[0,0],engine:[0,0],fins:[0,0],boost:null},rs:{}},
  barrel:{g:{stages:2,launcher:[4,2],body:[3,2],engine:[3,2],fins:[2,2],boost:[1,1]},rs:{}},
  tanker:{g:{stages:3,launcher:[6,3],body:[5,3],engine:[5,3],fins:[4,3],boost:[3,2]},rs:{}},
  silo:{g:{stages:4,launcher:[7,3],body:[7,3],engine:[7,3],fins:[5,3],boost:[4,3]},rs:{}},
  moon:{g:{stages:4,launcher:[7,3],body:[7,3],engine:[7,3],fins:[5,3],boost:[4,3]},rs:MAXRS}};
const out={cases:[]};
for(const name in PRE)for(const mode of['auto','hold'])for(const seed of[379,1234]){
  const K=P.statsOf(PRE[name].g,PRE[name].rs),S=P.newRun(K),W=P.makeWorld(seed);W.k=1;const o0=W.obs[0],first=[o0.k,o0.x,o0.y,o0.ph,o0.sp,o0.c];
  P.launch(S,86*Math.PI/180);const h=1/120,ev=[],snaps=[],counts={};let i=0;
  while(!S.end&&i<120*240){ev.length=0;
    const pitch=P.pilot(S,'alt');const inp=mode==='hold'?{pitch,thr:Math.floor(S.t/1.5)%2===0}:{pitch};
    P.flyStep(S,inp,h,W,ev);P.stepWorld(W,h);i++;
    for(const e of ev)counts[e[0]]=(counts[e[0]]||0)+1;
    if(i%120===0)snaps.push([i,S.x,S.y,S.vx,S.vy,S.th,S.stage,S.hp,S.coins,S.boosts])}
  snaps.push([i,S.x,S.y,S.vx,S.vy,S.th,S.stage,S.hp,S.coins,S.boosts]);
  out.cases.push({name,mode,seed,K:{v0:K.v0,cd:K.cd,th:K.th,fuel:K.fuel,hp:K.hp,nb:K.nb,bp:K.bp,kl:K.kl,rot:K.rot,aoa:K.aoa},
    world:{coins:W.coins.length,obs:W.obs.length,firstObs:first},
    end:S.end,steps:i,maxAlt:S.maxAlt,counts,snaps})}
fs.writeFileSync(path.join(__dirname,'golden.json'),JSON.stringify(out));
console.log('cases',out.cases.length,out.cases.map(c=>`${c.name}/${c.mode}/${c.seed}: ${Math.round(c.maxAlt)} m ${c.end}`).join(' | '));
