'use strict';

const TEAM_DRILLS={
 finishing:{title:'Finishing',tip:'Score twice against your own defense and goalie.',target:2,label:'goals',stat:'goals'},
 passing:{title:'Ball Movement',tip:'Complete five passes against live coverage.',target:5,label:'passes',stat:'passes'},
 defense:{title:'Defensive Stops',tip:'Win three separate reps with a clean check or ground-ball pickup.',target:3,label:'stops',stat:'stops'},
 faceoff:{title:'Faceoff Timing',tip:'Win three draws with a tighter green window.',target:3,label:'draws won',stat:'wins'}
};
function renderTeamDrills(weekly){
 const programs=Object.entries(TEAM_DRILLS).map(([id,drill])=>
  '<button type="button" class="quiet drill-choice" data-team-drill="'+id+'"><strong>'+drill.title+'</strong><span>'+drill.tip+'</span></button>').join('');
 $('desk').innerHTML='<article class="card prep-card drill-catalog"><header class="lobby-card-header"><h2>'+
  (weekly?'Weekly Team Drill':'Team Practice')+'</h2><button class="quiet" type="button" data-action="drills-back">'+
  (weekly?'Preparation':'Game Day')+'</button></header><div class="drill-choices">'+programs+
  (weekly?'':'<button class="quiet drill-choice" type="button" data-team-drill="scrimmage"><strong>Open Scrimmage</strong><span>Run offense against your full defense without a timer.</span></button>')+
  '</div></article>';
}
function startTeamDrill(id){
 const weekly=view==='weekly-drills';
 if(!weekly&&view!=='team-drills')return;
 const prep=weekly?currentPreparation():null;
 if(weekly&&(!prep||prep.practice))return;
 if(!Object.hasOwn(TEAM_DRILLS,id)&&!(id==='scrimmage'&&!weekly))return;
 start({opponent:season.club,home:season.club,scrimmage:true,teamPracticeMenu:true,
  teamDrill:id==='scrimmage'?null:id,readinessDrill:prep?.key});
}
function defendingPractice(){
 return g.teamDrill==='defense'||g.career&&(g.readinessDrill||g.warmupMatch)&&g.careerSlot>=6;
}
function setPracticeDefense(){
 const side=defendingPractice()?0:1,players=g.lineups[side];
 const starters=new Set(g.lineups.flat().map(row=>row[3]));
 const reserves=bestCpuPlayers(healthyRoster(g.teams[0].id).filter(row=>!starters.has(row[3])&&
  ['Midfield','Defensive Midfield','Long Stick Midfield','Faceoff'].includes(row[2]))).slice(0,3);
 reserves.forEach((row,index)=>{players[index+3]=row;});
 g.practiceDefenseMids=reserves.length;
}
function recordTeamStop(player){
 const eligible=g.teamDrill==='defense'||g.career&&g.readinessDrill&&player===g.control&&defendingPractice();
 if(eligible&&player.side===0&&!g.drillStopped){
  g.stats[0].stops++;
  g.drillStopped=true;
 }
}
function teamDrillProgress(){
 const drill=TEAM_DRILLS[g.teamDrill];
 const count=g.stats[0][drill.stat]||0;
 return {count,success:count>=drill.target,label:count+'/'+drill.target+' '+drill.label};
}
function finishTeamDrill(progress){
 const morale=progress.success?rewardPracticeMorale():0;
 let readiness='';
 if(g.readinessDrill){
  const prep=currentPreparation();
  if(prep?.key===g.readinessDrill){
   prep.practice=progress.success?'goal':(progress.count||g.stats[0].shots>=2)?'shots':'complete';
   prep.teamDrill=g.teamDrill;
   readiness=' · +'+PREP_PRACTICE[prep.practice]+' readiness';
  }
 }
 if(progress.success||readiness)Franchise.save(activeSlot,season);
 showDrillResult('TEAM DRILL COMPLETE',progress.success?'Target reached':'Time up',progress.label+readiness+practiceMoraleLabel(morale),
  g.readinessDrill?'Back to Preparation':'Back to Practice');
}
