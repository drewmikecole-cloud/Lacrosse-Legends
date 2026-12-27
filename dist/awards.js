'use strict';

const PLL_AWARDS = [
 ['mvp','Jim Brown Most Valuable Player'],
 ['attack','Eamon McEneaney Attackman of the Year'],
 ['midfield','Gait Brothers Midfielder of the Year'],
 ['defense','Dave Pietramala Defensive Player of the Year'],
 ['goalie','Oren Lyons Goalie of the Year'],
 ['faceoff','Paul Cantabene Faceoff Specialist of the Year'],
 ['lsm','Brodie Merrill Long-Stick Midfielder of the Year'],
 ['ssdm','George Boiardi Hard Hat SSDM Award'],
 ['rookie','Rookie of the Year'],
 ['coach','Dick Edell Coach of the Year'],
 ['comeback','Comeback Player of the Year'],
 ['teammate','Jimmy Regan Teammate of the Year'],
 ['leadership','Brendan Looney Leadership Award'],
 ['sportsmanship','Dave Huntley Sportsmanship Award'],
 ['humanitarian','Welles Crowther Humanitarian Award']
];
// Earlier seasons keep the awards that were active when they were completed.
const LEGACY_COLLEGE_AWARDS=[
 ['mvp','Player of the Year'],['attack','Attackman of the Year'],['midfield','Midfielder of the Year'],
 ['defense','Defensive Player of the Year'],['goalie','Goalie of the Year'],
 ['faceoff','Faceoff Specialist of the Year'],['rookie','Freshman of the Year'],['coach','Coach of the Year']
];
const USILA_POSITION_AWARDS={
 attack:'Lt. Col. JI Turnbull Outstanding Attackman',midfield:'Lt. j.g. Donald MacLaughlin Jr. Outstanding Midfielder',
 defense:'William C. Schmeisser Defensive Player of the Year',goalie:'Ensign C. Markland Kelly Jr. Outstanding Goalie'
};
const D2_REGION_AWARDS=['North','South'].flatMap(region=>[
 ['overall','Player of the Year'],['offense','Offensive Player of the Year'],['defense','Defensive Player of the Year']
 ].map(([key,title])=>[region.toLowerCase()+'-'+key,region+' Region '+title]));
// Award categories follow the 2026 USILA releases for each division.
function collegeAwardsFor(division){
 const d3=division==='d3';
 const positions=d3?{...USILA_POSITION_AWARDS,midfield:'Fran McCall Outstanding Midfielder',
  defense:'William C. Stiles Memorial Outstanding Defenseman'}:USILA_POSITION_AWARDS;
 const coach='USILA '+collegeDivisionNames[division]+' Coach of the Year';
 const specialists=division==='d1'?[]:[['lsm',d3?'Long Stick Midfielder of the Year':'Long Pole Midfielder of the Year'],
  ['ssdm','Short Stick Defensive Midfielder of the Year'],['faceoff',d3?'Faceoff Player of the Year':'Face-Off Player of the Year']];
 return [...(division==='d1'?[['tewaaraton','Tewaaraton Award']]:[]),
  ['mvp',d3?'Iroquois National Outstanding Player of the Year':'Lt. Raymond J. Enners Outstanding Player of the Year'],
  ...Object.entries(positions),...specialists,['coach',coach],...(division==='d2'?D2_REGION_AWARDS:[])];
}
function seasonAwardList(league,edition){
 if(edition?.awardDivision===null)return PLL_AWARDS;
 if(edition?.awardDivision)return collegeAwardsFor(edition.awardDivision);
 if(edition){
  const club=edition.winners?.coach?.team??edition.winners?.mvp?.team;
  return (club?collegeTeam(club):league.college)?LEGACY_COLLEGE_AWARDS:PLL_AWARDS;
 }
 return league.division?collegeAwardsFor(league.division):league.college?LEGACY_COLLEGE_AWARDS:PLL_AWARDS;
}
const franchiseAwards=()=>seasonAwardList(L,season?.awardsHistory?.[awardSeason()]);
const collegeAllAmericaTitle=tier=>'USILA All-America · '+(['First Team','Second Team','Third Team','Honorable Mention'][tier]??'Honoree');
const championshipPlayerTitle=club=>collegeTeam(club)?'Championship Most Outstanding Player':'Championship MVP';
function archivedAwardPlayer(id,club){
 for(const edition of Object.values(season.awardsHistory??{})){
  const honor=edition.allAmericans?.find(entry=>entry.team===club&&entry.id===id);
  if(honor?.player)return honor.player;
  const final=edition.championship;
  if(final?.champion===club&&final?.mvp?.player[3]===id)return final.mvp.player;
  for(const winner of Object.values(edition.winners??{})){
   if(winner?.id===id&&winner.team===club&&winner.player)return winner.player;
  }
 }
 return collegeTeam(club)?baseCollegeRoster(club,true,COLLEGE_ROSTER_YEAR).find(player=>player[3]===id):null;
}
const SEASON_ONE_ROOKIES=new Set([
 'Joey Spallina','Ryan Stines','Chad Palumbo','Teddy Malone','Mikey Weisshaar','Josh Yago','Andrew McMeekin'
]);
const AWARDS_PER_PAGE=6;
const AWARD_TEAM_WIN_WEIGHT=.40;
let awardPage=0,awardYear=0,historyView='recap',historyBracketState=null,historyStandingsPage=0,historyStandingsConference='',historyScheduleTeam=null,historySchedulePage=0;
const awardImpact=p=>p.goals*2+p.assists*1.5+p.saves*.52+p.wins*.6+p.balls*.4+p.checks*1.25;
const awardSeason=()=>season.year||1;
for(const query of ['(max-height:360px)','(max-height:420px)','(max-height:440px)','(max-height:560px)','(max-height:640px)','(max-width:520px)'])matchMedia(query).addEventListener('change',()=>{
 if(season&&view==='awards'&&!$('office').hidden)renderAwards();
});

function awardCandidates(games,league=L,state=season){
 const halfway=league.roundsFor(state).slice(0,6).reduce((sum,week)=>sum+week.length,0);
 const totals=new Map();
 for(const [index,game] of games.entries()){
  for(const line of game||[]){
   const p=totals.get(line.id)??{id:line.id,name:line.name,position:line.position||
    knownPlayers.find(row=>row[3]===line.id)?.[2],gp:0,goals:0,assists:0,saves:0,wins:0,balls:0,checks:0,caused:0,faceoffs:0,early:0,late:0,earlyGP:0,lateGP:0,gamesByTeam:new Map()};
   if(line.position)p.position=positionNames[line.position]??line.position;
   p.gp++;
   p.team=line.team;
   p.gamesByTeam.set(line.team,(p.gamesByTeam.get(line.team)||0)+1);
   for(const key of ['goals','assists','saves','wins','balls','checks','caused','faceoffs'])p[key]+=line[key]||0;
   const half=index<halfway?'early':'late';
   p[half]+=awardImpact({...line,balls:line.balls||0,checks:line.checks||0});
   p[half+'GP']++;
   totals.set(p.id,p);
  }
 }
 return [...totals.values()].filter(p=>p.gp>0);
}

function archiveChampionship(edition,state=season){
 if(!state.finished||edition.championship)return;
 const final=state.playoffs.find(game=>game.stage===finalPlayoffStage(state));
 if(!final)return;
 const homeWon=final.x>final.y;
 edition.championship={
  champion:homeWon?final.a:final.b,runnerUp:homeWon?final.b:final.a,
  winnerScore:homeWon?final.x:final.y,runnerUpScore:homeWon?final.y:final.x
 };
}
function archivePlayoffBracket(edition,state,league){
 if(!state.finished||!edition.championship||edition.playoffBracket)return;
 const {seeds,automatic,...bracket}=league.playoffBracket(state);
 const {club,year,week,stage,finished,collegeCalendar,proExpansion,clubRelocations,playoffTeamCount}=state;
 edition.playoffBracket={state:{club,year,week,stage,finished,collegeCalendar,playoffTeamCount,proExpansion:proExpansion?.slice(),clubRelocations:{...clubRelocations}},
  bracket:{...bracket,seeds:[...seeds],automatic:automatic?[...automatic]:[]}};
}
function savedPlayoffBracket(snapshot){
 return {...snapshot.bracket,seeds:new Map(snapshot.bracket.seeds),automatic:new Set(snapshot.bracket.automatic)};
}
function seasonStandingsSnapshot(state,league){
 const standings=conference=>league.standings(state,conference).map(({id,w,l,pf,pa,conference:affiliation,conferenceWins,conferenceLosses})=>({
  id,name:league.full(id),w,l,diff:pf-pa,...(league.college?{conference:affiliation,conferenceWins,conferenceLosses}:{})
 }));
 return {club:state.club,division:league.division,groups:league.college?
  [{label:league.divisionLabel??'College',teams:standings()}]:
  ['East','West'].map(label=>({label,teams:standings(label)}))};
}

function historyHeader(year,seasonPicker){
 const views=[['recap','Recap'],['bracket','Playoffs'],['standings','Standings'],['schedule','Schedules']];
 return '<header class="lobby-card-header history-heading"><h2>Season '+year+' History</h2>'+seasonPicker+'</header>'+
  '<nav class="history-toolbar" aria-label="History views">'+views.map(([id,label])=>
   '<button type="button" class="quiet" data-history-view="'+id+'" aria-pressed="'+(historyView===id)+'">'+label+'</button>').join('')+
  '<button type="button" class="quiet" data-coach-rank-action="open">Coach Rankings</button>'+
  '<button type="button" class="quiet" data-hall-open>Personal Hall</button>'+
  '<button type="button" class="quiet" data-pro-hall-open>PLL Hall of Fame</button></nav>';
}

function archivedCollegeSeason(state,year,division){
 return division?state.collegeResults?.[division+':'+year]:null;
}

function renderHistorySchedule(edition,year,seasonPicker,legacy){
 const source=historicalScheduleSource(edition,year===awardSeason()?season:null,legacy);
 return '<article class="card history-panel">'+historyHeader(year,seasonPicker)+teamScheduleMarkup(source,{
  team:historyScheduleTeam,page:historySchedulePage,perPage:careerLeaguePageSize(),id:'history-schedule-team',
  pager:(page,pages)=>{historySchedulePage=page;return pages>1?legacyPager('history-schedule-page',page,pages):'';}
 })+'</article>';
}

function renderHistoryBracket(edition,year,seasonPicker){
 const saved=edition?.playoffBracket;
 const division=edition?.awardDivision===undefined?L.division:edition.awardDivision;
 const legacy=archivedCollegeSeason(season,year,division);
 const state=saved?.state??legacy??(year===awardSeason()&&inPostseason(season)?season:null);
 historyBracketState=state;
 const league=state===season?L:state?franchiseLeagueForSave(state):L;
 const bracket=saved?savedPlayoffBracket(saved):undefined;
 const content=state?renderPlayoffBracket({state,league,interactive:false,bracket,compact:window.innerHeight<=420}):
  championshipRecap(edition,year===awardSeason(),{interactive:false})+
  '<p class="roster-note">'+(edition?.championship?'This older season has a saved final score.':'The bracket appears here when playoffs begin.')+'</p>';
 return '<article class="card schedule-card playoff-card history-bracket history-panel">'+historyHeader(year,seasonPicker)+'<div class="history-bracket-body">'+content+'</div></article>';
}
function renderHistoryStandings(edition,year,seasonPicker){
 const division=edition?.awardDivision===undefined?L.division:edition.awardDivision;
 const legacy=archivedCollegeSeason(season,year,division);
 const current=year===awardSeason();
 const state=current?season:legacy;
 const saved=edition?.standings;
 const snapshot=(!current&&saved&&(!legacy||saved.groups[0]?.teams[0]?.conference)&&saved)||
  (state&&seasonStandingsSnapshot(state,current?L:franchiseLeagueForSave(state)));
 const header=historyHeader(year,seasonPicker);
 if(!snapshot)return '<article class="card history-panel">'+header+
  '<p class="roster-note">Regular-season records were unavailable when this season was archived.</p></article>';
 const perPage=window.innerHeight<=360?4:window.innerHeight<=560?7:window.innerHeight<=640?5:9;
 const {page,pages,table}=historyStandingsTable(snapshot,historyStandingsPage,snapshot.division?Math.max(2,perPage-1):perPage,historyStandingsConference);
 historyStandingsPage=page;
 return '<article class="card history-panel">'+header+'<div class="history-standings">'+(snapshot.division?collegeConferencePicker(snapshot.groups[0].teams,historyStandingsConference,'history-conference'):'')+table+
  (pages>1?legacyPager('history-standings-page',page,pages):'')+'</div></article>';
}

function historyStandingsTable(snapshot,page,perPage,conference=''){
 const league=snapshot.division?NCAA_DIVISIONS[snapshot.division]:null;
 const groups=league&&conference?[{label:conference,teams:collegeStandingsRows(snapshot.groups[0].teams,conference)}]:snapshot.groups;
 const count=Math.max(1,...groups.map(group=>group.teams.length));
 const pages=Math.ceil(count/perPage);
 const showConference=Boolean(league&&groups[0].teams[0]?.conference);
 page=clamp(page,0,pages-1);
 const start=page*perPage;
 const tables=groups.map(({label,teams})=>
  '<section><h3>'+escapeRoster(label)+'</h3><table class="rows"><thead><tr><th>#</th><th>Team</th><th>Record</th>'+(showConference?'<th>Conf.</th>':'')+'<th>Diff</th></tr></thead><tbody>'+
  (teams.slice(start,start+perPage).map((team,index)=>{
   const logo=(league??franchiseLeague(team.id)).badge(team.id);
   return '<tr'+(team.id===snapshot.club?' class="mine"':'')+'><td>'+(start+index+1)+'</td><td><span class="history-standings-team">'+logo+
    '<span title="'+escapeRoster(team.name)+'">'+escapeRoster(team.name)+'</span></span></td><td>'+team.w+'–'+team.l+'</td>'+(showConference?'<td>'+team.conferenceWins+'–'+team.conferenceLosses+'</td>':'')+'<td>'+team.diff+'</td></tr>';
  }).join('')||'<tr><td colspan="4">—</td></tr>')+'</tbody></table></section>').join('');
 return {page,pages,count,table:'<div class="history-standings-grid" data-groups="'+snapshot.groups.length+'">'+tables+'</div>'};
}

function recapTeam(club,score,champion,interactive=true){
 const league=franchiseLeague(club);
 const team=league.team(club);
 const name=escapeRoster(team?league.full(club):club);
 const contents='<span class="recap-crest">'+league.badge(escapeRoster(club))+'</span>'+
  '<span class="recap-team-name">'+name+'</span><strong class="recap-score">'+(score??'–')+'</strong>';
 const tone=' style="--recap-team:'+ (team?teamThemeColors(team).tint:'#656977')+'"';
 const attrs=' class="recap-team'+(champion?' recap-winner':'')+'"'+tone;
 return interactive&&L.team(club)?'<button type="button" data-club-profile="'+escapeRoster(club)+'"'+attrs+'>'+contents+'</button>':
  '<div'+attrs+'>'+contents+'</div>';
}

function championshipRecap(edition,current,{state=season,interactive=true,headingAction=''}={}){
 const title=edition?.championship;
 const status=current&&!state.finished?'The championship is still ahead.':'The final score is unavailable for this season.';
 if(!title)return '<section class="recap-final"><h3>Championship'+headingAction+'</h3><p class="recap-pending">'+status+'</p></section>';
 const league=franchiseLeague(title.champion);
 const name=escapeRoster(league.team(title.champion)?league.full(title.champion):title.champion);
 return '<section class="recap-final"><h3>Championship '+(headingAction||'<span>Final</span>')+'</h3><div class="recap-matchup">'+
  recapTeam(title.runnerUp,title.runnerUpScore,false,interactive)+recapTeam(title.champion,title.winnerScore,true,interactive)+'</div>'+
  '<div class="recap-champion">'+awardIcon('mvp')+'<span>Champion</span><strong>'+name+'</strong></div>'+
  (title.mvp?'<div class="recap-champion recap-mvp">'+awardIcon('mvp')+'<span>'+championshipPlayerTitle(title.champion)+'</span><strong>'+escapeRoster(title.mvp.player[1])+'</strong></div>':'')+'</section>';
}

function collegeAwardPerformance(player){
 const {goals,assists,balls,saves,checks,caused,wins,faceoffs,gp,position}=player;
 const groundBalls=balls/gp,points=(goals+assists)/gp,stops=(caused+checks*.3)/gp;
 switch(position){
  case 'Goalie':return saves/gp/12;
  case 'Faceoff':return wins/gp/14+(faceoffs?wins/faceoffs*.35:0)+groundBalls*.025;
  case 'Defense':case 'Long Stick Midfield':case 'Defensive Midfield':return stops/2.6+groundBalls*.075+points*.23;
  default:return points/4.5+groundBalls*.055+stops*.08;
 }
}
function finalizeAwards({career=false,games=null}={}){
 if(!inPostseason(season))return null;
 const year=awardSeason(),history=season.awardsHistory??={};
 const archived=history[year];
 if(archived&&(!L.division||archived.allAmericans)){
  archived.standings??=seasonStandingsSnapshot(season,L);
  archiveChampionship(archived);archivePlayoffBracket(archived,season,L);
  if(season.finished&&!L.college&&!career)archived.teamSchedule??=archiveTeamSchedule(season,L);
  return archived;
 }
 const edition=buildAwardEdition(L,season,games??syncLeaderGames(-1,{trackProfiles:!career}),{career,archived});
 edition.standings=seasonStandingsSnapshot(season,L);
 history[year]=edition;
 archivePlayoffBracket(edition,season,L);
 if(season.finished&&!L.college&&!career)edition.teamSchedule=archiveTeamSchedule(season,L);
 return edition;
}

function buildAwardEdition(league,state,games,{career=false,archived,rosterFor=roster,coachFor=cpuCoachAssignment}={}){
 const year=state.year||1;
 const players=awardCandidates(games,league,state);
 const wins=(league.college?league.standings(state):['East','West'].flatMap(conf=>league.standings(state,conf)))
  .sort((a,b)=>b.w-a.w||(b.pf-b.pa)-(a.pf-a.pa)||a.id.localeCompare(b.id));
 const teamWinRate=new Map(wins.map(team=>[team.id,team.w/Math.max(1,team.w+team.l)]));
 const teamSuccess=player=>{
  let weighted=0;
  for(const [club,games] of player.gamesByTeam)weighted+=(teamWinRate.get(club)??.5)*games;
  return weighted/player.gp;
 };
 const best=(score,eligible=()=>true,winWeight=AWARD_TEAM_WIN_WEIGHT)=>{
  const candidates=players.filter(eligible).map(player=>({player,performance:score(player)}));
  if(!candidates.length)return null;
  // Put each award's stat formula on the same scale as regular-season win rate.
  const floor=Math.min(0,...candidates.map(entry=>entry.performance));
  const ceiling=Math.max(...candidates.map(entry=>entry.performance));
  for(const entry of candidates){
   const performance=ceiling>floor?(entry.performance-floor)/(ceiling-floor):0;
   entry.vote=(1-winWeight)*performance+winWeight*teamSuccess(entry.player);
  }
  candidates.sort((a,b)=>b.vote-a.vote||b.performance-a.performance||
   b.player.gp-a.player.gp||a.player.name.localeCompare(b.player.name));
  const {id,name,team}=candidates[0].player;
  const player=league.division?rosterFor(team).find(row=>row[3]===id):null;
  return {id,name,team,...(player?{player:[...player]}:{})};
 };
 const role=(...positions)=>p=>positions.includes(p.position);
 const honors=(key,weight)=>p=>leaderRandom(year+':'+key+':'+p.id)()*12+p.gp*.35+weight(p);
 const coachClub=wins[0].id;
 const college=Boolean(league.division);
 const eligibleCollege=p=>p.gp>=3;
 const collegeBest=(score,role=()=>true,weight)=>best(score,p=>eligibleCollege(p)&&role(p),weight);
 const specialistScore=p=>p.caused*2+p.checks*.7+p.balls*.8+p.goals;
 const playerOfYear=p=>collegeAwardPerformance(p)*Math.sqrt(p.gp);
 const offensiveScore=p=>p.goals*2+p.assists;
 const winners={
  mvp:college?collegeBest(playerOfYear):best(awardImpact),
  attack:best(offensiveScore,role('Attack')),
  midfield:league.division==='d1'?collegeBest(playerOfYear,role('Midfield','Faceoff','Long Stick Midfield','Defensive Midfield')):
   best(p=>offensiveScore(p)+p.balls*.65+p.checks,role('Midfield')),
  defense:best(p=>college?specialistScore(p):p.checks*3+p.balls+p.assists*.3,role('Defense')),
  goalie:best(p=>p.saves,role('Goalie')),
  faceoff:best(p=>p.wins,p=>p.wins>0),
  lsm:best(p=>college?specialistScore(p):p.checks*2+p.balls+p.goals,role('Long Stick Midfield')),
  ssdm:best(p=>college?specialistScore(p):p.checks*2+p.balls+p.assists+p.goals,role('Defensive Midfield')),
  rookie:college?null:best(awardImpact,p=>career&&p.id===CAREER_PLAYER?year===1:year===1?SEASON_ONE_ROOKIES.has(p.name):draftedThisSeason(p.id)),
  coach:{name:!career&&coachClub===state.club?state.coach||'Head coach':coachFor(coachClub).name,team:coachClub},
  comeback:best(p=>p.late/p.lateGP-p.early/p.earlyGP,p=>p.earlyGP>=2&&p.lateGP>=2),
  teammate:best(honors('teammate',p=>p.assists*.06+p.balls*.05)),
  leadership:best(honors('leadership',p=>awardImpact(p)*.025)),
  sportsmanship:best(honors('sportsmanship',()=>0),()=>true,0),
  humanitarian:best(honors('humanitarian',()=>0),()=>true,0)
 };
 if(league.division==='d1')winners.tewaaraton=collegeBest(playerOfYear,()=>true,.25);
 if(league.division==='d2')for(const region of ['North','South']){
  const zone=region.toLowerCase();
  const inRegion=p=>league.team(p.team)?.region===region;
  winners[zone+'-overall']=collegeBest(playerOfYear,inRegion);
  winners[zone+'-offense']=collegeBest(offensiveScore,p=>inRegion(p)&&role('Attack','Midfield')(p));
  winners[zone+'-defense']=collegeBest(playerOfYear,p=>inRegion(p)&&role('Defense','Long Stick Midfield','Defensive Midfield','Goalie')(p));
 }
 const awardDivision=league.division??null;
 const categories=seasonAwardList(league,{awardDivision});
 const results=Object.fromEntries(categories.map(([key])=>[key,winners[key]]));
 const edition=archived??{awardDivision,winners:results,participants:players.map(p=>p.id),teamWinWeight:AWARD_TEAM_WIN_WEIGHT};
 if(awardDivision){
  for(const [key] of D2_REGION_AWARDS)if(awardDivision==='d2')edition.winners[key]??=results[key];
  const honors=[];
  const roleSlots={Attack:3,Midfield:3,Defense:3,Goalie:1,Faceoff:1,'Long Stick Midfield':1,'Defensive Midfield':1};
  for(const [position,slots] of Object.entries(roleSlots)){
   const picked=new Set();
   for(let tier=0;tier<4;tier++)for(let slot=0;slot<slots;slot++){
    const honor=collegeBest(playerOfYear,p=>p.position===position&&!picked.has(p.id));
    if(!honor)break;
    honors.push({...honor,tier});picked.add(honor.id);
   }
  }
  edition.allAmericans=honors;
 }
 archiveChampionship(edition,state);
 return edition;
}

function renderAwards(){
 const latest=awardSeason();
 finalizeAwards();
 const years=Object.keys(season.awardsHistory||{}).map(Number);
 const collegeYears=Object.values(season.collegeResults??{}).filter(result=>result.collegeCalendar===L.division&&L.college)
  .map(result=>result.year).filter(Number.isFinite);
 const choices=[...new Set([...years,...collegeYears,...Object.keys(season.allStarHistory??{}).map(Number),latest])].sort((a,b)=>b-a);
 const lastFinal=years.filter(year=>season.awardsHistory[year]?.championship).sort((a,b)=>b-a)[0];
 const selected=choices.includes(awardYear)?awardYear:season.awardsHistory?.[latest]?latest:lastFinal??latest;
 let edition=season.awardsHistory?.[selected];
 const legacy=archivedCollegeSeason(season,selected,edition?.awardDivision===undefined?L.division:edition.awardDivision);
 if(!edition&&legacy){
  edition={awardDivision:legacy.collegeCalendar,winners:{}};
  archiveChampionship(edition,legacy);
 }
 const seasonPicker='<select id="award-year" aria-label="History season">'+choices.map(year=>
  '<option value="'+year+'"'+(year===selected?' selected':'')+'>Season '+year+'</option>').join('')+'</select>';
 if(historyView==='bracket'){$('desk').innerHTML=renderHistoryBracket(edition,selected,seasonPicker);return;}
 historyBracketState=null;
 if(historyView==='standings'){$('desk').innerHTML=renderHistoryStandings(edition,selected,seasonPicker);return;}
 if(historyView==='schedule'){$('desk').innerHTML=renderHistorySchedule(edition,selected,seasonPicker,legacy);return;}
 const awards=seasonAwardList(L,edition).map(([id,label])=>[id,label,edition?.winners[id]]);
 const allStar=allStarEvent(selected);
 if(allStar?.host){const {name,club}=allStar.host;awards.push(['all-star-coach','All-Star Coach',{name,team:club}]);}
 if(allStar?.result?.mvp){const {id,name,club}=allStar.result.mvp;awards.push(['all-star-mvp','All-Star Game MVP',{id,name,team:club}]);}
 for(const honor of edition?.allAmericans??[])awards.push(['all-america',collegeAllAmericaTitle(honor.tier),honor]);
 const perPage=window.innerHeight<=360?2:window.innerHeight<=440||window.innerWidth<=520?4:AWARDS_PER_PAGE;
 const pages=Math.max(1,Math.ceil(awards.length/perPage));
 awardPage=Math.max(0,Math.min(awardPage,pages-1));
 const start=awardPage*perPage;
 const cards=awards.slice(start,start+perPage).map(([id,label,winner])=>{
  const playerId=winner&&!['coach','all-star-coach'].includes(id)?(winner.id||knownPlayers.find(row=>row[1]===winner.name)?.[3]):null;
  const name=winner?escapeRoster(winner.name):'';
  const recipient=playerId?'<button type="button" class="award-winner" data-award-profile="'+escapeRoster(playerId)+'" data-award-team="'+escapeRoster(winner.team)+'">'+name+'</button>':
   '<strong>'+(winner?name:edition?'No eligible player':'Pending')+'</strong>';
  const team=winner?.team?'<span class="recap-award-team">'+escapeRoster(winner.team)+'</span>':'';
  return '<li>'+awardIcon(id)+'<div><div class="recap-award-recipient">'+recipient+team+'</div><span class="recap-award-label">'+escapeRoster(label)+'</span></div></li>';
 }).join('');
 $('desk').innerHTML='<article class="card award-card season-recap history-panel">'+historyHeader(selected,seasonPicker)+'<div class="history-recap-body">'+
  championshipRecap(edition,selected===latest,{headingAction:allStar?'<button type="button" class="quiet all-star-history-link" data-all-star-year="'+selected+'">All-Star Game</button>':''})+
  '<section class="recap-awards"><h3>Season Awards</h3><ul class="recap-award-list">'+cards+'</ul>'+
  '<div class="lobby-pager"><button type="button" class="quiet" data-award-page="-1"'+(!awardPage?' disabled':'')+'>Previous</button><span aria-live="polite">Awards '+(start+1)+'–'+Math.min(start+perPage,awards.length)+' of '+awards.length+'</span><button type="button" class="quiet" data-award-page="1"'+(awardPage===pages-1?' disabled':'')+'>Next</button></div></section></div></article>';
}
