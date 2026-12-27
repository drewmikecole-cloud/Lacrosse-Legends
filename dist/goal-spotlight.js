'use strict';

const GoalSpotlight=(()=>{
 const panel=document.getElementById('goal-spotlight');
 const portrait=panel.querySelector('canvas'), context=portrait.getContext('2d');
 const motion=matchMedia('(prefers-reduced-motion:reduce)');
 let shown=null,lastFrame=-1;
 function start(match,scorer,points){
  const players=match.players[scorer.side];
  const teammates=players.filter(player=>player!==scorer&&!player.out&&!player.keeper&&!player.changing&&dist(player,scorer)<154)
   .sort((a,b)=>dist(a,scorer)-dist(b,scorer)).slice(0,2).map(player=>player.index);
  return {side:scorer.side,index:scorer.index,row:[...matchPlayerRow(scorer)],points,teammates};
 }
 function celebrate(match,dt){
  const goal=match.goalCelebration;
  if(!goal||motion.matches)return;
  const players=match.players[goal.side],scorer=players[goal.index];
  if(!scorer||scorer.out)return;
  for(const [slot,index] of goal.teammates.entries()){
   const player=players[index];
   if(!player||player.out)continue;
   const y=clamp(scorer.y+(slot===0?-30:30),28,H-25),x=clamp(scorer.x-dir(goal.side)*19,15,W-15);
   const distance=Math.hypot(x-player.x,y-player.y);
   if(distance>5&&dist(player,scorer)<155)walk(player,x,y,Math.min(52,distance*4),dt);
  }
 }
 function update(match){
  const goal=match?.goalCelebration;
  if(!goal||match.scrimmage||!match.running||GoalReplay.active()||match.wait<T.goalPause-.93){
   panel.hidden=true;
   shown=null;
   return;
  }
  const team=match.teams[goal.side], [,name,position]=goal.row;
  if(shown!==goal){
   shown=goal;lastFrame=-1;
   panel.hidden=true;
   panel.style.cssText=teamMatchupColors(team);
   panel.querySelector('.goal-crest').innerHTML=mark(team.id);
   panel.querySelector('.goal-team').textContent=match.fixture.allStar?team.name:L.full(team.id);
   panel.querySelector('.goal-call').textContent=goal.points===2?'2-POINT GOAL':'GOAL!';
   panel.querySelector('.goal-scorer').textContent=name;
   const number=goal.row[0];
   panel.querySelector('.goal-detail').textContent=(number&&number!=='–'?'#'+number+' · ':'')+position+' · '+match.scores.join(' – ');
   panel.hidden=false;
  }
  const frame=motion.matches?3:Math.floor((T.goalPause-match.wait)*14);
  if(frame===lastFrame)return;
  lastFrame=frame;
  context.clearRect(0,0,portrait.width,portrait.height);
  const actor={x:26,y:44,side:goal.side,facing:1,keeper:false,action:'goalSalute',anim:Math.max(.1,1-frame/20),animLength:1};
  sprite(context,actor,match.uniforms[goal.side],false,false,frame*.07,goal.row,playerTone(goal.row),1.1);
 }
 return {start,celebrate,update};
})();
