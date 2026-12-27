'use strict';

let coachingMovesPage=0;
const COACH_MOVES_PER_PAGE=6;
const COACH_TACTICS=[
 {label:'Balanced',sets:['motion','crease','pick','iso']},
 {label:'Motion offense',sets:['motion','motion','motion','pick'],defense:'man'},
 {label:'Inside offense',sets:['crease','crease','motion','pick'],defense:'zone'},
 {label:'Pressure defense',sets:['iso','iso','pick','motion'],defense:'press'}
];
function coachTactics(name){return COACH_TACTICS[portraitSeed(name||'Balanced')%COACH_TACTICS.length];}

function coachingLedger(){
 const ledger=season.coaching??={staff:{},available:[],moves:[],reviewed:{}};
 ledger.staff??={};
 ledger.available??=[];
 ledger.moves??=[];
 ledger.reviewed??={};
 ledger.vacancies??={};
 ledger.marketYears??=[];
 return ledger;
}
function coachingLeague(id){return franchiseLeague(id,upcomingProExpansion(),season.clubRelocations);}
function cpuCoachAssignment(id,league=L,state=season){
 const profileRevision=clubProfileSetting(id)?.revision||0;
 const staff=state?.coaching?.staff?.[id];
 if(staff&&(staff.profileRevision||0)===profileRevision)return staff;
 return {
  ...staff,id:staff?.id||'initial-'+id,profileRevision,
  name:sharedClubCoachName(id),
  rating:clubCoachBaseline(id,league),
  through:staff?.through??2+portraitSeed(id)%2,
  poorSeasons:staff?.poorSeasons||0
 };
}
function coachRatingDelta(wins,games,expected,title,playoffs){
 const rate=wins/games;
 const bonus=title?1.5:playoffs ? .5 : 0;
 return clamp(Math.round((rate-.5)*9+(rate-expected)*4+bonus),-5,5);
}
function teamCoachReview(team,year){
 const regular=season.regular.filter(game=>game.a===team.id||game.b===team.id);
 if(!regular.length)return null;
 const wins=regular.filter(game=>game.x>game.y?game.a===team.id:game.b===team.id).length;
 const played=regular.length,winRate=wins/played;
 const expected=.38+clamp(franchiseTeamRating(team.id)-80,0,15)*.019;
 const delta=coachRatingDelta(wins,played,expected,season.champion===team.id,
  season.playoffs.some(game=>game.a===team.id||game.b===team.id));
 const coach=cpuCoachAssignment(team.id);
 const rating=clamp(coach.rating+delta,62,99);
 const poor=winRate<.45&&winRate<expected-.12;
 const poorSeasons=poor?coach.poorSeasons+1:0;
 const fired=team.id!==season.club&&poor&&
  (winRate<=.18||poorSeasons>=2||coach.through<=year);
 return {team,coach,rating,delta,poor,poorSeasons,fired,record:wins+'–'+(played-wins)};
}
function recruitCoach(teamId,year,outgoingId,{preferPool=false}={}){
 const ledger=coachingLedger();
 const marketStrength=clubCoachBaseline(teamId,coachingLeague(teamId));
 const random=leaderRandom('coach-market:'+teamId+':'+year+':'+ledger.moves.length);
 const names=new Set([...Object.values(COLLEGE_FRANCHISE_COACHES),...Object.values(PRO_FRANCHISE_COACHES),
  ...Object.values(EXPANSION_FRANCHISE_COACHES),...Object.values(ledger.staff).map(coach=>coach.name),
  ...ledger.available.map(coach=>coach.name),season.coach]);
 const fresh={id:'hire-'+teamId+'-'+year+'-'+ledger.moves.length,
  name:generatedPersonName(random,names),
  rating:clamp(Math.round(marketStrength-4+random()*8),67,94)};
 const employed=new Set(Object.values(ledger.staff).map(coach=>coach.id));
 const candidates=ledger.available.filter(coach=>coach.id!==outgoingId&&!employed.has(coach.id)&&
  (preferPool||coach.rating<=marketStrength+5));
 if(!preferPool||!candidates.length)candidates.push(fresh);
 const coach=candidates.sort((a,b)=>b.rating-a.rating)[0];
 ledger.available=ledger.available.filter(candidate=>candidate.id!==coach.id);
 const {id,name,rating}=coach;
 return {id,name,rating,poorSeasons:0,through:year+2,hiredAfter:year,profileRevision:clubProfileSetting(teamId)?.revision||0};
}
function hireExpansionCoaches(){
 const active=new Set(L.teams.map(team=>team.id));
 const approved=new Set([...active,...(season.proExpansion??[]),...offseasonExpansionDrafts().map(draft=>draft.club)]);
 const clubs=EXPANSION_TEAMS.filter(team=>approved.has(team.id)&&team.id!==season.club);
 if(!clubs.length)return false;
 const ledger=coachingLedger();
 let hired=false;
 for(const {id} of clubs){
  if(ledger.staff[id]||ledger.vacancies[id])continue;
  const debut=(season.year||1)+Number(!active.has(id));
  const coach=recruitCoach(id,debut-1,null,{preferPool:true});
  ledger.staff[id]=coach;
  ledger.moves.unshift({year:debut,team:id,hired:coach.name,rating:coach.rating,reason:'Expansion hire',firstHire:true});
  hired=true;
 }
 return hired;
}

function reviewCoachingOffseason(){
 if(!season?.finished||activeSlot===null)return false;
 const ledger=coachingLedger(),year=season.year||1,league=L.division??'pro';
 if(ledger.reviewed[league]===year||L.college&&ledger.reviewed.college===year)return archiveCoachRankings();
 finalizeAwards();
 archiveCoachRankings();
 ledger.reviewed[league]=year;
 const reviews=L.teams.map(team=>teamCoachReview(team,year)).filter(Boolean);
 for(const review of reviews){
  const {team,coach,rating,delta,poorSeasons,fired,record}=review;
  if(team.id===season.club){
   const career=coachCareer(),before=franchiseCoachRating(team.id);
   career.rating=clamp(before+delta,68,99);
   career.lastReview={year,delta:career.rating-before,record};
   career.poorSeasons=review.poor?(career.poorSeasons||0)+1:0;
   if(career.poorSeasons>=2&&career.through<=year)career.dismissed={year,club:team.id};
   continue;
  }
  const returned={...coach,rating,poorSeasons,lastReview:{year,delta:rating-coach.rating,record}};
  if(fired)openCoachingVacancy(team.id,year,returned,'Fired',record);
  else ledger.staff[team.id]={...returned,through:coach.through<=year?year+2:coach.through};
 }
 if(!coachContractExpired())resolveCoachingVacancies();
 return true;
}
function openCoachingVacancy(club,year,coach,reason,record='',rebuilding=false){
 const ledger=coachingLedger();
 if(ledger.vacancies[club])return;
 ledger.vacancies[club]={club,year,departed:coach.name,departedId:coach.id,reason,record,rebuilding};
 delete ledger.staff[club];
 if(coach.id&&!ledger.available.some(entry=>entry.id===coach.id))ledger.available.push(coach);
}
function resolveCoachingVacancies(acceptedClub=null){
 const ledger=coachingLedger();
 const openings=Object.values(ledger.vacancies).sort((a,b)=>
  clubCoachBaseline(b.club,coachingLeague(b.club))-clubCoachBaseline(a.club,coachingLeague(a.club)));
 for(const opening of openings){
  const {club,year,departed,departedId,reason,record}=opening;
  const joined=club===acceptedClub;
  const hired=joined?{name:season.coach||'Coach',rating:franchiseCoachRating(season.club)}:recruitCoach(club,year,departedId);
  if(!joined)ledger.staff[club]=hired;
  ledger.moves.unshift({year,team:club,departed,departedId,hired:hired.name,rating:hired.rating,record,reason});
  delete ledger.vacancies[club];
 }
 ledger.available=ledger.available.sort((a,b)=>b.rating-a.rating).slice(0,24);
}
function recordCoachTransfer(club,year){
 const from=season.club;
 const reason=coachDismissed()?'Contract not renewed':'Left for another job';
 openCoachingVacancy(from,year,{name:season.coach||'Coach'},reason);
 resolveCoachingVacancies(club);
}
function coachingMarketYear(){
 return coachCareer().jobSearchYear??(season.year||1);
}
function coachResume(){
 const current=coachSeasonResult();
 const recent=[...coachCareer().seasons.filter(row=>row.year!==current.year),current]
  .sort((a,b)=>b.year-a.year).slice(0,3);
 const wins=recent.reduce((sum,row)=>sum+row.wins,0);
 const losses=recent.reduce((sum,row)=>sum+row.losses,0);
 return {wins,losses,rate:wins/Math.max(1,wins+losses),rating:franchiseCoachRating(season.club)};
}
function coachingRequirements(opening){
 const league=coachingLeague(opening.club);
 const strength=clubCoachBaseline(opening.club,league);
 if(opening.rebuilding)return {rating:68,rate:0};
 if(strength>=91)return {rating:90,rate:.58};
 if(strength>=85)return {rating:84,rate:.50};
 if(strength>=79)return {rating:78,rate:.40};
 if(strength>=73)return {rating:72,rate:.25};
 return {rating:68,rate:.10};
}
function coachQualifies(opening,resume=coachResume()){
 const minimum=coachingRequirements(opening);
 return resume.rating>=minimum.rating&&resume.rate>=minimum.rate;
}
function listCoachingOpenings(){
 const year=coachingMarketYear();
 return Object.values(coachingLedger().vacancies).filter(job=>job.year===year&&job.club!==season.club);
}
function initializeCoachingMarket(){
 const ledger=coachingLedger(),year=coachingMarketYear();
 const initialized=ledger.marketYears.includes(year);
 if(!initialized)ledger.marketYears.push(year);
 const waiting=year>(season.year||1);
 let changed=!initialized;
 const openings=listCoachingOpenings();
 for(const league of [proLeague(upcomingProExpansion(),season.clubRelocations),...Object.values(NCAA_DIVISIONS)]){
  const active=(league.division??'pll')===(L.division??'pll');
  const existing=openings.filter(job=>league.team(job.club)).length;
  // In the played division, performance already generated vacancies.
  // Give every league a listing, including saves already in the offseason.
  const desired=initialized||active&&!waiting?1:
   league.college?Math.min(6,Math.max(2,Math.ceil(league.teams.length/12))):1;
  const count=Math.max(0,desired-existing);
  const candidates=league.teams.filter(team=>team.id!==season.club&&!ledger.vacancies[team.id]).map(team=>{
   const coach=cpuCoachAssignment(team.id,league);
   const expired=coach.through<=year;
   const priority=portraitSeed('staff-opening:'+year+':'+team.id)%100;
   return {team,coach,expired,priority};
  }).sort((a,b)=>Number(b.expired)-Number(a.expired)||b.priority-a.priority);
  for(const {team,coach,expired} of candidates.slice(0,count)){
   const rebuilding=league.college&&clubCoachBaseline(team.id,league)<=75;
   openCoachingVacancy(team.id,year,coach,expired?'Contract ended':'Coach stepped down','',rebuilding);
   changed=true;
  }
  if(waiting&&league.college&&!listCoachingOpenings().some(job=>coachQualifies(job))){
   const program=candidates.find(({team})=>!ledger.vacancies[team.id]&&clubCoachBaseline(team.id,league)<=75);
   if(program){openCoachingVacancy(program.team.id,year,program.coach,'Coach stepped down','',true);changed=true;}
  }
 }
 return changed;
}
function openCoachJobs(){
 if(!coachContractExpired())return;
 if(initializeCoachingMarket())Franchise.save(activeSlot,season);
 coachJobLeague=L.division??'pll';
 coachJobPage=0;
 view='coach-jobs';
 render();
}
function waitForCoachingOpenings(){
 if(!coachContractExpired()||!coachDismissed()||listCoachingOpenings().some(job=>coachQualifies(job)))return;
 resolveCoachingVacancies();
 coachCareer().jobSearchYear=coachingMarketYear()+1;
 initializeCoachingMarket();
 Franchise.save(activeSlot,season);
 coachJobPage=0;
 render();
}
function coachRatingChange(review){
 if(!review)return '';
 return (review.delta>=0?'+':'')+review.delta+' after Season '+review.year;
}
function renderCoachingMoves(){
 const ledger=coachingLedger();
 const pending=Object.values(ledger.vacancies).map(job=>({...job,team:job.club}));
 const moves=[...pending,...ledger.moves].sort((a,b)=>b.year-a.year);
 const pages=Math.max(1,Math.ceil(moves.length/COACH_MOVES_PER_PAGE));
 coachingMovesPage=clamp(coachingMovesPage,0,pages-1);
 const start=coachingMovesPage*COACH_MOVES_PER_PAGE;
 const rows=moves.slice(start,start+COACH_MOVES_PER_PAGE).map(move=>{
  const name=coachingLeague(move.team).full(move.team);
  return '<tr><td>'+(move.firstHire?'Season '+move.year:move.year)+'</td><td>'+escapeRoster(name)+'</td><td>'+escapeRoster(move.departed||'—')+' <small>'+escapeRoster(move.reason)+'</small></td><td>'+
   (move.hired?escapeRoster(move.hired)+' · '+move.rating+' OVR':'Open position')+'</td></tr>';
 }).join('');
 const pager=pages>1?'<div class="lobby-pager"><button class="quiet" data-coaching-moves-page="-1"'+(!coachingMovesPage?' disabled':'')+'>Previous</button><span>'+
  (coachingMovesPage+1)+' / '+pages+'</span><button class="quiet" data-coaching-moves-page="1"'+(coachingMovesPage===pages-1?' disabled':'')+'>Next</button></div>':'';
 $('desk').innerHTML='<article class="card coach-card"><div class="lobby-card-header"><h2>Coaching moves</h2><button class="quiet" data-action="coach-back">Game Day</button></div>'+
  (rows?'<table class="rows"><thead><tr><th>After season</th><th>Team</th><th>Out</th><th>New hire</th></tr></thead><tbody>'+rows+'</tbody></table>'+pager:
   '<p class="roster-note">No coaching changes this save yet. Teams review their staff in the offseason.</p>')+'</article>';
}
