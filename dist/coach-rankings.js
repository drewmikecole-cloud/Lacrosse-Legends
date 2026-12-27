'use strict';

const COACH_RANKING_PAGE_SIZE=5;
const coachRankingModes={all:'All-time wins',save:'Save wins'};
let coachRankingLeague='pro',coachRankingPage=0,coachRankingMode='all';
const realCoachKey=name=>'real:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'');
const coachingDivision=(league=L)=>league.division??'pro';
const coachRecordKey=(league=L,year=season.year||1)=>coachingDivision(league)+':'+year;

function coachRankingIdentity(club){
 if(club===season.club)return {id:'user',name:season.coach||'Coach'};
 const year=season.year||1;
 const pending=season.coaching?.vacancies?.[club];
 const move=season.coaching?.moves?.find(entry=>entry.team===club&&entry.year===year&&entry.departed);
 const departed=pending?.year===year?pending:move;
 const coach=departed?{
  id:departed.departedId||season.coaching?.available?.find(staff=>staff.name===departed.departed)?.id||'initial-'+club,
  name:departed.departed
 }:cpuCoachAssignment(club);
 const real=realCoachKey(coach.name);
 const isHistorical=coach.id.startsWith('initial-')&&Object.values(HISTORICAL_COACH_RECORDS)
  .some(records=>records.some(([name])=>realCoachKey(name)===real));
 return {id:isHistorical?real:coach.id.startsWith('initial-')?coach.id+':'+coach.name.toLowerCase():coach.id,name:coach.name};
}
function currentCoachRankingSeason(){
 const totals=new Map(L.teams.map(team=>[team.id,{...coachRankingIdentity(team.id),club:team.id,
  wins:0,losses:0,ties:0,titles:0,awards:0}]));
 for(const {a,b,x,y} of [...season.regular,...season.playoffs]){
  for(const [club,scored,allowed] of [[a,x,y],[b,y,x]]){
   const row=totals.get(club);
   if(row)row[scored===allowed?'ties':scored>allowed?'wins':'losses']++;
  }
 }
 if(season.finished&&totals.has(season.champion))totals.get(season.champion).titles=1;
 const award=season.awardsHistory?.[season.year||1]?.winners?.coach?.team;
 if(totals.has(award))totals.get(award).awards=1;
 return [...totals.values()];
}
function archiveCoachRankings(){
 const history=coachingLedger().rankings??={};
 const key=coachRecordKey();
 if(Object.hasOwn(history,key))return false;
 history[key]=currentCoachRankingSeason();
 return true;
}
function coachRankingRows(division,mode=coachRankingMode){
 const rows=new Map();
 const entry=(id,name,club)=>{
  if(!rows.has(id))rows.set(id,{id,name,club,wins:0,losses:0,ties:0,titles:0,awards:0,
   realWins:0,realLosses:0,realTies:0,hasRealRecord:false,lastYear:0});
  return rows.get(id);
 };
 for(const [name,club,wins,losses,ties=0] of HISTORICAL_COACH_RECORDS[division]){
  Object.assign(entry(realCoachKey(name),name,club),{realWins:wins,realLosses:losses,realTies:ties,hasRealRecord:true});
 }
 const history=season.coaching?.rankings??{};
 const year=season.year||1,key=coachRecordKey();
 const add=(saved,recordYear)=>{
  const coach=entry(saved.id,saved.name,saved.club);
  for(const stat of ['wins','losses','ties','titles','awards'])coach[stat]+=saved[stat]||0;
  if(recordYear>=coach.lastYear){
   coach.club=saved.club;
   coach.lastYear=recordYear;
  }
  if(saved.id==='user')coach.name=season.coach||'Coach';
 };
 for(const [savedKey,coaches] of Object.entries(history)){
  const [league,recordYear]=savedKey.split(':');
  if(league===division)for(const coach of coaches)add(coach,Number(recordYear));
 }
 if(division===coachingDivision()&&!Object.hasOwn(history,key)){
  for(const coach of currentCoachRankingSeason())add(coach,year);
 }
 // Earlier saves retain the user's yearly records even when old CPU game logs are gone.
 for(const previous of season.coachCareer?.seasons??[]){
  const divisionOfClub=coachingDivision(franchiseLeague(previous.club));
  if(divisionOfClub!==division||coachRecordKey(franchiseLeague(previous.club),previous.year)===key||
   history[division+':'+previous.year]?.some(coach=>coach.id==='user'))continue;
  add({...previous,id:'user',name:season.coach||'Coach',titles:Number(Boolean(previous.title)),awards:Number(Boolean(previous.coachAward))},previous.year);
 }
 return [...rows.values()].filter(row=>mode==='all'||row.lastYear>0).map(row=>{
  const record={wins:row.wins+row.realWins,losses:row.losses+row.realLosses,ties:row.ties+row.realTies};
  const {wins,losses,ties}=mode==='all'?record:row;
  const games=wins+losses+ties;
  return {...row,record,rankWins:wins,rate:games?(wins+ties/2)/games:null};
 }).sort((a,b)=>b.rankWins-a.rankWins||(b.rate??-1)-(a.rate??-1)||b.titles-a.titles||a.name.localeCompare(b.name));
}

function coachRankingRecord(wins,losses,ties=0){
 return wins+'–'+losses+(ties?'–'+ties:'');
}
function renderCoachRankings(){
 const coaches=coachRankingRows(coachRankingLeague),pages=Math.max(1,Math.ceil(coaches.length/COACH_RANKING_PAGE_SIZE));
 coachRankingPage=clamp(coachRankingPage,0,pages-1);
 const start=coachRankingPage*COACH_RANKING_PAGE_SIZE;
 const current=coaches.findIndex(row=>row.id==='user'),career=current>=0?coaches[current]:null;
 const tabs=collegeDivisionButtons('data-coach-rank-league',coachRankingLeague);
 const modes=Object.entries(coachRankingModes).map(([id,label])=>
  '<button type="button" class="quiet" data-coach-rank-mode="'+id+'" aria-pressed="'+(coachRankingMode===id)+'">'+label+'</button>').join('');
 const rows=coaches.slice(start,start+COACH_RANKING_PAGE_SIZE).map((row,index)=>{
  const rank=start+index+1;
  const club=(L.team(row.club)??franchiseLeague(row.club).team(row.club))?.city??row.club;
  return '<tr data-coach-ranking-row="'+escapeRoster(row.id)+'"'+(row.id==='user'?' class="mine"':'')+'><td>'+rank+'</td><th scope="row">'+
   escapeRoster(row.name)+' <small>'+escapeRoster(club||'')+'</small></th>'+
   '<td><b>'+coachRankingRecord(row.record.wins,row.record.losses,row.record.ties)+'</b></td>'+
   '<td>'+(row.hasRealRecord?coachRankingRecord(row.realWins,row.realLosses,row.realTies):'—')+'</td>'+
   '<td>'+coachRankingRecord(row.wins,row.losses,row.ties)+'</td>'+
   '<td><b>'+row.rankWins+'</b></td><td>'+(row.rate===null?'—':(row.rate*100).toFixed(1)+'%')+'</td><td>'+row.titles+'</td><td>'+row.awards+'</td></tr>';
 }).join('');
 const note=coachRankingLeague==='pro'?'Historical PLL regular season through 2025.':'NCAA college career records through 2025.';
 const sources=HISTORICAL_COACH_SOURCES[coachRankingLeague].map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+'</a>').join(' · ');
 $('desk').innerHTML='<article class="card coach-rankings"><header class="lobby-card-header"><h2>Coach Rankings</h2>'+
  '<button type="button" class="quiet" data-coach-rank-action="history">History</button></header>'+
  '<div class="coach-rank-controls"><nav class="league-pick" aria-label="League">'+tabs+'</nav><nav aria-label="Rank by">'+modes+'</nav>'+
  (career?'<button class="quiet" type="button" data-coach-rank-action="mine">Your coach #'+(current+1)+' · '+coachRankingRecord(career.wins,career.losses,career.ties)+'</button>':'')+'</div>'+
  '<table class="rows"><colgroup><col class="coach-rank-number"><col class="coach-rank-name">'+
  '<col class="coach-rank-record" span="3"><col class="coach-rank-count"><col class="coach-rank-percent">'+
  '<col class="coach-rank-count" span="2"></colgroup><thead><tr><th scope="col">#</th><th scope="col">Coach</th><th scope="col" title="Historical and save results combined">Record</th><th scope="col">Real W–L</th>'+
  '<th scope="col">Save W–L</th><th scope="col">Wins</th><th scope="col">Win %</th><th scope="col" title="Championships in this save">Titles</th><th scope="col" title="Coach of the Year awards in this save">COY</th>'+
  '</tr></thead><tbody>'+rows+'</tbody></table>'+
  '<footer><p class="roster-note">'+note+' '+sources+'</p>'+
  '<nav class="lobby-pager" aria-label="Coach ranking pages"><button type="button" class="quiet" data-coach-rank-page="-1"'+(!coachRankingPage?' disabled':'')+'>Prev</button>'+
  '<span aria-live="polite">'+(coachRankingPage+1)+' / '+pages+'</span>'+
  '<button type="button" class="quiet" data-coach-rank-page="1"'+(coachRankingPage+1===pages?' disabled':'')+'>Next</button></nav></footer></article>';
}
function handleCoachRankings(button){
 const {coachRankAction,coachRankLeague,coachRankMode,coachRankPage}=button.dataset;
 if(activeSlot===null)return false;
 if(view==='awards'&&coachRankAction==='open'){
  coachRankingLeague=coachingDivision();coachRankingPage=0;coachRankingMode='all';
  view='coach-rankings';render();GameMenus.focus($('desk').querySelector('[data-coach-rank-action="history"]'));return true;
 }
 if(view!=='coach-rankings')return false;
 if(coachRankAction==='history'){
  view='awards';render();GameMenus.focus($('desk').querySelector('[data-coach-rank-action="open"]'));return true;
 }
 if(coachRankAction==='mine'){
  coachRankingPage=Math.floor(coachRankingRows(coachRankingLeague).findIndex(row=>row.id==='user')/COACH_RANKING_PAGE_SIZE);
 }else if(Object.hasOwn(HISTORICAL_COACH_RECORDS,coachRankLeague)){
  coachRankingLeague=coachRankLeague;coachRankingPage=0;
 }else if(Object.hasOwn(coachRankingModes,coachRankMode)){
  coachRankingMode=coachRankMode;coachRankingPage=0;
 }else if(coachRankPage){
  coachRankingPage+=Number(coachRankPage);
 }else return false;
 renderCoachRankings();
 const focus=coachRankLeague?'[data-coach-rank-league][aria-pressed=true]':coachRankMode?'[data-coach-rank-mode][aria-pressed=true]':
  coachRankPage?'[data-coach-rank-page="'+coachRankPage+'"]:not(:disabled),[data-coach-rank-page]:not(:disabled)':'[data-coach-rank-action="mine"]';
 GameMenus.focus($('desk').querySelector(focus));
 return true;
}
