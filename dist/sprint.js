'use strict';

function sprintPlayerId(player){
 if(player?.side!==0||player.out||player.keeper&&!rushingGoalie(player))return null;
 return matchPlayerRow(player)?.[3]??null;
}

function canSprint(){
 return g.running&&!g.menu&&!(g.wait>0)&&!g.face&&!(g.freeze>0)&&!GoalReplay.active()&&!matchNeedsLandscape();
}

function toggleSprint(){
 if(!g)return;
 const sprint=g.sprint,id=sprintPlayerId(g.control);
 if(sprint.requested===id&&id){
  sprint.requested=null;
  sprint.active=false;
 }else if(id&&canSprint()&&!(sprint.players.get(id)?.cooldown>0)){
  sprint.requested=id;
 }
 updateSprintHud();
}

function tickSprint(dt){
 const sprint=g.sprint;
 const id=sprintPlayerId(g.control);
 if(sprint.requested!==id||!canSprint())sprint.requested=null;
 sprint.active=!!sprint.requested&&!aimDrag&&g.flight?.receiver!==g.control&&
  !(g.dash>0&&g.owner===g.control)&&Math.hypot(joy.x,joy.y)>=T.sprintTilt;
 const draining=sprint.active?id:null;
 if(draining){
  if(!sprint.players.has(id))sprint.players.set(id,{stamina:1,cooldown:0});
  const state=sprint.players.get(id);
  state.stamina=Math.max(0,state.stamina-dt/T.sprintDuration);
  if(state.stamina===0){
   state.cooldown=T.sprintCooldown;
   sprint.requested=null;
   sprint.active=false;
  }
 }
 for(const [player,state] of sprint.players){
  if(player===draining)continue;
  if(state.cooldown>0){
   state.cooldown=Math.max(0,state.cooldown-dt);
   state.stamina=1-state.cooldown/T.sprintCooldown;
  }else state.stamina=Math.min(1,state.stamina+dt/T.sprintRecharge);
  if(state.stamina===1)sprint.players.delete(player);
 }
}

function sprintSpeed(player){
 return g.sprint.active&&g.sprint.requested===sprintPlayerId(player)?T.sprintBoost:1;
}

function updateSprintHud(){
 const id=sprintPlayerId(g.control),sprint=g.sprint;
 const state=sprint.players.get(id),cooldown=state?.cooldown??0;
 const stamina=Math.round((state?.stamina??1)*100);
 const on=!!id&&sprint.requested===id,locked=!id||!canSprint();
 const phase=cooldown>0?'cooldown':sprint.active?'running':on?'armed':'ready';
 const timer=cooldown>0?cooldown.toFixed(1)+'s':'';
 const signature=[phase,stamina,timer,locked].join('|');
 if(sprint.hud===signature)return;
 sprint.hud=signature;
 const button=$('sprint');
 button.disabled=locked||cooldown>0;
 button.dataset.sprintPhase=phase;
 button.setAttribute('aria-pressed',String(on));
 button.setAttribute('aria-label',cooldown>0?'Sprint cooldown '+timer:'Sprint, '+stamina+' percent stamina');
 $('sprint-label').textContent=timer||(on?'Sprint On':'Sprint');
 $('sprint-meter').style.setProperty('--stamina',stamina/100);
}
