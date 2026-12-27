'use strict';

const CAREER_REHAB_PAGE_SIZE=5;
let careerRehabPage=0;

function careerInjury(state){
 return playerInjury(state.player,injuryRound(state),state);
}

function saveCareerInjury(state,injury,round){
 state.lastInjury=injury;
 if(injury)applyMatchInjury(state,CAREER_PLAYER,injury,round);
 return injury;
}

function finishInjuredCareerMatch(){
 if(!g.career||!g.liveIncident||g.recorded)return;
 finishSimulatedMatch(g,{injured:true});
}

function careerMedicalStrip(state,injury){
 const status=injury||state.lastInjury;
 if(!status)return '';
 const label=injury?injuryAvailability(injury,injuryRound(state)):status.kind==='minor'?'Available':'Cleared to play';
 return '<div class="career-medical-strip" data-out="'+Boolean(injury)+'"><strong>'+escapeRoster(status.label)+
  '</strong><span>'+label+'</span></div>';
}

function simulateCareerRecovery(){
 const state=playerCareer;
 if(!state||state.finished||!careerInjury(state)||g?.running)return false;
 const league=franchiseLeague(state.club);
 const previousLeague=L,previousSeason=season;
 const results=[];
 L=league;season=state;
 try{
  for(let fixture=league.nextFixture(state);fixture&&careerInjury(state);fixture=league.nextFixture(state)){
   const result=simulateFixture(fixture,Math.random,0),{scores}=result;
   const firstGame=state.regular.length;
   league.finish(state,...scores,!league.college||matchSettings.realism?franchiseTeamRating:undefined);
   const played=state.regular.findIndex((game,index)=>index>=firstGame&&[game.a,game.b].includes(state.club));
   if(played>=0)careerLeagueGames(state,league,played,result);
   runCpuRosterWindow();
   results.push({opponent:fixture.opponent,label:fixture.label,scores});
  }
 }finally{
  L=previousLeague;season=previousSeason;
 }
 if(!results.length)return false;
 state.rehabResults=results;
 careerRehabPage=0;
 careerTab='rehab';
 careerNotice=saveCareer()?'':'Results updated for this session. Browser storage is unavailable.';
 return true;
}

function renderCareerRecovery(state,league){
 const results=state.rehabResults||[];
 const pages=Math.max(1,Math.ceil(results.length/CAREER_REHAB_PAGE_SIZE));
 careerRehabPage=clamp(careerRehabPage,0,pages-1);
 const start=careerRehabPage*CAREER_REHAB_PAGE_SIZE;
 const wins=results.filter(({scores})=>scores[0]>scores[1]).length;
 const rows=results.slice(start,start+CAREER_REHAB_PAGE_SIZE).map(({opponent,label,scores})=>{
  const outcome=scores[0]>scores[1]?'W':'L';
  return '<tr><th scope="row">'+escapeRoster(label)+'</th><td>'+escapeRoster(league.full(opponent))+'</td><td>'+outcome+' '+scores.join('–')+'</td></tr>';
 }).join('');
 const footer=pages>1?'<div class="lobby-pager"><button class="quiet" type="button" data-career-rehab-page="-1"'+(!careerRehabPage?' disabled':'')+'>Previous</button><span>'+
  (careerRehabPage+1)+' / '+pages+'</span><button class="quiet" type="button" data-career-rehab-page="1"'+(careerRehabPage===pages-1?' disabled':'')+'>Next</button></div>':'';
 return '<article class="card career-content"><header class="matchup-header"><h2>Recovery Results</h2><button class="quiet" type="button" data-career-tab="overview">Game Day</button></header>'+
  '<div class="career-medical-strip"><strong>'+(state.finished?'Season complete':'Cleared to play')+'</strong><span>'+
  results.length+' games missed · '+wins+'–'+(results.length-wins)+' team record</span></div>'+
  '<table class="rows"><thead><tr><th>Game</th><th>Opponent</th><th>Result</th></tr></thead><tbody>'+rows+'</tbody></table>'+footer+'</article>';
}
