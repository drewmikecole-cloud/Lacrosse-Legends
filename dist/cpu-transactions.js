'use strict';

const CPU_TRADE_WEEKS=[2,5,8,10];
const CPU_START_COUNT={...CPU_MINIMUM,Faceoff:1};
const CPU_NEWS_LIMIT=80;
const CPU_NEWS_PAGE=5;
let cpuNewsPage=0;

function recordRosterMove(move,phase=season.finished?'Offseason':'Week '+Math.max(1,season.week+1)){
 const log=season.rosterTransactions??=[];
 log.unshift({...move,phase,week:season.week,year:season.year||1});
 storiesPages.delete(season);
 log.length=Math.min(log.length,CPU_NEWS_LIMIT);
}

function recentCpuTradePlayers(){
 return new Set((season.rosterTransactions??[]).filter(move=>move.kind==='trade').slice(0,3)
  .flatMap(move=>[...tradeStoryPackage(move,'first'),...tradeStoryPackage(move,'second')].map(player=>player.id)).filter(Boolean));
}

const rosterMovePlayer=row=>({id:row[3],name:row[1],row:[...row],rating:overall(row),tone:playerTone(row)});

function tradeStoryPackage(move,side){
 const legacy=move[side+'Player'];
 return move[side+'Package']??(legacy?[legacy]:[]);
}
function tradeStoryAssets(move,side){
 const picks=move[side+'Picks']??(side==='second'&&move.pick?[move.pick]:[]);
 const cash=move[side+'Cash'];
 return [...tradeStoryPackage(move,side).map(player=>player.name),...picks,...(cash?[dollars(cash)+' cash']:[])].join(', ');
}

function cpuTradeSnapshot(team,protectedIds){
 const rosterRows=roster(team.id),healthy=healthyRoster(team.id);
 const groups=Object.fromEntries(Object.keys(CPU_START_COUNT).map(group=>[group,[]]));
 for(const row of healthy)groups[rosterGroup(row)]?.push({row,rating:overall(row)});
 for(const players of Object.values(groups))players.sort((a,b)=>b.rating-a.rating);
 const offers=Object.entries(groups).flatMap(([group,players])=>{
  const starters=CPU_START_COUNT[group];
  if(players.length<=starters||cpuRosterGroupCount(rosterRows,group)<=CPU_MINIMUM[group])return [];
  const base=cpuGroupStrength(players,starters);
  return players.map(({row,rating},index)=>{
   const cost=base-cpuGroupStrength(players.filter(player=>player.row!==row),starters);
   return {row,rating,group,cost,salary:salary(row),starter:index<starters};
  }).filter(player=>player.cost<=4&&!protectedIds.has(player.row[3]))
   .slice(0,2);
 });
 return {id:team.id,rows:rosterRows,groups,offers,pay:payroll(rosterRows)};
}

function cpuGroupStrength(players,starters,incoming=0){
 const ratings=players.map(player=>player.rating);
 if(incoming)ratings.push(incoming);
 ratings.sort((a,b)=>b-a);
 let value=0;
 for(let i=0;i<starters;i++)value+=ratings[i]??67;
 return value+Math.max(0,(ratings[starters]??67)-67)*.22;
}
function cpuTradeUpgrade(team,player){
 const group=team.groups[player.group],starters=CPU_START_COUNT[player.group];
 return cpuGroupStrength(group,starters,player.rating)-cpuGroupStrength(group,starters);
}
function cpuTradeFits(team,acquiring,releasing=null){
 const next=[...team.rows.filter(row=>row!==releasing?.row),acquiring.row];
 return next.length<=PRO_ROSTER_LIMIT&&team.pay+acquiring.salary-(releasing?.salary??0)<=GAME_CAP&&
  new Set(next.map(row=>row[3])).size===next.length&&lineup(team.id,next).every(Boolean);
}

function findCpuSwap(teams){
 let best=null;
 for(const [index,first] of teams.entries())for(const second of teams.slice(index+1)){
  for(const a of first.offers)for(const b of second.offers){
   if(a.group===b.group||Math.abs(a.rating-b.rating)>5)continue;
   const valueA=cpuTradeUpgrade(first,b)-a.cost,valueB=cpuTradeUpgrade(second,a)-b.cost;
   if(valueA<1||valueB<1||valueA+valueB<3.5)continue;
   const score=Math.min(valueA,valueB)+.5*(valueA+valueB);
   if(score<=(best?.score??0)||!cpuTradeFits(first,b,a)||!cpuTradeFits(second,a,b))continue;
   best={first,second,a,b,score};
  }
 }
 return best;
}

function findCpuPickTrade(teams){
 const picks=new Map(teams.map(team=>[team.id,tradePickAssets(team.id).filter(pick=>Number(pick.id.split(':')[2])>1)]));
 let best=null;
 for(const seller of teams)for(const buyer of teams){
  if(seller===buyer||buyer.rows.length>=PRO_ROSTER_LIMIT)continue;
  for(const player of seller.offers){
   if(player.starter||player.cost>1.5||seller.rows.length<=roles.length+2)continue;
   const gain=cpuTradeUpgrade(buyer,player);
   if(gain<3||!cpuTradeFits(buyer,player))continue;
   const value=Math.max(0,player.rating-65)**2*95+2500;
   const pick=picks.get(buyer.id).filter(asset=>asset.value>=value*.72&&asset.value<=value*1.30)
    .sort((a,b)=>Math.abs(a.value-value)-Math.abs(b.value-value))[0];
   if(!pick||gain<=(best?.score??0))continue;
   best={seller,buyer,player,pick,score:gain};
  }
 }
 return best;
}

function runCpuTrades(phase,{allowPicks=activeSlot!==null}={}){
 if(L.college)return false;
 const protectedIds=recentCpuTradePlayers();
 for(const pick of season.rookieDraft?.picks??[])if(pick.id)protectedIds.add(pick.id);
 const teams=L.teams.filter(team=>team.id!==season.club).map(team=>cpuTradeSnapshot(team,protectedIds));
 const swap=findCpuSwap(teams);
 if(!swap&&!allowPicks)return false;
 const pickDeal=swap?null:findCpuPickTrade(teams);
 if(!swap&&!pickDeal)return false;
 season.personnel??={};
 const rosters=season.personnel.otherRosters??={};
 if(swap){
  const {first,second,a,b}=swap;
  rosters[first.id]=[...first.rows.filter(row=>row!==a.row),b.row];
  rosters[second.id]=[...second.rows.filter(row=>row!==b.row),a.row];
  recordRosterMove({kind:'trade',first:first.id,second:second.id,firstPlayer:rosterMovePlayer(a.row),secondPlayer:rosterMovePlayer(b.row)},phase);
 }else{
  const {seller,buyer,player,pick}=pickDeal;
  rosters[seller.id]=seller.rows.filter(row=>row!==player.row);
  rosters[buyer.id]=[...buyer.rows,player.row];
  (season.draftPickOwners??={})[pick.id]=seller.id;
  recordRosterMove({kind:'trade',first:seller.id,second:buyer.id,firstPlayer:rosterMovePlayer(player.row),pick:pick.label},phase);
 }
 return true;
}

function runCpuRosterWindow(){
 const week=season.week;
 if(L.college||week===0||week>=12||week<=(season.cpuRosterWeek??0))return;
 season.cpuRosterWeek=week;
 const trading=CPU_TRADE_WEEKS.includes(week);
 if(week%2&&!trading)return;
 ensureContracts();
 const phase='After Week '+week;
 if(trading)runCpuTrades(phase);
 if(week%2===0)runCpuMarket(1,{phase,limit:3});
}

function runCpuCareerOffseason(){
 ensureContracts();
 const pool=new Map(freeAgentPool().map(row=>[row[3],row]));
 const otherRosters=renewCpuRosters(pool);
 season.personnel={...season.personnel,otherRosters,pool:[...pool.values()]};
 runCpuTrades('Offseason',{allowPicks:false});
 runCpuMarket(1,{limit:5});
}

function cpuTransactionMarkup(state,league,embedded=false,perPage=CPU_NEWS_PAGE){
 const log=state.rosterTransactions??[];
 const lastPage=Math.max(0,Math.ceil(log.length/perPage)-1);
 const page=clamp(cpuNewsPage,0,lastPage),start=page*perPage;
 const team=id=>escapeRoster(league.team(id)?.name??id);
 const rows=log.slice(start,start+perPage).map(move=>{
  const name=escapeRoster(move.player?.name??'');
  const detail=move.kind==='trade'?team(move.first)+' sent '+escapeRoster(tradeStoryAssets(move,'first'))+' to '+team(move.second)+' for '+escapeRoster(tradeStoryAssets(move,'second')):
   move.kind==='retire'?name+' retired'+(move.club?' from '+team(move.club):''):
   move.kind==='return'?name+' will return for another season with '+team(move.club):
   team(move.club)+({sign:' signed ',renew:' re-signed ',cut:' released '})[move.kind]+name;
  return '<tr><td>Y'+move.year+' · '+escapeRoster(move.phase)+'</td><td>'+detail+'</td></tr>';
 }).join('');
 const pager=lastPage?'<div class="lobby-pager"><button class="quiet" type="button" data-cpu-news-page="-1"'+(!page?' disabled':'')+'>Previous</button><span aria-live="polite">'+(page+1)+' / '+(lastPage+1)+'</span><button class="quiet" type="button" data-cpu-news-page="1"'+(page===lastPage?' disabled':'')+'>Next</button></div>':'';
 return (embedded?'<div class="career-league-moves">':'<article class="card schedule-card"><h2>Roster Moves</h2>')+
  (rows?'<table class="rows"><thead><tr><th>When</th><th>League transaction</th></tr></thead><tbody>'+rows+'</tbody></table>'+pager:
   '<p>Trades, signings, cuts and retirements will appear here as the season progresses.</p>')+(embedded?'</div>':'</article>');
}
