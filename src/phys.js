/* ===== world + flight physics (no DOM). Units: meters, seconds. y up. ===== */
const G=9.8,PAD_Y=6,SPACE=30000,HSCALE=4200;
const A1U=.6;   /* one reference px/frame in m/s (1 m = 1 reference foot, 30 fps) */
const LAYERS=[{y:0,n:'Low Sky'},{y:600,n:'Cloud Deck'},{y:1500,n:'High Sky'},{y:4000,n:'Jet Stream'},{y:8000,n:'Upper Sky'},{y:13000,n:'Stratosphere'},{y:20000,n:'Mesosphere'},{y:26000,n:'Edge of Space'},{y:SPACE,n:'SPACE'}];
/* parts: each item has a tier i; owned items can be upgraded 0..3 */
const ITEMS={
  launcher:['Fence-Post Slingshot','Hay Catapult','Barn Trebuchet','Hay Cannon','Steam Piston','Air Cannon','Mag Rail','Railgun'],
  body:['Apple Crate','Milk Pail','Feed Barrel','Silo Capsule','Pig Trough Racer','Milk Churn','Stovepipe Stack','Pig Iron Moonship'],
  engine:['Soda Bottle','County-Fair Fireworks','Propane Tank','Crop Duster Jet','Tractor Turbo','Pigpen Biogas','Steam Thresher','Blue-Moon Boiler'],
  fins:['Feed-Sack Fins','Barn-Door Fins','Weathervane Fins','Windmill Wings','Scarecrow Wings','Crop Duster Wings'],
  boost:['Bedspring Kick','Kettle Kicker','Pressure Cooker','Seltzer Siphon','Thunder Churn'],
  stages:['1 Stage','2 Stages','3 Stages','4 Stages']
};
/* special parts (#1): alternatives you can equip instead of the ladder part in that slot. Their index sits just past the ladder.
   need = ladder tiers you must own before the special is offered. No upgrade levels. */
const SPECIAL={
  launcher:{i:8,n:'Charge Cannon',cost:15000,need:7,d:'Hold while aiming: release at the top of the power meter for up to +25% launch speed.'},
  fins:{i:6,n:'Albatross Wing',cost:6000,need:5,d:'Huge lift for long glides, but turns slowly. Great in Classic, worse for straight climbs.'},
  boost:{i:5,n:'Parachute',cost:4000,need:3,d:'Replaces boosts. After the top of your flight, tap CHUTE to float for 20 s: more air time and distance.'}};
const CHARGE_MIN=.8,CHARGE_MAX=1.25,CHUTE_T=20;
const CDIV=2.4,BASE_COST={launcher:90/CDIV,body:80/CDIV,engine:140/CDIV,fins:60/CDIV,boost:220/CDIV};
const CMULT={launcher:2.25,body:2.25,engine:2.3,fins:2.5,boost:2.6};
const STAGE_COST=[0,2000/CDIV,12000/CDIV,70000/CDIV].map(v=>Math.round(v/10)*10);
/* early-price curve: cheap things cost relatively more, fading out as prices rise (late prices barely change).
   Sets the Learn-to-Fly-1 rhythm: one small upgrade after the first flight, a new part every few flights. Monotonic for EARLY_A < 7. */
const EARLY_A=3,EARLY_P=400;
/* late-price factor: big-ticket parts cost up to (1+LATE_L)x, so the Act 2 climb keeps its Learn-to-Fly-3 length; cheap items barely change */
const LATE_L=.8,LATE_P=2000;
const early=p=>p<=0?0:Math.round(p*(1+EARLY_A*Math.exp(-p/EARLY_P))*(1+LATE_L*(1-Math.exp(-p/LATE_P)))/10)*10;
const rawCost=(cat,i)=>cat==='stages'?STAGE_COST[i]:i===0&&cat!=='engine'&&cat!=='boost'?0:BASE_COST[cat]*Math.pow(CMULT[cat],i);
const curveUp=(cat,i,l)=>early(Math.max(25,rawCost(cat,i)||BASE_COST[cat])*.33*Math.pow(1.8,l));   /* Mk I/II/III: each step ~1.8x the last */
/* Each category is one ladder of purchase steps: tier i, then its Mk I-III. Step n = 4i+l-1 when tier 0 is free (launcher, body, fins), else 4i+l.
   The first steps use the reference ladders below (Act 1); later steps grow like our own curve from the last ladder price. */
const LADDER={launcher:[15,45,80,150,400,750,1500,3500,6000,10000],body:[10,30,50,100,175,375,800,2000,4000,6500],fins:[10,30,50,90,175,300,600,1000,2000,4000],
  engine:[250,50,100,150,2000,300,600,1000,10000,2000,3500,6000],boost:[50,100,150,300,600,1000,2000,3500,6000,10000]};
const STAGE_PRICE=[0,3000,12000,120000];
const freeT0=cat=>cat!=='engine'&&cat!=='boost';
const stepOf=(cat,i,l)=>i*4+l-(freeT0(cat)?1:0);
const curveStep=(cat,n)=>{const m=n+(freeT0(cat)?1:0),i=Math.floor(m/4),l=m%4;return l===0?early(rawCost(cat,i)):curveUp(cat,i,l-1)};
function stepPrice(cat,n){const L=LADDER[cat];if(!L)return curveStep(cat,n);if(n<L.length)return L[n];const last=L.length-1;
  return Math.round(L[last]*curveStep(cat,n)/Math.max(1,curveStep(cat,last))/10)*10}
const itemCost=(cat,i)=>cat==='stages'?STAGE_PRICE[i]||0:i===0&&freeT0(cat)?0:i<1?stepPrice(cat,stepOf(cat,i,0)):Math.max(stepPrice(cat,stepOf(cat,i,0)),Math.round(itemCost(cat,i-1)*1.3/10)*10);   /* each new part at least 30% dearer */
const upCost=(cat,i,l)=>stepPrice(cat,stepOf(cat,i,l+1));
const RESEARCH={aero:{n:'Aerodynamics',d:'-2.5% drag per level',max:10},fuel:{n:'Fuel Tanks',d:'+2.5% fuel per level',max:10},thrust:{n:'Thrust',d:'+2% thrust per level',max:10},hull:{n:'Hull Plating',d:'+1 hull per level',max:8},launch:{n:'Launch Power',d:'+3% launch speed per level',max:10},magnet:{n:'Coin Magnet',d:'Bigger coin pickup radius',max:6},cash:{n:'Sponsorships',d:'+6% cash per level',max:10},boost:{n:'Boost Power',d:'+10% boost kick per level',max:6}};
const rpCost=(k,l)=>1+l;
/* frames decide mounts: how many rocket stages each body (frame) tier has room for. Stages you own beyond that stay in the barn. */
const MOUNTS=[1,2,2,3,3,4,4,4];
const mountsOf=g=>MOUNTS[Math.max(0,Math.min(MOUNTS.length-1,(g.body||[0])[0]))];
/* gear = {launcher:[i,l], body:[i,l], engine:[i,l]|null, fins:[i,l], boost:[i,l]|null, stages:n} ; rs = research levels */
function statsOf(gear,rs={}){
  const r=k=>rs[k]||0,B=gear.body,E=gear.engine;
  /* specials: the cannon launches like a maxed Mag Rail before the charge bonus; the wing is a stretched top-tier fin */
  const cannon=gear.launcher[0]===SPECIAL.launcher.i,L=cannon?[6,3]:gear.launcher;
  const glider=!!gear.fins&&gear.fins[0]===SPECIAL.fins.i,F=glider?[5,3]:gear.fins;
  const chute=!!gear.boost&&gear.boost[0]===SPECIAL.boost.i,X=chute?null:gear.boost;
  const K={
    v0:24*Math.pow(1.24,L[0])*(1+.06*L[1])*(1+.03*r('launch')),
    cd:.0046*Math.pow(.74,B[0])*(1-.05*B[1])*(1-.025*r('aero')),
    m:1+.05*B[0],hp:2+B[0]*3+B[1]+r('hull'),
    th:E?18*Math.pow(1.17,E[0])*(1+.05*E[1])*(1+.02*r('thrust')):0,
    fuel:E?(2.5+.4*E[0]+.12*E[1])*(1+.025*r('fuel')):0,
    nst:E?Math.min(gear.stages,mountsOf(gear)):0,mounts:mountsOf(gear),
    kl:.0006+.0007*F[0]+.00015*F[1],rot:1.7+.32*F[0]+.08*F[1],aoa:1.6-.2*F[0]-.05*F[1],
    nb:X?1+Math.floor((X[0]+(X[1]>=3?1:0))/2):0,bp:X?(24+10*X[0]+3*X[1])*(1+.1*r('boost')):0,
    mag:1+.35*r('magnet'),cash:1+.06*r('cash'),payload:0,cannon:cannon?1:0,chute:chute?1:0
  };
  if(glider){K.kl*=1.6;K.rot=1.7+.32*1+.08*F[1];K.aoa*=.8}
  K.a1=a1Stats(gear,rs);if(cannon)K.a1.rp=K.a1.rp;if(glider)K.a1.gl=A1P.GL[6];
  return K;
}
/* Charge Cannon: charge 0..1 scales launch speed CHARGE_MIN..CHARGE_MAX (perfect = near 1) */
const chargeMul=c=>CHARGE_MIN+(CHARGE_MAX-CHARGE_MIN)*Math.max(0,Math.min(1,c));
/* Parachute: usable once, after the apex */
function deployChute(S){if(!S.K.chute||S.chuteUsed||S.st!=='fly'||S.end||!S.apex)return false;S.chuteUsed=1;S.chuteT=CHUTE_T;return true}
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const rhoAt=y=>Math.exp(-Math.max(0,y)/HSCALE);
function newRun(K){
  return{st:'aim',K,x:0,y:PAD_Y,vx:0,vy:0,th:Math.PI/4,
    stages:Array.from({length:K.nst},()=>K.fuel),stage:0,boosts:K.nb,hp:K.hp,hpMax:K.hp,
    t:0,air:0,maxAlt:0,maxV:0,dist:0,coins:0,bonus:[],space:false,end:null,thrusting:false,apex:false,hits:0,layer:0,stall:0,lastTh:0,loopAcc:0,loops:0};
}
function launch(S,ang){const v=S.K.v0;S.th=ang;S.lastTh=ang;S.vx=Math.cos(ang)*v;S.vy=Math.sin(ang)*v;S.st='fly'}
const fuelLeft=S=>S.stages.slice(S.stage).reduce((a,b)=>a+b,0);
/* DROP STAGE (our timing tap): drop the burning stage early. In the green window (DROP_WIN of a full tank or less left) it is a
   PERFECT DROP: +8% speed and the leftover fuel moves to the next stage, so good timing never costs fuel. Too early: the fuel is lost.
   Never needed: an untouched stage burns out on its own as before. Returns 1 perfect, 0 too early, -1 nothing to drop. */
const DROP_WIN=.2;
const canDrop=S=>S.st==='fly'&&!S.end&&S.stage<S.stages.length-1&&S.stages[S.stage]>0;
const inDropWin=S=>canDrop(S)&&S.stages[S.stage]<=DROP_WIN*S.K.fuel;
function dropStage(S,ev){if(!canDrop(S))return -1;const perfect=inDropWin(S),left=S.stages[S.stage];S.stages[S.stage]=0;S.stage++;if(ev)ev.push(['stage',S.stage]);
  if(!perfect)return 0;S.stages[S.stage]+=left;S.vx*=1.08;S.vy*=1.08;return 1}
const mass=S=>S.K.m+.12*(S.stages.length-S.stage)+S.K.payload;
function useBoost(S){if(S.st!=='fly'||S.boosts<=0)return false;S.boosts--;S.vx+=Math.cos(S.th)*S.K.bp;S.vy+=Math.sin(S.th)*S.K.bp;return true}
/* ===== Act 1 flight model: Learn to Fly 1's glide formulas and tuning values (permission: docs/PERMISSIONS.md; sources: docs/ECONOMY_PROVENANCE.md), our own code.
   Internally it works in the reference units (px and frames at 30 fps, 50 px = 1 unit). One of our metres is one reference foot, so 1 px/frame = 0.6 m/s.
   State: heading S.th, glide speed S.a1.vm along the heading, a thrown-object part (S.a1.bx, S.a1.by) and a glide amount S.a1.gr (0 = thrown, 1 = gliding). ===== */
const A1P={G:.4,SPIN:1,GADJ:.05,U:A1U,SKIP_V:20,SKIP_ANG:15,SKIP_LOSS:.8,SKIP_POW:.18,SKIP_MAX:18,SKIP_TH:20,SLIDE:.91,
  AF:[.065,.061,.057,.053,.049,.046,.043,.04,.038,.036,.034],              /* air friction by body step */
  ROCKET:[.45,.9,1.5,2.1,2.8,3.6,4.5,5.5],                                   /* rocket push per frame by engine tier (first three from the reference) */
  /* gliders by fins tier: s = sink slope (tan), f = speed where gliding starts, g = speed of full glide, m = glider top speed. Tiers 1, 3, 5 are the reference gliders; 0, 2, 4, 6 are ours */
  GL:[{s:.12,f:25,g:45,m:45},{s:.0833,f:0,g:5,m:55},{s:.06,f:0,g:5.5,m:75},{s:.0417,f:0,g:6,m:100},{s:.034,f:0,g:6.5,m:150},{s:.0278,f:0,g:7,m:200},{s:.02,f:0,g:7,m:260}]};
/* the Act 1 numbers for a gear set: glider (with Mk upgrades moving 25% toward the next tier), air friction, rocket push */
function a1Stats(g,rs){const r=k=>(rs&&rs[k])||0,F=g.fins||[0,0],fi=Math.min(A1P.GL.length-1,F[0]),nx=A1P.GL[Math.min(A1P.GL.length-1,fi+1)],t=F[1]*.25,c=A1P.GL[fi];
  const gl={s:c.s+(nx.s-c.s)*t,f:c.f+(nx.f-c.f)*t,g:c.g+(nx.g-c.g)*t,m:c.m+(nx.m-c.m)*t};
  const B=g.body||[0,0],bn=B[0]*4+B[1],af=(bn<A1P.AF.length?A1P.AF[bn]:A1P.AF[A1P.AF.length-1]*Math.pow(.96,bn-A1P.AF.length+1))*(1-.025*r('aero'));
  const E=g.engine,rp=E?A1P.ROCKET[Math.min(7,E[0])]*(1+.05*E[1])*(1+.02*r('thrust')):0;
  return{gl,af,rp}}
function motionA1(S,inp,dt,ev){
  const K=S.K,P=A1P,f=dt*30,U=P.U,X=K.a1;
  /* start: the launch speed is both the glide speed and the thrown-object motion (as in the reference jump) */
  const A=S.a1||(S.a1={vm:Math.hypot(S.vx,S.vy)/U,bx:S.vx/U,by:S.vy/U,gr:0,lvx:S.vx,lvy:S.vy});
  /* outside pushes (bounces, hits, boosts) since last tick land on the thrown-object part */
  if(A.lvx===A.lvx){A.bx+=(S.vx-A.lvx)/U;A.by+=(S.vy-A.lvy)/U}
  let hd=S.th*180/Math.PI;
  /* S.a1free (3D test option, our change): no 85-degree limit, so loops work */
  if(inp.pitch){const tspin=Math.max(0,1.5-3*A.vm/X.gl.m);hd+=inp.pitch*(P.SPIN+tspin)*f;hd=S.a1free?((hd+540)%360)-180:Math.max(-85,Math.min(85,hd))}
  const c=Math.cos(hd*Math.PI/180),sn=Math.sin(hd*Math.PI/180);
  S.thrusting=false;S.ign=(S.ign||0)+dt;
  /* inp.thr (3D test option): the engine burns only while it is true; left out, stages burn on their own as in the game */
  if(S.ign>.3&&S.stage<S.stages.length&&(inp.thr===undefined||inp.thr)){S.thrusting=true;A.vm+=X.rp*f;A.bx+=c*X.rp*f;A.by+=sn*X.rp*f;if(!S.infFuel)S.stages[S.stage]-=dt;
    if(S.stages[S.stage]<=0){S.stages[S.stage]=0;S.stage++;ev.push(['stage',S.stage])}}
  const sinkDeg=Math.atan(X.gl.s)*180/Math.PI,spd=Math.hypot(S.vx,S.vy)/U;
  let dg=S.a1free?(sinkDeg+90*Math.sin(hd*Math.PI/180))/90:(sinkDeg+hd)/90;if(spd>X.gl.m)dg+=(spd-X.gl.m)/X.gl.m*1.5;
  A.vm*=Math.pow(Math.max(0,1-X.af*dg*A.gr),f);A.vm=Math.max(0,A.vm-P.G*dg*f);
  const span=X.gl.g-X.gl.f,tgt=span>0?(A.vm-X.gl.f)/span:-1;A.gr=Math.max(0,Math.min(1,A.gr+Math.max(-P.GADJ*f,Math.min(P.GADJ*f,tgt-A.gr))));
  A.by-=P.G*f;A.by*=Math.pow(1-.1*A.gr,f)*Math.pow(1-X.af/15,f);A.bx*=Math.pow(A.bx>A.vm?1-X.af:1-X.af/10,f);
  if(S.chuteT>0){S.chuteT-=dt;if(A.by<-5/U)A.by=Math.max(A.by,-5/U)}
  S.th=hd*Math.PI/180;
  const ex=c*A.vm*A.gr+A.bx*(1-A.gr),ey=sn*A.vm*A.gr+A.by;
  S.vx=ex*U;S.vy=ey*U;S.x+=S.vx*dt;S.y+=S.vy*dt;A.lvx=S.vx;A.lvy=S.vy;
  /* ground contact: fast and nearly level skips; otherwise the flight ends in a short slide */
  if(S.y<=0&&!S.sliding){const hdv=Math.atan2(S.vy,S.vx)*180/Math.PI,sp2=Math.hypot(ex,ey);
    if(sp2>=P.SKIP_V&&Math.abs(hd)<=P.SKIP_ANG&&hdv>-60){A.bx*=P.SKIP_LOSS;A.vm*=P.SKIP_LOSS;A.by=Math.min(P.SKIP_MAX,(A.bx+A.vm)/2*P.SKIP_POW);S.th=P.SKIP_TH*Math.PI/180;S.y=.01;
      S.vx=(Math.cos(S.th)*A.vm*A.gr+A.bx*(1-A.gr))*U;S.vy=A.by*U;A.lvx=S.vx;A.lvy=S.vy;S.skips=(S.skips||0)+1;ev.push(['skip',sp2*U])}
    else{S.y=0;S.sliding=1;S.slideV=Math.max(0,ex)}}
}
function flyStep(S,inp,dt,W,ev){
  const K=S.K;
  if(S.act===1){/* Act 1 */
    if(S.sliding){S.slideV*=Math.pow(A1P.SLIDE,dt*30);S.x+=S.slideV*A1P.U*dt;S.vx=S.slideV*A1P.U;S.vy=0;S.y=0;S.t+=dt;S.dist=Math.max(S.dist,S.x);
      if(S.slideV<.4){S.end=S.x>40?'ground':'pad';ev.push(['land',S.vx])}return}
    motionA1(S,inp,dt,ev);
  }else{
  const sp=Math.hypot(S.vx,S.vy)||.001,va=Math.atan2(S.vy,S.vx),rho=rhoAt(S.y);
  const a=wrap(S.th-va),aa=Math.abs(a),stalled=aa>.36&&aa<Math.PI-.36;
  let cl=3*Math.sin(2*a);if(stalled)cl*=.35;
  const q=rho*sp*sp,L=K.kl*q*cl,D=(K.cd+.06*K.kl*cl*cl+K.cd*(K.aoa||1.4)*Math.abs(Math.sin(a)))*q;
  const m=mass(S);
  let ax=(-D*S.vx-L*S.vy)/sp/m,ay=(-D*S.vy+L*S.vx)/sp/m-(S.g||G);
  S.thrusting=false;
  S.ign=(S.ign||0)+dt;
  if(S.ign>.3&&S.stage<S.stages.length&&(inp.thr===undefined||inp.thr)){S.thrusting=true;ax+=K.th/m*Math.cos(S.th);ay+=K.th/m*Math.sin(S.th);if(!S.infFuel)S.stages[S.stage]-=dt;
    if(S.stages[S.stage]<=0){S.stages[S.stage]=0;S.stage++;ev.push(['stage',S.stage])}}
  if(S.chuteT>0){S.chuteT-=dt;if(S.vy<-5)ay+=Math.min(60,(-5-S.vy)*3);const gv=S.vx<0?-1:1;if(Math.abs(S.vx)<30)ax+=gv*4}   /* float down at ~5 m/s, gliding forward */
  if(W)for(const j of W.jets)if(S.y>j.y0&&S.y<j.y1)ax+=j.f*rho;
  S.vx+=ax*dt;S.vy+=ay*dt;S.x+=S.vx*dt;S.y+=S.vy*dt;
  const rot=K.rot*(rho>.05?1:.6+8*rho);
  if(inp.pitch)S.th+=inp.pitch*rot*dt;else if(sp>6)S.th+=wrap(va-S.th)*Math.min(1,dt*(.4+1.6*rho));
  }
  if(W&&W.wall&&!S.wallDone&&S.x>=W.wall.x){const wl=W.wall,kmh=Math.hypot(S.vx,S.vy)*3.6;S.wallDone=1;
    if(S.y>wl.h){S.wallDone=0;if(!S.overT){S.overT=1;ev.push(['wallover'])}}
    else if(kmh>=wl.v){S.wallBroken=1;S.vx*=.75;S.vy=Math.max(S.vy,4);ev.push(['smash',kmh])}
    else{S.wallHit=kmh/wl.v;S.x=wl.x-.5;S.vx=-Math.abs(S.vx)*.25;S.vy=Math.max(S.vy,2);ev.push(['wallhit',kmh])}}
  const d=wrap(S.th-S.lastTh);S.lastTh=S.th;S.loopAcc+=d;if(Math.abs(S.loopAcc)>=2*Math.PI){S.loopAcc=0;S.loops++;ev.push(['loop'])}
  S.t+=dt;S.air+=dt;const v2=Math.hypot(S.vx,S.vy);S.maxV=Math.max(S.maxV,v2);S.dist=Math.max(S.dist,S.x);
  if(S.y>S.maxAlt){S.maxAlt=S.y;while(S.layer<LAYERS.length-1&&S.maxAlt>=LAYERS[S.layer+1].y){S.layer++;ev.push(['layer',S.layer])}}
  if(!S.space&&S.y>=SPACE){S.space=true;ev.push(['space'])}
  if(!S.apex&&S.vy<0&&S.stage>=S.stages.length&&S.t>.5){S.apex=true;ev.push(['apex'])}
  if(!S.noFall&&!(S.chuteT>0)&&S.apex&&S.vy<0&&S.y<S.maxAlt-(S.boosts?Math.max(30,S.maxAlt*.12):Math.max(8,S.maxAlt*.04))){S.end='fall';ev.push(['fall']);return}
  if(W){
    const near=(o,rx,ry)=>Math.abs(S.x-o.x)<rx&&Math.abs(S.y-o.y)<ry;
    const mg=4*K.mag;for(const c of W.coins)if(!c.got&&near(c,mg,mg)){c.got=1;S.coins+=c.v;ev.push(['coin',c])}
    for(const f of W.fuel)if(!f.got&&near(f,5,5)){f.got=1;if(S.stage<S.stages.length)S.stages[S.stage]=Math.min(K.fuel,S.stages[S.stage]+1.2);else if(K.nb>0)S.boosts++;ev.push(['fuel',f])}
    if(!W.noObs)for(const o of W.obs){if(o.got)continue;const hb=hbOf(o),k=W.k||1;
      if(o.k==='dust'){/* drag zone: thick dust slows you while inside, no damage */
        if(near(o,o.r*hb[0]*k,o.r*hb[1]*k)){const d=Math.max(0,1-1.1*dt);S.vx*=d;S.vy*=d;if(!o.in){o.in=1;ev.push(['dust',o])}}else o.in=0;continue}
      if(o.k==='hotair'){/* bouncy: pushes you up and aside, stays in the sky */
        if(near(o,o.r*hb[0]*k,o.r*hb[1]*k)){if(!o.in){o.in=1;S.vy=Math.max(S.vy,0)+14;S.vx+=(S.x<o.x?-1:1)*6;ev.push(['bounce',o])}}else o.in=0;continue}
      if(!near(o,o.r*hb[0]*k,o.r*hb[1]*k))continue;o.got=1;
      if(o.k==='balloon'){S.vy=Math.max(S.vy,0)+18;ev.push(['balloon',o]);continue}

      S.hp-=o.dmg;S.hits++;S.vx*=.96;S.vy*=.96;{const sp2=(.08+(o.ph%1)*.2);S.th+=Math.cos(S.th)<.35&&Math.sin(S.th)>0?-sp2:(o.ph%1<.5?-sp2:sp2)}ev.push(['hit',o]);
      if(S.hp<=0){S.end='boom';ev.push(['boom']);return}}
  }
  if(S.y<=0&&S.act!==1){S.y=0;S.end=S.x>40?'ground':'pad';ev.push(['land',v2])}
  if(S.t>900)S.end='time';
}
/* obstacle hitbox half-extents as multiples of o.r: [x, y]. Default [1, .8]. Keep in sync with the art in d_draw.js (tools/obstacles.html shows both). */
const HB={blimp:[1.1,.42],rocket:[.34,1],dust:[1.1,.7],panel:[.85,.55],kite:[.7,.8],paperplane:[1,.45],duster:[1,.6],heli:[1,.55],hotair:[.85,1]};
const hbOf=o=>HB[o.k]||[1,.8];
/* seeded world: obstacles by layer */
function rng(seed){let s=(seed*2654435761)>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296}}
function makeWorld(seed){
  const R=rng(seed+7),coins=[],fuel=[],obs=[],jets=[{y0:4000,y1:5500,f:2.2}];
  // coin trails rising diagonally
  for(let i=0;i<520;i++){const y=20+Math.pow(R(),1.35)*38000,x=-200+R()*(400+y*.9),n=4+((R()*4)|0),dx=R()<.5?0:4,dy=dx?2:4.5;
    for(let k=0;k<n;k++)coins.push({x:x+k*dx,y:y+k*dy,v:Math.round(5+y/600)})}
  for(let i=0;i<70;i++){const y=200+Math.pow(R(),1.15)*32000;fuel.push({x:-150+R()*(300+y*.8),y})}
  const add=(k,n,y0,y1,dmg,r)=>{for(let i=0;i<n;i++){const y=y0+R()*(y1-y0);obs.push(newObs(k,-200+R()*(400+y*.9),y,dmg,r,R()*7,(R()-.5)*(OSP[k]||2),(R()*5)|0))}};
  add('bird',80,25,900,1,4);add('balloon',45,40,4000,0,5);add('plane',30,1600,7500,2,9);add('jet',18,6000,13000,3,10);add('wballoon',40,8000,20000,1,6);add('ufo',10,14000,24000,2,8);add('meteor',45,18000,36000,3,7);add('sat',18,26000,40000,2,8);
  /* added later: appended so the layouts above stay identical for a given seed */
  add('kite',26,40,700,1,6);add('paperplane',26,30,1200,1,6);add('duster',8,60,500,2,9);
  add('hotair',10,800,6000,0,8);add('heli',12,1200,6000,2,9);add('blimp',8,1800,9000,2,14);
  add('rocket',12,12000,30000,3,7);add('dust',14,14000,32000,0,30);add('panel',14,22000,40000,2,10);
  return{coins,fuel,obs,jets};
}
/* Act 1 world (distance): the countryside to the right of the farm, laid out along x. Low obstacles, coin trails and fuel. */
function makeValley(seed){
  const R=rng(seed+11),coins=[],fuel=[],obs=[],jets=[];
  for(let i=0;i<700;i++){const x=25+Math.pow(R(),1.3)*40000,y=5+Math.pow(R(),1.7)*Math.min(500,25+x*.07),n=4+((R()*4)|0),dy=R()<.5?0:1.2;
    for(let k=0;k<n;k++)coins.push({x:x+k*4,y:y+k*dy,v:Math.max(2,Math.round(2+x/2500))})}
  for(let i=0;i<60;i++){const x=150+R()*30000;fuel.push({x,y:10+R()*Math.min(350,x*.05)})}
  const add=(k,n,x0,x1,ymax,dmg,r)=>{for(let i=0;i<n;i++){const x=x0+R()*(x1-x0),y=8+R()*Math.min(ymax,10+x*.06);obs.push(newObs(k,x,y,dmg,r,R()*7,(R()-.5)*(OSP[k]||2),(R()*5)|0))}};
  add('bird',120,60,30000,250,1,4);add('balloon',60,100,30000,300,0,5);add('kite',40,80,8000,120,1,6);add('paperplane',40,60,20000,200,1,6);
  add('duster',14,300,25000,60,2,9);add('hotair',16,800,30000,400,0,8);add('heli',10,2000,30000,350,2,9);add('blimp',6,4000,30000,500,2,14);
  return{coins:coins.map(c=>(c.v=1,c)),fuel,obs,jets,valley:1};   /* Act 1 coins are worth $1 (the reference game has none) */
}
/* Autopilots shared by the hangar estimate and tools/sim.js. 'alt' = straight up (Act 2), 'dist' = long and low (Act 1).
   Returns the pitch input; may fire a boost. */
const AIM={alt:86*Math.PI/180,dist:25*Math.PI/180};
function pilot(S,mode){
  const va=Math.atan2(S.vy,S.vx),sp=Math.hypot(S.vx,S.vy),K=S.K,fl=fuelLeft(S)>0;let tg;
  if(S.act===1){const X=K.a1,sk=Math.atan(X.gl.s),spd=sp/A1P.U;
    if(mode==='alt')tg=fl?1.35:S.vy>0?S.th:-sk;
    else{tg=fl?.42:-sk-.01;if(spd>X.gl.m*.92)tg=.05;if(S.y<6&&S.vy<0)tg=-.03}
    if(S.wallX&&S.x<S.wallX&&S.wallX-S.x<Math.max(120,S.y*3)&&S.y>6)tg=Math.atan2(4-S.y,S.wallX-S.x);
    if(S.boosts>0&&!fl&&spd<X.gl.g*.8&&S.vy<0)useBoost(S);
    return Math.max(-1,Math.min(1,wrap(tg-S.th)*6))}
  if(mode==='dist'){tg=fl?.52:va+.14;if(S.y<15&&S.vy<0)tg=Math.max(tg,va+.25);if(S.wallX&&S.x<S.wallX&&S.wallX-S.x<Math.max(120,S.y*3)&&S.y>6){tg=Math.atan2(4-S.y,S.wallX-S.x)}if(S.boosts>0&&!fl&&S.vy<0&&sp<K.v0*.8)useBoost(S)}
  else{tg=fl?88*Math.PI/180:va;if(S.boosts>0&&!fl&&S.vy<25)useBoost(S)}
  return Math.max(-1,Math.min(1,wrap(tg-S.th)*4));
}
/* what this gear would do on an ideal empty flight: metres up ('alt') or metres across ('dist') */
function predictStats(g,rs,mode){const S=newRun(statsOf(g,rs)),ev=[];S.noFall=true;S.act=1;launch(S,AIM[mode]);let n=0;
  while(!S.end&&n++<40000){ev.length=0;flyStep(S,{pitch:pilot(S,mode)},1/30,null,ev)}return{dist:S.dist,maxAlt:S.maxAlt,maxV:S.maxV,air:S.air}}
function predictFlight(g,rs,mode){
  const S=newRun(statsOf(g,rs)),ev=[];if(mode==='dist'){S.noFall=true;S.act=1}launch(S,AIM[mode]);let n=0;
  while(!S.end&&n++<40000){ev.length=0;flyStep(S,{pitch:pilot(S,mode)},1/30,null,ev)}
  return mode==='dist'?S.dist:S.maxAlt;
}
/* Daily Sky Challenge course: the date-seeded world plus a fixed winding route of coin arcs, fuel and hazards up to `top` m.
   Pure function of (seed, top): everyone gets the same layout on the same date. Course coins carry d:1. */
const DHAZ=[[900,[['bird',1,4],['kite',1,6],['paperplane',1,6]]],[6000,[['plane',2,9],['heli',2,9]]],[13000,[['jet',3,10],['blimp',2,14]]],[20000,[['ufo',2,8],['wballoon',1,6],['rocket',3,7]]],[26000,[['meteor',3,7],['panel',2,10]]],[1e9,[['sat',2,8],['panel',2,10]]]];
function makeDaily(seed,top){
  const W=makeWorld(seed),R=rng(seed*13+5),p1=R()*6.28,p2=R()*6.28;W.daily=1;
  const cx=y=>Math.sin(y/420+p1)*Math.min(70,8+y*.012)+Math.sin(y/1500+p2)*Math.min(140,y*.01);
  let y=70,n=0;
  while(y<top){const v=Math.max(3,Math.round(y*.0025)),gap=3+y*.004,x0=cx(y),w=R()<.5?-1:1;
    for(let k=0;k<5;k++){const yy=y+k*gap;W.coins.push({x:cx(yy)+w*Math.sin(k/4*Math.PI)*4,y:yy,v,d:1})}
    const dy=30+y*.06;
    if(n%2===1){const L=DHAZ.find(h=>y<h[0])[1],[k,dmg,r]=L[(R()*L.length)|0],hy=y+dy*.55,side=R()<.5?-1:1;
      W.obs.push(newObs(k,cx(hy)+side*(r*.4+R()*8),hy,dmg,r,R()*7,(R()-.5)*4,(R()*5)|0))}
    if(n%4===3){const fy=y+dy*.3;W.fuel.push({x:cx(fy)+(R()<.5?-1:1)*(10+R()*10),y:fy})}
    y+=dy;n++}
  return W;
}
/* horizontal speed spread per kind (m/s, centred on 0) */
const OSP={plane:60,bird:6,paperplane:28,duster:50,blimp:8,heli:14,panel:6,hotair:3,dust:4,rocket:6};
/* each kind's motion code (0 = straight drift at o.sp). Moving kinds keep o.vx/o.vy for the collision-course warning (see obsVel). */
const MOV={meteor:1,kite:2,paperplane:3,hotair:4,heli:5,rocket:6};
/* every obstacle is made here so they all share one object shape (keeps stepWorld/flyStep fast) */
const newObs=(k,x,y,dmg,r,ph,sp,c,warn)=>({k,x,y,dmg,r,ph,sp,c,m:MOV[k]||0,t:0,vx:sp,vy:0,y0:y,got:0,in:0,warn:warn|0,dng:0});
const obsVel=o=>o.m?[o.vx,o.vy]:[o.sp,0];
function stepWorld(W,dt){for(const o of W.obs){const m=o.m;if(!m){o.x+=o.sp*dt;continue}
  const t=o.t+=dt;let vx=o.sp,vy=0;
  if(m===1){vx=o.sp*20;vy=-30}
  else if(m===2){vx=Math.cos(t*1.3+o.ph)*3;vy=Math.sin(t*2.1+o.ph)*1.5}                   // kite: tugged around on its string
  else if(m===3){vx=o.sp+(o.sp<0?-6:6);vy=-1.5+Math.sin(t*1.5+o.ph)*4}                    // paper plane: glides down in gentle swoops
  else if(m===4)vy=1.2;                                                                    // hot-air balloon drifts upward
  else if(m===5)vy=Math.sin(t*1.2+o.ph)*2.5;                                              // helicopter hovers and bobs
  else if(m===6){vy=55;if(o.y>o.y0+4000)o.y-=8000}                                         // research rockets launch, loop back far below
  o.vx=vx;o.vy=vy;o.x+=vx*dt;o.y+=vy*dt}}
const PAYB={alt:.2,dist:.06,spd:.5,time:1},PAY1={alt:.4,dist:1,spd:.3,time:1};
/* ===== Act 1 economy: Learn to Fly 1's rules, written in our own code (permission: docs/PERMISSIONS.md, sources: docs/ECONOMY_PROVENANCE.md).
   Our metres and km/h are mapped to the reference units with KD/KA/KV (calibrated with tools/sim.js). ===== */
const A1={KD:1,KA:1,KV:1/(3.6*A1U),SM:[1,1,1,1,1],
  STAGES:[{d:40,a:10,v:45,t:5},{d:200,a:25,v:70,t:8},{d:650,a:45,v:100,t:15},{d:1500,a:100,v:150,t:25},{d:4000,a:225,v:225,t:35}],
  REWARD:[25,100,500,2000,5000],OPEN:[0,2,6,10,16],FINISH:6000,FIN_M:1,FINISH_PAY:10000,WALL_V:90};
const A1G=['d','a','v','t'],A2CUR=8.5;
/* goal k of stage s as a threshold in OUR units: metres, metres, km/h, seconds */
/* SM: per-stage difficulty factor (our gear starts relatively stronger, so early goals are raised to spread them out) */
const A1DMIN=[45,0,0,0,0];   /* the first two landmarks need room beside the launch pad */
const a1Need=(s,k)=>{const g=A1.STAGES[s],m=A1.SM[s];return k===0?Math.max(A1DMIN[s],m*g.d/A1.KD):m*(k===1?g.a/A1.KA:k===2?g.v/A1.KV:g.t)};
/* the hay-bale wall: speed needed to smash it drops as earlier hits knock bales loose (knock 0..1, saved between flights) */
const wallNeed=knock=>A1.WALL_V*(1-.6*Math.min(1,knock||0));
const wallAfterHit=(knock,frac)=>Math.min(1,(knock||0)+.15+.25*frac);
const a1Done=G=>G.reduce((n,x)=>n+(x?1:0),0);
const a1Open=G=>A1.OPEN.filter(o=>a1Done(G)>=o).length;          /* how many stages are open */
/* goals newly met by a flight (S: maxAlt, dist, maxV, air); G = saved 20 flags. Returns [{s,k,pay}] */
function a1Check(G,S){const out=[],open=a1Open(G),st=[S.dist,S.maxAlt,S.maxV*3.6,S.air];
  for(let s=0;s<open;s++)for(let k=0;k<4;k++){const i=s*4+k;if(!G[i]&&st[k]>=a1Need(s,k))out.push({s,k,pay:A1.REWARD[s]})}return out}
/* the day's pay: (distance pay + height pay) x air-time multiplier; speed only pays through goals */
function a1Pay(S){const d=S.dist*A1.KD,a=S.maxAlt*A1.KA;let td=1+d/1000;if(td>2)td=2-(d-1000)/1500;if(td<.5)td=.5;const ta=Math.min(2,1+a/50);
  const D=Math.round(d*.4*td),A=Math.round(a*2*ta),dur=Math.max(10,Math.round(9.5+.6*S.air-.5));return{D,A,mult:dur/10,total:Math.round((D+A)*dur/10)}}
/* Act 1 air-time bonus: every AIR_S seconds aloft adds +1x of the height+distance pay (long glides pay much more, so income grows steeply) */
const AIR_S=40,airBonus=t=>Math.max(0,t)/AIR_S;
function payout(S){const kmh=S.maxV*3.6,c=S.K.cash,PAY=S.act===1?PAY1:PAYB;
  if(S.act===1){const p=a1Pay(S),D=Math.round(p.D*c),A=Math.round(p.A*c),T=Math.round((D+A)*p.mult)-D-A;
    const r=[['Distance',Math.round(S.dist),'m',D],['Max height',Math.round(S.maxAlt),'m',A],['Top speed',Math.round(kmh),'km/h',0],['Air time',Math.round(S.air),'s',T],['Coins',S.coins,'',S.coins]];for(const b of S.bonus)r.push([b[0],'','',b[1]]);return r}
  const cu=S.cur||1;const r=[['Max height',Math.round(S.maxAlt),'m',Math.round(S.maxAlt*PAY.alt*c*cu)],['Distance',Math.round(S.dist),'m',Math.round(S.dist*PAY.dist*c*cu)],['Top speed',Math.round(kmh),'km/h',Math.round(kmh*PAY.spd*c*cu)],['Air time',Math.round(S.air),'s',S.act===1?Math.round((S.maxAlt*PAY.alt+S.dist*PAY.dist)*c*airBonus(S.air)):Math.round(S.air*PAY.time*c*cu)],['Coins',S.coins,'',S.coins]];for(const b of S.bonus)r.push([b[0],'','',b[1]]);return r}
const MILES={alt:[25,50,100,200,400,700,1000,1500,2500,4000,6000,8000,10000,13000,16000,20000,24000,27000,30000,35000,40000],dist:[100,250,500,1000,2500,5000,10000,20000,40000,70000,100000],spd:[100,150,200,300,500,800,1200,1800,2500,3500,5000],time:[10,20,30,60,120,240,400]};
const MILE_PAY={alt:.3,dist:.15,spd:.3,time:6};
if(typeof module!=='undefined')module.exports={MOUNTS,mountsOf,DROP_WIN,canDrop,inDropWin,dropStage,wallNeed,wallAfterHit,A2CUR,predictStats,A1,a1Need,a1Done,a1Open,a1Check,a1Pay,LADDER,stepPrice,makeValley,pilot,predictFlight,AIM,PAYB,PAY1,SPECIAL,chargeMul,deployChute,HB,hbOf,newObs,obsVel,makeDaily,G,ITEMS,itemCost,upCost,statsOf,RESEARCH,rpCost,LAYERS,SPACE,newRun,launch,flyStep,useBoost,makeWorld,stepWorld,payout,MILES,MILE_PAY,wrap,fuelLeft,rhoAt};
