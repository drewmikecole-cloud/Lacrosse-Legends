'use strict';

// College: Kerr et al., 2009–15 NCAA ISP game exposures (all and time-loss).
// Pro: Warner et al., first-season reported and season-ending risks, scaled to 12 appearances.
// Pro time-loss share and college season-ending risk are estimates where comparable rates are unavailable.
const INJURY_RATES={
 college:{reported:.01235,timeLoss:.00643,seasonEnding:.001},
 pro:{reported:1-.5613**(1/12),timeLoss:(1-.5613**(1/12))*(6.43/12.35),seasonEnding:1-.988**(1/12)}
};
// Apply the gameplay frequency to every severity in live and simulated games.
const INJURY_FREQUENCY=.30;
const INJURY_LABELS={
 minor:['Bruised shoulder','Contusion','Muscle tightness'],
 short:['Ankle sprain','Hamstring strain','Wrist sprain','Concussion'],
 extended:['High ankle sprain','Shoulder separation','Hand fracture'],
 season:['Knee ligament injury','Achilles injury','Major shoulder injury']
};
const injuryRound=(state=season)=>(state?.week||0)+(state&&inPostseason(state)?state.stage:0);

function injuredReservePlayer(players=roster(season.club)){
 return players.find(row=>row[3]===season.injuredReserve);
}
function activeRosterCount(players,club=season.club){
 return players.length-(club===season.club&&!season.finished&&injuredReservePlayer(players)?1:0);
}
function playerInjury(player,round=injuryRound(),state=season){
 const injury=state?.injuries?.[player[3]];
 return injury&&(injury.kind==='season'||round<injury.returnRound)?injury:null;
}
function playerCanPlay(player,club,round=injuryRound()){
 return !(club===season?.club&&player[3]===season?.injuredReserve)&&!playerInjury(player,round);
}
function healthyRoster(club,round=injuryRound()){
 return roster(club).filter(player=>playerCanPlay(player,club,round));
}

function rollInjury(college,random=Math.random){
 const rate=INJURY_RATES[college?'college':'pro'];
 const draw=random()/INJURY_FREQUENCY;
 if(draw>=rate.reported)return null;
 const kind=draw<rate.seasonEnding?'season':
  draw<rate.seasonEnding+(rate.timeLoss-rate.seasonEnding)*.24?'extended':
   draw<rate.timeLoss?'short':'minor';
 const types=INJURY_LABELS[kind];
 const label=types[Math.floor(random()*types.length)];
 const games=kind==='extended'?3+Math.floor(random()*3):kind==='short'?1+Math.floor(random()*2):0;
 return {kind,label,games};
}

function applyMatchInjury(state,id,injury,round){
 if(injury.games||injury.kind==='season'){
  (state.injuries??={})[id]={label:injury.label,kind:injury.kind,returnRound:round+1+injury.games};
 }
}

function recordFranchiseInjuries(regularStart,playoffStart,match=null,random=Math.random){
 const scheduled=season.regular.slice(regularStart);
 const firstWeek=season.week-(scheduled.length?1:0);
 const games=[...scheduled.map(game=>({...game,round:firstWeek})),
  ...season.playoffs.slice(playoffStart).map(game=>({...game,round:12+game.stage}))];
 if(!games.length)return;
 const news=[];
 let usedMatch=false;
 for(const {a,b,round} of games){
  const clubs=[a,b];
  const usedStats=match&&!usedMatch&&match.teams.every(team=>clubs.includes(team.id));
  if(usedStats)usedMatch=true;
  for(const club of clubs){
   const side=usedStats?match.teams.findIndex(team=>team.id===club):-1;
   const draws=side<0?faceoffSpecialist(club,round):null;
   const exposed=side<0?new Set([...matchLineup(club,round),...(draws?[draws]:[])].map(row=>row[3])):
    new Set(Object.keys(match.playerStats).filter(id=>match.homeAppearances.has(id)===(side===0)));
   for(const player of roster(club)){
    const id=player[3];
    if(!exposed.has(id)||!playerCanPlay(player,club,round))continue;
    const injury=usedStats&&match.liveInjuries?match.liveInjuries.get(id):rollInjury(L.college,random);
    if(!injury)continue;
    applyMatchInjury(season,id,injury,round);
    if(club===season.club)news.push({id,name:player[1],...injury});
   }
  }
 }
 if(games.some(game=>game.a===season.club||game.b===season.club))season.injuryNews=news;
}

function injuryAvailability(injury,round=injuryRound()){
 return injury.kind==='season'?'Season-ending':injury.games===0?'Available next game':
  (injury.games??Math.max(1,injury.returnRound-round))+' games out';
}
function injuryProfileNote(player,club){
 const injury=playerInjury(player);
 const onReserve=club===season?.club&&player[3]===season?.injuredReserve;
 if(!injury&&!onReserve)return '';
 return '<p class="roster-note injury-profile-note">'+
  (injury?escapeRoster(injury.label)+' · '+injuryAvailability(injury):'Cleared')+(onReserve?' · On IR':'')+'</p>';
}
function injuriesButton(){
 const count=roster(season.club).filter(player=>playerInjury(player)).length;
 return '<button type="button" class="quiet" data-injury-action="open">Injuries / IR'+(count?' ('+count+')':'')+'</button>';
}

function injuryPlayerLink(player){
 return '<button type="button" class="injury-player-link" data-player-profile="'+escapeRoster(player[3])+
  '" data-profile-club="'+escapeRoster(season.club)+'">'+escapeRoster(player[1])+'</button>';
}

function renderInjuryReport(){
 const players=roster(season.club),reserve=injuredReservePlayer(players);
 const injured=players.filter(player=>player!==reserve&&playerInjury(player));
 const shortTerm=(season.injuryNews||[]).filter(injury=>injury.kind==='minor');
 const pageSize=4,pages=Math.max(1,Math.ceil(injured.length/pageSize));
 rosterPage=clamp(rosterPage,0,pages-1);
 const list=injured.slice(rosterPage*pageSize,(rosterPage+1)*pageSize).map(player=>{
  const injury=playerInjury(player);
  return '<li><div>'+injuryPlayerLink(player)+'<span>'+escapeRoster(injury.label)+' · '+injuryAvailability(injury)+'</span></div>'+
   '<button type="button" class="quiet" data-injury-action="place" data-injury-player="'+escapeRoster(player[3])+'"'+(reserve||season.finished?' disabled':'')+'>Place on IR</button></li>';
 }).join('');
 const cleared=reserve&&!playerInjury(reserve);
 const canActivate=cleared&&(L.college||players.length<=PRO_ROSTER_LIMIT);
 $('desk').innerHTML='<article class="card injury-report"><header class="lobby-card-header"><h2>Injuries</h2><button type="button" class="quiet" data-injury-action="back">Roster</button></header>'+
  '<section class="injury-reserve"><h3>Injured Reserve <span>'+(reserve?'1':'0')+'/1</span></h3>'+
   (reserve?injuryPlayerLink(reserve)+injuryProfileNote(reserve,season.club)+
   '<button type="button" class="quiet" data-injury-action="activate"'+(canActivate?'':' disabled')+'>Activate</button>'+
   (cleared&&!canActivate?'<p>Open an active roster spot to activate this player.</p>':''):'<p>IR slot open</p>')+
   '<p>'+(L.college?'Players on IR return after activation.':'IR opens one roster spot. Salary still counts against the cap.')+'</p></section>'+
  (list?'<ul class="injury-report-list">'+list+'</ul>':'<p>No other players are out.</p>')+
  (pages>1?'<div class="sub-pages"><button type="button" class="quiet" data-roster-page="-1"'+(!rosterPage?' disabled':'')+'>Previous</button><span>'+(rosterPage+1)+' / '+pages+'</span><button type="button" class="quiet" data-roster-page="1"'+(rosterPage===pages-1?' disabled':'')+'>Next</button></div>':'')+
  (shortTerm.length?'<p class="injury-update">Minor injuries · '+shortTerm.map(entry=>escapeRoster(entry.name)+' ('+escapeRoster(entry.label)+')').join(', ')+'</p>':'')+
  '</article>';
}
function handleInjuryReport(button){
 const action=button.dataset.injuryAction;
 if(!action||view!=='roster')return false;
 if(action==='open'||action==='back'){
  rosterMode=action==='open'?'injuries':'box';
  rosterPage=0;
  renderRoster();
  return true;
 }
 if(rosterMode!=='injuries')return false;
 const players=roster(season.club),reserve=injuredReservePlayer(players);
 if(action==='place'&&!reserve&&!season.finished){
  const player=players.find(row=>row[3]===button.dataset.injuryPlayer);
  if(player&&playerInjury(player))season.injuredReserve=player[3];
 }else if(action==='activate'&&reserve&&!playerInjury(reserve)&&(L.college||players.length<=PRO_ROSTER_LIMIT)){
  delete season.injuredReserve;
 }
 Franchise.save(activeSlot,season);
 renderInjuryReport();
 return true;
}
