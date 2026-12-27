'use strict';

const FILM_CLIP_MS=2800;
const FILM_CLIPS=[
 {name:'The early slide',detail:'Move the ball before the second defender closes the lane.',
  routes:[[43,69,89,58],[119,24,133,36],[161,74,166,60],[89,44,110,54],[146,50,129,53],[171,37,149,40]],
  pass:[0,1,2]},
 {name:'The first outlet',detail:'Take away the short outlet before they can start the break.',
  routes:[[174,51,176,52],[138,64,112,76],[105,34,55,31],[128,48,130,65],[93,60,82,52],[59,46,42,30]],
  pass:[0,1,2]},
 {name:'The crease cut',detail:'Watch the cutter as soon as the ball moves behind the cage.',
  routes:[[192,71,194,59],[111,26,129,36],[98,77,159,56],[150,44,146,59],[115,60,133,64],[164,34,160,36]],
  pass:[0,2,1]}
];

function filmRoomScene(context,clip,progress,teams){
 const paint=(color,x,y,w,h)=>{context.fillStyle=color;context.fillRect(Math.round(x),Math.round(y),w,h);};
 paint('#151b29',0,0,336,166);
 for(let x=0;x<336;x+=24)paint('#202838',x,0,2,130);
 paint('#282f40',0,122,336,44);
 paint('#394159',0,122,336,2);
 paint('#0e1421',48,9,240,120);
 paint('#4c6173',52,13,232,111);
 paint('#18232f',55,16,226,105);
 paint('#8de9c9',273,116,4,2);
 for(const x of [23,303]){
  paint('#263446',x-8,21,20,48);
  paint('#47546b',x,25,3,31);
  paint('#87a2ab',x-4,26,2,17);
 }
 context.save();
 context.translate(63,22);
 context.beginPath();context.rect(0,0,210,90);context.clip();
 for(let x=0;x<210;x+=21)paint(x%42?'#255d46':'#2d694e',x,0,21,90);
 context.strokeStyle='#b9e3b7';
 context.lineWidth=1;
 context.strokeRect(.5,.5,209,89);
 for(const x of [70.5,140.5]){
  context.beginPath();context.moveTo(x,1);context.lineTo(x,89);context.stroke();
 }
 for(const x of [22,181]){
  context.beginPath();context.arc(x,45,11,0,Math.PI*2);context.stroke();
  paint('#e1a475',x+(x<100?-3:1),40,2,10);
 }
 const actors=clip.routes.map(([x,y,toX,toY],i)=>{
  const t=clamp((progress-i%3*.09)*1.45,0,1);
  const eased=t*t*(3-2*t);
  return {x:x+(toX-x)*eased,y:y+(toY-y)*eased,facing:Math.sign(toX-x)||1,
   side:i<3?1:0,vx:t>0&&t<1?40:0,stride:t*5,keeper:clip===FILM_CLIPS[1]&&i===0};
 });
 context.strokeStyle='#f8da82bd';
 context.setLineDash([2,3]);
 for(const i of clip.pass.slice(1)){
  const [x,y,tx,ty]=clip.routes[i];
  context.beginPath();context.moveTo(x,y);context.lineTo(tx,ty);context.stroke();
 }
 context.setLineDash([]);
 for(const [i,actor] of actors.entries()){
  const kit=teams[actor.side];
  sprite(context,actor,kit,false,false,progress*3,[String(12+i),'','Midfield','film-'+i],i%coachSkin.length,.31);
 }
 const phase=clamp((progress-.16)*2.6,0,1.99);
 const ballFrom=actors[clip.pass[Math.floor(phase)]],ballTo=actors[clip.pass[Math.floor(phase)+1]];
 const travel=phase%1;
 const bx=ballFrom.x+(ballTo.x-ballFrom.x)*travel,by=ballFrom.y+(ballTo.y-ballFrom.y)*travel-Math.sin(travel*Math.PI)*7;
 paint('#302918',bx-1,by-6,4,4);
 paint('#ffe999',bx,by-5,2,2);
 for(let y=0;y<90;y+=3)paint('#16233326',0,y,210,1);
 context.restore();
 // The foreground seating frames the projector screen as a room.
 for(let i=0;i<6;i++){
  const x=13+i*55,y=i%2?145:139;
  paint('#0b101b',x,y+8,35,28);
  paint('#213047',x+4,y+10,27,24);
  paint('#101829',x+11,y-3,15,17);
  paint('#4f6577',x+13,y-3,10,4);
  paint('#263e54',x+6,y+7,24,7);
 }
}

function openFilmStudy(fixture,league,state,report,onStudy){
 const dialog=$('film-study');
 if(dialog.open)return;
 const prep=currentPreparation(fixture,state),canvas=dialog.querySelector('canvas');
 const context=canvas.getContext('2d'),playback=dialog.querySelector('.film-playback');
 const label=dialog.querySelector('.film-clip-label'),notes=dialog.querySelector('.film-report');
 const skip=dialog.querySelector('.film-skip'),done=dialog.querySelector('.film-done');
 const teams=[state.club,fixture.opponent].map((id,side)=>{
  const team=league.team(id);
  return {...team,uniform:jerseyColors(team,side?'home':'away')};
 });
 const first=portraitSeed(fixture.opponent)%FILM_CLIPS.length;
 const clips=FILM_CLIPS.slice(first).concat(FILM_CLIPS.slice(0,first));
 let frame=0,previous=-Infinity,clipIndex=-1,finished=false;
 notes.hidden=done.hidden=true;
 playback.hidden=skip.hidden=false;
 dialog.querySelector('.film-opponent').textContent=league.full(fixture.opponent);
 dialog.showModal();
 skip.focus();
 function reveal(){
  if(finished||!dialog.open)return;
  finished=true;
  cancelAnimationFrame(frame);
  const awarded=!prep.film;
  prep.film='studied';
  if(awarded)onStudy();
  playback.hidden=skip.hidden=true;
  notes.innerHTML=report+'<p><strong>'+escapeRoster(clips[0].name)+'</strong> · '+escapeRoster(clips[0].detail)+'</p>'+
   '<p class="film-credit">'+(awarded?'+'+PREP_FILM+' readiness':'Film already studied')+' · Ready '+readinessPercent(prep)+'%</p>';
  notes.hidden=done.hidden=false;
  done.focus();
 }
 const started=performance.now();
 function play(now){
  if(!dialog.open||finished)return;
  const elapsed=Math.max(0,now-started);
  const index=Math.floor(elapsed/FILM_CLIP_MS);
  if(index>=clips.length){reveal();return;}
  if(index!==clipIndex){
   clipIndex=index;
   label.textContent=(index+1)+' / '+clips.length+' · '+clips[index].name;
  }
  if(now-previous>=32){
   previous=now;
   filmRoomScene(context,clips[index],elapsed%FILM_CLIP_MS/FILM_CLIP_MS,teams);
  }
  frame=requestAnimationFrame(play);
 }
 skip.onclick=reveal;
 dialog.addEventListener('close',()=>{
  cancelAnimationFrame(frame);
  skip.onclick=null;
  GameMenus.focus(document.querySelector('#desk [data-prep-action="film"],#front-office:not([hidden]) [data-prep-action="film"]'));
 },{once:true});
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)reveal();
 else play(started);
}
