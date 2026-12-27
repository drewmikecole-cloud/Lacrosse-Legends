'use strict';

const INJURY_FALL_TIME=.46;

function liveMatchProgress(){
 return Math.min(1,(g.quarter-1+(1-g.time/g.quarterLength))/4);
}

function trackLiveInjury(side,row,drawOnly=false,random=Math.random){
 if(!g.injuryPlans||g.career&&row[3]!==CAREER_PLAYER)return;
 const id=row[3],club=g.teams[side].id;
 if(!g.injuryPlans.has(id)){
  const injury=g.injuryRosters[side].has(id)?rollInjury(L.college,random):null;
  const progress=liveMatchProgress();
  g.injuryPlans.set(id,injury?{row,side,club,injury,at:drawOnly?progress:progress+Math.max(0,.995-progress)*(.12+random()*.76)}:null);
 }
}

function initializeLiveInjuries(){
 if(g.fixture.allStar||g.showcase||g.exhibition||g.practice||g.scrimmage||(!g.career&&activeSlot===null))return;
 g.injuryPlans=new Map();
 g.liveInjuries=new Map();
 g.injuryRosters=g.career?[new Set([CAREER_PLAYER]),new Set()]:g.teams.map(team=>new Set(roster(team.id).map(row=>row[3])));
 for(const [side,lineup] of g.lineups.entries()){
  for(const row of lineup)if(!g.career||row[3]===CAREER_PLAYER)trackLiveInjury(side,row);
 }
}

function availableLiveReplacements(side,slot){
 const club=g.teams[side].id,role=subRole(slot);
 const onField=g.lineups[side],specialist=g.faceoffSpecialists[side];
 return healthyRoster(club).filter(row=>canSubAtRole(row,role)&&!g.liveInjuries?.has(row[3])&&
  row[3]!==specialist?.[3]&&!onField.some(player=>player[3]===row[3]))
  .sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]));
}

function emergencyLiveReplacement(side,slot){
 const role=subRole(slot);
 return [String(89+slot),'Emergency '+role,role,g.teams[side].id+'-injury-reserve-'+slot];
}

function beginLiveInjury(){
 if(!g.injuryPlans||g.liveIncident||g.flight||!g.owner)return false;
 const progress=liveMatchProgress();
 for(const [id,plan] of g.injuryPlans){
  if(!plan||plan.at>progress||g.liveInjuries.has(id))continue;
  const {side,row,club,injury}=plan;
  const fieldSlot=g.lineups[side].findIndex(player=>player[3]===id);
  const drawPlayer=g.players[side][FACEOFF_LINEUP_SLOT];
  const drawOnly=fieldSlot<0&&drawPlayer?.faceoffRow[3]===id&&!drawPlayer.changing;
  const slot=drawOnly?FACEOFF_LINEUP_SLOT:fieldSlot;
  const player=g.players[side][slot];
  if(!player||player.out||player.changing)continue;
  g.liveInjuries.set(id,{club,...injury});
  g.liveIncident={row,side,slot,player,injury,fall:INJURY_FALL_TIME,replaced:false};
  g.running=false;
  stopInput();
  g.say=row[1]+' is down';
  g.camX=clamp(player.x-canvas.width/2,0,W-canvas.width);
  g.camY=clamp(player.y-canvas.height/2,0,H-canvas.height);
  g.shake=0;
  fx('whistle');
  return true;
 }
 return false;
}

function updateInjuryFall(dt){
 const incident=g.liveIncident;
 incident.fall=Math.max(0,incident.fall-dt);
 if(incident.fall>0)return;
 const {row,side,injury}=incident;
 $('overlay-kicker').textContent='INJURY STOPPAGE';
 $('overlay-title').textContent=row[1]+' is hurt';
 $('overlay-info').textContent=injury.label+' · '+injuryAvailability(injury);
 $('overlay-button').textContent=g.career?'Sim Rest of Game':side?'Continue':'Choose Replacement';
 $('practice-exit').hidden=true;
 $('match-overlay').hidden=false;
 $('overlay-button').focus({preventScroll:true});
}

function drawInjuryFall(context,player){
 const {row,fall}=g.liveIncident;
 const progress=1-fall/INJURY_FALL_TIME;
 context.save();
 context.translate(Math.round(player.x),Math.round(player.y));
 context.rotate(-player.facing*Math.PI*.51*Math.sin(progress*Math.PI/2));
 sprite(context,{x:0,y:0,side:player.side,facing:player.facing,keeper:player.keeper},
  g.uniforms[player.side],false,false,g.clock,row,undefined,T.fieldSpriteScale);
 context.restore();
}

function continueInjuryPopup(){
 const incident=g.liveIncident;
 if(!incident||incident.fall>0)return;
 $('match-overlay').hidden=true;
 if(g.career){finishInjuredCareerMatch();return;}
 if(!incident.side){
  showSubstitutions('injury',incident.slot);
  return;
 }
 const {side,slot}=incident;
 const replacement=availableLiveReplacements(side,slot)[0]||emergencyLiveReplacement(side,slot);
 if(slot===FACEOFF_LINEUP_SLOT)replaceDrawSpecialist(side,replacement);
 else{
  g.lineups[side][slot]=replacement;
  playerAppearance(replacement);
  trackLiveInjury(side,replacement);
 }
 g.say=replacement[1]+' replaces '+incident.row[1];
 g.liveIncident=null;
 g.running=true;
 draw();
}
