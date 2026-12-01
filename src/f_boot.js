let sysPaused=false;
SDK.onPause(()=>{sysPaused=true;try{loopsOff()}catch(e){}if(AC&&AC.state==='running')AC.suspend()});
SDK.onResume(()=>{sysPaused=false;last=performance.now();if(AC&&!muted())AC.resume()});
let last=performance.now(),first=true,loaded=false,readySent=false,avgMs=16,flyMs=16,qCool=0;
function frame(now){if(sysPaused&&!first){last=now;requestAnimationFrame(frame);return}const raw=now-last,dt=Math.min(.1,raw/1000);last=now;avgMs+=(Math.min(100,raw)-avgMs)*.05;
  /* auto quality: during flight, if frames average over 28 ms (under ~35 fps) for about half a second, step down one tier
     (DPR 2 -> 1 -> low-quality art -> 0.75x scale). A cooldown after each step lets caches rebuild before judging again. */
  if(screen==='fly'&&!paused&&qTier<3){flyMs+=(Math.min(120,raw)-flyMs)*.12;qCool-=raw;
    if(qCool<=0&&flyMs>28){let n=qTier+1;if(n===1&&DPR<=1)n=2;setQTier(n);save.qTier=qTier;flyMs=16;qCool=1500}}else{flyMs=16;if(qCool<600)qCool=600}
  try{update(dt);MUS.tick();draw(now/1000)}catch(e){console.error(e);SDK.logError()}if(first){first=false;SDK.firstFrame()}if(loaded&&!readySent&&!first){readySent=true;SDK.ready()}requestAnimationFrame(frame)}
window.__quality=n=>{setQTier(n);save.qTier=qTier};
window.__dbg=()=>({qTier,coins:S&&S.coins,cam:{...cam},W,H,DPR,screen,aiming,st:S&&S.st,end:S&&S.end,x:S&&S.x,y:S&&S.y,vx:S&&S.vx,vy:S&&S.vy,alt:S&&S.maxAlt,warp,cash:save.cash,day:save.day,chap:save.chap,rp:save.rp,fuel:S&&S.stages,stage:S&&S.stage,boosts:S&&S.boosts});
window.__give=(c,rp)=>{save.cash+=c;save.rp+=rp||0;persist();if(screen==='hangar')renderHangar()};
resize();
/* playtest helpers (browser only; never run inside YouTube): #newgame starts a fresh save, #money keeps cash and research topped up, #flat shows the old flat ground. Combine as #newgame-money */
window.__rich=!SDK.on&&/money/.test(location.hash);window.__flat=!SDK.on&&/flat/.test(location.hash);try{ART.setDepth(!window.__flat)}catch(e){}
if(!SDK.on&&/newgame/.test(location.hash)){try{localStorage.removeItem(KEY);history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
SDK.load().then(d=>{const base=newSave();save=Object.assign(base,d||{});for(const k of['own','best','miles','st','tut','rs','ach'])save[k]=Object.assign(base[k]&&typeof base[k]==='object'?JSON.parse(JSON.stringify(newSave()[k])):{},d&&d[k]||{});userMute=!!save.mute;if(window.__rich){save.cash=Math.max(save.cash,1e9);save.rp=Math.max(save.rp,1e6)}try{refreshUnits()}catch(e){}if(save.qTier)setQTier(save.qTier);if(save.chapV!==4){/* v4: Act 1 = goal stages + hay-bale wall, re-spaced sky chapters. Saves that had reached the sky (v2, or v3 past its 5 landmarks) stay in Act 2, recounted from best height; others replay Act 1 with their gear */
  const sky=save.chapV===2&&save.st.flights>0||save.chapV===3&&save.chap>=5;save.chap=sky?NL+CHAPTERS.filter(c=>c.k==='alt'&&save.best.alt>=c.y).length:0;if(!sky)save.g1=[];save.chapV=4}if(save.lastT&&Date.now()-save.lastT>8*3600e3&&save.st.flights>0){save.wb=1;save.wbShown=0}refreshSnd();goTitle();loaded=true});
requestAnimationFrame(frame);
}
</script></body></html>
