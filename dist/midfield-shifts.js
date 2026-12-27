'use strict';

const SHIFT_FATIGUE=Object.freeze({
 benchRecovery:.029,halftimeRecovery:.32,breakRecovery:.12,
 midfieldIdle:.003,runDrain:.014,carryDrain:.003,sprintDrain:.023,
 floor:.16,maxSlowdown:.27,gateSpeed:135,aiThreshold:.58,aiAdvantage:.19,aiInterval:2.4
});

function matchFatigueEnabled(){
 return !!(g&&!g.practice&&!g.scrimmage);
}

const energyKey=(side,row)=>side+':'+row[3];
function rowEnergy(side,row){
 return row?g.playerEnergy.get(energyKey(side,row))??1:1;
}
function playerEnergy(player){
 return player?rowEnergy(player.side,matchPlayerRow(player)):1;
}
function fatigueSpeed(player){
 return matchFatigueEnabled()?1-(1-playerEnergy(player))*SHIFT_FATIGUE.maxSlowdown:1;
}
function recoverTeamEnergy(amount){
 if(!matchFatigueEnabled())return;
 for(const [key,energy] of g.playerEnergy){
  const restored=energy+amount;
  if(restored>=1)g.playerEnergy.delete(key);
  else g.playerEnergy.set(key,restored);
 }
}
function tickMatchFatigue(dt){
 if(!matchFatigueEnabled())return;
 const active=new Set();
 for(const team of g.players)for(const player of team){
  if(player.out)continue;
  const row=matchPlayerRow(player),key=energyKey(player.side,row);
  active.add(key);
  if(player.changing)continue;
  const motion=Math.min(1,Math.hypot(player.vx,player.vy)/T.playerSpeed);
  const midfielder=(player.index>=3&&player.index<6)||player.faceoffRow;
  const workload=midfielder?1:player.keeper?.18:.53;
  const rate=(SHIFT_FATIGUE.midfieldIdle+SHIFT_FATIGUE.runDrain*motion+
   (g.owner===player?SHIFT_FATIGUE.carryDrain:0))*workload+
   (sprintSpeed(player)>1?SHIFT_FATIGUE.sprintDrain:0);
  g.playerEnergy.set(key,Math.max(SHIFT_FATIGUE.floor,rowEnergy(player.side,row)-dt*rate));
 }
 for(const [key,energy] of g.playerEnergy){
  if(active.has(key))continue;
  const restored=energy+dt*SHIFT_FATIGUE.benchRecovery;
  if(restored>=1)g.playerEnergy.delete(key);
  else g.playerEnergy.set(key,restored);
 }
}

function activeMidfielders(side){
 return g.players[side].slice(3,6).filter(p=>!p.out&&!p.changing&&(!g.career||side!==0||p.index!==g.careerSlot));
}
function midfieldReserves(side){
 const occupied=new Set(g.lineups[side].map(row=>row[3]));
 const specialist=g.faceoffSpecialists[side];
 return healthyRoster(g.teams[side].id)
  .filter(row=>canSubAtRole(row,'Midfield')&&!occupied.has(row[3])&&row[3]!==specialist?.[3]&&!g.liveInjuries?.has(row[3]))
  .sort((a,b)=>rowEnergy(side,b)-rowEnergy(side,a)||overall(b)-overall(a)||a[1].localeCompare(b[1]));
}
function queueMidfieldShift(player,incoming){
 const {side,index}=player;
 if(g.midfieldShifts[side]||!incoming)return false;
 g.midfieldShifts[side]={slot:index,outgoing:matchPlayerRow(player)[3],incoming:incoming[3]};
 if(side===0)g.midfieldMenu=false;
 return true;
}
function shiftStillEligible(side,shift){
 return !g.liveInjuries?.has(shift.outgoing)&&g.lineups[side][shift.slot][3]===shift.outgoing;
}
function startCpuMidfieldShift(side){
 if(g.midfieldShifts[side]||g.elapsed<g.midfieldCheckAt[side])return;
 g.midfieldCheckAt[side]=g.elapsed+SHIFT_FATIGUE.aiInterval;
 const tired=activeMidfielders(side).sort((a,b)=>playerEnergy(a)-playerEnergy(b))[0];
 if(!tired||playerEnergy(tired)>SHIFT_FATIGUE.aiThreshold)return;
 const reserve=midfieldReserves(side)[0];
 if(reserve&&rowEnergy(side,reserve)-playerEnergy(tired)>=SHIFT_FATIGUE.aiAdvantage)queueMidfieldShift(tired,reserve);
}
function midfieldCanLeave(player){
 return player!==g.owner&&player!==g.flight?.from&&player!==g.flight?.receiver&&
  player!==g.loose?.turnover?.player&&player!==g.loose?.turnover?.defender;
}
function finishMidfieldShift(side,shift,gate){
 const replacement=midfieldReserves(side).find(row=>row[3]===shift.incoming);
 const outgoing=g.players[side][shift.slot];
 g.midfieldShifts[side]=null;
 if(!replacement||!shiftStillEligible(side,shift)){
  if(outgoing?.changing)outgoing.changing=null;
  return;
 }
 const previous=matchPlayerRow(outgoing);
 g.lineups[side][shift.slot]=replacement;
 playerAppearance(replacement);
 if(side===0)g.homeAppearances.add(replacement[3]);
 trackLiveInjury(side,replacement);
 if(gate){
  const player=makeFieldPlayer(side,shift.slot,gate.x,gate.y);
  g.players[side][shift.slot]=player;
  if(g.control===outgoing)g.control=player;
 }
 if(side===0)g.say=replacement[1]+' on for '+previous[1];
}
function settleMidfieldShifts(){
 if(!matchFatigueEnabled())return;
 for(const side of [0,1]){
  const shift=g.midfieldShifts[side];
  if(shift)finishMidfieldShift(side,shift,null);
 }
}

function updateMidfieldShifts(dt,ball){
 if(!matchFatigueEnabled())return;
 for(const side of [0,1]){
  if(side===1||g.career)startCpuMidfieldShift(side);
  const shift=g.midfieldShifts[side];
  if(!shift)continue;
  const player=g.players[side][shift.slot];
  if(!shiftStillEligible(side,shift)){
   player.changing=null;
   g.midfieldShifts[side]=null;
   continue;
  }
  if(!player.changing){
   if(player.out||!midfieldCanLeave(player))continue;
   player.changing={x:W/2+(side?24:-24),y:player.y<MID?36:H-26};
   if(g.control===player)g.control=nearest(fielders(0),ball||player);
  }
  const gate=player.changing;
  walk(player,gate.x,gate.y,SHIFT_FATIGUE.gateSpeed,dt);
  if(dist(player,gate)<=7)finishMidfieldShift(side,shift,gate);
 }
}

function canCallMidfieldShift(){
 return matchFatigueEnabled()&&!g.career&&g.running&&!g.menu&&!g.face&&!g.wait&&!g.freeze&&
  !GoalReplay.active()&&!matchNeedsLandscape();
}
function closeMidfieldMenu(){
 if(g)g.midfieldMenu=false;
 $('midfield-menu').hidden=true;
 $('midfield-shift').setAttribute('aria-expanded','false');
}
function renderMidfieldMenu(){
 const players=activeMidfielders(0),reserve=midfieldReserves(0)[0];
 $('midfield-bench-name').textContent=reserve?'Next on: '+reserve[1]+' · '+Math.round(rowEnergy(0,reserve)*100)+'% energy':'No eligible midfielders on the bench';
 $('midfield-choices').innerHTML=players.map(player=>{
  const row=matchPlayerRow(player),energy=Math.round(playerEnergy(player)*100);
  return '<button type="button" class="quiet" data-midfield-slot="'+player.index+'"'+(!reserve?' disabled':'')+'>'+
   '<span>'+escapeRoster(row[1])+'</span><strong>'+energy+'%</strong></button>';
 }).join('');
}
function updateMidfieldHud(){
 const button=$('midfield-shift'),menu=$('midfield-menu'),shift=g.midfieldShifts[0];
 const allowed=canCallMidfieldShift();
 button.hidden=!matchFatigueEnabled()||g.career;
 button.disabled=!allowed||Boolean(shift);
 const label=shift?(g.players[0][shift.slot].changing?'Changing':'Queued'):'Moves';
 if(button.textContent!==label)button.textContent=label;
 if((!allowed||shift)&&g.midfieldMenu)closeMidfieldMenu();
 if(!menu.hidden&&!g.midfieldMenu)closeMidfieldMenu();
}
document.getElementById('midfield-shift').onclick=()=>{
 if(!canCallMidfieldShift()||g.midfieldShifts[0])return;
 if(g.midfieldMenu){closeMidfieldMenu();return;}
 g.midfieldMenu=true;
 renderMidfieldMenu();
 $('midfield-menu').hidden=false;
 $('midfield-shift').setAttribute('aria-expanded','true');
 $('midfield-choices').querySelector('button:not(:disabled)')?.focus({preventScroll:true});
};
document.getElementById('midfield-close').onclick=()=>{closeMidfieldMenu();$('midfield-shift').focus({preventScroll:true});};
document.getElementById('midfield-choices').onclick=event=>{
 const button=event.target.closest('button[data-midfield-slot]');
 if(!button||!canCallMidfieldShift()||!g.midfieldMenu)return;
 const player=activeMidfielders(0).find(p=>p.index===Number(button.dataset.midfieldSlot));
 if(player&&queueMidfieldShift(player,midfieldReserves(0)[0])){
  g.say=matchPlayerRow(player)[1]+' queued for a line change';
  closeMidfieldMenu();updateMidfieldHud();
 }
};
document.getElementById('midfield-menu').addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();closeMidfieldMenu();$('midfield-shift').focus({preventScroll:true});}
});
