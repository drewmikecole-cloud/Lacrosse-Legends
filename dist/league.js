'use strict';
const PRO_TEAMS=[
    {id:'BOS',city:'Boston',name:'Cannons',conference:'East',color:'#a34749',accent:'#ffd9a2',rating:75},
    {id:'NY',city:'New York',name:'Atlas',conference:'East',color:'#367c88',accent:'#f3dc9a',rating:73},
    {id:'MD',city:'Maryland',name:'Whipsnakes',conference:'East',color:'#875334',accent:'#f7c482',rating:74},
    {id:'PHI',city:'Philadelphia',name:'Waterdogs',conference:'East',color:'#755690',accent:'#dfcfff',rating:78},
    {id:'CA',city:'California',name:'Redwoods',conference:'West',color:'#387048',accent:'#e7ce75',rating:76},
    {id:'CAR',city:'Carolina',name:'Chaos',conference:'West',color:'#9f4644',accent:'#ffe3b3',rating:72},
    {id:'DEN',city:'Denver',name:'Outlaws',conference:'West',color:'#a35e32',accent:'#ffd38b',rating:77},
    {id:'UT',city:'Utah',name:'Archers',conference:'West',color:'#4e628e',accent:'#ffd689',rating:78}
  ];
const EXPANSION_TEAMS=[
  {id:'MIA',city:'Honolulu',name:'Chrome',conference:'West',color:'#378893',accent:'#faa6c6',rating:74},
  {id:'NYL',city:'New York',name:'Lizards',conference:'East',color:'#527727',accent:'#d4ee9f',rating:74},
  {id:'ROC',city:'Rochester',name:'Rattlers',conference:'West',color:'#a64625',accent:'#f99d3c',rating:74},
  {id:'LAR',city:'Los Angeles',name:'Riptide',conference:'West',color:'#087984',accent:'#ff641e',rating:74},
  {id:'CTH',city:'Connecticut',name:'Hammerheads',conference:'East',color:'#173e70',accent:'#ffc847',rating:74},
  {id:'ATB',city:'Atlanta',name:'Blaze',conference:'East',color:'#aa2925',accent:'#ffbf3e',rating:74},
  {id:'CBH',city:'Washington',name:'Bayhawks',conference:'West',color:'#183c58',accent:'#a6d759',rating:74},
  {id:'CLH',city:'Charlotte',name:'Hounds',conference:'East',color:'#21385e',accent:'#e0c183',rating:74},
  {id:'SFD',city:'San Francisco',name:'Dragons',conference:'West',color:'#502a78',accent:'#ecd8ff',rating:74},
  {id:'SDS',city:'San Diego',name:'Seals',conference:'West',color:'#4e286f',accent:'#ffc33c',rating:74},
  {id:'PLJ',city:'Portland',name:'LumberJax',conference:'West',color:'#9e151c',accent:'#edbd54',rating:74},
  {id:'AZS',city:'Arizona',name:'Sting',conference:'West',color:'#751e2b',accent:'#eacda4',rating:74},
  {id:'OTR',city:'Ottawa',name:'Rebel',conference:'East',color:'#ab2523',accent:'#d8d5be',rating:74},
  {id:'GAS',city:'Georgia',name:'Swarm',conference:'East',color:'#122f54',accent:'#ffba20',rating:74},
  {id:'BUF',city:'Buffalo',name:'Bandits',conference:'East',color:'#3a2a73',accent:'#ff912d',rating:74},
  {id:'HFX',city:'Halifax',name:'Thunderbirds',conference:'East',color:'#521c75',accent:'#f97735',rating:74},
  {id:'LVD',city:'Las Vegas',name:'Desert Dogs',conference:'West',color:'#27272a',accent:'#ececed',rating:74},
  {id:'NYT',city:'New York',name:'Titans',conference:'East',color:'#0f2a54',accent:'#ff873f',rating:74},
  {id:'KYS',short:'KY',city:'Kentucky',name:'Stickhorses',conference:'East',color:'#18181b',accent:'#ffcd00',rating:74},
  {id:'CGY',city:'Calgary',name:'Roughnecks',conference:'West',color:'#b51b2b',accent:'#ffffff',rating:74}
];
const expansionTeam=id=>EXPANSION_TEAMS.find(team=>team.id===id);


function scheduleTeamRecords(league,state){
  const standings=league.college?league.standings(state):
    ['East','West'].flatMap(conference=>league.standings(state,conference));
  return new Map(standings.map(({id,w,l})=>[id,w+'–'+l]));
}

const PRO_SCHEDULE_VERSION=2;
const PRO_PLAYOFF_TEAM_COUNTS=[6,8,10];
function proPlayoffTeamCount(state){
  return PRO_PLAYOFF_TEAM_COUNTS.includes(state.playoffTeamCount)?state.playoffTeamCount:6;
}

function proPlayoffHasSeedByes(state){
  const count=proPlayoffTeamCount(state);
  // Keep the format of brackets that already recorded a round.
  if(count===8)return state.playoffFormatVersion===2;
  return count===10&&(state.playoffFormatVersion===2||!state.playoffs?.length&&!state.stage&&!state.finished);
}

function balancedOddProRounds(ids,rounds,club){
 const byes=new Map(ids.map(id=>[id,[]]));
 const schedule=rounds.map((games,week)=>{
  const playing=new Set(games.flat());
  byes.get(ids.find(id=>!playing.has(id))).push(week);
  return [...games];
 });
 for(let pair=0;pair<rounds.length/2;pair++){
  const remaining=[...byes].filter(([,weeks])=>weeks.length).sort((a,b)=>b[1].length-a[1].length);
  const [[a,first],[b,second]]=remaining;
  const aWeek=first.shift(),bWeek=second.shift();
  const addedWeek=b===club?bWeek:aWeek;
  schedule[addedWeek].push(addedWeek%2?[b,a]:[a,b]);
 }
 return schedule;
}

function repairOddProSchedule(state,legacy,ids,simulate){
 if(state.proScheduleVersion===PRO_SCHEDULE_VERSION)return false;
 const userGames=state.regular.filter(game=>game.a===state.club||game.b===state.club);
 if(!state.week&&!state.regular.length){
  state.proScheduleVersion=PRO_SCHEDULE_VERSION;
  return true;
 }
 if(userGames.length!==state.week)return false;
 const userPairs=legacy.map((games,week)=>{
  const result=userGames[week];
  return result?[result.a,result.b]:games.find(pair=>pair.includes(state.club));
 });
 const cpu=ids.filter(id=>id!==state.club);
 const remaining=new Map(cpu.map(id=>[id,legacy.length-userPairs.filter(pair=>pair.includes(id)).length]));
 const canComplete=()=>{
  const counts=[...remaining.values()];
  return Math.max(...counts)*2<=counts.reduce((total,count)=>total+count,0);
 };
 function reserve(a,b){
  const first=remaining.get(a),second=remaining.get(b);
  if(a===b||!first||!second)return false;
  remaining.set(a,first-1);remaining.set(b,second-1);
  if(canComplete())return true;
  remaining.set(a,first);remaining.set(b,second);
  return false;
 }

 const past=Array.from({length:state.week},()=>[]);
 const future=userPairs.map((pair,week)=>week>=state.week?[pair]:[]);
 const removed=[];
 let week=0,boundary=legacy[0].length,userWeek=0;
 for(const [index,game] of state.regular.entries()){
  while(index>=boundary&&week+1<state.week)boundary+=legacy[++week].length;
  const onUserSchedule=game.a===state.club||game.b===state.club;
  if(onUserSchedule||reserve(game.a,game.b))past[onUserSchedule?userWeek++:week].push({game,index});
  else removed.push(index);
 }
 for(let round=state.week;round<legacy.length;round++){
  for(const [a,b] of legacy[round])if(reserve(a,b))future[round].push([a,b]);
 }
 for(;;){
  const open=[...remaining].filter(([,count])=>count).sort((a,b)=>b[1]-a[1]);
  if(!open.length)break;
  const [[a],[b]]=open;
  if(!reserve(a,b))return false;
  if(state.week===legacy.length){
   past.at(-1).push({game:simulate(a,b)});
   continue;
  }
  // Keep make-up games in unplayed weeks and prefer a week where both teams are idle.
  const available=future.slice(state.week);
  const load=games=>games.filter(pair=>pair.includes(a)||pair.includes(b)).length;
  const best=available.sort((first,second)=>load(first)-load(second)||first.length-second.length)[0];
  best.push([a,b]);
 }
 const played=past.flat();
 repairProStatLedger(state,played,removed);
 state.regular=played.map(({game})=>game);
 state.proSchedule=[...past.map(round=>round.map(({game})=>[game.a,game.b])),...future.slice(state.week)];
 state.proScheduleVersion=PRO_SCHEDULE_VERSION;
 return true;
}

function repairProStatLedger(state,kept,removed){
 const boxes=state.leaderGames??[];
 const tracked=state.leaderHistoryThrough??0;
 const oldTotal=state.regular.length;
 const newIndices=new Map(kept.map(({index},newIndex)=>[index,newIndex]));
 const replacedLast=new Set();
 const year=state.year||1;
 for(const index of removed){
  if(index>=tracked)continue;
  for(const line of boxes[index]??[]){
   const record=state.playerHistory?.[line.id];
   if(!record)continue;
   const changes=Object.fromEntries(countedPlayerStats.filter(key=>Number.isFinite(line[key])).map(key=>[key,-line[key]]));
   for(const total of [record.career,record.bySeason?.[year]])if(total)addPlayerTotals(total,changes);
   if(record.last?.year===year&&record.last.order===index)replacedLast.add(line.id);
  }
 }
 for(const [id,record] of Object.entries(state.playerHistory??{})){
  if(record.last?.year!==year||!Number.isInteger(record.last.order))continue;
  const order=record.last.order;
  if(order>=oldTotal){record.last.order+=kept.length-oldTotal;continue;}
  if(newIndices.has(order)){record.last.order=newIndices.get(order);continue;}
  if(!replacedLast.has(id))continue;
  delete record.last;
  for(let i=kept.length-1;i>=0;i--){
   const {game,index}=kept[i];
   const line=boxes[index]?.find(row=>row.id===id);
   if(!line)continue;
   record.last={...line,year,order:i,matchup:game.a+' vs '+game.b,score:game.x+'–'+game.y};
   break;
  }
 }
 const existing=kept.filter(({index})=>index!==undefined&&index<boxes.length).length;
 state.leaderGames=kept.slice(0,existing).map(({index})=>boxes[index]??null);
 state.leaderHistoryThrough=kept.filter(({index})=>index!==undefined&&index<tracked).length;
}

function soloExpansionSchedule(teams,club){
  const ids=teams.map(team=>team.id);
  const games=[1,2,3,4,1,2].flatMap((gap,round)=>ids.map((id,i)=>{
    const rival=ids[(i+gap)%ids.length];
    return round>=4?[rival,id]:[id,rival];
  }));
  const weeks=games.filter(game=>game.includes(club)).map(game=>[game]);
  games.filter(game=>!game.includes(club)).forEach((game,i)=>weeks[i%weeks.length].push(game));
  return weeks;
}
function fullParticipationRounds(ids,base,club){
  const extras=new Map(ids.map(id=>[id,0]));
  return base.map((round,week)=>{
    const idle=ids.find(id=>!round.some(pair=>pair.includes(id)));
    if(!idle)return round;
    const choices=ids.filter(id=>id!==idle&&id!==club);
    const pivot=(week*5)%choices.length;
    const rotated=[...choices.slice(pivot),...choices.slice(0,pivot)];
    const partner=rotated.sort((a,b)=>extras.get(a)-extras.get(b))[0];
    extras.set(partner,extras.get(partner)+1);
    return [...round,week%2?[partner,idle]:[idle,partner]];
  });
}
function makeLeague(teams,college=false,proExpansion=[]){
  const team=id=>teams.find(club=>club.id===id);
  const full=id=>team(id).city+' '+team(id).name;
  const badge=id=>'<span class="badge club-logo" data-club-logo="'+id+'" aria-hidden="true"><canvas width="104" height="104"></canvas><span class="logo-fallback">'+(team(id)?.short??id)+'</span></span>';
  const rounds=[];
  const inConference=[[[0,3],[1,2]],[[0,2],[3,1]],[[0,1],[2,3]]];
  for(let week=0;week<12;week++){
    if(week%2===0){
      const pairings=inConference[Math.floor(week/2)%3], flip=week>=6;
      rounds.push([0,4].flatMap(offset=>pairings.map(([a,b])=>[teams[offset+(flip?b:a)].id,teams[offset+(flip?a:b)].id])));
    }else{
      const shift=Math.floor(week/2);
      rounds.push(teams.slice(0,4).map((east,i)=>{const west=teams[4+(i+shift)%4];return shift%2===0?[east.id,west.id]:[west.id,east.id];}));
    }
  }
  // Older eight-program saves finish on their original schedule.
  const legacyTeams=teams.filter(team=>!team.calendarProgram);
  const rotation=legacyTeams.map(team=>team.id);
  const expandedRounds=(college||proExpansion.length>0)?Array.from({length:12},(_,week)=>{
    const matchups=rotation.slice(0,rotation.length/2).map((id,i)=>{
      const opponent=rotation[rotation.length-1-i];
      return (i+week)%2?[opponent,id]:[id,opponent];
    });
    rotation.splice(1,0,rotation.pop());
    return matchups;
  }):rounds;
  const soloSchedules=new Map(),completeSchedules=new Map();
  const ids=teams.map(team=>team.id);
  function repairSchedule(state){
    if(college||!proExpansion.length||ids.length%2===0||state.proScheduleVersion===PRO_SCHEDULE_VERSION)return false;
    const cutover=state.scheduleFixFrom??state.week;
    const old=soloExpansionSchedule(teams,state.club).slice(0,cutover);
    const patched=fullParticipationRounds(ids,expandedRounds,state.club);
    return repairOddProSchedule(state,[...old,...patched.slice(cutover)],ids,(a,b)=>simulated(a,b));
  }
  function scheduleCollegeClub(club){
    return expandedRounds.map((round,week)=>{
      if(round.some(pair=>pair.includes(club)))return round;
      // A division with an odd number of teams still gives the user a fixture every week.
      const index=week%round.length;
      return round.map((pair,i)=>i===index?[pair[0],club]:pair);
    });
  }
  const roundsFor=state=>{
    if(state?.collegeCalendar)return collegeSeasonRounds(teams,state);
    if(proExpansion.length){
      if(state?.proSchedule)return state.proSchedule;
      if(teams.length%2===0||!state)return expandedRounds;
      if(!completeSchedules.has(state.club))completeSchedules.set(state.club,balancedOddProRounds(ids,expandedRounds,state.club));
      return completeSchedules.get(state.club);
    }
    const fullCollege=college&&(state?.collegeSchedule===2||!rounds[0].some(pair=>pair.includes(state?.club)));
    if(teams.length%2===1&&fullCollege&&state){
      const cutover=state.scheduleFixFrom??=(state.week??0);
      if(!completeSchedules.has(state.club))completeSchedules.set(state.club,fullParticipationRounds(teams.map(t=>t.id),expandedRounds,state.club));
      const complete=completeSchedules.get(state.club);
      if(cutover===0)return complete;
      if(!soloSchedules.has(state.club))soloSchedules.set(state.club,scheduleCollegeClub(state.club));
      return [...soloSchedules.get(state.club).slice(0,cutover),...complete.slice(cutover)];
    }
    if(college&&state?.collegeSchedule===2&&teams.length%2===1){
      if(!soloSchedules.has(state.club))soloSchedules.set(state.club,scheduleCollegeClub(state.club));
      return soloSchedules.get(state.club);
    }
    if(fullCollege)return expandedRounds;
    return rounds;
  };
  const playerNames=[
    ['11','Elliot Shaw','Attack','Finisher'],['24','Nico Reed','Attack','Passer'],
    ['8','Kai Mercer','Midfield','Two-way'],['16','Sam Vale','Midfield','Range'],
    ['41','Drew Park','Defense','Check'],['2','Jordan Hayes','Goalie','Reflexes']
  ];
  function getNew(id){return {version:1,club:id,week:0,regular:[],playoffs:[],finished:false,champion:null,stage:0,...(college?{collegeSchedule:2,collegeCalendar:league.division}:proExpansion.length?{proExpansion,proScheduleVersion:PRO_SCHEDULE_VERSION}:{})};}
  function load(){
    try{
      const saved=JSON.parse(localStorage.getItem('crease-clash-league-v1'));
      if(saved?.version===1&&team(saved.club)&&Array.isArray(saved.regular)&&Array.isArray(saved.playoffs))return saved;
    }catch{}
    return null;
  }
  function standings(state,conference){
    const programs=college&&!state?.collegeCalendar?(state?.collegeSchedule!==2?teams.slice(0,8):legacyTeams):teams;
    const rows=new Map(programs.filter(t=>college||t.conference===conference).map(t=>[t.id,{...t,w:0,l:0,pf:0,pa:0,conferenceWins:0,conferenceLosses:0}]));
    function apply(id,own,other,conferenceGame){
      const row=rows.get(id);
      if(!row)return;
      row.pf+=own;row.pa+=other;
      if(own>other){row.w++;if(conferenceGame)row.conferenceWins++;}
      else{row.l++;if(conferenceGame)row.conferenceLosses++;}
    }
    for(const game of state?.regular??[]){
      const home=rows.get(game.a),away=rows.get(game.b);
      const conferenceGame=college&&home&&away&&home.conference===away.conference&&home.conference!=='Independent';
      apply(game.a,game.x,game.y,conferenceGame);apply(game.b,game.y,game.x,conferenceGame);
    }
    return [...rows.values()].sort((a,b)=>(college?(b.w/(b.w+b.l||1)-a.w/(a.w+a.l||1)):b.w-a.w)||(b.pf-b.pa)-(a.pf-a.pa)||b.pf-a.pf||a.id.localeCompare(b.id));
  }
  function simulated(a,b,strength){
    const first=strength?strength(a):team(a).rating,second=strength?strength(b):team(b).rating;
    const baseline=strength?85:75;
    const edge=matchSettings.realism?realismRatingEdge(first,second)*2.1:0;
    let x=Math.max(0,Math.round(7+Math.random()*9+(first-baseline)*.37+edge));
    let y=Math.max(0,Math.round(7+Math.random()*9+(second-baseline)*.37-edge));
    if(x===y){if(Math.random()<.5)x++;else y++;}
    return {a,b,x,y};
  }
  const winner=g=>g.x>g.y?g.a:g.b;
  const stageNames=['Quarterfinal','Semifinal','Championship'];
  function seeds(state){
    const perConference=proPlayoffTeamCount(state)/2;
    if(state.playoffSeeds)return state.playoffSeeds;
    const conferences=['East','West'].map(conf=>standings(state,conf).map(team=>team.id));
    return conferences.map((teams,index)=>[
      ...teams.slice(0,perConference),
      ...conferences[1-index].slice(perConference,perConference+Math.max(0,perConference-teams.length))
    ]);
  }
  function playoffPairs(state){
    if(state.collegeCalendar)return collegePostseason(state,league).rounds[state.stage].map(({a,b})=>[a,b]);
    if(college){
      if(state.stage===0){
        const seeds=standings(state).map(t=>t.id);
        return [[0,7],[3,4],[1,6],[2,5]].map(([a,b])=>[seeds[a],seeds[b]]);
      }
      const winners=state.playoffs.filter(r=>r.stage===state.stage-1).map(winner);
      return state.stage===1?[[winners[0],winners[1]],[winners[2],winners[3]]]:[winners];
    }
    const {playIns,opening,quarters,semis,final}=playoffBracket(state);
    const rounds=[playIns,opening,quarters,semis,[final]].filter(round=>round.length);
    return rounds[state.stage].map(({a,b})=>[a,b]);
  }
  function playoffBracket(state){
    if(state.collegeCalendar)return collegePostseason(state,league);
    const groups=college?null:seeds(state);
    const completed=new Map(state.playoffs.map(game=>[game.stage+':'+game.side,game]));
    function matchup(stage,side,a,b){
      return completed.get(stage+':'+side)??{stage,side,a,b};
    }
    const advanced=game=>Number.isFinite(game?.x)?winner(game):null;
    const playIns=groups?.[0]?.length===5?groups.map((group,i)=>matchup(0,i,group[3],group[4])):[];
    const first=Number(playIns.length>0);
    const seedByes=!college&&proPlayoffHasSeedByes(state);
    // Each conference sends one team forward. Lower seeds must win an extra round to face the next seed.
    const opening=seedByes?groups.map((group,i)=>matchup(first,i,group[2],first?advanced(playIns[i]):group[3])):[];
    const quarterStage=first+Number(seedByes);
    const quarterPairs=seedByes?groups.map((group,i)=>[group[1],advanced(opening[i])]):college?playoffPairs({...state,stage:0}):groups.flatMap((group,i)=>
      group.length>=4?[[group[0],first?advanced(playIns[i]):group[3]],[group[1],group[2]]]:[[group[1],group[2]]]);
    const quarters=quarterPairs.map(([a,b],i)=>matchup(quarterStage,i,a,b));
    const semis=quarters.length===4?
      [0,1].map(i=>matchup(quarterStage+1,i,advanced(quarters[i*2]),advanced(quarters[i*2+1]))):
      groups.map(([bye],i)=>matchup(quarterStage+1,i,bye,advanced(quarters[i])));
    const final=matchup(quarterStage+2,0,advanced(semis[0]),advanced(semis[1]));
    const ranked=college?[standings(state).slice(0,8).map(team=>team.id)]:groups;
    return {playIns,opening,quarters,semis,final,
      seeds:new Map(ranked.flatMap(group=>group.map((id,i)=>[id,i+1])))};
  }
  function proRoundLabel(state){
    const rounds=[...(proPlayoffTeamCount(state)===10?['Play-In']:[]),...(proPlayoffHasSeedByes(state)?['First Round']:[]),...stageNames];
    return rounds[state.stage];
  }
  function playoffRoundLabel(state){
    return state.collegeCalendar?collegeRoundName(state,state.stage):proRoundLabel(state);
  }
  function nextFixture(state){
    if(!state||state.finished)return null;
    const seasonGame=!inPostseason(state);
    const games=seasonGame?roundsFor(state)[state.week]:playoffPairs(state);
    const pair=games.find(g=>g.includes(state.club));
    if(!pair)return null;
    return {home:pair[0],opponent:pair.find(id=>id!==state.club),label:seasonGame?'Game '+(state.week+1)+' of '+regularSeasonLength(state)+(state.collegeCalendar?(team(pair[0]).conference===team(pair[1]).conference&&team(pair[0]).conference!=='Independent'?' · Conference':' · Nonconference'):'') :playoffRoundLabel(state)};
  }
  function advancePlayoffs(state,result,strength){
    if(!college&&state.stage===0){
      state.playoffSeeds=seeds(state);
      if(proPlayoffHasSeedByes(state))state.playoffFormatVersion=2;
    }
    const games=playoffPairs(state);
    games.forEach(([a,b],side)=>{
      const game=result&&[a,b].includes(state.club)
        ? {a,b,x:a===state.club?result.home:result.away,y:a===state.club?result.away:result.home}
        :simulated(a,b,strength);
      state.playoffs.push({...game,stage:state.stage,side});
    });
    if(state.stage===finalPlayoffStage(state)){state.finished=true;state.champion=winner(state.playoffs.at(-1));}
    else state.stage++;
  }
  function advanceIdlePlayoffRound(state,strength){
    if(!inPostseason(state)||state.finished||nextFixture(state))return false;
    advancePlayoffs(state,null,strength);
    return true;
  }
  function catchUp(state,strength){
    while(advanceIdlePlayoffRound(state,strength)){}
  }
  function finish(state,home,away,strength,{deferPlayoffs=false}={}){
    if(!inPostseason(state)){
      for(const [a,b] of roundsFor(state)[state.week]){
        state.regular.push(a===state.club?{a,b,x:home,y:away}:b===state.club?{a,b,x:away,y:home}:simulated(a,b,strength));
      }
      state.week++;
    }else{
      advancePlayoffs(state,{home,away},strength);
    }
    if(!deferPlayoffs)catchUp(state,strength);
  }
  const league={college,teams,team,full,badge,roundsFor,repairSchedule,playerNames,getNew,load,standings,playoffBracket,nextFixture,finish,advanceIdlePlayoffRound,advanceToPlayoffFixture:catchUp,playoffPairs,playoffRoundLabel,stageNames};
  return league;
}
const League=makeLeague(PRO_TEAMS);
const proLeagues=new Map([['',League]]);
function proLeague(selected=[],relocations){
  const added=EXPANSION_TEAMS.filter(team=>Array.isArray(selected)&&selected.includes(team.id));
  const teams=[...PRO_TEAMS,...added],ids=added.map(team=>team.id);
  const moves=relocations?teams.flatMap(team=>{
    const market=RELOCATION_MARKETS.get(relocations[team.id]);
    return market?[[team.id,market]]:[];
  }):[];
  const key=ids.join(',')+(moves.length?'|'+moves.map(([id,market])=>id+':'+market.code).join(','):'');
  if(!proLeagues.has(key)){
    const byClub=new Map(moves);
    const clubs=teams.map(team=>{
      const market=byClub.get(team.id);
      return market?{...team,city:market.city,short:market.code,relocation:market.code}:team;
    });
    proLeagues.set(key,makeLeague(clubs,false,ids));
  }
  return proLeagues.get(key);
}
