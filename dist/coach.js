'use strict';

const COACH_TERM=2;
const PROGRAMS_PER_PAGE=8;
let coachJobLeague='d1',coachJobPage=0,coachHistoryPage=0;
const COACH_HISTORY_PAGE_SIZE=4;
matchMedia('(max-height:350px)').addEventListener('change',()=>{
 if(season&&view==='coach'&&!$('office').hidden)renderCoachProfile();
});
function coachCareer(){
 return season.coachCareer??={through:(season.year||1)+COACH_TERM-1,seasons:[]};
}
function coachContractExpired(){
 return season.finished&&(season.year||1)>=coachCareer().through;
}
function coachDismissed(){
 const dismissal=coachCareer().dismissed;
 return dismissal?.year===(season.year||1)&&dismissal.club===season.club;
}
function coachWonSeasonAward(year,club){
 return season.awardsHistory?.[year]?.winners?.coach?.team===club;
}
function coachAwardTitle(row){
 const edition=season.awardsHistory?.[row.year];
 return seasonAwardList(franchiseLeague(row.club),edition).find(([key])=>key==='coach')?.[1]??'Coach of the Year';
}
function coachMatchHighlights(club,regular,playoffs,league){
 let playoffWins=0,playoffLosses=0,bestWin=null,worstLoss=null;
 for(const [postseason,games] of [[false,regular],[true,playoffs]]){
  for(const game of games){
   if((game.a!==club&&game.b!==club)||!Number.isFinite(game.x)||!Number.isFinite(game.y))continue;
   const home=game.a===club,scored=home?game.x:game.y,allowed=home?game.y:game.x,margin=scored-allowed;
   if(postseason){playoffWins+=Number(margin>0);playoffLosses+=Number(margin<0);}
   const opponent=home?game.b:game.a;
   const name=league.team(opponent)?league.full(opponent):opponent;
   const line={scored,allowed,margin,opponent:name,postseason};
   if(margin>0&&(!bestWin||margin>bestWin.margin))bestWin=line;
   if(margin<0&&(!worstLoss||margin<worstLoss.margin))worstLoss=line;
  }
 }
 return {playoffWins,playoffLosses,bestWin,worstLoss};
}

function coachHistorySeason(row){
 if(row.playoffWins!==undefined)return row;
 const division=collegeLeagueForClub(row.club)?.division;
 const college=division&&season.collegeResults?.[division+':'+row.year];
 const snapshot=season.awardsHistory?.[row.year]?.playoffBracket;
 if(college?.club===row.club)return {...row,...coachMatchHighlights(row.club,college.regular,college.playoffs,franchiseLeagueForSave(college))};
 if(snapshot?.state.club!==row.club)return row;
 const bracket=snapshot.bracket;
 const games=(bracket.rounds??[bracket.playIns??[],bracket.opening??[],bracket.quarters,bracket.semis,[bracket.final]]).flat().filter(Boolean);
 return {...row,...coachMatchHighlights(row.club,[],games,franchiseLeagueForSave(snapshot.state)),partialHighlights:true};
}

function coachHostedAllStar(row){
 const host=allStarEvent(row.year)?.host;
 return host?.id==='user'&&host.club===row.club;
}

function coachSeasonResult(){
 const year=season.year||1;
 if(inPostseason(season))finalizeAwards();
 const results=[...season.regular,...season.playoffs].filter(game=>game.a===season.club||game.b===season.club);
 const wins=results.filter(game=>game.x>game.y?game.a===season.club:game.b===season.club).length;
 return {year,club:season.club,wins,losses:results.length-wins,title:season.champion===season.club,
  coachAward:coachWonSeasonAward(year,season.club),...coachMatchHighlights(season.club,season.regular,season.playoffs,L)};
}
function archiveCoachSeason(){
 const career=coachCareer(),result=coachSeasonResult();
 for(const entry of career.seasons){
  if(coachWonSeasonAward(entry.year,entry.club))entry.coachAward=true;
 }
 if(season.finished){
  const index=career.seasons.findIndex(entry=>entry.year===result.year);
  if(index<0)career.seasons.push(result);
  else career.seasons[index]={...result,coachAward:result.coachAward||career.seasons[index].coachAward};
 }
 return career;
}

function programPager(page,count,attribute,pageSize=PROGRAMS_PER_PAGE,{always=false}={}){
 const pages=Math.max(1,Math.ceil(count/pageSize));
 if(pages===1&&!always)return '';
 return '<div class="lobby-pager"><button class="quiet" '+attribute+'="-1"'+(page===0?' disabled':'')+'>Previous</button><span>'+(page+1)+' / '+pages+'</span><button class="quiet" '+attribute+'="1"'+(page===pages-1?' disabled':'')+'>Next</button></div>';
}
function renderCoachProfile(){
 const career=coachCareer();
 const current=coachSeasonResult();
 const results=[...career.seasons.filter(row=>row.year!==current.year).map(coachHistorySeason),current];
 const wins=results.reduce((sum,row)=>sum+row.wins,0);
 const losses=results.reduce((sum,row)=>sum+row.losses,0);
 const titles=results.filter(row=>row.title).length;
 const awardFor=row=>row.coachAward||coachWonSeasonAward(row.year,row.club);
 const coachAwards=results.filter(awardFor).length;
 const playoffWins=results.reduce((sum,row)=>sum+(row.playoffWins??0),0);
 const playoffLosses=results.reduce((sum,row)=>sum+(row.playoffLosses??0),0);
 const missingPlayoffs=results.some(row=>row.playoffWins===undefined);
 const missingHighlights=missingPlayoffs||results.some(row=>row.partialHighlights);
 const highlights=results.reduce((career,row)=>{
  if(row.bestWin&&(!career.bestWin||row.bestWin.margin>career.bestWin.margin))career.bestWin={...row.bestWin,year:row.year};
  if(row.worstLoss&&(!career.worstLoss||row.worstLoss.margin<career.worstLoss.margin))career.worstLoss={...row.worstLoss,year:row.year};
  return career;
 },{});
 const extreme=(label,line)=>'<div><small>'+label+(missingHighlights?'*':'')+'</small><b>'+
  (line?line.scored+'–'+line.allowed+' ('+(line.margin>0?'+':'')+line.margin+')':'—')+'</b>'+
  (line?'<span title="'+escapeRoster(line.opponent)+'">vs '+escapeRoster(line.opponent)+' · S'+line.year+(line.postseason?' · Playoffs':'')+'</span>':'')+'</div>';
 const pageSize=innerHeight<=350?2:COACH_HISTORY_PAGE_SIZE;
 const pages=Math.max(1,Math.ceil(results.length/pageSize));
 coachHistoryPage=clamp(coachHistoryPage,0,pages-1);
 const start=coachHistoryPage*pageSize;
 const pager=pages>1?'<div class="lobby-pager"><button type="button" class="quiet" data-coach-history="-1"'+(!coachHistoryPage?' disabled':'')+'>Previous</button><span>'+(coachHistoryPage+1)+' / '+pages+'</span><button type="button" class="quiet" data-coach-history="1"'+(coachHistoryPage===pages-1?' disabled':'')+'>Next</button></div>':'';
 const rows=[...results].reverse().slice(start,start+pageSize).map(row=>{
  const awards=[
   ...(awardFor(row)?[['coach',coachAwardTitle(row)]]:[]),
   ...(coachHostedAllStar(row)?[['all-star-coach','All-Star Coach']]:[])
  ].map(([key,label])=>'<span class="coach-honor" title="'+escapeRoster(label)+'">'+awardIcon(key)+'<strong>'+escapeRoster(label)+'</strong></span>').join('');
  return '<tr><td>'+row.year+'</td><td>'+escapeRoster(franchiseLeague(row.club).full(row.club))+(row.title?' · Champion':'')+
   '</td><td>'+row.wins+'–'+row.losses+'</td><td>'+(row.playoffWins===undefined?'—':row.playoffWins+'–'+row.playoffLosses)+
   '</td><td>'+(awards||'—')+'</td></tr>';
 }).join('');
 $('desk').innerHTML='<article class="card coach-card coach-profile-card"><div class="lobby-card-header coach-profile-heading">'+coachPortraitMarkup()+'<h2>'+escapeRoster(season.coach||'Coach')+'</h2><div class="coach-profile-actions">'+
  (coachContractExpired()?'<button class="primary" data-action="coach-jobs" aria-label="Browse coaching offers">Job Offers</button>':'')+
  '<button class="quiet" data-action="coach-back">Game Day</button></div></div>'+
  '<p class="roster-note">'+(L.divisionLabel??'PLL')+' · '+escapeRoster(L.full(season.club))+' · '+(coachDismissed()?'Contract not renewed':coachContractExpired()?'Contract expired':'Signed through Season '+career.through)+'</p>'+
  '<p class="roster-note">Coach '+franchiseCoachRating(season.club)+' OVR'+(career.lastReview?' · '+coachRatingChange(career.lastReview):'')+' · Career '+wins+'–'+losses+' · '+titles+' championship'+(titles===1?'':'s')+' · '+coachAwards+' Coach of the Year '+(coachAwards===1?'award':'awards')+'</p>'+
  '<div class="coach-records"><div><small>Playoff record'+(missingPlayoffs?'*':'')+'</small><b>'+playoffWins+'–'+playoffLosses+'</b></div>'+
  extreme('Best win',highlights.bestWin)+extreme('Worst loss',highlights.worstLoss)+'</div>'+
  '<table class="rows"><thead><tr><th>Season</th><th>Team</th><th>Record</th><th>Playoffs</th><th>Honors</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  (pager||missingHighlights?'<footer class="coach-profile-footer">'+
   (missingHighlights?'<p class="coach-record-note">* Based on saved game results.</p>':'')+pager+'</footer>':'')+'</article>';
 paintCoachPortrait($('desk').querySelector('.coach-portrait'),season.coachAppearance,L.team(season.club));
}
function renderCoachJobs(){
 const resume=coachResume();
 const vacancies=listCoachingOpenings();
 const qualified=vacancies.filter(job=>coachQualifies(job,resume));
 const league=collegeDivisionLeague(coachJobLeague)??proLeague(upcomingProExpansion(),season.clubRelocations);
 const leagueJobs=vacancies.filter(job=>league.team(job.club)).sort((a,b)=>Number(coachQualifies(b,resume))-Number(coachQualifies(a,resume))||league.full(a.club).localeCompare(league.full(b.club)));
 const pages=Math.max(1,Math.ceil(leagueJobs.length/PROGRAMS_PER_PAGE));
 coachJobPage=clamp(coachJobPage,0,pages-1);
 const jobs=leagueJobs.slice(coachJobPage*PROGRAMS_PER_PAGE,(coachJobPage+1)*PROGRAMS_PER_PAGE);
 const record=resume.wins+'–'+resume.losses;
 const renewal=coachDismissed()?'<span>Your previous club declined to renew.</span>':
  '<button type="button" class="quiet" data-coach-club="'+season.club+'">Renew with '+escapeRoster(L.team(season.club).city)+'</button>';
 const waiting=coachDismissed()&&!qualified.length?'<button type="button" class="quiet" data-action="coach-wait">Wait for next offseason</button>':'';
 const listed=jobs.length?'<div class="coach-offers">'+jobs.map(job=>{
  const requirement=coachingRequirements(job);
  const qualifies=coachQualifies(job,resume);
  const missing=[];
  if(resume.rating<requirement.rating)missing.push('OVR');
  if(resume.rate<requirement.rate)missing.push('win rate');
  const status=qualifies?'Eligible':'Below minimum: '+missing.join(' and ');
  const standard='Min. '+requirement.rating+' OVR · '+Math.round(requirement.rate*100)+'% wins';
  return '<button type="button" class="quiet" data-coach-club="'+job.club+'"'+(qualifies?'':' disabled')+'>'+mark(job.club)+'<span>'+escapeRoster(league.full(job.club))+
   '<small>'+escapeRoster(job.reason)+'</small><small>'+standard+'</small><small class="coach-eligibility">'+status+'</small></span></button>';
 }).join('')+'</div>':'<p class="roster-note">No open coaching jobs in this league.</p>';
 const blocked=vacancies.length-qualified.length;
 const leagues={pll:proLeague(upcomingProExpansion(),season.clubRelocations),...NCAA_DIVISIONS};
 const tabs=Object.entries(leagues).map(([key,option])=>{
  const count=vacancies.filter(job=>option.team(job.club)).length;
  return '<button type="button" class="quiet" data-coach-league="'+key+'" aria-pressed="'+(key===coachJobLeague)+'">'+
   (collegeDivisionShort[key]??'PLL')+' · '+count+'</button>';
 }).join('');
 $('desk').innerHTML='<article class="card coach-card"><div class="lobby-card-header"><h2>Open coaching jobs</h2><button class="quiet" data-action="coach-profile">Coach profile</button></div>'+
  '<nav class="league-pick" aria-label="Coaching job leagues">'+tabs+'</nav>'+
  '<p class="roster-note">'+resume.rating+' Coach OVR · '+record+' recent record · '+(resume.rate*100).toFixed(1)+'% wins'+
   (blocked?' · '+blocked+' opening'+(blocked===1?'':'s')+' above your qualifications':'')+'</p>'+listed+
  programPager(coachJobPage,leagueJobs.length,'data-coach-page')+'<div class="sub-actions">'+renewal+waiting+'</div></article>';
}
async function signCoachContract(club){
 if(!coachContractExpired()||club===season.club&&coachDismissed())return;
 if(!L.college&&(!season.offseason||season.offseason==='retirement')){beginOffseason();return;}
 const expansion=upcomingProExpansion();
 const league=franchiseLeague(club,expansion,season.clubRelocations);
 const team=league.team(club);
 if(!team)return;
 const currentSave=season;
 const opening=listCoachingOpenings().find(job=>job.club===club);
 if(club!==season.club&&(!opening||!coachQualifies(opening)))return;
 if(club!==season.club&&!(await GameMenus.ask('Accept a '+COACH_TERM+'-season contract with '+league.full(club)+' and leave '+L.full(season.club)+'?','Accept contract')))return;
 if(season!==currentSave||!coachContractExpired()||club!==season.club&&!listCoachingOpenings().some(job=>job.club===club&&coachQualifies(job)))return;
 reviewCoachingOffseason();
 const career=archiveCoachSeason(),year=coachingMarketYear()+1;
 career.through=year+COACH_TERM-1;
 if(club===season.club){
  resolveCoachingVacancies();
  delete career.jobSearchYear;
  Franchise.save(activeSlot,season);
  view=L.college?'scouting':'gameday';render();return;
 }
 if(L.college){
  archiveCollegeGraduates(season,L);
  archiveLinkedCollegeSeason();
  if(league!==L)(season.collegeRosterSeeds??={})[L.division]={year:(season.year||1)+1,teams:advanceCollegeRosters((season.year||1)+1)};
 }
 recordCoachTransfer(club,year-1);
 delete career.jobSearchYear;
 career.poorSeasons=0;
 const {coach,coachAppearance,coaching}=season;
 refreshPlayerHall();
 const next={...league.getNew(club),proLegacy:season.proLegacy,rosterTransactions:season.rosterTransactions,rivalryArchive:rivalryLedger(season),clubRelocations:season.clubRelocations,namePool:season.namePool,collegeRosterYear:season.collegeRosterYear,playerHallOfFame:season.playerHallOfFame,playerHistory:season.playerHistory,playerSkins:season.playerSkins,awardsHistory:season.awardsHistory,coach,coachAppearance,coachCareer:career,coaching,year};
 if(!league.college)next.playoffTeamCount=nextProPlayoffTeamCount(season);
 next.collegeAlumni=season.collegeAlumni;
 next.inbox=season.inbox;
 next.allStarHistory=season.allStarHistory;
 next.draftSelections=archivedDraftSelections();
 next.tradeWeekBase=tradeWeek();
 next.tradeNegotiations=season.tradeNegotiations;
 next.draftClasses=season.draftClasses;
 next.collegeResults=season.collegeResults;
 next.collegeRosterSeeds=season.collegeRosterSeeds;
 if(league.college&&league!==L)next.linkedCollegeRoster=true;
 if(league.college!==L.college){
  next.playerHistory=league.college?{...season.collegePlayerHistory}:{...season.pllPlayerHistory};
  if(L.college)next.collegePlayerHistory=season.playerHistory;
  else next.pllPlayerHistory=season.playerHistory;
 }
 if(league.college&&L.college)next.pllPlayerHistory=season.pllPlayerHistory;
 if(!league.college&&!L.college)next.collegePlayerHistory=season.collegePlayerHistory;
 if(league.college&&expansion.length)next.proExpansion=expansion;
 if(!league.college&&!L.college&&season.personnel){
  const otherRosters={...season.personnel.otherRosters,[season.club]:roster(season.club)};
  next.personnel={...season.personnel,roster:otherRosters[club]||roster(club),otherRosters};
  next.contracts=season.contracts;
  next.salaryModel=season.salaryModel;
  next.training=season.training;
  next.cpuDevelopmentThrough=season.cpuDevelopmentThrough;
 }
 if(league===L&&league.college){
  const commitments=collegeRecruitCommitments();
  const otherRosters=advanceCollegeRosters(year,commitments);
  next.collegeRecruitResults=commitments;
  next.personnel={roster:otherRosters[club],otherRosters};
  next.training=season.training;
  next.cpuDevelopmentThrough=season.cpuDevelopmentThrough;
 }
 Franchise.save(activeSlot,next);
 enterFranchise(activeSlot);
}
