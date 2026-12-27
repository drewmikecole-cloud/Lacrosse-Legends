'use strict';

const StadiumAudio=(()=>{
 const storageKey='lacrosse-legends-audio';
 let enabled=true;
 try{enabled=localStorage.getItem(storageKey)!=='off';}catch{}
 let audio,master,music,crowd,crowdTone,crowdPan,noise,playlist;
 let energy=0,excitation=0,lastAudioTick=-Infinity;
 const sideExcitement=[0,0],reaction={energy:0,sections:[0,0],clock:0};
 let menuWasPlaying=false,shownPulse=-1,trackedMatch=null;
 const events={draw:.16,shot:.28,save:.45,ping:.39,goal:.95,check:.17,whistle:.10,break:.32,final:.64};
 function track(match){
  if(match===trackedMatch)return;
  trackedMatch=match;
  energy=excitation=reaction.energy=reaction.clock=0;
  sideExcitement.fill(0);reaction.sections.fill(0);
 }
 function crowdState(){return reaction;}
 function unlock(){
  try{
   if(!audio){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!enabled)return;
    audio=new Audio();
    const limiter=audio.createDynamicsCompressor();
    limiter.threshold.value=-16;
    limiter.ratio.value=5;
    limiter.connect(audio.destination);
    master=audio.createGain();master.gain.value=enabled ? .58:0;master.connect(limiter);
    music=audio.createGain();music.gain.value=0;music.connect(master);
    noise=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);
    const signal=noise.getChannelData(0);
    for(let i=0;i<signal.length;i++)signal[i]=Math.random()*2-1;
    playlist=createMenuPlaylist(audio,music,syncTitleAudio);
    setupCrowd();
   }
   if(enabled){
    if(audio.state!=='running'&&audio.state!=='closed')audio.resume().catch(()=>{});
    if(!trackedMatch&&!document.hidden)playlist?.start();
   }
  }catch{}
 }
 function setupCrowd(){
  crowd=audio.createGain();crowd.gain.value=0;
  crowdPan=audio.createStereoPanner?.();
  if(crowdPan){crowd.connect(crowdPan);crowdPan.connect(master);}
  else crowd.connect(master);
  crowdTone=audio.createBiquadFilter();crowdTone.type='lowpass';crowdTone.frequency.value=760;
  crowdTone.connect(crowd);
  for(const [center,width,volume] of [[410,.42,.8],[960,.55,.48],[1800,.65,.16]]){
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   source.buffer=noise;source.loop=true;
   filter.type='bandpass';filter.frequency.value=center;filter.Q.value=width;
   gain.gain.value=volume;
   source.connect(filter);filter.connect(gain);gain.connect(crowdTone);source.start(0,Math.random()*3);
   const swell=audio.createOscillator(),depth=audio.createGain();
   swell.frequency.value=.18+Math.random()*.55;depth.gain.value=volume*.24;
   swell.connect(depth);depth.connect(gain.gain);swell.start();
  }
 }
 function tone(target,when,length,{frequency,end=frequency,gain=.14,type='triangle',attack=.012}){
  const voice=audio.createOscillator(),level=audio.createGain();
  voice.type=type;
  voice.frequency.setValueAtTime(frequency,when);
  if(frequency!==end)voice.frequency.exponentialRampToValueAtTime(end,when+length*.76);
  level.gain.setValueAtTime(.0001,when);
  level.gain.exponentialRampToValueAtTime(gain,when+Math.min(attack,length*.5));
  level.gain.exponentialRampToValueAtTime(.0001,when+length);
  voice.connect(level);level.connect(target);
  voice.start(when);voice.stop(when+length+.01);
 }
 function noiseHit(target,when,length,frequency,volume,filterType='bandpass'){
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
  src.buffer=noise;filter.type=filterType;filter.frequency.value=frequency;
  gain.gain.setValueAtTime(volume,when);
  gain.gain.exponentialRampToValueAtTime(.0001,when+length);
  src.connect(filter);filter.connect(gain);gain.connect(target);
  src.start(when,Math.random()*2,length);src.stop(when+length);
 }
 function cue(key,side,match){
  if(match)track(match);
  const amount=events[key]||0;
  excitation=Math.min(1,excitation+amount);
  if(side===0||side===1)sideExcitement[side]=Math.min(1,sideExcitement[side]+amount);
  else for(const s of [0,1])sideExcitement[s]=Math.min(1,sideExcitement[s]+amount*.32);
  if(!audio||!enabled||audio.state!=='running')return;
  const now=audio.currentTime+.007;
  if(['whistle','break','final'].includes(key)){
   const pattern=key==='whistle'?[0]:key==='break'?[0,.15]:[0,.14,.28];
   for(const [i,offset] of pattern.entries()){
    const length=i===pattern.length-1 ? .145:.09;
    tone(master,now+offset,length,{frequency:2440+i*120,end:2790+i*60,gain:.078,type:'sine',attack:.004});
    tone(master,now+offset,length,{frequency:2900+i*60,end:2640,gain:.025,type:'triangle',attack:.008});
    noiseHit(master,now+offset,length,3100,.045);
   }
   return;
  }
  const effect={pass:[420,.08],catch:[245,.10],shot:[120,.10],check:[86,.11],ping:[2080,.17],save:[350,.13],draw:[310,.09]}[key];
  if(effect){
   tone(master,now,effect[1],{frequency:effect[0],end:effect[0]*.72,gain:.065});
   if(key!=='ping')noiseHit(master,now,.075,key==='shot'?600:270,.065);
  }
  if(['goal','save','ping'].includes(key)){
   const big=key==='goal';
   const turnout=match?.practice ? .32 : match?.scrimmage ? .66 : 1;
   for(let i=0;i<(big?10:4);i++){
    const delay=.06+i*(big ? .105:.07)+Math.random()*.09;
    noiseHit(master,now+delay,.07,1080+Math.random()*850,(big ? .065:.029)*turnout);
    if(i%2===0){
     const length=.2+Math.random()*.24,frequency=300+Math.random()*355;
     tone(master,now+delay,length,{frequency,end:frequency*(i%4===0?1.28:.84),gain:(big ? .031:.018)*turnout,type:'triangle',attack:.075});
    }
   }
  }
 }
 function update(match,dt){
  track(match);
  const decay=Math.exp(-dt*.92);
  excitation*=decay;
  for(const side of [0,1])sideExcitement[side]*=decay;
  const playing=!!match?.running&&!match.menu&&!document.hidden;
  const nearNet=match?.owner?Math.abs(match.owner.x-(match.owner.side?T.goalInset:T.width-T.goalInset)):Infinity;
  const closeLate=match&&match.quarter>=4&&Math.abs(match.scores[0]-match.scores[1])<=2&&match.time<50;
  const pressure=playing&&!match.face&&!match.wait?
   Math.max(0,1-nearNet/155)*.24+(match.shot<8 ? .13:0)+(closeLate ? .13:0):0;
  const audience=match?.practice ? .26:match?.scrimmage ? .62:1;
  const rivalry=match?.rivalryLevel??0;
  const naturally=playing?Math.min(1,.12+pressure+excitation+rivalry*.09)*audience:0;
  energy+=(naturally-energy)*(1-Math.exp(-dt*(naturally>energy?8:2.6)));
  const beat=playing? .94+.06*Math.sin(match.clock*5):1;
  const visual=match?Math.round(energy*beat*100):0;
  reaction.energy=visual/100;
  if(playing)reaction.clock+=dt;
  for(const side of [0,1]){
   const target=playing?Math.min(1,energy*.67+sideExcitement[side]*.55*audience):0;
   reaction.sections[side]+=(target-reaction.sections[side])*(1-Math.exp(-dt*6));
  }
  if(visual!==shownPulse){
   shownPulse=visual;
   document.getElementById('match').style.setProperty('--stadium-energy',String(visual/100));
  }
  if(!audio||audio.state!=='running')return;
  const now=audio.currentTime;
  if(now-lastAudioTick<.06)return;
  lastAudioTick=now;
  const menu=enabled&&!match&&!document.hidden;
  master.gain.setTargetAtTime(enabled&&!document.hidden ? .58:0,now,.10);
  music.gain.setTargetAtTime(menu ? .26*matchSettings.musicVolume/100:0,now,menu ? .22:.085);
  crowd.gain.setTargetAtTime(enabled&&playing?(.10+reaction.energy*.6+rivalry*.04)*audience:0,now,.18);
  crowdTone.frequency.setTargetAtTime(720+reaction.energy*2350,now,.16);
  crowdPan?.pan.setTargetAtTime((reaction.sections[1]-reaction.sections[0])*.65,now,.20);
  if(menu&&!menuWasPlaying)playlist?.start();
  else if(!menu&&menuWasPlaying)playlist?.stop();
  menuWasPlaying=menu;
 }
 function visibility(){
  lastAudioTick=-Infinity;
  if(audio&&document.hidden){
   master.gain.setTargetAtTime(0,audio.currentTime,.045);
   playlist?.stop(true);
   menuWasPlaying=false;
  }
 }
 function toggle(){
  enabled=!enabled;
  try{localStorage.setItem(storageKey,enabled?'on':'off');}catch{}
  if(enabled)unlock();
  else{playlist?.stop();menuWasPlaying=false;}
  syncTitleAudio();
 }
 function titleAudioLabel(){return enabled&&playlist?.playing()?'Mute Music':'Play Music';}
 function syncTitleAudio(){
  const button=document.querySelector('[data-franchise="title-audio"]');
  if(button)button.textContent=titleAudioLabel();
 }
 function titleAudio(){
  if(!enabled||playlist?.playing())toggle();
  else unlock();
 }
 function buttonMarkup(){
  return '<button class="quiet" type="button" data-franchise="audio" aria-pressed="'+enabled+'">Audio '+(enabled?'on':'off')+'</button>';
 }
 return {unlock,cue,update,crowdState,toggle,buttonMarkup,visibility,titleAudio,titleAudioLabel};
})();
