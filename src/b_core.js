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
  squeal(){if(gate('squeal',400)){tone(620,.2,'sawtooth',.045,2.1);tone(930,.16,'square',.025,1.7,.04)}},
  splat(){noise(.22,420,'lowpass',.35,.35);tone(110,.12,'sine',.12,.6)},
  sonic(){noise(.6,200,'lowpass',.55,.3);tone(70,.5,'sine',.3,.5)},
  mile(){tone(988,.08,'square',.04);tone(1319,.14,'square',.04,0,.08)},
  loop(){tone(700,.1,'triangle',.06,1.5)},
  warn(){if(gate('warn',700)){tone(880,.06,'square',.03);tone(880,.06,'square',.03,0,.1)}},
  bounce(){tone(260,.25,'sine',.12,2.2);noise(.1,900,'lowpass',.15)},
  dust(){noise(.9,600,'bandpass',.12,.4);tone(320,.5,'sine',.03,.6)}
};
/* ===== music: tiny step sequencer, all synthesized, scheduled ~0.2 s ahead on the audio clock.
   Ticked from the frame loop, so system pause (frame loop stops + AC.suspend) and mute (AC.suspend / live()) silence it at once. */
const MUS=(()=>{
  const NN={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
  const hz=m=>440*Math.pow(2,(m-69)/12),mid=s=>{const m=/^([A-G]#?)(\d)$/.exec(s);return m?NN[m[1]]+12*(+m[2]+1):null};
  const mel=a=>a.map(b=>b.split(' ').map(s=>s==='.'?null:mid(s)));
  /* chords: [root midi, third, fifth] ; melodies: 8 eighth-note slots per bar */
  const SONGS={
    farm:{bpm:100,swing:.16,ch:[[43,47,50],[48,52,55],[50,54,57],[43,47,50],[40,43,47],[48,52,55],[50,54,57],[43,47,50]],
      mel:mel(['B4 . D5 . G5 . D5 B4','C5 . E5 . G5 . E5 C5','A4 . D5 . F#5 . E5 D5','B4 D5 B4 G4 . . . .','E5 . G5 . B5 . G5 E5','E5 . C5 . G4 . A4 B4','C5 . A4 . D5 . F#5 .','G5 . D5 . G4 . . .'])},
    flight:{bpm:126,swing:0,ch:[[45,48,52],[41,45,48],[48,52,55],[43,47,50],[45,48,52],[41,45,48],[43,47,50],[40,44,47]],
      mel:mel(['A4 . C5 E5 . D5 C5 .','A4 . C5 F5 . E5 C5 .','G4 . C5 E5 . G5 E5 .','D5 . B4 G4 . B4 D5 .','E5 . A5 . G5 E5 D5 .','C5 . F5 . E5 C5 A4 .','B4 . D5 . G5 . F5 .','E5 . G#5 . B5 . . .'])}
  };
  let bus=null,lp=null,want=null,cur=null,sw=0,step=0,nt=0,lvl=0;
  function v(f,t,d,type,vol,dest){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.setTargetAtTime(0,t+d*.6,d*.25);o.connect(g).connect(dest||bus);o.start(t);o.stop(t+d*2+.05)}
  function drum(k,t,vol){if(k==='kick'){const o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.connect(g).connect(bus);o.start(t);o.stop(t+.2);return}
    const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),d=k==='hat'?.04:.12;s.buffer=noiseBuf;f.type=k==='hat'?'highpass':'bandpass';f.frequency.value=k==='hat'?7000:1800;
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f).connect(g).connect(bus);s.start(t,Math.random()*1.5);s.stop(t+d+.02)}
  function play(S,st,t,sd){
    const bar=(st>>4)%S.ch.length,s=st&15,c=S.ch[bar],m=S.mel[bar][s>>1],on8=!(s&1);
    if(cur==='farm'){
      if(s%4===0)v(hz(s%8===0?c[0]:c[2]),t,sd*3,'triangle',.11);                       // oom-pah bass
      if(s%4===2)for(const n of c)v(hz(n+12),t,sd*1.2,'square',.012,lp);              // off-beat strum
      if(on8)drum('hat',t,s%4===2?.035:.018);if(s===0||s===8)drum('kick',t,.12);
      if(m&&on8&&(st>>7)%2===1)v(hz(m),t,sd*1.8,'triangle',.05);                      // tune every other pass
      else if(m&&on8&&s%4===0)v(hz(m),t,sd*1.5,'sine',.03);
    }else{
      v(hz(c[0]-12+(s%4===2?12:0)),t,sd*.9,'square',.035,lp);                           // driving 16th bass
      if(on8)drum('hat',t,s%4===2?.04:.02);
      if(lvl>=1){if(s%4===0)drum('kick',t,.16);if(s===4||s===12)drum('snare',t,.07)}
      if(lvl>=3)v(hz(c[[0,1,2,1][s%4]]+24),t,sd*.8,'square',.014,lp);                  // arpeggio
      if(lvl>=5&&m&&on8)v(hz(m),t,sd*2.2,'triangle',.055);                              // lead
      if(lvl>=7&&m&&on8)v(hz(m+12),t,sd*1.2,'sine',.02);                                // sparkle
    }
  }
  return{
    play(n){if(want!==n){want=n;sw=1;if(bus&&AC)bus.gain.setTargetAtTime(0,AC.currentTime,.05)}},
    level(n){lvl=n},
    stop(){this.play(null)},
    tick(){
      if(!AC||!noiseBuf||!live())return;
      if(!bus){lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;bus=AC.createGain();bus.gain.value=0;lp.connect(bus);bus.connect(AC.destination)}
      const ct=AC.currentTime;
      if(sw){if(bus.gain.value>.02)return;sw=0;cur=want;step=0;nt=ct+.06;if(cur)bus.gain.setTargetAtTime(.5,ct,.15)}
      if(!cur)return;
      const S=SONGS[cur],sd=60/(S.bpm+(cur==='flight'?Math.max(0,lvl-5)*4:0))/4;
      if(nt<ct-.1)nt=ct+.03;                                                             // after a stall: skip ahead, never burst
      while(nt<ct+.2){play(S,step,nt+((step&2)&&S.swing?sd*S.swing:0),sd);nt+=sd;step++}
    }
  };
})();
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
