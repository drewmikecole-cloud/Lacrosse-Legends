'use strict';

const MATCH_SETTINGS_KEY='lacrosse-legends-match-settings-v1';
const DIFFICULTIES=[
 {name:'Rookie',level:2.40,challenge:.18,ballSecurity:-.16,stripChance:-.04,stripDelay:1.10,drawWindow:1.12,drawAdvantage:-.06,goalieReach:0,goalieTracking:1,
  description:'Looser pressure, a wider draw window, and more chances to force turnovers.'},
 {name:'Rival',level:2.95,challenge:.34,ballSecurity:-.08,stripChance:-.02,stripDelay:1.05,drawWindow:1.06,drawAdvantage:-.03,goalieReach:0,goalieTracking:1,
  description:'Quicker pressure on clears and more contested draws.'},
 {name:'Pro',level:4.90,challenge:1,ballSecurity:0,stripChance:0,stripDelay:1,drawWindow:1,drawAdvantage:0,goalieReach:0,goalieTracking:1,
  description:'Tight coverage, fast slides, and quick goalie reactions.'},
 {name:'All-Star',level:5.55,challenge:1.14,ballSecurity:.22,stripChance:.045,stripDelay:.90,drawWindow:.80,drawAdvantage:.075,goalieReach:.9,goalieTracking:1.06,
  description:'Stronger ball protection, quicker checks, tighter draws, and better saves.'},
 {name:'Legend',level:6.35,challenge:1.30,ballSecurity:.42,stripChance:.085,stripDelay:.78,drawWindow:.62,drawAdvantage:.15,goalieReach:1.85,goalieTracking:1.12,
  description:'Elite ball security, relentless stick pressure, tough draws, and goalies that punish rushed shots.'}
];
const difficultyForFixture=fixture=>DIFFICULTIES[fixture.conditions?.difficulty]??DIFFICULTIES[matchSettings.difficulty];
const LEGACY_FACE_SPEEDS=[75,150,150,200];
const OLD_METER_SPEED={min:75,max:250,step:25};
const OLD_THROW_SENSITIVITY={min:25,max:150,step:5};
const SLIDER_REVISION=2;
const METER_SPEED={min:250,max:425,step:25,initial:325};
const THROW_SENSITIVITY={min:5,max:45,step:5,initial:15};
const GOAL_REPLAY={min:0,max:100,step:25,initial:50};
const MUSIC_VOLUME={min:0,max:100,step:5,initial:100};
const CPU_OPPONENT_SPEED={min:60,max:150,step:5,initial:100};
const percentLabel=value=>value+'%';
const replayFrequencyLabel=value=>value===0?'Off':value===100?'Every goal':value+'% of goals';
const meterSpeedLabel=value=>value/100+'×';
function validSliderValue(value,{min,max,step}){
 return Number.isInteger(value)&&value>=min&&value<=max&&(value-min)%step===0;
}
function rescaleSlider(value,previous,next){
 if(!validSliderValue(value,previous))return next.initial;
 const fraction=(value-previous.min)/(previous.max-previous.min);
 return next.min+Math.round(fraction*(next.max-next.min)/next.step)*next.step;
}
const QUARTER_OPTIONS=[1,1.5,2];
let matchSettings={realism:false,warmups:true,sliderRevision:SLIDER_REVISION,difficulty:1,minutes:2,faceMeterSpeed:METER_SPEED.initial,shotMeterSpeed:METER_SPEED.initial,throwSensitivity:THROW_SENSITIVITY.initial,goalReplay:GOAL_REPLAY.initial,musicVolume:MUSIC_VOLUME.initial,cpuOpponentSpeed:CPU_OPPONENT_SPEED.initial};
try{
 const saved=JSON.parse(localStorage.getItem(MATCH_SETTINGS_KEY)||'null');
 if(saved?.realism===true)matchSettings.realism=true;
 if(typeof saved?.warmups==='boolean')matchSettings.warmups=saved.warmups;
 if(Number.isInteger(saved?.difficulty)&&DIFFICULTIES[saved.difficulty])matchSettings.difficulty=saved.difficulty;
 if(saved?.sliderRevision===SLIDER_REVISION){
  if(validSliderValue(saved.faceMeterSpeed,METER_SPEED))matchSettings.faceMeterSpeed=saved.faceMeterSpeed;
  if(validSliderValue(saved.shotMeterSpeed,METER_SPEED))matchSettings.shotMeterSpeed=saved.shotMeterSpeed;
  if(validSliderValue(saved.throwSensitivity,THROW_SENSITIVITY))matchSettings.throwSensitivity=saved.throwSensitivity;
 }else if(saved){
  const oldFace=saved.faceMeterSpeed??LEGACY_FACE_SPEEDS[saved.faceSpeed];
  matchSettings.faceMeterSpeed=rescaleSlider(oldFace,OLD_METER_SPEED,METER_SPEED);
  matchSettings.shotMeterSpeed=rescaleSlider(saved.shotMeterSpeed,OLD_METER_SPEED,METER_SPEED);
  matchSettings.throwSensitivity=rescaleSlider(saved.throwSensitivity,OLD_THROW_SENSITIVITY,THROW_SENSITIVITY);
 }
 if(validSliderValue(saved?.cpuOpponentSpeed,CPU_OPPONENT_SPEED))matchSettings.cpuOpponentSpeed=saved.cpuOpponentSpeed;
 if(validSliderValue(saved?.musicVolume,MUSIC_VOLUME))matchSettings.musicVolume=saved.musicVolume;
 if(validSliderValue(saved?.goalReplay,GOAL_REPLAY))matchSettings.goalReplay=saved.goalReplay;
 if(QUARTER_OPTIONS.includes(saved?.minutes))matchSettings.minutes=saved.minutes;
}catch{}

function saveMatchSetting(control){
 const key=control.dataset.matchSetting,value=Number(control.value);
 if(key==='realism'||key==='warmups')matchSettings[key]=control.checked;
 else if(key==='difficulty'&&Number.isInteger(value)&&DIFFICULTIES[value])matchSettings.difficulty=value;
 else if((key==='faceMeterSpeed'||key==='shotMeterSpeed')&&validSliderValue(value,METER_SPEED))matchSettings[key]=value;
 else if(key==='throwSensitivity'&&validSliderValue(value,THROW_SENSITIVITY))matchSettings[key]=value;
 else if(key==='goalReplay'&&validSliderValue(value,GOAL_REPLAY))matchSettings[key]=value;
 else if(key==='cpuOpponentSpeed'&&validSliderValue(value,CPU_OPPONENT_SPEED))matchSettings.cpuOpponentSpeed=value;
 else if(key==='musicVolume'&&validSliderValue(value,MUSIC_VOLUME))matchSettings.musicVolume=value;
 else if(key==='minutes'&&QUARTER_OPTIONS.includes(value))matchSettings.minutes=value;
 else return;
 try{localStorage.setItem(MATCH_SETTINGS_KEY,JSON.stringify(matchSettings));}catch{}
 const form=control.closest('.match-settings');
 const level=DIFFICULTIES[matchSettings.difficulty];
 form.querySelector('output[for="match-difficulty"]').textContent=level.name;
 form.querySelector('.difficulty-description').textContent=level.description;
 form.querySelector('#match-difficulty').setAttribute('aria-valuetext',level.name);
 const faceSpeed=meterSpeedLabel(matchSettings.faceMeterSpeed);
 form.querySelector('output[for="faceoff-speed"]').textContent=faceSpeed;
 form.querySelector('#faceoff-speed').setAttribute('aria-valuetext',faceSpeed);
 const shotSpeed=meterSpeedLabel(matchSettings.shotMeterSpeed);
 form.querySelector('output[for="shot-meter-speed"]').textContent=shotSpeed;
 form.querySelector('#shot-meter-speed').setAttribute('aria-valuetext',shotSpeed);
 const sensitivity=matchSettings.throwSensitivity+'%';
 form.querySelector('output[for="throw-sensitivity"]').textContent=sensitivity;
 form.querySelector('#throw-sensitivity').setAttribute('aria-valuetext',sensitivity);
 const replayFrequency=replayFrequencyLabel(matchSettings.goalReplay);
 form.querySelector('output[for="goal-replay-frequency"]').textContent=replayFrequency;
 form.querySelector('#goal-replay-frequency').setAttribute('aria-valuetext',replayFrequency);
 form.querySelector('output[for="music-volume"]').textContent=matchSettings.musicVolume+'%';
 form.querySelector('#music-volume').setAttribute('aria-valuetext',matchSettings.musicVolume+'%');
 const cpuSpeed=percentLabel(matchSettings.cpuOpponentSpeed);
 form.querySelector('output[for="cpu-opponent-speed"]').textContent=cpuSpeed;
 form.querySelector('#cpu-opponent-speed').setAttribute('aria-valuetext',cpuSpeed);
}

function matchSliderMarkup(id,title,key,range=METER_SPEED,format=meterSpeedLabel){
 const value=matchSettings[key],label=format(value);
 return '<div class="settings-control"><div class="settings-slider"><label for="'+id+'">'+title+'</label><output for="'+id+'">'+label+'</output></div>'+
  '<input id="'+id+'" type="range" min="'+range.min+'" max="'+range.max+'" step="'+range.step+'" value="'+value+
  '" aria-valuetext="'+label+'" data-match-setting="'+key+'"></div>';
}

function matchSettingsMarkup(includeTitle=true){
 const level=DIFFICULTIES[matchSettings.difficulty];
 const title=includeTitle?'<div class="front-heading"><h1>Settings</h1></div>':'';
 const jerseyButton=includeTitle?'<button class="quiet settings-jerseys" data-franchise="jerseys">Edit jerseys</button> <button class="quiet settings-jerseys" data-franchise="club-ratings">Coaches &amp; Ratings</button>':'';
 return title+'<div class="match-settings card">'+jerseyButton+'<div class="settings-controls">'+
  '<div class="settings-control settings-difficulty"><div class="settings-slider"><label for="match-difficulty">Difficulty</label><output for="match-difficulty">'+level.name+'</output></div>'+
  '<input id="match-difficulty" type="range" min="0" max="'+(DIFFICULTIES.length-1)+'" step="1" value="'+matchSettings.difficulty+'" aria-valuetext="'+level.name+'" data-match-setting="difficulty">'+
  '<p class="difficulty-description">'+level.description+'</p></div>'+
  matchSliderMarkup('cpu-opponent-speed','CPU opponent speed','cpuOpponentSpeed',CPU_OPPONENT_SPEED,percentLabel)+
  matchSliderMarkup('faceoff-speed','Faceoff meter speed','faceMeterSpeed')+
  matchSliderMarkup('shot-meter-speed','Shot meter speed','shotMeterSpeed')+
  matchSliderMarkup('throw-sensitivity','Throw aim sensitivity','throwSensitivity',THROW_SENSITIVITY,value=>value+'%')+
  matchSliderMarkup('goal-replay-frequency','Instant replay frequency','goalReplay',GOAL_REPLAY,replayFrequencyLabel)+
  matchSliderMarkup('music-volume','Music volume','musicVolume',MUSIC_VOLUME,value=>value+'%')+
  '<label class="settings-toggle"><input type="checkbox" data-match-setting="realism"'+(matchSettings.realism?' checked':'')+'>'+
  '<span><strong>Realism</strong><small>Team and individual ratings have more impact on play and simulated results.</small></span></label>'+
  '<label class="settings-toggle"><input type="checkbox" id="pregame-warmups" data-match-setting="warmups"'+(matchSettings.warmups?' checked':'')+'>'+
  '<span><strong>Pregame warmups</strong><small>Shoot around before the game.</small></span></label>'+
  '<fieldset><legend>Quarter clock</legend><div>'+QUARTER_OPTIONS.map(minutes=>
   '<label><input type="radio" name="quarter-minutes" value="'+minutes+'" data-match-setting="minutes"'+(minutes===matchSettings.minutes?' checked':'')+'><span>'+(minutes===1.5?'1 min 30 sec':minutes+' min')+'</span></label>'
  ).join('')+'</div></fieldset></div></div>';
}
