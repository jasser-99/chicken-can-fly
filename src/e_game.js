/* ===================== game state ===================== */
const CATS=['launcher','body','engine','fins','boost'];
let screen='title',S=null,Wd=null,K=null,cam={x:0,y:20,sc:14},aimAng=Math.PI/3,aiming=false,drag=null,warp=1,shake=0,endT=0,flightEv=[],sonicDone=false,hudT=0,skipReq=false,inp={pitch:0,boost:false},keys={};
let run={miles:[],ach:[],layers:[],rpGain:0,balloons:0,fuel:0,boostsUsed:0,stagesDropped:0,burned:false};
const ACH=[
 ['first','First Flight','Launch for the first time',50,1,()=>save.st.flights>=1],
 ['f10','Frequent Flyer','Launch 10 times',200,1,()=>save.st.flights>=10],
 ['f50','Sky Regular','Launch 50 times',1500,2,()=>save.st.flights>=50],
 ['f150','Air Miles','Launch 150 times',8000,3,()=>save.st.flights>=150],
 ['a100','Above the Barn','Reach 100 m',60,1,r=>r.alt>=100],
 ['a1k','Cloud Puncher','Reach 1,000 m',400,1,r=>r.alt>=1000],
 ['a5k','Thin Air','Reach 5,000 m',2500,2,r=>r.alt>=5000],
 ['a10k','Ten Klicks Up','Reach 10,000 m',8000,2,r=>r.alt>=10000],
 ['a20k','Mesospheric','Reach 20,000 m',25000,3,r=>r.alt>=20000],
 ['space','Astro-Hog','Reach space',60000,5,r=>r.alt>=SPACE],
 ['d1k','Cross-Country','Fly 1 km',150,1,r=>r.dist>=1000],
 ['d10k','Long Haul','Fly 10 km',1500,1,r=>r.dist>=10000],
 ['d50k','Continental','Fly 50 km',9000,2,r=>r.dist>=50000],
 ['d100k','Around the Bend','Fly 100 km',20000,3,r=>r.dist>=100000],
 ['s300','Zoomies','Hit 300 km/h',150,1,r=>r.spd>=300],
 ['sonic','Sound Barrier','Break the sound barrier',3000,2,r=>r.spd>=1235],
 ['s3k','Hypersonic Hog','Hit 3,000 km/h',12000,3,r=>r.spd>=3000],
 ['t60','Hang Time','Stay airborne 60 s',500,1,r=>r.time>=60],
 ['t300','Frequent Glider','Stay airborne 5 minutes',6000,2,r=>r.time>=300],
 ['c100','Pocket Change','Collect $100 of coins in one flight',200,1,r=>r.coins>=100],
 ['c1k','Coin Shower','Collect $1,000 of coins in one flight',4000,2,r=>r.coins>=1000],
 ['ctot','Piggy Bank','Collect $20,000 of coins in total',6000,2,()=>save.st.coins>=20000],
 ['boom','Kaboom','Lose your whole hull',100,1,r=>r.end==='boom'],
 ['tough','Thick-Skinned','Survive 5 hits in one flight',2500,2,r=>r.hits>=5&&r.end!=='boom'],
 ['close','Saved Your Bacon','Land with 1 hull left after a hit',800,1,r=>r.hp===1&&r.hits>0&&r.end!=='boom'],
 ['loop','Loop-de-Loop','Do a full loop',150,1,r=>r.loops>=1],
 ['loop5','Aerobatic Hog','Do 5 loops in one flight',2000,2,r=>r.loops>=5],
 ['pop5','Party Crasher','Pop 5 balloons in one flight',1200,2,r=>r.balloons>=5],
 ['fuel3','Pit Stop','Grab 3 fuel cans in one flight',2500,2,r=>r.fuel>=3],
 ['stage3','Shedding Weight','Drop 3 stages in one flight',6000,2,r=>r.stagesDropped>=3],
 ['boost3','Kick Kick Kick','Use 3 boosts in one flight',3000,2,r=>r.boostsUsed>=3],
 ['noeng','Look, No Rocket','Reach 250 m without an engine',1500,2,r=>r.alt>=250&&!r.eng],
 ['ufo','Close Encounter','Bump into a UFO',3000,2,r=>r.hitK.ufo],
 ['meteor','Rock Bottom','Get hit by a meteor',6000,2,r=>r.hitK.meteor],
 ['sat','Space Junk','Clip a satellite',9000,2,r=>r.hitK.sat],
 ['jet','Wingman','Bump into a fighter jet',2500,2,r=>r.hitK.jet],
 ['kite','Kite Fight','Tangle with a kite',300,1,r=>r.hitK.kite],
 ['bounce','Bouncy Castle','Bounce off a hot-air balloon',1200,1,r=>r.bounces>=1],
 ['dust','Dust Bunny','Fly through a cosmic dust cloud',8000,2,r=>r.dust>=1],
 ['tier','Top of the Line','Own a top-tier part',10000,2,()=>CATS.some(c=>(save.own[c]||[]).length>=ITEMS[c].length)],
 ['style1','Dressed Up','Equip a hat',500,1,()=>!!(save.cos&&save.cos.hat)],
 ['perfl','Bullseye Blast','Get a PERFECT LAUNCH from the Charge Cannon',4000,2,r=>!!r.perfL],
 ['chute','Gentle Descent','Float down under a parachute',2000,1,r=>!!r.chute],
 ['maxup','Fully Tuned','Fully upgrade a part',300,1,()=>CATS.some(c=>(save.own[c]||[]).some(l=>l>=3))],
 ['st4','Four Stages','Fit 4 rocket stages',20000,3,()=>save.stages>=4],
 ['res','Guinea Pig','Max out any research',2000,2,()=>Object.keys(RESEARCH).some(k=>(save.rs[k]||0)>=RESEARCH[k].max)],
 ['classic1','Long Way Round','Clear a Classic goal',3000,2,()=>(save.cl||0)>=1],
 ['classicAll','Distance Legend','Clear every Classic goal',40000,5,()=>(save.cl||0)>=CLASSIC.length],
 ['piano','Piano Mover','Deliver the Grand Piano to space',80000,6,()=>!!(save.pl||{})[4]],
 ['daily3','Triple Star','Earn all 3 daily stars in one day',3000,2,()=>!!save.daily&&save.daily.got.every(Boolean)],
 ['streak5','Creature of Habit','Keep a 5-day daily streak',6000,3,()=>(save.dStreak||0)>=5],
 ['resall','Mad Scientist','Max out all research',30000,5,()=>Object.keys(RESEARCH).every(k=>(save.rs[k]||0)>=RESEARCH[k].max)]
];
/* Story chapters. Act 1 (k:'dist'): fly FAR past landmarks across the valley. Act 2 (k:'alt'): climb through the sky to space. */
const CHAPTERS=[['Duck Pond',A1.STAGES[0].d/A1.KD,'Pip skims past the duck pond. The ducks get splashed.','dist'],['Cornfield',A1.STAGES[1].d/A1.KD,'Pip zooms over the cornfield. A scarecrow waves its hat.','dist'],['Old Windmill',A1.STAGES[2].d/A1.KD,'Pip whooshes past the old windmill. Its sails spin faster.','dist'],['River Crossing',A1.STAGES[3].d/A1.KD,'Pip crosses the river and stays clean. For once.','dist'],['County Fair',A1.STAGES[4].d/A1.KD,'Pip sails over the county fair. Everyone looks up.','dist'],['Hay-Bale Wall',A1.FINISH*A1.FIN_M/A1.KD,'Pip bursts through the hay-bale wall! The valley is done. Next stop: the sky!','dist']].concat([['High Sky',1600,'The barn is a tiny red dot now.'],['Thunderhead',2700,'Lightning crackles nearby. Pip keeps climbing.'],['Storm Top',3100,'Pip pops out above the storm. Sunshine again!'],['Jet Stream',3450,'Wind rushes past at jet speed. Hold on to your ears!'],['Ice Clouds',3700,'Ice crystals sparkle on the fins. Brrr.'],['Upper Sky',7800,'The sky turns deep blue. Pip feels very small.'],['Airliner Lane',12000,'An airliner drifts by. A kid presses their nose to the window.'],['Stratosphere',15500,'The sky goes dark and quiet. Pip whispers.'],['Weather Balloons',19500,'Weather balloons drift by. Pip waves at one.'],['Mesosphere',23000,'Shooting stars whizz by. Pip makes a wish.'],['SPACE',30000,'Pip floats among the stars. Pigs CAN fly.']].map(c=>c.concat('alt'))).map((c,i)=>({n:c[0],y:c[1],f:c[2],k:c[3],cash:[0,0,0,0,0,A1.FINISH_PAY,...[1000,1500,2500,4000,6000,9000,12000,16000,20000,25000,80000].map(v=>v*A2CUR)][i],rp:[1,2,2,3,4,5,3,3,4,5,6,7,8,9,10,11,12][i],fin:i===5}));
CHAPTERS.forEach((c,i)=>{if(c.k==='dist'&&!c.fin)c.y=a1Need(i,0)});
const NL=CHAPTERS.filter(c=>c.k==='dist').length;   /* landmarks in Act 1 */
try{ART.setLandmarks(CHAPTERS.filter(c=>c.k==='dist').map((c,i)=>({x:c.fin?A1.FINISH*A1.FIN_M/A1.KD:a1Need(i,0),n:c.n,i})))}catch(e){}
const actOf=()=>save.chap<NL?1:2;
const bestOf=c=>c.k==='dist'?save.best.dist:save.best.alt;
const chVal=(c,alt,dist)=>c.k==='dist'?dist:alt;
/* ===== Act 1 goals (Learn to Fly 1 rules, see docs/ECONOMY_PROVENANCE.md): each landmark is a stage with 4 one-time goals ===== */
const G1N=['Fly','Climb','Hit','Stay up'],G1I=['dist','alt','speed','time'];
/* display units: imperial (ft, mph; default) or metric (m, km/h). Physics stays metric; only text converts */
const IMP=()=>save.units!=='met',dL=m=>IMP()?m*3.28084:m,dS=k=>IMP()?k/1.609344:k,uL=()=>IMP()?'ft':'m',uS=()=>IMP()?'mph':'km/h';
const fL=m=>fmt(dL(m))+' '+uL(),fS=k=>fmt(dS(k))+' '+uS();
const uCv=(v,u)=>u==='m'?[dL(v),uL()]:u==='km/h'?[dS(v),uS()]:[v,u];
/* unit words inside fixed texts (achievement descriptions) */
const uTxt=t=>IMP()?t.replace(/([\d,.]+) (km\/h|km|m)(?![a-z])/g,(_,n,u)=>{const v=+n.replace(/,/g,'');return u==='km/h'?fS(v):u==='km'?(v*.621371<10?(v*.621371).toFixed(1):fmt(v*.621371))+' mi':fL(v)}):t;
function refreshUnits(){for(const id of['tUnit','hUnit']){const b=$(id);if(b){b.textContent=IMP()?'MPH':'KM/H';b.setAttribute('aria-label','Units: '+(IMP()?'feet and mph':'metres and km/h'))}}
  document.querySelectorAll('.uL').forEach(e=>e.textContent=uL());document.querySelectorAll('.uS').forEach(e=>e.textContent=uS().toUpperCase())}
const g1Txt=(s2,k)=>{const v=a1Need(s2,k);return `${G1N[k]} ${k<2?fL(v):k===2?fS(v):fmt(v)+' s'}`};
const g1Arr=()=>{if(!Array.isArray(save.g1))save.g1=[];return save.g1};
const curOf=()=>actOf()===1?1:A2CUR;                                   /* Act 2 money scale */
const achCash=a=>Math.round(a[3]*(actOf()===1?.1:A2CUR));             /* Act 1 pays 10% achievement cash (the reference has none) */
const wallX=()=>A1.FINISH*A1.FIN_M/A1.KD;
/* chapter done? sky: height; landmark k: its distance goal; finale: the wall smashed */
const chDone=(c,i)=>c.k==='alt'?S.maxAlt>=c.y:c.fin?!!S.wallBroken:!!g1Arr()[i*4];

function newSave(){return{g1:[],wallKnock:0,chapV:4,cash:0,rp:0,day:1,own:{launcher:[0],body:[0],fins:[0],engine:[],boost:[]},stages:1,rs:{},best:{alt:0,dist:0,spd:0,time:0},miles:{alt:0,dist:0,spd:0,time:0},chap:0,ach:{},space:0,tut:{},mute:false,st:{flights:0,coins:0}}}
/* active ladder part: save.equip[c] picks an owned tier (default: the newest). 'sp' = the special part for that slot (#1) */
const act=c=>{const o=save.own[c];if(!o||!o.length)return -1;const e=save.equip&&save.equip[c];return typeof e==='number'&&e>=0&&e<o.length?e:o.length-1};
const topOf=c=>{const o=save.own[c];return o&&o.length?o.length-1:-1};
const spOwned=c=>!!(SPECIAL[c]&&save.sp&&save.sp[c]);
const spOn=c=>spOwned(c)&&!!save.equip&&save.equip[c]==='sp';
function setEq(c,v){save.equip=save.equip||{};if(v==null)delete save.equip[c];else save.equip[c]=v}
function gearOf(){const g={stages:save.stages};for(const c of CATS){const i=act(c);g[c]=spOn(c)?[SPECIAL[c].i,0]:i<0?null:[i,save.own[c][i]]}return g}
/* ===== cosmetics (#2): [name, price, unlocking achievement]; index 0 = none. Looks only: no stat changes ===== */
const COS={
  hat:[['No hat',0],['Party Hat',5000],['Propeller Beanie',12000],['Chef Hat',20000],['Cowboy Hat',35000],['Viking Helmet',60000],['Crown',150000],['Space Helmet',0,'a20k'],['Halo',0,'space']],
  trail:[['Plain exhaust',0],['Mud Splats',5000],['Bubbles',15000],['Confetti',30000],['Sparkles',60000],['Rainbow',120000],['Comet',0,'sonic']],
  paint:[['Factory',0],['Fire Truck',8000],['Mint',18000],['Tiger',40000],['Midnight',90000],['Gold Rush',0,'ctot']]};
const COS_N={hat:'Hats',trail:'Trails',paint:'Paint'};
function cosOf(){let c=save.cos;if(!c||typeof c!=='object')c=save.cos={};c.own=c.own||{};for(const k in COS){c.own[k]=c.own[k]||{};if(!(c[k]>=0&&c[k]<COS[k].length))c[k]=0}return c}
const cosHas=(k,i)=>i===0||!!cosOf().own[k][i]||!!(COS[k][i][2]&&save.ach[COS[k][i][2]]);

/* ===================== UI helpers ===================== */
const ic=(n,c='')=>`<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const rm=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const narrow=()=>{try{return matchMedia('(max-width:760px),(max-height:500px)').matches}catch(e){return false}};
function tween(d,f,done){const t0=performance.now();let id=0;const st=n=>{const k=Math.min(1,(n-t0)/d);f(1-Math.pow(1-k,3));if(k<1)id=requestAnimationFrame(st);else if(done)done()};id=requestAnimationFrame(st);return()=>cancelAnimationFrame(id)}
function replay(el,c){if(!el)return;el.classList.remove(c);void el.offsetWidth;el.classList.add(c)}
const shown={};
function counter(id,v){const el=$(id);if(!el)return;const from=shown[id];shown[id]=v;if(from===undefined||from===v||rm()){el.textContent=fmt(v);return}
  if(el._c)el._c();replay(el.parentNode,'bump');el._c=tween(Math.min(900,350+Math.abs(v-from)/20),k=>{el.textContent=fmt(from+(v-from)*k)})}

/* ===================== screens ===================== */
function show(id){for(const s of['sTitle','sHangar','hud']){const e=$(s),on=s===id;if(on&&e.hidden){e.hidden=false;replay(e,'scrIn')}else if(!on)e.hidden=true}
  document.body.dataset.scr=id;replay($('wipe'),'go');$('toasts').innerHTML=''}
function goTitle(){screen='title';show('sTitle');loopsOff();MUS.play('farm');const f=Math.min(1,save.chap/CHAPTERS.length);
  $('tProg').innerHTML=save.st.flights?`${ic('flag')}<span>Chapter ${Math.min(save.chap+1,CHAPTERS.length)}/${CHAPTERS.length}</span><i class="mini"><u style="width:${(f*100).toFixed(0)}%"></u></i><span>${actOf()===1?ic('dist'):ic('alt')} ${fL(actOf()===1?save.best.dist:save.best.alt)}</span>`:'';$('tProg').hidden=!save.st.flights}
let tab='parts',mode='story',plTier=1,sbOpt={inf:false,lowg:false,noobs:false,thr:false};
const CLASSIC=[5000,15000,40000,80000,150000],PL_MASS=[0,.07,.14,.21,.28],PL_NAME=['','Wooden Crate','Steel Crate','Safe','Grand Piano'];
/* ===== Daily Sky Challenge: date-seeded course (device clock, no network), 3 stars, streak ===== */
const dayKey=(d=new Date())=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
const prevKey=k=>{const d=new Date(Math.floor(k/10000),Math.floor(k/100)%100-1,k%100);d.setDate(d.getDate()-1);return dayKey(d)};
const nice=v=>{const p=Math.pow(10,Math.max(0,Math.floor(Math.log10(Math.max(1,v)))-1));return Math.max(p,Math.round(v/p)*p)};
const DSTAR_RP=2;
/* today's targets are fixed when the day starts (they scale with your best height, then stay put) */
function dailyInfo(){const key=dayKey();let D=save.daily;
  if(!D||D.key!==key){const Y=nice(clamp(save.best.alt*.85,150,32000)),H=nice(Math.max(100,Y*.6)),W2=makeDaily(key,Y*1.15),sum=W2.coins.reduce((a,c)=>a+(c.d&&c.y<Y?c.v:0),0);
    D=save.daily={key,X:nice(Math.max(20,sum*.4)),Y,H,got:[0,0,0]}}
  if(save.dLast&&save.dLast!==key&&save.dLast!==prevKey(key))save.dStreak=0;   // missed a day
  return D}
const dailyStars=D=>D.got.filter(Boolean).length;
const DLAB=D=>[`Collect $${fmt(D.X)} of coins`,`Reach ${fL(D.Y)}`,`Reach ${fL(D.H)} with 0 hits`];
const MODES={story:{n:'Story',d:()=>actOf()===1?'Act 1: fly as FAR as you can across the valley, past every landmark.':'Act 2: climb through every layer of the sky and reach space.',ok:()=>true},
  daily:{n:'Daily',d:()=>{dailyInfo();return `Today's sky is the same for everyone. Each star pays ${DSTAR_RP} RP once a day.${save.dStreak?` Streak: ${save.dStreak} day${save.dStreak>1?'s':''}.`:''}`},ok:()=>save.chap>=1,lock:'Reach the Treetops'},
  classic:{n:'Classic',d:()=>`Fly as FAR as you can. No early landing, distance pays triple. Next goal: ${fL(CLASSIC[Math.min(CLASSIC.length-1,save.cl||0)])}.`,ok:()=>save.chap>=NL,lock:'Finish Act 1'},
  payload:{n:'Payload',d:()=>'Haul heavy cargo all the way to space. Pays extra per kg.',ok:()=>!!save.space,lock:'Reach space'},
  sandbox:{n:'Sandbox',d:()=>'Mess with physics. No earnings.',ok:()=>!!save.space,lock:'Reach space'}};
function renderModes(){const M=$('modes');if(!MODES[mode].ok())mode='story';const ks=Object.keys(MODES);
  M.innerHTML=`<div class="seg" style="--n:${ks.length};--k:${ks.indexOf(mode)}"><i class="segInd"></i>${ks.map(k=>`<button class="mb ${k===mode?'on':''} ${MODES[k].ok()?'':'lock'}" data-m="${k}" aria-pressed="${k===mode}">${MODES[k].ok()?'':ic('lock')}${MODES[k].n}${k==='daily'&&MODES[k].ok()?`<small class="dcount">${dailyStars(dailyInfo())}/3</small>`:''}</button>`).join('')}</div><div class="mdesc" id="mDesc"></div><div id="mExtra"></div>`;
  M.querySelectorAll('.mb').forEach(b=>b.onclick=()=>{const k=b.dataset.m;SND.click();if(!MODES[k].ok()){toast(`Locked: ${MODES[k].lock}`,'lock');return}mode=k;
    M.querySelector('.seg').style.setProperty('--k',ks.indexOf(k));M.querySelectorAll('.mb').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});modeDetail();drawPreview()});
  modeDetail()}
function goalBoard(){const G=g1Arr(),op=a1Open(G),done=a1Done(G);let h='<div class="gboard">';
  for(let s2=0;s2<5;s2++){const c=CHAPTERS[s2];
    if(s2>=op){h+=`<div class="gstage lock">${ic('lock')}<b>${c.n}</b><span>Opens at ${A1.OPEN[s2]} goals (you have ${done})</span></div>`;break}
    h+=`<div class="gstage"><b>${c.n}</b><span class="gpay">${ic('coin')}${fmt(A1.REWARD[s2])} each</span><div class="gchips">${[0,1,2,3].map(k=>`<span class="gch ${G[s2*4+k]?'done':''}">${ic(G[s2*4+k]?'check':G1I[k])}${g1Txt(s2,k)}</span>`).join('')}</div></div>`}
  if(save.chap===NL-1)h+=`<div class="gstage fin">${ic('flag')}<b>Finale</b><span>Smash the hay-bale wall at ${fL(wallX())}: arrive at ${fS(wallNeed(save.wallKnock))} or more</span></div>`;
  return h+'</div>'}
function modeDetail(){
  $('mDesc').innerHTML=MODES[mode].ok()?MODES[mode].d():'';
  const X=$('mExtra');
  X.innerHTML=(mode==='story'&&actOf()===1?goalBoard():'')+(mode==='payload'?'<div class="chips">'+[1,2,3,4].map(t=>`<button class="chip ${t===plTier?'on':''} ${(save.pl||{})[t]?'done':''}" data-p="${t}">${PL_NAME[t]}</button>`).join('')+'</div>':'')+
    (mode==='daily'?(()=>{const D=dailyInfo();return '<div class="dstars">'+DLAB(D).map((l,i)=>`<div class="dstar ${D.got[i]?'on':''}">${ic(D.got[i]?'star':'flag')}<span>${l}</span></div>`).join('')+'</div>'})():'')+
    (mode==='sandbox'?'<div class="chips">'+[['inf','Infinite fuel'],['lowg','Low gravity'],['noobs','No obstacles'],['thr','Double thrust']].map(([k,n])=>`<button class="chip ${sbOpt[k]?'on':''}" data-s="${k}">${n}</button>`).join('')+'</div>':'');
  X.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{SND.click();plTier=+b.dataset.p;modeDetail();drawPreview()});
  X.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{SND.click();sbOpt[b.dataset.s]=!sbOpt[b.dataset.s];modeDetail()});
  $('bLaunch').innerHTML=`${ic('rocket')}<span>LAUNCH${mode!=='story'?`<small>${MODES[mode].n.toUpperCase()} MODE</small>`:''}</span>`}
function goHangar(){screen='hangar';show('sHangar');loopsOff();MUS.play('farm');S=null;warnings=[];renderHangar();$('sHangar').scrollTop=0;if(save.wb&&!save.wbShown){save.wbShown=1;toast('Welcome back! Your next flight pays double','coin')}}
function toast(html,icon='star'){const T=$('toasts');while(T.children.length>=3)T.firstChild.remove();const t=document.createElement('div');t.className='toast';t.innerHTML=`<span class="tic">${ic(icon)}</span><span>${html}</span>`;T.appendChild(t);setTimeout(()=>t.classList.add('out'),2400);setTimeout(()=>t.remove(),2800)}
function nextChapter(){return CHAPTERS[save.chap]}

/* ===================== hangar: parts ===================== */
let MAXK=null,lastBuy=null,achSeen=null;
function maxK(){if(MAXK)return MAXK;const g={stages:4};for(const c of CATS)g[c]=[ITEMS[c].length-1,3];const rs={};for(const k in RESEARCH)rs[k]=RESEARCH[k].max;return MAXK=statsOf(g,rs)}
// [icon, label, value(k), format, lowerIsBetter]
const SD={
  launcher:[['speed','Launch speed',k=>k.v0*3.6,v=>fS(v)]],
  body:[['stack','Stage mounts',k=>k.mounts,v=>fmt(v)],['hull','Hull',k=>k.hp,v=>fmt(v)],['wind','Drag',k=>k.cd*1e4,v=>v.toFixed(1),1]],
  engine:[['flame','Thrust',k=>k.th,v=>fmt(v)],['fuel','Burn / stage',k=>k.fuel,v=>v.toFixed(1)+' s']],
  fins:[['loop','Turn',k=>k.rot,v=>v.toFixed(1)],['wind','Lift',k=>k.kl*1e4,v=>fmt(v)]],
  boost:[['boost','Kicks',k=>k.nb,v=>fmt(v)],['speed','Kick power',k=>k.bp*3.6,v=>'+'+fS(v)]],
  stages:[['stack','Stages',k=>k.nst,v=>fmt(v)],['fuel','Total burn',k=>k.fuel*k.nst,v=>v.toFixed(1)+' s']]};
function sFrac(c,j,v){const d=SD[c][j],M=maxK();if(d[4]){const mn=M.cd*1e4;return clamp(Math.log(46/v)/Math.log(46/mn),0,1)}const mx=d[2](c==='stages'?Object.assign({},M,{nst:4}):M);return clamp(mx?v/mx:0,0,1)}
function statBars(c,k){return SD[c].map((d,j)=>{const v=d[2](k),f=sFrac(c,j,v);return `<div class="sb"><span class="sl">${ic(d[0])}${d[1]}</span><span class="sv"><b>${d[3](v)}</b><em></em></span><div class="st"><i class="cur" style="width:${Math.max(4,f*100).toFixed(1)}%"></i><i class="aft"></i></div></div>`}).join('')}
function peek(card,c,k0,k2,m){card.classList.toggle('ghost',m==='ghost');card.classList.toggle('peek',m==='peek');if(!k2)return;
  card.querySelectorAll('.sb').forEach((el,j)=>{const d=SD[c][j],v0=d[2](k0),v1=d[2](k2),same=Math.abs(v1-v0)<1e-6,better=d[4]?v1<v0:v1>v0;
    el.querySelector('.aft').style.width=Math.max(4,sFrac(c,j,v1)*100).toFixed(1)+'%';const em=el.querySelector('em');em.textContent=same?'':`→ ${d[3](v1)}`;em.className=same||better?'':'bad'})}
function sim(mut){const g=JSON.parse(JSON.stringify(gearOf())),r=Object.assign({},save.rs);mut(g,r);return statsOf(g,r)}
const stars=(n,m)=>`<span class="stars" aria-label="Tier ${n} of ${m}">${Array.from({length:m},(_,k)=>ic('star',k<n?'':'off')).join('')}</span>`;
const pips=(n,m)=>`<span class="pips" aria-label="Upgrade ${n} of ${m}">${Array.from({length:m},(_,k)=>`<i class="${k<n?'on':''}"></i>`).join('')}</span>`;
const ROM=['','I','II','III'];
function wireCard(el,c,k0){const bs=[...el.querySelectorAll('.buy')].filter(b=>b._k2);if(!bs.length)return;const pri=bs.find(b=>b._ok)||bs[0];
  const rest=()=>peek(el,c,k0,pri._k2,'ghost');rest();
  for(const b of bs){const on=()=>peek(el,c,k0,b._k2,'peek');b.addEventListener('pointerenter',on);b.addEventListener('focus',on);b.addEventListener('pointerleave',rest);b.addEventListener('blur',rest)}}
function cardShell(c,key,cat,name,tierHtml,none){const el=document.createElement('div');el.className='part cat-'+c+(none?' none':'');el.dataset.key=key;
  el.innerHTML=`<div class="phd"><div class="pic"><canvas width="108" height="108"></canvas></div><div class="pinfo"><div class="cat">${cat}</div><div class="nm">${name}</div><div class="tier">${tierHtml}</div></div></div><div class="stats"></div><div class="acts"></div>`;return el}
function iconTo(el,c,i){try{const g=el.querySelector('canvas').getContext('2d');g.setTransform(2,0,0,2,0,0);ART.drawPartIcon(g,c,Math.max(0,i),54)}catch(e){}}
function partCard(c,acts){
  const i=act(c),tp=topOf(c),names=ITEMS[c],lvl=i>=0?save.own[c][i]:0,next=tp+1<names.length?tp+1:-1,k0=statsOf(gearOf(),save.rs),SP=SPECIAL[c],so=spOn(c);
  const el=cardShell(c,c,CAT[c],so?`${SP.n}<span class="spTag">SPECIAL</span>`:i>=0?names[i]:'Not installed',so?'':`${stars(i+1,names.length)}${i>=0?pips(lvl,3):''}`,i<0&&!so);
  el.querySelector('.stats').innerHTML=statBars(c,k0)+(so?`<div class="desc">${SP.d}</div>`:i<0&&DESC[c][0]?`<div class="desc">${DESC[c][0]}</div>`:'');
  iconTo(el,c,so?SP.i:i);const A=el.querySelector('.acts');
  /* equip switcher: every owned tier plus the special part */
  {const opts=[];for(let k=0;k<=tp;k++)opts.push([k,names[k]]);if(spOwned(c))opts.push(['sp',SP.n]);
    if(opts.length>1){const row=document.createElement('div');row.className='eqRow';row.setAttribute('role','group');row.setAttribute('aria-label','Equip');
      for(const [v,n] of opts){const on=v==='sp'?so:!so&&v===i,b=document.createElement('button');b.className='chip'+(v==='sp'?' sp':'')+(on?' on':'');b.textContent=n;b.setAttribute('aria-pressed',on);
        b.onclick=()=>{unlockAudio();SND.click();setEq(c,v===tp?null:v);persist();renderHangar()};row.appendChild(b)}
      A.appendChild(row);requestAnimationFrame(()=>{const o=row.querySelector('.on');if(o)row.scrollLeft=o.offsetLeft-row.clientWidth/2+o.clientWidth/2})}}
  if(SP&&!spOwned(c)&&tp+1>=SP.need){const mut=g=>{g[c]=[SP.i,0]};const b=buyBtn({t:'Special',s:SP.n,cost:SP.cost,fn:()=>{save.sp=save.sp||{};save.sp[c]=1;setEq(c,'sp')},gain:gainOf(mut),k2:sim(mut),key:c});b.title=SP.d;A.appendChild(b);acts.push(b)}
  if(!so&&i>=0&&lvl<3){const mut=g=>{g[c][1]++};const b=buyBtn({t:'Upgrade',s:`Mk ${ROM[lvl+1]}`,cost:upCost(c,i,lvl),fn:()=>{save.own[c][i]++;},gain:gainOf(mut),k2:sim(mut),key:c});A.appendChild(b);acts.push(b)}
  if(next>=0){const mut=g=>{g[c]=[next,0];if(c==='engine'&&!g.stages)g.stages=1};const b=buyBtn({t:i<0?'Install':'Next part',s:names[next],cost:itemCost(c,next),fn:()=>{save.own[c].push(0);setEq(c,null)},gain:gainOf(mut),k2:sim(mut),key:c});A.appendChild(b);acts.push(b)}
  if(!so&&i>=0&&lvl>=3&&next<0&&i===tp){el.insertAdjacentHTML('afterbegin','<div class="ribbonMax">MAX</div>');A.insertAdjacentHTML('beforeend',`<div class="buy max">${ic('star')} FULLY MAXED</div>`)}
  wireCard(el,c,k0);return el;
}
function stageCard(acts){
  const n=save.stages,eng=act('engine')>=0,k0=statsOf(gearOf(),save.rs),room=k0.mounts,fr=ITEMS.body[Math.max(0,act('body'))];
  const el=cardShell('stages','stages','Stages',ITEMS.stages[n-1],pips(n,4),false);
  el.querySelector('.stats').innerHTML=statBars('stages',k0)+`<div class="desc">${!eng?'Buy an engine first.':n>room?`Your ${fr} has room for ${room}: ${n-room} stage${n-room>1?'s wait':' waits'} in the barn. A bigger frame fits more.`:`Your ${fr} has room for ${room} stage${room>1?'s':''}. Each holds a full tank; empty ones drop off.`}</div>`;
  iconTo(el,'stages',n-1);const A=el.querySelector('.acts');
  if(n<4){if(!eng)A.insertAdjacentHTML('beforeend',`<div class="buy lock">${ic('lock')} Needs an engine</div>`);
    else if(n>=room)A.insertAdjacentHTML('beforeend',`<div class="buy lock">${ic('lock')} Needs a bigger frame</div>`);
    else{const mut=g=>{g.stages++};const b=buyBtn({t:'Add stage',s:`Stage ${n+1}`,cost:itemCost('stages',n),fn:()=>{save.stages++},gain:gainOf(mut),k2:sim(mut),key:'stages'});A.appendChild(b);acts.push(b)}}
  else{el.insertAdjacentHTML('afterbegin','<div class="ribbonMax">MAX</div>');A.insertAdjacentHTML('beforeend',`<div class="buy max">${ic('star')} FULLY MAXED</div>`)}
  wireCard(el,'stages',k0);return el;
}
const predCache={};
function predictAlt(g,rs){const md=actOf()===1?'dist':'alt',k2=md+JSON.stringify([g,rs]);if(predCache[k2]===undefined)predCache[k2]=predictFlight(g,rs,md);return predCache[k2]}
function gainOf(mut){const g=gearOf(),rs=Object.assign({},save.rs),base=predictAlt(g,save.rs);const g2=JSON.parse(JSON.stringify(g)),r2=Object.assign({},rs);mut(g2,r2);return Math.round(predictAlt(g2,r2)-base)}
function buyBtn(o){const b=document.createElement('button');const bal=o.rp?save.rp:save.cash,ok=bal>=o.cost;
  b.className='buy'+(o.rp?' rp':'')+(ok?'':' no');
  b.innerHTML=`<span class="bl"><span class="bt">${o.t}</span><span class="bs">${o.s}</span></span><span class="bp">${ic(o.rp?'rp':'coin')}${fmt(o.cost)}</span>${o.gain>0?`<em class="gb">+${fL(o.gain)}</em>`:''}`;
  b.setAttribute('aria-label',`${o.t}: ${o.s}. Costs ${fmt(o.cost)} ${o.rp?'RP':'dollars'}${o.gain>0?`. About ${fmt(o.gain)} meters higher`:''}`);
  b._k2=o.k2;b._gain=o.gain;b._cost=o.cost;b._ok=ok;
  b.onclick=()=>{unlockAudio();const have=o.rp?save.rp:save.cash;if(have<o.cost){SND.no();replay(b,'shake');toast(`Need ${o.rp?'':'$'}${fmt(o.cost-have)}${o.rp?' RP':''} more`,o.rp?'rp':'coin');return}
    if(o.rp)save.rp-=o.cost;else save.cash-=o.cost;o.fn();SND.buy();lastBuy=o.key;checkAch(null);persist();renderHangar()};return b}
function affordCount(){let n=0;for(const c of CATS){const i=act(c),tp=topOf(c),l=i>=0?save.own[c][i]:0;if(!spOn(c)&&i>=0&&l<3&&save.cash>=upCost(c,i,l))n++;if(tp+1<ITEMS[c].length&&save.cash>=itemCost(c,tp+1))n++}
  if(save.stages<4&&act('engine')>=0&&save.stages<mountsOf(gearOf())&&save.cash>=itemCost('stages',save.stages))n++;return n}
function renderTabs(){const T=$('tabs'),na=Object.keys(save.ach).length;if(achSeen===null)achSeen=na;if(tab==='ach')achSeen=na;
  const nAff=affordCount(),nRes=Object.keys(RESEARCH).filter(k=>(save.rs[k]||0)<RESEARCH[k].max&&save.rp>=rpCost(k,save.rs[k]||0)).length;
  const D=[['parts','Parts','wrench',nAff?`<span class="bdg">${nAff}</span>`:''],['lab','Research','rp',nRes?`<span class="bdg rp">${nRes}</span>`:''],['style','Style','star',''],['ach','Awards','trophy',na>achSeen?`<span class="bdg">${na-achSeen}</span>`:`<span class="bdg mute">${na}/${ACH.length}</span>`],['log','Log','ladder','']];
  T.innerHTML=D.map(([k,n,i,b])=>`<button class="tabb ${k==='log'?'log':''} ${tab===k?'on':''}" data-tab="${k}" role="tab" aria-selected="${tab===k}" aria-label="${n}">${ic(i)}<span class="tl">${n}</span>${b}</button>`).join('');
  T.querySelectorAll('.tabb').forEach(b=>b.onclick=()=>{SND.click();tab=b.dataset.tab;renderHangar();if(matchMedia('(max-width:760px)').matches){const Hs=$('sHangar'),cb=document.querySelector('.colB'),off=cb.getBoundingClientRect().top-document.querySelector('.hTop').getBoundingClientRect().bottom-14;if(off>innerHeight*.3||off<-4)Hs.scrollTo({top:Hs.scrollTop+off,behavior:rm()?'auto':'smooth'})}})}
const RIC={aero:'wind',fuel:'fuel',thrust:'flame',hull:'hull',launch:'sling',magnet:'magnet',cash:'coin',boost:'boost'};
function renderLab(P){
  P.insertAdjacentHTML('beforeend',`<div class="labHead panel">${ic('rp')}<div class="hs"><b>${fmt(save.rp)} RP to spend</b>Research is permanent. Earn RP from milestones, chapters and achievements.</div></div>`);
  for(const k in RESEARCH){const R=RESEARCH[k],l=save.rs[k]||0,el=document.createElement('div');el.className='part node'+(l>=R.max?' max':'');el.dataset.key='rs-'+k;
    el.innerHTML=`<div class="ring" style="--p:${(l/R.max*100).toFixed(1)}%">${ic(RIC[k]||'rp')}</div><div class="nm">${R.n}</div><span class="lvl">${l}/${R.max}</span><div class="desc">${R.d}</div>`;
    if(l<R.max){const c=rpCost(k,l);el.appendChild(buyBtn({t:'Research',s:`Level ${l+1}`,cost:c,rp:1,gain:gainOf((g,r)=>{r[k]=(r[k]||0)+1}),fn:()=>{save.rs[k]=l+1},key:'rs-'+k}))}
    else el.insertAdjacentHTML('beforeend',`<div class="buy max">${ic('star')} MAXED</div>`);
    P.appendChild(el)}}
function renderStyle(P){const C=cosOf();
  P.insertAdjacentHTML('beforeend',`<div class="labHead panel">${ic('star')}<div class="hs"><b>Style</b>Hats, exhaust trails and paint for Pip's rocket. Looks only: they never change how you fly.</div></div>`);
  for(const k in COS){P.insertAdjacentHTML('beforeend',`<h3 class="cosH">${COS_N[k]}</h3>`);
    COS[k].forEach((it,i)=>{const own=cosHas(k,i),on=C[k]===i,el=document.createElement('div');el.className='part cos'+(on?' on':'');el.dataset.key=`cos-${k}-${i}`;
      el.innerHTML=`<div class="cpic"><canvas width="144" height="144"></canvas></div><div class="nm">${it[0]}</div>`;
      try{const g=el.querySelector('canvas').getContext('2d');g.setTransform(2,0,0,2,36,40);ART.drawCosIcon(g,k,i,64,1)}catch(e){}
      if(on)el.insertAdjacentHTML('beforeend',`<div class="buy max">${ic('check')} Equipped</div>`);
      else if(own){const b=document.createElement('button');b.className='buy eq';b.innerHTML=`<span class="bl"><span class="bt">Equip</span></span>`;b.onclick=()=>{unlockAudio();SND.click();C[k]=i;checkAch(null);persist();renderHangar()};el.appendChild(b)}
      else if(it[2]){const a=ACH.find(x=>x[0]===it[2]);el.insertAdjacentHTML('beforeend',`<div class="buy lock">${ic('lock')} Award: ${a?a[1]:it[2]}</div>`)}
      else el.appendChild(buyBtn({t:'Buy',s:'',cost:it[1],gain:0,key:`cos-${k}-${i}`,fn:()=>{C.own[k][i]=1;C[k]=i}}));
      P.appendChild(el)})}}
const MEDAL=r=>r>=5?'#c4a6ff':r>=3?'#ffcf33':r>=2?'#d5dde8':'#e9a26a';
function achProg(id){const s=save,b=s.best,f=s.st.flights,T={first:[f,1],f10:[f,10],f50:[f,50],f150:[f,150],a100:[b.alt,100],a1k:[b.alt,1000],a5k:[b.alt,5000],a10k:[b.alt,10000],a20k:[b.alt,20000],space:[b.alt,SPACE],d1k:[b.dist,1000],d10k:[b.dist,1e4],d50k:[b.dist,5e4],d100k:[b.dist,1e5],s300:[b.spd,300],sonic:[b.spd,1235],s3k:[b.spd,3000],t60:[b.time,60],t300:[b.time,300],ctot:[s.st.coins,20000],st4:[s.stages,4],classicAll:[s.cl||0,CLASSIC.length],streak5:[s.dStreak||0,5],resall:[Object.keys(RESEARCH).filter(k=>(s.rs[k]||0)>=RESEARCH[k].max).length,Object.keys(RESEARCH).length]};return T[id]||null}
function renderAch(P){const n=Object.keys(save.ach).length;
  P.insertAdjacentHTML('beforeend',`<div class="achHead panel">${ic('trophy')}<div class="hs"><b>${n} / ${ACH.length} unlocked</b><div class="apb"><u style="width:${(n/ACH.length*100).toFixed(1)}%"></u></div></div></div>`);
  for(const a of ACH){const d=!!save.ach[a[0]],p=d?null:achProg(a[0]),el=document.createElement('div');el.className='part ach'+(d?'':' lock');
    el.innerHTML=`<div class="medal"><svg viewBox="0 0 48 48" style="color:${MEDAL(a[4])}"><use href="#i-medal"/></svg></div><div style="min-width:0;flex:1"><div class="nm">${a[1]}</div><div class="desc">${uTxt(a[2])}</div>${p?`<div class="apb"><u style="width:${Math.min(100,p[0]/p[1]*100).toFixed(1)}%"></u></div><div class="apt">${fmt(Math.min(p[0],p[1]))} / ${fmt(p[1])}</div>`:''}<div class="rw"><span class="pill">${ic('coin')}${fmt(achCash(a))}</span><span class="pill rp">${ic('rp')}${a[4]}</span>${d?`<span class="pill" style="background:var(--g)">${ic('check')}</span>`:''}</div></div>`;
    P.appendChild(el)}}
function ladderHtml(){const N=CHAPTERS.length,k=save.chap,cur=CHAPTERS[k],b=cur?bestOf(cur):save.best.alt;let h='';
  const you=b>0?`<div class="you">${ic('pip')}<span>YOUR BEST ${fL(b)}${cur&&cur.k==='dist'?' far':''}</span></div>`:'';if(k>=N)h+=you;
  for(let i=N-1;i>=0;i--){const c=CHAPTERS[i],ok=i<k,cu=i===k;
    if(i===N-1)h+=`<div class="rung sep"><span class="rn">Act 2 · To space</span></div>`;
    if(i===NL-1)h+=`<div class="rung sep"><span class="rn">Act 1 · Across the valley</span></div>`;
    h+=`<div class="rung ${ok?'ok':cu?'cur':'lock'} ${i===N-1?'space':''}"><b class="dot">${ok?ic('check'):i===N-1?ic('star'):i+1}</b><span class="rn">${c.n}</span><span class="ra">${fL(c.y)}${c.k==='dist'?' far':''}</span></div>`;if(cu)h+=you}
  const fillN=k+(k>=NL?1:0);
  return `<div class="ladder"><i class="lfill" style="height:${b>0||k>0?Math.max(0,fillN*30-2):0}px"></i>${h}</div>`}
function recsHtml(){return [['alt','Height',fL(save.best.alt)],['dist','Distance',fL(save.best.dist)],['speed','Top speed',fS(save.best.spd)],['time','Air time',fmt(save.best.time)+' s']].map(r=>`<div class="rec">${ic(r[0])}<span style="min-width:0"><small>${r[1]}</small><div>${r[2]}</div></span></div>`).join('')}
function renderHangar(){if(window.__rich&&save.cash<1e8){save.cash=1e9;save.rp=Math.max(save.rp,1e6)}
  if(tab==='log'&&!narrow())tab='parts';
  $('hDay').innerHTML=`${ic('flag')}<span><small>FLIGHT</small><b>${save.day}</b></span>`;counter('hCash',save.cash);counter('hRp',save.rp);refreshSnd();refreshUnits();
  renderTabs();
  const P=$('parts'),st=$('sHangar').scrollTop,cb=document.querySelector('.colB'),cst=cb?cb.scrollTop:0;P.innerHTML='';P.className='parts tab-'+tab;
  if(tab==='parts'){const acts=[];for(const c of CATS)P.appendChild(partCard(c,acts));P.appendChild(stageCard(acts));
    const aff=acts.filter(b=>b._ok&&b._gain>0);if(aff.length){const best=aff.reduce((x,y)=>y._gain/Math.max(1,y._cost)>x._gain/Math.max(1,x._cost)?y:x);best.classList.add('best');best.insertAdjacentHTML('afterbegin','<span class="bvTag">BEST VALUE</span>');best.closest('.part').classList.add('hasBest')}}
  else if(tab==='lab')renderLab(P);
  else if(tab==='ach')renderAch(P);
  else if(tab==='style')renderStyle(P);
  else P.innerHTML=`<div class="logWrap panel"><div class="goals" style="display:block;padding:0;border:0;box-shadow:none;background:none"><h3>${ic('ladder')}Mission log</h3>${ladderHtml()}<div class="recs">${recsHtml()}</div></div></div>`;
  $('sHangar').scrollTop=st;if(cb)cb.scrollTop=cst;
  $('goals').innerHTML=ladderHtml();$('recs').innerHTML=recsHtml();
  const nc=nextChapter(),pc=CHAPTERS[save.chap-1];
  const lo0=pc&&nc&&pc.k===nc.k?pc.y:0;
  $('mobGoal').innerHTML=nc?`${ic(nc.k==='dist'?'dist':'flag')}<div class="ngT"><small>${nc.k==='dist'?'NEXT LANDMARK':'NEXT CHAPTER'}</small>${nc.n} · ${fL(nc.y)}${nc.k==='dist'?' away':''}</div><div class="ngBar"><u style="width:${(clamp((bestOf(nc)-lo0)/(nc.y-lo0),0,1)*100).toFixed(1)}%"></u></div><span class="ngBest">Best ${fL(bestOf(nc))}</span>`:`${ic('star')}<div class="ngT"><small>ALL CHAPTERS CLEARED</small>Best ${fL(save.best.alt)}</div>`;
  $('tipBox').innerHTML=tipHtml();
  {const g=gearOf(),k=statsOf(g,save.rs);let est=0;try{est=predictAlt(g,save.rs)}catch(e){}
    $('stInfo').innerHTML=`<span class="stChip">${ic(actOf()===1?'dist':'alt')}~${fL(est)}<small>${actOf()===1?'far':'up'}</small></span><span class="stChip">${ic('hull')}${k.hp}</span>${k.nb?`<span class="stChip">${ic('boost')}${k.nb}</span>`:''}`}
  renderModes();drawPreview();
  if(lastBuy){const c=P.querySelector(`[data-key="${lastBuy}"]`);if(c)replay(c,'bought');replay($('stage'),'flash');lastBuy=null}
}
const TIPS=['Empty stages drop off and make you lighter. More stages beat a bigger engine late on.','Bigger frames have room for more rocket stages: check Stage mounts on the Body card.','Fly through coin arcs: a little steering pays.','Save a boost for the top of your climb: boost when you are barely moving up for a PERFECT kick.','A red ! means something is coming. Nudge left or right.','Research is permanent. Aerodynamics and Thrust pay off the most.','The green +m on each button shows how much higher it should take you.','Air gets thin up high: drag drops, so speed keeps climbing.','Upgrading the part you own can beat buying the next one.'];
function tipHtml(){return `<div class="tip"><b>TIP</b><span>${TIPS[(save.day+Math.floor(Date.now()/20000))%TIPS.length]}</span></div>`}
function drawPreview(){const c=$('pv'),r=c.getBoundingClientRect();if(!r.width)return;c.width=r.width*DPR;c.height=r.height*DPR;const g=c.getContext('2d');g.setTransform(DPR,0,0,DPR,0,0);g.clearRect(0,0,r.width,r.height);
  try{const gg=gearOf(),cs=cosOf(),st={stagesLeft:gg.engine?Math.min(save.stages,mountsOf(gg)):0,flame:0,hpFrac:1,speed:0,payload:mode==='payload'?plTier:0,hat:cs.hat,paint:cs.paint};const px=ART.fitPx?Math.min(ART.fitPx(gg,Math.PI*.12,r.width*.66,r.height*.6,st),300):Math.min(r.width*.5,220);ART.drawShip(g,r.width/2,r.height*.47,Math.PI*.12,gg,px,st)}catch(e){}}

/* ===================== flight ===================== */
function startFlight(){
  K=statsOf(gearOf(),save.rs);if(mode==='payload')K.payload=PL_MASS[plTier];if(mode==='sandbox'&&sbOpt.thr)K.th*=2;
  S=newRun(K);S.mode=mode;if(mode==='classic')S.noFall=true;if(mode==='story'&&actOf()===1){S.act=1;S.noFall=true;if(!save.st.flights)aimAng=40*Math.PI/180}if(mode==='sandbox'){S.infFuel=sbOpt.inf;S.g=sbOpt.lowg?4.9:G}
  Wd=mode==='daily'?(()=>{const D=dailyInfo();S.daily=D;return makeDaily(D.key,D.Y*1.15)})():S.act===1?makeValley(save.day*31+7):makeWorld(save.day*31+7);Wd.k=1;S.cur=curOf();
  if(S.act===1&&save.chap===NL-1){Wd.wall={x:wallX(),h:15,v:wallNeed(save.wallKnock)};S.wallX=Wd.wall.x}
  try{ART.setWall({knock:save.wallKnock||0,broken:save.chap>=NL})}catch(e){}Wd.noObs=mode==='sandbox'&&sbOpt.noobs;
  run={miles:[],ach:[],layers:[],rpGain:0,balloons:0,fuel:0,boostsUsed:0,stagesDropped:0,burned:false,hitK:{},bounces:0,dust:0};
  aiming=true;drag=null;warp=1;shake=0;endT=0;sonicDone=false;skipReq=false;inp={pitch:0,boost:false};
  cam={x:6,y:22,sc:14};try{ART.clearFx()}catch(e){}
  screen='fly';show('hud');MUS.play('flight');MUS.level(0);
  goalBar();
  $('cB').style.display=K.nb||K.chute?'':'none';cbDrop=null;cbVis=null;$('cBl').textContent=K.chute?'CHUTE':'BOOST';$('cB').setAttribute('aria-label',K.chute?'Parachute':'Boost');$('cB').querySelector('use').setAttribute('href',K.chute?'#i-wind':'#i-boost');chg={t:0,c:0};slingOn=!spOn('launcher')&&act('launcher')===0;lastPull=1;ff=1;ffLabel();
  setCtl(false);buildBars();
  $('hHint').classList.add('aimh');hint(K.cannon?'Hold and drag to aim: release at the top of the POWER meter':S.act===1&&!save.tut.far?'Fly as FAR as you can: aim low and long, then glide':slingOn&&!save.tut.pull?'Pull back to aim: pull further for more power, then let go':save.tut.aim?'':'Drag back to aim, release to launch');
}
function setCtl(on){$('ctlL').style.visibility=on?'visible':'hidden';$('ctlR').style.visibility=on?'visible':'hidden'}
function hint(t){const h=$('hHint');h.hidden=!t;h.textContent=t}
const SPD=[150,300,600,1200,2500,5000,10000];let spdMax=300,lastHp=0,lastCoins=-1,meterHi=-1,bannerT=0;
function buildBars(){
  const n=S.stages.length;
  $('hFuel').innerHTML=n?ic('fuel')+S.stages.map(()=>'<i><u></u></i>').join(''):'';$('hFuel').style.display=n?'':'none';
  $('hHp').innerHTML=S.hpMax>10?`${ic('hull')}<em class="hpbar"><u></u></em><b class="hpn"></b>`:ic('hull')+Array.from({length:S.hpMax},()=>'<i></i>').join('');$('cBn').textContent=S.boosts;
  lastHp=S.hp;lastCoins=-1;meterHi=-1;spdMax=SPD.find(s=>s>=K.v0*3.6*1.25)||SPD[SPD.length-1];$('banner').hidden=true;
  requestAnimationFrame(()=>{const r=$('hudTL').getBoundingClientRect();$('toasts').style.setProperty('--tt',Math.round(r.bottom+10)+'px')});
}
function updBars(){
  const f=he('hFuel').querySelectorAll('i');S.stages.forEach((v,i)=>{const e=f[i];if(!e)return;sty(e.firstChild,'transform',`scaleX(${Math.min(1,Math.max(0,v/K.fuel)).toFixed(3)})`);e.classList.toggle('act',i===S.stage&&S.thrusting);e.classList.toggle('used',i<S.stage)});
  if(S.hpMax>10){const u=he('hHp').querySelector('u');if(u)sty(u,'transform',`scaleX(${Math.max(0,S.hp/S.hpMax).toFixed(3)})`);const b=he('hHp').querySelector('.hpn');if(b&&b._t!==S.hp){b._t=S.hp;b.textContent=`${Math.max(0,S.hp)}/${S.hpMax}`}}else{const h=$('hHp').querySelectorAll('i');h.forEach((e,i)=>e.classList.toggle('off',i>=S.hp))}
  if(S.hp<lastHp)replay($('hHp'),'hit');lastHp=S.hp;
  /* the boost button turns into DROP STAGE near the end of each stage (not the last); green = perfect window */
  const dm=!aiming&&dropMode(),vis=dm||!!K.nb||!!K.chute;if(vis!==cbVis){cbVis=vis;$('cB').style.display=vis?'':'none'}
  if(dm!==cbDrop){cbDrop=dm;$('cBl').textContent=dm?'DROP':K.chute?'CHUTE':'BOOST';$('cB').querySelector('use').setAttribute('href',dm?'#i-stack':K.chute?'#i-wind':'#i-boost');$('cB').classList.toggle('drop',dm);$('cB').setAttribute('aria-label',dm?'Drop stage':K.chute?'Parachute':'Boost')}
  if(dm){he('cB').classList.toggle('dis',false);$('cB').classList.toggle('ready',inDropWin(S));
    if(!save.tut.drop&&inDropWin(S)){save.tut.drop=1;hint('Tap DROP while it glows green for a PERFECT DROP!')}return}
  txt('cBn',String(K.chute?(S.chuteUsed?0:1):S.boosts));he('cB').classList.toggle('dis',K.chute?!!S.chuteUsed||!S.apex:S.boosts<=0);
  $('cB').classList.toggle('ready',K.chute?!!S.apex&&!S.chuteUsed&&!S.end:S.boosts>0&&S.st==='fly'&&!S.end&&!aiming&&S.t>1&&Math.abs(S.vy)<6);
}
let cbDrop=null,cbVis=null;
const dropMode=()=>!!S&&canDrop(S)&&S.stages[S.stage]<=.4*K.fuel;
function boostFx(){replay($('cB'),'fired')}
/* Charge Cannon: the power meter swings 0 -> 1 -> 0 every 1.3 s while you hold; release near the top for a PERFECT LAUNCH */
let chg={t:0,c:0};
/* Slingshot pull-back power: drag length sets power. Full power at about a quarter of the screen; a short pull gives 50% */
let slingOn=false,lastPull=1;
const pullFull=()=>clamp(Math.min(W,H)*.25,90,180);
function pullOf(){if(!drag)return 1;const d=Math.hypot(drag.x-drag.x0,drag.y-drag.y0);return clamp((d-24)/(pullFull()-24),0,1)}
const pullMul=p=>.5+.5*p;
function chargeTick(dt){if(!aiming||!K||!K.cannon){try{ART.setCharge(0)}catch(e){}return}chg.t+=dt;chg.c=.5-.5*Math.cos(chg.t*2*Math.PI/1.3);try{ART.setCharge(chg.c)}catch(e){}}
function doLaunch(){aiming=false;$('hHint').classList.remove('aimh');
  if(slingOn){const m=pullMul(lastPull);K.v0*=m;if(lastPull<.995)toast(`Launch power ${Math.round(m*100)}%`,'speed');lastPull=1}
  if(K.cannon){const c=chg.c;K.v0*=chargeMul(c);run.perfL=c>.93;try{ART.setCharge(0)}catch(e){}if(run.perfL){S.bonus.push(['Perfect launch',150*S.cur]);setTimeout(()=>{toast('PERFECT LAUNCH!','speed');SND.mile()},60)}else toast(`Launch power ${Math.round(chargeMul(c)*100)}%`,'speed')}
  launch(S,aimAng);save.tut.aim=1;if(slingOn)save.tut.pull=1;if(S.act===1)save.tut.far=1;hint('');setCtl(true);SND.launch();shake=8;try{ART.spawnFx('launch',0,8,{ang:aimAng})}catch(e){}
  if(!save.tut.steer){setTimeout(()=>{if(S&&!S.end&&!aiming)hint('Steer with the arrow buttons')},700)}}
function handleEv(e){
  const [k,a]=e;
  if(k==='coin'){SND.coin();try{ART.spawnFx('coin',a.x,a.y,{v:a.v})}catch(_){}}
  else if(k==='fuel'){SND.fuel();run.fuel++;try{ART.spawnFx('fuel',a.x,a.y)}catch(_){}toast('Fuel!','fuel')}
  else if(k==='balloon'){SND.balloon();run.balloons++;try{ART.spawnFx('balloon',a.x,a.y)}catch(_){}}
  else if(k==='bounce'){SND.bounce();run.bounces++;shake=8;try{ART.spawnFx('balloon',S.x,S.y)}catch(_){}toast('Boing!','alt')}
  else if(k==='dust'){SND.dust();run.dust++;toast('Space dust! It slows you down','wind')}
  else if(k==='smash'){try{ART.setWall({knock:1,broken:true})}catch(_){}SND.boom();shake=30;try{ART.spawnFx('boom',S.x,S.y);ART.spawnFx('balloon',S.x,S.y+4)}catch(_){}banner('SMASH!','The hay-bale wall is down!')}
  else if(k==='wallhit'){SND.hit();shake=18;try{ART.spawnFx('hit',S.x,S.y)}catch(_){}toast(`Thud! Hit it at ${fS(wallNeed(save.wallKnock))} to smash it`,'speed')}
  else if(k==='wallover'){toast('Fly INTO the wall to smash it!','flag')}
  else if(k==='skip'){SND.splat();SND.squeal();shake=6;if(!window.__flat)punch=.12;run.skips=(run.skips||0)+1;(run.skX=run.skX||[]).push(S.x);try{ART.spawnFx('mud',S.x,0,{v:a})}catch(_){}if(run.skips===1){toast(save.tut.bounce?'Belly bounce!':'Belly bounce! Hit the mud fast and flat','alt');save.tut.bounce=1}}
  else if(k==='hit'){SND.hit();shake=14;run.hitK[a.k]=1;try{ART.spawnFx('hit',S.x,S.y)}catch(_){}}
  else if(k==='boom'){SND.boom();shake=26;try{ART.spawnFx('boom',S.x,S.y)}catch(_){}}
  else if(k==='stage'){SND.stage();run.stagesDropped++;run.stageT=S.t;try{ART.spawnFx('stage',S.x-Math.cos(S.th)*2.5,S.y-Math.sin(S.th)*2.5,{th:S.th,vx:S.vx*.9,vy:S.vy*.9,eng:act('engine')})}catch(_){}if(S.stage<S.stages.length)toast(`Stage ${S.stage} dropped!`,'stack')}
  else if(k==='layer'){const L=LAYERS[a];SND.layer();MUS.level(a);try{ART.spawnFx('layer',S.x,S.y)}catch(_){}banner(L.n,`${fL(L.y)}`)}
  else if(k==='space'){SND.space();try{ART.spawnFx('space',S.x,S.y)}catch(_){}}
  else if(k==='loop'){SND.loop();toast('Loop!','loop');S.bonus.push(['Loop',100*S.cur])}
  else if(k==='apex'){if(S.boosts>0){hint('Tap BOOST for a kick!');setTimeout(()=>hintClear('Tap'),2500)}else if(S.K.chute&&!S.chuteUsed){hint('Tap CHUTE to float down slowly!');setTimeout(()=>hintClear('Tap'),2500)}}
  else if(k==='land'){SND.land();shake=10;try{ART.spawnFx('land',S.x,0)}catch(_){}}
}
function banner(t,s){const b=$('banner');b.className=t==='SPACE'?'space':'';b.innerHTML=`<div class="bnIn"><small>NOW ENTERING</small><b>${t}</b><span>${ic('alt')}${s}</span></div>`;b.hidden=false;replay(b,'go');clearTimeout(bannerT);bannerT=setTimeout(()=>{b.hidden=true},2700)}
/* in-path hazards by altitude: [kind, damage, radius] (only things that hurt; bouncy/zone obstacles live in makeWorld) */
const HAZT=[[900,[['bird',1,4],['bird',1,4],['kite',1,6],['paperplane',1,6]]],[6000,[['plane',2,9],['plane',2,9],['heli',2,9],['blimp',2,14]]],[13000,[['jet',3,10],['jet',3,10],['blimp',2,14]]],
  [20000,[['wballoon',1,6],['ufo',2,8],['rocket',3,7]]],[26000,[['meteor',3,7],['meteor',3,7],['rocket',3,7],['panel',2,10]]],[1e9,[['sat',2,8],['panel',2,10]]]];
const HAZ=y=>{const L=HAZT.find(h=>y<h[0])[1];return L[(Math.random()*L.length)|0]};
const HAZSP={plane:20,jet:20,heli:6,blimp:4,paperplane:10,panel:3};
let warnings=[];
const QUIP=['Quack!','Pop goes the corn!','Wheee!','Stay clean, stay clean!','Ferris wheel? Pfft.','BALES INCOMING!'];
/* Act 1 goal bar (open goals, ticked off mid-flight) and a line from Pip at each landmark */
function goalBar(){const B=he('gBar');if(!S||S.act!==1){B.hidden=true;return}const G=g1Arr(),op=a1Open(G),list=[];
  for(let s2=0;s2<op&&list.length<4;s2++)for(let k=0;k<4&&list.length<4;k++)if(!G[s2*4+k])list.push([s2,k]);
  if(!list.length&&save.chap===NL-1){B.innerHTML=`<span class="gch">${ic('flag')}Smash the wall: ${fS(wallNeed(save.wallKnock))}</span>`;B.hidden=false;return}
  run.gl=list;B.innerHTML=list.map(([s2,k])=>`<span class="gch" data-g="${s2*4+k}">${ic(G1I[k])}${g1Txt(s2,k).replace(/^\S+ /,'')}</span>`).join('');B.hidden=!list.length}
function goalTick(){if(S.act!==1)return;const got=run.ggot||(run.ggot={});for(const gl of a1Check(g1Arr(),S)){const i=gl.s*4+gl.k;if(got[i])continue;got[i]=1;
    const el=he('gBar').querySelector(`[data-g="${i}"]`);if(el){el.classList.add('done');replay(el,'pop')}toast(`Goal! ${g1Txt(gl.s,gl.k)} · +$${fmt(gl.pay)}`,'star');SND.mile()}
  const seen=run.lmk||(run.lmk={});CHAPTERS.forEach((c,i)=>{if(c.k!=='dist'||seen[i])return;const x=c.fin?wallX():c.y;if(S.x>=x&&!c.fin){seen[i]=1;if(i>=save.chap-1)banner(c.n,`Pip: "${QUIP[i]}"`)}})}
function dailyTick(){const D=S.daily,ok=[S.coins>=D.X,S.maxAlt>=D.Y,S.maxAlt>=D.H&&S.hits===0];run.ds=run.ds||[0,0,0];
  for(let i=0;i<3;i++)if(ok[i]&&!D.got[i]&&!run.ds[i]){run.ds[i]=1;toast(`Daily star: ${DLAB(D)[i]}`,'star');SND.mile()}}
/* collision-course warning: an obstacle glows red when, at current velocities, it will pass through the ship within 1.6 s */
function courseCheck(){const k=Wd.k||1;let fresh=false;
  for(const o of Wd.obs){if(o.got||!o.dmg){o.dng=0;continue}const dx=o.x-S.x,dy=o.y-S.y;if(dx>700||dx<-700||dy>700||dy<-700){o.dng=0;continue}
    const v=obsVel(o),rvx=v[0]-S.vx,rvy=v[1]-S.vy,vv=rvx*rvx+rvy*rvy,tc=clamp(vv>1e-6?-(dx*rvx+dy*rvy)/vv:0,0,1.6),cx2=dx+rvx*tc,cy2=dy+rvy*tc,hb=hbOf(o);
    const d=Math.abs(cx2)<o.r*hb[0]*k*1.3+1.5&&Math.abs(cy2)<o.r*hb[1]*k*1.3+1.5?1:0;if(d&&!o.dng&&!o.warn)fresh=true;o.dng=d}
  if(fresh)SND.warn()}
function pathSpawns(){
  if(S.st!=='fly'||S.end||S.apex&&S.act!==1||S.mode==='daily')return;const sp=Math.hypot(S.vx,S.vy);if(sp<8)return;
  const ux=S.vx/sp,uy=S.vy/sp,px=-uy,py=ux,vh=H/cam.sc,lat=clamp(vh/110,1,3);
  if(S.t>=(run.nArc||.8)){run.nArc=S.t+2.5;const ahead=sp*1.3+20,side=(Math.random()<.5?-1:1)*(4*S.K.mag*.5+Math.random()*14)*Math.min(lat,1.5),v=Math.max(3,Math.round(S.y*.0025)),sx=S.x+ux*ahead+px*side,sy=S.y+uy*ahead+py*side,gap=4+sp*.01;
    for(let i=0;i<5;i++)Wd.coins.push({x:sx+ux*i*gap+px*Math.sin(i/4*Math.PI)*4,y:sy+uy*i*gap+py*Math.sin(i/4*Math.PI)*4,v})}
  if(S.t>=(run.nFuel||6)&&S.stage<S.stages.length){run.nFuel=S.t+10;const ahead=sp*1.6+30,side=(Math.random()<.5?-1:1)*(30+Math.random()*30)*lat;Wd.fuel.push({x:S.x+ux*ahead+px*side,y:S.y+uy*ahead+py*side})}
  if(S.y>(S.act===1?12:60)&&S.y<26000&&S.t>=(run.nHaz||4)&&!(S.mode==='sandbox'&&Wd.noObs)){run.nHaz=S.t+8+Math.random()*3;const [k,dmg,r]=HAZ(S.y),ahead=sp*2.3+40,side=(Math.random()-.5)*36*lat;
    const o=newObs(k,S.x+ux*ahead+px*side,S.y+uy*ahead+py*side,dmg,r,Math.random()*7,HAZSP[k]?(Math.random()<.5?-1:1)*HAZSP[k]:0,(Math.random()*5)|0,1);Wd.obs.push(o);warnings.push(o)}
}
/* Act 1 belly slide: mud spray while sliding, and a mud trail on the ground */
function mudTick(dt){if(!S||S.act!==1){try{ART.setMud(null)}catch(_){}return}
  if(S.sliding&&run.slX0==null){run.slX0=S.x;SND.squeal();SND.splat();if(!save.tut.slide){save.tut.slide=1;toast('Belly slide! Every foot of mud counts','dist')}}
  if(S.sliding&&!S.end&&S.vx>1){run.mudT=(run.mudT||0)-dt;if(run.mudT<=0){run.mudT=.06;try{ART.spawnFx('slide',S.x,0,{v:S.vx})}catch(_){}}}
  try{ART.setMud({x0:run.slX0,x1:S.x,sk:run.skX||[]})}catch(_){}}
function physTick(dt){
  // dt = real seconds this frame
  if(S.st!=='fly'||S.end)return;
  if(S.infFuel&&!S.end&&(S.t>90||S.y>200000)){S.end='time'}
  if(skipReq&&!S.end){if(S.noFall){let i=0;const ev=[];while(!S.end&&i++<300000){ev.length=0;flyStep(S,{pitch:0},1/60,Wd,ev)}if(!S.end)S.end='time'}else S.end='fall'}
  warp=S.noFall&&S.apex&&S.vy<0?Math.max(ff,6):ff;const n=Math.min(400,Math.max(1,Math.round(dt*120*warp))),h=1/120;
  const ip={pitch:inp.pitch};
  for(let i=0;i<n&&!S.end;i++){if(i%30===0)pathSpawns();flightEv.length=0;flyStep(S,ip,h,Wd,flightEv);stepWorld(Wd,h);
    const v=Math.hypot(S.vx,S.vy);if(!sonicDone&&v>343&&rhoAt(S.y)>.05){sonicDone=true;if(S.mode!=='sandbox')S.bonus.push(['Sound barrier',500*S.cur]);SND.sonic();shake=12;try{ART.spawnFx('sonic',S.x,S.y,{th:Math.atan2(S.vy,S.vx)})}catch(_){}toast('SONIC BOOM!','speed')}
    for(const e of flightEv)if(!(skipReq&&(e[0]==='coin')))handleEv(e)}
  if(S.end&&!endT){endT=performance.now();loopsOff();MUS.play('farm');setCtl(false);hint('');setTimeout(showResults,S.end==='boom'?1400:1100)}
}
let lead={x:0,y:0},punch=0;
function updateCam(dt){
  let tx,ty,vh;
  if(aiming){vh=46;const sc=H/vh;tx=Math.max(2,(W*.5-Math.min(W*.32,220))/sc);ty=24;lead.x=lead.y=0}
  else{const sp=Math.hypot(S.vx,S.vy);vh=clamp(48+sp*(window.__flat||S.act!==1?.55:.32),48,300);const amt=Math.min(.28,sp/700)*vh,d=sp>1?1/sp:0,k=Math.min(1,dt*3);
    lead.x+=(S.vx*d*amt-lead.x)*k;lead.y+=(S.vy*d*amt-lead.y)*k;tx=S.x+lead.x;ty=S.y+lead.y;if(!window.__flat&&S.act===1)ty-=vh*(W<H?.12:.2)*clamp(1-S.y/(vh*1.4),0,1);const fl=window.__flat||S.act!==1?.42:.32;if(S.y<vh*fl)ty=Math.max(ty,vh*fl-6)}
  const sc=H/vh;
  if(aiming){const k=Math.min(1,dt*4);cam.x+=(tx-cam.x)*k;cam.y+=(ty-cam.y)*k}else{cam.x=tx;cam.y=ty}
  cam.sc+=(sc*(1+punch)-cam.sc)*Math.min(1,dt*(punch>.01?6:2.5));punch*=Math.pow(.05,dt);
}
/* HUD writes go through these: cached element lookups, DOM touched only when the value changes */
const HE={},he=id=>HE[id]||(HE[id]=$(id));
const txt=(id,v)=>{const e=he(id);if(e._t!==v){e._t=v;e.textContent=v}};
const sty=(e,p,v)=>{const k='_s'+p;if(e[k]!==v){e[k]=v;e.style[p]=v}};
function updHud(){
  const y=Math.max(0,S.y);txt('hAlt',fmt(dL(y)));
  const A1=S.act===1,pos=A1?Math.max(0,S.x):y,pk=A1?S.dist:S.maxAlt,bst=A1?save.best.dist:save.best.alt;
  const nc=(S.daily&&S.maxAlt<S.daily.Y?{n:'Daily \u2605',y:S.daily.Y}:null)||(A1?(()=>{const c=CHAPTERS[save.chap];return c&&c.k==='dist'&&(c.fin?wallX():c.y)>pk?{n:c.n,y:c.fin?wallX():c.y}:null})():CHAPTERS.find(c=>c.k==='alt'&&c.y>Math.max(pk,bst)));
  txt('hLayer',nc?(A1?`${fL(Math.max(0,nc.y-pos))} to ${nc.n}`:`${fL(Math.max(0,nc.y-S.y))} to go`):A1?'Keep gliding!':LAYERS[layerAt(S.y)].n);
  const v=Math.hypot(S.vx,S.vy)*3.6;txt('hSpd',fmt(dS(v)));
  while(v>spdMax*.97&&spdMax<SPD[SPD.length-1])spdMax=SPD.find(s=>s>spdMax);
  const f=clamp(v/spdMax,0,1);sty(he('hNeedle'),'transform',`rotate(${(-90+180*f).toFixed(1)}deg)`);sty(he('hArc'),'strokeDashoffset',(100-f*100).toFixed(1));
  txt('hDist',fmt(dL(Math.max(0,S.x))));
  if(S.coins!==lastCoins){if(lastCoins>=0)replay($('hCoinBox'),'pop');lastCoins=S.coins;txt('hCoins',fmt(S.coins))}
  const hi=nc?nc.y:A1?Math.max(bst*1.1,pk*1.1,100):Math.max(SPACE*1.25,save.best.alt*1.1,S.maxAlt*1.1);
  if(hi!==meterHi){meterHi=hi;$('mTop').innerHTML=nc?`${ic('flag')} ${nc.n}<small>${fL(nc.y)}</small>`:`${ic('star')} Beyond<small>${fL(hi)}</small>`}
  const fy=clamp(pos/hi,0,1);sty(he('mFill'),'transform',`scaleY(${fy.toFixed(3)})`);sty(he('mYou'),'bottom',(fy*100).toFixed(1)+'%');sty(he('mPeak'),'bottom',(clamp(pk/hi,0,1)*100).toFixed(1)+'%');
  const mb=he('mBest');sty(mb,'display',bst>0?'':'none');sty(mb,'bottom',(clamp(bst/hi,0,1)*100).toFixed(1)+'%');
  updBars();
}
const layerAt=y=>{let i=0;while(i<LAYERS.length-1&&y>=LAYERS[i+1].y)i++;return i};

/* ===================== results ===================== */
function checkAch(r){const out=[];for(const a of ACH){if(save.ach[a[0]])continue;let ok=false;try{ok=a[5](r||{alt:0,dist:0,spd:0,time:0,hitK:{}})}catch(e){}if(ok){save.ach[a[0]]=1;const c=achCash(a);save.cash+=c;save.rp+=a[4];out.push(a);if(!r)toast(`Achievement: ${a[1]} (+$${fmt(c)})`,'trophy')}}return out}
function showResults(){
  const prevBestA=save.best.alt,prevBestD=save.best.dist,prevChap=save.chap;
  const rows=payout(S);const st={alt:S.maxAlt,dist:S.dist,spd:S.maxV*3.6,time:S.air};const sb=S.mode==='sandbox';
  if(S.mode==='classic')rows[1][3]*=3;if(S.mode==='payload')for(const r of rows)r[3]=Math.round(r[3]*(1+.25*plTier));if(sb){for(const r of rows)r[3]=0;for(let i=rows.length-1;i>=0;i--)if(rows[i][1]==='')rows.splice(i,1)}
  let total=rows.reduce((a,r)=>a+r[3],0);const newBest={};
  if(!sb)for(const k in st)if(st[k]>save.best[k]){newBest[k]=save.best[k]>0;save.best[k]=Math.round(st[k])}
  const extra=[];
  if(S.mode==='classic')while((save.cl||0)<CLASSIC.length&&S.dist>=CLASSIC[save.cl||0]){const g=CLASSIC[save.cl||0];extra.push(['bonus',`Classic goal: ${fL(g)}`,Math.round(g*.6*A2CUR),4+(save.cl||0)*2]);save.cl=(save.cl||0)+1}
  if(S.mode==='payload'&&S.maxAlt>=SPACE&&!(save.pl||{})[plTier]){save.pl=save.pl||{};save.pl[plTier]=1;extra.push(['bonus',`Delivered the ${PL_NAME[plTier]} to space`,25000*plTier*A2CUR,8+plTier*2])}
  if(!sb)for(const k in MILES){while(save.miles[k]<MILES[k].length&&st[k]>=MILES[k][save.miles[k]]){const m=MILES[k][save.miles[k]],c=S.act===1?0:Math.round(m*MILE_PAY[k]*S.cur);extra.push(['mile',`Milestone: ${k==='alt'||k==='dist'?fL(m):k==='spd'?fS(m):fmt(m)+' s'} ${k==='alt'?'up':k==='dist'?'far':''}`,c,1]);save.miles[k]++}}
  if(S.act===1){const G=g1Arr(),op0=a1Open(G);for(const gl of a1Check(G,S)){G[gl.s*4+gl.k]=1;extra.push(['bonus',`Goal: ${g1Txt(gl.s,gl.k)}<br><small style="opacity:.8">${CHAPTERS[gl.s].n} stage</small>`,gl.pay,1])}
    const op1=a1Open(G);if(op1>op0&&op1<=5)setTimeout(()=>toast(`New stage open: ${CHAPTERS[op1-1].n}!`,'flag'),700)}
  if(S.wallHit&&!S.wallBroken)save.wallKnock=wallAfterHit(save.wallKnock,S.wallHit);
  while(!sb&&save.chap<CHAPTERS.length&&chDone(CHAPTERS[save.chap],save.chap)){const c=CHAPTERS[save.chap];extra.push(['bonus',`${c.k==='dist'?'Landmark':'Chapter'}: ${c.n}<br><small style="opacity:.8">${c.f}</small>`,c.cash,c.rp]);save.chap++;if(save.chap===NL)setTimeout(()=>toast('ACT 2 unlocked: fly UP to space!','rocket'),900)}
  save.st.flights++;save.st.coins+=S.coins;save.hist=(save.hist||[]).concat(Math.round(S.maxAlt)).slice(-24);
  const r={alt:S.maxAlt,dist:S.dist,spd:S.maxV*3.6,time:S.air,coins:S.coins,end:S.end,hits:S.hits,hp:S.hp,loops:S.loops,balloons:run.balloons,fuel:run.fuel,stagesDropped:run.stagesDropped,boostsUsed:run.boostsUsed,eng:!!K.nst,hitK:run.hitK,bounces:run.bounces,dust:run.dust,perfL:run.perfL,chute:run.chute};
  const achs=sb?[]:checkAch(r);
  if(S.mode==='daily'){const D=S.daily,ok=[S.coins>=D.X,S.maxAlt>=D.Y,S.maxAlt>=D.H&&S.hits===0],lab=DLAB(D);let first=!dailyStars(D);
    for(let i=0;i<3;i++)if(ok[i]&&!D.got[i]){D.got[i]=1;extra.push(['bonus',`Daily star: ${lab[i]}`,Math.round(D.Y*.3*S.cur),DSTAR_RP]);
      if(first){first=false;save.dStreak=save.dLast===prevKey(D.key)?(save.dStreak||0)+1:save.dLast===D.key?(save.dStreak||1):1;save.dLast=D.key;
        if(save.dStreak>1)extra.push(['bonus',`Daily streak: ${save.dStreak} days`,0,Math.min(5,save.dStreak-1)])}}}
  if(!sb&&S.maxAlt>=10000){const d=Math.floor(S.maxAlt/10000);extra.push(['bonus',`Research data (${fL(S.maxAlt)})`,0,d])}
  let rpG=0;for(const e of extra){total+=e[2];rpG+=e[3]}
  let wb=false;if(save.wb&&!sb){wb=true;total*=2;save.wb=0}
  save.cash+=total;save.rp+=rpG;save.day++;
  const firstSpace=S.space&&!save.space;if(firstSpace)save.space=save.day-1;
  persist();SDK.score(save.best.alt);
  const keyOf={'Max height':'alt','Distance':'dist','Top speed':'spd','Air time':'time'};
  const title=skipReq?'Flight ended':{boom:'KABOOM!',ground:'Touchdown!',pad:'Plop.',time:'Out of time',fall:S.maxAlt>=SPACE?'SPACE!':['Not bad!','Nice flight!','Great climb!','Sky high!'][Math.min(3,Math.floor(Math.log10(Math.max(10,S.maxAlt))-1))]}[S.end]||'Landed';
  $('rTitle').innerHTML=`<span>${title}</span>`;
  $('rSub').textContent=`Flight ${save.day-1} · ${MODES[S.mode].n} · ${S.act===1?(()=>{const l=CHAPTERS.filter(c=>c.k==='dist'&&S.dist>=c.y).pop();return l?`Past the ${l.n}`:'Near the farm'})():LAYERS[layerAt(S.maxAlt)].n}`+(sb?' · no earnings in Sandbox':'');
  const RICON={'Max height':'alt','Distance':'dist','Top speed':'speed','Air time':'time','Coins':'coin','Loop':'loop','Sound barrier':'speed','Perfect boost':'boost'};
  $('rRows').innerHTML=rows.map(rw=>{const has=rw[1]!=='',nb=newBest[keyOf[rw[0]]];return `<div class="row pre ${has?'':'bonus'}" data-c="${rw[3]}" data-v="${has?uCv(rw[1],rw[2])[0]:''}"><span class="ri">${ic(RICON[rw[0]]||'star')}</span><span class="k">${rw[0]}${has?`<b><span class="rvv">${fmt(uCv(rw[1],rw[2])[0])}</span> ${uCv(rw[1],rw[2])[1]}</b>`:''}</span><span class="rc">+$${fmt(rw[3])}</span>${nb?'<i class="stamp">NEW BEST</i>':''}</div>`}).join('');
  const xc=(cls,icon,title,c,rp,tag)=>{const m=/^(.*?)<br><small[^>]*>(.*)<\/small>$/.exec(title);return `<div class="xc pre ${cls}" data-c="${c}"><span class="xi">${ic(icon)}</span><span class="xt">${tag?`<em>${tag}</em>`:''}${m?`${m[1]}<small>${m[2]}</small>`:title}</span><span class="xr">${c?`<span class="pill">${ic('coin')}${fmt(c)}</span>`:''}${rp?`<span class="pill rp">${ic('rp')}${rp}</span>`:''}</span></div>`};
  {const ms=extra.filter(x=>x[0]==='mile'),ot=extra.filter(x=>x[0]!=='mile');let h='';
    if(ms.length>3)h+=xc('mile','flag',`${ms.length} milestones`,ms.reduce((a,x)=>a+x[2],0),ms.reduce((a,x)=>a+x[3],0),'MILESTONES');
    else h+=ms.map(x=>xc('mile','flag',x[1].replace('Milestone: ',''),x[2],x[3],'MILESTONE')).join('');
    h+=ot.map(x=>{const L=x[1];const isCh=L.startsWith('Chapter: ')||L.startsWith('Landmark: ')||L.startsWith('Goal: ');return xc(isCh?'chap':'bonus',isCh?'star':L.startsWith('Research')?'rp':L.startsWith('Delivered')?'rocket':L.startsWith('Daily')?'star':'dist',isCh?L.replace(/^(Chapter|Landmark|Goal): /,''):L,x[2],x[3],isCh?(L.startsWith('Landmark')?'LANDMARK REACHED':L.startsWith('Goal')?'GOAL':'CHAPTER COMPLETE'):'BONUS')}).join('');
    h+=achs.map(a=>xc('xach','trophy',a[1],achCash(a),a[4],'ACHIEVEMENT')).join('');
    if(wb)h+=`<div class="xc pre bonus" data-x2="1"><span class="xi">${ic('coin')}</span><span class="xt"><em>BONUS</em>Welcome back</span><span class="xr"><span class="pill" style="background:var(--r);color:#fff">×2</span></span></div>`;
    $('rExtra').innerHTML=h}
  const achTot=achs.reduce((s,a)=>s+achCash(a),0);
  {const hs=save.hist||[],mx=Math.max(...hs,save.best.alt,1);$('rSpark').innerHTML=hs.length>=2?`<div class="spark" title="Height per flight"><div class="sh"><span>HEIGHT · LAST ${hs.length} FLIGHTS</span><span>BEST ${fL(save.best.alt)}</span></div><div class="sbars"><div class="bl" style="bottom:${(Math.sqrt(save.best.alt/mx)*100).toFixed(1)}%"></div>${hs.map((v,i)=>`<i class="${i===hs.length-1?'cur':''}" style="height:${Math.max(4,Math.sqrt(v/mx)*100).toFixed(1)}%;animation-delay:${i*25}ms"></i>`).join('')}</div></div>`:''}
  let pf0=0,pf1=0;{const nc=CHAPTERS[save.chap],pc=CHAPTERS[save.chap-1];if(nc){const lo=pc&&pc.k===nc.k?pc.y:0,pb=nc.k==='dist'?prevBestD:prevBestA;pf1=clamp((bestOf(nc)-lo)/(nc.y-lo),0,1);pf0=save.chap===prevChap?clamp((pb-lo)/(nc.y-lo),0,1):0;
      $('rProg').innerHTML=`<div class="prog"><div class="pl">${ic(nc.k==='dist'?'dist':'flag')}Next: ${nc.n}<span>${fmt(dL(bestOf(nc)))} / ${fL(nc.y)}</span></div><div class="pb"><i id="rPb" style="width:${(pf0*100).toFixed(1)}%"></i></div></div>`}
    else $('rProg').innerHTML=`<div class="prog"><div class="pl">${ic('star')}Every chapter cleared!<span>Best ${fL(save.best.alt)}</span></div><div class="pb"><i id="rPb" style="width:100%"></i></div></div>`}
  $('rAd').hidden=!SDK.on;$('rAd').disabled=false;$('rAd').dataset.v=total;
  $('rTotBox').querySelectorAll('.x2').forEach(e=>e.remove());$('oRes').hidden=false;$('rBody').scrollTop=0;
  runRes(total+achTot,pf1);
  pendingSpace=firstSpace;
}
let pendingSpace=false,RA=null;
function runRes(final,pf){
  if(RA)RA.kill();const R={t:[],c:[],done:false,final};RA=R;const tot=$('rTot');let cur=0;const setT=v=>{cur=v;tot.textContent=fmt(v)};setT(0);$('rSkip').hidden=false;
  const els=[...$('rRows').children,...$('rExtra').children],at=(ms,f)=>R.t.push(setTimeout(f,ms));
  let totC=null;const totTo=v=>{if(totC)totC();const a=cur;totC=tween(380,k=>setT(Math.round(a+(v-a)*k)))};R.c.push(()=>totC&&totC());
  const end=silent=>{if(R.done)return;R.done=true;R.t.forEach(clearTimeout);R.c.forEach(f=>f());
    for(const e of els){e.classList.remove('pre');e.classList.add('in');const s=e.querySelector('.stamp');if(s)s.classList.add('in');const v=e.querySelector('.rvv');if(v)v.textContent=fmt(+e.dataset.v);const rc=e.querySelector('.rc');if(rc)rc.textContent='+$'+fmt(+e.dataset.c)}
    const pb=$('rPb');if(pb)pb.style.width=(pf*100).toFixed(1)+'%';setT(final);$('rSkip').hidden=true;if(!silent){replay($('rTotBox'),'tick');SND.buy()}};
  R.finish=()=>end(false);R.kill=()=>end(true);
  if(rm()){end(false);return}
  let t=420;
  for(const e of els){const c=+e.dataset.c||0,isRow=e.classList.contains('row');
    at(t,()=>{e.classList.remove('pre');e.classList.add('in');
      if(isRow){const v=+e.dataset.v||0,vv=e.querySelector('.rvv'),rc=e.querySelector('.rc');let lt=0;R.c.push(tween(420,k=>{if(vv)vv.textContent=fmt(v*k);rc.textContent='+$'+fmt(c*k);const n=performance.now();if(c>0&&k<1&&n-lt>70){lt=n;SND.coin()}}));
        const s=e.querySelector('.stamp');if(s)at(460,()=>{s.classList.add('in');SND.mile()})}
      else SND.mile();
      totTo(e.dataset.x2?final:Math.min(final,cur+c))});
    t+=isRow?280:340;if(isRow&&e.querySelector('.stamp'))t+=200}
  at(t+100,()=>{const pb=$('rPb');if(pb)pb.style.width=(pf*100).toFixed(1)+'%'});
  at(t+500,()=>end(false));
}
$('rCard').addEventListener('click',e=>{if(e.target.closest('button'))return;if(RA&&!RA.done)RA.finish()});
$('rAd').onclick=async()=>{const b=$('rAd');b.disabled=true;if(RA)RA.kill();const ok=await SDK.rewarded('double-cash');if(ok){const v=+b.dataset.v||0;save.cash+=v;persist();$('rTot').textContent=fmt((RA?RA.final:0)+v);$('rTotBox').insertAdjacentHTML('beforeend','<span class="x2">×2</span>');replay($('rTotBox'),'tick');b.hidden=true}else b.disabled=false};
function hangarAfterFlight(){goHangar();const n=save.st.flights;if(n>5&&n%3===0)SDK.interstitial()}
$('rOk').onclick=()=>{SND.click();if(RA)RA.kill();$('oRes').hidden=true;if(pendingSpace){pendingSpace=false;$('spSub').textContent=`Flight ${save.space}`;$('oSpace').hidden=false;SND.space();return}hangarAfterFlight()};
$('spOk').onclick=()=>{SND.click();$('oSpace').hidden=true;hangarAfterFlight()};
$('spConf').innerHTML=Array.from({length:22},(_,i)=>`<i style="left:${(i*4.6+Math.random()*3).toFixed(1)}%;background:${['#ffcf33','#ff4d5e','#5fd36b','#3d9bff','#c4a6ff'][i%5]};animation-delay:${(Math.random()*2.6).toFixed(2)}s;animation-duration:${(2.2+Math.random()*1.4).toFixed(2)}s"></i>`).join('');

/* ===================== intro (comic) ===================== */
const INTRO=['Every time Pip talks about flying, the farm laughs: <i>"Sure, Pip. When pigs fly!"</i>','Pip has heard enough. A box, a slingshot, a soda bottle...','First across the valley. Then all the way to <b>SPACE</b>!'];let introI=0,introRaf=0,introT0=0;
const PAN=[{z:1.6,fx:.3,fy:.8},{z:1.9,fx:'l',fy:.8},{z:1.02,fx:.5,fy:.5}];
function introFrame(t){const c=$('iCv'),r=c.getBoundingClientRect();if(!r.width||$('oIntro').hidden)return;const w=r.width,h=r.height;if(c.width!==Math.round(w*DPR)||c.height!==Math.round(h*DPR)){c.width=Math.round(w*DPR);c.height=Math.round(h*DPR)}
  const g=c.getContext('2d'),p=PAN[Math.min(introI,PAN.length-1)],k=rm()?0:Math.min(8,(t-introT0)/1000),z=p.z*(1+k*.012),W2=w*z,H2=h*z;let fx=p.fx;if(fx==='l'){const sc=Math.max(W2/300,H2/150);fx=(W2/2+60*sc)/W2}
  const tx=clamp(w/2-fx*W2,w-W2,0),ty=clamp(h/2-p.fy*H2,h-H2,0);g.setTransform(DPR,0,0,DPR,DPR*tx,DPR*ty);try{ART.drawTitleBg(g,W2,H2,t/1000)}catch(e){}introRaf=requestAnimationFrame(introFrame)}
function introStep(){$('iTxt').innerHTML=INTRO[introI];replay($('iTxt'),'in');replay($('iPanel'),'flip');$('iCap').textContent=`${introI+1} / ${INTRO.length}`;$('iDots').querySelectorAll('i').forEach((d,i)=>d.classList.toggle('on',i===introI));
  $('iNext').innerHTML=introI===INTRO.length-1?`${ic('rocket')} LET'S FLY!`:'NEXT';introT0=performance.now()}
function showIntro(){introI=0;$('oIntro').hidden=false;introStep();introRaf=requestAnimationFrame(introFrame)}
function introDone(){$('oIntro').hidden=true;cancelAnimationFrame(introRaf);save.tut.intro=1;persist();if(!save.st.flights)startFlight();else goHangar()}
$('iNext').onclick=()=>{SND.click();introI++;if(introI>=INTRO.length){introDone();return}introStep()};
$('iSkip').onclick=()=>{SND.click();introDone()};
$('bPlay').onclick=()=>{unlockAudio();SND.click();if(!save.tut.intro)showIntro();else goHangar()};
$('bLaunch').onclick=()=>{unlockAudio();SND.click();startFlight()};
for(const id of['tUnit','hUnit'])$(id).onclick=()=>{save.units=IMP()?'met':'imp';persist();refreshUnits();if(screen==='hangar')renderHangar()};
for(const id of['tSnd','hSnd'])$(id).onclick=()=>{unlockAudio();userMute=!userMute;save.mute=userMute;persist();if(AC){if(muted())AC.suspend();else AC.resume()}refreshSnd()};
/* ===================== input ===================== */
cv.addEventListener('pointerdown',e=>{unlockAudio();if(screen==='fly'&&aiming){chg.t=0;drag={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY};try{cv.setPointerCapture(e.pointerId)}catch(_){}}});
cv.addEventListener('pointermove',e=>{if(!drag)return;drag.x=e.clientX;drag.y=e.clientY;const dx=drag.x0-drag.x,dy=drag.y-drag.y0;if(Math.hypot(dx,dy)>8)aimAng=clamp(Math.atan2(dy,Math.max(1,dx)),12*Math.PI/180,88*Math.PI/180)});
cv.addEventListener('pointerup',()=>{if(!drag)return;const d=Math.hypot(drag.x-drag.x0,drag.y-drag.y0),pl=pullOf();drag=null;if(screen==='fly'&&aiming&&d>24){lastPull=pl;doLaunch()}});
cv.addEventListener('pointercancel',()=>drag=null);
function hold(id,on,off){const b=$(id);const dn=e=>{e.preventDefault();unlockAudio();b.classList.add('on');on()},up=e=>{b.classList.remove('on');off()};b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',up);b.addEventListener('pointerleave',up);b.addEventListener('pointercancel',up)}
hold('cL',()=>{inp.pitch=1;save.tut.steer=1;hintClear('Steer')},()=>{if(inp.pitch===1)inp.pitch=0});
hold('cR',()=>{inp.pitch=-1;save.tut.steer=1;hintClear('Steer')},()=>{if(inp.pitch===-1)inp.pitch=0});
$('cB').addEventListener('pointerdown',e=>{e.preventDefault();unlockAudio();doBoost()});
function hintClear(p){if($('hHint').textContent.startsWith(p))hint('')}
function doBoost(){if(!S||S.end||aiming||S.st!=='fly')return;
  if(dropMode()){const ev=[],r=dropStage(S,ev);ev.forEach(handleEv);hintClear('Tap');
    if(r===1){toast('PERFECT DROP! +8% speed','boost');SND.mile();shake=10;if(!window.__flat)punch=.1;boostFx();run.perfDrops=(run.perfDrops||0)+1}
    else if(r===0)toast('Too early! That fuel is lost','fuel');return}
  if(S.K.chute){if(deployChute(S)){run.chute=1;boostFx();SND.balloon();toast('Parachute open!','wind');hintClear('Tap')}return}
 const perfect=S.boosts>0&&(Math.abs(S.vy)<6||(run.stageT&&S.t-run.stageT<.4&&S.stage<=S.stages.length));const bp=S.K.bp;if(perfect)S.K.bp*=1.3;const ok=useBoost(S);S.K.bp=bp;if(ok&&!window.__flat)punch=.1;
  if(ok&&perfect){const c=Math.round((40+S.y*.02)*S.cur);S.bonus.push(['Perfect boost',c]);toast(`PERFECT BOOST! +$${fmt(c)}`,'boost');SND.mile()}
  if(ok){boostFx();run.boostsUsed++;SND.boost();shake=10;try{ART.spawnFx('boost',S.x,S.y,{th:S.th})}catch(_){}}}
let ff=1;function ffLabel(){$('hFF').innerHTML=`<svg viewBox="0 0 24 20"><use href="#i-ff"/></svg>${ff}×`;$('hFF').classList.toggle('on',ff>1)}ffLabel();
$('hFF').onclick=()=>{SND.click();ff=ff===1?2:ff===2?4:1;ffLabel()};
addEventListener('keydown',e=>{if(e.repeat)return;keys[e.code]=1;unlockAudio();
  if(paused&&(e.code==='Escape'||e.code==='KeyP')){$('pRes').onclick();return}
  if(screen==='fly'){if(aiming){if(e.code==='Escape'||e.code==='KeyP'){pause();return}if(e.code==='Space'||e.code==='Enter'){lastPull=1;doLaunch()};return}
    if(e.code==='KeyF'){$('hFF').onclick()}if(e.code==='Escape'||e.code==='KeyP')pause()}keyInp()});
addEventListener('keyup',e=>{keys[e.code]=0;keyInp()});
function keyInp(){if(screen!=='fly'||aiming)return;const l=keys.ArrowLeft||keys.KeyA,r=keys.ArrowRight||keys.KeyD;if(l||r){save.tut.steer=1;hintClear('Steer')}if(l||r)inp.pitch=l&&!r?1:r&&!l?-1:0;else if(keyMode)inp.pitch=0;keyMode=!!(l||r);
  if(keys.Space||keys.ArrowUp||keys.KeyW){if(!keyB)doBoost();keyB=true}else keyB=false}
let keyMode=false,keyB=false;
/* pause */
let paused=false;
function pause(){if(screen!=='fly'||paused||(S&&S.end))return;$('pEnd').textContent=aiming?'BACK TO HANGAR':'END FLIGHT';paused=true;$('oPause').hidden=false;loopsOff();inp={pitch:0,boost:false};persist();if(AC&&AC.state==='running')AC.suspend()}
$('hPause').onclick=()=>{SND.click();pause()};
$('pRes').onclick=()=>{paused=false;$('oPause').hidden=true;unlockAudio()};
$('pEnd').onclick=()=>{paused=false;$('oPause').hidden=true;unlockAudio();if(aiming){goHangar();return}skipReq=true};
SDK.onPause(pause);SDK.onResume(()=>{});
/* aim with keys */
function aimKeys(dt){if(!aiming)return;if(keys.ArrowUp||keys.KeyW)aimAng=Math.min(88*Math.PI/180,aimAng+dt*1.2);if(keys.ArrowDown||keys.KeyS)aimAng=Math.max(12*Math.PI/180,aimAng-dt*1.2)}

/* ===================== frame ===================== */
/* quality tier (auto, see f_boot.js): 0 = DPR up to 2, full art; 1 = DPR 1; 2 = DPR 1 + low-quality art; 3 = 0.75x render scale */
let qTier=0;
function setQTier(n){qTier=clamp(n|0,0,3);try{ART.setQuality(qTier>=2?'low':'high')}catch(e){}resize()}
function resize(){DPR=qTier>=3?.75:Math.min(qTier>=1?1:2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*DPR|0;cv.height=H*DPR|0;if(screen==='hangar'){if(tab==='log'&&!narrow())renderHangar();else drawPreview()}
  if(screen==='fly'&&S)requestAnimationFrame(()=>{const r=$('hudTL').getBoundingClientRect();$('toasts').style.setProperty('--tt',Math.round(r.bottom+10)+'px')})}
addEventListener('resize',resize);
function update(dt){
  if(screen==='fly'&&S&&!paused){
    aimKeys(dt);chargeTick(dt);physTick(dt);mudTick(dt);updateCam(dt);try{ART.updateFx(dt*Math.min(warp,3))}catch(e){}
    if(S.st==='fly'&&!S.end){const sp=Math.hypot(S.vx,S.vy),rho=rhoAt(S.y);setLoop('wind',Math.min(.24,sp*sp*rho/9000),300+Math.min(1800,sp*5));setLoop('rocket',S.thrusting?.3:0,S.thrusting?380+act('engine')*40:300)}else{setLoop('wind',0);setLoop('rocket',0)}
    shake*=Math.pow(.02,dt);hudT-=dt;if(hudT<=0){hudT=.08;updHud();if(S.st==='fly'&&!S.end){courseCheck();if(S.daily)dailyTick();goalTick()}}
    Wd.k=ART.objK?ART.objK(700/(H/cam.sc)):1;
  }
}
function drawOverlay(t){const vw=W-50;
  if(aiming&&slingOn&&drag){const h=clamp(H*.28,90,170);try{ART.drawCharge(cx,W-96,H-140,h,pullOf(),t)}catch(e){}}
  if(aiming&&K&&K.cannon){const h=clamp(H*.28,90,170);try{ART.drawCharge(cx,W-96,H-140,h,chg.c,t)}catch(e){}}
  if(S.mode==='daily'&&S.daily&&!aiming){const D=S.daily;try{if(!D.got[1])ART.drawGoalLine(cx,vw,H,cam,D.Y,`Daily \u2605 ${fL(D.Y)}`,'#8b5cf6');if(!D.got[2]&&S.hits===0)ART.drawGoalLine(cx,vw,H,cam,D.H,`No-hit \u2605 ${fL(D.H)}`,'#0ca678')}catch(e){}}
  if(S.act===1){const nl=(()=>{const c=CHAPTERS[save.chap];return c&&c.k==='dist'?{n:c.n,y:c.fin?wallX():c.y}:null})();if(!aiming)try{if(nl)ART.drawGoalX(cx,W,H,cam,nl.y,`${nl.n} \u00b7 ${fL(nl.y)}`,'#e8590c');if(save.best.dist>40&&(!nl||Math.abs(save.best.dist-nl.y)>20))ART.drawGoalX(cx,W,H,cam,save.best.dist,`Best ${fL(save.best.dist)}`,'#1c7ed6')}catch(e){}}
  const nc=S.act===1?null:CHAPTERS.find(c=>c.k==='alt'&&c.y>Math.max(S.maxAlt,save.best.alt));if(nc&&!aiming&&S.mode!=='daily')try{ART.drawGoalLine(cx,vw,H,cam,nc.y,`${nc.n} \u00b7 ${fL(nc.y)}`,'#e8590c')}catch(e){}
  if(S.act!==1&&save.best.alt>30&&!aiming&&S.mode!=='daily'&&(!nc||Math.abs(save.best.alt-nc.y)>20))try{ART.drawGoalLine(cx,vw,H,cam,save.best.alt,`Best ${fL(save.best.alt)}`,'#1c7ed6')}catch(e){}
  warnings=warnings.filter(o=>!o.got&&S&&!S.end&&Math.hypot(o.x-S.x,o.y-S.y)<1400);
  for(const o of warnings){const sx=W/2+(o.x-cam.x)*cam.sc,sy=H/2-(o.y-cam.y)*cam.sc;if(sx>20&&sx<W-20&&sy>20&&sy<H-20)continue;
    const x=clamp(sx,34,W-70),y=clamp(sy,110,H-120);try{ART.drawWarning(cx,x,y,t,Math.atan2(sy-y,sx-x))}catch(e){}}
}
function draw(t){
  cx.setTransform(DPR,0,0,DPR,0,0);
  if(screen==='fly'&&S){try{ART.drawScene(cx,W,H,cam,S,Wd,gearOf(),t,{aimAng,aiming,warp,shake,mode,payload:mode==='payload'?plTier:0,cos:cosOf(),pull:slingOn&&aiming&&drag?pullOf():null,aimV0:slingOn&&aiming&&drag?K.v0*pullMul(pullOf()):0})}catch(e){console.error(e);cx.fillStyle='#7cc7ff';cx.fillRect(0,0,W,H)}
    drawOverlay(t)}
  else if(screen!=='hangar'){try{ART.drawTitleBg(cx,W,H,t)}catch(e){cx.fillStyle='#7cc7ff';cx.fillRect(0,0,W,H)}}
}
