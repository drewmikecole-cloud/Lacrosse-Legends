'use strict';

const CAREER_LEAGUE_VIEWS={schedule:'Schedule',standings:'Standings',playoffs:'Playoffs',leaders:'League Leaders'};
const CAREER_HISTORY_VIEWS={seasons:'Recap',playoffs:'Playoffs',standings:'Standings',schedule:'Schedules',milestones:'Milestones'};
const CAREER_TABLE_PAGE=5;
const careerLeaguePageSize=()=>innerHeight<=350||innerWidth<=360&&innerHeight<=600?2:
 innerHeight<=420||innerWidth<=390?3:CAREER_TABLE_PAGE;
const careerLeagueCache=new WeakMap();
let careerLeagueView='schedule',careerLeaguePage=0,careerLeaderStat='goals',careerStandingsDivision=null,careerStandingsConference='',careerScheduleTeam=null;
let careerHistoryView='seasons',careerHistoryIndex=null,careerHistoryPage=0,careerHistoryBracketState=null,careerHistoryConference='',careerHistoryScheduleTeam=null;

function resetCareerHub(){
 careerLeagueView='schedule';careerLeaguePage=0;careerLeaderStat='goals';careerStandingsDivision=null;careerStandingsConference='';cpuNewsPage=0;
 careerHistoryView='seasons';careerHistoryIndex=null;careerHistoryPage=0;careerHistoryConference='';careerChemistryPage=0;careerScheduleTeam=null;careerHistoryScheduleTeam=null;
}
function careerLeagueContext(state,league,read){
 const previousState=season,previousLeague=L;
 try{season=state;L=league;return read();}
 finally{season=previousState;L=previousLeague;}
}
function careerLeagueGames(state,league,index=-1,match=g){
 return careerLeagueContext(state,league,()=>{
  // Save played box scores only. Simulated opponents can be regenerated from season results.
  const saved=state.leagueBoxes??={};
  if(index>=0&&match)saved[index]=leaderMatchRows(match);
  let games=careerLeagueCache.get(state);
  if(!games){games=[];careerLeagueCache.set(state,games);}
  syncLeaderGames(-1,{trackProfiles:false,ledger:games});
  for(const [played,rows] of Object.entries(saved))games[played]=rows;
  return games;
 });
}
function careerHubChoices(choices,active,attribute){
 return Object.entries(choices).map(([key,label])=>'<button class="quiet" type="button" '+attribute+
  '="'+key+'" aria-pressed="'+(active===key)+'">'+label+'</button>').join('');
}
function careerTable(headings,rows){
 return '<table class="rows career-hub-table"><thead><tr>'+headings.map(label=>'<th scope="col">'+label+'</th>').join('')+
  '</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
}
function careerPager(page,total,attribute,perPage=CAREER_TABLE_PAGE){
 const pages=Math.ceil(total/perPage);
 if(pages<2)return '';
 return '<div class="lobby-pager"><button class="quiet" data-career-hub-page="'+attribute+'" data-step="-1"'+(!page?' disabled':'')+
  '>Previous</button><span aria-live="polite">'+(page+1)+' / '+pages+'</span>'+
  '<button class="quiet" data-career-hub-page="'+attribute+'" data-step="1"'+(page>=pages-1?' disabled':'')+'>Next</button></div>';
}
function careerClubLabel(league,id,short=false,state=null){
 return '<span class="career-club-label">'+league.badge(id)+'<span>'+collegeRankBadge(league,state,id)+escapeRoster(short?league.team(id).city:league.full(id))+'</span></span>';
}
function careerLeagueSchedule(state,league){
 const pageSize=careerLeaguePageSize();
 return teamScheduleMarkup(currentScheduleSource(state,league),{
  team:careerScheduleTeam,page:careerLeaguePage,perPage:pageSize,id:'career-schedule-team',
  pager:(page,pages,total)=>{careerLeaguePage=page;return careerPager(page,total,'league',pageSize);}
 });
}
function careerLeagueStandings(state,league){
 const pageSize=careerLeaguePageSize();
 const division=league.college&&careerStandingsDivision==='pll'?league.division:careerStandingsDivision??league.division??'pll';
 const tabs=league.college?collegeDivisionShort:{pll:'PLL',...collegeDivisionShort};
 const nav='<nav class="career-hub-nav college-standings-tabs" aria-label="Standings divisions">'+
  careerHubChoices(tabs,division,'data-career-standings-division')+'</nav>';
 if(division!=='pll'){
  const college=NCAA_DIVISIONS[division];
  const results=careerLeagueContext(state,league,()=>linkedCollegeSeason(division));
  const all=college.standings(results),teams=collegeStandingsRows(all,careerStandingsConference);
  careerLeaguePage=clamp(careerLeaguePage,0,Math.max(0,Math.ceil(teams.length/pageSize)-1));
  return '<div class="college-conference-tools">'+nav+collegeConferencePicker(all,careerStandingsConference,'career-conference')+'</div>'+
   collegeStandingsTable(results,college,careerLeaguePage,pageSize,team=>careerClubLabel(college,team.id,true,results),teams)+
   careerPager(careerLeaguePage,teams.length,'league',pageSize);
 }
 const rows=['East','West'].flatMap(conf=>league.standings(state,conf));
 careerLeaguePage=clamp(careerLeaguePage,0,Math.max(0,Math.ceil(rows.length/pageSize)-1));
 const start=careerLeaguePage*pageSize;
 const visible=rows.slice(start,start+pageSize).map(team=>
  '<tr'+(team.id===state.club?' class="mine"':'')+'><td>'+team.conference+'</td><td>'+
  careerClubLabel(league,team.id,true,state)+'</td><td>'+team.w+'</td><td>'+team.l+'</td><td>'+(team.pf-team.pa)+'</td></tr>');
 return nav+careerTable(['Conf','Team','W','L','Diff'],visible)+careerPager(careerLeaguePage,rows.length,'league',pageSize);
}
function careerLeagueLeaders(state,league){
 const pageSize=careerLeaguePageSize();
 const games=careerLeagueGames(state,league),rows=leagueLeaderRows(games,careerLeaderStat);
 careerLeaguePage=clamp(careerLeaguePage,0,Math.max(0,Math.ceil(rows.length/pageSize)-1));
 const start=careerLeaguePage*pageSize;
 const visible=rows.slice(start,start+pageSize).map(row=>
  '<tr'+(row.name===state.player[1]&&row.team===state.club?' class="mine"':'')+'><td>'+
  (1+rows.findIndex(item=>item.value===row.value))+'</td><td>'+escapeRoster(row.name)+'</td><td>'+row.team+'</td><td>'+row.value+'</td></tr>');
 return '<div class="career-hub-nav career-leader-stats">'+careerHubChoices(leaderCategories,careerLeaderStat,'data-career-leader')+'</div>'+
  (visible.length?careerTable(['Rank','Player','Club',leaderCategories[careerLeaderStat]],visible):
   '<p class="roster-note">No recorded '+leaderCategories[careerLeaderStat].toLowerCase()+' this season.</p>')+
  careerPager(careerLeaguePage,rows.length,'league',pageSize)+
  '<p class="roster-note">Regular season · Other matchups use simulated stats.'+
  (games.includes(null)?' Some earlier games have no box score.':'')+'</p>';
}
function careerProRankings(state,league){
 const entries=teamRankings(state,league),pageSize=careerLeaguePageSize();
 careerLeaguePage=clamp(careerLeaguePage,0,Math.max(0,Math.ceil(entries.length/pageSize)-1));
 const offset=careerLeaguePage*pageSize;
 return '<section class="league-rankings-panel"><p class="roster-note">Win percentage and goal differential. Team ratings break ties.</p>'+
  rankingRows(entries.slice(offset,offset+pageSize),state,league)+careerPager(careerLeaguePage,entries.length,'league',pageSize)+'</section>';
}
function renderCareerLeague(state,league){
 const views={schedule:careerLeagueSchedule,standings:careerLeagueStandings,leaders:careerLeagueLeaders,
  playoffs:()=>renderPlayoffBracket({league,state,interactive:false,showRecords:true,compact:innerHeight<=420}),
  rankings:()=>league.division?renderCollegeRankings(state,league,careerLeaguePageSize()):careerProRankings(state,league),
  transactions:()=>cpuTransactionMarkup(state,league,true,Math.min(3,careerLeaguePageSize()))};
 const options=league.division?{...CAREER_LEAGUE_VIEWS,rankings:'Rankings'}:
  {...CAREER_LEAGUE_VIEWS,rankings:'Rankings',transactions:'Moves'};
 if(!Object.hasOwn(options,careerLeagueView))careerLeagueView='schedule';
 return '<section class="card career-content career-hub career-league"><header class="matchup-header"><h2>League</h2><span>'+
  (league.divisionLabel??'PLL')+'</span></header><nav class="career-hub-nav" aria-label="League views">'+
  careerHubChoices(options,careerLeagueView,'data-career-league')+'</nav>'+
  views[careerLeagueView](state,league)+'</section>';
}

function careerSeasonSummary(state,league){
 const edition=inPostseason(state)?careerLeagueContext(state,league,()=>{
  const result=finalizeAwards({career:true,games:careerLeagueGames(state,league)});
  if(result?.championship)result.championship.mvp??=championshipMvp(result.championship);
  return result;
 }):null;
 return {club:state.club,year:state.year,college:league.college,record:careerRecord(state),
  champion:state.champion,championship:edition?.championship,playoffBracket:edition?.playoffBracket,
  standings:edition?.standings??seasonStandingsSnapshot(state,league),
  awardDivision:league.division??null,awards:edition?.winners??{},allAmericans:edition?.allAmericans,
  stats:{...state.seasonTotals},last:state.seasonTotals?.games&&state.last?{...state.last}:undefined};
}
function archiveCareerSeason(state,league){
 return [...(state.careerHistory??[]),{...careerSeasonSummary(state,league),teamSchedule:archiveTeamSchedule(state,league)}];
}
function careerHistoryMilestones(state){
 const milestones=[];
 if(state.showcase)milestones.push(['High School','State Championship · '+state.showcase.scores.join('–')+' · Recruit grade '+state.showcase.grade+'/100']);
 const first=state.careerHistory?.find(edition=>edition.college)?.club??(collegeTeam(state.club)?state.club:null);
 if(first)milestones.push(['Freshman','Joined '+collegeFull(first)]);
 for(const transfer of state.transfers??[])milestones.push([
  CAREER_CLASSES[transfer.year]||'Year '+transfer.year,
  collegeFull(transfer.from)+' → '+collegeFull(transfer.to)
 ]);
 if(state.draft)milestones.push(['Pro Draft','Pick #'+state.draft.pick+' · '+League.full(state.draft.club)+
  (state.draft.rookieOverall?' · '+state.draft.rookieOverall+' rookie OVR':'')]);
 const pageSize=window.innerHeight<=360?3:CAREER_TABLE_PAGE;
 careerHistoryPage=clamp(careerHistoryPage,0,Math.max(0,Math.ceil(milestones.length/pageSize)-1));
 const start=careerHistoryPage*pageSize;
 return milestones.length?careerTable(['Stage','Milestone'],milestones.slice(start,start+pageSize)
  .map(([label,description])=>'<tr><td>'+label+'</td><td>'+escapeRoster(description)+'</td></tr>'))+
  careerPager(careerHistoryPage,milestones.length,'history',pageSize):'<p class="roster-note">Your career milestones appear here.</p>';
}
function renderCareerHistory(state,league){
 const entries=[...(state.careerHistory??[])];
 if(!state.entry)entries.push(careerSeasonSummary(state,league));
 const index=entries[careerHistoryIndex]?careerHistoryIndex:entries.length-1;
 const edition=entries[index],current=index===entries.length-1&&!state.entry;
 const legacy=edition?.college&&!current?archivedCollegeSeason(state,edition.year,edition.awardDivision??collegeLeagueForClub(edition.club)?.division):null;
 const yearPicker=careerHistoryView!=='milestones'&&entries.length>1?'<select id="career-history-season" aria-label="Career history season">'+
  entries.map((entry,i)=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+
   (entry.college?CAREER_CLASSES[entry.year]||'College Year '+entry.year:'Pro Season '+entry.year)+
   (i===entries.length-1&&!state.finished?' · Current':'')+'</option>').join('')+'</select>':'';
 let body;
 careerHistoryBracketState=null;
 if(careerHistoryView==='milestones')body=careerHistoryMilestones(state);
 else if(!edition)body='<p class="roster-note">Finish a season to see the championship result and league awards here.</p>';
 else if(careerHistoryView==='schedule'){
  const pageSize=careerLeaguePageSize();
  body=teamScheduleMarkup(historicalScheduleSource(edition,current?state:null,legacy),{
   team:careerHistoryScheduleTeam,page:careerHistoryPage,perPage:pageSize,id:'career-history-schedule-team',
   pager:(page,pages,total)=>{careerHistoryPage=page;return careerPager(page,total,'history',pageSize);}
  });
 }else if(careerHistoryView==='standings'){
  const snapshot=legacy&&!edition.standings?.groups[0]?.teams[0]?.conference?seasonStandingsSnapshot(legacy,franchiseLeagueForSave(legacy)):edition.standings;
  if(snapshot){
   const perPage=innerHeight<=360?3:innerHeight<=440?5:7;
   const {page,table,count}=historyStandingsTable(snapshot,careerHistoryPage,perPage,careerHistoryConference);
   careerHistoryPage=page;
   body='<div class="history-standings">'+(snapshot.division?collegeConferencePicker(snapshot.groups[0].teams,careerHistoryConference,'career-history-conference'):'')+
    table+careerPager(page,count,'history',perPage)+'</div>';
  }else body='<p class="roster-note">'+escapeRoster(franchiseLeague(edition.club).full(edition.club))+' · '+edition.record+
   '</p><p class="roster-note">Full standings were unavailable when this season was saved.</p>';
 }else if(careerHistoryView==='playoffs'){
  const snapshot=edition.playoffBracket;
  careerHistoryBracketState=snapshot?.state??legacy??(current&&inPostseason(state)?state:null);
  body=careerHistoryBracketState?'<div class="history-bracket-body">'+renderPlayoffBracket({
   state:careerHistoryBracketState,league:careerHistoryBracketState===state?league:franchiseLeagueForSave(careerHistoryBracketState),interactive:false,
   bracket:snapshot?savedPlayoffBracket(snapshot):undefined,compact:window.innerHeight<=420
  })+'</div>':
   championshipRecap(edition,current,{state,interactive:false})+
   '<p class="roster-note">'+(edition.championship?'Full bracket was unavailable when this season was saved.':'The bracket appears here when playoffs begin.')+'</p>';
 }else{
  const awardLeague=franchiseLeague(edition.club);
  const awards=seasonAwardList(awardLeague,{awardDivision:edition.awardDivision,winners:edition.awards}).filter(([key])=>edition.awards[key]).map(([key,title])=>[key,title,edition.awards[key]]);
  for(const honor of edition.allAmericans??[])awards.push(['all-america',collegeAllAmericaTitle(honor.tier),honor]);
  const wins=awards.filter(([, ,winner])=>winner.id===CAREER_PLAYER).length;
  const pageSize=window.innerHeight<=360?2:3;
  careerHistoryPage=clamp(careerHistoryPage,0,Math.max(0,Math.ceil(awards.length/pageSize)-1));
  const start=careerHistoryPage*pageSize;
  body='<div class="career-season-summary"><p class="roster-note">'+escapeRoster(franchiseLeague(edition.club).full(edition.club))+' · '+edition.record+' · '+
   (edition.stats.goals||0)+' G · '+(edition.stats.assists||0)+' A · '+(edition.stats.balls||0)+' GB'+(wins?' · '+wins+' awards won':'')+'</p><button class="quiet" type="button" data-career-season-stats="'+edition.year+
   '" data-stat-level="'+(edition.college?'college':'pro')+'">Season Stats</button></div>'+
   '<div class="career-recap">'+championshipRecap(edition,current,{state,interactive:false})+
   '<section class="career-season-awards"><h3>Season Awards</h3>'+
   (awards.length?careerTable(['Award','Winner'],awards.slice(start,start+pageSize).map(([key,title,winner])=>{
    return '<tr'+(winner.id===CAREER_PLAYER?' class="mine"':'')+'><td>'+awardIcon(key)+escapeRoster(title)+'</td><td>'+
     escapeRoster(winner.name)+' · '+winner.team+'</td></tr>';
   }))+careerPager(careerHistoryPage,awards.length,'history',pageSize):'<p class="roster-note">No award results recorded.</p>')+
   '</section></div>';
 }
 return '<section class="card career-content career-hub career-history"><header class="matchup-header"><h2>History</h2>'+yearPicker+'</header>'+
  '<nav class="career-hub-nav career-history-nav" aria-label="History views">'+
  careerHubChoices(CAREER_HISTORY_VIEWS,careerHistoryView,'data-career-history')+'</nav>'+body+'</section>';
}
function handleCareerHub(button){
 const data=button.dataset;
 if(careerTab==='league'&&(Object.hasOwn(CAREER_LEAGUE_VIEWS,data.careerLeague)||data.careerLeague==='rankings'&&careerLeague(playerCareer).division||
  data.careerLeague==='transactions'&&!careerLeague(playerCareer).college)){
  careerLeagueView=data.careerLeague;careerLeaguePage=0;cpuNewsPage=0;return true;
 }
 if(careerTab==='league'&&careerLeagueView==='standings'&&(Object.hasOwn(NCAA_DIVISIONS,data.careerStandingsDivision)||
  data.careerStandingsDivision==='pll'&&!careerLeague(playerCareer).college)){
  careerStandingsDivision=data.careerStandingsDivision;careerStandingsConference='';careerLeaguePage=0;return true;
 }
 if(careerTab==='league'&&careerLeagueView==='transactions'&&data.cpuNewsPage){
  cpuNewsPage+=Number(data.cpuNewsPage);return true;
 }
 if(careerTab==='league'&&Object.hasOwn(leaderCategories,data.careerLeader)){
  careerLeaderStat=data.careerLeader;careerLeaguePage=0;return true;
 }
 if(careerTab==='history'&&Object.hasOwn(CAREER_HISTORY_VIEWS,data.careerHistory)){
  careerHistoryView=data.careerHistory;careerHistoryPage=0;return true;
 }
 if(careerTab===data.careerHubPage){
  if(careerTab==='league')careerLeaguePage+=Number(data.step);
  else if(careerTab==='history')careerHistoryPage+=Number(data.step);
  else if(careerTab==='chemistry')careerChemistryPage+=Number(data.step);
  else return false;
  return true;
 }
 return false;
}
