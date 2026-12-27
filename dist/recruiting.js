'use strict';

const COLLEGE_RECRUITING={
 d1:{hours:100,quality:77},d2:{hours:75,quality:73},d3:{hours:60,quality:69}
};
const RECRUIT_ACTIONS=[
 {id:'contact',label:'Contact',hours:5,influence:5},
 {id:'pitch',label:'Pitch program',hours:10,influence:12},
 {id:'visit',label:'Campus visit',hours:20,influence:25}
];
const RECRUIT_WEEK_CAP=30,RECRUIT_TARGET_LIMIT=12,RECRUIT_BOARD_SIZE=52;
const recruitClasses=new Map();

function recruitingRules(league=L){
 return COLLEGE_RECRUITING[league.division]??COLLEGE_RECRUITING.d1;
}
function collegeRecruitBoard(){
 const year=(season.year||1)+1,key=season.club+':'+year;
 if(recruitClasses.has(key))return recruitClasses.get(key);
 const names=new Set(),roles=['Attack','Midfield','Defense','Goalie'];
 const prospects=Array.from({length:RECRUIT_BOARD_SIZE},(_,index)=>{
  const id='recruit:'+key+':'+index,random=leaderRandom(id);
  const position=roles[index%roles.length],quality=recruitingRules().quality;
  const ovr=clamp(quality+8-Math.floor(index/5)+Math.floor(random()*7)-3,60,90);
  const merit=Math.min(5,Math.max(2,Math.ceil((ovr-quality+9)/4)));
  const hometown=['Northeast','Mid-Atlantic','Midwest','South','West'][Math.floor(random()*5)];
  const name=generatedPersonName(leaderRandom(id+':name'),names);
  names.add(name);
  const row=['–',name,position,id,1,ovr];
  return {id,name,position,ovr,merit,hometown,row};
 });
 if(recruitClasses.size>=20)recruitClasses.delete(recruitClasses.keys().next().value);
 recruitClasses.set(key,prospects);
 return prospects;
}
function recruitSpotLimit(){
 return Math.max(1,Math.min(6,roster(season.club).filter(row=>row[4]>=4).length));
}
function collegeRecruitingState(){
 return season.collegeRecruiting??={targets:[],allocations:{},offers:[]};
}
function recruitWeek(){
 return (season.week||0)+(inPostseason(season)?season.stage||0:0)+(season.finished?1:0);
}
function recruitHours(prospect){
 const ledger=collegeRecruitingState().allocations;
 const week=recruitWeek();
 return Object.entries(ledger).reduce((sum,[id,work])=>
  sum+((!prospect||id===prospect.id)&&work.week===week?work.hours:0),0);
}
function recruitRace(prospect){
 const state=collegeRecruitingState(),random=leaderRandom(prospect.id+':race');
 const rivals=L.teams.filter(team=>team.id!==season.club);
 const first=Math.floor(random()*rivals.length),second=(first+Math.max(1,Math.floor(random()*(rivals.length-1))))%rivals.length;
 const week=Math.min(regularSeasonLength(season),recruitWeek());
 const leaders=[rivals[first],rivals[second]].filter(Boolean).map(team=>({club:team.id,
  score:Math.round(25+random()*13+week*(2+random())+(team.rating-76)*.7)}))
  .sort((a,b)=>b.score-a.score);
 const work=state.allocations[prospect.id]?.influence??0;
 const prestige=(L.team(season.club).rating-76)*1.1;
 const grades=(prospect.ovr-recruitingRules().quality)*.8;
 const yours=Math.max(0,Math.round(20+random()*15+prestige-grades+work+(state.offers.includes(prospect.id)?10:0)));
 const target=Math.max(32,leaders[0]?.score??0);
 return {yours,target,rival:leaders[0],leading:yours>=target};
}
function setRecruitTarget(prospect){
 const state=collegeRecruitingState(),list=state.targets;
 if(state.offers.includes(prospect.id))return false;
 if(list.includes(prospect.id))state.targets=list.filter(id=>id!==prospect.id);
 else if(list.length<RECRUIT_TARGET_LIMIT)list.push(prospect.id);
 else return false;
 return true;
}
function setRecruitOffer(prospect){
 const state=collegeRecruitingState(),offers=state.offers;
 if(!state.targets.includes(prospect.id))return false;
 if(offers.includes(prospect.id))state.offers=offers.filter(id=>id!==prospect.id);
 else if(offers.length<recruitSpotLimit())offers.push(prospect.id);
 else return false;
 return true;
}
function spendRecruitHours(prospect,action){
 const state=collegeRecruitingState(),week=recruitWeek();
 if(!action||!state.targets.includes(prospect.id)||
    recruitHours()+action.hours>recruitingRules().hours||recruitHours(prospect)+action.hours>RECRUIT_WEEK_CAP)return false;
 const saved=state.allocations[prospect.id];
 if(action.id==='visit'&&saved?.visit)return false;
 state.allocations[prospect.id]={
  week,hours:(saved?.week===week?saved.hours:0)+action.hours,
  influence:(saved?.influence??0)+action.influence,visit:saved?.visit||action.id==='visit'
 };
 return true;
}
function collegeRecruitCommitments(){
 const state=collegeRecruitingState();
 const results=collegeRecruitBoard().filter(prospect=>state.offers.includes(prospect.id)).map(prospect=>{
  const race=recruitRace(prospect);
  return {...prospect,school:race.leading?season.club:race.rival?.club};
 });
 const legacy=season.collegeRecruit&&recruitRoles.map((position,i)=>collegePlayer(season.club,position,30+i,(season.year||1)+1))
  .find(row=>row[3]===season.collegeRecruit);
 if(legacy&&state.offers.length<recruitSpotLimit()){
  results.push({id:legacy[3],name:legacy[1],position:legacy[2],ovr:overall(legacy),row:legacy,school:season.club,hometown:'Prior recruiting class'});
 }
 return results.filter(prospect=>prospect.school);
}
