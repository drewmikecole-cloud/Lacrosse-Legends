'use strict';

function drawPenalizedPlayers(){
 for(const side of [0,1])if(g.pen[side]>0){
  const player=g.players[side][PENALTY_DEFENDER];
  cx.save();cx.globalAlpha=.68;
  sprite(cx,player,g.uniforms[side],false,false,g.clock,matchPlayerRow(player),undefined,T.fieldSpriteScale);
  cx.restore();
  box(player.x-2,player.y-36,4,4,'#ffc36d');
 }
}

function updateOfficial(dt){
 if(g.practice||g.warmupMatch||g.teamDrill||g.readinessDrill)return;
 const referee=g.official??={x:W/2-25,y:MID-75,vx:0,vy:0,facing:1,stride:0};
 const call=g.referee?.until>g.clock?g.referee:null;
 const ball=call?.spot||g.owner||g.flight?.ball||g.loose||{x:W/2,y:MID};
 const targetX=clamp(ball.x+(ball.x<W/2?36:-36),35,W-35);
 const targetY=clamp(ball.y+(ball.y<MID-30?58:-61),45,H-40);
 const dx=targetX-referee.x,dy=targetY-referee.y;
 const speed=Math.min(112,Math.hypot(dx,dy)*4),angle=Math.atan2(dy,dx);
 const response=1-Math.exp(-dt*8);
 referee.vx+=(Math.cos(angle)*speed-referee.vx)*response;
 referee.vy+=(Math.sin(angle)*speed-referee.vy)*response;
 referee.x+=referee.vx*dt;
 referee.y+=referee.vy*dt;
 referee.stride=(referee.stride+Math.hypot(referee.vx,referee.vy)*dt*.145)%6;
 if(Math.abs(referee.vx)>13)referee.facing=Math.sign(referee.vx);
}

let broadcastTimer=0;
let broadcastNext=null;
function closeMatchBroadcast(){
 clearTimeout(broadcastTimer);broadcastNext=null;
 $('match-broadcast').hidden=true;
}
function matchBroadcast(title,body,label,next,duration=0,segment='pregame'){
 closeMatchBroadcast();
 const panel=$('match-broadcast');
 panel.dataset.segment=segment;
 const isHalftime=segment==='halftime';
 panel.querySelector('article').classList.toggle('box-score',isHalftime);
 panel.querySelector('article').classList.toggle('halftime-sheet',isHalftime);
 panel.querySelector('h2').textContent=title;
 panel.querySelector('.broadcast-scene').innerHTML=body;
 $('broadcast-skip').textContent=label;
 broadcastNext=next;
 panel.hidden=false;
 $('broadcast-skip').focus({preventScroll:true});
 if(duration)broadcastTimer=setTimeout(advanceMatchBroadcast,duration);
}
function advanceMatchBroadcast(){
 const next=broadcastNext;
 closeMatchBroadcast();
 next?.();
}
document.getElementById('broadcast-skip').onclick=advanceMatchBroadcast;

function startPregameMatch(match,advanced=false){
 match.warmupPending=false;
 if(advanced)match.careerEntryPending=false;
 match.running=!match.careerEntryPending;
 $('match-overlay').hidden=match.running;
 if(!match.running)$('overlay-button').focus({preventScroll:true});
 updateHud();draw();saveMatchCheckpoint();
}

function beginPregameWarmup(match){
 if(g!==match)return;
 match.warmupPending=true;
 saveMatchCheckpoint();
 const team=match.teams[0],lineup=match.lineups[0];
 const emptyStats=()=>Object.fromEntries(Object.keys(match.stats[0]).map(key=>[key,0]));
 g={...match,warmupMatch:match,practice:false,scrimmage:true,running:true,careerEntryPending:false,
  teams:[team,team],uniforms:practiceKits(team),lineups:[[...lineup],[...lineup]],
  faceoffSpecialists:[null,null],
  clubStyles:[match.clubStyles[0],match.clubStyles[0]],preparation:0,realismEdge:null,
  face:null,owner:null,flight:null,loose:null,wait:0,clock:0,elapsed:0,shot:T.shotClock,
  stats:[emptyStats(),emptyStats()],scores:[0,0],playerStats:{},homeAppearances:new Set(),
  sprint:{requested:null,active:false,players:new Map()},dodgeReadyAt:new Map(),playerEnergy:new Map(),
  midfieldShifts:[null,null],midfieldCheckAt:[0,0],dust:[],pen:[0,0],
  careerGrade:null,careerConnections:null,playGuide:null,attackCall:null,playTargets:null,plays:[{...match.plays[0]},null],
  injuryPlans:null,liveInjuries:null,liveIncident:null};
 setPracticeDefense();
 resetTeamPractice(defendingPractice()?'Defend your goal · Force a stop':'Move the ball · Find a shot');
 $('match').classList.add('is-team-practice','is-warmup');
 $('match-overlay').hidden=true;
 $('practice-score').hidden=false;
 $('practice-title').textContent='Offense vs Defense';
 $('practice-defender').hidden=true;
 $('practice-exit').textContent=g.exhibition?'Main menu':'Exit match';
 $('warmup-next').hidden=g.career;
 $('warmup-advance').hidden=false;
 updateHud();draw();
 $('warmup-advance').focus({preventScroll:true});
}

function advanceWarmup(){
 const match=g?.warmupMatch;
 if(!match||matchNeedsLandscape())return;
 GoalReplay.cancel();
 closePlaybook();
 stopInput();
 g=match;
 delete g.sprint.hud;
 $('match').classList.remove('is-team-practice','is-warmup');
 $('practice-score').hidden=true;
 $('warmup-next').hidden=$('warmup-advance').hidden=true;
 $('practice-exit').hidden=true;
 startPregameMatch(match,true);
}

function nextWarmupPlayer(){
 if(!g?.warmupMatch||g.career||!g.running||g.menu||g.owner?.side!==0||matchNeedsLandscape())return;
 const players=fielders(0);
 const next=players[(players.indexOf(g.owner)+1)%players.length];
 stopInput();
 take(next,matchPlayerRow(next)[1]+' has the ball');
 updateHud();draw();
}

document.getElementById('warmup-advance').onclick=advanceWarmup;
document.getElementById('warmup-next').onclick=nextWarmupPlayer;

function showPregameBroadcast(match){
 const teams=match.teams;
 const tags=teams.map(team=>'<span>'+mark(team.id)+'<b>'+escapeRoster(team.name)+'</b></span>').join('');
 match.running=false;
 matchBroadcast('Pregame',tags,'Skip Intro',()=>{
  if(g!==match)return;
  if(matchSettings.warmups)beginPregameWarmup(match);
  else startPregameMatch(match);
 },2800);
}
const HALFTIME_ROWS=[
 ['Goals','goals'],['Shots','shots'],['Assists','assists'],['Saves','saves'],
 ['Ground balls','balls'],['Faceoff wins','wins']
];

function halftimeScorecard(match){
 const teamPanel=(team,side)=>'<div class="halftime-team" style="'+teamMatchupColors(team)+'">'+
  '<div class="halftime-team-line"><strong>'+match.scores[side]+'</strong><b>'+escapeRoster(team.name)+'</b></div>'+
  '<div class="halftime-crest" aria-hidden="true">'+mark(team.id)+'</div></div>';
 const table='<table class="halftime-stats" aria-label="First-half team statistics"><thead><tr><th scope="col">'+
  escapeRoster(match.teams[0].short??match.teams[0].id)+'</th><th scope="col">First half</th><th scope="col">'+
  escapeRoster(match.teams[1].short??match.teams[1].id)+'</th></tr></thead><tbody>'+
  HALFTIME_ROWS.map(([label,key])=>'<tr><td>'+(match.stats[0][key]??0)+'</td><th scope="row">'+label+'</th><td>'+
   (match.stats[1][key]??0)+'</td></tr>').join('')+'</tbody></table>';
 return '<div class="halftime-team-panels">'+teamPanel(match.teams[0],0)+teamPanel(match.teams[1],1)+'</div>'+table;
}

function showHalftimeBroadcast(match){
 match.stoppage='quarter';
 match.halftimePending=true;
 match.running=false;
 stopInput();
 matchBroadcast('Halftime Stats',halftimeScorecard(match),'Advance to Lineup',()=>{
  if(g!==match)return;
  match.halftimePending=false;
  showSubstitutions('quarter');
 },0,'halftime');
 saveMatchCheckpoint();
}
