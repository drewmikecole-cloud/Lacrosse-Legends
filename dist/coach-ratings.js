'use strict';

// In-game coaching ratings. The second number sets how much form can swing.
const PRO_COACH_PROFILES={
 UT:[97,1],PHI:[95,2],DEN:[92,3],NY:[88,9],
 CA:[85,9],BOS:[83,5],MD:[80,8],CAR:[71,2],
 MIA:[79,7],NYL:[73,3],ROC:[84,8],LAR:[77,7]
};
const COACH_FORM_CYCLE=[0,2,4,2,0,-2,-4,-2];

function clubCoachTraits(id,league=L){
 const team=league.team(id);
 const hash=portraitSeed(id);
 return (!league.college&&PRO_COACH_PROFILES[id])||[68+((team?.rating??76)-70)*2+hash%5,2+hash%7];
}
function clubCoachBaseline(id,league=L){
 return clubProfileSetting(id)?.coachRating??clubCoachTraits(id,league)[0];
}
function franchiseCoachRating(id,state=season){
 if(id===state?.club&&Number.isInteger(activeSlot)){
  if(Number.isFinite(state.coachCareer?.rating))return state.coachCareer.rating;
  const history=state.coachCareer?.seasons??[];
  const wins=history.reduce((sum,row)=>sum+row.wins,0);
  const games=history.reduce((sum,row)=>sum+row.wins+row.losses,0);
  const honors=history.filter(row=>row.title||row.coachAward).length;
  return clamp(Math.round(82+((wins+8)/(games+16)-.5)*18+Math.min(5,honors)),74,97);
 }
 return cpuCoachAssignment(id,L,state).rating;
}
function franchiseTeamForm(id){
 const [,swing]=clubCoachTraits(id);
 const year=Math.max(1,season?.year||1);
 const phase=(year-1+portraitSeed(id)%COACH_FORM_CYCLE.length)%COACH_FORM_CYCLE.length;
 return COACH_FORM_CYCLE[phase]*swing/4;
}
function franchiseTeamRating(id,lineup=matchLineup(id)){
 const players=lineupOverall(lineup),coach=franchiseCoachRating(id);
 const userClub=id===season?.club;
 const coachingShare=userClub ? .20 : .56;
 const blended=Math.round(players*(1-coachingShare)+(coach+(userClub?0:franchiseTeamForm(id)))*coachingShare);
 const strength=userClub?blended:clamp(blended,80,95);
 const override=clubProfileSetting(id)?.teamRating;
 return override===undefined?strength:clamp(strength+override-baselineTeamRating(id,L),1,99);
}
