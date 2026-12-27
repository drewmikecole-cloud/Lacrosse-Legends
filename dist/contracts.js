'use strict';
const CONTRACT_TERMS=[1,2,3];
const EXPIRING_PER_PAGE=6;
let contractTerm=1,expiringPage=0,contractNotice='';

function ensureContracts(){
 if(season.salaryModel===2)return false;
 if(season.contracts&&PLL_ROSTERS[season.club]&&!season.personnel?.roster){
  // An older save may have relied on the full league roster without storing a copy.
  (season.personnel??={}).roster=PLL_ROSTERS[season.club].filter(row=>!initialFreeNames.has(row[1]));
 }
 season.contracts??={};
 const year=season.year||1;
 for(const team of L.teams){
  for(const player of roster(team.id)){
   const old=season.contracts[player[3]];
   season.contracts[player[3]]={annual:baseSalary(player),through:old?.through??year+portraitSeed(player[3])%3};
  }
 }
 season.salaryModel=2;
 return true;
}
function contractFor(player){
 return season?.contracts?.[player[3]];
}
function expiresThisSeason(player){
 return (contractFor(player)?.through??(season.year||1))<=(season.year||1);
}
function contractPrice(player,term=contractTerm){
 return estimatedSalary(overall(player))+(term-1)*1000;
}
function offersOpen(){
 return !season.finished||['market','draft-week','postdraft'].includes(season.offseason);
}
function termPicker(){
 return '<label class="contract-term">Term <select id="contract-term" aria-label="Contract length">'+
  CONTRACT_TERMS.map(term=>'<option value="'+term+'"'+(term===contractTerm?' selected':'')+'>'+term+(term===1?' year':' years')+'</option>').join('')+'</select></label>';
}
function canStartNextSeason(){
 return season.finished&&season.offseason==='postdraft'&&!pendingExpansion()&&
  !rosterLimitMessage(roster(season.club));
}
function canSetNextPlayoffTeams(){
 return !L.college&&season.finished;
}
function nextProPlayoffTeamCount(state){
 const count=PRO_PLAYOFF_TEAM_COUNTS.includes(state.nextPlayoffTeamCount)?state.nextPlayoffTeamCount:proPlayoffTeamCount(state);
 return count===10&&PRO_TEAMS.length+upcomingProExpansion().length<10?8:count;
}
function playoffFormatPicker(){
 if(!canSetNextPlayoffTeams())return '';
 const selected=nextProPlayoffTeamCount(season);
 const tenAvailable=PRO_TEAMS.length+upcomingProExpansion().length>=10;
 const labels={6:'Three per conference. Top seeds get a bye.',8:'Four per conference. Seeds 1–4 and 2–3 meet in the quarterfinals.',10:'Five per conference bracket. Seeds 4 and 5 play in, and top seeds advance straight to the semifinals.'};
 return '<div class="offseason-playoff-format" role="group" aria-label="Next season playoff teams"><span>Next Season Playoffs</span>'+
  PRO_PLAYOFF_TEAM_COUNTS.map(count=>'<button type="button" class="quiet" data-next-playoff-teams="'+count+'" aria-pressed="'+(count===selected)+
   '" title="'+(count===10&&!tenAvailable?'Requires at least ten clubs.':labels[count])+'"'+(count===10&&!tenAvailable?' disabled':'')+'>'+count+' Teams</button>').join('')+'</div>'+
  '<p class="roster-note">'+(tenAvailable?labels[selected]:'The 10-team format unlocks when the league reaches 10 clubs.')+'</p>';
}
function setNextPlayoffTeamCount(count){
 if(view!=='league-settings'||!canSetNextPlayoffTeams()||!PRO_PLAYOFF_TEAM_COUNTS.includes(count)||
  (count===10&&PRO_TEAMS.length+upcomingProExpansion().length<10))return;
 season.nextPlayoffTeamCount=count;
 Franchise.save(activeSlot,season);
 render();
 GameMenus.focus($('desk').querySelector('[data-next-playoff-teams="'+count+'"]'));
}

function renderUpcomingLeagueSettings(){
 $('desk').innerHTML='<article class="card upcoming-league-settings"><header class="lobby-card-header"><h2>Next Season League Settings</h2>'+
  '<button type="button" class="quiet" data-action="offseason-gameday">Game Day</button></header>'+playoffFormatPicker()+'</article>';
}

function offseasonGameDayStep(){
 if(!L.college&&(!season.offseason||season.offseason==='retirement'))
  return {title:'Season Result',action:'offseason',label:'Review retirements'};
 if(pendingExpansion())
  return {title:'Offseason',action:'expansion-draft',label:'Finish expansion draft'};
 if(L.college)
  return coachContractExpired()
   ?{title:'Season Result',action:'coach-jobs',label:'Review coaching offers'}
   :{title:'Season Result',action:'college-recruiting',label:'Offseason recruiting'};
 switch(season.offseason){
  case 'market':
   return {title:'Free Agency '+freeAgencyMarket().week+'/'+FREE_AGENCY_WEEKS,action:'advance-market',
    label:freeAgencyMarket().week===FREE_AGENCY_WEEKS?'Advance to Draft Week':'Advance Free Agency',
    note:'Review offers and pitch free agents before advancing.'};
  case 'draft-week':
   return {title:'Draft Week',action:'enter-draft',label:'Start Draft',
    note:'Remaining free agents are available to sign directly.'};
  case 'draft':
   return {title:'Rookie Draft',action:'enter-draft',label:'Resume Draft'};
  case 'postdraft':
   if(coachContractExpired())return {title:'Draft Complete',action:'coach-jobs',label:'Review coaching offers'};
   return {title:'Draft Complete',action:'next-season',label:'Start Next Season',disabled:!canStartNextSeason(),
    note:rosterLimitMessage(roster(season.club))};
  default:
   return {title:'Contract Renewals',action:'offseason',label:'Re-sign Players'};
 }
}
function beginOffseason(){
 if(!season.finished)return;
 ensureContracts();finalizeAwards();reviewCoachingOffseason();
 if(!season.offseason){
  planProRetirements();
  season.offseason='retirement';
  retirementPage=0;retirementNotice='';
 }
 view=season.offseason==='retirement'?'retirement':season.offseason==='draft'?'draft':['market','draft-week','postdraft'].includes(season.offseason)?'free-agents':'offseason';
 rosterPage=0;expiringPage=0;contractNotice='';rosterStatus='';
 Franchise.save(activeSlot,season);
 render();
}
function projectedPayroll(){
 return payroll(roster(season.club).filter(player=>!expiresThisSeason(player)));
}
function renewContract(id){
 if(season.offseason!=='renewals')return;
 const player=roster(season.club).find(row=>row[3]===id);
 if(!player||!expiresThisSeason(player))return;
 const annual=contractPrice(player);
 if(projectedPayroll()+annual>GAME_CAP)return;
 season.contracts[id]={annual,through:(season.year||1)+contractTerm};
 recordRosterMove({kind:'renew',club:season.club,player:rosterMovePlayer(player),annual,term:contractTerm,user:true});
 const saved=Franchise.save(activeSlot,season);
 contractNotice='Re-signed '+player[1]+' for '+contractTerm+' yr'+(contractTerm===1?'':'s')+(saved?'.':' · Browser storage unavailable.');
 renderOffseason();
}
async function openFreeAgency(){
 if(season.offseason!=='renewals')return;
 const own=roster(season.club),expired=own.filter(expiresThisSeason);
 if(expired.length&&!(await GameMenus.ask('Release '+expired.length+' unsigned player'+(expired.length===1?'':'s')+' into free agency?','Open free agency')))return;
 const keep=own.filter(player=>!expiresThisSeason(player));
 const pool=new Map(freeAgentPool().map(player=>[player[3],player]));
 for(const player of expired){
  delete season.contracts[player[3]];
  pool.set(player[3],player);
  recordRosterMove({kind:'cut',club:season.club,player:rosterMovePlayer(player),expired:true,user:true});
 }
 const otherRosters=renewCpuRosters(pool);
 season.personnel={...season.personnel,roster:keep,otherRosters,pool:[...pool.values()]};
 runCpuTrades('Offseason');
 season.offseason='market';
 freeAgencyMarket();
 view='free-agents';rosterPage=0;freeAgentPosition='';contractTerm=1;
 const saved=Franchise.save(activeSlot,season);
 rosterStatus=(saved?'Free agency is open.':'Free agency is open for this session.')+
  ' Make offers before advancing each week.';
 render();
}
function renderOffseason(){
 const rows=roster(season.club).filter(expiresThisSeason);
 const pages=Math.max(1,Math.ceil(rows.length/EXPIRING_PER_PAGE));
 expiringPage=Math.max(0,Math.min(expiringPage,pages-1));
 const space=GAME_CAP-projectedPayroll();
 const start=expiringPage*EXPIRING_PER_PAGE;
 const table=rows.slice(start,start+EXPIRING_PER_PAGE).map(player=>{
  const annual=contractPrice(player);
  return '<tr><td>'+escapeRoster(player[1])+'</td><td>'+positionShort[player[2]]+'</td><td>'+overall(player)+'</td><td>'+dollars(annual)+'</td><td>'+
   '<button class="agent-sign" data-renew="'+escapeRoster(player[3])+'"'+(annual>space?' disabled':'')+'>Re-sign</button></td></tr>';
 }).join('');
 $('desk').innerHTML='<article class="box-score free-agents-sheet"><header><h2>Offseason · Re-sign players</h2>'+termPicker()+'</header>'+capSummary(GAME_CAP-space,{label:'Next season cap'})+
  '<div class="sub-tables"><section><table><thead><tr><th>Expiring player</th><th>Pos</th><th>OVR</th><th>Annual</th><th>Deal</th></tr></thead><tbody>'+
  (table||'<tr><td colspan="5">No expiring contracts left</td></tr>')+'</tbody></table></section></div>'+
  '<footer class="agent-footer"><p class="roster-note" role="status">'+escapeRoster(contractNotice)+'</p>'+
  '<div class="sub-pages"><button class="quiet" data-expiring-page="-1"'+(!expiringPage?' disabled':'')+'>Prev</button><span>'+(expiringPage+1)+' / '+pages+'</span><button class="quiet" data-expiring-page="1"'+(expiringPage===pages-1?' disabled':'')+'>Next</button></div>'+
  '<button class="quiet" data-action="open-market">Open free agency</button></footer></article>';
}


function startNextFranchiseSeason(){
 if(!canStartNextSeason()||coachContractExpired())return;
 finalizeAwards();
 reviewCoachingOffseason();
 archiveCoachSeason();
 const pool=new Map(freeAgentPool().map(row=>[row[3],row]));
 const otherRosters=renewCpuRosters(pool,true);
 season.personnel={...season.personnel,otherRosters,pool:[...pool.values()]};
 runCpuTrades('Preseason');
 runCpuMarket(2,{phase:'Preseason'});
 refreshPlayerHall();
 const {club,coach,proLegacy,rosterTransactions,coachAppearance,coachCareer,coaching,namePool,training,cpuDevelopmentThrough,salaryModel,personnel,playerHistory,playerSkins,playerXP,playerMorale,playerHallOfFame,awardsHistory,contracts,startingLineup,faceoffStarter,rookieDraft,year}=season;
 const education={collegeAlumni:season.collegeAlumni,collegePlayerHistory:season.collegePlayerHistory,collegeResults:season.collegeResults,collegeRosterSeeds:season.collegeRosterSeeds};
 const draftPickOwners=Object.fromEntries(Object.entries(season.draftPickOwners??{}).filter(([id])=>Number(id.split(':')[1])>(year||1)+1));
 const draftSelections=archivedDraftSelections();
 const tradeWeekBase=tradeWeek(),tradeNegotiations=season.tradeNegotiations;
 const playoffTeamCount=nextProPlayoffTeamCount(season);
 const draftClasses={...season.draftClasses,[(year||1)+1]:rookieDraft.picks.map(pick=>pick.id).filter(Boolean)};
 L=proLeague(upcomingProExpansion(),season.clubRelocations);
 season={...L.getNew(club),...education,proLegacy,rivalryArchive:rivalryLedger(season),clubRelocations:season.clubRelocations,coach,coachAppearance,coachCareer,coaching,namePool,training,cpuDevelopmentThrough,salaryModel,personnel,playerHistory,playerSkins,playerXP,playerMorale,playerHallOfFame,awardsHistory,contracts,startingLineup,faceoffStarter,draftClasses,draftSelections,draftPickOwners,tradeWeekBase,tradeNegotiations,playoffTeamCount,inbox:season.inbox,allStarHistory:season.allStarHistory,rosterTransactions,tradeBlock:season.tradeBlock,year:(year||1)+1};
 developCpuPlayers();
 view='gameday';
 leagueView='schedule';scheduleType='regular';schedulePage=0;
 Franchise.save(activeSlot,season);
 render();
}
