let sysPaused=false;
SDK.onPause(()=>{sysPaused=true;try{loopsOff()}catch(e){}if(AC&&AC.state==='running')AC.suspend()});
SDK.onResume(()=>{sysPaused=false;last=performance.now();if(AC&&!muted())AC.resume()});
let last=performance.now(),first=true,loaded=false,readySent=false,avgMs=16,slowN=0;
function frame(now){if(sysPaused&&!first){last=now;requestAnimationFrame(frame);return}const raw=now-last,dt=Math.min(.1,raw/1000);last=now;avgMs+=(Math.min(100,raw)-avgMs)*.05;if(screen==='fly'&&!lowRes&&DPR>1){if(raw>30)slowN+=raw;else slowN=Math.max(0,slowN-raw*.5);if(slowN>1200){lowRes=true;resize()}}
  try{update(dt);MUS.tick();draw(now/1000)}catch(e){console.error(e);SDK.logError()}if(first){first=false;SDK.firstFrame()}if(loaded&&!readySent&&!first){readySent=true;SDK.ready()}requestAnimationFrame(frame)}
window.__dbg=()=>({coins:S&&S.coins,cam:{...cam},W,H,DPR,screen,aiming,st:S&&S.st,end:S&&S.end,x:S&&S.x,y:S&&S.y,vx:S&&S.vx,vy:S&&S.vy,alt:S&&S.maxAlt,warp,cash:save.cash,day:save.day,chap:save.chap,rp:save.rp,fuel:S&&S.stages,stage:S&&S.stage,boosts:S&&S.boosts});
window.__give=(c,rp)=>{save.cash+=c;save.rp+=rp||0;persist();if(screen==='hangar')renderHangar()};
resize();
SDK.load().then(d=>{const base=newSave();save=Object.assign(base,d||{});for(const k of['own','best','miles','st','tut','rs','ach'])save[k]=Object.assign(base[k]&&typeof base[k]==='object'?JSON.parse(JSON.stringify(newSave()[k])):{},d&&d[k]||{});userMute=!!save.mute;if(save.chapV!==2){save.chap=CHAPTERS.filter(c=>save.best.alt>=c.y).length;save.chapV=2}if(save.lastT&&Date.now()-save.lastT>8*3600e3&&save.st.flights>0){save.wb=1;save.wbShown=0}refreshSnd();goTitle();loaded=true});
requestAnimationFrame(frame);
}
</script></body></html>
