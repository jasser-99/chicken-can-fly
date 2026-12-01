const KEY='chickenfly-v1';
/* ===== Playables SDK wrapper ===== */
const SDK=(()=>{
  const y=window.ytgame,on=!!(y&&y.IN_PLAYABLES_ENV);
  const tryit=f=>{try{return f()}catch(e){}};
  return{on,
    firstFrame(){on&&tryit(()=>y.game.firstFrameReady())},
    ready(){on&&tryit(()=>y.game.gameReady())},
    async load(){try{const s=on?await y.game.loadData():localStorage.getItem(KEY);return s?JSON.parse(s):{}}catch(e){return{}}},
    save(o){const s=JSON.stringify(o);tryit(()=>on?y.game.saveData(s):localStorage.setItem(KEY,s))},
    score(v){on&&tryit(()=>y.engagement.sendScore({value:Math.round(v)}))},
    onPause(cb){if(on)tryit(()=>y.system.onPause(cb));else document.addEventListener('visibilitychange',()=>{if(document.hidden)cb()})},
    onResume(cb){if(on)tryit(()=>y.system.onResume(cb));else document.addEventListener('visibilitychange',()=>{if(!document.hidden)cb()})},
    async interstitial(){if(!on)return false;try{await y.ads.requestInterstitialAd();return true}catch(e){return false}},
    audioOn(){return on?tryit(()=>y.system.isAudioEnabled())!==false:true},
    onAudio(cb){on&&tryit(()=>y.system.onAudioEnabledChange(cb))},
    async rewarded(id){if(!on)return false;try{return !!(await y.ads.requestRewardedAd(id))}catch(e){return false}},
    logError(){on&&tryit(()=>y.health.logError())}
  };
})();
window.addEventListener('error',()=>SDK.logError());
const $=id=>document.getElementById(id);
const cv=$('cv'),cx=cv.getContext('2d');
const fmt=n=>Math.round(n).toLocaleString('en-US');
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k;
let W=0,H=0,DPR=1;

/* ===== audio (all synthesized) ===== */
let AC=null,userMute=false,ytAudio=SDK.audioOn(),noiseBuf=null,loops=null,lastS={};
const muted=()=>userMute||!ytAudio;
function unlockAudio(){
  if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
    const len=AC.sampleRate*2;noiseBuf=AC.createBuffer(1,len,AC.sampleRate);const d=noiseBuf.getChannelData(0);let b=0;for(let i=0;i<len;i++){b=b*.6+(Math.random()*2-1)*.4;d[i]=b}
    const mk=(type,f)=>{const s=AC.createBufferSource();s.buffer=noiseBuf;s.loop=true;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;const g=AC.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(AC.destination);s.start();return{g,f:fl}};
    loops={wind:mk('bandpass',500),rocket:mk('lowpass',420)}}
  if(AC.state==='suspended'&&!muted())AC.resume();
}
const live=()=>!muted()&&AC&&AC.state==='running';
function gate(k,ms){const n=performance.now();if(n-(lastS[k]||0)<ms)return false;lastS[k]=n;return true}
function tone(f,d=.1,type='square',v=.05,slide=0,delay=0){if(!live())return;const t0=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t0+d);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.006);g.gain.exponentialRampToValueAtTime(.0001,t0+d);o.connect(g).connect(AC.destination);o.start(t0);o.stop(t0+d+.03)}
function noise(d=.2,freq=1000,type='lowpass',v=.2,sweep=0,delay=0){if(!live())return;const t0=AC.currentTime+delay,s=AC.createBufferSource();s.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,t0);if(sweep)f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*sweep),t0+d);const g=AC.createGain();g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);s.connect(f).connect(g).connect(AC.destination);s.start(t0,Math.random());s.stop(t0+d+.03)}
function setLoop(name,vol,freq){if(!loops)return;const L=loops[name],t=AC.currentTime;L.g.gain.setTargetAtTime(live()?vol:0,t,.06);if(freq)L.f.frequency.setTargetAtTime(freq,t,.08)}
function loopsOff(){if(loops)for(const k in loops)setLoop(k,0)}
const SND={
  click(){tone(660,.05,'square',.04)},
  buy(){tone(880,.07,'square',.05);tone(1320,.12,'square',.05,0,.07);noise(.08,6000,'highpass',.06,0,.02)},
  no(){tone(180,.12,'sawtooth',.05,.7)},
  launch(){noise(.35,700,'lowpass',.35,.25);tone(140,.25,'sine',.25,.4)},
  coin(){if(gate('coin',45)){tone(1250,.06,'square',.035);tone(1870,.09,'square',.03,0,.05)}},
  fuel(){tone(520,.08,'triangle',.08,1.6);tone(780,.1,'triangle',.06,0,.07)},
  hit(){noise(.25,900,'lowpass',.35,.3);tone(220,.15,'sawtooth',.06,.5)},
  balloon(){noise(.06,3000,'highpass',.2);tone(500,.18,'sine',.08,2)},
  boom(){noise(1.1,1200,'lowpass',.5,.08);tone(90,.6,'sine',.3,.4)},
  stage(){tone(300,.08,'square',.06,.5);noise(.12,2500,'bandpass',.12)},
  boost(){noise(.5,500,'bandpass',.35,6);tone(200,.4,'sawtooth',.05,3)},
  layer(){[523,659,784,1047].forEach((f,i)=>tone(f,.16,'square',.045,0,i*.08))},
  space(){[392,523,659,784,1047,1319].forEach((f,i)=>tone(f,.35,'triangle',.07,0,i*.12))},
  land(){noise(.35,300,'lowpass',.4,.4)},
  sonic(){noise(.6,200,'lowpass',.55,.3);tone(70,.5,'sine',.3,.5)},
  mile(){tone(988,.08,'square',.04);tone(1319,.14,'square',.04,0,.08)},
  loop(){tone(700,.1,'triangle',.06,1.5)}
};
function sndIcon(){return muted()?'<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>':'<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'}
function refreshSnd(){for(const id of['tSnd','hSnd'])$(id).innerHTML=sndIcon()}
SDK.onAudio(on=>{ytAudio=on;if(AC){if(muted())AC.suspend();else AC.resume()}refreshSnd()});

/* ===== save ===== */
let save={cash:0,day:1,gear:{launcher:0,body:0,engine:0,stages:0,fins:0,boost:0},best:{alt:0,dist:0,spd:0,time:0},miles:{alt:0,dist:0,spd:0,time:0},space:0,tut:{},mute:false};
function persist(){save.lastT=Date.now();SDK.save(save)}
const DESC={
  launcher:['Rubber band power. It\'s a start.','Hurls you twice as hard.','BOOM. Goes in a straight line.','Pressurised piston launch.','Magnetic rails. Very fast.'],
  body:['Soggy, draggy, flimsy.','Rounder. Survives a bird or two.','Smooth tin with a window.','Sleek alloy. Cuts the air.','Space-grade. Barely any drag.'],
  engine:['No rocket yet.','Shake it up. 2.6s of fizz.','A real rocket. Sort of.','Serious thrust.','Space-class thrust.'],
  stages:['One rocket stage.','Two stages. First drops off empty.','Three stages for the long climb.'],
  fins:['Barely steer.','Steer faster, glide a little.','Steady steering and lift.','Glide for kilometers.','Maximum lift and control.'],
  boost:['No emergency boosts.','One instant kick (tap BOOST).','Two kicks.','Three kicks.']
};
const CAT={launcher:'Launcher',body:'Body',engine:'Engine',stages:'Stages',fins:'Fins',boost:'Boosts'};
