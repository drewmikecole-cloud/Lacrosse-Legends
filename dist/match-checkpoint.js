'use strict';

const MATCH_CHECKPOINT_KEY='lacrosse-live-match-v1';
const checkpointFields=[
 'scores','quarter','time','quarterLength','shot','pos','face','held','goalCelebration','wait','freeze','slow','scored','elapsed','clock','say',
 'stoppage','subSlot','subMessage','halftimePending','warmupPending','pen','check','timeouts','transition','camX','camY','official','referee','stats','playerStats',
 'inboxUsage','players','lineups','faceoffSpecialists','weather','plays','playGuide','attackCall','lastAutoAttack','midfieldShifts','midfieldCheckAt','careerGrade','assist','manual','since','poss'
];

function clearMatchCheckpoint(){
 try{sessionStorage.removeItem(MATCH_CHECKPOINT_KEY);}catch{}
}

function saveMatchCheckpoint(){
 if(!g||g.finished||g.recorded||g.practice||g.scrimmage||!g.fixture)return;
 const playerRef=p=>p?[p.side,p.index]:null;
 const flight=g.flight?{...g.flight,from:playerRef(g.flight.from),receiver:playerRef(g.flight.receiver),
  tested:[...g.flight.tested].map(playerRef)}:null;
 const loose=g.loose?{...g.loose,turnover:g.loose.turnover?
  {player:playerRef(g.loose.turnover.player),defender:playerRef(g.loose.turnover.defender)}:null}:null;
 const incident=g.liveIncident?{...g.liveIncident,player:playerRef(g.liveIncident.player)}:null;
 const snapshot={
  savedAt:Date.now(),fixture:g.fixture,club:season.club,division:L.division,
  slot:g.career?activeCareerSlot??0:activeSlot,
  schedule:[season.year,season.week,season.stage,season.regular?.length,season.playoffs?.length],
  state:Object.fromEntries(checkpointFields.map(key=>[key,g[key]])),
  owner:playerRef(g.owner),control:playerRef(g.control),flight,loose,incident,
  actors:[...g.homeAppearances],dodge:[...g.dodgeReadyAt],stamina:[...g.sprint.players],
  energy:[...g.playerEnergy],chemistry:g.careerConnections?[...g.careerConnections]:null,
  injuryPlans:g.injuryPlans?[...g.injuryPlans]:null,liveInjuries:g.liveInjuries?[...g.liveInjuries]:null
 };
 try{sessionStorage.setItem(MATCH_CHECKPOINT_KEY,JSON.stringify(snapshot));}catch{}
}

function restoreMatchCheckpoint(){
 try{
  const data=JSON.parse(sessionStorage.getItem(MATCH_CHECKPOINT_KEY));
  if(!data)return false;
  const {fixture,club,slot,state,schedule}=data;
  // Discard the checkpoint if the save advanced since this match was last open.
  if(Date.now()-data.savedAt>86400000||!state?.players||!fixture?.opponent){clearMatchCheckpoint();return false;}
  if(fixture.exhibition){
   activeSlot=null;
   L=exhibitionLeagueForMatch(club,fixture.opponent);
   season=L.getNew(club);
   if(collegeTeam(club)||collegeTeam(fixture.opponent))season.collegeRosterYear=COLLEGE_ROSTER_YEAR;
  }else if(fixture.career){
   if(!selectCareer(slot)||!playerCareer){clearMatchCheckpoint();return false;}
   activeSlot=null;season=playerCareer;L=careerLeague(season);
  }else{
   activeSlot=slot;season=Franchise.load(slot);
   if(season)L=franchiseLeagueForSave(season);
  }
  if(season?.club!==club||!(fixture.allStar?allStarEvent()&&!allStarEvent().result&&allStarTeam(fixture.opponent):L.team(fixture.opponent))||
   JSON.stringify(schedule)!==JSON.stringify([season.year,season.week,season.stage,season.regular?.length,season.playoffs?.length])){
   clearMatchCheckpoint();return false;
  }
  if(!fixture.career&&!fixture.exhibition&&L.repairSchedule?.(season)){
   syncLeaderGames();
   Franchise.save(activeSlot,season);
  }
  start(fixture,true);
  for(const key of checkpointFields)if(Object.hasOwn(state,key))g[key]=state[key];
  const playerAt=ref=>ref?g.players[ref[0]][ref[1]]:null;
  g.owner=playerAt(data.owner);g.control=playerAt(data.control);
  if(g.face&&g.players.every(players=>!players[FACEOFF_LINEUP_SLOT])){
   activateDrawPlayers();
   if(!g.career)g.control=activeDrawPlayer(0);
  }
  g.flight=data.flight?{...data.flight,from:playerAt(data.flight.from),receiver:playerAt(data.flight.receiver),
   tested:new Set(data.flight.tested.map(playerAt))}:null;
  g.loose=data.loose;
  if(g.loose?.turnover)g.loose.turnover={player:playerAt(g.loose.turnover.player),defender:playerAt(g.loose.turnover.defender)};
  g.liveIncident=data.incident?{...data.incident,player:playerAt(data.incident.player)}:null;
  g.homeAppearances=new Set(data.actors);g.dodgeReadyAt=new Map(data.dodge);
  g.sprint.players=new Map(data.stamina);
 g.playerEnergy=new Map(data.energy||[]);
  if(data.chemistry)g.careerConnections=new Map(data.chemistry);
  if(data.injuryPlans)g.injuryPlans=new Map(data.injuryPlans);
  if(data.liveInjuries)g.liveInjuries=new Map(data.liveInjuries);
  const weatherBadge=$('match-weather');
  weatherBadge.hidden=g.weather.kind==='clear'&&!g.weather.windX;
  weatherBadge.textContent=weatherMatchLabel(g.weather);
  $('front-office').hidden=true;
  g.running=false;
  if(g.warmupPending){
   if(matchSettings.warmups)beginPregameWarmup(g);
   else startPregameMatch(g,true);
   return true;
  }
  if(g.halftimePending&&g.quarter===2&&g.stoppage==='quarter'){
   showHalftimeBroadcast(g);
  }else if(g.liveIncident&&g.stoppage!=='injury'){
   if(g.liveIncident.fall<=0)updateInjuryFall(0);
  }else{
   showSubstitutions(g.stoppage||'pause',g.subSlot);
   g.subMessage=g.stoppage==='pause'?'Match restored. '+(state.subMessage||''):state.subMessage||'';
   renderSubstitutions();
  }
  draw();
  return true;
 }catch{
  clearMatchCheckpoint();
  if(g)leave();
  return false;
 }
}

function suspendMatchInput(){
 if(g&&!g.finished)stopInput();
 last=0;
}
document.addEventListener('visibilitychange',()=>{
 suspendMatchInput();
 if(document.hidden)saveMatchCheckpoint();
});
window.addEventListener('pagehide',()=>{
 suspendMatchInput();
 saveMatchCheckpoint();
});
