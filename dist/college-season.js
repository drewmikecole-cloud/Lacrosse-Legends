'use strict';

const COLLEGE_SEASON={
 d1:{games:13,field:18,conferenceRounds:2},
 d2:{games:15,field:18,conferenceRounds:2},
 d3:{games:16,field:40,conferenceRounds:2}
};
const regularSeasonLength=state=>COLLEGE_SEASON[state?.collegeCalendar]?.games??12;
const inPostseason=state=>state.week>=regularSeasonLength(state);
const collegeSeasonMonth=(state,week=state.week)=>Math.min(4,2+Math.floor(week*3/regularSeasonLength(state)));
const finalPlayoffStage=state=>state.collegeCalendar?(state.collegeCalendar==='d3'?7:6):2+Number(proPlayoffTeamCount(state)===10)+Number(proPlayoffHasSeedByes(state));
const collegeScheduleCache=new WeakMap();

function collegeSeasonRounds(teams,state){
 const model=COLLEGE_SEASON[state.collegeCalendar];
 const key=state.club+':'+(state.year||1),cache=collegeScheduleCache.get(teams)??new Map();
 collegeScheduleCache.set(teams,cache);
 if(cache.has(key))return cache.get(key);
 const played=new Map(),home=new Map(),byes=new Set(),rounds=[];
 const seed=hash=>[...hash].reduce((sum,letter)=>Math.imul(sum,31)+letter.charCodeAt(0)|0,17)>>>0;
 const pairing=(a,b)=>[a.id,b.id].sort().join(':');
 const conferenceGame=(a,b)=>a.conference===b.conference&&a.conference!=='Independent';
 for(let week=0;week<model.games;week++){
  const available=[...teams].sort((a,b)=>seed(key+week+a.id)-seed(key+week+b.id));
  if(available.length%2){
   if(byes.size>=teams.length-1)byes.clear();
   const index=available.findIndex(team=>team.id!==state.club&&!byes.has(team.id));
   byes.add(available.splice(index,1)[0].id);
  }
  const games=[];
  const preferConference=week>=Math.floor(model.games*.48)&&week%4!==1;
  function cost(a,b){
   return (played.get(pairing(a,b))??0)*100+Number(conferenceGame(a,b)!==preferConference)*14+
    Number(Boolean(a.region&&b.region&&a.region!==b.region))*3;
  }
  while(available.length){
   const a=available.shift();
   let best=0;
   for(let i=1;i<available.length;i++)if(cost(a,available[i])<cost(a,available[best]))best=i;
   const [b]=available.splice(best,1),pair=pairing(a,b);
   played.set(pair,(played.get(pair)??0)+1);
   const host=(home.get(a.id)??0)<=(home.get(b.id)??0)?a:b;
   home.set(host.id,(home.get(host.id)??0)+1);
   games.push(host===a?[a.id,b.id]:[b.id,a.id]);
  }
  rounds.push(games);
 }
 cache.set(key,rounds);
 return rounds;
}

function collegeResumes(state,league){
 const ranked=league.standings(state),pct=new Map(ranked.map(team=>[team.id,team.w/(team.w+team.l||1)]));
 const schedules=new Map(ranked.map(team=>[team.id,[]]));
 for(const {a,b} of state.regular){
  schedules.get(a)?.push(b);schedules.get(b)?.push(a);
 }
 const strength=id=>{
  const teams=schedules.get(id);
  return teams.length?teams.reduce((sum,op)=>sum+(pct.get(op)??.5),0)/teams.length:.5;
 };
 return ranked.sort((a,b)=>(.63*pct.get(b.id)+.37*strength(b.id))-(.63*pct.get(a.id)+.37*strength(a.id))||
  (b.pf-b.pa)-(a.pf-a.pa)||b.rating-a.rating||a.id.localeCompare(b.id));
}

function collegeConferenceBrackets(resumes){
 const groups=new Map();
 for(const team of resumes){
  if(/^independent/i.test(team.conference))continue;
  if(!groups.has(team.conference))groups.set(team.conference,[]);
  groups.get(team.conference).push(team);
 }
 const rate=team=>team.conferenceWins/(team.conferenceWins+team.conferenceLosses||1);
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([conference,teams])=>({
  conference,ids:teams.sort((a,b)=>rate(b)-rate(a)).slice(0,4).map(team=>team.id)
 }));
}

function collegePostseason(state,league){
 const format=COLLEGE_SEASON[state.collegeCalendar],resumes=collegeResumes(state,league);
 const conferences=collegeConferenceBrackets(resumes);
 const rounds=[[],[]],saved=new Map(state.playoffs.map(game=>[game.stage+':'+game.side,game]));
 const winner=game=>Number.isFinite(game?.x)?game.x>game.y?game.a:game.b:null;
 const add=(stage,a,b,label)=>{
  const games=rounds[stage]??=([]);
  const side=games.length;
  const template={stage,side,a,b,label};
  const game=saved.has(stage+':'+side)?{...template,...saved.get(stage+':'+side)}:template;
  games.push(game);
  return game;
 };
 const automatic=new Set();
 for(const {conference,ids} of conferences){
  if(ids.length===1)continue;
  let [one,two,three,four]=ids;
  if(four)one=winner(add(0,one,four,conference));
  if(three)two=winner(add(0,two,three,conference));
  const champion=winner(add(1,one,two,conference));
  if(champion)automatic.add(champion);
 }
 const select=(pool,count)=>{
  const auto=pool.filter(team=>automatic.has(team.id)).slice(0,count);
  const remaining=pool.filter(team=>!automatic.has(team.id));
  const order=state.collegeCalendar==='d3'?remaining:remaining.filter(team=>team.w>=team.l).concat(remaining.filter(team=>team.w<team.l));
  const invited=new Set([...auto,...order.slice(0,count-auto.length)].map(team=>team.id));
  return pool.filter(team=>invited.has(team.id)).map(team=>team.id);
 };
 const seeded=new Map();
 function seed(ids){ids.forEach((id,index)=>seeded.set(id,index+1));return ids;}
 let first=[],field=[];
 const opening=format.conferenceRounds;
 function pairMain(ids,stage){
  const order=ids.length===16?[0,7,4,3,2,5,6,1]:[0,15,8,7,4,11,12,3,2,13,10,5,6,9,14,1];
  return order.map(i=>add(stage,ids[i],ids[ids.length-1-i]));
 }
 if(state.collegeCalendar==='d2'){
  const north=seed(select(resumes.filter(team=>team.region==='North'),8));
  const south=seed(select(resumes.filter(team=>team.region==='South'),10));
  field=[...north,...south];
  const lowA=winner(add(opening,south[7],south[8],'South'));
  const lowB=winner(add(opening,south[6],south[9],'South'));
  const region=(ids,label)=>[0,3,2,1].map(i=>add(opening+1,ids[i],ids[7-i],label));
  first=[...region(north,'North'),...region([...south.slice(0,6),lowB,lowA],'South')];
 }else if(state.collegeCalendar==='d1'){
  const selected=select(resumes,format.field);
  const lastAQ=selected.filter(id=>automatic.has(id)).slice(-4);
  const openingTeams=[...selected.filter(id=>!lastAQ.includes(id)).slice(0,18-lastAQ.length),...lastAQ];
  field=seed(openingTeams);
  const lowA=winner(add(opening,field[14],field[17]));
  const lowB=winner(add(opening,field[15],field[16]));
  first=pairMain([...field.slice(0,14),lowB,lowA],opening+1);
 }else{
  field=seed(select(resumes,format.field));
  const playIns=Array.from({length:8},(_,i)=>winner(add(opening,field[24+i],field[39-i])));
  first=pairMain([...field.slice(0,24),...playIns],opening+1);
 }
 let games=first;
 for(let stage=opening+2;games.length>1;stage++){
  const prior=games;
  games=Array.from({length:prior.length/2},(_,i)=>add(stage,winner(prior[i*2]),winner(prior[i*2+1])));
 }
 return {rounds,field,seeds:seeded,automatic};
}

function collegeRoundName(state,stage){
 if(stage===0)return 'Conference Semifinals';
 if(stage===1)return 'Conference Championships';
 const national=stage-2,labels=state.collegeCalendar==='d3'?
  ['NCAA First Round','NCAA Second Round','NCAA Third Round','NCAA Quarterfinals','NCAA Semifinals','NCAA Championship']:
  ['NCAA Opening Round','NCAA First Round','NCAA Quarterfinals','NCAA Semifinals','NCAA Championship'];
 return labels[national];
}
