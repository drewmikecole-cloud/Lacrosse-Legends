'use strict';

// Prospect names, positions and colleges from the PLL's 2027 Big Board and mock draft.
// Grades, projections, and salaries are gameplay values.
const COLLEGE_BOARD_SOURCE='https://www.premierlacrosseleague.com/articles/2027-pll-draft-big-board-1-0-post-5-in-5';
const REAL_DRAFT_BOARD=[
 ['Dom Pietramala','Attack','North Carolina',84,95],
 ['Bobby Van Buren','Defense','Ohio State',85,95],
 ['AJ Larkin','Long Stick Midfield','Maryland',83,94],
 ['Charlie Johnson','Defense','Duke',82,91],
 ['John Schroter','Defense','Virginia',82,93],
 ['Riley Figueiras','Defense','Syracuse',83,92],
 ['Max Sloat','Midfield','Duke',81,91],
 ['Ryan Colsey','Midfield','Virginia',81,90],
 ['Cardin Stoller','Goalie','Rutgers',81,92],
 ['Joey Terenzi','Midfield','Virginia',80,89],
 ['Patrick Pisano','Defense','Ohio State',77,87],
 ['Jimmy McCool','Goalie','Syracuse',78,88],
 ['Joaquin Villagomez','Attack','Towson',78,88],
 ['Cody Malawsky','Attack','Denver',79,89],
 ['Owen Tasse','Defense','Penn State',76,87],
 ['David Evanchick','Defense','Ohio State',76,86],
 ['Tristan Whitaker','Midfield','Syracuse',77,88],
 ['Tommy Wilk','Goalie','Michigan',76,86],
 ['Jack Cascadden','Faceoff','Cornell',79,89]
];
const DRAFT_ROUNDS=4,SCOUT_LIMIT=14,DRAFT_PAGE_SIZE=6;
let draftPage=0,draftNotice='',draftView='board',draftResultsRound=1;
const draftBoardCache=new Map();
const GENERATED_FIRST=['Avery','Beckett','Caleb','Drew','Ellis','Finn','Gavin','Hayden','Jace','Kai','Landon','Miles','Nolan','Owen','Parker','Quinn','Reed','Sawyer','Theo','Wyatt','Zane','Cade','Grant','Rory'];
const GENERATED_LAST=['Archer','Bennett','Carver','Dalton','Ellery','Foster','Grady','Hale','Irving','Jensen','Keane','Lowell','Mercer','Nash','Orton','Price','Reeve','Shaw','Turner','Voss','Walker','York','Blair','Sawyer'];
const COLLEGES=['North Carolina','Duke','Virginia','Syracuse','Ohio State','Maryland','Rutgers','Towson','Denver','Penn State','Michigan','Cornell'];
const DRAFT_POSITIONS=['Attack','Midfield','Defense','Goalie','Faceoff','Long Stick Midfield','Defensive Midfield'];

function baselineDraftBoard(year,size=64){
 const expanded=season?.namePool===2||year>2,key=year+':'+expanded+':'+size;
 if(draftBoardCache.has(key))return draftBoardCache.get(key);
 const real=year===2;
 const confirmed=real?REAL_DRAFT_BOARD:[];
 const names=new Set(confirmed.map(row=>row[0]));
 const entries=[...confirmed,...Array.from({length:size-confirmed.length},(_,index)=>{
  const random=leaderRandom('college-'+year+'-'+index);
  const rank=index+confirmed.length;
  const ovr=Math.max(65,84-Math.floor(rank/2)),potential=Math.min(97,ovr+7+Math.floor(random()*6));
  const name=expanded?generatedPersonName(leaderRandom('rookie-name:'+year+':'+index),names):
   GENERATED_FIRST[(index+year*7)%24]+' '+GENERATED_LAST[(index*7+year*11+Math.floor(index/24))%24];
  names.add(name);
  return [name,
   DRAFT_POSITIONS[(index+year)%DRAFT_POSITIONS.length],COLLEGES[Math.floor(random()*COLLEGES.length)],ovr,potential];
 })];
 const prospects=entries.map(([name,position,college,ovr,potential],i)=>({
  id:'rookie-'+year+'-'+i,name,position,college,ovr,potential,year,real:i<confirmed.length
 }));
 draftBoardCache.set(key,prospects);
 return prospects;
}
function proDraftGrade(prospect,draftYear){
 if(prospect.proDevelopment)return prospect;
 const ovr=clamp(Math.round(65+(prospect.ovr-65)*.5),65,77);
 const potential=clamp(Math.max(prospect.potential,ovr+10),ovr,97);
 return {...prospect,ovr,potential,proDevelopment:true,proDraftYear:draftYear};
}
function draftBoard(year=(season.year||1)+1){
 const active=season.rookieDraft?.year===year?season.rookieDraft:null;
 if(active?.board)return active.board;
 const minimum=L.teams.length*DRAFT_ROUNDS+12;
 const baseline=baselineDraftBoard(year,Math.max(64,minimum));
 const alumni=Object.values(season.collegeAlumni??{}).filter(prospect=>!prospect.enteredDraft&&prospect.year<=year);
 const connected=active?[]:linkedCollegeProspects(year);
 const identity=prospect=>(PROSPECT_ALIASES[prospect.name]??prospect.name).toLowerCase()+'@'+prospect.college;
 const board=new Map(alumni.map(prospect=>[identity(prospect),prospect]));
 for(const prospect of baseline){
  if(!active&&!prospect.real&&!collegeShortlist().includes(prospect.id))continue;
  const school=College.teams.find(team=>team.city===prospect.college)?.id;
  const row=prospect.real&&school?linkedCollegeRoster(school,year-1).find(row=>row[1]===(PROSPECT_ALIASES[prospect.name]??prospect.name)):null;
  if(!board.has(identity(prospect)))board.set(identity(prospect),row&&!active?{...prospect,school,sourceId:row[3],linked:true}:prospect);
 }
 for(const prospect of connected)if(!board.has(identity(prospect)))board.set(identity(prospect),prospect);
 for(const prospect of baseline){
  if(board.size>=minimum)break;
  if(!board.has(identity(prospect)))board.set(identity(prospect),prospect);
 }
 return [...board.values()].map(prospect=>proDraftGrade(prospect,year)).sort((a,b)=>b.ovr-a.ovr||b.potential-a.potential||a.id.localeCompare(b.id));
}
function draftProfile(id){
 if(season?.collegeAlumni?.[id])return season.collegeAlumni[id];
 const prospect=season?.rookieDraft?.board?.find(player=>player.id===id);
 if(prospect)return prospect;
 const match=/^rookie-(\d+)-(\d+)$/.exec(id);
 return match?baselineDraftBoard(Number(match[1]),Math.max(64,Number(match[2])+1))[Number(match[2])]:null;
}
function draftSlot(draft,index){
 const overall=index+1,picksPerRound=draft.order.length/DRAFT_ROUNDS;
 return {year:draft.year,round:Math.floor(index/picksPerRound)+1,pick:index%picksPerRound+1,overall,team:draft.order[index]};
}
function playerDraftSelection(id){
 const draft=season.rookieDraft;
 const index=draft?.picks.findIndex(pick=>pick.id===id)??-1;
 if(index>=0)return draftSlot(draft,index);
 return season.draftSelections?.[id];
}
function archivedDraftSelections(){
 const selections={...season.draftSelections};
 const draft=season.rookieDraft;
 draft?.picks.forEach((pick,index)=>{if(pick.id)selections[pick.id]=draftSlot(draft,index);});
 return selections;
}
function rookieSalary(pick){return pick<4?30000:25000;}
function collegeShortlist(){return Array.isArray(season.scoutedProspects)?season.scoutedProspects:[];}
function originalDraftPicks(year,legacy=false){
 const playoffExit=new Map();
 for(const game of season.playoffs??[]){
  playoffExit.set(game.a,game.stage);
  playoffExit.set(game.b,game.stage);
 }
 const records=['East','West'].flatMap(conference=>L.standings(season,conference));
 const rate=row=>row.w/(row.w+row.l||1);
 records.sort((a,b)=>(a.id===season.champion)-(b.id===season.champion)||
  (legacy?a.w-b.w:(playoffExit.get(a.id)??-1)-(playoffExit.get(b.id)??-1)||rate(a)-rate(b))||
  (a.pf-a.pa)-(b.pf-b.pa)||a.id.localeCompare(b.id));
 return Array.from({length:DRAFT_ROUNDS},(_,i)=>records.map(row=>tradePickId(year,i+1,row.id))).flat();
}
function draftPickIds(draft){
 return draft.pickIds??=originalDraftPicks(draft.year,true);
}
function availableProspects(){
 const picked=new Set(season.rookieDraft.picks.map(pick=>pick.id));
 return draftBoard(season.rookieDraft.year).filter(player=>!picked.has(player.id));
}
function rookieRow(player){
 const row=['–',player.name,player.position,player.id];
 if(player.proDevelopment)row.push(null,player.ovr,{potential:player.potential,draftYear:player.proDraftYear});
 return row;
}
function draftFits(team,index=season.rookieDraft.picks.length,released=null){
 const players=roster(team).filter(row=>row[3]!==released?.[3]);
 return players.length<PRO_ROSTER_LIMIT&&payroll(players)+rookieSalary(index)<=GAME_CAP;
}
function addDraftPick(team,prospect,released=null){
 const draft=season.rookieDraft;
 if(team!==draft.order[draft.picks.length])return false;
 const annual=rookieSalary(draft.picks.length);
 if(prospect&&!availableProspects().some(player=>player.id===prospect.id))return false;
 if(prospect){
  const row=rookieRow(prospect);
  const players=[...roster(team).filter(player=>player[3]!==released?.[3]),row];
  if(released&&!lineup(team,players).every(Boolean))return false;
  const pool=freeAgentPool().filter(player=>player[3]!==row[3]);
  if(released){
   delete season.contracts[released[3]];
   pool.push(released);
  }
  season.personnel??={};
  season.personnel.pool=pool;
  if(team===season.club)season.personnel.roster=players;
  else (season.personnel.otherRosters??={})[team]=players;
  season.contracts[row[3]]={annual,through:draft.year+2};
 }
 draft.picks.push({team,id:prospect?.id||null});
 return true;
}
function cpuDraftSelection(team,draft){
 const rosterRows=roster(team);
 const drafted=new Set(draft.picks.filter(pick=>pick.team===team).map(pick=>pick.id));
 const reserves=rosterRows.filter(player=>!drafted.has(player[3])&&canReleaseCpuPlayer(rosterRows,player))
  .sort((a,b)=>overall(a)-overall(b)||salary(b)-salary(a));
 const available=availableProspects().sort((a,b)=>{
  const value=p=>p.ovr+(p.potential-p.ovr)*.35+
   Math.max(0,CPU_DEPTH[rosterGroup(rookieRow(p))]-cpuRosterGroupCount(rosterRows,rosterGroup(rookieRow(p))))*2;
  return value(b)-value(a);
 });
 const prospect=available[0];
 const released=!prospect||draftFits(team)?null:
  reserves.find(row=>prospect.potential>=overall(row)&&draftFits(team,draft.picks.length,row));
 return {prospect,released};
}
function finishRookieDraft(){
 const prospects=availableProspects();
 const alumni=season.collegeAlumni??={};
 for(const prospect of draftBoard(season.rookieDraft.year)){
  if(!prospect.sourceId)continue;
  const collegeStats=collegeProspectStats(prospect);
  alumni[prospect.id]={...prospect,collegeStats,collegeCareer:collegeProspectCareer(prospect),collegeAwards:collegeProspectAwards(prospect),enteredDraft:season.rookieDraft.year};
 }
 const pool=new Map(freeAgentPool().map(row=>[row[3],row]));
 for(const player of prospects)pool.set(player.id,rookieRow(player));
 (season.personnel??={}).pool=[...pool.values()];
 season.offseason='postdraft';
}
function advanceCpuDraft(){
 const draft=season.rookieDraft;
 while(draft.picks.length<draft.order.length){
  const team=draft.order[draft.picks.length];
  if(team===season.club)return;
  const {prospect,released}=cpuDraftSelection(team,draft);
  if(!addDraftPick(team,prospect,released)&&!addDraftPick(team,prospect))addDraftPick(team,null);
 }
 finishRookieDraft();
}
function openRookieDraft(){
 if(!season.finished)return;
 const starting=season.offseason==='draft-week';
 if(starting){
  ensureContracts();
  const year=(season.year||1)+1;
  const pickIds=originalDraftPicks(year);
  const order=pickIds.map(id=>season.draftPickOwners?.[id]??id.split(':')[3]);
  season.rookieDraft={year,order,pickIds,picks:[],board:draftBoard(year)};
  season.offseason='draft';
  advanceCpuDraft();
  Franchise.save(activeSlot,season);
 }
 if(!season.rookieDraft)return;
 showRookieDraft('',starting?0:null);
}
function showRookieDraft(notice='',revealFrom=null){
 const draft=season.rookieDraft;
 view='draft';draftPage=0;draftNotice=notice;
 draftView=season.offseason==='postdraft'?'results':'board';
 draftResultsRound=draftView==='results'?(Number.isInteger(revealFrom)?DRAFT_ROUNDS:1):draftSlot(draft,draft.picks.length).round;
 beginDraftBroadcast(draft,revealFrom);
 render();
}
function makeRookiePick(id){
 if(season.offseason!=='draft'||draftBroadcastActive())return;
 const start=season.rookieDraft.picks.length;
 const player=id?availableProspects().find(row=>row.id===id):null;
 if(id&&!player)return;
 if(!addDraftPick(season.club,player))return;
 const notice=player?'Drafted '+player.name+' on a three-year deal.':'Pick passed.';
 advanceCpuDraft();
 Franchise.save(activeSlot,season);
 showRookieDraft(notice,start);
}
function draftedThisSeason(id){
 const year=season.year||1;
 return season.draftClasses?.[year]?.includes(id)||false;
}
function renderDraft(){
 if(view==='scouting'){renderScoutingBoard(false);return;}
 const draft=season.rookieDraft,finished=season.offseason==='postdraft';
 if(!draft||renderDraftBroadcast())return;
 const results=finished||draftView==='results';
 const current=draftSlot(draft,draft.picks.length);
 const onClock=!finished&&current.team===season.club;
 const pickIds=draftPickIds(draft);
 const entries=results?draft.picks.map((entry,index)=>({...entry,...draftSlot(draft,index),index}))
  .filter(entry=>entry.round===draftResultsRound):availableProspects();
 const pageSize=window.innerHeight<=300&&results?2:window.innerHeight<=350?3:DRAFT_PAGE_SIZE;
 const pages=Math.max(1,Math.ceil(entries.length/pageSize));
 draftPage=clamp(draftPage,0,pages-1);
 const start=draftPage*pageSize;
 const rosterRows=roster(season.club);
 const rows=entries.slice(start,start+pageSize).map(entry=>{
  if(results){
   const player=entry.id?draftProfile(entry.id):null;
   const origin=pickIds[entry.index]?.split(':')[3];
   const via=origin&&origin!==entry.team?' <small title="Original pick owner">via '+escapeRoster(origin)+'</small>':'';
   return '<tr'+(entry.team===season.club?' class="mine"':'')+'><td>#'+entry.overall+'</td><td>'+
    mark(entry.team)+escapeRoster(L.team(entry.team).name)+via+'</td><td>'+
    (player?escapeRoster(player.name):'Passed')+'</td><td>'+(player?positionShort[player.position]:'—')+'</td></tr>';
  }
  const grade=proScoutComplete(entry)?entry.ovr+' / '+entry.potential:(entry.ovr-5)+'–'+(entry.ovr+5);
  return '<tr><td>'+escapeRoster(entry.name)+'</td><td>'+escapeRoster(entry.college)+'</td><td>'+positionShort[entry.position]+'</td><td>'+grade+'</td>'+
   '<td><button type="button" class="agent-sign" data-draft-pick="'+entry.id+'"'+(onClock?'':' disabled')+'>Draft</button></td></tr>';
 }).join('');
 const headers=results?['Pick','Club','Player','Pos']:['Prospect','College','Pos','Grade','Move'];
 const status=finished?'Draft complete · Undrafted players are in free agency.':
  'Round '+current.round+'/'+DRAFT_ROUNDS+' · Pick #'+current.overall+' · '+dollars(rookieSalary(draft.picks.length))+'/yr';
 const notice=draftNotice||(!finished&&!draftFits(season.club)?'Make roster or cap room before the season.':'');
 const nav=pages>1?'<div class="sub-pages"><button class="quiet" data-draft-page="-1"'+(!draftPage?' disabled':'')+'>Prev</button><span>'+(draftPage+1)+' / '+pages+
  '</span><button class="quiet" data-draft-page="1"'+(draftPage===pages-1?' disabled':'')+'>Next</button></div>':'';
 const tabs=finished?'':'<div class="schedule-mode"><button class="quiet" data-draft-view="board" aria-pressed="'+!results+'">Board</button><button class="quiet" data-draft-view="results" aria-pressed="'+results+'">Picks ('+draft.picks.length+')</button></div>';
 const rounds=results?'<div class="schedule-mode draft-rounds" aria-label="Draft rounds">'+
  Array.from({length:DRAFT_ROUNDS},(_,index)=>'<button class="quiet" data-draft-round="'+(index+1)+'" aria-pressed="'+(index+1===draftResultsRound)+'">Round '+(index+1)+'</button>').join('')+'</div>':'';
 const actions=finished?'<button class="primary" data-action="offseason-gameday">End Draft</button>':
  '<button class="quiet" data-roster="box">Roster</button>'+(onClock?'<button class="quiet" data-draft-pick="">Pass</button><button class="primary" data-action="draft-trade">Trade Pick</button>':'');
 $('desk').innerHTML='<article class="box-score free-agents-sheet draft-sheet rookie-draft-sheet'+(results?' draft-results':'')+'"><header><h2>'+
  (finished?'Draft Results':onClock?'College Draft · On the Clock':'College Draft')+'</h2>'+tabs+'</header>'+
  (results?rounds:teamNeedsMarkup(rosterRows))+
  '<div class="sub-tables"><section><table><thead><tr>'+headers.map(label=>'<th scope="col"'+(label==='Grade'?' title="Scouted OVR and potential, or projected OVR range"':'')+'>'+label+'</th>').join('')+'</tr></thead><tbody>'+
  (rows||'<tr><td colspan="'+headers.length+'">'+(results?'No picks yet this round.':'No prospects remaining.')+'</td></tr>')+'</tbody></table></section></div>'+
  '<footer class="agent-footer"><p class="roster-note" role="status" title="'+escapeRoster(notice)+'">'+escapeRoster(notice?status+' · '+notice:status)+'</p>'+nav+actions+'</footer></article>';
}
