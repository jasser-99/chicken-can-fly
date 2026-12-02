const ART=(()=>{
/* ================= When Pigs Fly: procedural art (Canvas 2D only) ================= */
const INK='#16181d',TAU=Math.PI*2,PI=Math.PI;
const cl=(v,a,b)=>v<a?a:v>b?b:v,lp=(a,b,k)=>a+(b-a)*k,sat=v=>v<0?0:v>1?1:v;
function hs(a,b,c){let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1442695041))|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296}
function rngF(seed){let s=(Math.imul(seed|0,2654435761)>>>0)||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296}}
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};
const hx=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
const mixa=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const rgb=(c,a)=>a==null?`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`:`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const objK=sc=>Math.max(1,18/(5*sc));
/* ---------- path helpers ---------- */
let LW=2;
function rr(g,x,y,w,h,r){r=Math.min(r,w/2,h/2);g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function poly(g,a){g.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath()}
function ell(g,x,y,rx,ry,rot){g.moveTo(x+rx*Math.cos(rot||0),y+rx*Math.sin(rot||0));g.ellipse(x,y,Math.abs(rx),Math.abs(ry),rot||0,0,TAU)}
function cir(g,x,y,r){g.moveTo(x+r,y);g.arc(x,y,Math.abs(r),0,TAU)}
function fs(g,f,lw){if(f){g.fillStyle=f;g.fill()}const w=lw==null?LW:lw;if(w>0){g.lineWidth=w;g.strokeStyle=INK;g.stroke()}}
function sh(g,f,b,lw){g.beginPath();b(g);fs(g,f,lw)}
function fl(g,f,b){g.beginPath();b(g);g.fillStyle=f;g.fill()}
function ln(g,c,w,pts){g.beginPath();g.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
function clipDo(g,b,fn){g.save();g.beginPath();b(g);g.clip();fn();g.restore()}
function star(g,x,y,r,n,ir,rot){rot=rot||-PI/2;for(let i=0;i<n*2;i++){const a=rot+i*PI/n,rr2=i%2?r*ir:r;i?g.lineTo(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2):g.moveTo(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2)}g.closePath()}

/* ---------- sprite cache (bucketed by device px per unit) ---------- */
let DPR=1,FR=0,built=0;
/* SC: key -> {m: Map(bucket -> sprite), last}. No string building on the hot path: callers pass constant keys. */
const SC=new Map();let nSpr=0;
function spr(key,u,x0,y0,w,h,fn,maxPx,arg){
  maxPx=maxPx||1600;
  let b=Math.pow(2,Math.ceil(Math.log2(Math.max(u,.02))));
  b=Math.min(b,maxPx/Math.max(w,h));
  let e=SC.get(key);if(!e){e={m:new Map(),last:null};SC.set(key,e)}
  let s=e.m.get(b);
  if(s){s.f=FR;return s}
  if(built>=5&&e.last)return e.last;
  built++;
  const c=mk(w*b+4,h*b+4),g=c.getContext('2d');g.translate(2,2);g.scale(b,b);g.translate(-x0,-y0);g.lineJoin='round';g.lineCap='round';
  const saveLW=LW;fn(g,b,arg);LW=saveLW;
  s={c,b,x0,y0,f:FR};e.m.set(b,s);e.last=s;
  if(++nSpr>260){for(const v of SC.values())for(const [bb,sp] of v.m)if(sp.f<FR-30&&sp!==v.last){v.m.delete(bb);nSpr--}}
  return s;
}
/* line width in local units for a sprite rendered at b device-px/unit: css px = clamp(cssPerUnit*k) */
const lwFor=(b,k,mn,mx)=>cl(b/DPR*k,mn,mx)*DPR/b;
function blit(ctx,s,x,y,u,rot,fx,fy){
  const m=u/s.b,ox=(s.x0*s.b-2)*m,oy=(s.y0*s.b-2)*m,w=s.c.width*m,h=s.c.height*m;
  if(!rot&&!fx&&!fy){ctx.drawImage(s.c,x+ox,y+oy,w,h);return}
  ctx.save();ctx.translate(x,y);if(rot)ctx.rotate(rot);if(fx||fy)ctx.scale(fx||1,fy||1);ctx.drawImage(s.c,ox,oy,w,h);ctx.restore();
}

/* ======================================================================
   SHIP
   local units: +x = nose, -y = top (pilot side). body spans x -22..32
   ====================================================================== */
const BT=-22,BN=32,BL=BN-BT,SL=22,NZ=7;
/* visual extents (local units) used so that px = full visual length (body+stages+fins+payload, flame excluded) */
const NOSE_X=[35,27,34,35,33,38,37,40],FIN_TAIL=[-23,-26,-30,-28,-34,-40,-52],FIN_BOT=[24,26,31,27,35,48,38],FIN_TOP=[-24,-26,-31,-26,-30,-36,-36];
const LAYC=new Map();
function lay(gear,left,pl){
  const nF=gear.engine?Math.max(1,gear.stages|0):0;
  let n=left==null?nF:Math.max(0,Math.min(nF,left|0));
  const bi=gear.body?gear.body[0]:0,fi=gear.fins?gear.fins[0]:-1,X=gear.boost;pl=pl|0;
  const key=bi+','+fi+','+nF+','+(X?X[0]:-1)+','+pl;let b=LAYC.get(key);
  if(!b){
    let x0=Math.min(-31,BT-nF*SL-(nF?NZ+(gear.engine&&gear.engine[0]===0?7:0):0)),x1=NOSE_X[bi]||35,y0=HEAD[bi][1]-17,y1=bi===4?20.5:15;
    if(fi>=0){x0=Math.min(x0,FIN_TAIL[fi]);y1=Math.max(y1,FIN_BOT[fi]);y0=Math.min(y0,FIN_TOP[fi])}
    if(X)y1=Math.max(y1,21.5);
    if(pl){const sz=[0,14,16,17,21][pl]||14;y1=Math.max(y1,26+(pl===4?sz*1.05:sz)+1)}
    b={len:x1-x0,mid:(x0+x1)/2,midY:(y0+y1)/2,h:y1-y0};LAYC.set(key,b);
  }
  return{nF,n,len:b.len,mid:b.mid,midY:b.midY,h:b.h,noz:BT-n*SL-(n?NZ:0)};
}
/* px that makes the ship fit a w x h box at angle th */
function fitPx(gear,th,w,h,st){st=st||{};const L=lay(gear,st.stagesLeft,st.payload);const c=Math.abs(Math.cos(th)),s=Math.abs(Math.sin(th)),r=L.h/L.len;
  return Math.min(w/(c+r*s),h/(s+r*c));}
const BOD_COL=[
  ['#cf9455','#ad723f','#e4bb7f'],['#b7c4d2','#8b9aab','#dfe7ef'],['#d8432f','#a82f22','#f07a5f'],['#c7d0da','#97a3b2','#eef3f8'],
  ['#f7f9fc','#d2d9e5','#ffffff'],['#a9bccf','#7b90a6','#d9e5f0'],['#f4f6f8','#cfd5dd','#ffffff'],['#3d4454','#2a303c','#5b6578']];
/* cosmetics (#2): paint schemes replace a body's palette; special ones add a pattern */
const PAINT=[null,['#e8343f','#b8202b','#ffffff'],['#7ee0c3','#4fbf9f','#ffd3e2'],['#ff9a2e','#d4731a','#2a2f37'],['#24345e','#16213f','#f2c14e'],['#f2c14e','#c9962a','#fff3c4']];
function bodyPath(g,i){
  switch(i){
    case 0:g.rect(-22,-12,50,25);break;
    case 1:poly(g,[-22,-15,26,-11,26,11,-22,15]);break;
    case 2:rr(g,-22,-14,52,28,4);break;
    case 3:g.moveTo(-22,-13);g.lineTo(12,-13);g.bezierCurveTo(26,-13,34,-6,35,0);g.bezierCurveTo(34,6,26,13,12,13);g.lineTo(-22,13);g.closePath();break;
    case 4:g.moveTo(-25,-14);g.lineTo(29,-11);g.quadraticCurveTo(29,13,13,13);g.lineTo(-11,13);g.quadraticCurveTo(-25,13,-25,-14);g.closePath();break;
    case 5:g.moveTo(-22,-10);g.bezierCurveTo(-10,-16,16,-16,38,0);g.bezierCurveTo(16,16,-10,16,-22,10);g.closePath();break;
    case 6:g.moveTo(-22,-12);g.lineTo(14,-12);g.bezierCurveTo(28,-12,37,-4,37,2);g.bezierCurveTo(36,9,26,13,14,13);g.lineTo(-22,13);g.closePath();break;
    default:poly(g,[-22,-12,8,-14,28,-7,40,0,28,7,8,14,-22,12]);
  }
}
const HEAD=[[5,-23],[5,-24],[4,-25],[7,-24],[3,-22],[6,-21],[8,-21],[7,-21]];
const TOPY=[-12,-14.5,-14,-13,-12.5,-14,-12,-13.5];
function bolts(g,pts,r){g.beginPath();for(let i=0;i<pts.length;i+=2)cir(g,pts[i],pts[i+1],r);g.fillStyle='#e9eef3';g.fill();g.lineWidth=LW*.5;g.strokeStyle=INK;g.stroke()}
function drawBody(g,i,lvl,t,pc){
  const C=pc&&PAINT[pc]?PAINT[pc]:BOD_COL[i];
  /* back pieces */
  if(i===0){sh(g,'#c58a4c',g=>poly(g,[19,-12,23,-23,35,-18,28,-12]))}
  if(i===3){sh(g,'#aab5c2',g=>ell(g,-9,-19,9,3.2,-0.9))}
  sh(g,C[0],g=>bodyPath(g,i));
  clipDo(g,g=>bodyPath(g,i),()=>{
    fl(g,C[1],g=>g.rect(-40,6,90,20));
    fl(g,C[2],g=>g.rect(-40,-18,90,i===0?2.5:4));
    if(pc===3){g.fillStyle='#2a2f37';for(let x=-30;x<46;x+=11){g.beginPath();g.moveTo(x,-16);g.lineTo(x+5,-16);g.lineTo(x-3,16);g.lineTo(x-8,16);g.closePath();g.fill()}}
    else if(pc===4){g.fillStyle='#f2c14e';for(const q of[[-14,-8],[2,-10],[16,-6],[-6,-2],[10,0]]){g.beginPath();star(g,q[0],q[1],1.6,4,.4);g.fill()}}
    else if(pc===5){fl(g,'rgba(255,255,255,.55)',g=>poly(g,[-30,-16,-22,-16,-36,16,-44,16]));fl(g,'rgba(255,255,255,.35)',g=>poly(g,[-16,-16,-12,-16,-26,16,-30,16]))}
    switch(i){
      case 0:fl(g,'#e9cf98',g=>g.rect(-2,-14,8,30));g.globalAlpha=.25;ln(g,'#7a4d22',LW*.6,[-16,-12,-16,13]);ln(g,'#7a4d22',LW*.6,[16,-12,16,13]);g.globalAlpha=1;
        g.save();g.translate(17,2);g.rotate(-.12);sh(g,null,g=>rr(g,-8,-4,16,8,1.5),0);g.strokeStyle='#d8262f';g.lineWidth=1.2;g.stroke();
        g.fillStyle='#d8262f';g.font='bold 5.2px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('FRAGILE',0,.3);g.restore();
        g.fillStyle=INK;g.beginPath();poly(g,[-15,4,-12,-1,-9,4]);g.rect(-13,4,2,4);g.fill();break;
      case 1:ln(g,'#7f8ea0',LW*.8,[-8,-14,-8,14]);ln(g,'#7f8ea0',LW*.8,[11,-12.5,11,12.5]);ln(g,'#eef3f8',LW*.5,[-7,-14,-7,14]);fl(g,'#9aa8b8',g=>g.rect(22,-12,6,24));break;
      case 2:for(const x of[-9,13]){fl(g,C[1],g=>g.rect(x-2,-15,4,30));fl(g,C[2],g=>g.rect(x-2,-15,1.3,30))}
        fl(g,'#ffd23f',g=>g.rect(-5,-2,14,8));g.fillStyle=INK;g.beginPath();poly(g,[2,-1,6,5,-2,5]);g.fill();fl(g,'#ffd23f',g=>cir(g,2,3.4,.8));break;
      case 3:g.fillStyle='#7d8896';for(const x of[-14,-2,10])for(const y of[-9,9]){g.beginPath();cir(g,x,y,1);g.fill()}
        ln(g,'#8792a1',LW*.6,[4,-13,4,13]);
        /* hand-painted stripe (a little wobbly) */g.strokeStyle='#ffcf33';g.lineWidth=2.6;g.lineCap='round';g.beginPath();g.moveTo(-20,-3.2);for(let x=-17;x<=26;x+=3)g.lineTo(x,-3.2+Math.sin(x*.7)*.35);g.stroke();g.lineCap='round';
        /* riveted patch plate */sh(g,'#aab5c3',g=>rr(g,-19,3.5,9,6.5,1),LW*.5);g.fillStyle='#5d6672';for(const q of[[-17.8,4.8],[-11.2,4.8],[-17.8,8.7],[-11.2,8.7]]){g.beginPath();cir(g,q[0],q[1],.6);g.fill()}
        /* dent */g.globalAlpha=.35;ln(g,'#3a4250',LW*.55,[17,-11.8,19.5,-9.6,22.5,-11.2]);g.globalAlpha=.7;ln(g,'#ffffff',LW*.45,[17.2,-10.6,19.6,-8.6,22.2,-10]);g.globalAlpha=1;break;
      case 4:fl(g,'#e83a4a',g=>g.rect(-30,0,70,3.2));fl(g,'#3d9bff',g=>g.rect(-30,3.2,70,1.6));break;
      case 5:g.save();g.transform(1,0,-.5,1,0,0);fl(g,'#ff8a3d',g=>g.rect(-8,-2,62,5));fl(g,'#fff',g=>g.rect(-8,3,62,1.4));g.restore();ln(g,C[1],LW*.5,[6,-15,6,15]);ln(g,C[1],LW*.5,[-10,-15,-10,15]);
        g.fillStyle='#5d6672';for(const xx of[-10,6])for(let y=-11;y<=11;y+=5.5){g.beginPath();cir(g,xx+1.6,y,.55);g.fill()}
        /* scuffed, slightly bent tail corner */fl(g,'rgba(40,50,70,.22)',g=>poly(g,[-25,-14,-19,-14,-25,-8]));ln(g,'#ffffff',LW*.4,[-24,-12.5,-20.5,-13.2]);break;
      case 6:fl(g,'#23262d',g=>{g.moveTo(-30,4);g.lineTo(26,4);g.quadraticCurveTo(36,2,42,-6);g.lineTo(50,30);g.lineTo(-30,30);g.closePath()});
        g.strokeStyle='#3a3f49';g.lineWidth=.5;g.beginPath();for(let x=-22;x<40;x+=5){g.moveTo(x,4);g.lineTo(x,16)}for(let y=8;y<16;y+=4){g.moveTo(-22,y);g.lineTo(40,y)}g.stroke();
        ln(g,'#c9d0d9',LW*.5,[-6,-12,-6,4]);fl(g,'#e8343f',g=>g.rect(-18,-6,10,2));fl(g,'#3d9bff',g=>g.rect(-18,-4,10,2));break;
      case 7:fl(g,'#4d5668',g=>poly(g,[-22,-12,8,-14,28,-7,40,0,-22,-2]));fl(g,'#f2c14e',g=>poly(g,[27,-12,50,0,27,12]));fl(g,'#ffe08a',g=>poly(g,[28,-7,40,0,30,-1]));
        g.globalAlpha=.35;ln(g,'#4ff0ff',LW*2.2,[-20,3,8,3,26,-1]);g.globalAlpha=1;ln(g,'#9ffaff',LW*.7,[-20,3,8,3,26,-1]);break;
    }
    if(lvl>=2){fl(g,i===7?'#f2c14e':'#ffffff',g=>g.rect(-40,-6.5,90,1.6));fl(g,i===2?'#ffd23f':'#e8343f',g=>g.rect(-40,-4.9,90,1.2))}
  });
  sh(g,null,g=>bodyPath(g,i));
  if(i===3){sh(g,'#e0a940',g=>cir(g,21,3,5.4));sh(g,'#9fd8ff',g=>cir(g,21,3,3.6));fl(g,'rgba(255,255,255,.85)',g=>ell(g,19.8,1.6,1.3,.8,-.6))}
  if(i===2){sh(g,'#9aa5b1',g=>{g.moveTo(30,-12);g.quadraticCurveTo(38,0,30,12);g.closePath()});sh(g,'#5b6470',g=>rr(g,-16,-16.5,5,3,1))}
  if(i===4){/* clawfeet + faucet */for(const x of[-12,16]){sh(g,'#e6b23a',g=>{g.moveTo(x-2.5,11);g.lineTo(x+2.5,11);g.lineTo(x+1.5,17);g.lineTo(x-1.5,17);g.closePath()});sh(g,'#e6b23a',g=>cir(g,x,18.2,2))}
    sh(g,'#f4f6fa',g=>rr(g,-27,-15.5,58,4.4,2.2));sh(g,'#c5ced9',g=>{g.moveTo(26,-15);g.lineTo(26,-21);g.quadraticCurveTo(26,-24,31,-24);g.lineTo(33,-24);g.lineTo(33,-21.5);g.lineTo(29,-21.5);g.lineTo(29,-15);g.closePath()})}
  if(lvl>=1){const B={0:[-19,-9,25,-9,-19,10,25,10],1:[-18,-11,22,-8,-18,11,22,8],2:[-18,-10,26,-10,-18,10,26,10],3:[-18,-9,-18,9,8,-9,8,9],4:[-20,7,24,7],5:[-16,-7,-16,7,20,-6,20,6],6:[-18,-8,-18,8,10,-8],7:[-18,-8,-18,8,6,-10,6,10]}[i];bolts(g,B,1.1)}
  if(lvl>=3){sh(g,'#ffd23f',g=>star(g,i===0?-14:-12,i===6?-4:2,4.2,5,.45),LW*.6)}
}
function bodyFront(g,i,t,pc){
  /* drawn after the pilot: collars / canopies */
  const [hx,hy]=HEAD[i],ty=TOPY[i],C=pc&&PAINT[pc]?PAINT[pc]:BOD_COL[i];
  if(i===0){sh(g,C[0],g=>g.rect(-6,ty,24,2.6),0);ln(g,INK,LW,[-6,ty,18,ty])}
  else if(i<=4){const w=i===4?14:12.5;sh(g,i===4?'#f4f6fa':C[1],g=>{g.moveTo(hx-w,ty);g.ellipse(hx,ty,w,3.2,0,PI,0,true);g.closePath()});
    if(i===4){g.fillStyle='#ffffff';g.strokeStyle='#9fc9ef';g.lineWidth=LW*.6;for(const b of[[-9,-15,3],[-6,-17,2.2],[17,-15.5,3.2],[20,-17.5,2],[13,-16,2],[-3,-15,2]]){g.beginPath();cir(g,b[0],b[1],b[2]);g.fill();g.stroke()}}}
  else{/* canopy */
    const tint=i===7?'rgba(255,214,120,.28)':i===6?'rgba(120,180,230,.3)':'rgba(170,225,255,.3)';
    sh(g,tint,g=>{g.moveTo(hx-14,ty+1);g.bezierCurveTo(hx-14,ty-19,hx+12,ty-24,hx+22,ty+1);g.closePath()});
    fl(g,'rgba(255,255,255,.75)',g=>{g.moveTo(hx-9,ty-6);g.quadraticCurveTo(hx-8,ty-15,hx+1,ty-17);g.quadraticCurveTo(hx-5,ty-12,hx-6,ty-5);g.closePath()});
    ln(g,i===7?'#f2c14e':'#5d6b7a',LW*1.2,[hx-14,ty+1,hx+22,ty+1]);
  }
}
/* ---- cosmetics (#2): hats sit on Pip's head (centre hx,hy, radius r) ---- */
function drawHat(g,id,hx,hy,r,t){
  const top=hy-r*.78;
  switch(id){
    case 1:{/* party hat */g.save();g.translate(hx+r*.1,top);g.rotate(.18);const cone=g=>poly(g,[-r*.55,0,r*.55,0,0,-r*1.55]);sh(g,'#ff6fa8',cone);
      clipDo(g,cone,()=>{g.fillStyle='#ffd23f';for(let k=0;k<3;k++){g.beginPath();g.rect(-r,-r*(.3+k*.45),r*2,r*.18);g.fill()}});sh(g,null,cone);sh(g,'#7be0ff',g=>cir(g,0,-r*1.6,r*.2),LW*.7);g.restore();break}
    case 2:{/* propeller beanie */const cap=g=>{g.moveTo(hx-r*.85,top+r*.15);g.bezierCurveTo(hx-r*.85,top-r*.95,hx+r*.85,top-r*.95,hx+r*.85,top+r*.15);g.closePath()};sh(g,'#e8343f',cap);
      clipDo(g,cap,()=>{fl(g,'#ffd23f',g=>poly(g,[hx,top+r*.2,hx-r*.35,top-r,hx+r*.05,top-r]));fl(g,'#3d9bff',g=>poly(g,[hx,top+r*.2,hx+r*.4,top-r,hx+r*.9,top-r*.3]));fl(g,'#5fd36b',g=>poly(g,[hx,top+r*.2,hx-r*.9,top-r*.4,hx-r*.5,top-r]))});
      sh(g,null,cap);ln(g,INK,LW,[hx,top-r*.62,hx,top-r*.95]);const a=Math.cos(t*28);sh(g,'#ffd23f',g=>ell(g,hx,top-r*1,r*.85*Math.abs(a)+r*.06,r*.13),LW*.7);sh(g,'#e8343f',g=>cir(g,hx,top-r,r*.12),LW*.6);break}
    case 3:{/* chef hat */sh(g,'#ffffff',g=>rr(g,hx-r*.6,top-r*.45,r*1.2,r*.55,r*.1));const puff=g=>{cir(g,hx-r*.42,top-r*.8,r*.42);cir(g,hx+r*.42,top-r*.8,r*.42);cir(g,hx,top-r*1.12,r*.5)};
      sh(g,'#ffffff',puff);ln(g,'#d9dee6',LW*.6,[hx-r*.2,top-r*.4,hx-r*.25,top-r*.7]);ln(g,'#d9dee6',LW*.6,[hx+r*.2,top-r*.4,hx+r*.25,top-r*.7]);break}
    case 4:{/* cowboy hat */sh(g,'#a86a32',g=>{g.moveTo(hx-r*.55,top-r*.05);g.bezierCurveTo(hx-r*.6,top-r*1.05,hx+r*.6,top-r*1.05,hx+r*.55,top-r*.05);g.closePath()});
      fl(g,'#7a4a22',g=>g.rect(hx-r*.57,top-r*.32,r*1.14,r*.2));sh(g,'#a86a32',g=>{g.moveTo(hx-r*1.35,top-r*.25);g.quadraticCurveTo(hx,top+r*.35,hx+r*1.35,top-r*.25);g.quadraticCurveTo(hx,top+r*.12,hx-r*1.35,top-r*.25);g.closePath()});
      sh(g,'#ffd23f',g=>star(g,hx,top-r*.22,r*.13,5,.45),LW*.5);break}
    case 5:{/* viking helmet */for(const sx of[-1,1])sh(g,'#fff6d8',g=>{g.moveTo(hx+sx*r*.6,top-r*.15);g.quadraticCurveTo(hx+sx*r*1.3,top-r*.3,hx+sx*r*1.2,top-r*1.2);g.quadraticCurveTo(hx+sx*r*1,top-r*.55,hx+sx*r*.55,top-r*.5);g.closePath()});
      const dome=g=>{g.moveTo(hx-r*.8,top+r*.1);g.bezierCurveTo(hx-r*.8,top-r*.95,hx+r*.8,top-r*.95,hx+r*.8,top+r*.1);g.closePath()};sh(g,'#a7b3c2',dome);
      sh(g,'#7d8a9c',g=>rr(g,hx-r*.82,top-r*.08,r*1.64,r*.22,r*.08),LW*.7);for(const k of[-.5,0,.5])fl(g,'#e1e6ee',g=>cir(g,hx+k*r,top+r*.03,r*.06));fl(g,'rgba(255,255,255,.6)',g=>ell(g,hx-r*.3,top-r*.55,r*.14,r*.22,.5));break}
    case 6:{/* crown */const cr=g=>poly(g,[hx-r*.7,top+r*.05,hx-r*.75,top-r*.75,hx-r*.38,top-r*.38,hx,top-r*.95,hx+r*.38,top-r*.38,hx+r*.75,top-r*.75,hx+r*.7,top+r*.05]);sh(g,'#ffcf33',cr);
      clipDo(g,cr,()=>fl(g,'#e9a514',g=>g.rect(hx-r,top-r*.12,r*2,r*.3)));sh(g,null,cr);sh(g,'#e8343f',g=>cir(g,hx,top-r*.2,r*.13),LW*.5);sh(g,'#3d9bff',g=>cir(g,hx-r*.42,top-r*.15,r*.1),LW*.5);sh(g,'#5fd36b',g=>cir(g,hx+r*.42,top-r*.15,r*.1),LW*.5);
      for(const q of[[-.75,-.75],[0,-.95],[.75,-.75]])sh(g,'#fff3c4',g=>cir(g,hx+q[0]*r,top+q[1]*r,r*.09),LW*.5);break}
    case 7:{/* space helmet: a glass bubble around the head */const R=r*1.5;g.save();g.globalAlpha=.9;fl(g,'rgba(190,235,255,.28)',g=>cir(g,hx,hy-r*.15,R));g.restore();
      g.lineWidth=LW*1.1;g.strokeStyle=INK;g.beginPath();cir(g,hx,hy-r*.15,R);g.stroke();fl(g,'rgba(255,255,255,.75)',g=>{g.moveTo(hx-R*.75,hy-r*.15-R*.25);g.quadraticCurveTo(hx-R*.6,hy-r*.15-R*.75,hx-R*.1,hy-r*.15-R*.88);g.quadraticCurveTo(hx-R*.5,hy-r*.15-R*.6,hx-R*.6,hy-r*.15-R*.15);g.closePath()});
      sh(g,'#c5ced9',g=>rr(g,hx-R*.75,hy+R*.55,R*1.5,R*.24,R*.1),LW*.8);break}
    case 8:{/* halo */const y=hy-r*1.65+Math.sin(t*2.2)*r*.08;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.5;fl(g,'rgba(255,230,120,.6)',g=>ell(g,hx,y,r*.95,r*.32));g.restore();
      g.lineWidth=r*.2;g.strokeStyle=INK;g.beginPath();ell(g,hx,y,r*.7,r*.2);g.stroke();g.lineWidth=r*.11;g.strokeStyle='#ffe066';g.beginPath();ell(g,hx,y,r*.7,r*.2);g.stroke();break}
  }
}
/* ---- the pilot: Pip the pig ---- */
const PINK='#f6a8b8',PINK2='#ffc6d2',PINKD='#e07d96';
/* mood: {scared:0..1, puff:0..1, wob:0..1}; blinks are automatic from t */
function pig(g,hx,hy,r,t,m){
  m=m||{};const sc=m.scared||0,pf=m.puff||0,wob=m.wob==null?.4:m.wob;
  const w=Math.sin(t*14)*1.2*(1+pf),w2=Math.sin(t*14+1.3)*1.6*(1+pf);
  /* scarf (flutters harder with speed) */
  const L2=1+pf*.35;
  const sc2=g=>{g.moveTo(hx-r*.3,hy+r*.45);g.bezierCurveTo(hx-r*1.2*L2,hy+r*.2+w,hx-r*1.9*L2,hy-r*.15-w,hx-r*2.8*L2,hy-r*.05+w2);
    g.lineTo(hx-r*3.1*L2,hy+r*.3+w2);g.lineTo(hx-r*2.6*L2,hy+r*.32+w);g.lineTo(hx-r*2.95*L2,hy+r*.7+w2*.8);
    g.bezierCurveTo(hx-r*1.9*L2,hy+r*.55+w,hx-r*1.1*L2,hy+r*.85-w,hx-r*.2,hy+r*.95);g.closePath()};
  sh(g,'#e8343f',sc2);
  clipDo(g,sc2,()=>{fl(g,'#b8202b',g=>g.rect(hx-r*4,hy+r*.62,r*4,r));g.globalAlpha=.95;for(const k of[1,1.7,2.4])ln(g,'#fff',r*.16,[hx-r*k*L2,hy-r*.6,hx-r*k*L2,hy+r*1.1]);g.globalAlpha=1});
  sh(g,null,sc2);
  /* floppy ears: flap with speed */
  const ew=Math.sin(t*9)*wob,ew2=Math.sin(t*9+1.1)*wob;
  const ear=(bx,by,a,len,wd)=>g=>{const c=Math.cos(a),s2=Math.sin(a),px=-s2*wd,py=c*wd;g.moveTo(bx+px,by+py);g.quadraticCurveTo(bx+c*len*.55+px*1.5,by+s2*len*.55+py*1.5,bx+c*len,by+s2*len);g.quadraticCurveTo(bx+c*len*.55-px*1.4,by+s2*len*.55-py*1.4,bx-px,by-py);g.closePath()};
  sh(g,PINKD,ear(hx-r*.38,hy-r*.62,-2.05+ew2*.35,r*1.05,r*.3));
  /* head */
  sh(g,PINK,g=>cir(g,hx,hy,r),0);
  clipDo(g,g=>cir(g,hx,hy,r),()=>{fl(g,PINK2,g=>cir(g,hx+r*.16,hy-r*.2,r*.86));fl(g,'rgba(255,240,244,.9)',g=>cir(g,hx+r*.3,hy-r*.38,r*.45));
    g.save();g.translate(hx,hy);g.rotate(.12);fl(g,'#6b4a2b',g=>g.rect(-r*1.2,-r*.48,r*1.8,r*.34));fl(g,'#8a6440',g=>g.rect(-r*1.2,-r*.48,r*1.8,r*.09));g.restore()});
  sh(g,null,g=>cir(g,hx,hy,r));
  const fe=ear(hx+r*.02,hy-r*.86,-1.25+ew*.35,r*1.0,r*.28);sh(g,PINK,fe);clipDo(g,fe,()=>fl(g,PINKD,g=>cir(g,hx+r*.25+ew*r*.1,hy-r*1.55,r*.32)));sh(g,null,fe);
  /* cheeks: puff out at high speed */
  if(pf>.05){sh(g,'#ffd6df',g=>cir(g,hx+r*.3,hy+r*.42,r*(.22+.16*pf)),LW*.7);fl(g,`rgba(255,90,130,${.35+.3*pf})`,g=>cir(g,hx+r*.34,hy+r*.44,r*(.14+.1*pf)))}
  else fl(g,'rgba(255,100,140,.45)',g=>ell(g,hx+r*.22,hy+r*.4,r*.2,r*.12));
  /* mouth: a grin, open and wobbling when scared */
  const op=sc*r*.3;
  if(op>.5){sh(g,'#7a1f33',g=>ell(g,hx+r*.62,hy+r*.8,r*.18,r*.08+op*.45),LW*.7);fl(g,'#ff7a9a',g=>ell(g,hx+r*.64,hy+r*.86+op*.25,r*.1,r*.05+op*.18))}
  else{g.beginPath();g.moveTo(hx+r*.42,hy+r*.74);g.quadraticCurveTo(hx+r*.62,hy+r*.9,hx+r*.82,hy+r*.76);g.lineWidth=LW*.9;g.strokeStyle=INK;g.stroke()}
  /* goggle lens + eye */
  const ex=hx+r*.44,ey=hy-r*.24;
  sh(g,'#d9962f',g=>cir(g,ex,ey,r*.42));fl(g,'#f2c25a',g=>cir(g,ex-r*.06,ey-r*.06,r*.3));
  sh(g,sc>.3?'#f4fbff':'#c6ecff',g=>cir(g,ex,ey,r*.29),LW*.7);
  const bl=((t*.37+(m.seed||0))%1)>.955&&sc<.3;
  if(bl){g.beginPath();g.moveTo(ex-r*.16,ey+r*.02);g.quadraticCurveTo(ex+r*.04,ey+r*.12,ex+r*.2,ey+r*.01);g.lineWidth=LW*1.1;g.strokeStyle=INK;g.stroke()}
  else{const pr=r*(.13-.06*sc),jx=sc>.3?Math.sin(t*40)*r*.02:0;fl(g,INK,g=>cir(g,ex+r*.07+jx,ey+r*.02,pr));fl(g,'#fff',g=>cir(g,ex+r*.11+jx,ey-r*.03,r*.045))}
  fl(g,'rgba(255,255,255,.75)',g=>ell(g,ex-r*.12,ey-r*.1,r*.08,r*.05,-.6));
  /* brow: stubborn -> raised when scared, low when puffing */
  if(sc>.3)ln(g,INK,LW*1.3,[ex-r*.3,ey-r*.46,ex+r*.28,ey-r*.6]);
  else{const d=pf*r*.06;ln(g,INK,LW*1.4,[ex-r*.34,ey-r*.52+d,ex+r*.3,ey-r*.36+d])}
  /* sweat drop */
  if(sc>.3){const sy2=((t*1.3)%1);g.globalAlpha=1-sy2;sh(g,'#8fd8ff',g=>{const dx=hx-r*.65,dy=hy-r*.5+sy2*r*.6;g.moveTo(dx,dy-r*.22);g.quadraticCurveTo(dx+r*.14,dy,dx,dy+r*.08);g.quadraticCurveTo(dx-r*.14,dy,dx,dy-r*.22);g.closePath()},LW*.6);g.globalAlpha=1}
  /* snout: a round disc with two nostrils, sticking out forward (drawn over the goggles) */
  const sx=hx+r*1.14,sy=hy+r*.26;
  sh(g,PINK,g=>ell(g,sx-r*.18,sy,r*.34,r*.38),LW*.9);
  sh(g,'#ff9fb4',g=>ell(g,sx+r*.06,sy,r*.2,r*.38),LW*.9);
  fl(g,'#8c3b52',g=>{ell(g,sx+r*.09,sy-r*.15,r*.06,r*.1);ell(g,sx+r*.09,sy+r*.15,r*.06,r*.1)});
}
/* front trotter gripping the hull */
function hoofHand(g,x,y,r){
  sh(g,PINK,g=>{g.moveTo(x-r*.5,y+r*.25);g.quadraticCurveTo(x-r*.55,y-r*.35,x,y-r*.38);g.quadraticCurveTo(x+r*.55,y-r*.35,x+r*.5,y+r*.25);g.closePath()});
  fl(g,'#7a4a4a',g=>{ell(g,x-r*.2,y+r*.12,r*.18,r*.14);ell(g,x+r*.2,y+r*.12,r*.18,r*.14)});
  ln(g,INK,LW*.6,[x,y-r*.1,x,y+r*.26]);
}
/* ---- fins ---- */
const FINC=['#fbfaf2','#b9814a','#9aa7b4','#2c313b','#f4f5f7','#eef2f6','#fbfbf7'];
function finPoly(i,far){
  switch(i){
    case 0:return far?null:[[-9,-12,-21,-24,-23,-12],[-9,12,-21,24,-23,12]];
    case 1:return far?null:[[-6,-12,-17,-26,-26,-26,-22,-12],[-6,12,-17,26,-26,26,-22,12]];
    case 2:return far?null:[[-3,-12,-21,-30,-30,-31,-24,-12],[-3,12,-21,30,-30,31,-24,12]];
    case 3:return far?[[14,-6,-4,-6,-17,-22,-10,-22]]:[[-10,-12,-22,-26,-28,-26,-23,-12],[16,3,-6,3,-24,27,-13,27]];
    case 4:return far?[[12,-6,-6,-6,-26,-26,-18,-26]]:[[-8,-12,-26,-30,-33,-30,-24,-12],[20,3,-2,3,-34,35,-23,35]];
    case 6:return far?[[16,-6,0,-6,-48,-28,-40,-32]]:[[-10,-12,-20,-34,-27,-35,-23,-12],[26,2,8,2,-50,32,-52,38,-38,36]];   /* Albatross Wing: long thin glider wing */
    default:return far?[[12,-6,-4,-6,-38,-34,-28,-36]]:[[-8,-12,-24,-29,-31,-29,-24,-12],[22,3,2,3,-40,44,-28,48,-26,40]];
  }
}
function drawFins(g,i,lvl,far){
  const P2=finPoly(i,far);if(!P2)return;const c=FINC[i];
  for(const p of P2){
    sh(g,far?shade(c):c,g=>poly(g,p));
    clipDo(g,g=>poly(g,p),()=>{
      if(i===0){ln(g,'#c9c6b6',LW*.6,[p[0],p[1],(p[2]+p[4])/2,(p[3]+p[5])/2])}
      if(i===1){g.globalAlpha=.45;for(let k=-2;k<3;k++)ln(g,'#7a4f25',LW*.5,[p[0]+k*3,p[1],p[4]+k*3,p[5]]);g.globalAlpha=1}
      if(i===3){g.globalAlpha=.3;g.fillStyle='#6b7486';for(let x=-50;x<30;x+=3)for(let y=-50;y<60;y+=3)if(((x+y)/3&1)===0)g.fillRect(x,y,1.5,1.5);g.globalAlpha=1}
      if(i>=2&&i!==3||lvl>=2){const tc=i===4?'#e8343f':i===5?'#3d9bff':i===3?'#ff8a3d':i===6?'#2c313b':'#e8343f';g.globalAlpha=lvl>=2||i>=4?1:0;
        const L=p.length;fl(g,tc,g=>{g.moveTo(p[2],p[3]);g.lineTo(p[4],p[5]);g.lineTo(p[4]+(p[0]-p[4])*.22,p[5]+(p[1]-p[5])*.22);g.lineTo(p[2]+(p[0]-p[2])*.22,p[3]+(p[1]-p[3])*.22);g.closePath()});g.globalAlpha=1}
      if(i===2||lvl>=1){g.fillStyle='#5d6672';g.beginPath();cir(g,(p[0]*2+p[2]+p[4])/4,(p[1]*2+p[3]+p[5])/4,1);g.fill()}
    });
    sh(g,null,g=>poly(g,p));
    if(i===0){sh(g,'rgba(240,230,190,.9)',g=>g.rect(p[0]-5,p[1]-(p[1]<0?3:-0.2),5,3),LW*.4)}
  }
}
function shade(c){const a=hx(c);return rgb([a[0]*.72,a[1]*.72,a[2]*.76])}
/* ---- engine stages ---- */
const ENG_R=[8.5,8.5,8.5,9.5,9.5,10,10,10.5];
const FLAME=[['#ffffff','#d9fbe6','#9be8b8'],['#fff6c2','#ffcf33','#ff6a1f'],['#fff3c9','#ffb12e','#ff5a1f'],['#fff8e1','#ffcf5a','#ff7b2e'],['#ffffff','#7fd8ff','#ff8a2e'],['#ffffff','#9fe8ff','#2f9dff'],['#ffffff','#f0b0ff','#b44dff'],['#ffffff','#fffbe8','#58e6ff']];
function drawStage(g,e,x0,x1,glow,t){/* x0 front, x1 rear */
  const r=ENG_R[e],L=x0-x1;
  const body=g=>rr(g,x1,-r,L,r*2,e===0?r*.6:e===3?r*.5:r*.25);
  const C=['#7fd99a','#d8322a','#f4f4f0','#9ba5b0','#4c5260','#e8eef6','#2f2a3e','#efe2bd'][e];
  sh(g,C,body);
  clipDo(g,body,()=>{
    fl(g,'rgba(0,0,0,.18)',g=>g.rect(x1-2,r*.35,L+4,r));fl(g,'rgba(255,255,255,.35)',g=>g.rect(x1-2,-r*.78,L+4,r*.28));
    switch(e){
      case 0:fl(g,'#e8343f',g=>g.rect(x1+L*.28,-r,L*.44,r*2));fl(g,'#fff',g=>g.rect(x1+L*.28,-r*.25,L*.44,r*.3));g.globalAlpha=.55;fl(g,'#fff',g=>g.rect(x1+2,-r*.6,1.4,r*1.1));g.globalAlpha=1;
        g.fillStyle='rgba(255,255,255,.8)';for(let k=0;k<4;k++){const yy=((t*12+k*5)%16)-8;g.beginPath();cir(g,x1+3+k*4.2,yy*r/9,.9);g.fill()}break;
      case 1:g.fillStyle='#ffd23f';for(let k=-3;k<6;k++){g.beginPath();poly(g,[x1+k*6,r,x1+k*6+3,r,x1+k*6+3+r*.9,-r,x1+k*6+r*.9,-r]);g.fill()}break;
      case 2:fl(g,'#e8343f',g=>g.rect(x0-5,-r,3,r*2));fl(g,'#e8343f',g=>g.rect(x1+3,-r,2,r*2));fl(g,'#2f6fd6',g=>g.rect(x1+8,-r,2,r*2));break;
      case 3:fl(g,'#6f7a86',g=>g.rect(x0-3,-r,3,r*2));fl(g,'#2a2f37',g=>g.rect(x0-1.4,-r*.7,1.4,r*1.4));g.globalAlpha=.5;for(let k=1;k<4;k++)ln(g,'#6f7a86',LW*.5,[x1+k*L/4,-r,x1+k*L/4,r]);g.globalAlpha=1;break;
      case 4:{const gr=g.createLinearGradient(x1,0,x0,0);gr.addColorStop(0,'rgba(255,170,60,.65)');gr.addColorStop(.3,'rgba(160,90,255,.5)');gr.addColorStop(.6,'rgba(60,140,255,.35)');gr.addColorStop(1,'rgba(60,140,255,0)');g.fillStyle=gr;g.fillRect(x1,-r,L,r*2);
        ln(g,'#2c313b',LW*.7,[x0-4,-r,x0-4,r]);break}
      case 5:fl(g,'#2f6fd6',g=>g.rect(x0-4,-r,2.2,r*2));g.globalAlpha=.6+.4*glow;fl(g,'#7fe3ff',g=>g.rect(x1+L*.45,-r,2.4,r*2));g.globalAlpha=1;break;
      case 6:for(let k=0;k<3;k++){const xx=x1+4+k*6;g.globalAlpha=.35+.65*glow*(.6+.4*Math.sin(t*9+k));fl(g,'#e57bff',g=>g.rect(xx,-r,2.2,r*2));g.globalAlpha=1;ln(g,'#16121f',LW*.5,[xx-.6,-r,xx-.6,r])}break;
      case 7:fl(g,'#8a6d2c',g=>g.rect(x0-4,-r,3,r*2));fl(g,'#8a6d2c',g=>g.rect(x1+3,-r,3,r*2));g.globalAlpha=.6+.4*glow;fl(g,'#fffbe0',g=>rr(g,x1+8,-r*.25,L-14,r*.5,r*.2));g.globalAlpha=1;break;
    }
  });
  sh(g,null,body);
  if(e===2){sh(g,'#e8343f',g=>poly(g,[x1+7,-r,x1+1,-r-5,x1-1,-r-5,x1+1,-r]),LW*.8);sh(g,'#e8343f',g=>poly(g,[x1+7,r,x1+1,r+5,x1-1,r+5,x1+1,r]),LW*.8)}
}
function drawNozzle(g,e,x,glow,t){/* x = stage rear */
  const r=ENG_R[e];
  switch(e){
    case 0:sh(g,'#7fd99a',g=>poly(g,[x+1,-r*.8,x-3,-r*.35,x-3,r*.35,x+1,r*.8]));sh(g,'#e8343f',g=>rr(g,x-7,-r*.42,4.4,r*.84,1));break;
    case 1:sh(g,'#5b3a24',g=>poly(g,[x,-r*.7,x-6,-r*.4,x-6,r*.4,x,r*.7]));ln(g,'#c9a46a',LW*.8,[x-6,0,x-8,-2,x-7,-4]);break;
    case 2:sh(g,'#30343c',g=>poly(g,[x,-r*.45,x-6,-r*.62,x-6,r*.62,x,r*.45]));break;
    case 3:sh(g,'#5d6772',g=>poly(g,[x,-r*.8,x-6,-r*.5,x-6,r*.5,x,r*.8]));sh(g,'#2a2f37',g=>ell(g,x-6,0,1.2,r*.5));break;
    case 4:sh(g,'#3a3f49',g=>poly(g,[x,-r*.8,x-3,-r*.95,x-6,-r*.85,x-7,-r*.6,x-7,r*.6,x-6,r*.85,x-3,r*.95,x,r*.8]));g.globalAlpha=.8*glow+.2;fl(g,'#ff9a3d',g=>ell(g,x-7,0,1.4,r*.55));g.globalAlpha=1;break;
    case 5:sh(g,'#cfd8e3',g=>poly(g,[x,-r*.8,x-6,-r*1.05,x-6,r*1.05,x,r*.8]));g.globalAlpha=.4+.6*glow;fl(g,'#7fe3ff',g=>ell(g,x-6,0,1.6,r*.95));g.globalAlpha=1;
      ln(g,INK,LW*.4,[x-6,-r*.6,x-6,r*.6]);break;
    case 6:sh(g,'#3c3550',g=>poly(g,[x,-r*.7,x-7,-r*1.1,x-7,r*1.1,x,r*.7]));g.globalAlpha=.4+.6*glow;fl(g,'#e57bff',g=>ell(g,x-7,0,1.8,r))
      ;g.globalAlpha=1;break;
    default:sh(g,'#c9a85a',g=>poly(g,[x,-r*.75,x-7,-r*1.15,x-7,r*1.15,x,r*.75]));fl(g,'#8a6d2c',g=>g.rect(x-4,-r*.98,1.6,r*1.96));g.globalAlpha=.5+.5*glow;fl(g,'#ffffff',g=>ell(g,x-7,0,2,r*.95));g.globalAlpha=1;
  }
}
const FLG=FLAME.map(c=>rgb(hx(c[2]),.55));
function drawFlame(g,e,x,f,t){
  if(f<=0)return;const r=ENG_R[e],C=FLAME[e];
  const fl2=1+.12*Math.sin(t*47)+.08*Math.sin(t*31+1),L=(36+e*7)*f*fl2,W=r*(e===0?.55:.72)*(.75+.25*f);
  g.save();g.translate(x-6,0);
  if(e===0){/* fizzy foam spray */
    g.fillStyle='rgba(255,255,255,.9)';g.strokeStyle='#a9dcc0';g.lineWidth=LW*.5;
    sh(g,'#ffffff',g=>{g.moveTo(0,-W*.6);g.quadraticCurveTo(-L*.3,-W*1.1,-L*.5,0);g.quadraticCurveTo(-L*.3,W*1.1,0,W*.6);g.closePath()},LW*.6);
    for(let k=0;k<18;k++){const p=((t*3.2+k*.0937)%1),xx=-p*L*1.25,yy=Math.sin(k*2.3+t*5)*W*(.25+p*1.1);g.beginPath();cir(g,xx,yy,(1.6+p*3.6)*(1-p*.45));g.fill();g.stroke()}
    g.restore();return}
  /* soft additive glow for every tier */
  g.globalCompositeOperation='lighter';g.globalAlpha=e>=4?1:.7;blit(g,glowSpr(FLG[e]),-L*.25,0,L*(e>=4?.8:.6)/64);g.globalAlpha=1;
  /* heat shimmer beyond the tip */
  g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=W*.3;g.beginPath();
  for(let k=-1;k<=1;k++){const y0=k*W*.45;g.moveTo(-L*.85,y0);for(let q=1;q<=6;q++)g.lineTo(-L*.85-q*L*.09,y0+Math.sin(t*22+q*1.3+k*2)*W*.18*(1+q*.2))}g.stroke();
  g.globalCompositeOperation='source-over';
  const jit=Math.sin(t*23),jit2=Math.sin(t*37+.7);
  const tongue=(l,w,c,lw)=>sh(g,c,g=>{g.moveTo(1,-w);g.bezierCurveTo(-l*.35,-w*1.18,-l*.7,-w*.5+jit2*w*.1,-l,jit*w*.18);g.bezierCurveTo(-l*.7,w*.5+jit2*w*.1,-l*.35,w*1.18,1,w);g.closePath()},lw);
  tongue(L,W,C[2],LW*.8);
  g.globalCompositeOperation='lighter';
  tongue(L*.74,W*.7,C[1],0);tongue(L*.46,W*.42,C[0],0);tongue(L*.22,W*.3,'#ffffff',0);
  /* shock diamonds on high tiers */
  if(e>=4){const dc=e===4?'rgba(255,255,255,.8)':e===5?'rgba(200,245,255,.85)':e===6?'rgba(255,215,255,.85)':'rgba(255,255,245,.95)';g.fillStyle=dc;
    for(let k=1;k<5;k++){const xx=-L*(.13+.17*k)+((t*60)%1)*L*.02,sz=W*(.42-k*.06);g.beginPath();g.moveTo(xx+sz*1.1,0);g.lineTo(xx,-sz*.62);g.lineTo(xx-sz*1.1,0);g.lineTo(xx,sz*.62);g.closePath();g.fill()}}
  g.globalCompositeOperation='source-over';
  if(e===1){g.fillStyle='#fff6a8';for(let k=0;k<9;k++){const p=((t*2.6+k*.113)%1),xx=-p*L*1.4,yy=Math.sin(k*3.1+t*3)*W*1.6*p;g.beginPath();star(g,xx,yy,1.6*(1-p)+.4,4,.35);g.fill()}}
  g.restore();
}
/* ---- boost pods ---- */
function drawPod(g,b,x,y,sc){
  g.save();g.translate(x,y);g.scale(sc,sc);
  if(b===5){/* parachute pack */const r=5.6;sh(g,'#d9c49a',g=>rr(g,-10,-r,20,r*2,r*.7));fl(g,'#c4ab78',g=>rr(g,-10,-r,20,r*.9,r*.5));ln(g,'#8a6a3c',LW*.6,[-10,-r+r*.9,10,-r+r*.9]);
    ln(g,'#7a5230',LW*.8,[-6,-r,-6,r]);ln(g,'#7a5230',LW*.8,[6,-r,6,r]);sh(g,'#e8343f',g=>cir(g,8,r*.35,1.5),LW*.6);fl(g,'#fff',g=>cir(g,8,r*.35,.6));g.restore();return}
  const L=b===0?20:22+b*1.5,r=b===0?4:4.2+b*.35;
  switch(b){
    case 0:sh(g,'#8c96a3',g=>rr(g,-L/2,-1.2,L,2.4,1));g.beginPath();g.moveTo(L/2-3,-r);for(let k=0;k<=8;k++)g.lineTo(L/2-3-k*(L-6)/8,(k%2?r:-r));g.lineWidth=LW*1.7;g.strokeStyle=INK;g.stroke();g.lineWidth=LW*.8;g.strokeStyle='#d8dde4';g.stroke();
      sh(g,'#e8343f',g=>rr(g,-L/2-2,-r-1,2.6,r*2+2,1));sh(g,'#ffd23f',g=>rr(g,L/2-3,-r*.8,2.4,r*1.6,1));break;
    case 1:sh(g,'#3d9bff',g=>rr(g,-L/2,-r,L,r*2,r));fl(g,'rgba(255,255,255,.4)',g=>g.rect(-L/2+3,-r*.7,L-6,r*.3));sh(g,'#d9a640',g=>rr(g,-L/2-3,-1.6,3.4,3.2,.8));sh(g,'#fff',g=>rr(g,-3,-r*.55,8,r*1.1,1),LW*.5);break;
    case 2:sh(g,'#8b3fd9',g=>{g.moveTo(L/2,-r);g.lineTo(-L/2+5,-r);g.quadraticCurveTo(-L/2+1,-r,-L/2,-r*.45);g.lineTo(-L/2-3,-r*.4);g.lineTo(-L/2-3,r*.4);g.lineTo(-L/2,r*.45);g.quadraticCurveTo(-L/2+1,r,-L/2+5,r);g.lineTo(L/2,r);g.quadraticCurveTo(L/2+3,0,L/2,-r);g.closePath()});
      fl(g,'#ffd23f',g=>poly(g,[-2,-r*.5,6,-r*.2,1,0,8,r*.5,-3,r*.1,2,0]));break;
    case 3:sh(g,'#2b303a',g=>rr(g,-L/2,-r,L,r*2,r*.8));g.globalAlpha=.9;for(let k=0;k<3;k++)fl(g,'#5ff3ff',g=>g.rect(-L/2+4+k*5.5,-r,1.6,r*2));g.globalAlpha=1;sh(g,null,g=>rr(g,-L/2,-r,L,r*2,r*.8));break;
    default:sh(g,'#f2c14e',g=>rr(g,-L/2+2,-r,L-2,r*2,r));fl(g,'#fff1b8',g=>g.rect(-L/2+5,-r*.7,L-10,r*.3));
      const gr=g.createRadialGradient(-L/2,0,0,-L/2,0,r*1.6);gr.addColorStop(0,'#fff');gr.addColorStop(.35,'#ff6bd6');gr.addColorStop(1,'rgba(160,60,255,0)');g.fillStyle=gr;g.beginPath();cir(g,-L/2,0,r*1.6);g.fill();sh(g,null,g=>rr(g,-L/2+2,-r,L-2,r*2,r));
  }
  g.restore();
}
function drawStraps(g,x,y){g.fillStyle='#4a3a2c';for(const dx of[-6,6]){g.beginPath();g.rect(x+dx-1.2,y-7,2.4,10);g.fill()}}
/* ---- payload (1 wooden crate, 2 steel crate, 3 safe, 4 piano) slung under the body ---- */
function drawPayload(g,k,t){
  if(!k)return;const sz=[0,14,16,17,21][k]||14,sw=Math.sin(t*2.3)*1.2,cx=-2+sw,top=26;
  const w=k===4?sz*1.7:sz,h=k===4?sz*1.05:sz;
  g.lineWidth=LW*.75;g.strokeStyle=k===1?'#8a6440':'#5d6672';g.beginPath();g.moveTo(-10,12);g.lineTo(cx-w*.42,top);g.moveTo(6,12);g.lineTo(cx+w*.42,top);g.stroke();
  g.lineWidth=LW*.35;g.strokeStyle=INK;g.stroke();
  const x0=cx-w/2;
  switch(k){
    case 1:sh(g,'#c98f4a',g=>g.rect(x0,top,w,h));clipDo(g,g=>g.rect(x0,top,w,h),()=>{ln(g,'#8a5a2a',LW*.9,[x0,top,x0+w,top+h]);fl(g,'#a8703c',g=>g.rect(x0,top,w,h*.18));fl(g,'#a8703c',g=>g.rect(x0,top+h*.82,w,h*.18))});sh(g,null,g=>g.rect(x0,top,w,h));break;
    case 2:sh(g,'#9aa7b4',g=>rr(g,x0,top,w,h,1.2));fl(g,'#c5ced9',g=>g.rect(x0+1.2,top+1.2,w-2.4,h*.18));ln(g,'#6f7a86',LW*.7,[x0+w*.33,top,x0+w*.33,top+h]);ln(g,'#6f7a86',LW*.7,[x0+w*.66,top,x0+w*.66,top+h]);
      g.fillStyle='#5d6672';for(const [a,b] of[[1.6,1.6],[w-1.6,1.6],[1.6,h-1.6],[w-1.6,h-1.6]]){g.beginPath();cir(g,x0+a,top+b,.7);g.fill()}sh(g,null,g=>rr(g,x0,top,w,h,1.2));break;
    case 3:sh(g,'#3c4352',g=>rr(g,x0,top,w,h,1.6));sh(g,'#4d5668',g=>rr(g,x0+1.4,top+1.4,w-2.8,h-2.8,1));sh(g,'#f2c14e',g=>cir(g,cx,top+h/2,h*.2),LW*.7);
      ln(g,INK,LW*.7,[cx,top+h/2,cx+h*.13,top+h/2-h*.13]);fl(g,'#f2c14e',g=>g.rect(x0+w-3,top+h*.35,1.2,h*.3));break;
    default:/* piano: side view with keys and legs */
      sh(g,'#22252d',g=>{g.moveTo(x0,top+h*.25);g.lineTo(x0+w,top+h*.25);g.lineTo(x0+w,top+h*.7);g.lineTo(x0,top+h*.7);g.closePath()});
      sh(g,'#22252d',g=>{g.moveTo(x0,top+h*.25);g.quadraticCurveTo(x0+w*.1,top-h*.15,x0+w*.55,top+h*.05);g.quadraticCurveTo(x0+w*.9,top+h*.1,x0+w,top+h*.25);g.closePath()});
      fl(g,'rgba(255,255,255,.25)',g=>g.rect(x0+1,top+h*.3,w-2,h*.08));
      sh(g,'#f7f4ea',g=>g.rect(x0+w*.62,top+h*.5,w*.38,h*.14),LW*.6);g.fillStyle=INK;for(let i=0;i<4;i++)g.fillRect(x0+w*.66+i*w*.085,top+h*.5,w*.03,h*.08);
      for(const lx of[.12,.88])sh(g,'#22252d',g=>rr(g,x0+w*lx-1,top+h*.7,2,h*.3,.6),LW*.6);sh(g,'#f2c14e',g=>rr(g,x0+w*.45,top+h*.92,3,1.2,.4),LW*.4);
  }
}
/* ---- crack overlay ---- */
function cracks(g,i,hp){
  clipDo(g,g=>bodyPath(g,i),()=>{g.strokeStyle=INK;g.lineWidth=LW*.8;g.beginPath();
    g.moveTo(10,-14);g.lineTo(7,-6);g.lineTo(12,-1);g.lineTo(8,6);g.moveTo(7,-6);g.lineTo(2,-8);
    if(hp<.3){g.moveTo(-8,14);g.lineTo(-5,6);g.lineTo(-10,2);g.lineTo(-6,-4);g.moveTo(-5,6);g.lineTo(0,8);g.moveTo(22,10);g.lineTo(18,4)}
    g.stroke();fl(g,'rgba(30,20,10,.25)',g=>ell(g,-12,6,5,3))});
}
function drawShip(ctx,x,y,th,gear,px,st){
  st=st||{};gear=gear||{};
  const L=lay(gear,st.stagesLeft,st.payload),s=st.exact?px/L.len:Math.min(px/L.len,.55*px/L.h),t=st.t!=null?st.t:performance.now()/1000;
  const bi=gear.body?gear.body[0]:0,bl=gear.body?gear.body[1]:0,E=gear.engine,F=gear.fins,X=gear.boost;
  const e=E?E[0]:0,thr=!!st.thrusting,flame=st.flame!=null?st.flame:(thr?1:0);
  ctx.save();ctx.translate(x,y);ctx.rotate(-th);ctx.scale(s,st.flip?-s:s);ctx.translate(-L.mid,-L.midY);
  ctx.lineJoin='round';ctx.lineCap='round';
  LW=cl(s*BL/22,1.8,5.2)/s;
  const glow=thr?1:.25;
  /* flame first */
  if(E&&L.n>0&&flame>0)drawFlame(ctx,e,L.noz+NZ,flame,t);
  /* far wing / far pod */
  if(st.payload)drawPayload(ctx,st.payload|0,t);
  if(F)drawFins(ctx,F[0],F[1],true);
  const nb=X?(st.boosts!=null?st.boosts:1+Math.floor(X[0]/2)+(X[1]>=3?1:0)):0;
  const isChute=!!X&&X[0]===5;
  if(X&&nb>1&&!isChute){ctx.save();ctx.globalAlpha=1;drawPod(ctx,X[0],-6,10.5,.9);fl(ctx,'rgba(10,15,30,.35)',g=>rr(g,-18,6,24,9,4));ctx.restore()}
  /* stages (rear first) */
  if(E&&L.n>0){for(let k=L.n-1;k>=0;k--){const x0=BT-k*SL+1,x1=BT-(k+1)*SL;if(k===L.n-1)drawNozzle(ctx,e,x1,glow,t);drawStage(ctx,e,x0,x1,glow,t);
      if(k>0)sh(ctx,'#3a3f49',g=>rr(g,x0-2.5,-ENG_R[e]-.6,2.5,ENG_R[e]*2+1.2,.8),LW*.7)}
    sh(ctx,'#3a3f49',g=>rr(ctx,BT-1.5,-ENG_R[e]*.8,3,ENG_R[e]*1.6,1),LW*.7)}
  if(F)drawFins(ctx,F[0],F[1],false,'top');
  const [hx,hy]=HEAD[bi];
  if(bi===0){sh(ctx,'#b97f44',g=>poly(g,[-22,-12,-31,-21,-13,-24,-6,-12]))}
  const spd=st.speed||0,hpF=st.hpFrac==null?1:st.hpFrac;
  if(!st.noPilot){pig(ctx,hx,hy,11,t,{scared:hpF<.35?1:0,puff:sat((spd-260)/240),wob:.35+sat(spd/300)*.65,seed:st.seed||0});if(st.hat&&st.hat!==7)drawHat(ctx,st.hat,hx,hy,11,t)}
  drawBody(ctx,bi,bl,t,st.paint|0);
  shipLight(ctx,bi,L,e,th,st.flip);
  bodyFront(ctx,bi,t,st.paint|0);
  if(st.hat===7&&!st.noPilot)drawHat(ctx,7,hx,hy,11,t);
  if(bi<=4&&!st.noPilot)hoofHand(ctx,hx+12,TOPY[bi]+.5,7);
  if(X&&(isChute?!st.chuteOut:nb>0)){drawStraps(ctx,-2,13);drawPod(ctx,X[0],-2,15.5,1);}
  if(st.hpFrac!=null&&st.hpFrac<.5)cracks(ctx,bi,st.hpFrac);
  ctx.restore();
}
/* sun-following rim light + shade across body and stages (sun is up-right on screen) */
function shipLight(g,bi,L,e,th,flip){
  const a=.75-th,lx=Math.cos(a),ly=-Math.sin(a)*(flip?-1:1),R=34;
  const cxm=(BN+L.noz)/2*.5;
  const gr=g.createLinearGradient(cxm-lx*R,-ly*R,cxm+lx*R,ly*R);
  gr.addColorStop(0,'rgba(10,20,60,.28)');gr.addColorStop(.45,'rgba(10,20,60,0)');gr.addColorStop(.7,'rgba(255,248,220,0)');gr.addColorStop(1,'rgba(255,248,220,.5)');
  g.save();g.beginPath();bodyPath(g,bi);if(L.n>0){const r=ENG_R[e];g.rect(L.noz+NZ,-r,BT-L.noz-NZ,r*2)}g.clip();g.fillStyle=gr;g.fillRect(L.noz-10,-40,BN-L.noz+20,80);g.restore();
}
/* world geometry helpers for scene */
const SHIP_M=7,SHIP_MIN=64;
function shipPx(gear,sc,pl){const L=lay(gear,null,pl);const bp=Math.max(SHIP_M*sc,SHIP_MIN);return bp*L.len/BL}

/* ======================================================================
   OBSTACLES / PICKUPS (local radius 50 units)
   ====================================================================== */
const BIRDC=[['#8a5a3c','#d9b48c'],['#4a7bd1','#cfe2ff'],['#7c8796','#e1e5ea']];
const BALC=['#ff4d5e','#3d9bff','#ffcf33','#5fd36b','#b469ff'];
function oLW(g,b){LW=lwFor(b,2.6,1.2,3)}
function bird(g,c,f){
  const C=BIRDC[c];
  sh(g,C[0],g=>poly(g,[-26,-4,-48,-16,-46,-2,-50,8,-26,6]));
  const wy=[-44,-18,12,-18][f],wx=[-16,-30,-20,-30][f];
  if(f>=0&&f!==2)sh(g,shade(C[0]),g=>{g.moveTo(-6,-8);g.quadraticCurveTo(wx-8,wy+10,wx-4,wy-6);g.quadraticCurveTo(wx+16,wy+4,10,-8);g.closePath()});
  sh(g,C[0],g=>{ell(g,0,2,30,23)});
  fl(g,C[1],g=>ell(g,6,11,19,12,-.2));
  sh(g,C[0],g=>cir(g,22,-10,16));
  sh(g,'#ffa21f',g=>poly(g,[34,-12,52,-6,34,-1]));ln(g,INK,LW*.6,[35,-6,46,-6]);
  sh(g,'#fff',g=>cir(g,26,-14,6.5));fl(g,INK,g=>cir(g,28,-13.5,3.2));
  ln(g,INK,LW*1.4,[17,-24,32,-19]);
  const wy2=[-46,-16,24,-16][f];
  if(f>=0)sh(g,C[0],g=>{g.moveTo(-10,-2);g.quadraticCurveTo(-28,wy2*.5,-30,wy2);g.quadraticCurveTo(-4,wy2*.7+4,12,-2);g.closePath()});
  ln(g,INK,LW*.8,[-2,25,-4,32]);ln(g,INK,LW*.8,[6,25,6,32]);
}
function balloon(g,c){
  g.beginPath();g.moveTo(0,30);g.bezierCurveTo(8,40,-8,50,4,64);g.strokeStyle=INK;g.lineWidth=LW*.6;g.stroke();
  sh(g,BALC[c],g=>poly(g,[0,25,-5,32,5,32]));
  sh(g,BALC[c],g=>{g.moveTo(0,28);g.bezierCurveTo(-42,10,-36,-46,0,-46);g.bezierCurveTo(36,-46,42,10,0,28);g.closePath()});
  fl(g,'rgba(255,255,255,.55)',g=>ell(g,-14,-26,7,12,.5));fl(g,'rgba(0,0,0,.12)',g=>ell(g,12,0,10,18,-.3));
}
function plane(g){
  sh(g,'#e8343f',g=>poly(g,[-30,-6,-52,-32,-38,-32,-22,-6]));
  sh(g,'#c42a33',g=>ell(g,-8,-12,22,5));
  sh(g,'#ffcf33',g=>{g.moveTo(-50,-4);g.quadraticCurveTo(-10,-18,30,-14);g.lineTo(42,-12);g.quadraticCurveTo(50,0,42,12);g.lineTo(30,12);g.quadraticCurveTo(-10,14,-50,4);g.closePath()});
  fl(g,'#e8343f',g=>g.rect(-46,-2,70,4));
  sh(g,'#e8343f',g=>{g.moveTo(36,-13);g.quadraticCurveTo(50,-13,52,0);g.quadraticCurveTo(50,13,36,12);g.closePath()});
  sh(g,'#9fd8ff',g=>{g.moveTo(4,-16);g.quadraticCurveTo(12,-30,26,-15);g.closePath()});fl(g,'rgba(255,255,255,.7)',g=>ell(g,12,-20,3,1.6,-.6));
  sh(g,'#e8343f',g=>ell(g,-44,4,12,3.5));
  sh(g,'#ffcf33',g=>rr(g,-12,4,32,9,4.5));
  sh(g,'#ffffff',g=>cir(g,4,-4,4.2),LW*.6);
  fl(g,'rgba(120,130,140,.45)',g=>ell(g,56,0,3.5,30));sh(g,'#5d6672',g=>poly(g,[52,-5,60,0,52,5]));
  ln(g,INK,LW*.6,[10,13,6,22]);ln(g,INK,LW*.6,[16,13,20,22]);sh(g,'#2a2f37',g=>cir(g,6,23,3),LW*.6);sh(g,'#2a2f37',g=>cir(g,20,23,3),LW*.6);
}
function jet(g){
  sh(g,'#7d8a9c',g=>poly(g,[-34,-4,-52,-30,-58,-30,-54,-4]));
  sh(g,'#ff9a3d',g=>{g.moveTo(-58,-5);g.lineTo(-72,0);g.lineTo(-58,5);g.closePath()},LW*.6);fl(g,'#fff3b0',g=>poly(g,[-58,-2.5,-66,0,-58,2.5]));
  sh(g,'#a7b3c2',g=>{g.moveTo(-58,-7);g.lineTo(20,-9);g.quadraticCurveTo(46,-7,62,1);g.quadraticCurveTo(46,8,20,8);g.lineTo(-58,7);g.closePath()});
  fl(g,'#8794a6',g=>g.rect(-58,2,110,6));
  sh(g,'#2b4b78',g=>{g.moveTo(8,-8);g.quadraticCurveTo(20,-20,38,-6);g.closePath()});fl(g,'rgba(255,255,255,.6)',g=>ell(g,20,-12,4,1.6,-.4));
  sh(g,'#8f9bad',g=>poly(g,[14,2,-26,28,-38,28,-28,2]));
  sh(g,'#5d6878',g=>rr(g,-10,-3,18,8,2),LW*.6);
  fl(g,'#e8343f',g=>star(g,-30,16,4,5,.45));
}
function wballoon(g){
  ln(g,INK,LW*.6,[0,30,0,56]);
  sh(g,'#ff8a3d',g=>rr(g,-9,54,18,15,2));fl(g,'#fff',g=>g.rect(-6,58,12,3));ln(g,INK,LW*.6,[6,54,10,46]);
  sh(g,'#f1f3f6',g=>poly(g,[-6,22,6,22,3,32,-3,32]));
  sh(g,'#f7f8fa',g=>{g.moveTo(0,26);g.bezierCurveTo(-48,18,-48,-58,0,-58);g.bezierCurveTo(48,-58,48,18,0,26);g.closePath()});
  fl(g,'rgba(160,175,195,.35)',g=>ell(g,14,-6,18,26,-.3));fl(g,'rgba(255,255,255,.95)',g=>ell(g,-16,-36,8,13,.5));
}
function ufo(g){
  sh(g,'rgba(180,240,255,.55)',g=>{g.moveTo(-24,0);g.bezierCurveTo(-24,-34,24,-34,24,0);g.closePath()});
  sh(g,'#7be06a',g=>{g.moveTo(-10,2);g.bezierCurveTo(-12,-22,12,-22,10,2);g.closePath()});
  ln(g,INK,LW*.6,[0,-18,2,-26]);fl(g,'#ffcf33',g=>cir(g,2,-27,2.2));
  sh(g,'#fff',g=>cir(g,1,-10,5.5),LW*.6);fl(g,INK,g=>cir(g,2,-10,2.6));fl(g,'#fff',g=>cir(g,3,-11,.9));
  fl(g,'rgba(255,255,255,.7)',g=>ell(g,-13,-16,3,6,.5));
  sh(g,'#b9c4d2',g=>ell(g,0,6,50,13));fl(g,'#8794a6',g=>ell(g,0,10,40,6));
  sh(g,'#dfe6ee',g=>ell(g,0,1,30,5),LW*.6);
  const lc=['#ff4d5e','#ffcf33','#5ff3ff','#5fd36b','#ff4d5e'];for(let k=0;k<5;k++){sh(g,lc[k],g=>cir(g,-34+k*17,8+Math.abs(k-2)*-.5,3),LW*.5)}
}
function meteor(g){
  const gr=g.createLinearGradient(-150,0,10,0);gr.addColorStop(0,'rgba(255,90,30,0)');gr.addColorStop(.55,'rgba(255,120,30,.7)');gr.addColorStop(1,'rgba(255,230,120,.95)');
  g.fillStyle=gr;g.beginPath();g.moveTo(0,-30);g.quadraticCurveTo(-80,-22,-150,0);g.quadraticCurveTo(-80,22,0,30);g.closePath();g.fill();
  g.fillStyle='rgba(255,250,200,.9)';g.beginPath();g.moveTo(0,-16);g.quadraticCurveTo(-50,-10,-90,0);g.quadraticCurveTo(-50,10,0,16);g.closePath();g.fill();
  const R=[30,26,32,27,31,25,29,28];
  sh(g,'#7a6658',g=>{for(let k=0;k<8;k++){const a=k/8*TAU,r=R[k];k?g.lineTo(Math.cos(a)*r,Math.sin(a)*r):g.moveTo(r,0)}g.closePath()});
  clipDo(g,g=>{for(let k=0;k<8;k++){const a=k/8*TAU,r=R[k];k?g.lineTo(Math.cos(a)*r,Math.sin(a)*r):g.moveTo(r,0)}g.closePath()},()=>{
    fl(g,'#5a4a40',g=>cir(g,-12,10,24));fl(g,'#ff8a3d',g=>cir(g,40,0,26));fl(g,'#ffd06b',g=>cir(g,46,0,22));
    fl(g,'#4a3c33',g=>cir(g,-6,-8,6));fl(g,'#4a3c33',g=>cir(g,4,12,4.5));fl(g,'#4a3c33',g=>cir(g,-16,4,3.5))});
  sh(g,null,g=>{for(let k=0;k<8;k++){const a=k/8*TAU,r=R[k];k?g.lineTo(Math.cos(a)*r,Math.sin(a)*r):g.moveTo(r,0)}g.closePath()});
}
function satG(g){
  ln(g,INK,LW*1.6,[-56,0,56,0]);ln(g,'#c5ced9',LW*.7,[-56,0,56,0]);
  for(const sx of[-1,1]){sh(g,'#2f58c9',g=>g.rect(sx>0?18:-60,-11,42,22));g.strokeStyle='#8fb3ff';g.lineWidth=LW*.4;g.beginPath();for(let k=1;k<4;k++){const xx=(sx>0?18:-60)+k*10.5;g.moveTo(xx,-11);g.lineTo(xx,11)}g.moveTo(sx>0?18:-60,0);g.lineTo(sx>0?60:-18,0);g.stroke();sh(g,null,g=>g.rect(sx>0?18:-60,-11,42,22))}
  sh(g,'#e7b73c',g=>rr(g,-13,-15,26,30,3));g.globalAlpha=.5;ln(g,'#fff1b0',LW*.6,[-9,-9,-3,-3,-8,4,0,10]);ln(g,'#b07f1c',LW*.6,[6,-12,2,-4,8,2]);g.globalAlpha=1;
  ln(g,INK,LW*.7,[0,-15,0,-22]);sh(g,'#e6ebf1',g=>{g.moveTo(-10,-22);g.quadraticCurveTo(0,-32,10,-22);g.closePath()});fl(g,'#ff4d5e',g=>cir(g,0,-27,1.8));
}
/* ---- newer obstacles (#5). Each fits inside its hitbox (HB in phys.js); 50 local units = o.r ---- */
function kiteG(g,c){
  const P=[0,-40,30,-8,0,40,-30,-8];
  sh(g,BALC[c],g=>poly(g,P));
  fl(g,'#fff6d8',g=>poly(g,[0,-40,30,-8,0,-8]));fl(g,'#fff6d8',g=>poly(g,[0,-8,-30,-8,0,40]));
  ln(g,'#7a5230',LW*.8,[0,-40,0,40]);ln(g,'#7a5230',LW*.8,[-30,-8,30,-8]);
  sh(g,null,g=>poly(g,P));fl(g,'rgba(255,255,255,.5)',g=>ell(g,-8,-22,3,8,.6));
}
function paperG(g){
  sh(g,'#ffffff',g=>poly(g,[-48,-2,48,0,-38,14]));
  fl(g,'#d9e4f4',g=>poly(g,[-38,14,48,0,-22,5]));
  sh(g,'#f3f7ff',g=>poly(g,[-48,-2,48,0,-30,-20]));
  ln(g,'#9fb7d8',LW*.6,[-44,-1,44,0]);ln(g,'#ff8fb0',LW*.6,[-30,-12,-16,-9,-4,-11]);
}
function dusterG(g){
  sh(g,'#2f8f4e',g=>poly(g,[-36,-4,-50,-26,-40,-26,-28,-4]));
  sh(g,'#ffcf33',g=>rr(g,-18,8,46,8,4));
  sh(g,'#3fae5f',g=>{g.moveTo(-50,-2);g.quadraticCurveTo(-10,-14,30,-12);g.lineTo(42,-10);g.quadraticCurveTo(50,0,42,10);g.lineTo(30,10);g.quadraticCurveTo(-10,10,-50,4);g.closePath()});
  fl(g,'#ffcf33',g=>g.rect(-46,-1,72,3));
  sh(g,'#c9ced8',g=>{g.moveTo(40,-10);g.quadraticCurveTo(52,-9,52,0);g.quadraticCurveTo(52,9,40,10);g.closePath()});
  sh(g,'#9fd8ff',g=>{g.moveTo(-2,-12);g.quadraticCurveTo(6,-24,18,-12);g.closePath()});
  sh(g,'#ffcf33',g=>rr(g,-20,-26,52,8,4));
  ln(g,INK,LW*.7,[-12,-18,-12,8]);ln(g,INK,LW*.7,[22,-18,22,8]);
  sh(g,'#5d6672',g=>rr(g,-14,17,40,4,2),LW*.6);
  ln(g,INK,LW*.6,[10,10,8,22]);sh(g,'#2a2f37',g=>cir(g,8,24,3.5),LW*.6);
  sh(g,'#5d6672',g=>poly(g,[50,-5,57,0,50,5]));
}
function hotairG(g,c){
  ln(g,INK,LW*.5,[-30,8,-12,30]);ln(g,INK,LW*.5,[30,8,12,30]);ln(g,INK,LW*.5,[-8,14,-6,30]);ln(g,INK,LW*.5,[8,14,6,30]);
  sh(g,'#b07a42',g=>rr(g,-13,30,26,18,3));ln(g,'#8a5a30',LW*.5,[-13,36,13,36]);ln(g,'#8a5a30',LW*.5,[-13,42,13,42]);
  sh(g,'#5d6672',g=>g.rect(-5,24,10,6),LW*.6);
  const env=g=>{g.moveTo(-16,18);g.bezierCurveTo(-48,-4,-46,-50,0,-50);g.bezierCurveTo(46,-50,48,-4,16,18);g.closePath()};
  sh(g,BALC[c],env);
  clipDo(g,env,()=>{fl(g,'#fff6d8',g=>ell(g,0,-16,10,40));fl(g,'#fff6d8',g=>ell(g,-30,-14,5,36,.25));fl(g,'#fff6d8',g=>ell(g,30,-14,5,36,-.25));
    fl(g,'#ffcf33',g=>g.rect(-50,2,100,8));fl(g,'rgba(0,0,0,.12)',g=>ell(g,22,-8,14,34,-.2))});
  sh(g,null,env);fl(g,'rgba(255,255,255,.55)',g=>ell(g,-20,-32,6,11,.5));
}
function heliG(g){
  sh(g,'#e8343f',g=>poly(g,[-50,-7,-10,-9,-10,2,-50,-1]));
  sh(g,'#e8343f',g=>poly(g,[-52,-3,-47,-20,-40,-20,-43,-3]));
  sh(g,'#ffffff',g=>cir(g,-47,-6,3.5),LW*.6);
  ln(g,INK,LW*.8,[-16,22,30,22]);ln(g,INK,LW*.8,[-6,12,-8,22]);ln(g,INK,LW*.8,[18,12,20,22]);
  sh(g,'#e8343f',g=>{g.moveTo(-16,-14);g.quadraticCurveTo(10,-24,30,-12);g.quadraticCurveTo(44,0,30,13);g.lineTo(-10,13);g.quadraticCurveTo(-22,0,-16,-14);g.closePath()});
  sh(g,'#9fd8ff',g=>{g.moveTo(12,-15);g.quadraticCurveTo(32,-13,39,0);g.lineTo(14,0);g.closePath()});fl(g,'rgba(255,255,255,.7)',g=>ell(g,24,-8,4,2,-.4));
  fl(g,'#ffcf33',g=>g.rect(-12,4,34,3));
  sh(g,'#5d6672',g=>g.rect(-2,-24,6,9),LW*.6);sh(g,'#5d6672',g=>cir(g,1,-25,4),LW*.6);
}
function blimpG(g){
  sh(g,'#3d9bff',g=>poly(g,[-44,-8,-62,-22,-56,-6]));sh(g,'#3d9bff',g=>poly(g,[-44,8,-62,22,-56,6]));
  const b=g=>ell(g,0,0,54,20);
  sh(g,'#e9eef5',b);
  clipDo(g,b,()=>{fl(g,'#3d9bff',g=>g.rect(-60,-3,120,7));fl(g,'rgba(40,60,90,.14)',g=>ell(g,6,10,50,10));fl(g,'#3d9bff',g=>ell(g,52,0,8,20))});
  sh(g,null,b);fl(g,'rgba(255,255,255,.8)',g=>ell(g,-8,-11,28,4));
  sh(g,'#5d6672',g=>rr(g,-12,17,28,9,4),LW*.7);fl(g,'#9fd8ff',g=>g.rect(-7,19,5,4));fl(g,'#9fd8ff',g=>g.rect(1,19,5,4));fl(g,'#9fd8ff',g=>g.rect(9,19,4,4));
  sh(g,'#3d9bff',g=>poly(g,[-50,-2,-64,0,-50,2]),LW*.6);
}
function rocketG(g){
  sh(g,'#e8343f',g=>poly(g,[-9,20,-17,40,-9,36]));sh(g,'#e8343f',g=>poly(g,[9,20,17,40,9,36]));
  sh(g,'#5d6672',g=>poly(g,[-6,36,6,36,8,43,-8,43]),LW*.7);
  sh(g,'#f4f6fa',g=>rr(g,-9,-36,18,74,4));
  fl(g,'#e8343f',g=>g.rect(-9,-6,18,6));fl(g,'#ffcf33',g=>g.rect(-9,6,18,4));
  sh(g,'#e8343f',g=>{g.moveTo(-9,-35);g.quadraticCurveTo(-8,-46,0,-50);g.quadraticCurveTo(8,-46,9,-35);g.closePath()});
  sh(g,'#9fd8ff',g=>cir(g,0,-21,4),LW*.6);fl(g,'rgba(255,255,255,.7)',g=>rr(g,-6,-30,3,60,1.5));
}
function dustG(g){
  for(const b of[[-30,4,30],[0,-8,34],[30,6,28],[-8,16,26],[16,-20,20],[-36,-14,18]]){const gr=g.createRadialGradient(b[0],b[1],0,b[0],b[1],b[2]);
    gr.addColorStop(0,'rgba(196,150,255,.55)');gr.addColorStop(.6,'rgba(140,110,230,.3)');gr.addColorStop(1,'rgba(110,90,210,0)');g.fillStyle=gr;g.beginPath();g.arc(b[0],b[1],b[2],0,TAU);g.fill()}
  const R=rngF(11);for(let i=0;i<40;i++){const a=R()*TAU,r=Math.sqrt(R())*36;g.fillStyle=R()<.5?'rgba(255,230,255,.8)':'rgba(170,230,255,.7)';g.beginPath();g.arc(Math.cos(a)*r*1.4,Math.sin(a)*r*.85,.8+R()*1.6,0,TAU);g.fill()}
  g.setLineDash([5,7]);g.strokeStyle='rgba(220,200,255,.55)';g.lineWidth=LW*.6;g.beginPath();g.ellipse(0,0,55,35,0,0,TAU);g.stroke();g.setLineDash([]);
}
function panelG(g){
  for(const sx of[-1,1]){const x0=sx<0?-44:14;sh(g,'#2f58c9',g=>g.rect(x0,-22,30,44));g.strokeStyle='#8fb3ff';g.lineWidth=LW*.4;g.beginPath();
    for(let k=1;k<3;k++){g.moveTo(x0+k*10,-22);g.lineTo(x0+k*10,22)}for(let k=1;k<4;k++){g.moveTo(x0,-22+k*11);g.lineTo(x0+30,-22+k*11)}g.stroke();sh(g,null,g=>g.rect(x0,-22,30,44))}
  fl(g,'#16181d',g=>poly(g,[-44,22,-34,22,-38,14,-44,16]));
  sh(g,'#d9dee6',g=>g.rect(-14,-4,28,8),LW*.7);
  sh(g,'#e7b73c',g=>rr(g,-10,-14,20,28,3));g.globalAlpha=.5;ln(g,'#fff1b0',LW*.6,[-6,-9,-1,-3,-6,4,1,10]);g.globalAlpha=1;
  fl(g,'#5d6672',g=>cir(g,-6,-10,1.5));fl(g,'#5d6672',g=>cir(g,6,-10,1.5));fl(g,'#5d6672',g=>cir(g,-6,10,1.5));fl(g,'#5d6672',g=>cir(g,6,10,1.5));
}
const VIS={bird:1.4,balloon:1.12,wballoon:1.3,meteor:1.1,ufo:1.05};
const OB={
  bird:{b:[-52,-50,106,84]},kite:{b:[-34,-44,68,88]},paperplane:{b:[-52,-24,104,42]},duster:{b:[-56,-30,114,58]},hotair:{b:[-50,-54,100,106]},heli:{b:[-56,-30,100,56]},blimp:{b:[-66,-26,126,56]},rocket:{b:[-20,-54,40,100]},dust:{b:[-64,-44,128,88]},panel:{b:[-48,-28,96,56]},balloon:{b:[-42,-50,84,118]},plane:{b:[-62,-36,124,64]},jet:{b:[-76,-34,142,66]},
  wballoon:{b:[-48,-62,96,136]},ufo:{b:[-54,-34,108,56]},meteor:{b:[-154,-36,192,72]},sat:{b:[-62,-36,124,58]}};
function coinG(g,big){
  sh(g,big?'#ffae1a':'#ffc928',g=>cir(g,0,0,46));
  fl(g,big?'#ff9100':'#e9a514',g=>{g.arc(0,0,46,.2*PI,1.2*PI);g.arc(0,0,40,1.2*PI,.2*PI,true);g.closePath()});
  g.lineWidth=LW*.8;g.strokeStyle=big?'#d07400':'#c98a0e';g.beginPath();cir(g,0,0,32);g.stroke();
  /* hoof-print emblem */
  g.fillStyle=big?'#d07400':'#c98a0e';g.beginPath();g.ellipse(-8,0,7.5,15,-.22,0,TAU);g.fill();g.beginPath();g.ellipse(8,0,7.5,15,.22,0,TAU);g.fill();
  g.lineWidth=4;g.strokeStyle='#fff0a8';g.beginPath();g.arc(0,0,38,-2.6,-1.5);g.stroke();
  if(big){fl(g,'#fff',g=>star(g,24,-26,12,4,.25))}
}
function fuelG(g){
  sh(g,'#e8343f',g=>{g.moveTo(-28,-24);g.lineTo(10,-24);g.lineTo(26,-10);g.lineTo(28,32);g.quadraticCurveTo(28,38,22,38);g.lineTo(-22,38);g.quadraticCurveTo(-28,38,-28,32);g.closePath()});
  fl(g,'rgba(0,0,0,.18)',g=>g.rect(12,-20,16,58));
  sh(g,'#e8343f',g=>{g.moveTo(-26,-24);g.lineTo(-26,-38);g.quadraticCurveTo(-26,-42,-20,-42);g.lineTo(4,-42);g.quadraticCurveTo(8,-42,8,-36);g.lineTo(8,-24);g.lineTo(0,-24);g.lineTo(0,-34);g.lineTo(-18,-34);g.lineTo(-18,-24);g.closePath()});
  sh(g,'#ffcf33',g=>rr(g,16,-26,9,9,2));
  sh(g,'#fff',g=>{g.moveTo(0,-8);g.bezierCurveTo(-4,0,-12,8,-12,16);g.bezierCurveTo(-12,24,-6,28,0,28);g.bezierCurveTo(6,28,12,24,12,16);g.bezierCurveTo(12,8,4,0,0,-8);g.closePath()},LW*.8);
}
/* ======================================================================
   SKY / BACKGROUND
   ====================================================================== */
const SKY=[[0,'#3fa3f3','#c4ecff'],[1500,'#2a84e6','#8fd2ff'],[4000,'#4a5fda','#97a8f4'],[8000,'#2a2788','#5d5cc6'],[13000,'#0f1849','#2a3a7e'],[20000,'#03050e','#0d1736'],[30000,'#000003','#050a1d']].map(a=>[a[0],hx(a[1]),hx(a[2])]);
function skyAt(y){
  if(y<=SKY[0][0])return[SKY[0][1],SKY[0][2]];
  for(let i=1;i<SKY.length;i++)if(y<SKY[i][0]){const a=SKY[i-1],b=SKY[i];let k=(y-a[0])/(b[0]-a[0]);k=k*k*(3-2*k);return[mixa(a[1],b[1],k),mixa(a[2],b[2],k)]}
  const l=SKY[SKY.length-1];return[l[1],l[2]];
}
let starTile=null,starDpr=0,mwC=null,mwK='';
function milky(vw,vh){const k=vw+'|'+vh+'|'+DPR;if(mwC&&mwK===k)return mwC;mwK=k;mwC=mk(vw*DPR,vh*DPR);const g=mwC.getContext('2d');g.scale(DPR,DPR);
  g.translate(vw*.5,vh*.45);g.rotate(-.5);const L=Math.hypot(vw,vh)*.7,Wb=Math.min(vw,vh)*.16;
  const gr=g.createLinearGradient(0,-Wb,0,Wb);gr.addColorStop(0,'rgba(150,140,255,0)');gr.addColorStop(.5,'rgba(190,180,255,.16)');gr.addColorStop(1,'rgba(150,140,255,0)');g.fillStyle=gr;g.fillRect(-L,-Wb,L*2,Wb*2);
  const R=rngF(17);for(let i=0;i<420;i++){const x=(R()*2-1)*L,y=(R()+R()+R()-1.5)*Wb*.8;g.globalAlpha=.25+R()*.55;g.fillStyle=R()<.3?'#d8d0ff':'#fff';g.fillRect(x,y,R()<.9?1:1.6,R()<.9?1:1.6)}return mwC}
const BRIGHT=[];{const R=rngF(99);for(let i=0;i<46;i++)BRIGHT.push([R(),R(),R()*TAU,1+R()*1.6])}
function getStarTile(){
  if(starTile&&starDpr===DPR)return starTile;
  starDpr=DPR;const S=384,c=mk(S*DPR,S*DPR),g=c.getContext('2d'),R=rngF(5);
  for(let i=0;i<150;i++){const x=R()*S*DPR,y=R()*S*DPR,r=(R()<.85?.5+R()*.6:1+R()*.8)*DPR;g.globalAlpha=.4+R()*.6;g.fillStyle=R()<.15?'#ffe6b0':R()<.2?'#b8d4ff':'#fff';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
  return starTile=c;
}
function sunSpr(){return spr('sun',DPR,-120,-120,240,240,g=>{
  const gr=g.createRadialGradient(0,0,0,0,0,120);gr.addColorStop(0,'rgba(255,250,220,1)');gr.addColorStop(.16,'rgba(255,240,170,.95)');gr.addColorStop(.22,'rgba(255,225,130,.45)');gr.addColorStop(.5,'rgba(255,220,140,.12)');gr.addColorStop(1,'rgba(255,220,140,0)');
  g.fillStyle=gr;g.fillRect(-120,-120,240,240);g.fillStyle='#fffbe6';g.beginPath();g.arc(0,0,19,0,TAU);g.fill()})}
const GLC={};function glowSpr(c){const e=GLC[c];if(e&&e.d===DPR)return e.s;const s=glowSpr0(c);GLC[c]={d:DPR,s};return s}
function glowSpr0(c){return spr('glow'+c,DPR,-64,-64,128,128,g=>{const gr=g.createRadialGradient(0,0,0,0,0,64);gr.addColorStop(0,c);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(-64,-64,128,128)})}
/* clouds */
function cloudG(g,v,b){
  const R=rngF(v*31+7),tall=v>=6,n=5+(v%3)+(tall?2:0),C=[];
  for(let i=0;i<n;i++){const x=-38+76*(i/(n-1))+(R()-.5)*8,r=10+R()*12*(1-Math.abs(x)/60);C.push([x,8-r*.75-R()*4,r])}
  C.push([-6+R()*12,-14,15+R()*5]);if(tall){C.push([4+R()*6,-26,13+R()*4]);C.push([-10,-20,11])}
  const lw=2.2/b*DPR,all=(dx,dy,k,base)=>{g.beginPath();for(const c of C)cir(g,c[0]+c[2]*dx,c[1]+c[2]*dy,c[2]*k+(base||0));};
  g.fillStyle='#9dbbe0';all(0,0,1,lw);rr(g,-44-lw,-2-lw,88+lw*2,12+lw*2,6+lw);g.fill();
  g.fillStyle='#c4d6ee';all(0,0,1);rr(g,-44,-2,88,12,6);g.fill();
  g.fillStyle='#ffffff';all(.06,-.17,.84);g.fill();
  let big=C[0];for(const c of C)if(c[2]>big[2])big=c;g.fillStyle='rgba(255,250,236,.85)';g.beginPath();cir(g,big[0]+big[2]*.28,big[1]-big[2]*.38,big[2]*.3);g.fill();
}
function cirrusG(g,v){
  const R=rngF(v*13+3);g.fillStyle='rgba(255,255,255,.55)';
  for(let i=0;i<5;i++){const y=(R()-.5)*8,x=(R()-.5)*30,w=30+R()*30;g.beginPath();g.ellipse(x,y,w,1.4+R()*1.6,0,0,TAU);g.fill()}
}
const CLK=[0,1,2,3,4,5,6,7].map(v=>'cl'+v+'b'),CIK=[0,1,2,3].map(v=>'ci'+v),bCloud=(g,b,v)=>cloudG(g,v,b),bCirrus=(g,b,v)=>cirrusG(g,v);
function drawCloud(ctx,v,x,y,wpx,a){
  v&=7;const u=wpx/100,s=spr(CLK[v],u*DPR,-50,-46,100,60,bCloud,1024,v);
  if(a!==1)ctx.globalAlpha=a;blit(ctx,s,x,y,u);if(a!==1)ctx.globalAlpha=1;
}
function drawCirrus(ctx,v,x,y,wpx,a){const u=wpx/100,s=spr(CIK[v&3],u*DPR,-60,-10,120,20,bCirrus,1024,v&3);ctx.globalAlpha=a;blit(ctx,s,x,y,u);ctx.globalAlpha=1}

/* ======================================================================
   FARM + DECOR (meters, canvas y-down, origin on the ground)
   ====================================================================== */
const mLW=(g,b)=>{LW=lwFor(b,.2,1,3)};
function barnG(g){
  sh(g,'#7a2a26',g=>poly(g,[-15.5,-13.5,-12.5,-21.5,0,-27,12.5,-21.5,15.5,-13.5]));
  ln(g,'#f4efe6',LW*1.2,[-15.5,-13.5,-12.5,-21.5,0,-27,12.5,-21.5,15.5,-13.5]);
  sh(g,'#d13b2c',g=>g.rect(-13,-14,26,14));
  clipDo(g,g=>g.rect(-13,-14,26,14),()=>{g.globalAlpha=.18;for(let x=-11;x<13;x+=2.2)ln(g,INK,LW*.4,[x,-14,x,0]);g.globalAlpha=1;fl(g,'rgba(0,0,0,.15)',g=>g.rect(-13,-3,26,3))});
  sh(g,null,g=>g.rect(-13,-14,26,14));
  sh(g,'#a52a20',g=>g.rect(-5,-10,10,10));ln(g,'#f4efe6',LW*1.2,[-5,-10,5,0]);ln(g,'#f4efe6',LW*1.2,[5,-10,-5,0]);sh(g,null,g=>g.rect(-5,-10,10,10),LW*1.1);ln(g,'#f4efe6',LW,[-5,-10,5,-10,5,0]);ln(g,'#f4efe6',LW,[0,-10,0,0]);
  sh(g,'#3a2a1a',g=>g.rect(-2.6,-21,5.2,4));fl(g,'#e8c15a',g=>poly(g,[-2.6,-17,-1.5,-18.6,0,-17.6,1.2,-19,2.6,-17]));sh(g,null,g=>g.rect(-2.6,-21,5.2,4));
  sh(g,'#f4efe6',g=>g.rect(-11,-12,3.4,3),LW*.6);sh(g,'#f4efe6',g=>g.rect(7.6,-12,3.4,3),LW*.6);
}
function siloG(g){
  sh(g,'#b7c3cf',g=>g.rect(-4,-26,8,26));
  clipDo(g,g=>g.rect(-4,-26,8,26),()=>{fl(g,'rgba(0,0,0,.15)',g=>g.rect(1.5,-26,3,26));fl(g,'rgba(255,255,255,.4)',g=>g.rect(-3,-26,1.2,26));for(let y=-23;y<0;y+=3.2)ln(g,'#8796a7',LW*.5,[-4,y,4,y])});
  sh(g,null,g=>g.rect(-4,-26,8,26));
  sh(g,'#8fa1b3',g=>{g.moveTo(-4.6,-25.6);g.quadraticCurveTo(-4.6,-31,0,-31.5);g.quadraticCurveTo(4.6,-31,4.6,-25.6);g.closePath()});
  ln(g,INK,LW*.6,[-2.2,-2,-2.2,-25]);ln(g,INK,LW*.6,[-1.2,-2,-1.2,-25]);
}
function coopG(g){
  sh(g,'#e9b45a',g=>g.rect(-5,-6,10,6));
  clipDo(g,g=>g.rect(-5,-6,10,6),()=>{g.globalAlpha=.3;for(let y=-5;y<0;y+=1.2)ln(g,'#9a6a2a',LW*.4,[-5,y,5,y]);g.globalAlpha=1});sh(g,null,g=>g.rect(-5,-6,10,6));
  sh(g,'#d13b2c',g=>poly(g,[-6.2,-5.6,0,-10,6.2,-5.6]));
  sh(g,'#3a2a1a',g=>{g.moveTo(-1.4,0);g.lineTo(-1.4,-2.4);g.arc(0,-2.4,1.4,PI,0);g.lineTo(1.4,0);g.closePath()},LW*.7);
  sh(g,'#c98f4a',g=>poly(g,[1.4,0,1.4,-.6,5.5,0]),LW*.6);
  sh(g,'#fff6d8',g=>cir(g,2.8,-4,1),LW*.6);
}
function treeG(g,v){
  sh(g,'#7a4d2a',g=>poly(g,[-.8,0,-.5,-5,.5,-5,.8,0]));
  const C=v?[[0,-9,4.6],[-3.4,-6.4,3],[3.4,-6.8,3.2]]:[[0,-9.5,4],[-2.8,-7,2.8],[2.8,-7.2,3]];
  g.beginPath();for(const c of C)cir(g,c[0],c[1],c[2]);g.lineWidth=LW*2;g.strokeStyle=INK;g.stroke();g.fillStyle=v?'#4caf50':'#5cbf4a';g.fill();
  g.fillStyle=v?'#3e9443':'#47a33a';g.beginPath();for(const c of C)cir(g,c[0]+c[2]*.15,c[1]+c[2]*.15,c[2]*.85);g.fill();
  g.fillStyle=v?'#66c66a':'#7bd864';g.beginPath();for(const c of C)cir(g,c[0]-c[2]*.2,c[1]-c[2]*.25,c[2]*.55);g.fill();
}
function pineG(g){
  sh(g,'#6b4226',g=>g.rect(-.6,-3,1.2,3));
  for(let k=0;k<3;k++)sh(g,k%2?'#2f8f5a':'#2a8052',g=>poly(g,[-4.6+k*.9,-2.5-k*3.6,0,-8.5-k*3.6,4.6-k*.9,-2.5-k*3.6]));
}
function fenceG(g){
  for(let x=0;x<=12;x+=4)sh(g,'#f4efe6',g=>poly(g,[x-.3,0,x-.3,-3,x,-3.4,x+.3,-3,x+.3,0]),LW*.7);
  sh(g,'#f4efe6',g=>g.rect(-.3,-2.6,12.6,.55),LW*.6);sh(g,'#f4efe6',g=>g.rect(-.3,-1.4,12.6,.55),LW*.6);
}
function hayG(g){
  sh(g,'#e8c15a',g=>{g.moveTo(-3.6,0);g.quadraticCurveTo(-3.8,-4.4,0,-4.6);g.quadraticCurveTo(3.8,-4.4,3.6,0);g.closePath()});
  g.globalAlpha=.5;for(let k=-2;k<=2;k++)ln(g,'#b88a2a',LW*.4,[k*1.2,-.3,k*1.1,-3.6]);g.globalAlpha=1;
  sh(g,'#f0cf6e',g=>cir(g,5.2,-1.6,1.6),LW*.7);ln(g,'#b88a2a',LW*.4,[5.2,-1.6,5.9,-2.2]);
}
function pondG(g){
  sh(g,'#4aa8e8',g=>{g.moveTo(-10,-.2);g.quadraticCurveTo(0,2.4,10,-.2);g.quadraticCurveTo(0,-1,-10,-.2);g.closePath()},LW*.8);
  fl(g,'rgba(255,255,255,.6)',g=>ell(g,-3,.2,3,.3));
  for(const x of[-10.5,-9.4,9.2,10.4]){ln(g,'#3e8b3a',LW*.6,[x,0,x+.2,-3]);sh(g,'#7a4d2a',g=>rr(g,x-.2+.2,-3.6,.6,1.6,.3),LW*.4)}
}
function windTowerG(g){
  ln(g,INK,LW*2,[-2.5,0,0,-14,2.5,0]);ln(g,'#9aa5b1',LW*.9,[-2.5,0,0,-14,2.5,0]);
  g.strokeStyle='#9aa5b1';g.lineWidth=LW*.5;g.beginPath();for(let k=1;k<4;k++){const y=-k*3.4,w=2.5*(1-k*3.4/14);g.moveTo(-w,y);g.lineTo(w,y-3.4+.0);}g.stroke();
  sh(g,'#e8343f',g=>poly(g,[0,-14.6,-5.6,-15.6,-6.2,-13.2,0,-13.6]),LW*.7);
}
function windWheel(ctx,x,y,u,t){
  ctx.save();ctx.translate(x,y);ctx.rotate(t*1.4);ctx.lineWidth=Math.max(1,u*.12);ctx.strokeStyle=INK;ctx.fillStyle='#f4efe6';
  ctx.beginPath();for(let k=0;k<12;k++){const a=k/12*TAU;ctx.moveTo(Math.cos(a)*u*1.2,Math.sin(a)*u*1.2);ctx.lineTo(Math.cos(a-.15)*u*4,Math.sin(a-.15)*u*4);ctx.lineTo(Math.cos(a+.15)*u*4,Math.sin(a+.15)*u*4);ctx.closePath()}ctx.fill();ctx.stroke();
  ctx.fillStyle='#e8343f';ctx.beginPath();ctx.arc(0,0,u*.9,0,TAU);ctx.fill();ctx.stroke();ctx.restore();
}
const DECO={
  barn:{b:[-16,-28,32,28],f:barnG},silo:{b:[-5,-32,10,32],f:siloG},coop:{b:[-7,-11,14,11],f:coopG},
  tree:{b:[-8,-15,16,15],f:g=>treeG(g,1)},tree2:{b:[-7,-14,14,14],f:g=>treeG(g,0)},pine:{b:[-5.2,-16.5,10.4,16.5],f:pineG},
  fence:{b:[-.6,-3.6,13.2,3.6],f:fenceG},hay:{b:[-4,-5,11,5],f:hayG},pond:{b:[-11,-4,22,7],f:pondG},wind:{b:[-7,-16,10,16],f:windTowerG}};
for(const k in DECO)DECO[k].key='d'+k;const bDeco=(g,b,d)=>{mLW(g,b);d.f(g)};
function deco(ctx,k,X,Y,sc,fx){const d=DECO[k];const s=spr(d.key,sc*DPR,d.b[0],d.b[1],d.b[2],d.b[3],bDeco,2400,d);blit(ctx,s,X,Y,sc,0,fx)}
function tinyPig(ctx,x,y,u,t,ph){
  const root=Math.max(0,Math.sin(t*3+ph))**6;ctx.save();ctx.translate(x,y);ctx.lineWidth=Math.max(.8,u*.12);ctx.strokeStyle=INK;
  ctx.fillStyle=PINK;ctx.beginPath();ctx.ellipse(0,-u*.7,u*.95,u*.62,0,0,TAU);ctx.fill();ctx.stroke();
  const hx2=u*.75,hy2=-u*1.0+root*u*.5;ctx.beginPath();ctx.arc(hx2,hy2,u*.45,0,TAU);ctx.fill();ctx.stroke();
  ctx.fillStyle=PINKD;ctx.beginPath();ctx.moveTo(hx2-u*.2,hy2-u*.35);ctx.lineTo(hx2-u*.05,hy2-u*.75);ctx.lineTo(hx2+u*.12,hy2-u*.38);ctx.fill();
  ctx.fillStyle='#ff9fb4';ctx.beginPath();ctx.ellipse(hx2+u*.45,hy2+u*.08,u*.13,u*.2,0,0,TAU);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-u*.95,-u*.8);ctx.quadraticCurveTo(-u*1.35,-u*1.2,-u*1.1,-u*1.25);ctx.stroke();ctx.restore();
}

/* ======================================================================
   LAUNCHERS (meters; base origin at ground x=0; arm origin at pivot, +x along aim, -y = up side)
   ====================================================================== */
const PIV=[13.6,9.4,13,8.4,8.2,8.8,8.2,8.6,10.4];
let CHG=0;   /* Charge Cannon power 0..1 while aiming (setCharge) */
let PULL=.47;   /* slingshot pull 0..1 while dragging (drawScene o.pull); .47 = resting pull */
function padG(g,lvl){
  sh(g,'#a9a196',g=>poly(g,[-8.6,0,8.6,0,7.4,-5.2,-7.4,-5.2]));
  clipDo(g,g=>poly(g,[-8.6,0,8.6,0,7.4,-5.2,-7.4,-5.2]),()=>{g.strokeStyle='#857d72';g.lineWidth=LW*.6;g.beginPath();for(let r=0;r<3;r++){const y=-r*1.75;g.moveTo(-9,y);g.lineTo(9,y);for(let x=-9+(r%2)*1.6;x<9;x+=3.2){g.moveTo(x,y);g.lineTo(x,y-1.75)}}g.stroke();fl(g,'rgba(0,0,0,.15)',g=>g.rect(-9,-1.2,18,1.2))});
  sh(g,null,g=>poly(g,[-8.6,0,8.6,0,7.4,-5.2,-7.4,-5.2]));
  sh(g,'#ffcf33',g=>g.rect(-7.8,-6,15.6,.9));
  clipDo(g,g=>g.rect(-7.8,-6,15.6,.9),()=>{g.fillStyle=INK;for(let x=-8;x<8;x+=1.6){g.beginPath();poly(g,[x,-5.1,x+.8,-5.1,x+1.4,-6,x+.6,-6]);g.fill()}});
  sh(g,null,g=>g.rect(-7.8,-6,15.6,.9));
  if(lvl>=3){sh(g,'#f2c14e',g=>rr(g,-2.4,-3.8,4.8,2.2,.4),LW*.7);fl(g,'#fff6c8',g=>star(g,0,-2.7,.8,5,.45))}
  if(lvl>=1){g.fillStyle='#5b5650';for(const x of[-6,-3,3,6]){g.beginPath();cir(g,x,-4.4,.22);g.fill()}}
}
function mountG(g){sh(g,'#4a5260',g=>{g.moveTo(-2.6,-6);g.lineTo(-1.8,-7.4);g.lineTo(1.8,-7.4);g.lineTo(2.6,-6);g.closePath()},LW*.8)}
function baseG(g,i,lvl){
  switch(i){
    case 0:{const wood=(pts,w)=>{ln(g,INK,w+LW*2,pts);ln(g,'#a0632f',w,pts);ln(g,'#c98a4e',w*.3,pts.map((v,k)=>k%2?v:v-w*.22))};
      sh(g,'#5d6672',g=>rr(g,-1.6,-6.8,3.2,1,.3),LW*.7);
      wood([0,-6.4,0,-10.6],1.15);wood([0,-10.4,-2.7,-14.9],.95);wood([0,-10.4,2.7,-14.9],.95);
      sh(g,'#5a3a22',g=>rr(g,-.75,-9.4,1.5,1.6,.3),LW*.6);ln(g,'#8a6440',.15,[-.6,-8.6,.6,-8.6]);break}
    case 1:sh(g,'#8a5a32',g=>rr(g,-5.2,-7.8,10.4,1.2,.3));for(const x of[-3.6,3.6]){sh(g,'#6b4226',g=>cir(g,x,-7.1,1.1));fl(g,'#c9a46a',g=>cir(g,x,-7.1,.35))}
      sh(g,'#9a6638',g=>poly(g,[-3.4,-7.8,-.5,-9.8,.5,-9.8,3.4,-7.8,2.4,-7.8,0,-9.2,-2.4,-7.8]));
      sh(g,'#9a6638',g=>rr(g,2.2,-13.8,.9,6.2,.3));sh(g,'#c0392b',g=>rr(g,1.4,-14.4,2.4,1.2,.5),LW*.7);
      sh(g,'#5a3a22',g=>cir(g,0,-9.4,.8),LW*.7);break;
    case 2:sh(g,'#8a5a32',g=>rr(g,-6.2,-7.4,12.4,1.2,.3));for(const x of[-4.8,4.8]){sh(g,'#6b4226',g=>cir(g,x,-6.8,.8))}
      for(const s of[-1,1]){ln(g,INK,1+LW*2,[s*5,-7.2,s*.4,-13]);ln(g,'#9a6638',1,[s*5,-7.2,s*.4,-13])}
      ln(g,INK,.6+LW*2,[-3,-9.6,3,-9.6]);ln(g,'#9a6638',.6,[-3,-9.6,3,-9.6]);sh(g,'#5a5f6b',g=>cir(g,0,-13,.7),LW*.7);break;
    case 3:mountG(g);sh(g,'#8a5a32',g=>poly(g,[-3.6,-7.2,3,-7.2,1.8,-9.2,-2.2,-9.4]));fl(g,'#6b4226',g=>g.rect(-3.4,-7.8,6.2,.5));break;
    case 4:mountG(g);
      sh(g,'#c46b2e',g=>rr(g,-7.2,-13.2,4,7.2,1.6));clipDo(g,g=>rr(g,-7.2,-13.2,4,7.2,1.6),()=>{fl(g,'rgba(255,255,255,.3)',g=>g.rect(-6.6,-13,.8,7));for(let y=-12;y<-6;y+=1.6){ln(g,'#7a3a12',LW*.5,[-7.2,y,-3.2,y])}});sh(g,null,g=>rr(g,-7.2,-13.2,4,7.2,1.6));
      sh(g,'#5d6672',g=>rr(g,-6.2,-15.2,1.4,2.2,.3),LW*.7);sh(g,'#f4efe6',g=>cir(g,-4.2,-10,1.1),LW*.6);ln(g,'#e8343f',LW*.6,[-4.2,-10,-3.6,-10.6]);
      for(const s of[-1,1]){ln(g,INK,.5+LW*2,[s*2,-7.2,0,-8.2]);ln(g,'#7d8794',.5,[s*2,-7.2,0,-8.2])}break;
    case 5:mountG(g);sh(g,'#5d6672',g=>poly(g,[-1,-7.4,1,-7.4,.6,-8.8,-.6,-8.8]),LW*.7);
      for(const x of[-6.4,-2.6])sh(g,'#5d6672',g=>poly(g,[x-.8,-6,x+.8,-6,x+.4,-6.8,x-.4,-6.8]),LW*.6);
      sh(g,'#e8343f',g=>rr(g,-8,-9.6,7.4,3.2,1.6));fl(g,'#fff',g=>g.rect(-6.4,-9.6,.7,3.2));fl(g,'#fff',g=>g.rect(-3.2,-9.6,.7,3.2));sh(g,null,g=>rr(g,-8,-9.6,7.4,3.2,1.6));
      sh(g,'#f4efe6',g=>cir(g,-4.6,-10.4,.9),LW*.6);ln(g,INK,LW*.5,[-4.6,-10.4,-4.1,-10.8]);break;
    case 6:sh(g,'#e6ebf1',g=>poly(g,[-3.4,-6,3.4,-6,2.4,-8.2,-2.4,-8.2]),LW*.9);fl(g,'#ff8a3d',g=>g.rect(-3,-7.2,6,.5));
      sh(g,'#5d6672',g=>poly(g,[-1.1,-8.2,1.1,-8.2,.7,-8.8,-.7,-8.8]),LW*.6);break;
    case 8:/* Charge Cannon carriage */sh(g,'#6b4226',g=>poly(g,[-7,-6.4,3.6,-6.4,1.6,-11,-2.6,-11.4]));fl(g,'#f2c14e',g=>g.rect(-5.6,-8.2,8,.5));
      for(const x of[-4.6,2]){sh(g,'#3d4454',g=>cir(g,x,-8,1.9));fl(g,'#8a5a32',g=>cir(g,x,-8,1.25));ln(g,'#3d4454',LW*.6,[x-1.2,-8,x+1.2,-8]);ln(g,'#3d4454',LW*.6,[x,-9.2,x,-6.8]);sh(g,'#f2c14e',g=>cir(g,x,-8,.45),LW*.5)}break;
    default:sh(g,'#2a2e38',g=>rr(g,-7.4,-10.4,5.6,4.4,.6));for(let k=0;k<3;k++){sh(g,'#3d4454',g=>rr(g,-7+k*1.8,-11.6,1.4,1.6,.3),LW*.6)}
      fl(g,'#4fc3ff',g=>g.rect(-6.8,-8.6,4.4,.35));
      sh(g,'#3d4454',g=>poly(g,[-3,-6,3,-6,2,-8.4,-2,-8.4]));fl(g,'#4fc3ff',g=>g.rect(-2.2,-7.4,4.4,.3));
  }
}
function armG(g,i,lvl){
  const trim=(x0,x1,y0,y1)=>{if(lvl>=2){clipDo(g,g=>g.rect(x0,y0,x1-x0,y1-y0),()=>{fl(g,'#ffcf33',g=>g.rect(x0,y0+(y1-y0)*.38,x1-x0,(y1-y0)*.24))})}if(lvl>=1){g.fillStyle='#e9eef3';for(let x=x0+1;x<x1-.5;x+=2.2){g.beginPath();cir(g,x,(y0+y1)/2,.14);g.fill()}}};
  switch(i){
    case 1:sh(g,'#a8703c',g=>rr(g,-1.2,-.4,8.6,.8,.3));trim(-1,7.2,-.4,.4);
      sh(g,'#7a4d2a',g=>{g.moveTo(6.2,-.3);g.quadraticCurveTo(7.6,1.2,9.2,-.3);g.lineTo(9.6,-1.2);g.lineTo(8.9,-1.2);g.quadraticCurveTo(7.6,-.2,6.6,-1.2);g.lineTo(5.9,-1.2);g.closePath()});
      sh(g,'#5a3a22',g=>cir(g,0,0,.7),LW*.7);break;
    case 2:sh(g,'#a8703c',g=>{g.moveTo(-4.2,-.55);g.lineTo(11,-.3);g.lineTo(11,.3);g.lineTo(-4.2,.55);g.closePath()});trim(-3.8,10.6,-.4,.4);
      g.fillStyle='#4a4f5a';for(const x of[-2.4,2,6]){g.beginPath();g.rect(x,-.6,.5,1.2);g.fill()}
      ln(g,INK,LW*.8,[11,0,11.6,1.2,10.2,1.4]);sh(g,'#7a4d2a',g=>ell(g,10.6,1.2,1.4,.5),LW*.7);
      sh(g,'#5a5f6b',g=>cir(g,0,0,.7),LW*.7);break;
    case 3:sh(g,'#2b2f36',g=>{g.moveTo(-2.2,-1.35);g.lineTo(7.6,-1.0);g.lineTo(7.6,-1.25);g.lineTo(8.6,-1.25);g.lineTo(8.6,1.25);g.lineTo(7.6,1.25);g.lineTo(7.6,1.0);g.lineTo(-2.2,1.35);g.quadraticCurveTo(-3,0,-2.2,-1.35);g.closePath()});
      clipDo(g,g=>g.rect(-3,-1.4,12,1),()=>{fl(g,'#5b636f',g=>g.rect(-3,-1.15,12,.35))});
      for(const x of[.5,4]){sh(g,'#3a3f48',g=>rr(g,x,-1.32,.7,2.64,.2),LW*.6)}
      if(lvl>=2){fl(g,'#f2c14e',g=>g.rect(1.6,-1.2,.5,2.4))}if(lvl>=3){fl(g,'#f2c14e',g=>g.rect(7.6,-1.25,1,.35))}
      sh(g,'#2b2f36',g=>cir(g,-2.8,0,.6),LW*.7);sh(g,'#0b0c10',g=>ell(g,8.6,0,.3,1.05),LW*.5);
      g.fillStyle='#c5ced9';for(const y of[-.85,0,.85]){g.beginPath();cir(g,7.95,y,.16);g.fill()}
      fl(g,'#e8343f',g=>star(g,2.6,-.1,.62,5,.45));g.globalAlpha=.4;ln(g,'#c5ced9',LW*.4,[5.4,-1.05,6,-.85,6.6,-1.05]);g.globalAlpha=1;break;
    case 4:sh(g,'#7d8794',g=>rr(g,-2.4,0,15,.9,.2));trim(-2,12.4,0,.9);
      g.fillStyle='#5a3a22';for(let x=-1.6;x<12.6;x+=1.6){g.beginPath();g.rect(x,.9,.7,.5);g.fill()}
      sh(g,'#d9a640',g=>rr(g,-3,-1.6,4.6,1.6,.5));fl(g,'rgba(255,255,255,.35)',g=>g.rect(-2.6,-1.45,3.8,.35));ln(g,INK,LW*.6,[-1.4,-1.6,-1.4,0]);ln(g,INK,LW*.6,[.2,-1.6,.2,0]);
      ln(g,INK,.4+LW*2,[1.6,-.8,3.3,-.8]);ln(g,'#c5ced9',.4,[1.6,-.8,3.3,-.8]);sh(g,'#e8343f',g=>rr(g,3.2,-2,.5,2,.15),LW*.6);break;
    case 5:sh(g,'#2fb5a8',g=>{g.moveTo(-2.6,-1.7);g.lineTo(9.4,-1.6);g.lineTo(9.4,-2);g.lineTo(10.4,-2);g.lineTo(10.4,2);g.lineTo(9.4,2);g.lineTo(9.4,1.6);g.lineTo(-2.6,1.7);g.quadraticCurveTo(-3.8,0,-2.6,-1.7);g.closePath()});
      clipDo(g,g=>g.rect(-4,-2,15,4),()=>{fl(g,'rgba(255,255,255,.35)',g=>g.rect(-4,-1.4,15,.45));fl(g,'rgba(0,0,0,.18)',g=>g.rect(-4,.8,15,1.2));fl(g,'#fff',g=>g.rect(1,-2,.7,4));fl(g,'#fff',g=>g.rect(5,-2,.7,4))});
      if(lvl>=2)fl(g,'#ffcf33',g=>g.rect(3,-1.62,1,3.24));
      sh(g,null,g=>{g.moveTo(-2.6,-1.7);g.lineTo(9.4,-1.6);g.lineTo(9.4,-2);g.lineTo(10.4,-2);g.lineTo(10.4,2);g.lineTo(9.4,2);g.lineTo(9.4,1.6);g.lineTo(-2.6,1.7);g.quadraticCurveTo(-3.8,0,-2.6,-1.7);g.closePath()});
      sh(g,'#0b0c10',g=>ell(g,10.4,0,.35,1.6),LW*.5);break;
    case 6:sh(g,'#e6ebf1',g=>{g.moveTo(-2.6,.1);g.lineTo(16,.1);g.lineTo(16.8,.6);g.lineTo(16,1.1);g.lineTo(-2.6,1.1);g.closePath()});fl(g,'#ff8a3d',g=>g.rect(-2.4,.55,18.2,.25));trim(-2,15.6,.1,1.1);
      for(let x=0;x<=15;x+=2.5){sh(g,'#b8692a',g=>{g.moveTo(x,-1.7);g.ellipse(x,-.3,.45,1.4,0,-PI/2,PI/2,true);g.lineTo(x+.35,-1.7);g.closePath()},LW*.6)}
      sh(g,'#5d6672',g=>rr(g,-2.4,-1.2,1.6,1.3,.3),LW*.6);break;
    case 8:{/* Charge Cannon barrel */const bar=g=>{g.moveTo(-1.5,-2);g.lineTo(14,-1.6);g.lineTo(14,-2.2);g.lineTo(16.2,-2.2);g.lineTo(16.2,2.2);g.lineTo(14,2.2);g.lineTo(14,1.6);g.lineTo(-1.5,2);g.closePath()};
      sh(g,'#2a2e38',g=>cir(g,-1.9,0,2.3));sh(g,'#3a3f49',bar);clipDo(g,bar,()=>{fl(g,'rgba(255,255,255,.22)',g=>g.rect(-2,-1.5,19,.5));fl(g,'rgba(0,0,0,.25)',g=>g.rect(-2,.9,19,1.4));
        for(const x of[3.4,5,8,9.6,12])fl(g,'#151820',g=>g.rect(x,-1.8,.55,3.6));for(const x of[1.6,6.6,10.9])fl(g,'#f2c14e',g=>g.rect(x,-2.4,.8,4.8))});sh(g,null,bar);
      sh(g,'#0b0c10',g=>ell(g,16.2,0,.45,1.9),LW*.5);sh(g,'#f2c14e',g=>cir(g,-1.9,0,.6),LW*.5);
      fl(g,'#ffcf33',g=>poly(g,[13.2,-1.4,12.2,.1,13,.1,12.4,1.5,14,-.4,13.2,-.4,13.9,-1.4]));
      g.fillStyle='#16181d';for(let x=-.6;x<1.4;x+=.55){g.beginPath();poly(g,[x,-2.05,x+.28,-2.05,x+.02,-1.55,x-.26,-1.55]);g.fill()}break}
    default:for(const y of[-3.1,1.5]){sh(g,'#2a2e38',g=>rr(g,-3,y,24,.9,.3));fl(g,'#4fc3ff',g=>g.rect(-2.5,y+.38,23,.16));}
      for(let x=-1;x<=20;x+=2.6){sh(g,'#3d4454',g=>rr(g,x-.35,-2.4,.7,4,.2),LW*.5)}
      sh(g,'#3d4454',g=>rr(g,-3.6,-3.4,1.6,5.8,.5),LW*.7);if(lvl>=3)fl(g,'#f2c14e',g=>g.rect(-3.4,-.7,1.2,.4));
  }
}
const ARMB=[null,[-2,-2,12.5,3.6],[-5,-1.8,17.5,4],[-3.6,-1.8,13,3.6],[-3.4,-2.4,17.2,4],[-4.2,-2.4,15.4,4.8],[-3,-2.2,20.4,3.6],[-4,-3.8,25.6,6.6],[-4.6,-2.8,21.4,5.6]];
const BASEB=[[-3.4,-15.6,6.8,10],[-5.8,-15,11.6,9.2],[-6.8,-14,13.6,8.2],[-4,-9.8,8,4],[-7.6,-16,10.6,10.2],[-8.4,-11.4,10,5.6],[-3.8,-9.2,7.6,3.4],[-7.8,-12,10.8,6.2],[-7.4,-12,11.8,6.4]];
function cradle(i,ang,Lm,Bm){
  const c=Math.cos(ang),s=Math.sin(ang),px=-s,py=c,hh=(Bm||SHIP_M)*13/BL;let d=0,off=0;
  switch(i){case 0:d=-(1.6+3.4*PULL)+Lm/2;break;case 1:d=7.8;off=.9+hh*.8;break;case 2:d=10.8;off=.6+hh;break;case 3:d=8.6-1.6+Lm/2;break;case 4:d=3.7+Lm/2;off=hh+.05;break;case 5:d=10.4-1.6+Lm/2;break;case 6:d=1.6+Lm/2;off=hh-.1;break;default:d=1.2+Lm/2;off=-.35}
  return[c*d+px*off,PIV[i]+s*d+py*off];
}
function armAng(i,ang,loaded){if(loaded)return ang;if(i===1)return Math.max(ang,PI/2+.25);if(i===2)return Math.max(ang,PI/2+.5);return ang}
function drawLauncher(ctx,i,lvl,X,Y,sc,ang,loaded,t,pass,shipTail){
  const gx=X(0),gy=Y(0),u=sc;
  if(pass===0){
    if(!NOPAD){const pad=spr('pad'+Math.min(lvl,3),u*DPR,-9,-6.6,18,6.8,(g,b)=>{mLW(g,b);padG(g,lvl)},2400);blit(ctx,pad,gx,gy,u)}
    const bb=BASEB[i],bs=spr('lb'+i+'_'+lvl,u*DPR,bb[0],bb[1],bb[2],bb[3],(g,b)=>{mLW(g,b);baseG(g,i,lvl)},2400);
    if(i===0){/* slingshot back band */
      const tipL=[X(-2.7),Y(14.9)],tipR=[X(2.7),Y(14.9)],pv=[X(0),Y(PIV[0])];
      const pp=loaded?[pv[0]-Math.cos(ang)*(1.6+3.4*PULL)*u,pv[1]+Math.sin(ang)*(1.6+3.4*PULL)*u]:[pv[0],pv[1]+.9*u];
      const back=Math.cos(ang)>=0?tipL:tipR;
      band(ctx,back,pp,u);blit(ctx,bs,gx,gy,u);ctx._pp=pp;return;
    }
    if(i===2){/* trebuchet counterweight hangs from short arm end */
      const aa=armAng(i,ang,loaded),ex=X(0)-Math.cos(aa)*4*u,ey=Y(PIV[2])+Math.sin(aa)*4*u,drop=loaded?1.2:2.4;
      ctx.lineWidth=Math.max(1,u*.18);ctx.strokeStyle=INK;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex,ey+drop*u);ctx.stroke();
      const cw=spr('cw'+lvl,u*DPR,-1.8,0,3.6,3.2,(g,b)=>{mLW(g,b);sh(g,'#8a5a32',g=>poly(g,[-1.7,0,1.7,0,1.4,3.1,-1.4,3.1]));fl(g,'#6b7480',g=>g.rect(-1.7,.6,3.4,.4));fl(g,'#6b7480',g=>g.rect(-1.6,2.1,3.2,.4));fl(g,'#9a948a',g=>cir(g,-.6,-.1,.5));fl(g,'#9a948a',g=>cir(g,.5,-.15,.55));sh(g,null,g=>poly(g,[-1.7,0,1.7,0,1.4,3.1,-1.4,3.1]))},1200);
      blit(ctx,cw,ex,ey+drop*u,u);
    }
    if(i===4){/* hose from boiler to piston */
      const aa=ang,bx=X(0)+(Math.cos(aa)*-.4)*u,by=Y(PIV[4])-Math.sin(aa)*-.4*u-u;
      ctx.lineWidth=Math.max(2,u*.55);ctx.strokeStyle=INK;ctx.beginPath();ctx.moveTo(X(-4.2),Y(13));ctx.quadraticCurveTo(X(-4),Y(PIV[4]+5),bx,by);ctx.stroke();ctx.lineWidth=Math.max(1,u*.3);ctx.strokeStyle='#5a3a22';ctx.stroke();
    }
    if(i===5){const bx=X(0)-Math.cos(ang)*2.4*u,by=Y(PIV[5])+Math.sin(ang)*2.4*u;ctx.lineWidth=Math.max(2,u*.6);ctx.strokeStyle=INK;ctx.beginPath();ctx.moveTo(X(-4.6),Y(9.4));ctx.quadraticCurveTo(X(-4.6),Y(12),bx,by);ctx.stroke();ctx.lineWidth=Math.max(1,u*.32);ctx.strokeStyle='#2a2e38';ctx.stroke()}
    if(i===6){const aa=ang,rx=X(0)+Math.cos(aa)*6*u,ry=Y(PIV[6])-Math.sin(aa)*6*u;ctx.lineWidth=Math.max(2,u*.7);ctx.strokeStyle=INK;ctx.beginPath();ctx.moveTo(X(2.2),Y(6.4));ctx.lineTo(rx,ry+u*.8);ctx.stroke();ctx.lineWidth=Math.max(1,u*.4);ctx.strokeStyle='#c5ced9';ctx.stroke()}
    blit(ctx,bs,gx,gy,u);
    if(i>=1){const ab=ARMB[i],as=spr('la'+i+'_'+lvl,u*DPR,ab[0],ab[1],ab[2],ab[3],(g,b)=>{mLW(g,b);armG(g,i,lvl)},2400);
      const aa=armAng(i,ang,loaded);
      if(i!==3&&i!==5)blit(ctx,as,X(0),Y(PIV[i]),u,-aa);
      if(i===7){/* glowing coils */const pul=.5+.5*Math.sin(t*6);ctx.save();ctx.translate(X(0),Y(PIV[7]));ctx.rotate(-ang);ctx.globalCompositeOperation='lighter';
        for(let x=-1;x<=20;x+=2.6){const a=(.35+.45*pul*(loaded?1:.3))*(.6+.4*Math.sin(t*8-x*.5));ctx.fillStyle=`rgba(80,200,255,${a})`;ctx.fillRect((x-.5)*u,-2.3*u,u,4.1*u)}
        ctx.restore()}
      if(i===8){const c=loaded?CHG:0;ctx.save();ctx.translate(X(0),Y(PIV[8]));ctx.rotate(-aa);ctx.globalCompositeOperation='lighter';
        for(const x of[3.4,5,8,9.6,12]){const a=.12+.8*c*(.7+.3*Math.sin(t*20-x));ctx.fillStyle=c>.93?`rgba(255,240,140,${a})`:`rgba(255,140,40,${a})`;ctx.fillRect(x*u,-1.8*u,.55*u,3.6*u)}
        if(c>.93){ctx.globalAlpha=.6+.4*Math.sin(t*25);blit(ctx,glowSpr('rgba(255,210,90,1)'),16.4*u,0,Math.max(.15,u*.12));ctx.globalAlpha=1}ctx.restore()}
      if(i===6&&loaded){ctx.save();ctx.translate(X(0),Y(PIV[6]));ctx.rotate(-ang);ctx.globalCompositeOperation='lighter';for(let x=0;x<=15;x+=2.5){ctx.fillStyle=`rgba(255,150,60,${.25+.2*Math.sin(t*5-x)})`;ctx.fillRect((x-.5)*u,-1.8*u,u,1.6*u)}ctx.restore()}
    }
    if(i===4){/* steam puffs */for(let k=0;k<4;k++){const p=(t*.7+k*.25)%1,px=X(-5.5+p*1.5),py=Y(15.4+p*4.5),r=(.6+p*1.8)*u;ctx.globalAlpha=.75*(1-p);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(px,py,r,0,TAU);ctx.fill();ctx.globalAlpha=1}}
    if(i===7){/* capacitor lights */const on=Math.floor(t*4)%3;for(let k=0;k<3;k++){ctx.fillStyle=k===on?'#5ff3ff':'#1f6f8a';ctx.fillRect(X(-6.6+k*1.8),Y(9.6),Math.max(2,.6*u),Math.max(2,.6*u))}}
  }else{
    if(i===0){const tipL=[X(-2.7),Y(14.9)],tipR=[X(2.7),Y(14.9)],pp=ctx._pp||[X(0),Y(PIV[0])];const front=Math.cos(ang)>=0?tipR:tipL;band(ctx,front,pp,u);
      ctx.fillStyle='#5a3a22';ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1,u*.15);ctx.beginPath();ctx.arc(pp[0],pp[1],u*.75,0,TAU);ctx.fill();ctx.stroke()}
    if(i===3||i===5){const ab=ARMB[i],as=spr('la'+i+'_'+lvl,u*DPR,ab[0],ab[1],ab[2],ab[3],(g,b)=>{mLW(g,b);armG(g,i,lvl)},2400);blit(ctx,as,X(0),Y(PIV[i]),u,-ang)}
    if(i===3){const w=spr('cwheel',u*DPR,-2.4,-2.4,4.8,4.8,(g,b)=>{mLW(g,b);sh(g,'#7a4d2a',g=>cir(g,0,0,2.2));fl(g,'#a8703c',g=>cir(g,0,0,1.7));g.strokeStyle=INK;g.lineWidth=LW*.9;g.beginPath();for(let k=0;k<8;k++){const a=k/8*TAU;g.moveTo(0,0);g.lineTo(Math.cos(a)*1.8,Math.sin(a)*1.8)}g.stroke();sh(g,'#3a3f48',g=>cir(g,0,0,.55),LW*.7)},1200);blit(ctx,w,X(.4),Y(8),u)}
    if(i===6){ctx.save();ctx.translate(X(0),Y(PIV[6]));ctx.rotate(-ang);ctx.lineWidth=Math.max(1,u*.16);for(let x=0;x<=15;x+=2.5){ctx.strokeStyle=INK;ctx.beginPath();ctx.ellipse(x*u,-.3*u,.45*u,1.4*u,0,-PI/2,PI/2);ctx.stroke();ctx.strokeStyle='#d98a3e';ctx.lineWidth=Math.max(.6,u*.08);ctx.stroke();ctx.lineWidth=Math.max(1,u*.16)}ctx.restore()}
    if(i===7&&loaded){/* arcs */ctx.save();ctx.translate(X(0),Y(PIV[7]));ctx.rotate(-ang);ctx.strokeStyle='rgba(150,235,255,.9)';ctx.lineWidth=Math.max(1,u*.1);ctx.beginPath();
      const R=rngF((t*20|0)+1);for(let a=0;a<3;a++){const x=(R()*18+1)*u;ctx.moveTo(x,-2.2*u);for(let k=1;k<=5;k++)ctx.lineTo(x+(R()-.5)*u*.8,(-2.2+k*.74)*u)}ctx.stroke();ctx.restore()}
  }
}
function band(ctx,a,b,u){ctx.lineCap='round';ctx.lineWidth=Math.max(2.5,u*.55);ctx.strokeStyle=INK;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.lineWidth=Math.max(1.4,u*.32);ctx.strokeStyle='#e2453b';ctx.stroke()}

/* ======================================================================
   PARTICLES
   ====================================================================== */
const CAP=600,PT=[];for(let i=0;i<CAP;i++)PT.push({a:0});let pi=0;
const PUFFC=['#ffffff','#9aa1ab','#4a4f58','#c9a87a','#ff9a3d','#ffe066','#cfe9ff','#8a6038'];
const PFK=PUFFC.map((_,i)=>'puff'+i),STK=['st0','st1','st2','st3','st4'],PFS=[],STS=[];let fxDpr=0,featS=null;
function puffSpr(c){if(fxDpr!==DPR){fxDpr=DPR;PFS.length=0;STS.length=0;featS=null}return PFS[c]||(PFS[c]=puffSpr0(c))}
function puffSpr0(c){return spr(PFK[c],DPR*1.6,-32,-32,64,64,g=>{
  const col=hx(PUFFC[c]),dk=rgb(mixa(col,[60,70,90],.28)),lt=rgb(mixa(col,[255,255,255],.45));
  g.fillStyle=dk;g.beginPath();g.arc(0,0,30,0,TAU);g.fill();g.fillStyle=PUFFC[c];g.beginPath();g.arc(-3,-3,26,0,TAU);g.fill();g.fillStyle=lt;g.beginPath();g.arc(-9,-10,11,0,TAU);g.fill()},256)}
const STARC=['#ffd23f','#7dff8a','#ffffff','#7fe3ff','#ffb13d'];
function starSpr(c){if(fxDpr!==DPR)puffSpr(0);return STS[c]||(STS[c]=starSpr0(c))}
function starSpr0(c){return spr(STK[c],DPR*1.6,-32,-32,64,64,g=>{g.beginPath();star(g,0,0,28,4,.32);g.lineWidth=5;g.strokeStyle=INK;g.stroke();g.fillStyle=STARC[c];g.fill();g.fillStyle='#fff';g.beginPath();cir(g,0,0,6);g.fill()},256)}
function featherSpr(){if(fxDpr!==DPR)puffSpr(0);return featS||(featS=featherSpr0())}
function featherSpr0(){return spr('mud',DPR*1.6,-32,-20,64,40,g=>{g.beginPath();g.moveTo(-24,4);g.bezierCurveTo(-30,-12,-10,-18,-2,-12);g.bezierCurveTo(6,-20,26,-14,22,0);g.bezierCurveTo(30,10,12,18,0,12);g.bezierCurveTo(-10,18,-26,14,-24,4);g.closePath();g.lineWidth=3.5;g.strokeStyle=INK;g.stroke();g.fillStyle='#7a5230';g.fill();
  g.fillStyle='#a3743f';g.beginPath();g.ellipse(-6,-5,9,5,-.3,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.ellipse(-9,-7,3.5,2,-.3,0,TAU);g.fill()},256)}
function add(k,x,y,vx,vy,life,s0,s1,mn,c){const p=PT[pi];pi=(pi+1)%CAP;p.a=1;p.k=k;p.x=x;p.y=y;p.vx=vx;p.vy=vy;p.t=0;p.life=life;p.s0=s0;p.s1=s1;p.mn=mn;p.c=c;p.rot=Math.random()*TAU;p.vr=(Math.random()-.5)*8;p.g=0;p.dr=0;p.ph=Math.random()*TAU;p.e=0;p.th=0;p.al=1;p.em=0;return p}
const rnd=(a,b)=>a+Math.random()*(b-a);
const K_PUFF=0,K_SPARK=1,K_FEATHER=2,K_CONF=3,K_RING=4,K_STAR=5,K_DEB=6,K_STAGE=7,K_FLASH=8,K_CONE=9,K_TEXT=10,K_FIRE=11,K_DOT=12;
const FIREC=['#ff7a1f','#ffb13d','#ff4d1f','#4fc3ff','#c86bff','#9ff4ff'];
const WASH={t:9,life:1,col:'#ffffff',a:.35};
function puffs(n,x,y,spd,life,s0,s1,mn,c,dirx,diry,spread,grav){for(let i=0;i<n;i++){const a=Math.atan2(diry||0,dirx||0)+(Math.random()-.5)*(spread==null?TAU:spread),v=spd*rnd(.3,1);const p=add(K_PUFF,x+rnd(-1,1),y+rnd(-1,1),Math.cos(a)*v,Math.sin(a)*v,life*rnd(.7,1.2),s0*rnd(.7,1.2),s1*rnd(.8,1.2),mn,c);p.dr=2.2;p.g=grav||0}}
function sparks(n,x,y,spd,c,life){for(let i=0;i<n;i++){const a=Math.random()*TAU,v=spd*rnd(.4,1);const p=add(K_SPARK,x,y,Math.cos(a)*v,Math.sin(a)*v,life*rnd(.6,1.1),.5,.5,2,c);p.g=9.8;p.dr=1.5}}
function feathers(n,x,y,spd){for(let i=0;i<n;i++){const a=Math.random()*TAU,v=spd*rnd(.3,1);const p=add(K_FEATHER,x,y,Math.cos(a)*v,Math.sin(a)*v+spd*.3,rnd(1.6,2.6),1.8,1.8,22,0);p.dr=2.5;p.g=4}}
function stars(n,x,y,spd,c,life,size,mn){mn=(mn||10)*1.5;for(let i=0;i<n;i++){const a=i/n*TAU+Math.random()*.5,v=spd*rnd(.5,1);const p=add(K_STAR,x,y,Math.cos(a)*v,Math.sin(a)*v,life*rnd(.7,1.1),size||1.6,0,mn||10,c);p.dr=3}}
function ring(x,y,r1,life,c,mn,w){const p=add(K_RING,x,y,0,0,life,.5,r1,mn||40,c);p.w=w||4;return p}
function fires(n,x,y,spd,life,s0,s1,mn){for(let i=0;i<n;i++){const a=Math.random()*TAU,v=spd*rnd(.2,1);const p=add(K_FIRE,x,y,Math.cos(a)*v,Math.sin(a)*v,life*rnd(.7,1.2),s0,s1*rnd(.7,1.2),mn,i%3);p.dr=2.6;p.g=-2}}
function text(x,y,txt,col,size){const p=add(K_TEXT,x,y,0,9,1.1,0,0,size||20,col);p.txt=txt;p.dr=1.6;p.rot=0;p.vr=0;return p}
function spawnFx(type,x,y,o){
  o=o||{};
  switch(type){
    case 'launch':{const a=o.ang!=null?o.ang:PI/4,c=Math.cos(a),s2=Math.sin(a);
      add(K_FLASH,x+c*3,y+s2*3,0,0,.22,5,9,70,'#fff3c4').al=.7;
      const gr=ring(x,1,26,.6,'#fff7e0',140,5);gr.th=PI/2;gr.sq=.22;ring(x+c*2,y+s2*2,9,.4,'#ffffff',70,4);
      puffs(10,x,y,16,1.2,1.4,5,10,3,1,0,TAU,0);puffs(8,x+c*3,y+s2*3,14,1,1.2,4.5,10,0,c,s2,.9,-1);
      for(let i=0;i<12;i++){const p=add(K_PUFF,x+rnd(-9,9),0.6,rnd(-6,6)+(i%2?-16:16),rnd(1,5),rnd(1,1.6),1.2,rnd(3.5,6),9,3);p.dr=2;p.al=.8}
      for(let i=0;i<10;i++){const q=add(K_DEB,x+rnd(-5,5),1,rnd(-14,14),rnd(6,16),rnd(1,1.6),rnd(.3,.6),0,3,1);q.g=14;q.dr=.4;q.vr=rnd(-14,14)}
      sparks(10,x+c*2,y+s2*2,30,'#fff1b0',.4);break}
    case 'coin':{stars(6,x,y,12,0,.5,1.3,9);ring(x,y,4,.3,'#ffd23f',24,3);add(K_FLASH,x,y,0,0,.15,2,3.5,26,'#fff3b0').al=.8;
      const v=o.v!=null?o.v:Math.round(5+Math.max(0,y)/600);text(x,y+2,'+$'+v,'#ffd23f',v>=30?24:19);break}
    case 'fuel':stars(9,x,y,12,1,.6,1.4,10);ring(x,y,6,.45,'#7dff8a',30,4);add(K_FLASH,x,y,0,0,.2,3,5,34,'#c8ffd0').al=.8;text(x,y+3,'+FUEL','#7dff8a',19);break;
    case 'hit':{add(K_FLASH,x,y,0,0,.18,5,8,60,'#fff6c2');ring(x,y,8,.3,'#ffffff',50,4);sparks(14,x,y,32,'#ffd23f',.55);feathers(9,x,y,12);puffs(5,x,y,7,.9,1.5,4.5,10,1);
      for(let i=0;i<5;i++){const q=add(K_DEB,x,y,rnd(-16,16),rnd(-4,18),rnd(1,1.8),rnd(.3,.6),0,3,i%3);q.g=12;q.dr=.3;q.vr=rnd(-14,14)}break}
    case 'balloon':{const cc=o.c!=null?o.c:(Math.random()*5|0);for(let i=0;i<30;i++){const a=Math.random()*TAU,v=rnd(4,18);const p=add(K_CONF,x,y,Math.cos(a)*v,Math.sin(a)*v+4,rnd(1,1.9),.8,.8,8,i<12?BALC[cc]:BALC[i%5]);p.g=6;p.dr=1.8;p.vr=rnd(-14,14)}
      ring(x,y,7,.35,'#ffffff',40,4);add(K_FLASH,x,y,0,0,.14,3,5,36,'#ffffff').al=.6;text(x,y+3,'BOING!','#ffffff',18);break}
    case 'stage':{const p=add(K_STAGE,x,y,o.vx!=null?o.vx:0,o.vy!=null?o.vy:0,7,1,1,0,0);p.th=o.th||0;p.e=o.eng||0;p.vr=rnd(1.6,3.2)*(Math.random()<.5?-1:1);p.g=9.8;p.dr=.15;
      add(K_FLASH,x,y,0,0,.2,3,6,48,'#fff1c0').al=.85;sparks(14,x,y,26,'#ffe27a',.45);const r=ring(x,y,6,.35,'#ffffff',44,3);r.th=o.th||0;r.sq=.45;puffs(6,x,y,6,1.2,1.2,3.6,10,1);break}
    case 'boost':{const th=o.th!=null?o.th:0;const r=ring(x,y,14,.5,'#7fe3ff',70,6);r.th=th;r.sq=.45;ring(x,y,9,.35,'#ffffff',46,3);
      for(let i=0;i<18;i++){const a=i/18*TAU+rnd(-.1,.1),v=rnd(45,80);const p=add(K_SPARK,x,y,Math.cos(a)*v+(o.vx||0),Math.sin(a)*v+(o.vy||0),rnd(.25,.4),.5,.5,2,i%3?'#bff4ff':'#ffffff');p.dr=3}
      for(let i=0;i<10;i++){const a=th+PI+(Math.random()-.5)*1.1,v=rnd(25,50);const p=add(K_SPARK,x,y,Math.cos(a)*v+(o.vx||0)*.5,Math.sin(a)*v+(o.vy||0)*.5,rnd(.3,.5),.5,.5,2,'#5ff3ff');p.dr=2}
      puffs(8,x,y,9,.9,1,4,10,6);add(K_FLASH,x,y,0,0,.24,4,8,60,'#bff4ff');break}
    case 'boom':add(K_FLASH,x,y,0,0,.4,9,18,130,'#fff3b0');fires(10,x,y,14,.9,2,7,20);puffs(12,x,y,18,1,2,6.5,14,4);puffs(8,x,y,10,1.3,2,6,14,5);
      for(let i=0;i<14;i++){const p=add(K_PUFF,x+rnd(-3,3),y+rnd(-2,2),rnd(-3,3),rnd(4,10),rnd(2.4,3.6),2.5,rnd(8,12),16,2);p.g=-3;p.dr=.8;p.al=.85;p.t=-i*.05;p.life+=i*.05}
      for(let i=0;i<16;i++){const a=Math.random()*TAU,v=rnd(12,38);const p=add(K_DEB,x,y,Math.cos(a)*v,Math.sin(a)*v+8,rnd(1.4,2.6),rnd(.5,1.1),0,4,i%3);p.g=14;p.dr=.3;p.vr=rnd(-12,12)}
      sparks(20,x,y,46,'#ffcf33',.8);feathers(16,x,y,18);ring(x,y,26,.55,'#fff3b0',150,8);ring(x,y,16,.4,'#ffffff',90,4);WASH.t=0;WASH.life=.45;WASH.col='#ffe7b0';WASH.a=.4;break;
    case 'land':{const v=o.v||20,n=Math.min(20,7+v/4|0);for(let i=0;i<n;i++){const p=add(K_PUFF,x+rnd(-3,3),.6,rnd(-1,1)*v*.55,rnd(1,6),rnd(.9,1.7),1.5,rnd(4,8),10,3);p.dr=2.4}
      const gr=ring(x,.5,12,.45,'#fff7e0',70,4);gr.th=PI/2;gr.sq=.25;feathers(6,x,y+1,9);
      for(let i=0;i<6;i++){const q=add(K_DEB,x,1,rnd(-10,10),rnd(4,10),rnd(.8,1.3),rnd(.3,.5),0,3,1);q.g=14;q.dr=.4;q.vr=rnd(-12,12)}break}
    case 'mud':{/* belly bounce: a splash of mud */const v=o.v||20;puffs(Math.min(14,6+v/6|0),x,.6,v*.35,.8,1.4,4,10,7,0,1,PI*.95,3);feathers(Math.min(16,6+v/5|0),x,1,Math.min(20,8+v*.2));const r=ring(x,.4,10,.4,'#a3743f',60,4);r.th=PI/2;r.sq=.25;break}
    case 'slide':{/* belly slide: mud sprays up and back */const v=o.v||10;for(let i=0;i<2;i++){const p=add(K_FEATHER,x+rnd(-.5,.5),.5,-v*rnd(.1,.35)+rnd(-2,2),rnd(3,9),rnd(.5,.9),1.1,1.1,12,0);p.dr=1.5;p.g=4}
      const q=add(K_PUFF,x-1,.5,-v*.2,rnd(.5,2),rnd(.5,.9),1,rnd(2.5,4),8,7);q.dr=2.5;break}
    case 'sonic':{const th=o.th!=null?o.th:0,p=add(K_CONE,x,y,(o.vx||0)*.15,(o.vy||0)*.15,.8,2,28,80,'#ffffff');p.th=th;const r=ring(x,y,32,.65,'#ffffff',100,5);r.th=th;r.sq=.35;const r2=ring(x,y,20,.5,'#dff6ff',70,3);r2.th=th;r2.sq=.3;puffs(10,x,y,7,.9,1.5,5,12,0);add(K_FLASH,x,y,0,0,.2,4,8,60,'#ffffff').al=.6;break}
    case 'layer':{ring(x,y,90,1.3,'#ffffff',220,6).al=.6;ring(x,y,60,1.0,'#fffbe0',150,3).al=.5;const c2=skyAt(y)[1];WASH.t=0;WASH.life=1.1;WASH.col=rgb(mixa(c2,[255,255,255],.35));WASH.a=.3;break}
    case 'space':add(K_FLASH,x,y,0,0,.6,10,24,180,'#fff3b0');stars(24,x,y,95,4,1.4,2.6,16);stars(14,x,y,55,0,1.6,2,12);ring(x,y,60,.9,'#ffd23f',220,7);ring(x,y,36,.7,'#ffffff',150,4);ring(x,y,90,1.4,'#9fe8ff',300,3).al=.6;
      WASH.t=0;WASH.life=1.6;WASH.col='#ffe9a8';WASH.a=.45;text(x,y+6,'SPACE!','#ffd23f',30);break;
    case 'smoke':puffs(1,x,y,2,o.life||.8,o.s0||1,o.s1||3,o.mn||6,o.c!=null?o.c:1,0,1,TAU,o.g||0);break;
  }
}
function updateFx(dt){
  if(!(dt>0))return;WASH.t+=dt;
  for(let i=0;i<CAP;i++){const p=PT[i];if(!p.a)continue;p.t+=dt;if(p.t>=p.life){p.a=0;continue}
    if(p.dr){const d=Math.max(0,1-p.dr*dt);p.vx*=d;p.vy*=d}
    p.vy-=p.g*dt;
    if(p.k===K_FEATHER)p.vy-=16*dt;/* mud blobs fall */p.rot+=p.vr*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(p.k===K_STAGE){p.th+=p.vr*dt;p.em+=dt;if(p.em>.045&&p.t<5){p.em=0;const q=add(K_PUFF,p.x,p.y,rnd(-1,1)+2,rnd(-1,1)+1,1.8,.9,4,7,p.t<.6?4:1);q.dr=1.2;q.al=.75;q.g=-1}}
    if(p.y<0&&(p.k===K_DEB||p.k===K_STAGE||p.k===K_FEATHER||p.k===K_CONF)){p.y=0;p.vy=Math.abs(p.vy)*.3;p.vx*=.6;p.vr*=.6}
  }
}
function clearFx(){for(const p of PT)p.a=0}
function drawFx(ctx,X,Y,sc){
  for(let i=0;i<CAP;i++){const p=PT[(pi+i)%CAP];if(!p.a)continue;
    if(p.t<0)continue;const f=p.t/p.life,x=X(p.x),y=Y(p.y);if(x<-200||y<-200||x>4000||y>4000)continue;
    switch(p.k){
      case K_PUFF:{const r=Math.max(lp(p.s0,p.s1,Math.sqrt(f))*sc,p.mn*(.6+.4*f));ctx.globalAlpha=(f<.08?f/.08:1)*Math.pow(1-f,1.4)*p.al;const s=puffSpr(p.c);blit(ctx,s,x,y,r/30);break}
      case K_SPARK:{const len=Math.max(2,Math.hypot(p.vx,p.vy)*.05*sc,6*(1-f));const a=Math.atan2(p.vy,p.vx);ctx.globalAlpha=1-f;ctx.strokeStyle=p.c;ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(a)*len,y+Math.sin(a)*len);ctx.stroke();break}
      case K_FEATHER:{const w=Math.max(p.s0*sc,p.mn);ctx.globalAlpha=f>.75?(1-f)*4:1;blit(ctx,featherSpr(),x,y,w/56,p.rot);break}
      case K_CONF:{const w=Math.max(p.s0*sc,p.mn);ctx.globalAlpha=f>.7?(1-f)/.3:1;ctx.save();ctx.translate(x,y);ctx.rotate(p.rot);ctx.scale(1,Math.cos(p.t*9+p.ph));ctx.fillStyle=p.c;ctx.fillRect(-w/2,-w*.3,w,w*.6);ctx.restore();break}
      case K_RING:{const e=1-(1-f)*(1-f),r=Math.max(lp(p.s0,p.s1,e)*sc,p.mn*e);ctx.globalAlpha=(1-f)*p.al;ctx.strokeStyle=p.c;ctx.lineWidth=p.w*(1-f*.6);ctx.beginPath();
        if(p.sq){ctx.ellipse(x,y,r*p.sq,r,-p.th,0,TAU)}else ctx.arc(x,y,r,0,TAU);ctx.stroke();break}
      case K_STAR:{const pop=f<.2?f/.2:1-(f-.2)/.8,r=Math.max(p.s0*sc,p.mn)*pop;ctx.globalAlpha=1;blit(ctx,starSpr(p.c),x,y,r/28,p.rot*.3);break}
      case K_DEB:{const r=Math.max(p.s0*sc,p.mn);ctx.globalAlpha=f>.8?(1-f)*5:1;ctx.save();ctx.translate(x,y);ctx.rotate(p.rot);ctx.fillStyle=['#4a4f58','#8a5a32','#c7d0da'][p.c];ctx.strokeStyle=INK;ctx.lineWidth=1.2;ctx.beginPath();poly(ctx,[-r,-r*.6,r*.8,-r*.8,r,r*.5,-r*.4,r*.8]);ctx.fill();ctx.stroke();ctx.restore();break}
      case K_STAGE:{ctx.globalAlpha=f>.85?(1-f)/.15:1;const u=Math.max(SHIP_M*sc,SHIP_MIN)/BL;ctx.save();ctx.translate(x,y);ctx.rotate(-p.th);ctx.scale(u,u);LW=cl(u*BL/26,1.4,4.6)/u;ctx.lineJoin='round';
        drawNozzle(ctx,p.e,-SL/2,0,0);drawStage(ctx,p.e,SL/2,-SL/2,0,0);ctx.restore();break}
      case K_FLASH:{const r=Math.max(lp(p.s0,p.s1,f)*sc,p.mn*(1-f*.3));ctx.globalAlpha=(1-f)*p.al;ctx.globalCompositeOperation='lighter';blit(ctx,glowSpr(p.c),x,y,r/40);ctx.globalCompositeOperation='source-over';break}
      case K_TEXT:{const sz=p.mn*(f<.12?.5+f/.12*.7:f<.22?1.2-(f-.12)*2:1);ctx.globalAlpha=f>.6?(1-f)/.4:1;ctx.font=`900 ${sz|0}px "Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.lineWidth=Math.max(3,sz*.22);ctx.strokeStyle=INK;ctx.lineJoin='round';ctx.strokeText(p.txt,x,y);ctx.fillStyle=p.c;ctx.fillText(p.txt,x,y);break}
      case K_FIRE:{const r=Math.max(lp(p.s0,p.s1,Math.sqrt(f))*sc,p.mn*(.5+.5*f));ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-f)*.9;blit(ctx,glowSpr(FIREC[p.c]),x,y,r/40);ctx.globalAlpha=(1-f)*(1-f);blit(ctx,glowSpr('#fff6d0'),x,y,r*.45/40);ctx.globalCompositeOperation='source-over';break}
      case K_DOT:{const r=Math.max(lp(p.s0,p.s1,f)*sc,p.mn*(1-f*.5));ctx.globalAlpha=(1-f)*p.al;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();break}
      case K_CONE:{const r=Math.max(lp(p.s0,p.s1,f)*sc,p.mn*(.4+.6*f));ctx.globalAlpha=(1-f)*.85;ctx.save();ctx.translate(x,y);ctx.rotate(-p.th);ctx.strokeStyle='#fff';ctx.lineWidth=4*(1-f)+1;ctx.beginPath();
        ctx.moveTo(-r*1.3,-r);ctx.quadraticCurveTo(-r*.1,-r*.6,r*.15,0);ctx.quadraticCurveTo(-r*.1,r*.6,-r*1.3,r);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.25)';ctx.fill();ctx.restore();break}
    }
  }
  ctx.globalAlpha=1;
}

/* ======================================================================
   SCENE
   ====================================================================== */
let NOPAD=false,FDT=0;
const DASH=[7,6],NODASH=[];
let lastT=null,emitAcc=0,dmgAcc=0,flipSt=false,trailAcc=0;
const NOCOS={hat:0,trail:0,paint:0},RAINBOW=['#ff4d5e','#ff9a2e','#ffd23f','#5fd36b','#3d9bff','#b469ff'];
/* cosmetics (#2): exhaust trails, emitted behind the ship for the whole flight */
function emitTrail(id,x,y,vx,vy,t){const bx=-vx*.08+rnd(-3,3),by=-vy*.08+rnd(-3,3);
  switch(id){
    case 1:{const p=add(K_FEATHER,x,y,bx,by,rnd(1,1.6),1.4,1.4,14,0);p.dr=2.5;p.g=3;break}
    case 2:{const p=add(K_RING,x,y,bx*.6,by*.6+2,rnd(.7,1.1),.6,1.6+Math.random(),8,Math.random()<.5?'#ffffff':'#bfe8ff');p.w=2;p.al=.8;p.dr=2;break}
    case 3:{const p=add(K_CONF,x,y,bx*2,by*2,rnd(.8,1.3),.9,.9,6,RAINBOW[(Math.random()*6)|0]);p.dr=2;p.g=6;break}
    case 4:{const p=add(K_STAR,x,y,bx,by,rnd(.5,.9),1.1,0,10,Math.random()<.6?'#ffe066':'#ffffff');p.dr=3;break}
    case 5:{const p=add(K_DOT,x,y,bx*.3,by*.3,1.1,1.4,2.6,9,RAINBOW[((t*8)|0)%6]);p.al=.85;break}
    case 6:{const p=add(K_DOT,x,y,bx*.2,by*.2,.7,1.8,.4,7,Math.random()<.5?'#7fdcff':'#ffffff');p.al=.9;if(Math.random()<.3){const q=add(K_FLASH,x,y,bx*.2,by*.2,.5,2.4,.8,12,'#7fdcff');q.al=.7}break}
  }}
let skyC=null,skyK='',Q=1;   /* Q: 1 = high quality, 0 = low (budget phones) */
function setQuality(q){Q=q==='low'?0:1;skyK=''}
function skyFill(g,vw,vh,cy,title){const [top,bot]=skyAt(cy);const gr=g.createLinearGradient(0,0,0,vh);
  if(title){gr.addColorStop(0,'#2f6fd0');gr.addColorStop(.38,'#79b9ef');gr.addColorStop(.62,'#ffd6a0');gr.addColorStop(.8,'#ffb877');gr.addColorStop(1,'#ff9f6a')}
  else{const w=sat(1-cy/2600);gr.addColorStop(0,rgb(top));gr.addColorStop(.55,rgb(mixa(top,bot,.62)));gr.addColorStop(1,rgb(mixa(bot,WARM,w*.7)))}
  g.fillStyle=gr;g.fillRect(0,0,vw,vh)}
function sunPos(vw,vh,cy,title){return[vw*(title?.74:.82),vh*(title?(vw<vh?.4:.46):.17),Math.min(vw,vh)*(title?.7:.5)*(1+sat((cy-15000)/15000)*.2)]}
function drawSky(ctx,vw,vh,cy,camx,t,title){
  if(!Q&&!title){/* low quality: one half-res cache holds gradient, stars and milky way; no god rays, no twinkles. Rebuilt per 40 m low down, per 300 m higher up */
    const sa=sat((cy-9000)/7000),cb=cy<3200?Math.round(cy/40)*40:Math.round(cy/300)*300,xb=Math.round(camx/2000)*2000,key='L'+cb+'|'+(sa>0?xb:0)+'|'+vw+'|'+vh+'|'+DPR;
    if(key!==skyK||!skyC){skyK=key;const q=DPR*.5;if(!skyC)skyC=mk(1,1);skyC.width=Math.ceil(vw*q);skyC.height=Math.ceil(vh*q);const g=skyC.getContext('2d');g.setTransform(q,0,0,q,0,0);
      skyFill(g,vw,vh,cb,false);
      if(sa>0){const tile=getStarTile(),S=384,ox=-((xb*.01)%S+S)%S,oy=((cb*.004)%S+S)%S-S;g.globalAlpha=sa;for(let x=ox;x<vw;x+=S)for(let y=oy;y<vh;y+=S)g.drawImage(tile,x,y,S,S);
        const mw=sat((cb-20000)/6000)*sa;if(mw>0){g.globalAlpha=mw;g.drawImage(milky(vw,vh),0,0,vw,vh)}g.globalAlpha=1}}
    ctx.drawImage(skyC,0,0,vw,vh);
    const [sx,sy,sz]=sunPos(vw,vh,cy,false);blit(ctx,sunSpr(),sx,sy,sz/240);return;
  }
  const ra=title?.55:sat(1-cy/3200)*.09;
  if(ra>.01){/* low altitude: sky gradient + god rays baked into a half-res cache (rebuilt per 40 m) */
    const key=(title?'T':Math.round(cy/40))+'|'+vw+'|'+vh+'|'+DPR;
    if(key!==skyK||!skyC){skyK=key;const q=DPR*.5;if(!skyC)skyC=mk(1,1);skyC.width=Math.ceil(vw*q);skyC.height=Math.ceil(vh*q);const g=skyC.getContext('2d');g.setTransform(q,0,0,q,0,0);
      skyFill(g,vw,vh,cy,title);const [sx,sy,sz]=sunPos(vw,vh,cy,title);g.globalCompositeOperation='lighter';g.globalAlpha=ra;g.save();g.translate(sx,sy);const k=Math.hypot(vw,vh)*1.1/512;g.scale(k,k);g.drawImage(raysSpr().c,-258,-258);g.restore();
      if(title){g.globalAlpha=.6;g.save();g.translate(sx,sy);const k2=sz*1.5/64;g.scale(k2,k2);const gs=glowSpr('rgba(255,170,90,1)');g.drawImage(gs.c,-64-2/gs.b,-64-2/gs.b,gs.c.width/gs.b,gs.c.height/gs.b);g.restore()}
      g.globalAlpha=1;g.globalCompositeOperation='source-over'}
    ctx.drawImage(skyC,0,0,vw,vh);
  }else skyFill(ctx,vw,vh,cy,false);
  /* stars */
  const sa=title?0:sat((cy-9000)/7000);
  if(sa>0){const tile=getStarTile(),S=384,ox=-((camx*.01)%S+S)%S,oy=((cy*.004)%S+S)%S-S;ctx.globalAlpha=sa;
    for(let x=ox;x<vw;x+=S)for(let y=oy;y<vh;y+=S)ctx.drawImage(tile,x,y,S,S);
    const mw=sat((cy-20000)/6000)*sa;if(mw>0){ctx.globalAlpha=mw;ctx.drawImage(milky(vw,vh),0,0,vw,vh)}
    ctx.fillStyle='#fff';for(const b of BRIGHT){const a=sa*(.55+.45*Math.sin(t*2.2+b[2]));if(a<.05)continue;ctx.globalAlpha=a;const x=b[0]*vw,y=b[1]*vh,r=b[3];ctx.fillRect(x-r*2,y-.5,r*4,1);ctx.fillRect(x-.5,y-r*2,1,r*4);ctx.fillRect(x-r*.6,y-r*.6,r*1.2,r*1.2)}
    ctx.globalAlpha=1}
  /* sun */
  const [sx,sy,sz]=sunPos(vw,vh,cy,title);
  blit(ctx,sunSpr(),sx,sy,sz/240);
}
const WARM=hx('#ffe3b8');
function raysSpr(){return spr('rays',1,-256,-256,512,512,g=>{const R=rngF(3);for(let i=0;i<16;i++){const a=i/16*TAU+R()*.2,w=.05+R()*.08,L=180+R()*76;
  const gr=g.createRadialGradient(0,0,10,0,0,L);gr.addColorStop(0,'rgba(255,245,215,.55)');gr.addColorStop(1,'rgba(255,245,215,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.arc(0,0,L,a-w,a+w);g.closePath();g.fill()}},512)}
let earthC=null,earthK='';
function drawEarth(ctx,vw,vh,cy,camx){
  let f=sat((cy-12000)/18000);if(f<=0)return;f=Math.round(f*60)/60;
  const H=Math.min(vh,vw*1.15)*(.03+.24*f),R=vw*(6-4.85*f)+Math.min(vh,vw)*.25,top=Math.floor(vh-H-vh*.13),hh=Math.ceil(vh-top);
  const key=vw+'|'+vh+'|'+f+'|'+DPR;
  if(key!==earthK||!earthC){earthK=key;if(!earthC)earthC=mk(1,1);earthC.width=Math.ceil(vw*DPR);earthC.height=Math.ceil(hh*DPR);
    const g=earthC.getContext('2d');g.setTransform(DPR,0,0,DPR,0,-top*DPR);const cx=vw/2,ccy=vh-H+R,a3=Math.min(1,f*3);
    const glow=g.createRadialGradient(cx,ccy,R,cx,ccy,R+vh*.12);glow.addColorStop(0,`rgba(120,200,255,${.75*a3})`);glow.addColorStop(.25,`rgba(70,140,255,${.35*a3})`);glow.addColorStop(1,'rgba(40,80,200,0)');
    g.fillStyle=glow;g.fillRect(0,top,vw,hh);
    g.save();g.beginPath();g.arc(cx,ccy,R,0,TAU);g.clip();
    const eg=g.createLinearGradient(0,vh-H,0,vh);eg.addColorStop(0,'#5fb0ff');eg.addColorStop(.12,'#2a6fd0');eg.addColorStop(1,'#0c2a66');g.fillStyle=eg;g.fillRect(0,vh-H,vw,H);
    const ks=cl(vw/900,.5,1.2);g.save();g.translate(0,vh);g.scale(ks,1);g.fillStyle='#3f9a5a';for(let k=0;k*600*ks<vw+600;k++){const bx=-140+k*600;g.beginPath();ell(g,bx+120,-H*.45,140,H*.2);ell(g,bx+200,-H*.6,70,H*.14);ell(g,bx+60,-H*.3,60,H*.16);ell(g,bx+380,-H*.25,90,H*.14);ell(g,bx+430,-H*.4,40,H*.1);g.fill()}g.restore();
    g.save();g.translate(0,vh);g.scale(ks,1);g.fillStyle='rgba(255,255,255,.72)';for(let k=0;k*420*ks<vw+420;k++){const bx=-90+k*420;g.beginPath();ell(g,bx+60,-H*.72,110,H*.05);ell(g,bx+100,-H*.66,60,H*.04);ell(g,bx+260,-H*.5,80,H*.045);ell(g,bx+330,-H*.84,60,H*.035);ell(g,bx+180,-H*.2,90,H*.05);g.fill()}g.restore();
    const limb=g.createRadialGradient(cx,ccy,R*.97,cx,ccy,R);limb.addColorStop(0,'rgba(140,210,255,0)');limb.addColorStop(1,'rgba(170,225,255,.55)');g.fillStyle=limb;g.fillRect(0,vh-H,vw,H);
    const sh2=g.createLinearGradient(0,0,vw,0);sh2.addColorStop(0,'rgba(0,10,40,.35)');sh2.addColorStop(.5,'rgba(0,10,40,0)');g.fillStyle=sh2;g.fillRect(0,vh-H,vw,H);
    g.restore();g.lineWidth=2;g.strokeStyle='rgba(200,240,255,.95)';g.beginPath();g.arc(cx,ccy,R,PI,TAU);g.stroke()}
  ctx.drawImage(earthC,0,top,vw,hh);
}
let seaC=null,hazeC=null;
function seaGrad(){if(seaC)return seaC;seaC=mk(1,64);const g=seaC.getContext('2d'),gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'#bfe3f2');gr.addColorStop(.15,'#86c2e4');gr.addColorStop(1,'#4f98cf');g.fillStyle=gr;g.fillRect(0,0,1,64);return seaC}
function hazeGrad(){if(hazeC)return hazeC;hazeC=mk(1,64);const g=hazeC.getContext('2d'),gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(235,244,252,0)');gr.addColorStop(1,'rgba(235,244,252,.75)');g.fillStyle=gr;g.fillRect(0,0,1,64);return hazeC}
const MTK=['mtn0','mtn1','mtn2'];
function mtnSpr(v){return spr(MTK[v],DPR*1.5,-130,-102,260,104,g=>{const R=rngF(v*7+2),pk=[[0,-100]];
  const ridgeL=[[-125,0],[-80,-38-R()*10],[-55,-52-R()*12],[-22,-80-R()*8],[0,-100]],ridgeR=[[0,-100],[24,-78-R()*10],[46,-60],[70,-44-R()*10],[100,-22],[125,0]];
  if(v===2){ridgeL[2][1]=-70;ridgeR[2][1]=-82;ridgeR[1][1]=-92}
  const all=ridgeL.concat(ridgeR.slice(1));
  g.fillStyle='#9fb5d6';g.beginPath();g.moveTo(-125,2);for(const p of all)g.lineTo(p[0],p[1]);g.lineTo(125,2);g.closePath();g.fill();
  g.fillStyle='#b9cbe6';g.beginPath();g.moveTo(0,-100);for(const p of ridgeR.slice(1))g.lineTo(p[0],p[1]);g.lineTo(125,2);g.lineTo(18,2);g.lineTo(6,-40);g.closePath();g.fill();
  g.fillStyle='#f6f9ff';g.beginPath();g.moveTo(-22,-80);g.lineTo(0,-100);g.lineTo(24,-78);g.lineTo(16,-70);g.lineTo(8,-76);g.lineTo(0,-66);g.lineTo(-8,-74);g.lineTo(-16,-68);g.closePath();g.fill();
  g.fillStyle='#d4e0f2';g.beginPath();g.moveTo(-22,-80);g.lineTo(0,-100);g.lineTo(0,-66);g.lineTo(-8,-74);g.lineTo(-16,-68);g.closePath();g.fill()},512)}
function hillY(X,a,f1,f2,ph){return a*(.55+.28*Math.sin(X*f1+ph)+.17*Math.sin(X*f2+ph*2))}
function drawParallax(ctx,vw,vh,cam,cx,cy,t){
  const sc=cam.sc;if(cam.y*sc>vh*2.2)return;
  const psc=Math.sqrt(sc)*.95;
  /* distant clouds */
  for(let k=0;k<7;k++){const pf=.06,ww=(70+hs(k,3)*90)*Math.min(1.6,vw/700+.5),bx=(((hs(k,1)*1.6-.3)*vw+t*4-cam.x*pf*psc)%(vw+ww*2)+vw+ww*2)%(vw+ww*2)-ww,by=cy+cam.y*sc*.1-vh*(.18+hs(k,2)*.3)-(cy-vh/2);if(by<-80||by>vh)continue;drawCloud(ctx,k%6,bx,by,ww,.85)}
  /* distant sea + mountains (atmospheric perspective) */
  const hz=cy+cam.y*sc*.12;
  if(hz<vh){ctx.drawImage(seaGrad(),0,hz,vw,vh-hz+2);ctx.fillStyle='rgba(255,255,255,.55)';const T=t*.6;for(let k=0;k<14;k++){const gx=((hs(k,31)*vw+T*8*(k%3+1))%vw),gy2=hz+3+hs(k,32)*Math.min(40,vh-hz)*.9,a=.5+.5*Math.sin(t*2+k);if(a>.4)ctx.fillRect(gx,gy2,6+hs(k,33)*14,1.4)}
    const msc=Math.min(vw,vh)/300,X0m=(-cx)/msc+cam.x*.02,X1m=(vw-cx)/msc+cam.x*.02;
    for(let c=Math.floor(X0m/150)-1;c<=X1m/150+1;c++){if(hs(c,41)<.25)continue;const Xm=c*150+hs(c,42)*70,hgt=(36+hs(c,43)*40)*msc,mx=cx+(Xm-cam.x*.02)*msc;blit(ctx,mtnSpr(c&3?(c&1):2),mx,hz+1,hgt/100)}
    ctx.drawImage(hazeGrad(),0,hz-60*psc,vw,60*psc+1)}
  const layer=(pf,amp,f1,f2,ph,col,line)=>{const base=cy+cam.y*sc*pf;if(base-amp*psc>vh)return base;ctx.beginPath();ctx.moveTo(-4,vh+4);
    for(let x=-4;x<=vw+12;x+=12){const X2=(x-cx)/psc+cam.x*pf;ctx.lineTo(x,base-hillY(X2,amp,f1,f2,ph)*psc)}ctx.lineTo(vw+12,vh+4);ctx.closePath();ctx.fillStyle=col;ctx.fill();if(line){ctx.lineWidth=2;ctx.strokeStyle=line;ctx.stroke()}return base};
  const b1=layer(.18,36,.012,.031,1.3,'#a6cfe2',null);
  ctx.globalAlpha=.6;ctx.drawImage(hazeGrad(),0,b1-30*psc,vw,30*psc+1);ctx.globalAlpha=1;
  layer(.3,28,.02,.05,4.1,'#a3d2b6',null);
  const b3=layer(.45,22,.03,.07,2.2,'#8ccb76','rgba(79,158,62,.45)');
  /* tree dots on near hills */
  const X0=(-cx)/psc+cam.x*.45,X1=(vw-cx)/psc+cam.x*.45;ctx.fillStyle='#6aae5a';ctx.beginPath();
  for(let c=Math.floor(X0/9);c<=X1/9;c++){if(hs(c,9)<.5)continue;const X2=c*9+hs(c,4)*6,x=cx+(X2-cam.x*.45)*psc,y=b3-hillY(X2,22,.03,.07,2.2)*psc,r=(2.2+hs(c,5)*1.4)*psc;cir(ctx,x,y+r*.15,r)}ctx.fill();
  /* farmland strips between hills and ground */
  const gy=cy+cam.y*sc;
  if(gy-b3>2){const N=6;for(let k=0;k<N;k++){const pa=.45+.55*k/N,pb=.45+.55*(k+1)/N,ya=cy+cam.y*sc*pa,yb=Math.min(vh,cy+cam.y*sc*pb);if(ya>vh)break;if(yb<=ya)continue;
      const psk=psc*(1+k*.35),cs=60;const X0b=(-cx)/psk+cam.x*pa,X1b=(vw-cx)/psk+cam.x*pa;
      for(let c=Math.floor(X0b/cs);c<=X1b/cs;c++){const h=hs(c,k,17),col=h<.3?'#a5d98a':h<.5?'#e6dca0':h<.7?'#94cf7e':h<.85?'#b8e29a':'#d3c79c';ctx.fillStyle=col;const x0=cx+(c*cs-cam.x*pa)*psk,x1=cx+((c+1)*cs-cam.x*pa)*psk;ctx.fillRect(x0,ya,x1-x0+1,yb-ya+1)}
      ctx.fillStyle='rgba(60,120,40,.18)';ctx.fillRect(0,ya,vw,1.5)}}
}
/* ---- depth ground (prototype, on unless #flat): the field below the flight line is a plane seen in perspective.
   A point x metres along, v px below the flight line, sits at screen x = cx + (x - cam.x) * sc * m, with m = 1 + v/P,
   so crop rows fan out toward the camera and nearer things sweep past faster. Gameplay stays 2D on the flight line. ---- */
let DEPTH=1;
function drawGroundDepth(ctx,vw,vh,cam,X,Y,t){
  const sc=cam.sc,gy=Y(0),H=vh-gy+12;if(H<=0)return;
  const P=cl(sc*10,70,170),mB=1+H/P,cx=X(cam.x),SX=(x,m)=>cx+(x-cam.x)*sc*m,yOf=m=>gy+(m-1)*P;
  const xa=cam.x-(vw/2+30)/sc,xb=cam.x+(vw/2+30)/sc,B=3;
  /* crop strips running toward the camera; a field is 6 strips of one crop */
  const CR=[['#5cb847','#67c44f'],['#e3bd4a','#efcd63'],['#4aa842','#3f9a3a'],['#8fd25e','#9ddc6a']];
  for(let n=Math.floor(xa/B);n<=xb/B;n++){const f=Math.floor(n/6),h=hs(f,91),c=CR[h<.4?0:h<.62?1:h<.82?2:3][n&1];
    const a=n*B,b=a+B;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(SX(a,1),gy);ctx.lineTo(SX(b,1)+.6,gy);ctx.lineTo(SX(b,mB)+.6,gy+H);ctx.lineTo(SX(a,mB),gy+H);ctx.closePath();ctx.fill()}
  /* field edges */
  ctx.strokeStyle='rgba(40,70,30,.35)';ctx.lineWidth=1.5;ctx.beginPath();
  for(let f=Math.floor(xa/(B*6));f<=xb/(B*6);f++){const a=f*B*6;ctx.moveTo(SX(a,1),gy);ctx.lineTo(SX(a,mB),gy+H)}ctx.stroke();
  /* soft shade toward the horizon line so the far edge recedes */
  const g=ctx.createLinearGradient(0,gy,0,gy+Math.min(H,P*1.2));g.addColorStop(0,'rgba(255,255,230,.35)');g.addColorStop(1,'rgba(255,255,230,0)');ctx.fillStyle=g;ctx.fillRect(-10,gy,vw+20,Math.min(H,P*1.2));
  /* rows of things at set depths: flowers, a fence, tall grass in front */
  const row=(m,step,seed,fn)=>{const y=yOf(m);if(y>vh+40)return;const w=(vw/2+40)/(sc*m);for(let k=Math.floor((cam.x-w)/step);k<=(cam.x+w)/step;k++){const h=hs(k,seed);fn(SX(k*step+h*step*.7,m),y,h,k)}};
  const nf=Q?7:4;
  for(let r=0;r<nf;r++){const m=1+(r+.5)/nf*Math.min(mB-1,3.2),fr=Math.max(1.4,Math.min(7,sc*.22*m));
    row(m,2.4,121+r,(x,y,h)=>{if(h<.45||x<-10||x>vw+10)return;ctx.fillStyle=h<.7?'#ff8fb0':h<.86?'#fff6d8':'#ffffff';ctx.beginPath();ctx.arc(x,y,fr,0,TAU);ctx.fill();ctx.fillStyle='#ffcf33';ctx.beginPath();ctx.arc(x,y,fr*.42,0,TAU);ctx.fill()})}
  {const m=1.45,y=yOf(m),u=sc*m;if(y<vh+20){const hgt=1.1*u,w=(vw/2+40)/(sc*m);
    ctx.fillStyle='#c98f55';ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1,u*.06);
    const k0=Math.floor((cam.x-w)/4),k1=(cam.x+w)/4;ctx.beginPath();ctx.rect(SX(k0*4,m),y-hgt*.78,SX(k1*4+4,m)-SX(k0*4,m),hgt*.12);ctx.rect(SX(k0*4,m),y-hgt*.42,SX(k1*4+4,m)-SX(k0*4,m),hgt*.12);ctx.fill();ctx.stroke();
    for(let k=k0;k<=k1;k++){const x=SX(k*4,m);ctx.beginPath();ctx.rect(x-u*.09,y-hgt,u*.18,hgt);ctx.fill();ctx.stroke()}}}
  if(Q){const m=Math.max(1.2,mB-.35),u=sc*m;row(m,1.6,131,(x,y,h)=>{if(h<.35)return;const b=(.5+h*.6)*u;ctx.fillStyle=h<.6?'#3f9a3a':'#4fa93c';ctx.beginPath();ctx.moveTo(x-b*.5,y+4);ctx.lineTo(x-b*.2,y-b);ctx.lineTo(x,y+4);ctx.lineTo(x+b*.25,y-b*.85);ctx.lineTo(x+b*.5,y+4);ctx.fill()})}
  /* grass edge on the flight line */
  const gh=Math.max(1.4*sc,9);ctx.fillStyle='#6fd152';ctx.fillRect(-10,gy,vw+20,Math.max(3,gh*.35));ctx.fillStyle='#9be872';ctx.fillRect(-10,gy,vw+20,Math.max(1.5,gh*.12));
  ctx.fillStyle=INK;ctx.fillRect(-10,gy-1,vw+20,2.2);
}
function drawGround(ctx,vw,vh,cam,X,Y,x0,x1,t){
  const sc=cam.sc,gy=Y(0);if(gy>vh+20)return false;
  if(DEPTH){drawGroundDepth(ctx,vw,vh,cam,X,Y,t);if(sc>3.5){ctx.fillStyle='#4fa93c';ctx.beginPath();for(let c=Math.floor(x0/2.4);c<=x1/2.4;c++){if(hs(c,31)<.45)continue;const x=X(c*2.4+hs(c,32)*1.6),h=Math.max(4,.7*sc);ctx.moveTo(x-h*.5,gy+1);ctx.lineTo(x-h*.25,gy-h);ctx.lineTo(x,gy+1);ctx.lineTo(x+h*.3,gy-h*.8);ctx.lineTo(x+h*.5,gy+1)}ctx.fill()}return true}
  const gh=Math.max(1.4*sc,9);
  /* meadow, like the title farm: bright grass edge, deeper greens below, scattered flowers */
  ctx.fillStyle='#4f9e3e';ctx.fillRect(-10,gy,vw+20,vh-gy+10);
  ctx.fillStyle='#5cb847';ctx.fillRect(-10,gy,vw+20,Math.max(gh*2.6,(vh-gy)*.45));
  ctx.fillStyle='#6fd152';ctx.fillRect(-10,gy,vw+20,gh*.9);
  ctx.fillStyle='#9be872';ctx.fillRect(-10,gy,vw+20,Math.max(1.5,gh*.16));
  ctx.fillStyle=INK;ctx.fillRect(-10,gy-1,vw+20,2.2);
  /* flowers (world-anchored so they scroll with the ground) */
  const fr=Math.max(1.6,Math.min(5,sc*.28)),dep=Math.max(14,vh-gy-4);
  for(let c=Math.floor(x0/2.6);c<=x1/2.6;c++){const h=hs(c,21);if(h<.3)continue;const x=X(c*2.6+h*2),y=gy+gh*.6+Math.pow(hs(c,22),1.6)*dep*.85;
    ctx.fillStyle=h<.6?'#ff8fb0':h<.8?'#fff6d8':'#ffffff';ctx.beginPath();ctx.arc(x,y,fr,0,TAU);ctx.fill();ctx.fillStyle='#ffcf33';ctx.beginPath();ctx.arc(x,y,fr*.42,0,TAU);ctx.fill()}
  /* grass tufts on the edge */
  if(sc>3.5){ctx.fillStyle='#4fa93c';ctx.beginPath();for(let c=Math.floor(x0/2.4);c<=x1/2.4;c++){if(hs(c,31)<.45)continue;const x=X(c*2.4+hs(c,32)*1.6),h=Math.max(4,.7*sc);ctx.moveTo(x-h*.5,gy+1);ctx.lineTo(x-h*.25,gy-h);ctx.lineTo(x,gy+1);ctx.lineTo(x+h*.3,gy-h*.8);ctx.lineTo(x+h*.5,gy+1)}ctx.fill()}
  return true;
}
function drawDecor(ctx,cam,X,Y,x0,x1,t){
  const sc=cam.sc,gy=Y(0);
  /* farm */
  if(x1>-275&&x0<-30){
    deco(ctx,'wind',X(-250),gy,sc);windWheel(ctx,X(-250),Y(14.2),sc,t);
    deco(ctx,'tree',X(-268),gy,sc);deco(ctx,'pine',X(-232),gy,sc);
    deco(ctx,'silo',X(-196),gy,sc);deco(ctx,'barn',X(-170),gy,sc);deco(ctx,'tree2',X(-142),gy,sc);
    for(let x=-262;x<-44;x+=12)if(x<-200||x>-150)deco(ctx,'fence',X(x),gy,sc);
    deco(ctx,'hay',X(-128),gy,sc);deco(ctx,'coop',X(-100),gy,sc);
    ctx.fillStyle='#7a5230';ctx.beginPath();ctx.ellipse(X(-90),gy+Math.max(1,sc*.15),Math.max(6,sc*7),Math.max(1.5,sc*.9),0,0,TAU);ctx.fill();ctx.fillStyle='rgba(255,255,255,.25)';ctx.beginPath();ctx.ellipse(X(-91.5),gy,Math.max(2,sc*2.5),Math.max(.5,sc*.25),0,0,TAU);ctx.fill();
    for(let k=0;k<3;k++)tinyPig(ctx,X(-94+k*3.6+Math.sin(t*.4+k)*.8),gy,Math.max(1.6,sc*.9),t,k*2.1);
    deco(ctx,'hay',X(-70),gy,sc,-1);deco(ctx,'tree',X(-52),gy,sc);
  }
  /* procedural countryside (kept clear around the Act 1 landmarks) */
  const C=45;
  for(let c=Math.floor((x0-20)/C);c<=(x1+20)/C;c++){const x=c*C+hs(c,41)*20;if(x>-290&&x<70)continue;if(LMK.some(l=>Math.abs(x-l.x)<LMW[l.i]))continue;const h=hs(c,42);
    if(h<.3)continue;const k=h<.5?'tree':h<.58?'tree2':h<.64?'pine':h<.72?'fence':h<.8?'hay':h<.86?'pond':h<.93?'farm':'wind';
    if(k==='farm'){deco(ctx,'silo',X(x-14),gy,sc);deco(ctx,'barn',X(x),gy,sc);for(let f=0;f<3;f++)deco(ctx,'fence',X(x+17+f*12),gy,sc);deco(ctx,'hay',X(x+22),gy,sc);continue}
    deco(ctx,k,X(x),gy,sc,hs(c,43)<.5?-1:0);if(k==='wind')windWheel(ctx,X(x),Y(14.2),sc,t+c);if(k==='fence')deco(ctx,'fence',X(x+12),gy,sc);if(k==='tree'&&hs(c,44)<.5)deco(ctx,'tree2',X(x+9),gy,sc)}
  for(const l of LMK)if(l.x>x0-LMW[l.i]-30&&l.x<x1+LMW[l.i]+30)drawLandmark(ctx,l,X,Y,gy,sc,t);
}
/* ---- Act 1 landmarks: drawn at their real distance from the pad (setLandmarks) ---- */
let LMK=[],WALL={knock:0,broken:false};const LMW=[48,60,30,46,56,24];
function lmSign(ctx,x,gy,u,name){const h=6*u,w=Math.max(60,name.length*Math.max(6,u*.95)+14),fs=Math.max(10,Math.min(16,u*1.3));
  ctx.fillStyle='#7a4d2a';ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1.5,u*.25);ctx.fillRect(x-u*.3,gy-h,u*.6,h);ctx.strokeRect(x-u*.3,gy-h,u*.6,h);
  ctx.fillStyle='#fff3c4';ctx.beginPath();rr(ctx,x-w/2,gy-h-fs*1.9,w,fs*1.8,fs*.4);ctx.fill();ctx.stroke();
  ctx.fillStyle=INK;ctx.font=`900 ${fs|0}px "Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,x,gy-h-fs*1.0)}
function drawLandmark(ctx,l,X,Y,gy,u,t){const x=X(l.x),lw=Math.max(1.4,u*.22);ctx.lineWidth=lw;ctx.strokeStyle=INK;ctx.lineJoin='round';
  switch(l.i){
    case 0:{/* duck pond: weeping willow, dock, duck house, lily pads */const w=40*u,px=x+4*u;
      /* willow behind the pond: the silhouette you see from far away */
      const wx=x-15*u,wt=gy-11*u;ctx.fillStyle='#7a5230';ctx.beginPath();ctx.moveTo(wx-1.1*u,gy);ctx.quadraticCurveTo(wx-.4*u,gy-6*u,wx-.6*u,wt);ctx.lineTo(wx+.6*u,wt);ctx.quadraticCurveTo(wx+.5*u,gy-6*u,wx+1.2*u,gy);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#5f9e3c';ctx.beginPath();ctx.ellipse(wx,wt,8.5*u,5.2*u,0,PI,TAU);ctx.lineTo(wx+8.5*u,wt+1.2*u);ctx.lineTo(wx-8.5*u,wt+1.2*u);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='#7fc04e';ctx.lineWidth=Math.max(1.2,u*.55);ctx.lineCap='round';for(let k=-8;k<=8;k++){const sx=wx+k*1.05*u,sw=Math.sin(t*1.3+k*.6)*u*.35,len=(6.5+hs(k,77)*3.5)*u;ctx.beginPath();ctx.moveTo(sx,wt);ctx.quadraticCurveTo(sx+sw,wt+len*.6,sx+sw*1.6,wt+len);ctx.stroke()}
      ctx.strokeStyle=INK;ctx.lineWidth=lw;
      /* pond */
      ctx.fillStyle='#4fa3e0';ctx.beginPath();ctx.ellipse(px,gy+u*.6,w/2,u*2.4,0,0,TAU);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(px-w*.3,gy+u*.1,w*.18,u*.35);ctx.fillRect(px+w*.1,gy+u*.9,w*.12,u*.3);
      ctx.fillStyle='#5fd36b';for(const lp of[-.3,-.05,.28]){ctx.beginPath();ctx.ellipse(px+lp*w,gy+u*.5,u*1.1,u*.35,0,.3,TAU-.3);ctx.lineTo(px+lp*w,gy+u*.5);ctx.closePath();ctx.fill();ctx.stroke()}
      /* dock */
      ctx.fillStyle='#a86a32';ctx.beginPath();ctx.rect(px+w*.22,gy-u*1.1,w*.3,u*.7);ctx.fill();ctx.stroke();for(const dx of[.25,.38,.5]){ctx.beginPath();ctx.rect(px+w*dx,gy-u*.4,u*.5,u*1.4);ctx.fill();ctx.stroke()}
      /* duck house on a post */
      const hx=px-w*.12,hb=gy-u*.2;ctx.fillStyle='#7a4d2a';ctx.beginPath();ctx.rect(hx-u*.25,hb-2.4*u,u*.5,2.4*u);ctx.fill();ctx.stroke();ctx.fillStyle='#e8343f';ctx.beginPath();ctx.rect(hx-1.6*u,hb-4.2*u,3.2*u,1.9*u);ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff6d8';ctx.beginPath();ctx.moveTo(hx-2.1*u,hb-4.1*u);ctx.lineTo(hx,hb-5.8*u);ctx.lineTo(hx+2.1*u,hb-4.1*u);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=INK;ctx.beginPath();ctx.arc(hx,hb-3.3*u,u*.5,0,TAU);ctx.fill();
      /* reeds */
      for(const r of[-.5,-.45,.47,.53]){ctx.strokeStyle='#3f7d32';ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(px+r*w,gy);ctx.lineTo(px+r*w+u*.3,gy-u*3.2);ctx.stroke();ctx.fillStyle='#7a4d2a';ctx.fillRect(px+r*w,gy-u*3.6,u*.5,u*1.2)}
      ctx.strokeStyle=INK;
      for(let k=0;k<3;k++){const dx=px+(-8+k*7+Math.sin(t*.6+k)*1.5)*u,dy=gy-u*.1,bob=Math.sin(t*2+k)*u*.12;ctx.lineWidth=lw*.8;
        ctx.fillStyle=k?'#ffffff':'#ffd23f';ctx.beginPath();ctx.ellipse(dx,dy-u*.6+bob,u*1.2,u*.6,0,0,TAU);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(dx+u*.9,dy-u*1.4+bob,u*.45,0,TAU);ctx.fill();ctx.stroke();ctx.fillStyle='#ff8f1f';ctx.beginPath();ctx.moveTo(dx+u*1.3,dy-u*1.45+bob);ctx.lineTo(dx+u*1.85,dy-u*1.3+bob);ctx.lineTo(dx+u*1.3,dy-u*1.2+bob);ctx.fill()}
      break}
    case 1:{/* cornfield: a red barn behind a tall wall of corn, and a big scarecrow */
      deco(ctx,'barn',X(l.x+22),gy,u);deco(ctx,'silo',X(l.x+38),gy,u);
      for(const row of[0,1]){const hgt=row?6.2:7.6,col=row?'#5c9a2a':'#4d8a24',lf=row?'#7cbb3c':'#6aa831';
        for(let k=-24;k<=24;k++){const cx2=x+(k+row*.5)*1.05*u,sw=Math.sin(t*1.3+k*.5+row)*u*.3,h=(hgt+hs(k,71+row)*1.3)*u;
          ctx.strokeStyle=col;ctx.lineWidth=Math.max(1.4,u*.42);ctx.beginPath();ctx.moveTo(cx2,gy);ctx.quadraticCurveTo(cx2,gy-h*.6,cx2+sw,gy-h);ctx.stroke();
          ctx.fillStyle=lf;ctx.beginPath();ctx.moveTo(cx2,gy-h*.45);ctx.quadraticCurveTo(cx2+u*1.4,gy-h*.62,cx2+u*1.9+sw,gy-h*.42);ctx.quadraticCurveTo(cx2+u*1,gy-h*.48,cx2,gy-h*.4);ctx.fill();
          ctx.beginPath();ctx.moveTo(cx2,gy-h*.62);ctx.quadraticCurveTo(cx2-u*1.3,gy-h*.78,cx2-u*1.8+sw,gy-h*.6);ctx.quadraticCurveTo(cx2-u*.9,gy-h*.66,cx2,gy-h*.56);ctx.fill();
          if(!row){ctx.fillStyle='#f2c14e';ctx.strokeStyle=INK;ctx.lineWidth=lw*.5;ctx.beginPath();ctx.ellipse(cx2+u*.35+sw*.7,gy-h*.7,u*.32,u*.85,.25,0,TAU);ctx.fill();ctx.stroke()}
          ctx.strokeStyle='#d9b24a';ctx.lineWidth=Math.max(1,u*.22);ctx.beginPath();ctx.moveTo(cx2+sw,gy-h);ctx.lineTo(cx2+sw-u*.5,gy-h-u*.9);ctx.moveTo(cx2+sw,gy-h);ctx.lineTo(cx2+sw+u*.5,gy-h-u*.9);ctx.stroke()}}
      ctx.save();ctx.translate(x+4*u,gy);ctx.scale(1.6,1.6);const u2=u;ctx.strokeStyle=INK;ctx.lineWidth=lw/1.6;ctx.fillStyle='#7a4d2a';ctx.fillRect(-u2*.3,-8*u2,u2*.6,8*u2);ctx.fillRect(-3*u2,-6.4*u2,6*u2,u2*.5);
      ctx.fillStyle='#3d9bff';ctx.beginPath();ctx.rect(-1.6*u2,-6.6*u2,3.2*u2,3*u2);ctx.fill();ctx.stroke();ctx.fillStyle='#e8343f';ctx.fillRect(-1.6*u2,-4.6*u2,3.2*u2,u2*.5);ctx.fillStyle='#f5deb3';ctx.beginPath();ctx.arc(0,-7.6*u2,u2*1.1,0,TAU);ctx.fill();ctx.stroke();
      ctx.translate(0,-8.4*u2);ctx.rotate(Math.sin(t*1.8)*.25);ctx.fillStyle='#a86a32';ctx.beginPath();ctx.ellipse(0,0,u2*1.8,u2*.35,0,0,TAU);ctx.fill();ctx.stroke();ctx.fillRect(-u2*.8,-u2*1.2,u2*1.6,u2*1.2);ctx.strokeRect(-u2*.8,-u2*1.2,u2*1.6,u2*1.2);ctx.restore();break}
    case 2:{/* old windmill */const h=18*u;ctx.fillStyle='#e9dcc2';ctx.beginPath();ctx.moveTo(x-4*u,gy);ctx.lineTo(x-2.4*u,gy-h);ctx.lineTo(x+2.4*u,gy-h);ctx.lineTo(x+4*u,gy);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#b8412c';ctx.beginPath();ctx.moveTo(x-3.2*u,gy-h);ctx.lineTo(x,gy-h-3.4*u);ctx.lineTo(x+3.2*u,gy-h);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#7a4d2a';ctx.beginPath();rr(ctx,x-1*u,gy-3.2*u,2*u,3.2*u,u*.8);ctx.fill();ctx.stroke();ctx.fillStyle='#9fd8ff';ctx.beginPath();ctx.arc(x,gy-h*.6,u*.9,0,TAU);ctx.fill();ctx.stroke();
      const hy=gy-h+u*.4,a0=t*.9;for(let k=0;k<4;k++){const a=a0+k*PI/2,c=Math.cos(a),s2=Math.sin(a);ctx.save();ctx.translate(x,hy);ctx.rotate(a);ctx.fillStyle='#fff6d8';ctx.beginPath();ctx.rect(u*1.2,-u*1.1,u*10,u*2.2);ctx.fill();ctx.stroke();
        ctx.strokeStyle='#a89a7c';ctx.lineWidth=lw*.5;for(let j=1;j<5;j++){ctx.beginPath();ctx.moveTo(u*(1.2+j*2),-u*1.1);ctx.lineTo(u*(1.2+j*2),u*1.1);ctx.stroke()}ctx.strokeStyle=INK;ctx.lineWidth=lw;ctx.restore()}
      ctx.fillStyle='#5d6672';ctx.beginPath();ctx.arc(x,hy,u*.8,0,TAU);ctx.fill();ctx.stroke();break}
    case 3:{/* river + bridge */const w=40*u,d=Math.max(9,1.4*u)*2.4;ctx.fillStyle='#3f8fd6';ctx.fillRect(x-w/2,gy-u*.2,w,d);ctx.fillStyle='rgba(255,255,255,.55)';for(let k=0;k<5;k++){const ox=((t*14*u+k*w/5)%w)-w/2;ctx.fillRect(x+ox,gy+d*.35,u*3,Math.max(1.5,u*.3))}
      ctx.strokeStyle=INK;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x-w/2,gy);ctx.lineTo(x-w/2,gy+d);ctx.moveTo(x+w/2,gy);ctx.lineTo(x+w/2,gy+d);ctx.stroke();
      ctx.fillStyle='#a86a32';ctx.beginPath();ctx.moveTo(x-w*.42,gy);ctx.quadraticCurveTo(x,gy-7*u,x+w*.42,gy);ctx.lineTo(x+w*.42,gy-u*1.2);ctx.quadraticCurveTo(x,gy-8.2*u,x-w*.42,gy-u*1.2);ctx.closePath();ctx.fill();ctx.stroke();
      for(let k=-3;k<=3;k++){const bx=x+k*w*.1,by=gy-(7*u)*(1-(k/4.2)**2)*.72;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx,by-2.2*u);ctx.stroke()}
      ctx.beginPath();for(let k=-3;k<=3;k++){const bx=x+k*w*.1,by=gy-(7*u)*(1-(k/4.2)**2)*.72-2.2*u;k===-3?ctx.moveTo(bx,by):ctx.lineTo(bx,by)}ctx.stroke();break}
    case 4:{/* county fair: Ferris wheel, tents, bunting */const R=11*u,cxw=x+10*u,cyw=gy-R-2*u;ctx.strokeStyle=INK;ctx.lineWidth=lw;
      ctx.beginPath();ctx.moveTo(cxw-5*u,gy);ctx.lineTo(cxw,cyw);ctx.lineTo(cxw+5*u,gy);ctx.stroke();ctx.strokeStyle='#e8343f';ctx.lineWidth=Math.max(2,u*.5);ctx.beginPath();ctx.arc(cxw,cyw,R,0,TAU);ctx.stroke();
      const a0=t*.35;ctx.lineWidth=Math.max(1,u*.18);ctx.strokeStyle='#5d6672';for(let k=0;k<8;k++){const a=a0+k*PI/4;ctx.beginPath();ctx.moveTo(cxw,cyw);ctx.lineTo(cxw+Math.cos(a)*R,cyw+Math.sin(a)*R);ctx.stroke()}
      for(let k=0;k<8;k++){const a=a0+k*PI/4,px=cxw+Math.cos(a)*R,py=cyw+Math.sin(a)*R;ctx.fillStyle=['#ffd23f','#3d9bff','#5fd36b','#ff6fa8'][k%4];ctx.strokeStyle=INK;ctx.lineWidth=lw*.7;ctx.beginPath();rr(ctx,px-u*1.1,py,u*2.2,u*1.8,u*.5);ctx.fill();ctx.stroke()}
      ctx.fillStyle='#ffd23f';ctx.beginPath();ctx.arc(cxw,cyw,u*.9,0,TAU);ctx.fill();ctx.stroke();
      for(const [tx,tw,c1] of[[-16,12,'#e8343f'],[-3,9,'#3d9bff']]){const bx=x+tx*u,w=tw*u,h=6*u;ctx.fillStyle='#fff';ctx.beginPath();ctx.rect(bx-w/2,gy-h*.6,w,h*.6);ctx.fill();ctx.stroke();ctx.save();ctx.beginPath();ctx.moveTo(bx-w/2-u*.6,gy-h*.6);ctx.lineTo(bx,gy-h*1.3);ctx.lineTo(bx+w/2+u*.6,gy-h*.6);ctx.closePath();ctx.fillStyle='#fff';ctx.fill();ctx.clip();
        ctx.fillStyle=c1;for(let k=-4;k<4;k+=2)ctx.fillRect(bx+k*w/8,gy-h*1.4,w/8,h);ctx.restore();ctx.strokeStyle=INK;ctx.beginPath();ctx.moveTo(bx-w/2-u*.6,gy-h*.6);ctx.lineTo(bx,gy-h*1.3);ctx.lineTo(bx+w/2+u*.6,gy-h*.6);ctx.closePath();ctx.stroke();
        ctx.fillStyle=c1;ctx.beginPath();ctx.moveTo(bx,gy-h*1.3);ctx.lineTo(bx,gy-h*1.3-u*2);ctx.lineTo(bx+u*1.5,gy-h*1.3-u*1.5);ctx.lineTo(bx,gy-h*1.3-u*1.2);ctx.fill();ctx.stroke()}
      break}
    case 5:{/* hay-bale wall: 6 x 6 bales; earlier hits knock bales off; rubble once smashed */const bw=3.4*u,bh=2.5*u,cols=6,rows=6,x0=x-bw*cols/2,lost=Math.round(WALL.knock*14);
      const bale=(bx,by,r)=>{ctx.save();ctx.translate(bx,by);ctx.rotate(r||0);ctx.fillStyle='#e9c46a';ctx.beginPath();rr(ctx,-bw/2,-bh,bw,bh,u*.35);ctx.fill();ctx.stroke();
        ctx.strokeStyle='#c99a3a';ctx.lineWidth=Math.max(1,u*.18);ctx.beginPath();for(let k=1;k<4;k++){ctx.moveTo(-bw/2+k*bw/4,-bh+u*.2);ctx.lineTo(-bw/2+k*bw/4,-u*.2)}ctx.stroke();
        ctx.strokeStyle='#a33a2a';ctx.lineWidth=Math.max(1,u*.25);ctx.beginPath();ctx.moveTo(-bw*.18,-bh);ctx.lineTo(-bw*.18,0);ctx.moveTo(bw*.18,-bh);ctx.lineTo(bw*.18,0);ctx.stroke();ctx.strokeStyle=INK;ctx.lineWidth=lw;ctx.restore()};
      if(WALL.broken){for(let k=0;k<14;k++)bale(x+(hs(k,91)-.4)*40*u,gy-(hs(k,93)<.3?bh:0),(hs(k,92)-.5)*1.4);break}
      let n=0;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){n++;const top=rows*cols-n<lost;if(top)continue;bale(x0+bw*(c+.5)+(r%2?bw*.25:0),gy-r*bh,0)}
      for(let k=0;k<Math.min(lost,12);k++)bale(x+bw*cols*.6+(hs(k,95))*12*u,gy,(hs(k,96)-.5)*1.2);
      ctx.fillStyle='#e8343f';ctx.beginPath();ctx.moveTo(x,gy-rows*bh);ctx.lineTo(x,gy-rows*bh-5*u);ctx.lineTo(x+3*u,gy-rows*bh-4*u);ctx.lineTo(x,gy-rows*bh-3*u);ctx.fill();ctx.stroke();break}
  }
  lmSign(ctx,X(l.x-(LMW[l.i]*.5+4)),gy,u,l.n)}
function drawClouds(ctx,cam,X,Y,x0,x1,y0,y1,front,t){
  const sc=cam.sc;
  /* deck */
  if(y1>520&&y0<1200){const cw=90,ch=100;for(let j=Math.floor(560/ch);j<=1150/ch;j++){if((j+1)*ch<y0-60||j*ch>y1+60)continue;
      for(let c=Math.floor((x0-80)/cw);c<=(x1+80)/cw;c++){const h=hs(c,j,51);if(h>.74)continue;const isF=h<.16;if(isF!==front)continue;
        const cx=c*cw+hs(c,j,52)*cw,cy=j*ch+hs(c,j,53)*ch;if(cy<600||cy>1100)continue;const w=(80+hs(c,j,54)*90)*sc;drawCloud(ctx,(c+j*3&7),X(cx),Y(cy),w,front?.42:1)}}}
  /* low wisps: small clouds below the scattered layer (kept clear of the farm and pad) */
  if(y1>20&&y0<160){const cw=95,ch=45;for(let j=1;j<=3;j++){if((j+1)*ch<y0-30||j*ch>y1+30)continue;for(let c=Math.floor((x0-60)/cw);c<=(x1+60)/cw;c++){const h=hs(c,j,81);if(h>.3)continue;if((h<.08)!==front)continue;
      const cx=c*cw+hs(c,j,82)*cw;if(cx<80)continue;const cy=j*ch+hs(c,j,83)*ch*.8;const w=(16+hs(c,j,84)*22)*sc*(front?1.2:1);drawCloud(ctx,(c*3+j&7),X(cx),Y(cy),w,front?.3:.8)}}}
  /* scattered */
  if(y1>120&&y0<4200){const cw=170,ch=140;for(let j=Math.floor(Math.max(150,y0-60)/ch);j<=Math.min(4000,y1+60)/ch;j++)for(let c=Math.floor((x0-120)/cw);c<=(x1+120)/cw;c++){const h=hs(c,j,61);if(h>.34)continue;if((h<.07)!==front)continue;
      const cx=c*cw+hs(c,j,62)*cw,cy=j*ch+hs(c,j,63)*ch;if(cy<150||cy>4000||(cy>560&&cy<1150))continue;const w=(40+hs(c,j,64)*70)*sc*(front?1.3:1);const a=front?.38:cy>2500?.85:1;drawCloud(ctx,(c*5+j&7),X(cx),Y(cy),w,a)}}
  if(front)return;
  /* cirrus */
  if(y1>5800&&y0<12300){const cw=420,ch=260;for(let j=Math.floor(Math.max(6000,y0-40)/ch);j<=Math.min(12000,y1+40)/ch;j++)for(let c=Math.floor((x0-300)/cw);c<=(x1+300)/cw;c++){if(hs(c,j,71)>.5)continue;
      const cx=c*cw+hs(c,j,72)*cw,cy=j*ch+hs(c,j,73)*ch;const w=(160+hs(c,j,74)*180)*sc;drawCirrus(ctx,(c+j&3),X(cx),Y(cy),w,.45+.3*sat((12000-cy)/3000))}}
}
function drawJet(ctx,cam,X,Y,x0,x1,y0,y1,t,vw){
  if(y1<3900||y0>6100)return;const sc=cam.sc;ctx.lineCap='round';
  const cw=110,ch=30,spd=140;ctx.beginPath();
  for(let j=Math.floor(Math.max(4000,y0)/ch);j<=Math.min(6000,y1)/ch;j++){const yy=j*ch+hs(j,81)*ch;const len=(30+hs(j,82)*60);
    const ofs=(t*spd*(.7+hs(j,83)*.6))%cw;for(let c=Math.floor((x0-ofs-len)/cw);c<=(x1-ofs)/cw;c++){if(hs(c,j,84)<.4)continue;const xx=c*cw+ofs+hs(c,j,85)*40;const sx=X(xx),sy=Y(yy);ctx.moveTo(sx,sy);ctx.lineTo(sx+len*sc,sy)}}
  const edge=sat(Math.min(y1-3900,6100-y0)/400);ctx.strokeStyle=`rgba(255,255,255,${.38*edge})`;ctx.lineWidth=Math.max(1.5,sc*.5);ctx.stroke();
}
/* static sprite descriptors (no per-frame closures / key strings) */
const OD={};
{const mkD=(key,kind,f,c,fr)=>({key,b:OB[kind].b,f,c,fr});
  OD.bird=[0,1,2].map(c=>mkD('birdb'+c,'bird',bird,c,-1));
  OD.balloon=[0,1,2,3,4].map(c=>mkD('bal'+c,'balloon',balloon,c));
  OD.plane=mkD('plane','plane',plane);OD.jet=mkD('jet','jet',jet);OD.wballoon=mkD('wb','wballoon',wballoon);OD.ufo=mkD('ufo','ufo',ufo);OD.meteor=mkD('met','meteor',meteor);OD.sat=mkD('sat','sat',satG);
  OD.kite=[0,1,2,3,4].map(c=>mkD('kite'+c,'kite',kiteG,c));OD.hotair=[0,1,2,3,4].map(c=>mkD('hot'+c,'hotair',hotairG,c));
  OD.paperplane=mkD('pp','paperplane',paperG);OD.duster=mkD('dus','duster',dusterG);OD.heli=mkD('heli','heli',heliG);OD.blimp=mkD('blimp','blimp',blimpG);OD.rocket=mkD('rkt','rocket',rocketG);OD.dust=mkD('dust','dust',dustG);OD.panel=mkD('panel','panel',panelG)}
const BIRDS=BIRDC.map(c=>shade(c[0]));
function birdWing(g,k,col,ox){const ty=-44+60*(1-(k+1)/2),tx=-30+ox;g.beginPath();g.moveTo(-12+ox,-2);g.quadraticCurveTo(-28+ox,ty*.5,tx,ty);g.quadraticCurveTo(-4+ox,ty*.7+4,12+ox,-2);g.closePath();g.fillStyle=col;g.fill();g.stroke()}
function blink(ctx,x,y,u,ph,col){const f=ph%1;if(f>.18)return;const a=1-f/.18;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a;blit(ctx,glowSpr(col),x,y,Math.max(.12,u*.22));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#fff';ctx.fillRect(x-1,y-1,2,2)}
function beamSpr(){return spr('beam',DPR,-40,0,80,110,g=>{const gr=g.createLinearGradient(0,0,0,110);gr.addColorStop(0,'rgba(170,255,140,.8)');gr.addColorStop(1,'rgba(170,255,140,0)');g.fillStyle=gr;g.beginPath();g.moveTo(-14,0);g.lineTo(14,0);g.lineTo(38,110);g.lineTo(-38,110);g.closePath();g.fill()},512)}
const bObs=(g,b,d)=>{oLW(g,b);d.f(g,d.c,d.fr)},bCoin=(g,b,big)=>{LW=lwFor(b,2.4,1.1,3);coinG(g,big)},bFuel=(g,b)=>{LW=lwFor(b,2.4,1.1,3);fuelG(g)};
const bTrail=g=>{const gr=g.createLinearGradient(0,0,-100,0);gr.addColorStop(0,'rgba(255,255,255,.85)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,-3);g.lineTo(-100,-9);g.lineTo(-100,9);g.lineTo(0,3);g.closePath();g.fill()};
const FUELGLOW='rgba(120,255,140,.9)';
function obs(ctx,d,x,y,u,rot,fx){const b=d.b;blit(ctx,spr(d.key,u*DPR,b[0],b[1],b[2],b[3],bObs,1600,d),x,y,u,rot,fx)}
function drawObjects(ctx,Wd,X,Y,x0,x1,y0,y1,sc,t){
  const k=objK(sc),mx=12*k+12;
  const A=x0-mx,B=x1+mx,C=y0-mx,D=y1+mx;
  /* coins */
  const cr=2.6*k*sc;
  for(const c of Wd.coins){if(c.got||c.x<A||c.x>B||c.y<C||c.y>D)continue;const big=c.v>=30,r=cr*(big?1.3:1),u=r/46;const s=spr(big?'coinB':'coin',u*DPR,-48,-48,96,96,bCoin,256,big);
    const sq=Math.cos(t*3.2+c.x*.15+c.y*.05),ax=Math.max(.16,Math.abs(sq));blit(ctx,s,X(c.x),Y(c.y),u,0,ax)}
  /* fuel */
  for(const f of Wd.fuel){if(f.got||f.x<A||f.x>B||f.y<C||f.y>D)continue;const r=3.4*k*sc,u=r/42,x=X(f.x),y=Y(f.y)+Math.sin(t*3+f.x)*r*.12;
    ctx.globalAlpha=.55+.25*Math.sin(t*5+f.y);blit(ctx,glowSpr(FUELGLOW),x,y,r*1.9/64);ctx.globalAlpha=1;
    blit(ctx,spr('fuel',u*DPR,-34,-46,68,90,bFuel,256),x,y,u,Math.sin(t*2+f.x)*.12)}
  /* obstacles */
  for(const o of Wd.obs){if(o.got)continue;const ext=o.k==='meteor'?o.r*3.6*k:o.r*2.4*k;if(o.x<x0-ext||o.x>x1+ext||o.y<y0-ext||o.y>y1+ext)continue;
    const R=o.r*k*sc*(VIS[o.k]||1),u=R/50,x=X(o.x),y=Y(o.y),dir=o.sp<0?-1:0;
    if(o.warn===1||o.dng){const pu=.5+.5*Math.sin(t*10+o.ph);ctx.globalAlpha=.35+.35*pu;blit(ctx,glowSpr('rgba(255,40,40,.9)'),x,y,R*2.1/64);ctx.globalAlpha=.85;ctx.setLineDash(DASH);ctx.lineDashOffset=-t*30;ctx.strokeStyle='#ff3b3b';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,R*(1.25+.08*pu),0,TAU);ctx.stroke();ctx.setLineDash(NODASH);ctx.globalAlpha=1}
    switch(o.k){
      case 'bird':{const c=o.c%3,k2=Math.sin(t*13+o.ph*3),by=y-k2*R*.07,d=dir?-1:1,lw=cl(u*2.6,1.1,3)/u;
        ctx.save();ctx.translate(x,by);ctx.scale(u*d,u);ctx.lineWidth=lw;ctx.strokeStyle=INK;ctx.lineJoin='round';birdWing(ctx,k2,BIRDS[c],-8);ctx.restore();
        obs(ctx,OD.bird[c],x,by,u,0,dir);
        ctx.save();ctx.translate(x,by);ctx.scale(u*d,u);ctx.lineWidth=lw;ctx.strokeStyle=INK;ctx.lineJoin='round';birdWing(ctx,k2,BIRDC[c][0],0);ctx.restore();break}
      case 'balloon':obs(ctx,OD.balloon[o.c%5],x,y+Math.sin(t*1.5+o.ph)*R*.1,u,Math.sin(t*1.2+o.ph)*.08);break;
      case 'plane':{const py=y+Math.sin(t*2+o.ph)*R*.05,d=dir?-1:1;obs(ctx,OD.plane,x,py,u,0,dir);
        const px=x+d*56*u,a=Math.sin(t*55+o.ph);ctx.fillStyle='rgba(60,70,80,.25)';ctx.beginPath();ctx.ellipse(px,py,4*u,30*u,0,0,TAU);ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1.5,u*4);ctx.beginPath();ctx.moveTo(px,py-28*u*a);ctx.lineTo(px,py+28*u*a);ctx.stroke();
        blink(ctx,x-d*46*u,py-31*u,u,t*1.6+o.ph,'#ff3b3b');blink(ctx,x+d*14*u,py+9*u,u,t*1.6+o.ph+.5,'#5fff7a');break}
      case 'jet':{const d=dir?-1:1,ts=spr('trail',DPR,-100,-10,100,20,bTrail,256);ctx.save();ctx.translate(x-d*58*u,y);ctx.scale(d*R*7/100,u);ctx.drawImage(ts.c,-100-2/ts.b,-10-2/ts.b,ts.c.width/ts.b,ts.c.height/ts.b);ctx.restore();
        obs(ctx,OD.jet,x,y,u,0,dir);blink(ctx,x-(dir?-1:1)*54*u,y-31*u,u,t*1.3+o.ph,'#ff3b3b');blink(ctx,x-(dir?-1:1)*30*u,y+26*u,u,t*1.3+o.ph+.4,'#ffffff');break}
      case 'wballoon':obs(ctx,OD.wballoon,x,y+Math.sin(t+o.ph)*R*.08,u,Math.sin(t*.8+o.ph)*.06);break;
      case 'ufo':{const wy=Math.sin(t*2.2+o.ph),uy=y+wy*R*.15;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.45+.25*Math.sin(t*6+o.ph);blit(ctx,beamSpr(),x,uy+12*u,u);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
        obs(ctx,OD.ufo,x,uy,u,Math.sin(t*1.7+o.ph)*.18);
        ctx.globalCompositeOperation='lighter';for(let k=0;k<5;k++){const on=(Math.floor(t*8+o.ph)%5)===k;if(on)blit(ctx,glowSpr('rgba(255,240,140,1)'),x+(-34+k*17)*u,uy+8*u,u*.16)}ctx.globalCompositeOperation='source-over';break}
      case 'meteor':{const ma=Math.atan2(30,o.sp*20);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.6+.2*Math.sin(t*20+o.ph);blit(ctx,glowSpr('rgba(255,140,40,1)'),x,y,R*1.3/64);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
        obs(ctx,OD.meteor,x,y,u,ma);
        if(FDT>0&&Math.random()<FDT*18){const mvx=o.sp*20,mvy=-30,q=add(K_SPARK,o.x+rnd(-1,1)*o.r*.5,o.y+rnd(-1,1)*o.r*.5,mvx*.4+rnd(-5,5),mvy*.4+rnd(-5,5),rnd(.4,.8),.5,.5,2,Math.random()<.5?'#ffcf5a':'#ff6a1f');q.dr=1.5}break}
      case 'kite':{const sw=Math.sin(t*1.7+o.ph)*.22,c=Math.cos(sw),s2=Math.sin(sw),bx=x-s2*40*u,by=y+c*40*u;
        ctx.strokeStyle='rgba(40,40,50,.45)';ctx.lineWidth=Math.max(1,u*1.4);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-90*u,y+260*u);ctx.stroke();
        ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1.2,u*2);ctx.beginPath();ctx.moveTo(bx,by);let tx=bx,ty=by;const pts=[];for(let i=1;i<=8;i++){tx=bx+Math.sin(t*4+o.ph+i*.8)*7*u*i/4;ty=by+i*9*u;ctx.lineTo(tx,ty);if(i%3===0)pts.push([tx,ty])}ctx.stroke();
        ctx.fillStyle=BALC[(o.c+2)%5];for(const q of pts){ctx.beginPath();ctx.moveTo(q[0]-6*u,q[1]-4*u);ctx.lineTo(q[0]+6*u,q[1]+4*u);ctx.lineTo(q[0]+6*u,q[1]-4*u);ctx.lineTo(q[0]-6*u,q[1]+4*u);ctx.closePath();ctx.fill();ctx.stroke()}
        obs(ctx,OD.kite[o.c%5],x,y,u,sw);break}
      case 'paperplane':{const tilt=Math.atan2(o.vy||0,Math.abs(o.vx||o.sp)+1);obs(ctx,OD.paperplane,x,y,u,dir?tilt:-tilt,dir);break}
      case 'duster':{const d=dir?-1:1;ctx.fillStyle='rgba(190,240,170,.35)';for(let i=0;i<6;i++){const f=((t*1.6+i/6)%1),r=(6+f*22)*u;ctx.globalAlpha=(1-f)*.8;ctx.beginPath();ctx.arc(x-d*(10+f*110)*u,y+(20+f*18+Math.sin(i*2.3+t)*4)*u,r,0,TAU);ctx.fill()}ctx.globalAlpha=1;
        obs(ctx,OD.duster,x,y,u,0,dir);const px=x+d*56*u,a=Math.sin(t*55+o.ph);ctx.fillStyle='rgba(60,70,80,.25)';ctx.beginPath();ctx.ellipse(px,y,4*u,26*u,0,0,TAU);ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1.5,u*4);ctx.beginPath();ctx.moveTo(px,y-24*u*a);ctx.lineTo(px,y+24*u*a);ctx.stroke();break}
      case 'hotair':{const by=y+Math.sin(t*1.1+o.ph)*R*.06;obs(ctx,OD.hotair[o.c%5],x,by,u,Math.sin(t*.9+o.ph)*.04);const fl2=Math.max(0,Math.sin(t*2.3+o.ph*3))**6;
        if(fl2>.05){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=fl2;blit(ctx,glowSpr('rgba(255,170,60,1)'),x,by+18*u,Math.max(.15,u*.35));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}break}
      case 'heli':{const d=dir?-1:1;obs(ctx,OD.heli,x,y,u,0,dir);const ry=y-26*u,a=Math.cos(t*40+o.ph),hx2=x+d*u;
        ctx.fillStyle='rgba(60,70,80,.18)';ctx.beginPath();ctx.ellipse(hx2,ry,52*u,4*u,0,0,TAU);ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1.5,u*3.5);ctx.beginPath();ctx.moveTo(hx2-50*u*a,ry);ctx.lineTo(hx2+50*u*a,ry);ctx.stroke();
        const tr=x-d*47*u,b=Math.sin(t*50+o.ph);ctx.lineWidth=Math.max(1,u*2.4);ctx.beginPath();ctx.moveTo(tr,y-6*u-10*u*b);ctx.lineTo(tr,y-6*u+10*u*b);ctx.stroke();break}
      case 'blimp':{const d=dir?-1:1;obs(ctx,OD.blimp,x,y,u,Math.sin(t*.6+o.ph)*.03,dir);const px=x-d*16*u,a=Math.sin(t*30+o.ph);ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1.2,u*2.5);ctx.beginPath();ctx.moveTo(px,y+21*u-7*u*a);ctx.lineTo(px,y+21*u+7*u*a);ctx.stroke();
        blink(ctx,x+d*50*u,y-6*u,u,t*.9+o.ph,'#ff3b3b');break}
      case 'rocket':{const fk=.8+.2*Math.sin(t*40+o.ph);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.9;blit(ctx,glowSpr('rgba(255,150,40,1)'),x,y+52*u,Math.max(.15,u*.5*fk));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
        ctx.fillStyle='#ffd06b';ctx.beginPath();ctx.moveTo(x-7*u,y+43*u);ctx.lineTo(x,y+(62+10*fk)*u);ctx.lineTo(x+7*u,y+43*u);ctx.closePath();ctx.fill();obs(ctx,OD.rocket,x,y,u,0);break}
      case 'dust':{ctx.globalAlpha=.8+.2*Math.sin(t*.8+o.ph);obs(ctx,OD.dust,x,y,u,Math.sin(t*.15+o.ph)*.2);ctx.globalAlpha=1;ctx.fillStyle='#fff';
        for(let i=0;i<5;i++){const tw=Math.sin(t*3+i*1.9+o.ph);if(tw<.6)continue;const sx=x+(hs(i,91,o.c)-.5)*90*u,sy=y+(hs(i,92,o.c)-.5)*56*u,r=Math.max(1.2,u*3)*(tw-.5)*2;ctx.fillRect(sx-r*2,sy-.6,r*4,1.2);ctx.fillRect(sx-.6,sy-r*2,1.2,r*4)}break}
      case 'panel':{const ra=t*.35+o.ph;obs(ctx,OD.panel,x,y,u,ra);blink(ctx,x+Math.cos(ra)*12*u,y+Math.sin(ra)*12*u,u,t*1.4+o.ph,'#5fff7a');break}
      case 'sat':{const ra=t*.25+o.ph;obs(ctx,OD.sat,x,y,u,ra);const c=Math.cos(ra),s2=Math.sin(ra);blink(ctx,x+(0*c+27*s2)*u,y+(0*s2-27*c)*u,u,t*1.1+o.ph,'#ff4d5e');
        const gl=Math.max(0,Math.sin(t*1.7+o.ph*2))**18;if(gl>.05){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=gl;blit(ctx,glowSpr('rgba(220,240,255,1)'),x+(-38*c)*u,y+(-38*s2)*u,u*.5);blit(ctx,glowSpr('rgba(220,240,255,1)'),x+(38*c)*u,y+(38*s2)*u,u*.5);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}break}
    }
  }
}
/* ---- air streaks: motes fixed in the air, drawn as short motion-blur lines, so speed reads even with nothing else nearby ---- */
let AIRM=[];
function drawAir(ctx,vw,vh,cam,X,Y,S){
  if(!S||S.st!=='fly'||S.end){AIRM.length=0;return}
  const sp=Math.hypot(S.vx,S.vy),a=sat((sp-6)/30)*sat((22000-S.y)/8000);if(a<=0||sp<1)return;
  const sc=cam.sc,hw=vw/2/sc*1.08,hh=vh/2/sc*1.08,ux=S.vx/sp,uy=S.vy/sp,n=Q?56:26,L=Math.min(.08,9/sp+.04);
  /* a recycled mote goes to a random spot, pushed forward along the flight path to just outside the view, so it streams in from ahead */
  const put=(m,first)=>{let px=(Math.random()*2-1)*hw,py=(Math.random()*2-1)*hh;
    if(!first){const sx=ux>1e-4?(hw-px)/ux:ux<-1e-4?(-hw-px)/ux:1e9,sy=uy>1e-4?(hh-py)/uy:uy<-1e-4?(-hh-py)/uy:1e9,k=Math.min(sx,sy)+Math.random()*hw*.3;px+=ux*k;py+=uy*k}
    m.x=cam.x+px;m.y=cam.y+py;m.k=.35+Math.random()*.65};
  ctx.lineCap='round';
  for(let i=0;i<n;i++){let m=AIRM[i];if(!m){m=AIRM[i]={};put(m,1)}
    const rx=m.x-cam.x,ry=m.y-cam.y;if((Math.abs(rx)>hw||Math.abs(ry)>hh)&&(rx*ux+ry*uy<0||rx*rx+ry*ry>9*(hw*hw+hh*hh)))put(m,0);
    if(m.y<.6)continue;const x=X(m.x),y=Y(m.y),l=sp*L*sc*(.6+.4*m.k);
    const al=a*(.45+.5*m.k),w=1.5+2.5*m.k;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-ux*l,y+uy*l);
    ctx.strokeStyle=`rgba(70,120,185,${(al*.3).toFixed(3)})`;ctx.lineWidth=w+2.5;ctx.stroke();ctx.strokeStyle=`rgba(255,255,255,${al.toFixed(3)})`;ctx.lineWidth=w;ctx.stroke()}
}
/* mud on the ground from belly slides and bounces (Act 1) */
let MUD=null;
function drawMud(ctx,X,Y,sc){if(!MUD)return;const gy=Y(0),h=Math.max(2.5,sc*.4);ctx.fillStyle='#6b4423';
  for(const x of MUD.sk||[]){ctx.beginPath();ctx.ellipse(X(x),gy+h*.35,Math.max(5,sc*2.4),h*.8,0,0,TAU);ctx.fill()}
  if(MUD.x0!=null&&MUD.x1>MUD.x0){const a=X(MUD.x0),b=X(MUD.x1);ctx.beginPath();ctx.ellipse(a,gy+h*.35,h*1.2,h*.6,0,0,TAU);ctx.fill();ctx.fillRect(a,gy-h*.1,b-a,h*.9);ctx.beginPath();ctx.ellipse(b,gy+h*.35,h*1.6,h*.75,0,0,TAU);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(a,gy+h*.05,b-a,h*.18)}}
function drawScene(ctx,vw,vh,cam,S,Wd,gear,t,o){
  o=o||{};FR++;built=0;PULL=o.pull!=null?o.pull:.47;
  const tr=ctx.getTransform();DPR=tr.a||1;
  const dt=lastT==null?0:cl(t-lastT,0,.05);lastT=t;FDT=dt;
  const cos=o.cos||NOCOS,sh2=o.shake||0,shx=sh2?(Math.random()-.5)*2*sh2:0,shy=sh2?(Math.random()-.5)*2*sh2:0;
  const sc=cam.sc,cx=vw/2+shx,cy=vh/2+shy;
  const X=x=>cx+(x-cam.x)*sc,Y=y=>cy-(y-cam.y)*sc;
  const x0=cam.x-(vw/2+20)/sc,x1=cam.x+(vw/2+20)/sc,y0=cam.y-(vh/2+20)/sc,y1=cam.y+(vh/2+20)/sc;
  ctx.lineJoin='round';ctx.lineCap='round';
  drawSky(ctx,vw,vh,cam.y,cam.x,t,false);
  drawEarth(ctx,vw,vh,cam.y,cam.x);
  if(cam.y>9000&&cam.y<14000){const a=sat((cam.y-9000)/2000)*sat((14000-cam.y)/2000)*.35;const hg=ctx.createLinearGradient(0,vh*.6,0,vh);hg.addColorStop(0,'rgba(120,160,255,0)');hg.addColorStop(1,`rgba(140,180,255,${a})`);ctx.fillStyle=hg;ctx.fillRect(0,vh*.6,vw,vh*.4)}
  drawParallax(ctx,vw,vh,cam,cx,cy,t);
  drawClouds(ctx,cam,X,Y,x0,x1,y0,y1,false,t);
  drawJet(ctx,cam,X,Y,x0,x1,y0,y1,t,vw);
  const gvis=Y(0)<vh+300;
  if(gvis){drawGround(ctx,vw,vh,cam,X,Y,x0,x1,t);drawMud(ctx,X,Y,sc);drawDecor(ctx,cam,X,Y,x0,x1,t)}
  if(!o.noAir)drawAir(ctx,vw,vh,cam,X,Y,S);
  /* ship geometry */
  const aiming=S&&S.st==='aim',ang=o.aimAng!=null?o.aimAng:(S?S.th:PI/4);
  const pl=o.payload|0,L=lay(gear,S?S.stages.length-S.stage:undefined,pl),spx=shipPx(gear,sc,pl),Lm=spx/sc,mpu=Lm/L.len;
  let shx2=S?S.x:0,shy2=S?S.y:0,th=S?S.th:ang;
  const li=gear.launcher?gear.launcher[0]:0,ll=gear.launcher?gear.launcher[1]:0;
  if(aiming){const c=cradle(li,ang,Lm,BL*mpu),up=-L.midY*mpu;shx2=c[0]-Math.sin(ang)*up;shy2=c[1]+Math.cos(ang)*up;th=ang}
  {const ca=Math.cos(th);if(!aiming){if(flipSt&&ca>.25)flipSt=false;else if(!flipSt&&ca<-.25)flipSt=true}else flipSt=false}
  const fsg=flipSt?-1:1;
  /* local (lx,ly) relative to ship centre -> world offset */
  const lw2=(lx,ly)=>{const c=Math.cos(th),s2=Math.sin(th);ly*=fsg;return[(c*lx+s2*ly)*mpu,(s2*lx-c*ly)*mpu]};
  const launcherVis=x0<30&&x1>-30&&y0<40;
  if(launcherVis)drawLauncher(ctx,li,ll,X,Y,sc,ang,aiming,t,0);
  if(Wd)drawObjects(ctx,Wd,X,Y,x0,x1,y0,y1,sc,t);
  /* exhaust / smoke emission */
  const sp=S?Math.hypot(S.vx,S.vy):0,rho=S?rhoAt(S.y):1;
  const shipOn=S&&!(S.end==='boom');
  const cth=Math.cos(th),sth=Math.sin(th);
  if(S&&S.thrusting&&dt>0&&gear.engine){const e=gear.engine[0],nzo=lw2(L.noz-L.mid,-L.midY),nx=S.x+nzo[0],ny=S.y+nzo[1];
    emitAcc+=dt*(e>=5?28:40)*(Q?1:.5);while(emitAcc>=1){emitAcc--;const j=Math.random();
      const bx=nx-S.vx*dt*j,by=ny-S.vy*dt*j,ev=-12-Math.random()*10;
      if(e>=5){const p=add(K_FIRE,bx,by,cth*ev+S.vx*.2,sth*ev+S.vy*.2,.45,.8,2.4,7,e===5?3:e===6?4:5);p.dr=2;p.g=0;const q=add(K_PUFF,bx,by,cth*ev*.6+S.vx*.1+2,sth*ev*.6+S.vy*.1,1.4,.8,3.5,6,6);q.dr=1.4;q.al=.35*sat(rho*2+.1);q.g=-1}
      else{const thin=sat(rho*1.3+.15);const p=add(K_PUFF,bx,by,cth*ev+S.vx*.12+rnd(-2,2)+2.5,sth*ev+S.vy*.12+rnd(-2,2),(e===0?1.1:2.2)*(.45+thin*.55),1,e===0?3:5.5,7,e===0?0:e===1?1:0);p.dr=1.6;p.al=(.45+.45*thin);p.g=-1.4;if(e>0&&Math.random()<.35){const q=add(K_PUFF,bx,by,cth*ev*1.4+S.vx*.3,sth*ev*1.4+S.vy*.3,.22,.8,1.8,6,Math.random()<.5?4:5);q.al=.9}
        if(e===1&&Math.random()<.4){const q=add(K_SPARK,bx,by,cth*-30+rnd(-8,8)+S.vx*.3,sth*-30+rnd(-8,8)+S.vy*.3,.35,.5,.5,2,'#ffe27a');q.g=4}}}}
  if(shipOn&&cos.trail&&dt>0&&S.st==='fly'&&sp>12){const tl=lw2(L.noz-L.mid,-L.midY);trailAcc+=dt*(Q?20:10);while(trailAcc>=1){trailAcc--;emitTrail(cos.trail,S.x+tl[0]-S.vx*dt*Math.random(),S.y+tl[1]-S.vy*dt*Math.random(),S.vx,S.vy,t)}}
  if(shipOn&&S.hp/S.hpMax<.5&&dt>0&&S.st!=='aim'){dmgAcc+=dt*(S.hp/S.hpMax<.25?14:7);while(dmgAcc>=1){dmgAcc--;const p=add(K_PUFF,S.x,S.y,rnd(-1,1),rnd(1,3),.9,.8,2.6,6,2);p.dr=1.2;p.al=.7}}
  drawFx(ctx,X,Y,sc);
  /* ship */
  if(shipOn){
    const flame=S.thrusting?1:0;
    drawShip(ctx,X(shx2),Y(shy2),th,gear,spx,{stagesLeft:S.stages.length-S.stage,thrusting:S.thrusting,flame,hpFrac:S.hp/S.hpMax,boosts:S.boosts,t,flip:flipSt,payload:pl,exact:true,speed:sp,hat:cos.hat|0,paint:cos.paint|0,chuteOut:!!S.chuteUsed});
    if(S.chuteT>0)drawChute(ctx,X(shx2),Y(shy2),spx,t,sat((20-S.chuteT)/.5),sat(S.chuteT/1.2));
    /* heat glow */
    const bc=lw2(5-L.mid,-L.midY),bx2=X(shx2+bc[0]),by2=Y(shy2+bc[1]),bpx=spx*BL/L.len;
    /* vapor cone around Mach 1 */
    if(rho>.15&&sp>270&&sp<420){const a=sat(1-Math.abs(sp-343)/70)*sat(rho*2.5)*(.75+.25*Math.sin(t*30));if(a>.02){ctx.globalAlpha=a;blit(ctx,vaporSpr(),bx2,by2,bpx/60,-th);ctx.globalAlpha=1}}
    /* re-entry / speed heat glow */
    if(sp>380&&rho>.12){const a=sat((sp-380)/300)*sat((rho-.12)/.25),no=lw2(BN+2-L.mid,-L.midY),hx2=X(shx2+no[0]),hy2=Y(shy2+no[1]),fk=.85+.15*Math.sin(t*50);
      ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a*fk;blit(ctx,glowSpr('rgba(255,120,30,1)'),hx2,hy2,bpx*.012);ctx.globalAlpha=a*.8;blit(ctx,glowSpr('rgba(255,230,150,1)'),hx2,hy2,bpx*.005);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      ctx.save();ctx.translate(hx2,hy2);ctx.rotate(-th);const r=bpx*.32;for(let k=0;k<3;k++){ctx.strokeStyle=k===0?`rgba(255,120,40,${a*.7})`:k===1?`rgba(255,200,90,${a*.8})`:`rgba(255,255,220,${a*.9})`;ctx.lineWidth=(4-k)*1.4;ctx.beginPath();const rr2=r*(1-k*.18),off=k*r*.08+Math.sin(t*40+k)*r*.03;ctx.moveTo(-rr2*1.3-off,-rr2);ctx.quadraticCurveTo(rr2*.35-off,0,-rr2*1.3-off,rr2);ctx.stroke()}ctx.restore();
      if(dt>0&&Math.random()<a*.8){const q=add(K_SPARK,S.x+rnd(-1,1)*mpu*10,S.y+rnd(-1,1)*mpu*10,-S.vx*.05+rnd(-6,6),-S.vy*.05+rnd(-6,6),.35,.5,.5,2,Math.random()<.5?'#ffcf5a':'#ff7a2e');q.dr=2}}
  }
  if(launcherVis)drawLauncher(ctx,li,ll,X,Y,sc,ang,aiming,t,1);
  if(launcherVis&&o.mode==='sandbox'){const bx=X(-11),by=Y(3),r=Math.max(13,1.6*sc);ctx.save();ctx.translate(bx,by);ctx.lineWidth=2.5;ctx.strokeStyle=INK;ctx.fillStyle='#ffcf33';ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.stroke();
    ctx.rotate(-.7);ctx.fillStyle='#5d6672';ctx.beginPath();rr(ctx,-r*.14,-r*.25,r*.28,r*.95,r*.1);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,-r*.42,r*.34,.5*PI+.6,.5*PI-.6+TAU);ctx.lineTo(r*.1,-r*.3);ctx.lineTo(-r*.1,-r*.3);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
  drawClouds(ctx,cam,X,Y,x0,x1,y0,y1,true,t);
  if(cam.y>640&&cam.y<1060){const a=.22*sat((cam.y-640)/80)*sat((1060-cam.y)/80);ctx.fillStyle=`rgba(255,255,255,${a})`;ctx.fillRect(0,0,vw,vh)}
  /* speed lines */
  if(S&&sp>250&&!aiming){const a=sat((sp-250)/450)*.55+.12,n=Math.min(26,6+(sp-250)/25|0),va=Math.atan2(-S.vy,S.vx),c=Math.cos(va),s=Math.sin(va),diag=Math.hypot(vw,vh);
    ctx.strokeStyle=`rgba(255,255,255,${a})`;ctx.lineWidth=1.6;ctx.beginPath();
    for(let i=0;i<n;i++){const off=(hs(i,91)-.5)*diag,len=60+hs(i,92)*140,ph=((t*(1.6+hs(i,93))+hs(i,94))%1)*(diag+len)-diag/2-len/2;const mx=vw/2-s*off-c*ph,my=vh/2+c*off-s*ph;
      if(Math.abs(off)<70)continue;ctx.moveTo(mx,my);ctx.lineTo(mx-c*len,my-s*len)}ctx.stroke()}
  /* aim hint */
  if(o.aiming&&S){const v0=o.aimV0||S.K.v0,c=Math.cos(ang),s=Math.sin(ang);const sx0=shx2+c*Lm*.5,sy0=shy2+s*Lm*.5;
    for(let i=1;i<=24;i++){const tt=i*.085,wx=sx0+c*v0*tt,wy=sy0+s*v0*tt-4.9*tt*tt;if(wy<0)break;const a=1-i/26;ctx.globalAlpha=a;ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(wx),Y(wy),Math.max(2.4,4.6-i*.1),0,TAU);ctx.fill();ctx.stroke()}
    ctx.globalAlpha=1;
    const px=X(0),py=Y(PIV[li]),R=Math.max(34,3.2*sc);ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(px,py,R,-ang,0);ctx.stroke();
    const deg=Math.round(ang*180/PI)+'\u00b0';ctx.font='900 20px "Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif';const tw=ctx.measureText(deg).width,fx2=Math.max(10,Math.min(X(-9.4),px-R-12)-tw-8),fy2=Y(PIV[li]+1.5);
    ctx.fillStyle=INK;ctx.beginPath();rr(ctx,fx2-8,fy2-15,tw+16,30,10);ctx.fill();ctx.fillStyle='#ffcf33';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(deg,fx2,fy2+1)}
  /* speed vignette */
  if(Q&&S&&!aiming&&sp>160){const a=sat((sp-160)/520)*.55,vg=vignette(vw,vh),kx=vg.width/vw,ky=vg.height/vh,bh=vh*.24,bw=vw*.2;ctx.globalAlpha=a;
    ctx.drawImage(vg,0,0,vg.width,bh*ky,0,0,vw,bh);ctx.drawImage(vg,0,(vh-bh)*ky,vg.width,bh*ky,0,vh-bh,vw,bh);ctx.drawImage(vg,0,bh*ky,bw*kx,(vh-2*bh)*ky,0,bh,bw,vh-2*bh);ctx.drawImage(vg,(vw-bw)*kx,bh*ky,bw*kx,(vh-2*bh)*ky,vw-bw,bh,bw,vh-2*bh);ctx.globalAlpha=1}
  /* layer / space colour wash */
  if(WASH.t<WASH.life){const f=WASH.t/WASH.life;ctx.globalAlpha=WASH.a*(1-f)*(1-f);ctx.fillStyle=WASH.col;ctx.fillRect(0,0,vw,vh);ctx.globalAlpha=1}
  /* fast forward vignette */
  if(o.warp>1&&Q){const a=Math.min(.45,.18+(o.warp-1)*.06),g=ctx.createRadialGradient(vw/2,vh/2,Math.min(vw,vh)*.35,vw/2,vh/2,Math.hypot(vw,vh)*.6);g.addColorStop(0,'rgba(40,20,120,0)');g.addColorStop(1,`rgba(40,20,120,${a})`);ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh);ctx.fillStyle='rgba(120,200,255,.05)';ctx.fillRect(0,0,vw,vh)}
}

let vigC=null,vigK='';
function vignette(vw,vh){const k=vw+'|'+vh+'|'+DPR;if(vigC&&vigK===k)return vigC;vigK=k;vigC=mk(vw*DPR/2,vh*DPR/2);const g=vigC.getContext('2d');g.scale(DPR/2,DPR/2);
  const bh=vh*.24,bw=vw*.2,C0='rgba(8,10,30,0)',C1='rgba(8,10,30,.8)',L=(x0,y0,x1,y1,rx,ry,rw,rh)=>{const gr=g.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,C1);gr.addColorStop(1,C0);g.fillStyle=gr;g.fillRect(rx,ry,rw,rh)};
  L(0,0,0,bh,0,0,vw,bh);L(0,vh,0,vh-bh,0,vh-bh,vw,bh);L(0,0,bw,0,0,0,bw,vh);L(vw,0,vw-bw,0,vw-bw,0,bw,vh);return vigC}
function vaporSpr(){return spr('vapor',DPR*2,-70,-50,120,100,g=>{
  const gr=g.createLinearGradient(30,0,-70,0);gr.addColorStop(0,'rgba(255,255,255,.75)');gr.addColorStop(.35,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.beginPath();g.moveTo(34,0);g.bezierCurveTo(20,-30,-20,-44,-70,-46);g.lineTo(-70,-38);g.bezierCurveTo(-25,-34,8,-22,24,0);g.bezierCurveTo(8,22,-25,34,-70,38);g.lineTo(-70,46);g.bezierCurveTo(-20,44,20,30,34,0);g.closePath();g.fill();
  g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2.4;g.beginPath();g.moveTo(-60,-44);g.bezierCurveTo(-18,-40,18,-28,34,0);g.bezierCurveTo(18,28,-18,40,-60,44);g.stroke()},512)}
/* ======================================================================
   ICONS + TITLE
   ====================================================================== */
const ICON_B=[[-3.4,3.4,5.6,16],[-6,8,5.6,17.6],[-7,8.4,5.6,21.4],[-3.6,9,5.6,15],[-7.8,10.4,5.6,17],[-8.6,9,5.6,16.4],[-4,12.6,5.6,20],[-8,15.4,5.6,24.4],[-7.6,15.4,5.6,23]];
function drawPartIcon(ctx,cat,i,size){
  ctx.save();ctx.scale(size/100,size/100);ctx.beginPath();ctx.rect(0,0,100,100);ctx.clip();ctx.lineJoin='round';ctx.lineCap='round';const t=0;
  {const g=ctx.createRadialGradient(50,92,2,50,92,40);g.addColorStop(0,'rgba(22,24,29,.22)');g.addColorStop(1,'rgba(22,24,29,0)');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(50,92,40,7,0,0,TAU);ctx.fill()}
  switch(cat){
    case 'launcher':{const b=ICON_B[i]||ICON_B[0],s=86/Math.max(b[1]-b[0],b[3]-b[2]),ox=50-(b[0]+b[1])/2*s,oy=50+(b[2]+b[3])/2*s;const X=x=>ox+x*s,Y=y=>oy-y*s;const sDPR=DPR;DPR=Math.max(1,(ctx.getTransform().a||1));
      NOPAD=true;const ang=.8;drawLauncher(ctx,i,i>=6?1:0,X,Y,s,ang,true,1.2,0);drawLauncher(ctx,i,i>=6?1:0,X,Y,s,ang,true,1.2,1);NOPAD=false;DPR=sDPR;
      ctx.fillStyle='#16181d';ctx.fillRect(X(b[0])-2,Y(6)-1,X(b[1])-X(b[0])+4,3);break}
    case 'body':{const g={body:[i,0]};drawShip(ctx,50,52,.1,g,fitPx(g,.1,94,90),{t:0,exact:true});break}
    case 'engine':{ctx.save();ctx.translate(56,44);ctx.rotate(-.75);const u=2.05;ctx.scale(u,u);LW=2.4/u;drawFlame(ctx,i,-13,.55,.3);drawNozzle(ctx,i,-11,1,.3);drawStage(ctx,i,11,-11,1,.3);
      sh(ctx,['#e8343f','#ffd23f','#e8343f','#5d6772','#3a3f49','#2f6fd6','#b44dff','#f2c14e'][i],g=>{g.moveTo(11,-ENG_R[i]*.8);g.quadraticCurveTo(20,-ENG_R[i]*.6,23,0);g.quadraticCurveTo(20,ENG_R[i]*.6,11,ENG_R[i]*.8);g.closePath()});ctx.restore();break}
    case 'fins':{ctx.save();ctx.translate(58+(i>=3?6:0),52-(i>=5?6:0));const u=i>=5?1.25:i>=3?1.5:1.9;ctx.scale(u,u);LW=2.4/u;
      drawFins(ctx,i,0,true);ctx.globalAlpha=.25;sh(ctx,'#9aa5b1',g=>rr(g,-26,-12,46,24,8),0);ctx.globalAlpha=1;drawFins(ctx,i,0,false);ctx.restore();break}
    case 'boost':{ctx.save();ctx.translate(50,50);ctx.rotate(-.6);const u=2.6+i*.05;ctx.scale(u,u);LW=2.4/u;drawPod(ctx,i,0,0,1);ctx.restore();break}
    case 'stages':{const n=i+1,h=Math.min(18,72/n);ctx.save();ctx.translate(50,92);LW=2.4;
      for(let k=0;k<n;k++){const y=-k*h-h;sh(ctx,k%2?'#f4f4f0':'#e9eef3',g=>rr(g,-12,y,24,h-1,3));fl(ctx,'#e8343f',g=>g.rect(-11,y+h*.35,22,h*.22));sh(ctx,null,g=>rr(g,-12,y,24,h-1,3))}
      const top=-n*h-1;sh(ctx,'#e8343f',g=>{g.moveTo(-12,top);g.quadraticCurveTo(-10,top-12,0,top-17);g.quadraticCurveTo(10,top-12,12,top);g.closePath()});
      sh(ctx,'#3d9bff',g=>poly(g,[-12,-10,-20,0,-12,-2]));sh(ctx,'#3d9bff',g=>poly(g,[12,-10,20,0,12,-2]));
      ctx.fillStyle=INK;ctx.font='900 22px "Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=5;ctx.strokeText('\u00d7'+n,18,-40);ctx.fillText('\u00d7'+n,18,-40);ctx.restore();break}
  }
  ctx.save();ctx.translate(84,15);ctx.fillStyle='#ffffff';ctx.strokeStyle='rgba(22,24,29,.35)';ctx.lineWidth=1.2;ctx.beginPath();star(ctx,0,0,7,4,.28);ctx.fill();ctx.stroke();ctx.globalAlpha=.8;ctx.beginPath();star(ctx,-8,9,3.2,4,.3);ctx.fill();ctx.restore();
  ctx.restore();
}
const TGEAR={launcher:[0,0],body:[0,0],engine:[0,0],stages:1,fins:[0,0],boost:null};
/* full-body standing pig (on its hind legs, cartoon style): feet at (x,y), total height h px, looking up at the sky */
function standPig(ctx,x,y,h,t,look){
  const u=h/100;ctx.save();ctx.translate(x,y);ctx.scale(u,u);ctx.lineJoin='round';ctx.lineCap='round';LW=cl(u*3.2,1.4,4.4)/u;
  ctx.fillStyle='rgba(20,40,20,.22)';ctx.beginPath();ctx.ellipse(2,0,34,6,0,0,TAU);ctx.fill();
  const bob=Math.sin(t*2.2)*1.2;
  /* hind legs with hooves */
  for(const lx of[-12,10]){sh(ctx,PINK,g=>g.rect(lx-6,-26+bob,12,24));sh(ctx,'#7a4a4a',g=>{g.rect(lx-6.5,-6,13,6)},LW*.8);ln(ctx,INK,LW*.7,[lx,-6,lx,0])}
  ctx.translate(0,bob);
  /* curly tail */
  const tw=Math.sin(t*4)*.3;ctx.save();ctx.translate(-30,-44);ctx.rotate(tw);ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-12,-2,-14,-14,-6,-15);ctx.bezierCurveTo(2,-16,2,-6,-6,-7);ctx.lineWidth=LW*3.2;ctx.strokeStyle=INK;ctx.stroke();ctx.lineWidth=LW*1.6;ctx.strokeStyle=PINK;ctx.stroke();ctx.restore();
  /* body: round and pink, a little mud on the belly */
  sh(ctx,PINK,g=>ell(g,0,-50,32,30));
  clipDo(ctx,g=>ell(g,0,-50,32,30),()=>{fl(ctx,PINK2,g=>ell(ctx,6,-58,26,22));fl(ctx,'rgba(255,240,244,.8)',g=>ell(ctx,12,-64,13,9));fl(ctx,'rgba(120,80,40,.55)',g=>{ell(ctx,6,-28,20,8);ell(ctx,-14,-34,6,4)})});
  sh(ctx,null,g=>ell(g,0,-50,32,30));
  /* front leg raised, trotter pointing at the sky (gentle wave) */
  const wa=-.75+Math.sin(t*2.6)*.14;
  ctx.save();ctx.translate(18,-56);ctx.rotate(wa);sh(ctx,PINK,g=>{g.moveTo(0,-6);g.lineTo(30,-6);g.quadraticCurveTo(36,0,30,6);g.lineTo(0,6);g.closePath()});sh(ctx,'#7a4a4a',g=>g.rect(28,-6.5,7,13),LW*.8);ctx.restore();
  /* head tilted up */
  ctx.save();ctx.translate(14,-86);ctx.rotate(look==null?-.42:look);pig(ctx,0,0,18,t,{wob:.6,seed:.3});ctx.restore();
  ctx.restore();
}
function titleBirds(ctx,vw,vh,t){
  ctx.strokeStyle='rgba(40,46,70,.75)';ctx.lineCap='round';
  for(let k=0;k<6;k++){const sp=18+hs(k,61)*16,span=vw+160,x=((hs(k,62)*span+t*sp)%span)-80,y=vh*(.1+hs(k,63)*.22)+Math.sin(t*.8+k)*8,w=(7+hs(k,64)*5)*Math.min(1.4,vw/700+.5),f=Math.sin(t*9+k*1.7);
    ctx.lineWidth=Math.max(1.6,w*.28);ctx.beginPath();ctx.moveTo(x-w,y-f*w*.15);ctx.quadraticCurveTo(x-w*.5,y-w*(.2+.5*f),x,y);ctx.quadraticCurveTo(x+w*.5,y-w*(.2+.5*f),x+w,y-f*w*.15);ctx.stroke()}
}
function drawTitleBg(ctx,vw,vh,t){
  FR++;built=0;DPR=ctx.getTransform().a||1;
  const port=vw<vh,sc=Math.max(vw/300,vh/150),cam={x:-120+(port?20:60),y:0,sc};cam.y=(vh*.36)/sc;
  const cx=vw/2,cy=vh/2,X=x=>cx+(x-cam.x)*sc,Y=y=>cy-(y-cam.y)*sc;
  const x0=cam.x-(vw/2+20)/sc,x1=cam.x+(vw/2+20)/sc,y0=cam.y-(vh/2+20)/sc,y1=cam.y+(vh/2+20)/sc;
  ctx.lineJoin='round';ctx.lineCap='round';
  drawSky(ctx,vw,vh,0,0,t,true);
  /* drifting big clouds, warm-lit */
  for(let k=0;k<5;k++){const w=(110+hs(k,7)*90)*Math.min(1.4,vw/700+.4),span=vw+w*2,x=((hs(k,8)*span+t*(8+k*3))%span)-w,y=vh*(.06+hs(k,9)*.3);drawCloud(ctx,k,x,y,w,.95)}
  titleBirds(ctx,vw,vh,t);
  drawParallax(ctx,vw,vh,cam,cx,cy,t);
  drawGround(ctx,vw,vh,cam,X,Y,x0,x1,t);drawDecor(ctx,cam,X,Y,x0,x1,t);
  /* warm sunrise light wash over the land */
  ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.35;ctx.fillStyle='#ffb070';ctx.fillRect(0,vh*.45,vw,vh*.55);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  /* foreground grassy knoll */
  const fy=Y(0)-vh*.005,hcx=vw*(port?.5:.77);
  ctx.fillStyle='#4f9e3e';ctx.beginPath();ctx.moveTo(-10,vh+4);ctx.lineTo(-10,fy+vh*.012);ctx.quadraticCurveTo(hcx-vw*.3,fy+vh*.01,hcx,fy-vh*.03);ctx.quadraticCurveTo(hcx+vw*.3,fy+vh*.01,vw+10,fy+vh*.012);ctx.lineTo(vw+10,vh+4);ctx.closePath();ctx.fill();
  ctx.lineWidth=3;ctx.strokeStyle=INK;ctx.stroke();
  ctx.fillStyle='#6fd152';ctx.beginPath();ctx.moveTo(-10,fy+vh*.012+3);ctx.quadraticCurveTo(hcx-vw*.3,fy+vh*.01+3,hcx,fy-vh*.03+3);ctx.quadraticCurveTo(hcx+vw*.3,fy+vh*.01+3,vw+10,fy+vh*.012+3);ctx.lineTo(vw+10,fy+vh*.07);ctx.quadraticCurveTo(hcx,fy+vh*.0,-10,fy+vh*.07);ctx.closePath();ctx.fill();
  /* flowers */
  for(let k=0;k<14;k++){const fx=hs(k,71)*vw,fyy=fy+vh*(.04+hs(k,72)*.06),r=Math.max(2,vh*.005);ctx.fillStyle=k%3?'#fff6d8':'#ff8fb0';ctx.beginPath();ctx.arc(fx,fyy+Math.sin(t*2+k)*.5,r,0,TAU);ctx.fill();ctx.fillStyle='#ffcf33';ctx.beginPath();ctx.arc(fx,fyy,r*.45,0,TAU);ctx.fill()}
  /* the rocket waiting on the knoll, and Pip looking up at the sky */
  const ch=Math.min(vw,vh)*(port?.24:.22),gx=vw*(port?.3:.7),gy=fy-vh*.022;
  const rpx=ch*1.55,rx=vw*(port?.72:.86),ry=fy-vh*.02-rpx*.44;
  ctx.fillStyle='rgba(20,40,20,.22)';ctx.beginPath();ctx.ellipse(rx,fy-vh*.02+2,rpx*.2,rpx*.04,0,0,TAU);ctx.fill();
  drawShip(ctx,rx,ry,PI/2,TGEAR,rpx,{t,exact:true,flame:0,noPilot:true});
  const look=-.72+Math.sin(t*.7)*.08;standPig(ctx,gx,gy,ch,t,look);
}

/* ---------- HUD helpers (optional, for the game's overlay) ---------- */
const GDASH=[16,10],FONT='"Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif';
function drawGoalLine(ctx,vw,vh,cam,y,label,color){
  const sy=vh/2-(y-cam.y)*cam.sc;if(sy<-30||sy>vh+30)return;const t=performance.now()/1000;color=color||'#e8590c';
  ctx.save();ctx.globalAlpha=.16;ctx.fillStyle=color;ctx.fillRect(0,sy-7,vw,14);ctx.globalAlpha=1;
  ctx.setLineDash(GDASH);ctx.lineDashOffset=-t*40;ctx.lineCap='butt';ctx.lineWidth=6;ctx.strokeStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.moveTo(0,sy);ctx.lineTo(vw,sy);ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash(NODASH);
  if(label){ctx.font='900 13px '+FONT;const tw=ctx.measureText(label).width,w=tw+38,h=24,x=vw-w-10,yy=sy-h-6;
    ctx.fillStyle=INK;ctx.beginPath();rr(ctx,x,yy+3,w,h,12);ctx.fill();ctx.fillStyle=color;ctx.beginPath();rr(ctx,x,yy,w,h,12);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=INK;ctx.stroke();
    /* little checkered flag */const fx=x+9,fy=yy+5;ctx.fillStyle='#fff';ctx.fillRect(fx,fy,12,9);ctx.fillStyle=INK;for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2)ctx.fillRect(fx+i*3,fy+j*3,3,3);ctx.fillRect(fx-1.5,fy,1.5,15);
    ctx.fillStyle='#fff';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(label,x+28,yy+h/2+1)}
  ctx.restore();
}
function drawGoalX(ctx,vw,vh,cam,x,label,color){
  const sx=vw/2+(x-cam.x)*cam.sc;if(sx<-40||sx>vw+40)return;const t=performance.now()/1000;color=color||'#e8590c';
  ctx.save();ctx.globalAlpha=.16;ctx.fillStyle=color;ctx.fillRect(sx-7,0,14,vh);ctx.globalAlpha=1;
  ctx.setLineDash(GDASH);ctx.lineDashOffset=-t*40;ctx.lineCap='butt';ctx.lineWidth=6;ctx.strokeStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx,vh);ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash(NODASH);
  if(label){ctx.font='900 13px '+FONT;const tw=ctx.measureText(label).width,w=tw+38,h=24,yy=Math.round(vh*.3),xx=sx+w+14>vw?sx-w-8:sx+8;
    ctx.fillStyle=INK;ctx.beginPath();rr(ctx,xx,yy+3,w,h,12);ctx.fill();ctx.fillStyle=color;ctx.beginPath();rr(ctx,xx,yy,w,h,12);ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=INK;ctx.stroke();
    const fx=xx+9,fy=yy+5;ctx.fillStyle='#fff';ctx.fillRect(fx,fy,12,9);ctx.fillStyle=INK;for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2)ctx.fillRect(fx+i*3,fy+j*3,3,3);ctx.fillRect(fx-1.5,fy,1.5,15);
    ctx.fillStyle='#fff';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(label,xx+28,yy+h/2+1)}
  ctx.restore();
}
function drawWarning(ctx,x,y,t,ang){
  t=t==null?performance.now()/1000:t;const pu=.5+.5*Math.sin(t*12),s=1+.08*pu;
  ctx.save();ctx.translate(x,y);
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.35*pu;blit(ctx,glowSpr('rgba(255,50,40,1)'),0,0,.55);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  if(ang!=null){ctx.save();ctx.rotate(ang);ctx.fillStyle='#ff3b3b';ctx.strokeStyle=INK;ctx.lineWidth=3;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(30,0);ctx.lineTo(19,-8);ctx.lineTo(19,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
  ctx.scale(s,s);ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(17,13);ctx.lineTo(-17,13);ctx.closePath();
  ctx.lineWidth=7;ctx.strokeStyle=INK;ctx.stroke();ctx.fillStyle='#ffcf33';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#ff3b3b';ctx.stroke();
  ctx.fillStyle=INK;ctx.font='900 19px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('!',0,3);
  ctx.restore();
}

/* Parachute canopy above the ship (screen space). op = opening 0..1, fade = 0..1 near the end */
function drawChute(ctx,x,y,spx,t,op,fade){const w=spx*1.05*op,h=w*.5,cy=y-spx*(.55+.5*op),sw=Math.sin(t*1.6)*.07;if(w<4)return;
  ctx.save();ctx.globalAlpha=fade;ctx.strokeStyle=INK;ctx.lineWidth=Math.max(1,spx*.012);ctx.beginPath();for(const k of[-1,-.35,.35,1]){ctx.moveTo(x+k*spx*.06,y-spx*.08);ctx.lineTo(x+Math.cos(sw)*k*w*.5,cy+Math.sin(sw)*k*w*.5)}ctx.stroke();
  ctx.translate(x,cy);ctx.rotate(sw);const dome=g=>{g.moveTo(-w/2,0);g.bezierCurveTo(-w/2,-h*1.3,w/2,-h*1.3,w/2,0);g.quadraticCurveTo(w/4,-h*.18,0,0);g.quadraticCurveTo(-w/4,-h*.18,-w/2,0);g.closePath()};
  ctx.lineWidth=Math.max(1.5,spx*.02);sh(ctx,'#e8343f',dome,ctx.lineWidth);clipDo(ctx,dome,()=>{ctx.fillStyle='#ffffff';for(const k of[-.3,.1])ctx.fillRect(k*w,-h*1.2,w*.16,h*1.3);ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ell(ctx,-w*.18,-h*.6,w*.1,h*.25,.5);ctx.fill()});
  sh(ctx,null,dome,ctx.lineWidth);ctx.restore()}
/* Charge Cannon power meter (screen space): c = charge 0..1; the gold band at the top is the PERFECT zone */
function drawCharge(ctx,x,y,h,c,t){const w=Math.max(16,h*.14),pz=.07;ctx.save();ctx.lineJoin='round';
  ctx.fillStyle=INK;ctx.beginPath();rr(ctx,x-w/2-3,y-h-3,w+6,h+6,w*.5);ctx.fill();ctx.fillStyle='#2a2e38';ctx.beginPath();rr(ctx,x-w/2,y-h,w,h,w*.4);ctx.fill();
  ctx.fillStyle='#ffcf33';ctx.fillRect(x-w/2+2,y-h+2,w-4,h*pz);
  const gr=ctx.createLinearGradient(0,y,0,y-h);gr.addColorStop(0,'#5fd36b');gr.addColorStop(.6,'#ffd23f');gr.addColorStop(1,'#ff6a2e');ctx.fillStyle=gr;const fh=(h-4)*c;ctx.fillRect(x-w/2+2,y-2-fh,w-4,fh);
  if(c>1-pz){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.5+.5*Math.sin(t*25);blit(ctx,glowSpr('rgba(255,220,100,1)'),x,y-h,w/30);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=3;ctx.beginPath();poly(ctx,[x+w/2+3,y-2-fh,x+w/2+13,y-8-fh,x+w/2+13,y+4-fh]);ctx.fill();ctx.stroke();
  ctx.font='900 12px "Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=4;ctx.strokeText('POWER',x,y-h-6);ctx.fillStyle='#fff';ctx.fillText('POWER',x,y-h-6);ctx.restore()}
/* Style-tab card icon: kind 'hat' | 'trail' | 'paint', drawn into a size x size box centred at 0,0 */
function drawCosIcon(g,kind,id,size,t){g.save();g.lineJoin='round';g.lineCap='round';const k=size/60;g.scale(k,k);LW=1.4;
  if(kind==='hat'){LW=1.6;pig(g,0,14,15,t||0,{wob:.2});if(id)drawHat(g,id,0,14,15,t||0)}
  else if(kind==='paint'){LW=1.2;g.scale(1.05,1.05);g.translate(-4,0);drawBody(g,3,0,t||0,id);}
  else{const pts=[];for(let i=0;i<9;i++)pts.push([-24+i*6,14-i*3.2+Math.sin(i*.9)*3]);
    if(!id){g.fillStyle='rgba(120,120,130,.5)';for(const q of pts){g.beginPath();g.arc(q[0],q[1],3.5,0,TAU);g.fill()}}
    pts.forEach((q,i)=>{const c=RAINBOW[i%6];switch(id){
      case 1:blit(g,featherSpr(),q[0],q[1],.18,i*.7);break;
      case 2:g.strokeStyle=i%2?'#bfe8ff':'#ffffff';g.lineWidth=1.6;g.beginPath();g.arc(q[0],q[1],2+i*.35,0,TAU);g.stroke();break;
      case 3:g.fillStyle=c;g.save();g.translate(q[0],q[1]);g.rotate(i);g.fillRect(-2.5,-1.5,5,3);g.restore();break;
      case 4:g.fillStyle=i%3?'#ffe066':'#ffffff';g.beginPath();star(g,q[0],q[1],3.2,4,.4);g.fill();break;
      case 5:g.globalAlpha=.85;g.fillStyle=c;g.beginPath();g.arc(q[0],q[1],4,0,TAU);g.fill();g.globalAlpha=1;break;
      case 6:g.globalAlpha=.3+i*.08;g.fillStyle=i>6?'#ffffff':'#7fdcff';g.beginPath();g.arc(q[0],q[1],1.5+i*.4,0,TAU);g.fill();g.globalAlpha=1;break}})}
  g.restore()}
return{setMud:m=>{MUD=m},setDepth:d=>{DEPTH=d?1:0},setWall:w=>{WALL=w},setLandmarks:a=>{LMK=a},drawGoalX,setCharge:c=>{CHG=c},drawCharge,setQuality,drawCosIcon,drawGoalLine,drawWarning,drawScene,spawnFx,updateFx,clearFx,drawShip,drawPartIcon,drawTitleBg,objK,
  /* extras */cradle:(gear,ang,sc)=>{const i=gear.launcher?gear.launcher[0]:0,Lm=shipPx(gear,sc||14)/(sc||14);return cradle(i,ang,Lm,Lm*BL/lay(gear).len)},shipPx,fitPx};
})();
