'use strict';

const ALL_STAR_WEEK=7;
const ALL_STAR_POSITIONS={Attack:4,Midfield:4,Defense:4,Goalie:2,Faceoff:2,'Long Stick Midfield':2,'Defensive Midfield':1};
const ALL_STAR_TEAMS=[
 {id:'AS-E',name:'East All-Stars',short:'EAST',conference:'East',color:'#b8324c',accent:'#ffd3a3'},
 {id:'AS-W',name:'West All-Stars',short:'WEST',conference:'West',color:'#265bc0',accent:'#b8e7ff'}
];
let allStarYear=0,allStarSide=0,allStarPage=0,allStarBack='gameday';
for(const height of [350,640])matchMedia('(max-height:'+height+'px)').addEventListener('change',()=>{
 if(season&&!$('office').hidden&&(view==='all-star'||view==='gameday'&&allStarEvent()&&!allStarEvent().result))render();
});

function allStarTeam(id){return ALL_STAR_TEAMS.find(team=>team.id===id);}
function allStarBadge(team){
 return '<img class="club-logo all-star-badge" src="./assets/all-star-'+team.conference.toLowerCase()+'.png" alt="">';
}
function allStarEvent(year=season?.year||1){
 return season?.allStarHistory?.[year];
}
function allStarRoster(id){return allStarEvent()?.squads[id]?.map(entry=>entry.player)??[];}

function allStarPerformance(position,box={}){
 const {goals=0,assists=0,saves=0,wins=0,faceoffs=0,balls=0,caused=0,goalsAllowed=0}=box;
 if(position==='Goalie')return saves*.25+(saves+goalsAllowed?saves/(saves+goalsAllowed)*3:0);
 if(position==='Faceoff')return wins*.3+(faceoffs?wins/faceoffs*3:0)+balls*.25;
 if(['Defense','Long Stick Midfield','Defensive Midfield'].includes(position))return caused*1.45+balls*.42+goals*1.5+assists;
 return goals*1.8+assists*1.25+balls*.2;
}

function allStarCoachFor(club){
 return club===season.club?{id:'user',name:season.coach||'Coach'}:cpuCoachAssignment(club);
}
function chooseAllStarHost(event,random=Math.random){
 const options=L.teams.filter(team=>team.id===season.club||!season.coaching?.vacancies?.[team.id]);
 const club=options[Math.floor(random()*options.length)];
 const coach=allStarCoachFor(club.id);
 event.host={id:coach.id,name:coach.name,club:club.id};
 const team=ALL_STAR_TEAMS.find(side=>side.conference===club.conference);
 event.coaches[team.id]=coach.name;
 (event.coachClubs??={})[team.id]=club.id;
}

function ensureAllStarEvent(){
 if(L.college||season.foundingDraft||season.week<ALL_STAR_WEEK||inPostseason(season))return false;
 const existing=allStarEvent();
 if(existing){
  if(existing.host||existing.result)return false;
  chooseAllStarHost(existing);
  return true;
 }
 const end=L.roundsFor(season).slice(0,ALL_STAR_WEEK).reduce((total,round)=>total+round.length,0);
 const totals=new Map();
 for(const game of (season.leaderGames??[]).slice(0,end)){
  for(const line of game??[]){
   const box=totals.get(line.id)??{games:0};
   box.games++;
   for(const key of ['goals','assists','saves','wins','faceoffs','balls','caused','goalsAllowed'])box[key]=(box[key]??0)+(line[key]??0);
   totals.set(line.id,box);
  }
 }
 const squads={},coaches={},coachClubs={},used=new Set();
 for(const team of ALL_STAR_TEAMS){
  const ranked=L.standings(season,team.conference);
  const coachClub=(ranked.find(club=>club.id===season.club||!season.coaching?.vacancies?.[club.id])??ranked[0]).id;
  coaches[team.id]=allStarCoachFor(coachClub).name;
  coachClubs[team.id]=coachClub;
  const players=ranked.flatMap(club=>healthyRoster(club.id).map(player=>{
   const box=totals.get(player[3]);
   return {player:[...player],club:club.id,rating:overall(player),
    merit:allStarPerformance(player[2],box)/Math.max(4,box?.games??0)+overall(player)*.11};
  })).sort((a,b)=>b.merit-a.merit||b.rating-a.rating||a.player[1].localeCompare(b.player[1]));
  const take=(position,count)=>players.filter(({player})=>player[2]===position&&!used.has(player[3])).slice(0,count).map(entry=>{
   used.add(entry.player[3]);return entry;
  });
  squads[team.id]=Object.entries(ALL_STAR_POSITIONS).flatMap(([position,count])=>take(position,count));
 }
 if(!ALL_STAR_TEAMS.every(team=>lineup(null,squads[team.id].map(entry=>entry.player)).every(Boolean)))return false;
 const year=season.year||1;
 const event={year,squads,coaches,coachClubs,result:null};
 chooseAllStarHost(event);
 (season.allStarHistory??={})[year]=event;
 return true;
}

function allStarFixture(){
 const east=L.team(season.club).conference==='East';
 const [home,opponent]=east?ALL_STAR_TEAMS:[...ALL_STAR_TEAMS].reverse();
 return {allStar:true,home:home.id,opponent:opponent.id,label:'PLL All-Star Game',jerseyKits:['home','home']};
}

function allStarMatchSetup(fixture){
 const teams=[allStarTeam(fixture.home),allStarTeam(fixture.opponent)];
 const squads=teams.map(team=>allStarRoster(team.id));
 return {teams,lineups:squads.map(players=>lineup(null,players)),faceoffSpecialists:squads.map(players=>players.find(row=>row[2]==='Faceoff')??null)};
}

function recordAllStarResult(match){
 const event=allStarEvent();
 if(!event||event.result)return true;
 const lines=match.teams.flatMap((team,side)=>event.squads[team.id].flatMap(({player,club})=>{
  const stats=match.playerStats[player[3]];
  return stats?[{id:player[3],name:player[1],club,position:player[2],side:team.id,...stats}]:[];
 }));
 const winner=match.teams[match.scores[0]>match.scores[1]?0:1].id;
 const impact=line=>{
  if(line.position==='Goalie')return (line.saves??0)*.24;
  if(line.position==='Faceoff')return (line.wins??0)*.28;
  return (line.goals??0)*1.45+(line.assists??0)+(line.caused??0)*.85+(line.balls??0)*.16;
 };
 const mvp=lines.filter(line=>line.side===winner).sort((a,b)=>impact(b)-impact(a)||a.name.localeCompare(b.name))[0]??null;
 event.result={scores:Object.fromEntries(match.teams.map((team,side)=>[team.id,match.scores[side]])),mvp};
 return Franchise.save(activeSlot,season);
}

function allStarPlayerAwards(id){
 return Object.values(season.allStarHistory??{}).flatMap(event=>{
  const selection=Object.values(event.squads).flat().find(({player})=>player[3]===id);
  if(!selection)return [];
  const honors=[{key:'all-star',year:event.year,title:'PLL All-Star',team:selection.club}];
  if(event.result?.mvp?.id===id)honors.unshift({key:'all-star-mvp',year:event.year,title:'All-Star Game MVP',team:selection.club});
  return honors;
 }).sort((a,b)=>b.year-a.year);
}

function openAllStar(year,back=view){
 if(!allStarEvent(year))return;
 allStarYear=year;allStarSide=L.team(season.club).conference==='West'?1:0;allStarPage=0;allStarBack=back;view='all-star';render();
}

function allStarMatchupTeam(event,team){
 const squad=event.squads[team.id];
 const [star]=[...squad].sort((a,b)=>b.rating-a.rating||b.merit-a.merit);
 const name=event.coaches?.[team.id]??'—';
 const club=event.coachClubs?.[team.id]??(event.host?.name===name?event.host.club:null);
 const coachLabel=name+(club?' · '+club:'');
 const score=event.result?.scores[team.id];
 const rating=Math.round(squad.reduce((sum,row)=>sum+row.rating,0)/Math.max(1,squad.length));
 const head='<div class="matchup-identity">'+allStarBadge(team)+'<span class="matchup-copy"><span class="matchup-name"><strong>'+team.name+
  '</strong></span><span class="all-star-coach" title="'+escapeRoster(coachLabel)+'"><small>Head coach</small><b>'+escapeRoster(coachLabel)+'</b></span>'+
  '</span><strong class="all-star-team-value" aria-label="'+(score===undefined?'Squad overall':'Final score')+'">'+(score??rating)+
  (score===undefined?'<small>OVR</small>':'')+'</strong></div>';
 const feature=star?'<div class="matchup-player"><img alt="" src="'+playerPortrait(star.player,star.club,playerTone(star.player),team)+
  '"><span class="matchup-player-info"><small>Top player</small><strong>'+escapeRoster(star.player[1])+'</strong></span>'+
  '<span class="matchup-rating"><b>'+star.rating+'</b><small>OVR</small></span></div>':'';
 return '<section class="matchup-team" data-conference="'+team.conference+'" aria-label="'+team.name+'" style="'+teamMatchupColors(team)+'">'+head+feature+'</section>';
}

function renderAllStar(event,preview=false){
 const {result}=event;
 const side=ALL_STAR_TEAMS[allStarSide];
 const squad=event.squads[side.id];
 const size=innerHeight<=350?2:innerHeight<=640?3:5,pages=Math.max(1,Math.ceil(squad.length/size));
 allStarPage=clamp(allStarPage,0,pages-1);
 const fixture=event.year===(season.year||1)&&!season.finished?allStarFixture():null;
 const playable=fixture&&allStarMatchSetup(fixture).lineups.every(rows=>rows.every(Boolean));
 const [east,west]=ALL_STAR_TEAMS.map(team=>allStarMatchupTeam(event,team));
 const mvp=result?.mvp;
 const rows=squad.slice(allStarPage*size,(allStarPage+1)*size).map(({player,club,rating})=>
  '<tr><td>'+escapeRoster(player[1])+'</td><td>'+positionShort[player[2]]+'</td><td>'+escapeRoster(club)+'</td><td>'+rating+'</td></tr>').join('');
 $('desk').innerHTML='<article class="card gameday-matchup all-star-panel"><header class="matchup-header"><h2>PLL All-Star Game</h2><span class="matchup-label">'+
  (result?'Final · Season '+event.year:'After Week '+ALL_STAR_WEEK)+'</span></header><div class="matchup-content">'+
  '<div class="fixture matchup-board">'+east+'<span class="matchup-vs" aria-hidden="true">VS</span>'+west+'</div>'+
  '<div class="all-star-roster"><nav aria-label="Conference roster">'+ALL_STAR_TEAMS.map((team,index)=>
   '<button type="button" class="quiet" data-all-star-side="'+index+'" aria-pressed="'+(allStarSide===index)+'">'+team.conference+' roster</button>').join('')+'<span class="all-star-host">'+(event.host?'Host · '+escapeRoster(event.host.name):'')+'</span></nav>'+
  '<table class="rows"><thead><tr><th>Player</th><th>Pos</th><th>Club</th><th>OVR</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
  (mvp?'<p class="all-star-mvp">'+awardIcon('all-star-mvp')+' MVP · '+escapeRoster(mvp.name)+' · '+(mvp.position==='Goalie'?(mvp.saves??0)+' SV':mvp.position==='Faceoff'?(mvp.wins??0)+' FOW':(mvp.goals??0)+' G · '+(mvp.assists??0)+' A · '+(mvp.caused??0)+' CTO')+'</p>':'')+'</div>'+
  '<footer class="matchup-actions all-star-actions">'+legacyPager('all-star-page',allStarPage,pages)+
   (!preview?'<button type="button" class="quiet" data-all-star-action="back">'+(result&&allStarBack==='gameday'?'Continue':'Back')+'</button>':'')+
   (!result&&playable?'<button type="button" class="quiet" data-all-star-action="sim">Sim Game</button><button type="button" class="primary" data-all-star-action="play">Play '+L.team(season.club).conference+'</button>':'')+
  '</footer></article>';
}

function handleAllStar(button){
 const {allStarYear:year,allStarSide:side,allStarPage:step,allStarAction:action}=button.dataset;
 if(year){openAllStar(Number(year));return true;}
 const preview=view==='gameday'&&allStarEvent()&&!allStarEvent().result;
 if(!preview&&view!=='all-star')return false;
 const event=allStarEvent(preview?undefined:allStarYear);
 if(!event)return false;
 if(side!==undefined){
  allStarSide=Number(side);allStarPage=0;renderAllStar(event,preview);
  GameMenus.focus($('desk').querySelector('[data-all-star-side][aria-pressed=true]'));return true;
 }
 if(step){
  allStarPage+=Number(step);renderAllStar(event,preview);
  const buttons=[...$('desk').querySelectorAll('[data-all-star-page]:not(:disabled)')];
  GameMenus.focus(buttons.find(pager=>pager.dataset.allStarPage===step)??buttons[0]);return true;
 }
 if(action==='back'){view=allStarBack;render();return true;}
 if(event!==allStarEvent()||event.result)return false;
 const fixture=allStarFixture();
 if(!['play','sim'].includes(action)||!allStarMatchSetup(fixture).lineups.every(rows=>rows.every(Boolean)))return false;
 if(action==='play'){start(fixture);return true;}
 if(action==='sim'){
  recordAllStarResult(simulateFixture(fixture));
  openAllStar(event.year,preview?'gameday':allStarBack);
  return true;
 }
 return false;
}
