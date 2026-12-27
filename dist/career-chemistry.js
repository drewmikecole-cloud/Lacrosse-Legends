'use strict';

const CAREER_CHEMISTRY={starting:50,callCooldown:1.25,minCallChance:.27,maxCallChance:.97,perGameLinkLimit:7};
const CAREER_CHEMISTRY_PAGE_SIZE=5;
let careerChemistryPage=0;

function careerChemistry(state){
 const coach=sharedClubCoachName(state.club),saved=state.chemistry;
 if(saved?.club!==state.club)return {club:state.club,team:CAREER_CHEMISTRY.starting,coach,coachScore:CAREER_CHEMISTRY.starting,teammates:{}};
 return {...saved,coach,coachScore:saved.coach===coach?saved.coachScore:CAREER_CHEMISTRY.starting};
}
function teammateChemistry(chemistry,id){
 return chemistry.teammates[id]??CAREER_CHEMISTRY.starting;
}
function careerPassChance(chemistry,passerId,{coverage=0,blocked=false}={}){
 const neutral=CAREER_CHEMISTRY.starting;
 const team=(chemistry.team-neutral)*.0016;
 const coach=(chemistry.coachScore-neutral)*.0013;
 const teammate=(teammateChemistry(chemistry,passerId)-neutral)*.0031;
 return clamp(.80+team+coach+teammate-coverage*.24-(blocked ? .13 : 0),
  CAREER_CHEMISTRY.minCallChance,CAREER_CHEMISTRY.maxCallChance);
}

function trackCareerConnection(from,to,points){
 if(!g.careerConnections||!from||!to)return;
 const id=from[3]===CAREER_PLAYER?to[3]:to[3]===CAREER_PLAYER?from[3]:null;
 if(!id||id===CAREER_PLAYER)return;
 const current=g.careerConnections.get(id)??0;
 g.careerConnections.set(id,Math.min(CAREER_CHEMISTRY.perGameLinkLimit,current+points));
}

function recordCareerChemistry(state,match){
 if(!match.careerConnections)return;
 const current=careerChemistry(state);
 const teammates={...current.teammates};
 for(const [id,points] of match.careerConnections)teammates[id]=clamp(teammateChemistry(current,id)+points,0,100);
 const prep=currentPreparation(undefined,state),grade=match.careerGrade?.score??58;
 const practice=prep?.practice==='simulated'?1:prep?.practice?2:0;
 const teamDelta=(match.scores[0]>match.scores[1]?2:0)+practice+(grade>=72?1:grade<45?-2:0);
 const coachDelta=(grade>=72?3:grade>=55?1:grade<45?-2:0)+(prep?.press==='attended'?1:0);
 state.chemistry={...current,teammates,team:clamp(current.team+teamDelta,0,100),
  coachScore:clamp(current.coachScore+coachDelta,0,100)};
}

function renderCareerChemistry(state,league){
 const chemistry=careerChemistry(state),players=careerLeagueContext(state,league,()=>roster(state.club))
  .filter(row=>row[3]!==CAREER_PLAYER)
  .map(row=>({row,value:teammateChemistry(chemistry,row[3])}))
  .sort((a,b)=>b.value-a.value||a.row[1].localeCompare(b.row[1]));
 const pageSize=Math.min(CAREER_CHEMISTRY_PAGE_SIZE,careerLeaguePageSize());
 careerChemistryPage=clamp(careerChemistryPage,0,Math.max(0,Math.ceil(players.length/pageSize)-1));
 const start=careerChemistryPage*pageSize;
 const rows=players.slice(start,start+pageSize).map(({row,value})=>
  '<tr><td>'+escapeRoster(row[1])+'</td><td>'+(positionShort[row[2]]??row[2])+'</td><td><strong>'+value+'%</strong></td></tr>');
 return '<section class="card career-content career-hub career-chemistry"><header class="matchup-header">'+
  '<h2>Team Chemistry</h2>'+league.badge(state.club)+'</header>'+
  '<div class="career-chemistry-summary"><div><span>Team chemistry</span><strong>'+chemistry.team+'%</strong></div>'+
  '<div><span>Coach chemistry · '+escapeRoster(chemistry.coach)+'</span><strong>'+chemistry.coachScore+'%</strong></div></div>'+
  careerTable(['Teammate','Pos','Chemistry'],rows)+
  careerPager(careerChemistryPage,players.length,'chemistry',pageSize)+
  '<p class="roster-note">Complete passes, assist goals, and play well to build chemistry. Better chemistry helps teammates answer your calls.</p></section>';
}
