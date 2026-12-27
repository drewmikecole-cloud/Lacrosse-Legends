'use strict';

const FREE_AGENCY_WEEKS=3;
const FREE_AGENCY_PITCHES=3;
const FREE_AGENCY_PREMIUM=4000;
const FREE_AGENCY_STRATEGIES={role:'Pitch playing time',team:'Pitch team success',pay:'Offer a pay premium'};

function freeAgencyMarket(){
 return season.freeAgency??={week:1,pitches:{},history:{},summary:''};
}

function signFreeAgent(id,annual,term,phase){
 ensureContracts();
 const pool=freeAgentPool(),player=pool.find(row=>row[3]===id);
 const players=roster(season.club);
 if(!player||players.some(row=>row[3]===id)||activeRosterCount(players)>=PRO_ROSTER_LIMIT||payroll(players)+annual>GAME_CAP)return false;
 season.personnel={...season.personnel,roster:[...players,player],pool:pool.filter(row=>row[3]!==id)};
 season.contracts[id]={annual,through:(season.year||1)+term-(season.finished?0:1)};
 recordRosterMove({kind:'sign',club:season.club,player:rosterMovePlayer(player),user:true,annual,term},phase);
 return true;
}

function freeAgencyInterest(player,strategy,term){
 const market=freeAgencyMarket(),players=roster(season.club);
 const group=rosterGroup(player),need=rosterPositionNeeds(players).find(entry=>entry.group===group);
 const club=L.standings(season,L.team(season.club).conference).find(row=>row.id===season.club);
 const winRate=club.w+club.l?club.w/(club.w+club.l):.5;
 const edge=franchiseTeamRating(season.club)-85;
 const fit=need.vacancies?18:clamp(6+(overall(player)-need.rating),0,20);
 const pitch={role:fit,team:Math.round(10+(winRate-.5)*26+edge*.65),pay:20}[strategy];
 const prior=market.history[player[3]]??0;
 return clamp(Math.round(39+(market.week-1)*6+prior*10+(term-1)*5+(winRate-.5)*14+edge*.3-
  Math.max(0,overall(player)-79)*1.25+pitch),8,95);
}

function freeAgencyOfferFits(id,annual){
 const others=Object.entries(freeAgencyMarket().pitches).filter(([player])=>player!==id);
 const players=roster(season.club);
 const reserved=others.reduce((sum,[,offer])=>sum+offer.annual,0);
 return others.length<FREE_AGENCY_PITCHES&&activeRosterCount(players)+others.length<PRO_ROSTER_LIMIT&&payroll(players)+reserved+annual<=GAME_CAP;
}

function openFreeAgencyPitch(id){
 if(season.offseason!=='market')return;
 const state=season,market=freeAgencyMarket(),week=market.week;
 const player=freeAgentPool().find(row=>row[3]===id);
 if(!player)return;
 const existing=market.pitches[id],term=contractTerm;
 const choices=Object.entries(FREE_AGENCY_STRATEGIES).flatMap(([strategy,label])=>{
  const annual=contractPrice(player,term)+(strategy==='pay'?FREE_AGENCY_PREMIUM:0);
  if(!freeAgencyOfferFits(id,annual))return [];
  const interest=freeAgencyInterest(player,strategy,term);
  return [{label:label+' · '+dollars(annual)+'/yr · '+interest+'%',value:{strategy,term,annual}}];
 });
 if(existing)choices.push({label:'Withdraw offer',value:null});
 if(!choices.length)return;
 GameMenus.choose(player[1]+' · '+term+(term===1?' year':' years'),choices,offer=>{
  if(season!==state||season.offseason!=='market'||market.week!==week)return;
  if(offer){
   if(!freeAgencyOfferFits(id,offer.annual))return;
   market.pitches[id]=offer;
  }else delete market.pitches[id];
  rosterStatus=player[1]+(offer?' will review your offer when the week advances.':' offer withdrawn.');
  Franchise.save(activeSlot,season);
  renderRoster();
  GameMenus.focus([...$('desk').querySelectorAll('[data-agent-pitch]')].find(button=>button.dataset.agentPitch===id));
 });
}

function advanceFreeAgencyWeek(){
 if(season.offseason!=='market')return;
 const market=freeAgencyMarket(),phase='Free Agency Week '+market.week;
 const pool=new Map(freeAgentPool().map(row=>[row[3],row]));
 const signed=[],unsigned=[];
 const offers=Object.entries(market.pitches).flatMap(([id,offer])=>{
  const player=pool.get(id);
  return player?[{id,player,offer,interest:freeAgencyInterest(player,offer.strategy,offer.term)}]:[];
 });
 for(const {id,player,offer,interest} of offers){
  const roll=leaderRandom('free-agency:'+season.year+':'+season.club+':'+market.week+':'+id)()*100;
  if(roll<interest&&signFreeAgent(id,offer.annual,offer.term,phase)){
   signed.push(player[1]);
  }else{
   unsigned.push(player);
   market.history[id]=(market.history[id]??0)+1;
  }
 }
 market.pitches={};
 market.completedWeeks=market.week;
 runCpuMarket(1,{phase});
 const remaining=new Set(freeAgentPool().map(row=>row[3]));
 const passed=unsigned.filter(row=>remaining.has(row[3])).map(row=>row[1]);
 const elsewhere=unsigned.filter(row=>!remaining.has(row[3])).map(row=>row[1]);
 market.summary=[signed.length?'Signed '+signed.join(', ')+'.':'',passed.length?'Still available: '+passed.join(', ')+'.':'',
  elsewhere.length?'Signed elsewhere: '+elsewhere.join(', ')+'.':''].filter(Boolean).join(' ');
 rosterStatus='';
 if(market.week===FREE_AGENCY_WEEKS)season.offseason='draft-week';
 else market.week++;
 view='gameday';
 rosterPage=0;
 Franchise.save(activeSlot,season);
 render();
}
