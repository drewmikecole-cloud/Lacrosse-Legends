'use strict';
const $=id=>document.getElementById(id);
let L=League;
let season=null,activeSlot=null,view='gameday',schedulePage=0,scheduleType='regular',scheduleClub=null;
const GAMES_PER_PAGE=4;
const leagueSections={schedule:'Schedule',standings:'Standings',leaders:'League leaders',rankings:'Rankings',transactions:'Moves','college-world':'College'};
let leagueView='schedule',standingsPage=0,franchiseStandingsDivision=null,franchiseStandingsConference='';
const mark=id=>{
 const team=allStarTeam(id);
 return team?allStarBadge(team):L.badge(id);
};
const guide='<article class="card"><h2>How to play</h2><div class="control-list"><div>Tap green to win the draw. Move on the left. Attack right.</div><div>Hold Shoot and flick to aim, or pull back on Shoot. Release Shoot to fire. Tap Pass to swing the ball around the offense. Drag Pass to aim along the dotted guide. Return to cancel.</div><div>Carry around the crease to X behind the goal, or pass to the attacker there. Gold arc shots count double.</div><div>Tap Sprint to toggle a speed boost while moving. The meter refills when you stop sprinting.</div><div>Check from the front. Tap Scoop nearby. Drag after saves to clear.</div><div>Tap Plays to call an offense set and a defense.</div></div></article>';
let rosterPage=0, rosterMode='box';
const roles=['Attack','Attack','Attack','Midfield','Midfield','Midfield','Defense','Defense','Defense','Goalie'];
const LEGACY_ROLES=['Attack','Attack','Midfield','Midfield','Defense','Goalie'];
const FACEOFF=4, FACEOFF_LINEUP_SLOT=roles.length, PENALTY_DEFENDER=8, GOALIE=9;
const positionNames={A:'Attack',M:'Midfield',D:'Defense',G:'Goalie',FO:'Faceoff',SSDM:'Defensive Midfield',LSM:'Long Stick Midfield'};
const knownPlayers=Object.values(PLL_ROSTERS).flat();
const initialPool=PLL_CONTRACT_WATCH.map(([name,pos])=>
 knownPlayers.find(row=>row[1]===name)||['–',name,positionNames[pos],'fa-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-')]
);
const initialFreeNames=new Set(initialPool.map(row=>row[1]));
const proRosterDefaults=new Map();
function baseRoster(id){
 if(collegeTeam(id)&&season?.linkedCollegeRoster)return linkedCollegeRoster(id);
 if(collegeTeam(id)||CAREER_HIGH_SCHOOL.team(id))return baseCollegeRoster(id,season?.namePool===2,season?.collegeRosterYear);
 if(expansionTeam(id)){
  return collegeRoles.map((position,i)=>{
   const player=collegePlayer(id,position,i+1,1,1,season?.namePool===2);
   return [...player.slice(0,3),id+'-expansion-'+(i+1)];
  });
 }
 if(!proRosterDefaults.has(id))proRosterDefaults.set(id,defaultProRoster(PLL_ROSTERS[id].filter(row=>!initialFreeNames.has(row[1]))));
 return proRosterDefaults.get(id);
}
function roster(id){
 if(allStarTeam(id))return allStarRoster(id);
 const saved=id===season?.club?season.personnel?.roster:season?.personnel?.otherRosters?.[id];
 // Normalize specialist positions from Division II and III saves created before the awards update.
 if(saved&&LOWER_COLLEGE_ROSTERS[id])for(const player of saved){
  if(player[2]==='LSM'||player[2]==='SSDM')player[2]=positionNames[player[2]];
 }
 const players=saved??baseRoster(id);
 return !collegeTeam(id)&&season?.proLegacy?players.filter(player=>!retiredProPlayer(player[3])):players;
}
function eligibleForRole(player,role){
 const position=player[2];
 return position===role||role==='Defense'&&['Long Stick Midfield','Defensive Midfield'].includes(position);
}
function faceoffSpecialist(id,round=injuryRound(),lineup=[]){
 const specialists=healthyRoster(id,round).filter(row=>eligibleForRole(row,'Faceoff')&&!lineup.some(player=>player[3]===row[3]));
 return (id===season?.club&&specialists.find(row=>row[3]===season.faceoffStarter))||
  specialists.sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]))[0]||null;
}
function lineup(id,players=roster(id),positions=roles){
 const used=new Set();
 return positions.map(role=>{
  const player=players.find(row=>eligibleForRole(row,role)&&!used.has(row[3]));
  if(player)used.add(player[3]);
  return player;
 });
}
function trainingFor(player){
 const training=season.training;
 if(!training)return {};
 const originalIndex=legacyLineups[season.club]?.findIndex(row=>row[3]===player[3]);
 return training[player[3]]||training[originalIndex]||{};
}
const legacyLineups=Object.fromEntries(L.teams.map(team=>[team.id,lineup(team.id,PLL_ROSTERS[team.id],LEGACY_ROLES)]));
function matchLineup(id,round=injuryRound()){
 const signed=id===season?.club?franchiseStarters(round):lineup(id,bestCpuPlayers(healthyRoster(id,round)));
 let registered;
 const used=new Set(signed.filter(Boolean).map(row=>row[3]));
 return signed.map((row,i)=>{
  if(row)return row;
  registered??=new Set(L.teams.flatMap(team=>roster(team.id).map(player=>player[3])));
  const reserve=baseRoster(id).find(p=>eligibleForRole(p,roles[i])&&!used.has(p[3])&&!registered.has(p[3])&&!retiredProPlayer(p[3])&&playerCanPlay(p,id,round));
  if(reserve){used.add(reserve[3]);return reserve;}
  return [String(90+i),'Emergency '+roles[i],roles[i],id+'-emergency-'+i];
 });
}
const baseSalary=row=>estimatedSalary(basePlayerOverall(row));
const salary=row=>contractFor(row)?.annual??baseSalary(row);
const dollars=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const escapeRoster=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const payroll=players=>players.reduce((total,row)=>total+salary(row),0);
let rosterStatus='';
let freeAgentPosition='',freeAgentOverallDescending=true;

function filteredFreeAgents(){
 const pool=freeAgentPool();
 const direction=freeAgentOverallDescending?-1:1;
 return pool.map((player,index)=>({player,index,rating:overall(player)}))
  .filter(({player})=>!freeAgentPosition||player[2]===freeAgentPosition)
  .sort((a,b)=>direction*(a.rating-b.rating)||a.player[1].localeCompare(b.player[1])||a.index-b.index);
}
function renderRoster(){
 if(view==='roster'){
  if(rosterMode==='trade')renderTrade();
  else if(rosterMode==='trade-block')renderTradeBlock();
  else if(rosterMode==='edit')renderLineupEditor();
  else if(rosterMode==='injuries')renderInjuryReport();
  else renderLobbyBoxScore();
  return;
 }
 if(!offersOpen()){
  $('desk').innerHTML=season.offseason==='draft'?
   '<article class="card"><h2>Rookie draft in progress</h2><p>Finish the draft to reopen free agency.</p><button class="primary" data-action="enter-draft">Return to draft</button></article>':
   '<article class="card"><h2>Offseason free agency</h2><p>Re-sign your expiring players to open the market.</p><button class="primary" data-action="offseason">Re-sign players</button></article>';
  return;
 }
 const players=filteredFreeAgents();
 const market=season.offseason==='market'?freeAgencyMarket():null;
 const pageSize=window.innerHeight<=350?(market?2:3):window.innerHeight<=440?(market?5:6):8;
 const teamRoster=roster(season.club), space=GAME_CAP-payroll(teamRoster);
 const activePlayers=activeRosterCount(teamRoster);
 const full=activePlayers>=PRO_ROSTER_LIMIT;
 const pages=Math.max(1,Math.ceil(players.length/pageSize));
 rosterPage=Math.max(0,Math.min(rosterPage,pages-1));
 const start=rosterPage*pageSize;
 const options=['',...Object.keys(positionShort)].map(pos=>
  '<option value="'+pos+'"'+(pos===freeAgentPosition?' selected':'')+'>'+(pos||'All positions')+'</option>').join('');
 const rows=players.slice(start,start+pageSize).map(({player,index,rating})=>{
  const id=player[3],name=escapeRoster(player[1]),offer=market?.pitches[id];
  const annual=offer?.annual??contractPrice(player);
  const move=market?
   '<button class="agent-sign" data-agent-pitch="'+escapeRoster(id)+'"'+(!offer&&!freeAgencyOfferFits(id,annual)?' disabled':'')+'>'+
    (offer?'Offer · '+freeAgencyInterest(player,offer.strategy,offer.term)+'%':'Pitch')+'</button>':
   '<button class="agent-sign" type="button" data-move="'+index+'" aria-label="Sign '+name+'"'+(annual>space||full?' disabled':'')+'>Sign</button>';
  return '<tr><td><button type="button" class="free-agent-name" data-player-profile="'+escapeRoster(player[3])+'"><img alt="" src="'+playerPortrait(player,null)+'">'+name+'</button></td>'+
   '<td>'+positionShort[player[2]]+'</td><td>'+rating+'</td><td>'+dollars(annual)+'</td>'+
   '<td>'+move+'</td></tr>';
 }).join('');
 const pendingOffers=Object.values(market?.pitches??{});
 const pendingPayroll=pendingOffers.reduce((sum,offer)=>sum+offer.annual,0);
 const summary=market?.summary??(season.offseason==='draft-week'?season.freeAgency?.summary:'');
 const title=market?'Free Agency · Week '+market.week+'/'+FREE_AGENCY_WEEKS:season.offseason==='postdraft'?'Post-draft Free Agents':'Free Agents';
 const overallHeader='<th aria-sort="'+(freeAgentOverallDescending?'descending':'ascending')+'"><button type="button" class="agent-overall-sort" data-agent-overall-sort aria-label="Sort overall '+
  (freeAgentOverallDescending?'lowest first':'highest first')+'">OVR <span aria-hidden="true">'+(freeAgentOverallDescending?'▼':'▲')+'</span></button></th>';
 $('desk').innerHTML='<article class="box-score free-agents-sheet'+(market?' weekly-market':'')+'"><header><h2>'+title+'</h2><div class="contract-filters"><select id="agent-position" aria-label="Filter by position">'+options+'</select>'+termPicker()+'</div></header>'+capSummary(GAME_CAP-space)+teamNeedsMarkup(teamRoster)+
  (market?'<p class="market-offers" role="status">'+pendingOffers.length+'/'+FREE_AGENCY_PITCHES+' offers · '+
   escapeRoster(rosterStatus||dollars(space-pendingPayroll)+' cap after offers · '+activePlayers+'/'+PRO_ROSTER_LIMIT+' rostered')+'</p>':'')+
  '<div class="sub-tables"><section aria-label="Available players"><table><thead><tr><th>Player</th><th>Pos</th>'+overallHeader+'<th aria-label="Estimated annual salary">Est. salary</th><th>Move</th></tr></thead><tbody>'+
  (rows||'<tr><td colspan="5">No available players at this position</td></tr>')+'</tbody></table></section></div>'+
  '<footer class="agent-footer">'+(market?'':'<p class="roster-note" role="status">'+escapeRoster(rosterStatus||(season.offseason==='postdraft'&&!canStartNextSeason()?(rosterLimitMessage(teamRoster)+' '):'')+players.length+' available · '+activePlayers+'/'+PRO_ROSTER_LIMIT+' active')+'</p>')+
  (summary?'<button type="button" class="quiet" data-market-results>Last Results</button>':'')+
  '<div class="sub-pages"><button class="quiet" type="button" data-roster-page="-1"'+(!rosterPage?' disabled':'')+'>Previous</button><span>'+(rosterPage+1)+' / '+pages+'</span><button class="quiet" type="button" data-roster-page="1"'+(rosterPage===pages-1?' disabled':'')+'>Next</button></div>'+
  (season.finished?'<button class="quiet" data-action="offseason-gameday">Game Day</button>':'')+'</footer></article>';
}
async function makeRosterMove(index){
 const signing=view==='free-agents';
 if(!signing&&(view!=='profile'||selectedProfile?.club!==season.club||selectedProfile?.hall))return;
 const players=roster(season.club),pool=freeAgentPool();
 const player=(signing?pool:players)[index];
 if(!player)return;
 if(signing&&(!offersOpen()||season.offseason==='market'))return;
 ensureContracts();
 const nextRoster=players.filter((_,i)=>i!==index);
 if(!signing&&lineup(season.club,nextRoster).some(row=>!row)){
  rosterStatus='Keep at least 3 attack, 3 midfield, 3 defense and 1 goalie.';
  render();return;
 }
 if(!signing&&!(await GameMenus.ask('Cut '+player[1]+' and return '+dollars(salary(player))+' to cap space?','Cut player')))return;
 if(signing){
  if(!signFreeAgent(player[3],contractPrice(player),contractTerm))return;
 }else{
  season.personnel={...season.personnel,roster:nextRoster,pool:[...pool,player]};
  delete season.contracts[player[3]];
  if(player[3]===season.injuredReserve)delete season.injuredReserve;
  recordRosterMove({kind:'cut',club:season.club,player:rosterMovePlayer(player),user:true});
 }
 const saved=Franchise.save(activeSlot,season);
 rosterStatus=(signing?'Signed ':'Cut ')+player[1]+(signing?' · '+contractTerm+' yr':'')+(saved?'.':' · Browser storage unavailable.');
 if(!signing){view='roster';rosterMode='box';selectedProfile=null;}
 render();
}
function enterFranchise(slot){
 const saved=Franchise.load(slot);
 if(!saved)return;
 activeSlot=slot;
 freeAgentPosition='';freeAgentOverallDescending=true;
 tradeDraft=null;resetTradeBlock();cpuNewsPage=0;inboxPage=0;inboxSelected=null;inboxReturn='gameday';
 lineupDraft=null;
 hallPage=0;selectedProfile=null;
 rosterPage=0;starterRosterPage=0;rosterPosition='';rosterMode='box';rosterStatus='';leaderCategory='goals';leaderPage=0;awardPage=0;awardYear=0;historyView='recap';historyBracketState=null;historyStandingsPage=0;historyStandingsConference='';
 historyScheduleTeam=null;historySchedulePage=0;scheduleClub=null;
 season=saved;
 standingsPage=0;franchiseStandingsConference='';
 coachCareer();
 L=franchiseLeagueForSave(saved);
 franchiseStandingsDivision=L.division;
 allStarPage=0;allStarSide=L.team(season.club).conference==='West'?1:0;
 L.repairSchedule?.(season);
 resetCollegeWorld();
 contractTerm=1;
 if(!L.college)ensureContracts();
 hireExpansionCoaches();
 if(season.foundingDraft){
  season.foundingDraft.protection??=expansionProtection();
  expansionPage=0;expansionPosition='';foundingDraftView='board';
 }
 developCpuPlayers();
 reviewCoachingOffseason();
 syncLeaderGames();
 ensureAllStarEvent();
 Franchise.save(activeSlot,season,{played:true});
 migrateTrainingPoints();
 view='gameday';
 leagueView='schedule';
 scheduleType=inPostseason(season)?'playoffs':'regular';
 schedulePage=scheduleType==='regular'?Math.floor(season.week/Math.min(GAMES_PER_PAGE,careerLeaguePageSize())):0;
 $('front-office').hidden=true;
 $('franchise-back').hidden=true;
 $('office').hidden=false;
 $('lobby-help').hidden=false;
 $('return-menu').hidden=false;
 render();
}
$('franchise-inbox').onclick=()=>{
 if(activeSlot===null||!season||L.college||view==='inbox')return;
 inboxReturn=view;inboxPage=0;inboxSelected=null;view='inbox';render();
 GameMenus.focus($('desk').querySelector('[data-inbox-message],[data-inbox-back]'));
};
$('return-menu').onclick=()=>{
 activeSlot=null;
 season=null;
 $('season-label').textContent='FRANCHISE';
 FranchiseMenu.show('home');
};
function seasonRecord(club){
 const record=L.standings(season,L.team(club).conference).find(row=>row.id===club);
 return (record?.w??0)+'–'+(record?.l??0);
}
function featuredPlayer(club){
 return [...roster(club)].sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]))[0];
}
function matchupIdentity(crest,{rank='',name,record,rating,style=null}){
 return crest+'<span class="matchup-copy"><span class="matchup-name">'+rank+'<strong title="'+escapeRoster(name)+'">'+escapeRoster(name)+'</strong></span>'+
  '<span class="matchup-meta"><small aria-label="Regular-season record">'+record+'</small>'+
  (rating===undefined?'':'<small class="matchup-team-rating">'+rating+' OVR</small>')+'</span>'+(style===null?'':'<span class="matchup-style-slot">'+style+'</span>')+'</span>';
}
function matchupTeam(club){
 const team=L.team(club),player=featuredPlayer(club),teamRating=franchiseTeamRating(club);
 const feature=player?'<button type="button" class="matchup-player" data-player-profile="'+escapeRoster(player[3])+'" data-profile-club="'+club+'">'+
  '<img alt="" src="'+playerPortrait(player,club)+'"><span class="matchup-player-info"><small>Top player</small><strong>'+escapeRoster(player[1])+'</strong></span>'+
  '<span class="matchup-rating"><b>'+overall(player)+'</b><small>OVR</small></span></button>':'';
 return '<section class="matchup-team" aria-label="'+L.full(club)+'" style="'+teamMatchupColors(team)+'">'+
  clubProfileButton(club,matchupIdentity(mark(club),{
   rank:L.college?collegeRankBadge(L,season,club):'<span class="college-rank">'+teamRankLabel(teamRankings(season,L).find(rank=>rank.id===club))+'</span>',
   name:team.name,record:seasonRecord(club),rating:teamRating,style:clubStyleMarkup(club)
  }),'matchup-identity club-profile-link')+feature+'</section>';
}
function render(){
 if(!season)return;
 if(season.foundingDraft)view='expansion';
 if(view!=='sim-result'){
  if(season.awardsCeremony)view='award-ceremony';
  else if(season.championshipCeremony)view='championship-ceremony';
 }
 $('office').dataset.view=view;
 $('lobby-help').hidden=Boolean(season.foundingDraft)||view==='award-ceremony'||view==='championship-ceremony';
 $('lobby-help').setAttribute('aria-pressed',String(view==='help'));
 const fixture=season.awardsCeremony?null:L.nextFixture(season);
 const starEvent=!L.college&&allStarEvent();
 const allStarBreak=starEvent&&!starEvent.result&&!season.finished;
 const idlePlayoffs=!fixture&&!season.finished&&!season.awardsCeremony&&inPostseason(season);
 const club=L.team(season.club),art=$('clubhouse-art');
 applyTeamTheme(club);
 updateInboxBadge();
 if(art.dataset.team!==club.id){
  art.dataset.team=club.id;
  art.style.setProperty('--club-color',club.color);
  art.style.setProperty('--club-accent',club.accent);
  art.innerHTML=mark(club.id);
 }
 const coachButton=$('coach-profile-button');
 coachButton.textContent=season.coach||'Coach';
 coachButton.setAttribute('aria-label',(season.coach||'Coach')+' profile and contract');
 $('clubhouse-record').textContent=seasonRecord(club.id);
 $('clubhouse-morale').innerHTML=moraleBadge(teamMorale());
 $('phase').textContent='SLOT '+(activeSlot+1)+(L.division?' · '+L.divisionLabel.toUpperCase():'')+' · '+(season.foundingDraft?'EXPANSION DRAFT':season.finished?'SEASON COMPLETE':allStarBreak?'ALL-STAR BREAK':!inPostseason(season)?'REGULAR SEASON':'PLAYOFFS');
 $('headline').innerHTML=clubProfileButton(club.id,escapeRoster(L.full(club.id)),'club-profile-link clubhouse-team-link');
 $('summary').textContent=season.finished?L.full(season.champion)+' won the championship.':allStarBreak?'East vs West · After Week '+ALL_STAR_WEEK:fixture?fixture.label+'  ·  vs '+L.full(fixture.opponent):idlePlayoffs?L.playoffRoundLabel(season)+' · '+playoffIdleStatus():'Regular season complete';
 $('season-label').textContent=pendingCeremonyLabel()||(inPostseason(season)&&!season.finished?'PLAYOFFS':'SEASON '+String(season.year||1).padStart(2,'0'));
 const currentView=view==='profile'?selectedProfile?.from:view;
 const selectedView=['club-profile','relocation'].includes(currentView)?clubProfile?.from:currentView;
 const topView=['hall-of-fame','coach-rankings'].includes(selectedView)?'awards':Object.hasOwn(leagueSections,selectedView)?'league':
  ['offseason','retirement','draft','expansion','league-settings','inbox','all-star','settings','rivalries','club-ratings','jerseys','coach','coach-jobs','coach-moves','sim-result','preparation','press-conference','team-drills','weekly-drills'].includes(selectedView)?'gameday':selectedView==='training'?'roster':selectedView==='pro-hall'?'awards':selectedView;
 $('office').querySelectorAll('.tabs button[data-view]').forEach(b=>{
  b.setAttribute('aria-pressed',String(b.dataset.view===topView));
  b.hidden=Boolean(season.foundingDraft)&&b.dataset.view!=='gameday'||b.dataset.view==='free-agents'&&L.college;
  if(b.dataset.view==='scouting')b.textContent=L.college?'Recruiting':'Scouting';
 });
 if(view==='gameday'){
  if(allStarBreak)renderAllStar(starEvent,true);
  else if(season.finished){
   const step=offseasonGameDayStep();
   $('desk').innerHTML='<article class="card gameday-card gameday-summary"><header class="matchup-header"><h2>'+step.title+'</h2>'+rivalryButton(season,null)+'</header><div class="matchup-content"><section class="gameday-result">'+mark(season.champion)+'<div class="gameday-result-copy"><h3>'+escapeRoster(L.full(season.champion))+'</h3><p>Champions · Your regular-season record '+seasonRecord(season.club)+'</p>'+(step.note?'<p>'+escapeRoster(step.note)+'</p>':'')+'</div></section>'+gameDayNews(season,L,null)+'</div><footer class="matchup-actions offseason-actions"><div class="offseason-utilities">'+
    (['market','draft-week'].includes(season.offseason)&&!L.college?'<button class="quiet" data-action="offseason">Free Agency</button>':'')+
    (step.action!=='expansion-draft'&&(expansionCandidates().length||offseasonExpansionDrafts().length)?'<button class="quiet" data-action="expansion-draft">'+(pendingExpansion()?'Continue expansion':'Expansion drafts')+'</button>':'')+(canSetNextPlayoffTeams()?'<button class="quiet" data-action="upcoming-league-settings">League Settings</button>':'')+'<button class="quiet" data-action="coach-moves">Coaching moves</button><button class="quiet" data-action="team-practice">Practice</button><button class="quiet" data-action="match-settings">Settings</button>'+
    '</div><button type="button" class="primary offseason-next" aria-label="Next step, '+escapeRoster(step.label)+'" data-action="'+step.action+'"'+(step.disabled?' disabled':'')+'><small>Next Step</small><span>'+step.label+' <b aria-hidden="true">›</b></span></button></footer></article>';
  }else if(idlePlayoffs){
   renderIdlePlayoffDay();
  }else{
   const playoffs=inPostseason(season);
   $('desk').innerHTML='<article class="card gameday-card gameday-matchup'+(playoffs?' gameday-playoffs':'')+'">'+
    '<header class="matchup-header"><h2>Game Day</h2><span class="matchup-label">'+escapeRoster(fixture.label)+'</span>'+rivalryButton(season,fixture)+(playoffs?'<button type="button" class="quiet gameday-bracket-link" data-action="gameday-bracket">Playoff Bracket</button>':'')+'</header>'+
    '<div class="matchup-content">'+(playoffs?'<section class="gameday-bracket" aria-labelledby="gameday-bracket-title"><h3 id="gameday-bracket-title">Playoff Bracket</h3>'+renderPlayoffBracket({gameDay:true})+'</section>':'')+
    '<div class="fixture matchup-board">'+matchupTeam(season.club)+'<span class="matchup-vs">VS</span>'+matchupTeam(fixture.opponent)+'</div>'+gameDayPreparation(fixture)+
    gameDayNews(season,L,fixture)+'</div><footer class="matchup-actions"><button class="quiet" type="button" data-action="match-settings">Settings</button>'+(season.injuryNews?.length?'<button class="quiet injury-news" type="button" data-action="injury-report">Injury Report</button>':'')+'<button class="quiet" type="button" data-action="team-practice">Practice</button><button class="quiet" type="button" data-action="simulate">Sim game</button><button class="primary" data-action="play">Play game</button></footer></article>';
  }
  if(!Franchise.available()){const warning=document.createElement('p');warning.className='franchise-warning';warning.textContent='Browser storage unavailable. Progress may be lost when you close the game.';$('desk').append(warning);}
 }else if(view==='all-star'){
  renderAllStar(allStarEvent(allStarYear));
 }else if(view==='stories'){
  $('desk').innerHTML=storiesMarkup(season,L,fixture);
 }else if(view==='rivalries'){
  $('desk').innerHTML=renderRivalries(season,L);
 }else if(view==='team-drills'||view==='weekly-drills'){
  renderTeamDrills(view==='weekly-drills');
 }else if(view==='preparation'){
  renderPreparation(fixture);
 }else if(view==='press-conference'){
  renderPressConference(fixture);
 }else if(view==='sim-result'){
  renderSimResult();
 }else if(view==='award-ceremony'){
  renderAwardCeremony();
 }else if(view==='championship-ceremony'){
  renderChampionshipCeremony();
 }else if(view==='club-profile'){
  renderClubProfile();
 }else if(view==='relocation'){
  renderRelocation();
 }else if(view==='coach-moves'){
  renderCoachingMoves();
 }else if(view==='coach'||view==='coach-jobs'){
  if(view==='coach-jobs'&&coachContractExpired())renderCoachJobs();else renderCoachProfile();
 }else if(view==='jerseys'){
  $('desk').innerHTML=renderJerseyEditor(true);paintJerseyPreview($('desk'));
 }else if(view==='club-ratings'){
  $('desk').innerHTML=clubRatingsMarkup(true);
 }else if(view==='settings'){
  $('desk').innerHTML='<section class="card franchise-settings"><header><h2>Settings</h2><div><button class="quiet" data-action="jersey-editor">Edit jerseys</button> <button class="quiet" data-action="club-ratings">Coaches &amp; Ratings</button> <button class="quiet" type="button" data-action="settings-back">Game Day</button></div></header>'+
   matchSettingsMarkup(false)+'</section>';
 }else if(view==='scouting'||view==='draft'){
  if(L.college||view==='scouting')renderScoutingBoard();else renderDraft();
 }else if(view==='expansion'){
  renderExpansionDraft();
 }else if(view==='inbox'){
  renderFranchiseInbox();
 }else if(view==='league-settings'){
  renderUpcomingLeagueSettings();
 }else if(view==='retirement'){
  renderRetirements();
 }else if(view==='pro-hall'){
  renderProHall();
 }else if(view==='offseason'){
  renderOffseason();
 }else if(view==='schedule'){
  const showingPlayoffs=scheduleType==='playoffs';
  const heading=showingPlayoffs?'Playoffs':'Team Schedules';
  const header='<div class="lobby-card-header"><h2>'+heading+'</h2><div class="schedule-mode"><button class="quiet" data-schedule="regular" aria-pressed="'+!showingPlayoffs+'">Season</button><button class="quiet" data-schedule="playoffs" aria-pressed="'+showingPlayoffs+'">Playoffs</button></div></div>';
  if(showingPlayoffs){
   $('desk').innerHTML='<article class="card schedule-card playoff-card">'+header+renderPlayoffBracket({showRecords:true})+'</article>';
  }else{
   const markup=teamScheduleMarkup(currentScheduleSource(season,L),{
    team:scheduleClub,page:schedulePage,perPage:Math.min(GAMES_PER_PAGE,careerLeaguePageSize()),id:'schedule-club',profile:true,allStar:allStarEvent(),
    pager:(page,pages)=>{schedulePage=page;return pages>1?legacyPager('page',page,pages):'';}
   });
   $('desk').innerHTML='<article class="card schedule-card">'+header+markup+'</article>';
  }
 }else if(view==='hall-of-fame'){
  renderPlayerHall();
 }else if(view==='awards'){
  renderAwards();
 }else if(view==='coach-rankings'){
  renderCoachRankings();
 }else if(view==='leaders'){
  renderLeaders();
 }else if(view==='transactions'&&!L.college){
  $('desk').innerHTML=cpuTransactionMarkup(season,L);
 }else if(view==='college-world'){
  renderCollegeWorld();
 }else if(view==='rankings'){
  $('desk').innerHTML='<article class="card schedule-card">'+(L.division?renderCollegeRankings(season,L):proRankingsMarkup(season,L,true))+'</article>';
 }else if(view==='standings'&&L.college){
  const division=franchiseStandingsDivision??L.division,league=NCAA_DIVISIONS[division];
  const results=linkedCollegeSeason(division);
  const all=league.standings(results),teams=collegeStandingsRows(all,franchiseStandingsConference);
  const pageSize=collegeStandingsPageSize(5);
  standingsPage=clamp(standingsPage,0,Math.max(0,Math.ceil(teams.length/pageSize)-1));
  const nav=careerHubChoices(collegeDivisionShort,division,'data-franchise-standings-division');
  const school=team=>{
   const label=careerClubLabel(league,team.id,true,results);
   return league===L?clubProfileButton(team.id,label):label;
  };
  $('desk').innerHTML='<article class="card schedule-card college-standings"><header class="lobby-card-header"><h2>'+league.divisionLabel+
   ' standings</h2><div class="college-conference-tools"><nav class="career-hub-nav college-standings-tabs" aria-label="Standings divisions">'+nav+'</nav>'+
   collegeConferencePicker(all,franchiseStandingsConference,'franchise-conference')+'</div></header>'+
   collegeStandingsTable(results,league,standingsPage,pageSize,school,teams)+programPager(standingsPage,teams.length,'data-standings-page',pageSize)+'</article>';
 }else if(view==='standings'){
  $('desk').innerHTML='<div class="grid">'+(L.college?['Division I']:['East','West']).map(conf=>'<article class="card"><h2>'+conf+'</h2><table class="rows"><thead><tr><th>Club</th><th>Record</th><th>Diff</th></tr></thead><tbody>'+L.standings(season,conf).map(r=>'<tr class="'+(r.id===(season.club)?'mine':'')+'"><td>'+clubProfileButton(r.id,mark(r.id)+escapeRoster(r.relocation?L.full(r.id):r.name))+'</td><td>'+r.w+'–'+r.l+'</td><td>'+String(r.pf-r.pa)+'</td></tr>').join('')+'</tbody></table></article>').join('')+'</div>';
 }else if(view==='roster'||view==='free-agents'){
  renderRoster();
 }else if(view==='profile'){
  renderPlayerProfile();
 }else if(view==='help'){
  $('desk').innerHTML=L.college?guide.replace(' Gold arc shots count double.',''):guide;
 }else if(view==='training'){
  renderTraining();
 }
 if(Object.hasOwn(leagueSections,view)){
  const panel=$('desk');
  const nav=Object.entries(leagueSections).filter(([id])=>id!=='transactions'||!L.college).map(([id,label])=>
   '<button type="button" class="quiet" data-league-view="'+id+'" aria-pressed="'+(id===view)+'">'+label+'</button>').join('');
  panel.innerHTML='<section class="league-hub" aria-label="League"><nav aria-label="League views">'+nav+'</nav><div class="league-content">'+panel.innerHTML+'</div></section>';
 }
}
document.querySelector('.tabs').addEventListener('click',event=>{
 const b=event.target.closest('button[data-view]');
 if(b){
  view=b.dataset.view==='league'?leagueView:b.dataset.view;
  if(view==='roster'||view==='free-agents'){rosterPage=0;starterRosterPage=0;rosterMode='box';rosterStatus='';}
  if(view==='scouting'){draftPage=0;draftNotice='';}
  render();
 }
});
$('headline').onclick=event=>{
 const button=event.target.closest('[data-club-profile]');
 if(button&&!season.foundingDraft&&!season.awardsCeremony&&!season.championshipCeremony)openClubProfile(button.dataset.clubProfile);
};
$('coach-profile-button').onclick=()=>{coachHistoryPage=0;view='coach';render();};
$('lobby-help').onclick=()=>{view=view==='help'?'gameday':'help';render();};
$('desk').addEventListener('input',event=>{
 if(view==='jerseys'&&handleJerseySetting(event,$('desk'),render))return;
 if(event.target.dataset.matchSetting)saveMatchSetting(event.target);
});
$('desk').addEventListener('submit',event=>{
 if(view!=='club-ratings'||!event.target.matches('[data-club-ratings-form]'))return;
 event.preventDefault();
 const message=saveClubRatings(event.target,event.submitter?.value==='reset');
 render();$('desk').querySelector('[role="status"]').textContent=message;
});
 $('desk').addEventListener('change',event=>{
 if(event.target.hasAttribute('data-scout-position')){
  const screen=scoutingScreen();screen.position=event.target.value;screen.page=0;
  renderScoutingBoard();GameMenus.focus($('desk').querySelector('[data-scout-position]'));return;
 }
 if(view==='club-ratings'&&event.target.hasAttribute('data-club-rating-team')){
  openClubRatings(event.target.value);render();GameMenus.focus($('club-rating-team'));return;
 }
 if(view==='jerseys'&&handleJerseySetting(event,$('desk'),render))return;
 if(event.target.dataset.matchSetting){saveMatchSetting(event.target);return;}
 if(event.target.dataset.lineupSlot!==undefined&&rosterMode==='edit'){
  changeLineupSlot(Number(event.target.dataset.lineupSlot),event.target.value);return;
 }
 if(event.target.id==='contract-term'){
  const term=Number(event.target.value);
  if(CONTRACT_TERMS.includes(term))contractTerm=term;
  render();GameMenus.focus($('contract-term'));return;
 }
 if(event.target.hasAttribute('data-college-world-year')){
  collegeWorldView.year=Number(event.target.value);collegeWorldView.page=0;render();
  GameMenus.focus($('desk').querySelector('[data-college-world-year]'));return;
 }
 if(event.target.id==='franchise-conference'){
  franchiseStandingsConference=event.target.value;standingsPage=0;render();GameMenus.focus($('franchise-conference'));return;
 }
 if(event.target.id==='history-conference'){
  historyStandingsConference=event.target.value;historyStandingsPage=0;renderAwards();GameMenus.focus($('history-conference'));return;
 }
 if(event.target.id==='schedule-club'){
  scheduleClub=event.target.value;schedulePage=0;render();GameMenus.focus($('schedule-club'));return;
 }
 if(event.target.id==='history-schedule-team'){
  historyScheduleTeam=event.target.value;historySchedulePage=0;renderAwards();GameMenus.focus($('history-schedule-team'));return;
 }
 if(event.target.id==='award-year'){awardYear=Number(event.target.value);awardPage=0;historySchedulePage=0;historyStandingsPage=0;historyStandingsConference='';renderAwards();GameMenus.focus($('award-year'));return;}
 if(event.target.id==='agent-position'){
  freeAgentPosition=event.target.value;rosterPage=0;rosterStatus='';renderRoster();GameMenus.focus($('agent-position'));return;
 }
 if(event.target.hasAttribute('data-trade-filter')){
  const side=event.target.dataset.tradeFilter;
  tradeDraft.positions[side]=event.target.value;tradeDraft.pages[side]=0;renderTrade();
  GameMenus.focus($('desk').querySelector('[data-trade-filter]'));return;
 }
 if(event.target.matches('[data-trade-team]')){
  setTradePartner(event.target.value);
  renderTrade();GameMenus.focus($('desk').querySelector('[data-trade-team]'));return;
 }
});
$('desk').addEventListener('click',event=>{
 if(view==='jerseys'&&handleJerseySetting(event,$('desk'),render))return;
 const button=event.target.closest('button');
 if(!button)return;
 if(handleInbox(button)||handleAllStar(button))return;
 if(view==='award-ceremony'){handleAwardCeremony(button);return;}
 if(view==='championship-ceremony'){
  if(button.hasAttribute('data-championship-finish'))dismissChampionshipCeremony();
  return;
 }
 if(button.dataset.action==='open-stories'||button.dataset.action==='stories-back'){
  view=button.dataset.action==='open-stories'?'stories':'gameday';
  render();GameMenus.focus($('desk').querySelector(view==='stories'?'[data-action="stories-back"]':'[data-action="open-stories"]'));return;
 }
 if(view==='stories'&&button.dataset.storyFilter){
  filterStories(season,button.dataset.storyFilter);render();
  GameMenus.focus($('desk').querySelector('[data-story-filter][aria-pressed=true]'));return;
 }
 if(view==='stories'&&button.dataset.storyStep){
  storiesPages.set(season,(storiesPages.get(season)??0)+Number(button.dataset.storyStep));render();
  GameMenus.focus($('desk').querySelector('[data-story-step="'+button.dataset.storyStep+'"]:not(:disabled),[data-story-step]:not(:disabled)'));return;
 }
 if(view==='awards'&&button.dataset.historyStandingsPage){
  historyStandingsPage+=Number(button.dataset.historyStandingsPage);renderAwards();
  const pages=$('desk').querySelectorAll('[data-history-standings-page]:not(:disabled)');
  GameMenus.focus([...pages].find(page=>page.dataset.historyStandingsPage===button.dataset.historyStandingsPage)??pages[0]);return;
 }
 if(view==='awards'&&button.dataset.historySchedulePage){
  historySchedulePage+=Number(button.dataset.historySchedulePage);renderAwards();
  const buttons=[...$('desk').querySelectorAll('[data-history-schedule-page]:not(:disabled)')];
  GameMenus.focus(buttons.find(item=>item.dataset.historySchedulePage===button.dataset.historySchedulePage)??buttons[0]);return;
 }
 if(view==='awards'&&['bracket','recap','standings','schedule'].includes(button.dataset.historyView)){
  historyView=button.dataset.historyView;renderAwards();
  GameMenus.focus($('desk').querySelector('[data-history-view][aria-pressed="true"]'));return;
 }
 if(button.dataset.ncaaBracket){
  const bracketState=view==='awards'?historyBracketState:season;
  if(bracketState?.collegeCalendar){adjustCollegeBracket(button,bracketState);render();return;}
 }
 if(view==='rivalries'&&button.dataset.rivalryRecord){
  editRivalryPlayoffRecord(season,L,button.dataset.rivalryRecord,()=>Franchise.save(activeSlot,season),render);
  return;
 }
 if(handleScouting(button)||handlePreparation(button))return;
 if(handleInjuryReport(button))return;
 if(handleProLegacies(button)||handlePlayerHall(button))return;
 if(view==='profile'&&handlePlayerEdit(button))return;
 if(handleTradeBlock(button)||handleCoachRankings(button)||handleCollegeWorld(button))return;
 if(handleClubRelocation(button))return;
 if(button.dataset.clubProfile){openClubProfile(button.dataset.clubProfile);return;}
 if(view==='club-profile'&&button.hasAttribute('data-club-back')){
  view=clubProfile.from;clubProfile=null;render();return;
 }
 if(view==='club-profile'&&button.hasAttribute('data-club-position')){
  clubProfile.position=button.dataset.clubPosition;clubProfile.page=0;renderClubProfile();
  GameMenus.focus($('desk').querySelector('[data-club-position][aria-pressed="true"]'));
  return;
 }
 if(view==='roster'&&rosterMode==='box'&&button.hasAttribute('data-roster-position')){
  rosterPosition=button.dataset.rosterPosition;rosterPage=0;starterRosterPage=0;renderRoster();
  GameMenus.focus($('desk').querySelector('[data-roster-position][aria-pressed="true"]'));
  return;
 }
 if(view==='club-profile'&&button.dataset.clubPage){
  clubProfile.page+=Number(button.dataset.clubPage);renderClubProfile();
  $('desk').querySelector('[data-club-page="'+button.dataset.clubPage+'"]:not(:disabled)')?.focus({preventScroll:true});
  return;
 }
 if(button.dataset.collegeRanks&&L.division){adjustCollegeRankView(button,season);render();return;}
 if(button.dataset.cpuNewsPage&&view==='transactions'){
  cpuNewsPage+=Number(button.dataset.cpuNewsPage);render();return;
 }
 if(button.dataset.leagueView&&Object.hasOwn(leagueSections,button.dataset.leagueView)){
  view=leagueView=button.dataset.leagueView;render();
  $('desk').querySelector('[data-league-view][aria-pressed="true"]')?.focus();return;
 }
 if(button.dataset.clubSchedule&&view==='club-profile'){
  view=leagueView='schedule';scheduleType='regular';scheduleClub=button.dataset.clubSchedule;schedulePage=0;
  render();GameMenus.focus($('schedule-club'));return;
 }
 if(button.dataset.page){schedulePage+=Number(button.dataset.page);render();return;}
 if(button.dataset.schedule){scheduleType=button.dataset.schedule;schedulePage=0;render();return;}
 if(button.dataset.tradeAssets){
  const side=button.dataset.tradePackage;
  tradeDraft.assets[side]=button.dataset.tradeAssets;tradeDraft.pages[side]=0;renderTrade();return;
 }
 if(button.hasAttribute('data-trade-browse')){browseTradeAssets(button.dataset.tradeBrowse);return;}
 if(button.hasAttribute('data-trade-cash')){chooseTradeCash();return;}
 if(button.hasAttribute('data-trade-from-profile')){addProfilePlayerToTrade();return;}
 if(button.hasAttribute('data-trade-pick')){pickTradePlayer(button);return;}
 if(button.hasAttribute('data-trade-page')){pageTradePlayers(button);return;}
 if(button.hasAttribute('data-submit-trade')){submitTrade();return;}
 if(button.dataset.agentPitch){openFreeAgencyPitch(button.dataset.agentPitch);return;}
 if(button.hasAttribute('data-market-results')){
  GameMenus.choose(season.freeAgency.summary,[{label:'Done',value:null}],()=>{});return;
 }
 if(button.dataset.move!==undefined){makeRosterMove(Number(button.dataset.move));return;}
 if(button.hasAttribute('data-auto-upgrade')){autoUpgradeRoster();return;}
 if(button.dataset.lineupAction){
  if(button.dataset.lineupAction==='best')startBestLineup();
  if(button.dataset.lineupAction==='edit')openLineupEditor();
  if(button.dataset.lineupAction==='confirm')saveStartingLineup(lineupDraft.slice(0,roles.length),'Starting lineup saved.',lineupDraft[FACEOFF_LINEUP_SLOT]);
  if(button.dataset.lineupAction==='cancel'){lineupDraft=null;rosterMode='box';renderRoster();}
  return;
 }
 if(button.dataset.nextPlayoffTeams){setNextPlayoffTeamCount(Number(button.dataset.nextPlayoffTeams));return;}
 if(button.dataset.draftStage){advanceDraftBroadcast(button.dataset.draftStage);return;}
 if(button.dataset.draftView){draftView=button.dataset.draftView;draftPage=0;renderDraft();return;}
 if(button.dataset.draftRound){draftResultsRound=Number(button.dataset.draftRound);draftPage=0;renderDraft();return;}
 if(button.dataset.draftPage){draftPage+=Number(button.dataset.draftPage);renderDraft();return;}
 if(button.dataset.draftPick!==undefined){makeRookiePick(button.dataset.draftPick);return;}
 if(button.dataset.renew){renewContract(button.dataset.renew);return;}
 if(button.dataset.expiringPage){expiringPage+=Number(button.dataset.expiringPage);renderOffseason();return;}
 if(button.dataset.awardPage){
  awardPage+=Number(button.dataset.awardPage);renderAwards();
  GameMenus.focus($('desk').querySelector('[data-award-page="'+button.dataset.awardPage+'"]:not(:disabled)')||$('desk').querySelector('[data-award-page]:not(:disabled)'));
  return;
 }
 if(button.dataset.leaderStat){
  leaderCategory=button.dataset.leaderStat;leaderPage=0;render();return;
 }
 if(button.dataset.leaderPage){
  leaderPage+=Number(button.dataset.leaderPage);render();return;
 }
 if(button.dataset.awardProfile){
  const id=button.dataset.awardProfile;
  const isFree=freeAgentPool().some(row=>row[3]===id);
  const currentClub=L.teams.find(team=>roster(team.id).some(row=>row[3]===id))?.id;
  openPlayerProfile(id,isFree?null:currentClub||button.dataset.awardTeam,true);return;
 }
 if(button.dataset.profileTab){
  selectedProfile.tab=button.dataset.profileTab;selectedProfile.awardPage=0;renderPlayerProfile();
  GameMenus.focus($('desk').querySelector('[data-profile-tab][aria-pressed="true"]'));return;
 }
 if(button.dataset.profileAwardPage){
  selectedProfile.awardPage+=Number(button.dataset.profileAwardPage);renderPlayerProfile();return;
 }
 if(button.id==='profile-back'){
  view=selectedProfile.from;selectedProfile=null;rosterStatus='';render();return;
 }
 if(button.id==='training-back'){view='profile';render();return;}
 if(button.hasAttribute('data-profile-training')){
  if(selectedProfile?.club===season.club){trainingNotice='';view='training';render();}
  return;
 }
 if(button.dataset.trainSkill){spendPlayerXP(button.dataset.trainSkill);return;}
 if(button.dataset.playerProfile){
  openPlayerProfile(button.dataset.playerProfile,button.dataset.profileClub||null);return;
 }
 if(button.hasAttribute('data-cut-player')){
  makeRosterMove(roster(season.club).findIndex(row=>row[3]===selectedProfile?.player[3]));return;
 }
 if(button.dataset.roster){
  rosterStatus='';rosterPage=0;
  view=button.dataset.roster==='watch'?'free-agents':'roster';
  rosterMode=button.dataset.roster;
  render();return;
 }
 if(view==='free-agents'&&button.hasAttribute('data-agent-overall-sort')){
  freeAgentOverallDescending=!freeAgentOverallDescending;rosterPage=0;renderRoster();
  GameMenus.focus($('desk').querySelector('[data-agent-overall-sort]'));return;
 }
 if(button.dataset.starterRosterPage){starterRosterPage+=Number(button.dataset.starterRosterPage);renderRoster();focusRosterPager('data-starter-roster-page',button.dataset.starterRosterPage);return;}
 if(button.dataset.rosterPage){rosterPage+=Number(button.dataset.rosterPage);renderRoster();focusRosterPager('data-roster-page',button.dataset.rosterPage);return;}
 if(view==='standings'&&L.college&&Object.hasOwn(NCAA_DIVISIONS,button.dataset.franchiseStandingsDivision)){
  franchiseStandingsDivision=button.dataset.franchiseStandingsDivision;franchiseStandingsConference='';standingsPage=0;render();
  $('desk').querySelector('[data-franchise-standings-division][aria-pressed=true]')?.focus({preventScroll:true});return;
 }
 if(button.dataset.standingsPage){standingsPage+=Number(button.dataset.standingsPage);render();return;}
 if(button.dataset.coachingMovesPage){coachingMovesPage+=Number(button.dataset.coachingMovesPage);renderCoachingMoves();return;}
 if(button.dataset.coachHistory){coachHistoryPage+=Number(button.dataset.coachHistory);renderCoachProfile();return;}
 if(button.dataset.coachPage){coachJobPage+=Number(button.dataset.coachPage);render();return;}
 if(button.dataset.coachLeague){coachJobLeague=button.dataset.coachLeague;coachJobPage=0;render();return;}
 if(button.dataset.coachClub){signCoachContract(button.dataset.coachClub);return;}
 if(view==='expansion'&&button.dataset.expansionRandom){
  const candidate=randomExpansionTeam(expansionCandidates(),button.dataset.expansionRandom);
  if(candidate)beginExpansion(candidate.id);
  return;
 }
 if(view==='expansion'&&button.dataset.expansionResults){
  expansionResults=button.dataset.expansionResults;expansionPage=0;renderExpansionDraft();return;
 }
 if(button.dataset.expansionClub){expansionPage=0;beginExpansion(button.dataset.expansionClub);return;}
 if(view==='expansion'&&season.foundingDraft&&['board','picks'].includes(button.dataset.foundingDraftView)){
  foundingDraftView=button.dataset.foundingDraftView;expansionPage=0;renderExpansionDraft();return;
 }
 if(button.hasAttribute('data-expansion-position')){expansionPosition=button.dataset.expansionPosition;expansionPage=0;renderExpansionDraft();return;}
 if(button.dataset.expansionPick){updateFoundingDraft('expansion-select',button.dataset.expansionPick);return;}
 if(button.dataset.expansionProtect){editExpansionProtection(button.dataset.expansionProtect);return;}
 if(button.dataset.expansionPage){expansionPage+=Number(button.dataset.expansionPage);renderExpansionDraft();return;}
 const action=button.dataset.action;
 if(season.foundingDraft&&['expansion-fill','expansion-undo','expansion-finish'].includes(action)){updateFoundingDraft(action);return;}
 if(action==='expansion-cancel'){cancelExpansion();return;}
 if(action==='expansion-auto'){editExpansionProtection();return;}
 if(action==='expansion-confirm'){finalizeExpansionDraft();return;}
 if((action==='expansion-draft'&&(expansionCandidates().length||offseasonExpansionDrafts().length))||
  (['coach-jobs','enter-draft','next-season'].includes(action)&&pendingExpansion())){
  view='expansion';expansionPage=0;expansionResults=offseasonExpansionDrafts().at(-1)?.club??null;render();return;
 }
 if(action==='expansion-another'){expansionResults=null;expansionPage=0;renderExpansionDraft();return;}
 if(action==='expansion-back'){view='gameday';render();return;}
 if(action==='coach-back'||action==='coach-profile'){view=action==='coach-back'?'gameday':'coach';render();return;}
 if(action==='coach-jobs'&&coachContractExpired()){
  openCoachJobs();return;
 }
 if(action==='college-recruiting'&&L.college){view='scouting';render();return;}
 if(action==='coach-moves'){coachingMovesPage=0;view='coach-moves';render();return;}
 if(action==='coach-wait'){waitForCoachingOpenings();return;}
 if(action==='next-college-season'){startNextCollegeSeason();return;}
 if(action==='jersey-editor'){openJerseyEditor(season.club);view='jerseys';render();return;}
 if(action==='injury-report'){view='roster';rosterMode='injuries';rosterPage=0;render();return;}
 if(action==='gameday-bracket'){leagueView=view='schedule';scheduleType='playoffs';render();return;}
 if(action==='rivalries'){rivalryPage=0;view='rivalries';render();return;}
 if(view==='rivalries'&&button.dataset.rivalryPage){rivalryPage+=Number(button.dataset.rivalryPage);render();return;}
 if(action==='match-settings'){view='settings';render();$('match-difficulty').focus();return;}
 if(action==='club-ratings'){openClubRatings(season.club);view='club-ratings';render();return;}
 if(action==='club-ratings-back'){view='settings';render();return;}
 if(action==='settings-back'||action==='rivalry-back'){view='gameday';render();return;}
 if(action==='enter-draft'){
  if(tradeDraft?.fromDraft)tradeDraft=null;
  openRookieDraft();return;
 }
 if(action==='draft-trade'){openDraftTrade();return;}
 if(action==='upcoming-league-settings'&&canSetNextPlayoffTeams()){view='league-settings';render();return;}
 if(action==='offseason-gameday'){view='gameday';render();return;}
 if(action==='offseason'){beginOffseason();return;}
 if(action==='open-market'){openFreeAgency();return;}
 if(action==='advance-market'&&view==='gameday'){advanceFreeAgencyWeek();return;}
 if(action==='advance-playoff-week'){advanceFranchisePlayoffWeek();return;}
 if(action==='next-season'){startNextFranchiseSeason();return;}
 if(button.dataset.teamDrill&&activeSlot!==null){startTeamDrill(button.dataset.teamDrill);return;}
 if(action==='drills-back'){view=view==='weekly-drills'?'preparation':'gameday';render();return;}
 if(action==='team-practice'&&activeSlot!==null){view='team-drills';render();return;}
 if(action==='simulate'){simNextGame();return;}
 if(action==='sim-skip'){lastSimulation.shown=lastSimulation.periods.length;renderSimResult();return;}
 if(action==='sim-done'){lastSimulation=null;view='gameday';render();return;}
 if(action==='play'){const fixture=L.nextFixture(season);if(fixture)pickMatchJerseys(fixture);}
});

const canvas=$('field'),cx=canvas.getContext('2d'), W=T.width,H=T.height,MID=H/2,GOAL=[T.goalInset,W-T.goalInset];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const goal=s=>({x:GOAL[s],y:MID}),dir=s=>s?-1:1;
const X_ATTACK=1;
const xBehindGoal=side=>GOAL[1-side]+dir(side)*T.behindGoal;
const behindGoal=p=>(GOAL[1-p.side]-p.x)*dir(p.side)<=0;
const skill=(p,k)=>{
 const player=matchPlayerRow(p);
 const base=player[3]===CAREER_PLAYER&&season.baseOverall!==undefined?(season.baseOverall-70)/6:
  player[6]?.draftYear?(proRookieRating(player)-82)/7:0;
 return (trainingFor(player)[k]||0)+base+archetypeSkill(player,k);
};
let g=null,aimDrag=null,joy={x:0,y:0,id:null};
const portraitMatchViewport=matchMedia('(orientation: portrait) and (any-pointer: coarse)');
function matchNeedsLandscape(){
 if(!portraitMatchViewport.matches)return false;
 // Mobile browser chrome can briefly report a portrait viewport while the device is sideways.
 const orientation=screen.orientation?.type;
 if(orientation)return !orientation.startsWith('landscape');
 const angle=window.orientation;
 return angle!==90&&angle!==-90&&angle!==270;
}
function aimedDirection(drag){
 const stroke=drag.mode==='shoot'?drag.stroke:null;
 const forward=stroke?.reversed?stroke.direction:null;
 // A primary-finger flick must pass the point where the pull started.
 // Returning toward that point can shorten or cancel the pull without reversing the shot.
 const crossed=forward&&((drag.at.x-drag.x)*forward.x+(drag.at.y-drag.y)*forward.y>T.minimumPull);
 const v=drag.flickTouch?.direction||drag.flickDirection||(crossed?forward:null)||DragAim.vector(drag,drag.at);
 if(!v)return null;
 const x=v.x*(drag.worldX||1),y=v.y*(drag.worldY||1),d=Math.hypot(x,y);
 return {x:x/d,y:y/d,power:v.power};
}
function flickStroke(x,y,time){
 return {x,y,time,originX:x,originY:y,originTime:time,dx:0,dy:0,direction:null,reversed:false};
}
function trackFlick(stroke,x,y,time){
 const dx=x-stroke.x,dy=y-stroke.y;
 if(Math.hypot(dx,dy)<1)return;
 const length=Math.hypot(stroke.dx,stroke.dy);
 if(length>=8&&Math.hypot(dx,dy)>=2&&dx*stroke.dx+dy*stroke.dy<0){
  stroke.originX=stroke.x;stroke.originY=stroke.y;stroke.originTime=stroke.time;
  stroke.reversed=true;stroke.direction=null;
 }else if(time-stroke.time>140||time-stroke.originTime>220){
  stroke.originX=stroke.x;stroke.originY=stroke.y;stroke.originTime=Math.max(stroke.time,time-75);
 }
 stroke.dx=x-stroke.originX;stroke.dy=y-stroke.originY;
 stroke.x=x;stroke.y=y;stroke.time=time;
 const travel=Math.hypot(stroke.dx,stroke.dy);
 if(travel>=16&&travel/Math.max(16,time-stroke.originTime)>=.24){
  stroke.direction={x:stroke.dx/travel,y:stroke.dy/travel,power:clamp(travel/50,.45,1)};
 }
}
function centeredShot(p){
 const dx=goal(1-p.side).x-p.x,dy=MID-(p.y-10);
 const length=Math.hypot(dx,dy)||1;
 return shotPlan(p,{x:dx/length,y:dy/length,power:.65},'shoot');
}
function readyThrow(p){
 return g.practice&&!behindGoal(p)?centeredShot(p):upfieldPass(p);
}
function shotTiming(aim,now){
 const rate=matchSettings.shotMeterSpeed/100;
 const phase=Math.max(0,now-aim.started)*rate/(T.meterCycle*1000)%2;
 const cursor=phase<=1?phase:2-phase;
 const bonus=matchRealismSkill(g?.owner,'shooting')*PLAYER_REALISM.greenWindow+(g?.preparation??0)*PREP_TIMING_WEIGHT;
 const start=T.meterGreenStart-bonus,end=T.meterGreenEnd+bonus;
 return {cursor,start,end,green:cursor>=start&&cursor<=end};
}
function rawJoystickAim(){
 const magnitude=Math.hypot(joy.x,joy.y);
 if(magnitude<.14)return null;
 const x=joy.x*(joy.worldX||1),y=joy.y*(joy.worldY||1),worldMagnitude=Math.hypot(x,y);
 return {x:x/worldMagnitude,y:y/worldMagnitude,power:clamp(magnitude,.45,1)};
}
function joystickAim(){
 const raw=rawJoystickAim();
 return displayedAim(raw,joy.aimDirection);
}
function displayedAim(raw,smoothed){
 return raw&&smoothed&&raw.x*smoothed.x+raw.y*smoothed.y>0?smoothed:raw;
}
function smoothAim(previous,target,dt){
 if(!target||!previous)return target;
 if(previous.x*target.x+previous.y*target.y<=0)return target;
 const angle=Math.atan2(previous.y,previous.x);
 const difference=Math.atan2(previous.x*target.y-previous.y*target.x,previous.x*target.x+previous.y*target.y);
 const rate=24*matchSettings.throwSensitivity/100;
 const blend=1-Math.exp(-rate*dt);
 const next=angle+difference*blend;
 return {x:Math.cos(next),y:Math.sin(next),power:previous.power+(target.power-previous.power)*blend};
}
function updateThrowAim(dt){
 const stick=rawJoystickAim();
 joy.aimDirection=smoothAim(joy.aimDirection,stick,dt);
 if(!aimDrag)return;
 if(stick&&aimDrag.mode==='shoot')aimDrag.releasedJoystick=stick;
 const drag=aimedDirection(aimDrag);
 aimDrag.direction=smoothAim(aimDrag.direction,drag,dt);
}
function joystickPass(p,v){
 const target=DragAim.pass(p,v);
 const range=dist(p,target);
 let closestMiss=T.catchRadius*.7;
 let distance=range,receiver=null;
 for(const teammate of fielders(p.side)){
  if(teammate===p)continue;
  const lead=leadTo(p,teammate);
  const dx=lead.x-p.x,dy=lead.y-p.y;
  const along=dx*v.x+dy*v.y,miss=Math.abs(dx*v.y-dy*v.x);
  if(along<12||along>range||miss>=closestMiss)continue;
  // Choose distance along the stick's line. Never turn the throw toward a teammate.
  closestMiss=miss;
  distance=along;
  receiver=teammate;
 }
 return {...target,x:p.x+v.x*distance,y:p.y+v.y*distance,receiver};
}
function plan(){
 const p=g.owner;
 if(!p||p.side||g.face||g.wait||g.menu||g.career&&p!==g.control)return;
 const mode=aimDrag?.mode||(g.practice?'shoot':undefined);
 const stick=joystickAim()||((mode==='shoot'||joy.id===null)?aimDrag?.releasedJoystick:null);
 const drag=aimDrag&&aimedDirection(aimDrag);
 const fromJoystick=mode==='shoot'&&drag?null:stick;
 const v=fromJoystick||(drag&&displayedAim(drag,aimDrag.direction));
 if(!v){
  if(aimDrag?.dragged)return;
  if(mode==='shoot'&&(!p.keeper||rushingGoalie(p)))return centeredShot(p);
  return readyThrow(p);
 }
 const pass=fromJoystick?joystickPass(p,v):DragAim.pass(p,v);
 let shot=shotPlan(p,v,mode);
 if(mode==='shoot'&&shot?.kind==='shot'&&!shot.onGoal){
  const finalAim=fromJoystick?(rawJoystickAim()||stick):drag;
  const goalAim=finalAim&&shotPlan(p,finalAim,mode);
  if(goalAim?.onGoal)shot=goalAim;
 }
 const fieldPass=dist(p,pass)>=3?pass:null;
 const target=shot?.kind==='blocked'?{...shot,preview:fieldPass}:
  shot||fieldPass||{kind:'blocked',label:'Aim back toward the field'};
 return {...target,directed:!!fromJoystick||mode==='shoot'};
}
function stopInput(){
 aimDrag=null;joy={x:0,y:0,id:null};
 if(g){g.sprint.requested=null;g.sprint.active=false;}
 $('stick').style.transform=$('knob').style.transform='';
}
function pointer(e){
 if(GoalReplay.active()||matchNeedsLandscape())return;
 if(!g?.running||g.menu||g.wait||e.target.closest('.sub-overlay,#timeout,#pause,#plays,#sprint,#goalie-rush,#match-broadcast,#midfield-shift,.midfield-menu,.playbook,.match-overlay,.scoreboard'))return;
 const el=e.target.closest('button'),mode=el?.id;
 e.preventDefault();
 if(g.face){if(!g.career||drawPlayer(0)[3]===CAREER_PLAYER)faceTap();return;}
 if(mode==='dodge'){dodge();return;}
 const r=canvas.getBoundingClientRect(),p=g.owner;
 const camera=pixelCamera();
 const x=(e.clientX-r.left)*480/r.width+camera.x,y=(e.clientY-r.top)*290/r.height+camera.y;
 const onStick=!!e.target.closest('#stick');
 const onBall=!onStick&&p&&!p.side&&dist({x,y},p)<28;
 if(aimDrag?.mode==='shoot'&&!mode&&e.target===canvas&&!aimDrag.flickTouch&&p?.side===0){
  const stick=$('stick').getBoundingClientRect();
  const nearStick=e.clientX<=stick.right+15&&e.clientY>=stick.top-15;
  if(!nearStick){
   aimDrag.flickTouch={...flickStroke(e.clientX,e.clientY,e.timeStamp),id:e.pointerId};
   $('match').setPointerCapture(e.pointerId);return;
  }
 }
 if(!mode&&!onBall&&(onStick||x<g.camX+240)&&joy.id===null){
  const st=$('stick'),b=st.getBoundingClientRect();
  joy={id:e.pointerId,x:0,y:0,cx:e.clientX,cy:e.clientY,worldX:480/r.width,worldY:290/r.height};
  if(!e.target.closest('#stick'))st.style.transform='translate('+(e.clientX-b.left-b.width/2)+'px,'+(e.clientY-b.top-b.height/2)+'px)';
 }else if(g.loose){scoop();return;}
 else if(g.pos){
  if(mode==='pass')switchPlayer();else check();return;
 }else if(g.career&&p!==g.control){
  if(mode==='pass')callCareerPass();
  return;
 }else if(p&&!aimDrag){
  const at={x:e.clientX,y:e.clientY};
  aimDrag={...at,at,id:e.pointerId,mode,started:performance.now(),dragged:false,worldX:480/r.width,worldY:290/r.height,stroke:flickStroke(at.x,at.y,e.timeStamp)};
  if(mode==='shoot')aimDrag.releasedJoystick=rawJoystickAim();
 }else return;
 $('match').setPointerCapture(e.pointerId);
}
function trackCradle(){
 const carrier=g?.owner;
 if(!g?.running||g.menu||aimDrag||!carrier||carrier.side||carrier!==g.control)return;
 const tilt=Math.hypot(joy.x,joy.y);
 if(tilt<T.cradleTilt)return;
 const x=joy.x/tilt,y=joy.y/tilt;
 const last=joy.cradleStroke;
 if(last?.carrier===carrier&&last.x*x+last.y*y<=T.cradleTurnDot){
  if(g.clock-last.time<=T.cradleWindow){
   carrier.cradleUntil=g.clock+T.cradleDuration;
  }
 }else if(last?.carrier===carrier&&g.clock-last.time<=T.cradleWindow)return;
 joy.cradleStroke={carrier,x,y,time:g.clock};
}
function movePointer(e){
 if(aimDrag?.flickTouch?.id===e.pointerId){
  trackFlick(aimDrag.flickTouch,e.clientX,e.clientY,e.timeStamp);return;
 }
 if(e.pointerId===joy.id){
  const x=e.clientX-joy.cx,y=e.clientY-joy.cy,m=Math.max(28,Math.hypot(x,y));
  joy.x=x/m;joy.y=y/m;
  trackCradle();
  $('knob').style.transform='translate('+joy.x*23+'px,'+joy.y*23+'px)';
 }else if(aimDrag?.id===e.pointerId){
  const aim=aimDrag;
  aim.at={x:e.clientX,y:e.clientY};
  if(DragAim.vector(aim,aim.at))aim.dragged=true;
  if(aim.mode==='shoot'&&aim.stroke&&!aim.flickTouch){
   const stroke=aim.stroke;
   trackFlick(stroke,e.clientX,e.clientY,e.timeStamp);
  }
 }
}
function endPointer(e){
 if(aimDrag?.flickTouch?.id===e.pointerId){
  const flick=aimDrag.flickTouch;
  if(e.type==='pointerup'){
   trackFlick(flick,e.clientX,e.clientY,e.timeStamp);
   if(flick.direction)aimDrag.flickDirection=flick.direction;
  }
  aimDrag.flickTouch=null;
  return;
 }
 if(joy.id===e.pointerId){
  if(aimDrag&&e.type==='pointerup'){
   const stick=aimDrag.mode==='shoot'?rawJoystickAim():joystickAim();
   if(stick)aimDrag.releasedJoystick=stick;
  }
  joy={id:null,x:0,y:0};$('stick').style.transform=$('knob').style.transform='';
 }
 if(aimDrag?.id!==e.pointerId)return;
 const a=aimDrag;
 if(e.type==='pointerup')movePointer(e);
 const t=a.mode||a.dragged?plan():null;aimDrag=null;
 if(e.type!=='pointerup'||!g?.running||!g.owner)return;
 if(t?.kind==='blocked')g.say=t.label;
 else if(t?.kind==='shot'&&a.mode==='shoot'){
  const timing=shotTiming(a,performance.now());
  launch(g.owner,{...t,green:timing.green,power:timing.green?1:t.power*.78});
  if(t.onGoal)g.say=timing.green?'Green release!':'Shot away';
 }else if(t)launch(g.owner,t);
 else if(!a.dragged&&a.mode==='pass')g.say='No outlet in range';
 else g.say='Throw cancelled';
}
const sprintButton=$('sprint');
sprintButton.addEventListener('pointerdown',event=>{
 if(event.button!==0)return;
 event.preventDefault();
 event.stopPropagation();
 toggleSprint();
});
sprintButton.addEventListener('click',event=>{if(event.detail===0)toggleSprint();});
$('goalie-rush').addEventListener('click',startGoalieRush);
$('match').addEventListener('pointerdown',pointer);
$('match').addEventListener('pointermove',movePointer);
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('match').addEventListener(type,endPointer);
function trajectory(f,u){
 if(f.manual)return {x:f.ox+(f.x-f.ox)*u,y:f.oy+(f.y-f.oy)*u};
 const h=f.kind==='shot'?(f.bounce?Math.sin(2*Math.PI*u)*6:Math.sin(Math.PI*u)*9):Math.sin(Math.PI*u)*f.length*.11;
 return {x:f.ox+(f.x-f.ox)*u,y:f.oy+(f.y-f.oy)*u-h};
}
function preview(t){
 const p=g.owner;
 if(!t||!p)return;
 const target=t.preview||t;
 const color=t.kind==='blocked'?'#ff8c73':t.kind==='shot'?(t.onGoal?'#ffdc70':'#ffb075'):'#fff9d4';
 const path={ox:p.x,oy:p.y-12,...target,length:dist(p,target)};
 if(t.kind==='blocked'&&!t.preview)return;
 dottedPath(path,color);
 if(t.directed&&path.length>4)drawAimArrow({x:target.ox??p.x,y:target.oy??p.y},target,color);
}
function drawAimArrow(from,to,color){
 const angle=Math.atan2(to.y-from.y,to.x-from.x);
 cx.save();
 cx.translate(Math.round(to.x),Math.round(to.y));
 cx.rotate(angle);
 cx.beginPath();
 cx.moveTo(8,0);cx.lineTo(-5,-6);cx.lineTo(-5,6);cx.closePath();
 cx.strokeStyle=ink;cx.lineWidth=3;cx.stroke();
 cx.fillStyle=color;cx.fill();
 cx.restore();
}
function updateShotMeter(now){
 const meter=$('shot-meter');
 const active=g?.running&&aimDrag?.mode==='shoot'&&plan()?.kind==='shot';
 meter.hidden=!active;
 if(!active)return;
 const timing=shotTiming(aimDrag,now);
 meter.style.setProperty('--cursor',timing.cursor*100+'%');
 meter.style.setProperty('--green-start',timing.start*100+'%');
 meter.style.setProperty('--green-width',(timing.end-timing.start)*100+'%');
 meter.classList.toggle('in-window',timing.green);
}
function dottedPath(path,color,progress=0){
 const n=Math.max(5,Math.round(path.length/13));
 for(let i=1;i<n;i++){
  if(i/n<=progress)continue;
  const q=trajectory(path,i/n);
  box(q.x-4,q.y-4,9,9,ink);
  box(q.x-2,q.y-2,5,5,color);
 }
 ring(path.x,path.y,11,ink,5);
 ring(path.x,path.y,11,color,2);
}

const fielders=s=>g.players[s].filter(p=>!p.keeper&&!p.out&&!p.changing);
function nearest(list,b){
 let best=null,d=Infinity;
 for(const p of list){const r=dist(p,b);if(r<d){best=p;d=r;}}
 return best;
}
function take(p,msg,assist=null){
 const previous=g.owner;
 const changed=g.pos!==p.side;
 if(g.owner!==p)g.dash=0;
 if(changed){
  g.shot=T.shotClock;
  const turnover=g.loose?.turnover;
  if(turnover)recordPlayerTurnover(turnover.player,turnover.defender);
 }
 g.owner=p;g.pos=p.side;if(changed)newPossession();g.loose=g.flight=aimDrag=null;
 p.cradleUntil=0;p.goalieRush=false;joy.cradleStroke=null;
 g.say=msg;g.held=0;g.assist=assist?matchPlayerRow(assist):null;g.pressure=0;
 g.control=g.career?g.players[0][g.careerSlot]:p.side?nearest(fielders(0),p):p;g.manual=0;
 if(previous!==p)startFaceoffChange(previous);
}
function upfieldPass(carrier){
 const called=specialTeamsOutlet(carrier)||calledPlayOutlet(carrier);
 if(called)return called;
 const direction=dir(carrier.side);
 const teammates=fielders(carrier.side)
  .filter(player=>player!==carrier)
  .map(player=>({player,distance:dist(player,carrier),progress:direction*(player.x-carrier.x)}))
  .filter(({distance})=>distance<=T.range);
 const ahead=teammates.filter(({progress})=>progress>0);
 const farthest=Math.max(...ahead.map(({progress})=>progress));
 const options=ahead.length?ahead.filter(({progress})=>progress>=farthest-T.autoPassDepth):teammates;
 options.sort((a,b)=>a.distance-b.distance||b.progress-a.progress);
 const receiver=options[0]?.player;
 if(!receiver)return carrier.keeper?outletTarget(carrier):null;
 return receiverPass(carrier,receiver);
}
// Clears and CPU outlets still favor nearby teammates upfield.
function outletTarget(p){
 const mates=fielders(p.side).filter(q=>q!==p&&dist(q,p)<T.range);
 const score=q=>dir(p.side)*(q.x-p.x)+Math.min(48,dist(q,nearest(fielders(1-p.side),q)))*2;
 const q=mates.sort((a,b)=>score(b)-score(a))[0];
 if(!q)return p.keeper||p.side?{...DragAim.pass(p,{x:dir(p.side),y:0,power:.88})}:null;
 return leadTo(p,q);
}
function outlet(p){
 const t=outletTarget(p);
 if(t)launch(p,t);else g.say='No outlet in range';
}
function passTime(p,t){
 const speed=T.passSpeed+T.passPower*t.power*(1+skill(p,'power')*T.powerBonus);
 return Math.max(.09,dist(p,t)/(speed*(1+matchRealismSkill(p,'passing')*PLAYER_REALISM.passVelocity)));
}
// The teammate who can get to the landing spot in time, closest first.
function receiverFor(p,t,time=passTime(p,t)){
 let best=null,d=Infinity;
 for(const q of fielders(p.side)){
  if(q===p)continue;
  const r=dist(q,t),need=Math.max(0,r-T.catchRadius*.6)/(T.receiverSpeed*playerMovementMultiplier(q));
  if(need<=time+T.receiverSlack&&r<d){best=q;d=r;}
 }
 return best;
}
const isOpen=q=>dist(nearest(fielders(1-q.side),q),q)>T.openSpace;
function launch(p,t){
 const shot=t.kind==='shot';
 if(!shot&&dist(p,t)>T.range){
  const factor=T.range/dist(p,t);
  t.x=p.x+(t.x-p.x)*factor;t.y=p.y+(t.y-p.y)*factor;
 }
 const length=dist(p,t),finishing=shot?matchRealismSkill(p,'shooting'):0;
 const duration=shot?Math.max(.09,length/((T.shotSpeed+T.shotPower*t.power)*
  (1+(matchClubStyle(p.side).shotSpeed??0)+skill(p,'power')*T.powerBonus)*(1+finishing*PLAYER_REALISM.shotVelocity))):passTime(p,t);
 if(shot){
  g.stats[p.side].shots++;creditPlayer(p,'shots');
  if(!t.manual){
   const scatter=1-skill(p,'accuracy')*T.accuracyBonus;
   const scale=g.realismPlayers?Math.max(.18,scatter)*(1-finishing*PLAYER_REALISM.shotScatter):scatter;
   t.y+=(Math.random()*2-1)*T.scatter*(length/T.arc)*scale;
  }
 }
 g.flight={...t,release:carryPockets.get(p),from:p,side:p.side,length,ox:t.ox??p.x,oy:t.oy??p.y-12,u:0,duration,tested:new Set(),ball:{x:p.x,y:p.y}};
 if(!shot){
  g.flight.receiver=t.receiver||receiverFor(p,t,g.flight.duration);
 }
 g.owner=aimDrag=null;g.dash=0;animate(p,shot?'shoot':'pass',.32);p.facing=Math.sign(t.x-p.x)||dir(p.side);
 fx(shot?'shot':'pass',p.side);g.say=shot?'Shot away':'Pass away';
 startFaceoffChange(p);
}
function flight(dt){
 const f=g.flight,side=f.side;
 f.u=Math.min(1,f.u+dt/f.duration);
 f.ball=trajectory(f,f.u);
 if(f.kind==='shot'){if(f.u===1)resolveShot(f);return;}
 const rivals=fielders(1-side);
 // Player passes can be broken up by defenders who get their stick into the path.
 const laneReach=side?T.laneReach:T.userPassLaneReach+g.challenge*3;
 if(f.u>.13&&f.u<T.laneEnd)for(const d of rivals){
  const lane=dist({x:d.x,y:d.y-10},f.ball);
  if(f.tested.has(d)||lane>laneReach||Math.sin(f.u*Math.PI)*f.length*.11>T.laneHeight)continue;
  f.tested.add(d);
  const close=1-lane/laneReach,roll=Math.random();
  const matchSkill=matchRealismSkill(d,'defense')-matchRealismSkill(f.from,'passing');
  const cut=clamp((T.intercept*(1.16-.45*f.power)+(d.side?g.level*.12:0)+clubCheckOdds(d.side,side)*.7)*(.3+.7*close)*
   (1+matchSkill*PLAYER_REALISM.laneInterception),0,.88);
  if(roll<cut){creditPlayer(d,'checks');recordPlayerTurnover(f.from,d);take(d,'Intercepted!');animate(d,'catch');fx('catch');return;}
  if(roll<Math.min(.98,cut+T.deflect*(.4+.6*close)*(1+matchSkill*PLAYER_REALISM.laneDeflection))){creditPlayer(d,'checks');animate(d,'check');loose(f.ball,'Knocked down',{player:f.from,defender:d});fx('check');return;}
 }
 if(f.u<1)return;
 const mates=fielders(side).filter(p=>p!==f.from),near=nearest(mates,f);
 const receiver=mates.includes(f.receiver)?f.receiver:null;
 const reach=side&&near?Math.min(T.catchRadius,dist(near,f)+8):T.catchRadius;
 const q=receiver&&dist(receiver,f)<reach?receiver:near;
 if(q){
  const marker=nearest(rivals,q);
  const miss=dist(q,f),cover=marker?dist(marker,q):Infinity;
  const odds=T.catchChance+(matchClubStyle(side).hands??0)+skill(q,'stick')*T.stickBonus+(q.index===1?.04:0)
   -.45*(miss/T.catchRadius)**2-.6*Math.max(0,1-cover/T.coverage)-.24*Math.max(0,f.power-.55)+(side?g.challenge*.09:0);
  if(miss<T.catchRadius&&(side===0||Math.random()<odds)){
   if(g.readinessDrill&&g.career&&f.from===g.control)g.drillPasses=(g.drillPasses||0)+1;
   if(g.teamDrill==='passing'&&side===0)g.stats[0].passes++;
   const passFrom=matchPlayerRow(f.from),passTo=matchPlayerRow(q);
   if(side===0)trackCareerConnection(passFrom,passTo,1);
   changeCareerGrade(passFrom,'pass');
   take(q,'Caught by '+passTo[1],f.from);animate(q,'catch');fx('catch');return;
  }
 }
 loose(f,'Loose pass',{player:f.from});
}

function shotPlan(p,v,mode){
 if(mode==='pass'||p.keeper&&!rushingGoalie(p))return;
 if(behindGoal(p))return mode==='shoot'?{kind:'blocked',label:'Feed from X or carry around the crease'}:null;
 const ox=p.x,oy=p.y-10,net=goal(1-p.side);
 const xEdge=v.x>0?(W-12-ox)/v.x:v.x<0?(12-ox)/v.x:Infinity;
 const yEdge=v.y>0?(H-22-oy)/v.y:v.y<0?(22-oy)/v.y:Infinity;
 const range=Math.max(0,Math.min(T.shootingRange,xEdge,yEdge));
 if(range<3)return mode==='shoot'?{kind:'blocked',label:'Aim back toward the field'}:null;
 const crossing=Math.abs(v.x)>.0001?(net.x-ox)/v.x:Infinity;
 const offset=oy+v.y*crossing-MID;
 const reachesGoalLine=crossing>0&&crossing<=range;
 const explicit=mode==='shoot';
 const snap=explicit?T.snap+matchRealismSkill(p,'shooting')*PLAYER_REALISM.shotSnap:2;
 const onGoal=reachesGoalLine&&Math.abs(offset)<=T.post+snap;
 if(!explicit&&!onGoal)return null;
 const distance=reachesGoalLine?crossing:range;
 const y=onGoal&&explicit?MID+clamp(offset,2-T.post,T.post-2):oy+v.y*distance;
 return {kind:'shot',manual:true,onGoal,ox,oy,x:ox+v.x*distance,y,power:v.power};
}

function shoot(p){
 const net=goal(1-p.side);
 if(p.keeper&&!rushingGoalie(p))return outlet(p);
 if(behindGoal(p)){g.say='Feed from X or carry around the crease';return;}
 if(dist(p,net)>T.shootingRange){g.say='Move closer to shoot';return;}
 let offset;
 if(p.side){
  const keeper=g.players[0][GOALIE];
  const aimAway=Math.abs(keeper.y-MID)>3&&Math.random()<Math.min(.96,g.challenge*.8);
  const corner=aimAway?-Math.sign(keeper.y-MID):(Math.random()<.5?-1:1);
  offset=corner*(10+g.challenge*3+Math.random()*5);
 }else offset=(Math.random()-.5)*21;
 const power=p.side?clamp(.57+Math.random()*.35+g.level*.11,.35,1):.65;
 launch(p,{kind:'shot',x:net.x,y:MID+offset,power,bounce:offset>9});
}
function rushingGoalie(player){
 return !!(player?.goalieRush&&g.owner===player);
}
function canGoalieRush(){
 const player=g?.owner;
 return !!(player?.keeper&&player.side===0&&player===g.control&&!player.out&&!g.practice&&!g.scrimmage);
}
function startGoalieRush(){
 if(!canGoalieRush()||!canSprint()||rushingGoalie(g.owner)||aimDrag)return;
 g.owner.goalieRush=true;
 g.say='Goalie rush · Carry upfield to shoot';
 updateHud();
}
function updateGoalieRushHud(){
 const button=$('goalie-rush'),available=canGoalieRush(),rushing=rushingGoalie(g.owner);
 button.hidden=!available;
 $('dodge').hidden=available;
 button.disabled=!available||rushing||!canSprint()||!!aimDrag;
 button.textContent=rushing?'Rushing':'Goalie Rush';
}
function goalie(p,ball,dt){
 if(g.owner===p){
  p.vx=p.vy=0;
  const manual=canGoalieRush();
  if(g.held>(manual?T.goalieRushWindow:T.clearDelay)&&!aimDrag)outlet(p);
  return;
 }
 const f=g.flight,shot=f?.kind==='shot'&&f.onGoal!==false&&f.side!==p.side;
 const reaction=T.reaction*Math.max(.10,1-(p.side?.55+g.challenge*.35+skill(p,'accuracy')*.02:skill(p,'accuracy')*.065))*
  (1-matchRealismSkill(p,'defense')*PLAYER_REALISM.goalieReaction);
 if(shot&&f.u*f.duration<reaction)return;
 const target=shot?f.y:MID+(ball.y-MID)*clamp(1-dist(ball,goal(p.side))/245,0,.48);
 const speed=T.goalieSpeed*(p.side?(1+Math.min(g.level,3.45)*.29)*g.difficulty.goalieTracking:1+skill(p,'speed')*T.speedBonus);
 walk(p,GOAL[p.side]+dir(p.side)*6,clamp(target,MID-16,MID+16),speed,dt);
 p.facing=dir(p.side);
}
function goalieSaveReach(k,f,edge){
 const realismSave=matchRealismSkill(k,'defense')*PLAYER_REALISM.goalieReach-matchRealismSkill(f.from,'shooting')*PLAYER_REALISM.finishing;
 const preparation=((k.side===0?1:-1)*(g.preparation??0))*PREP_SAVE_WEIGHT;
 const cpuReach=k.side?Math.min(g.level,4.6)*1.7+g.challenge*.8+skill(k,'stick')*.35+g.difficulty.goalieReach*(f.green?.5:1):skill(k,'stick')*.55;
 return T.saveRadius+realismSave+preparation+(g.realismEdge?.[k.side]??0)*2.4+(matchClubStyle(k.side).goalie??0)-(matchClubStyle(f.side).finishing??0)+(1-f.power)*5+cpuReach-edge*.21-(f.green?T.meterSaveBonus:0)-(f.bounce?2:0)-(f.manual?skill(f.from,'accuracy')*.35:0);
}
function resolveShot(f){
 const s=f.side,k=g.players[1-s][GOALIE],edge=Math.abs(f.y-MID);
 if(f.onGoal===false){
  changeCareerGrade(matchPlayerRow(f.from),'wide');
  if(g.practice)practiceResult('Shot wide');else loose(f,'Shot wide');return;
 }
 g.shot=T.shotClock;
 if(edge>=T.post-1){
  const call=edge<T.post+2?'Off the post!':'Shot wide';
  changeCareerGrade(matchPlayerRow(f.from),'wide');
  if(g.practice)practiceResult(call);else loose(f,call);
  fx('ping');return;
 }
 const reach=goalieSaveReach(k,f,edge);
 if(!k.out&&Math.abs(k.x-GOAL[k.side])<=T.goalieSaveDepth&&Math.abs(f.y-k.y)<reach+(Math.random()-.5)*5){
  g.stats[k.side].saves++;creditPlayer(k,'saves');
  if(g.practice){animate(k,'save',.55);practiceResult('Goalie save');fx('save',k.side);return;}
  take(k,k.side?'Save! Opponent clearing':g.career&&g.careerSlot!==GOALIE?'Save! Goalie clearing':'Save! Clear or tap Goalie Rush');
  animate(k,'save',.55);fx('save',k.side);g.slow=T.slowTime;return;
 }
 creditPlayer(k,'goalsAllowed');
 if(!g.readinessDrill&&!g.teamDrill&&!g.warmupMatch)GoalReplay.goal(g,canvas,draw);
 if(g.practice){
  g.scores[0]++;g.stats[0].goals++;creditPlayer(f.from,'goals');
  animate(f.from,'celebrate',.45);practiceResult('Goal!');fx('goal',s);return;
 }
 const pts=!L.college&&f.length>T.arc?2:1;
 g.scores[s]+=pts;g.stats[s].goals++;creditPlayer(f.from,'goals');
 if(g.assist){
  g.stats[s].assists++;playerAppearance(g.assist).assists++;changeCareerGrade(g.assist,'assists');
  if(s===0)trackCareerConnection(g.assist,matchPlayerRow(f.from),2);
 }
 let morale=0;
 if(s===0&&g.teamPracticeMenu&&!g.teamDrill&&activeSlot!==null){
  const priorReward=season.practiceMoraleKey;
  morale=rewardPracticeMorale();
  if(season.practiceMoraleKey!==priorReward)Franchise.save(activeSlot,season);
 }
 g.say=g.teams[s].name+'  +'+pts+practiceMoraleLabel(morale);g.scored=s;g.wait=T.goalPause;g.flight=null;
 g.goalCelebration=GoalSpotlight.start(g,f.from,pts);
 for(const q of fielders(s))animate(q,q===f.from?'goalSalute':'celebrate',T.goalPause);
 if(f.from.keeper)animate(f.from,'goalSalute',T.goalPause);
 g.shake=T.shake;g.freeze=.115;g.slow=T.slowTime;fx('goal',s);stopInput();
}

cx.imageSmoothingEnabled=false;
const ink='#102234',white='#fff6de',gold='#ffd05a',mint='#70ffd1';
function box(x,y,w,h,c,ctx=cx){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function ring(x,y,r,color,w=1,ctx=cx){
 ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
}
function turf(college=false){
 const a=document.createElement('canvas');a.width=W;a.height=H;
 const c=a.getContext('2d'),b=(...args)=>box(...args,c),paint='#cbe4ba';
 for(let i=0;i<20;i++){
  b(i*34,13,34,H-26,i%2?'#277756':'#30845b');
  for(let j=0;j<47;j++)b(i*34+(j*23+i)%34,16+(j*83+i*42)%(H-32),2,1,'#409661');
 }
 for(const y of [19,H-20])b(10,y,W-20,2,paint);
 for(const x of [10,W/2,W-11])b(x,19,2,H-37,paint);
 ring(W/2,MID,36,paint,2,c);
 for(const s of [0,1]){
  const x=GOAL[s],d=dir(s);
  b(x+147*d,20,2,H-40,paint);
  for(const y of [55,H-55])b(x-30*d,y,177*d,1,paint);
  if(!college){c.beginPath();c.arc(x,MID,T.arc,s?Math.PI/2:-Math.PI/2,s?1.5*Math.PI:Math.PI/2);c.strokeStyle='#f7d475';c.stroke();}
  b(x-1,55,2,H-110,'#86b990');
  ring(x,MID,T.crease,white,2,c);c.fillStyle='#296a59';c.fill();
  const xMark=xBehindGoal(1-s);
  for(let k=-4;k<=4;k++){
   b(xMark+k,MID+k,1,1,'#eac776');
   b(xMark+k,MID-k,1,1,'#eac776');
  }
 }
 return a;
}
const field=turf(),collegeField=turf(true);
function net(s,wave=0){
 const x=GOAL[s],d=-dir(s),w=17+wave;
 for(let y=-T.post;y<=T.post;y+=6)box(x,MID+y,d*w,1,'#e2e6cd');
 for(let i=4;i<=w;i+=4)box(x+i*d,MID-T.post,1,T.post*2,'#b0cfc9');
 for(const a of [-1,1]){
  box(x-2,MID+a*T.post-2,5,5,'#ff6138');
  box(x,MID+a*T.post,d*w,2,'#ff9360');
  if(s&&aimDrag&&g.owner&&dist(g.owner,goal(1))<=T.shootingRange)ring(x,MID+a*16,5,gold,2);
 }
 box(x-1,MID-T.post,2,T.post*2,'#ff7953');
}
function animate(p,action,time=.29){p.action=action;p.anim=p.animLength=time;}
function camera(dt){
 const f=g.flight,b=g.career&&!g.control.out?g.control:g.owner||f?.ball||g.loose||g.practicePlayer||goal(1-g.scored);
 const target=plan();
 const x=target&&target.kind!=='blocked'?(b.x+target.x)/2:b.x+(f?(f.x-b.x)*.48:g.owner?dir(g.pos)*79:0);
 const k=1-Math.exp(-T.camera*dt);
 // Reveal the end line with room for the touch controls when the ball enters the goal area.
 const leftRoom=128*clamp((180-b.x)/150,0,1);
 const rightRoom=128*clamp((b.x-(W-180))/150,0,1);
 const desired=clamp(x-240,-leftRoom,W-480+rightRoom);
 const framed=leftRoom>0?Math.min(desired,-leftRoom):
  rightRoom>0?Math.max(desired,W-480+rightRoom):desired;
 g.camX+=(framed-g.camX)*k;
 g.camY+=(clamp(b.y-145,0,H-290)-g.camY)*k;
}

function makeFieldPlayer(side,index,x,y){
 return {x,y,side,index,keeper:index===GOALIE,facing:dir(side),vx:0,vy:0,anim:0,
  out:g.pen[side]>0&&index===PENALTY_DEFENDER};
}
function formation(){
 const spots=[[GOAL[1]-77,86],[xBehindGoal(0),MID],[GOAL[1]-77,236],[W/2-31,69],[W/2-14,MID],[W/2-31,253],
  [GOAL[0]+78,108],[GOAL[0]+65,MID],[GOAL[0]+78,213],[GOAL[0]+6,MID]];
 return [0,1].map(side=>spots.map(([x,y],index)=>makeFieldPlayer(side,index,side?W-x:x,y)));
}
function drawPlayer(side){
 return g.faceoffSpecialists[side]||g.lineups[side][FACEOFF];
}
function faceoffEdge(){
 const teamEdge=(matchClubStyle(0).draw??0)-(matchClubStyle(1).draw??0);
 if(!g.faceoffSpecialists.some(Boolean))return teamEdge;
 return clamp((overall(drawPlayer(0))-overall(drawPlayer(1)))*T.faceSpecialistBonus,-.025,.025)+teamEdge;
}
function faceoffWindow(){return (T.faceWindow+faceoffEdge())*(g.teamDrill==='faceoff'?.86:g.difficulty.drawWindow);}
function matchPlayerRow(p){
 return p.faceoffRow??g.lineups[p.side][p.index];
}
function faceoff(){
 settleMidfieldShifts();
 const previous=g.players;
 stopInput();g.players=formation();g.transition=[W/2,W/2];g.pressers=[null,null];g.owner=g.loose=g.flight=null;g.wait=0;
 g.face={age:0,value:0,winner:null,reveal:0,setup:previous&&!g.teamDrill?0:null};
 activateDrawPlayers();
 if(g.face.setup===null){
  g.camX=(W-480)/2;g.camY=MID-145;
 }else{
  for(const p of g.players.flat()){
   const prior=previous[p.side][p.index];
   p.faceoffSpot={x:p.x,y:p.y};
   if(prior&&(!prior.out||p.out))Object.assign(p,{x:prior.x,y:prior.y,facing:prior.facing,stride:prior.stride});
  }
 }
 g.control=g.career?g.players[0][g.careerSlot]:activeDrawPlayer(0);g.say=g.career&&drawPlayer(0)[3]!==CAREER_PLAYER?'Your teammate takes the draw':'Get set · tap when the marker hits green';
 if(g.face.setup!==null)g.say='Players getting set for the draw';
 g.shot=T.shotClock;g.manual=g.dash=g.check=0;g.dust=[];newPossession();fx('whistle');
}

function faceoffSettingUp(){
 const setup=g.face?.setup;
 return setup!=null&&setup>=0;
}

function settleFaceoffFormation(dt){
 const draw=g.face;
 if(draw.setup==null)return true;
 for(const p of g.players.flat())if(!p.out&&p.faceoffSpot){
  const destination=scoopTarget(p,p.faceoffSpot);
  walk(p,destination.x,destination.y,145,dt);
 }
 const smooth=1-Math.exp(-dt*6);
 g.camX+=((W-480)/2-g.camX)*smooth;
 g.camY+=(MID-145-g.camY)*smooth;
 if(draw.setup<0)return true;
 draw.setup+=dt;
 const ready=g.players.flat().every(p=>p.out||!p.faceoffSpot||dist(p,p.faceoffSpot)<15);
 if(draw.setup<.45||!ready&&draw.setup<1.65)return false;
 draw.setup=-1;
 g.say=g.career&&drawPlayer(0)[3]!==CAREER_PLAYER?'Your teammate takes the draw':'Get set · tap when the marker hits green';
 return true;
}
function faceTap(expired=false){
 const f=g.face;
 if(!f||faceoffSettingUp()||f.winner!==null||(!expired&&f.age<T.faceReady))return;
 const side=expired||Math.abs(f.value-.5)>=faceoffWindow()?1:0;
 f.winner=side;
 g.say=side?'Opponent wins the draw':'You win the draw';
 fx('draw',side);
}
function finishFaceoff(side){
 const specialist=drawPlayer(side);
 for(const teamSide of [0,1]){
  const row=drawPlayer(teamSide);
  playerAppearance(row).faceoffs++;
  trackLiveInjury(teamSide,row,true);
  if(teamSide===0)g.homeAppearances.add(row[3]);
 }
 const draws=playerAppearance(specialist);
 draws.wins++;
 draws.faceoffWinsTracked++;
 g.face=null;
 g.stats[side].wins++;
 if(g.teamDrill==='faceoff'){faceoff();return;}
 g.pos=side;newPossession();
 const winner=activeDrawPlayer(side),loser=activeDrawPlayer(1-side);
 for(const p of g.players.flat())delete p.faceoffSpot;
 take(winner,winner.faceoffRow?specialist[1]+' won the draw':side?'Faceoff lost · defend left':'Faceoff won · attack right');
 startFaceoffChange(loser);
}

function loose(p,msg,turnover=null){
 const previous=g.owner;
 g.loose={x:p.x,y:p.y,turnover,vx:(p.x>W/2?-1:1)*70,vy:(Math.random()-.5)*116,age:0};
 g.flight=g.owner=aimDrag=g.assist=null;g.say=msg+' · Scoop!';g.manual=g.dash=0;
 startFaceoffChange(previous);
}
function groundBallCandidates(side,b){
 return fielders(side).filter(p=>Math.abs(roleX(p,b.x)-b.x)<T.scoopRadius);
}
function scoop(){
 const b=g.loose,candidates=g.career?groundBallCandidates(0,b).filter(p=>p===g.control):groundBallCandidates(0,b);
 const q=candidates.includes(g.control)&&dist(g.control,b)<=T.scoopRadius?g.control:nearest(candidates,b);
 if(!q||dist(q,b)>T.scoopRadius){g.say='Move closer to scoop';return;}
 recover(q);
}
function recover(p){
 recordTeamStop(p);
 g.stats[p.side].balls++;creditPlayer(p,'balls');take(p,p.side?'They scooped it':'Ground ball won');animate(p,'scoop');fx('catch');
}
function roll(dt){
 const b=g.loose;b.age+=dt;
 for(const k of ['x','y']){
  const v='v'+k,low=k==='x'?12:26,limit=k==='x'?W-12:H-25;
  b[k]+=b[v]*dt;b[v]*=Math.exp(-3*dt);
  if(b[k]<low||b[k]>limit){b[v]*=-1;b[k]=clamp(b[k],low,limit);}
 }
 const q=nearest([...groundBallCandidates(1,b),...groundBallCandidates(0,b).filter(p=>p!==g.control)],b);
 if(b.age>.42&&q&&dist(q,b)<15)recover(q);
 else if(b.age>1.25&&g.control&&!g.control.out&&!g.control.keeper&&dist(g.control,b)<13)recover(g.control);
}
function switchPlayer(){
 if(g.career){g.say="You are locked to your career player";return;}
 const b=g.owner||g.flight?.ball||g.loose;
 if(!b)return;
 g.control=nearest(fielders(0).filter(p=>p!==g.control),b);g.manual=1.8;
}
function dodgeTimeRemaining(player){
 if(!player||player.side||g.face)return 0;
 const id=matchPlayerRow(player)[3];
 return Math.max(0,(g.dodgeReadyAt.get(id)??0)-g.elapsed);
}
function selectedDodge(){return Math.abs(joy.y)>=.55?'spinDodge':'faceDodge';}
function dodgeLabel(){return selectedDodge()==='spinDodge'?'Spin Dodge':'Face Dodge';}
function dodge(){
 const p=g.owner;if(!p||p.side||p.keeper||dodgeTimeRemaining(p)>0||g.career&&p!==g.control)return;
 const d=nearest(fielders(1),p);
 const action=selectedDodge(),move=T.dodges[action];
 g.split=Math.abs(joy.y)>.3?Math.sign(joy.y):p.y>H-65?-1:p.y<65?1:p.y>(d?.y??MID)?1:-1;
 g.dash=move.duration;
 p.dodgeMove=action;
 g.dodgeReadyAt.set(matchPlayerRow(p)[3],g.elapsed+T.dodgeCooldown);
 animate(p,action,move.animation);g.say=dodgeLabel();dust(p);fx('pass');
}
function stickCheckChance(odds,defenderSide,userCap=.55){
 if(defenderSide===1)return clamp(odds+g.difficulty.stripChance,.08,.95);
 return clamp(odds*(1-g.difficulty.ballSecurity),.03,userCap);
}
function check(){
 const p=g.control,o=g.owner;
 if(g.career&&p.out)return;
 if(!o||!o.side||o.keeper)return;
 if(g.check>T.checkDelay-.38){penalty(0);return;}
 if(g.check>0)return;
 g.check=T.checkDelay;animate(p,'check');fx('check');p.facing=Math.sign(o.x-p.x)||1;
 if(dist(p,o)>T.checkRange+matchRealismSkill(p,'defense')*PLAYER_REALISM.checkReach){g.say='Out of reach';return;}
 if((p.x-o.x)*o.facing < -9){penalty(0);return;}
 if(Math.random()<stickCheckChance(T.checkSuccess+skill(p,'stick')*.02+clubCheckOdds(p.side,o.side)+realismCheckEdge(p,o)-(o.cradleUntil>g.clock?T.checkCradleProtection:0),p.side)){
  recordTeamStop(p);creditPlayer(p,'checks');loose(o,'Stick check',{player:o,defender:p});impact(o);
 }else g.say='Stick check resisted';
}
function roleX(p,x){
 const along=p.side?W-x:x;
 const bounded=p.index<3?clamp(along,W-210,W-12):p.index>=6&&!p.keeper&&!p.faceoffRow?clamp(along,20,210):along;
 return p.side?W-bounded:bounded;
}
const netBounds=GOAL.map((x,side)=>{
 const back=x-dir(side)*17;
 return {left:Math.min(x,back)-4,right:Math.max(x,back)+4,top:MID-T.post-4,bottom:MID+T.post+4};
});
function movePastNets(p,x,y){
 for(const net of netBounds){
  if(p.y>net.top&&p.y<net.bottom){
   if(p.x<=net.left&&x>net.left){x=net.left;p.vx=0;}
   else if(p.x>=net.right&&x<net.right){x=net.right;p.vx=0;}
  }
  if(x>net.left&&x<net.right){
   if(p.y<=net.top&&y>net.top){y=net.top;p.vy=0;}
   else if(p.y>=net.bottom&&y<net.bottom){y=net.bottom;p.vy=0;}
  }
 }
 p.x=x;p.y=y;
}
function scoopTarget(p,b){
 for(const net of netBounds){
  const crosses=p.x<=net.left&&b.x>=net.right||p.x>=net.right&&b.x<=net.left;
  if(crosses&&b.y>net.top&&b.y<net.bottom){
   const lane=p.y<MID?net.top-7:net.bottom+7;
   return {x:Math.abs(p.y-lane)>4?p.x:b.x,y:lane};
  }
 }
 return b;
}
function playerMovementMultiplier(player){
 return (1+skill(player,'speed')*T.speedBonus)*(1+matchRealismSkill(player,'speed')*PLAYER_REALISM.speed)*fatigueSpeed(player);
}
function walk(p,x,y,speed,dt){
 x=roleX(p,x);
 const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
 const opponentSpeed=p.side===1?g.cpuSpeedScale:1;
 const teamSpeed=p===g.control?1:1+(g.realismEdge?.[p.side]??0)*.105;
 const topSpeed=speed*opponentSpeed*teamSpeed*clubMovementFactor(p)*playerMovementMultiplier(p)*(p.screened>0?P.screenSlow:1);
 const approach=d>.4?Math.min(topSpeed/d,10):0;
 const response=1-Math.exp(-dt*(p===g.control?19:11));
 p.vx+=(dx*approach-p.vx)*response;
 p.vy+=(dy*approach-p.vy)*response;
 const prevX=p.x,prevY=p.y;
 movePastNets(p,roleX(p,clamp(p.x+p.vx*dt,12,W-12)),clamp(p.y+p.vy*dt,35,H-25));
 p.stride=((p.stride||0)+Math.hypot(p.x-prevX,p.y-prevY)*.145)%6;
 if(p.anim<=0&&p.vx*(p.facing||1)<-15)p.facing=Math.sign(p.vx);
}
function spacePlayers(dt){
 const players=g.players.flat().filter(p=>!p.out&&!p.keeper&&!p.changing);
 for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
  const a=players[i],b=players[j],minimum=a.side===b.side?25:18;
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dx)>=minimum||Math.abs(dy)>=minimum)continue;
  const distance=Math.hypot(dx,dy);
  if(distance>=minimum)continue;
  const ux=distance?dx/distance:dir(a.side),uy=distance?dy/distance:0;
  const shift=Math.min((minimum-distance)*.36,dt*44);
  for(const [p,sign] of [[a,-1],[b,1]]){
   if(p===g.owner||p===g.control)continue;
   movePastNets(p,roleX(p,clamp(p.x+ux*shift*sign,12,W-12)),clamp(p.y+uy*shift*sign,35,H-25));
  }
 }
}
function defaultFormationTarget(p,s,attacking,ball){
 const direction=dir(s),own=GOAL[s];
 if(p.index<3){
  if(p.index===X_ATTACK){
   const x=xBehindGoal(s),crossing=(x-p.x)*direction>3;
   const lane=p.y<MID?MID-42:MID+42;
   const clearing=crossing&&Math.abs(p.y-MID)<T.crease+7;
   return {x:clearing?p.x:x,y:crossing?lane:MID,speed:T.markSpeed};
  }
  return {x:GOAL[1-s]-direction*77,y:MID+(p.index-1)*93,speed:T.markSpeed};
 }
 if(p.index<6){
  const slot=p.index-4,stagger=slot===0?-T.midfieldSafetyDrop:attacking?T.midfieldWingAdvance:0;
  const x=g.transition[s]+direction*stagger;
  const retreating=!attacking&&(p.x-x)*direction>10;
  return {x,y:MID+slot*110,speed:(retreating?T.supportSpeed:T.supportSpeed*.82)+(s?g.level*4:0)};
 }
 const slot=p.index-7,scheme=g.plays[s].def;
 const shift=!attacking&&Math.abs(ball.x-own)<155?clamp((ball.y-MID)*.29,-26,26):0;
 const depth=scheme==='press'?85:scheme==='zone'?51:65;
 return {x:own+direction*(depth+Math.abs(slot)*13),y:MID+slot*65+shift,speed:T.markSpeed};
}

function moveTeams(dt){
 updateFaceoffChanges(dt);
 const b=g.owner||g.flight?.ball||g.loose;
 updateMidfieldShifts(dt,b);
 updateAttackCall();
 const guide=activePlayGuide();
 const assignments=guide?new Map():null;
 g.playTargets=assignments;
 const autoDefend=!g.career&&joy.id===null&&g.manual<=0;
 if(autoDefend&&(g.loose||g.pos)){
  const q=nearest(g.loose?groundBallCandidates(0,b):fielders(0),b);
  if(q&&(g.control.keeper||g.control.out||dist(q,b)+16<dist(g.control,b)))g.control=q;
 }
 for(const s of [0,1]){
  const all=fielders(s),d=dir(s),ownGoal=GOAL[s];
  const markers=s===0?assignments:null;
  const attacking=s===g.pos;
  const ballX=attacking?(g.owner?.x??g.flight?.from.x??b.x):b.x;
  const midfieldDepth=clamp((ballX-ownGoal)*d-(attacking?T.midfieldSupportGap:T.midfieldGoalSide),
   T.midfieldMinDepth,Math.abs(W/2-ownGoal)+T.midfieldAdvance);
  const midfieldTarget=ownGoal+d*midfieldDepth;
  const settle=attacking?1.65:T.midfieldRecoverRate*(1+(s?g.challenge*.45:0));
  g.transition[s]+=(midfieldTarget-g.transition[s])*(1-Math.exp(-dt*settle));
  const mobile=all.filter(p=>p.index>=3&&p.index<6);
  const eligible=(g.loose?groundBallCandidates(s,b):mobile).filter(p=>p!==g.control);
  const closest=nearest(eligible,b),previous=g.pressers[s];
  const chaser=closest&&eligible.includes(previous)&&dist(previous,b)<dist(closest,b)+(g.loose?8:24)?previous:closest;
  const manualControl=s===0&&!autoDefend;
  const defense=!attacking?defensivePlan(s,all,g.loose?chaser:null,manualControl):null;
  if(attacking)g.defensePlans[s]=null;
  const extra=attacking&&specialTeamRole(s)==='up'?manUpSet(s):null;
  if(!extra)g.manUpSets[s]=null;
  const set=attacking&&!extra&&!g.loose?offenseSet(s,all):null;
  if(!set)g.set[s]=null;
  const spots=set&&offensivePlaySpots(set);
  if(set)screenDefender(set,spots);
  g.pressers[s]=defense&&!g.loose?defense.press:chaser;
  const keeper=g.players[s][GOALIE],rushing=rushingGoalie(keeper);
  if(!keeper.out&&!rushing){
   goalie(keeper,b,dt);
   markers?.set(keeper,{x:GOAL[s]+d*6,y:keeper.y});
  }
  for(const p of rushing?[...all,keeper]:all){
   if(p===g.flight?.receiver){
    markers?.set(p,g.flight);
    walk(p,g.flight.x,g.flight.y,T.receiverSpeed,dt);continue;
   }
   if(p===g.control&&(!defense||manualControl||p.index<3||g.loose)){
    if(markers)markers.set(p,manualPlaySpot(p,b,guide,defense));
    const dash=g.dash>0&&p===g.owner;
    const speed=dash?T.dodgeSpeed:p===g.owner?T.carrierSpeed:T.playerSpeed;
    const move=dash?T.dodges[p.dodgeMove]:null;
    const x=move?move.forward:joy.x,y=move?move.lateral*g.split:joy.y;
    walk(p,p.x+x*100,p.y+y*100,speed*sprintSpeed(p)*Math.min(1,Math.hypot(x,y)),dt);
    continue;
   }
   if(p===g.owner){
    if(markers)markers.set(p,manualPlaySpot(p,b,guide,defense));
    if(p.index>=6&&g.held>(p.faceoffRow?1:.65)){outlet(p);continue;}
    cpuCarrier(p,dt);continue;
   }
   if(g.loose&&p===chaser){
    const spot=scoopTarget(p,b);
    walk(p,spot.x,spot.y,T.pressSpeed+(s?g.challenge*22:0),dt);continue;
   }
   const target=defense&&defensiveTarget(s,p,defense);
   if(target){
    markers?.set(p,target);
    const pressing=p===defense.press;
    const speed=(p===defense.slide?.defender?P.slideSpeed:
     pressing||p===defense.slide?.recover?T.supportSpeed:T.markSpeed*1.22)+(s?g.level*7+(p===defense.slide?.defender?g.challenge*16:0):0);
    walk(p,target.x,target.y,speed,dt);continue;
   }
   const playSpot=extra?manUpTarget(extra,p):set&&offenseSpot(set,p,spots);
   if(playSpot){
    markers?.set(p,playSpot);
    walk(p,playSpot.x,playSpot.y,T.supportSpeed+(s?g.challenge*17:0),dt);continue;
   }
   const spot=defaultFormationTarget(p,s,attacking,b);
   markers?.set(p,spot);
   walk(p,spot.x,spot.y,spot.speed,dt);
  }
 }
 spacePlayers(dt);
 const o=g.owner;
 if(!o||o.keeper&&!rushingGoalie(o)||g.held<.52||g.dash>0)return;
 const q=nearest(fielders(1-o.side).filter(p=>p!==g.control||autoDefend),o);
 const defending=matchRealismSkill(q,'defense');
 g.pressure=q&&dist(q,o)<18+(q.side?g.challenge*3:0)+defending*PLAYER_REALISM.checkReach?g.pressure+dt:0;
 if(!q)return;
 const cradling=o.cradleUntil>g.clock;
 const checkDelay=q.side?T.carrierCheckDelay+Math.max(.19,T.pressure+.35-g.level*.35)-g.challenge*.12:T.helpCheckDelay;
 const pressureTime=checkDelay*(q.side?g.difficulty.stripDelay:1)*(1-defending*PLAYER_REALISM.checkDelay);
 if(g.pressure>pressureTime+(cradling?T.cradleCheckDelay:0)){
  animate(q,'check');g.pressure=0;fx('check');
  if(q.side&&Math.random()<.14){penalty(1);return;}
  const checkOdds=q.side?(cradling?T.cradleCheckOdds:T.carrierCheckOdds):T.helpCheckSuccess-(cradling?T.checkCradleProtection:0);
  if(Math.random()<stickCheckChance(checkOdds+(q.side?Math.max(0,g.level)*.05:0)+clubCheckOdds(q.side,o.side)-skill(o,'stick')*.04+realismCheckEdge(q,o),q.side,.48)){creditPlayer(q,'checks');loose(o,'Checked',{player:o,defender:q});impact(o);}
 }
}

function turnover(msg){
 if(g.scrimmage){resetTeamPractice(msg+' · New rep');return;}
 const s=1-g.pos;
 const b=g.owner||g.loose||g.flight?.ball||goal(s);
 if(g.owner)recordPlayerTurnover(g.owner);
 const q=nearest(fielders(s),b)||g.players[s][GOALIE];
 take(q,msg);refereeCall(msg,b);
}
function refereeCall(label,spot,flag=false){
 g.referee={label,spot:{x:spot.x,y:spot.y},flag,until:g.clock+1.65};
 g.say=label;fx('whistle');
}
function penalty(s){
 if(g.scrimmage){resetTeamPractice('Penalty. New rep');return;}
 if(g.pen[s]>0)return;
 if(s===0&&g.career)changeCareerGrade(g.lineups[0][g.careerSlot],'penalty');
 const p=g.players[s][PENALTY_DEFENDER];p.out=true;p.vx=p.vy=0;g.pen[s]=T.penalty;
 if(g.owner===p){const mate=nearest(fielders(s),p);if(mate)take(mate,'Penalty, play on');}
 if(!g.career&&g.control===p)g.control=nearest(fielders(0),g.owner||p);
 g.check=0;g.shot=T.shotClock;
 refereeCall(s?'Slashing · Man up':'Slashing · Man down',p,true);
}
function exhibitionLeagueForMatch(club,opponent,homeLeague=franchiseLeague(club)){
 const awayLeague=franchiseLeague(opponent);
 if(homeLeague.team(opponent))return homeLeague;
 const source=id=>id===opponent?awayLeague:homeLeague;
 return {...homeLeague,teams:[...homeLeague.teams,awayLeague.team(opponent)],team:id=>source(id).team(id),
  full:id=>source(id).full(id),badge:id=>source(id).badge(id)};
}
function exhibition(club,opponent,beforeMatch,conditions,league=franchiseLeague(club)){
 activeSlot=null;
 L=exhibitionLeagueForMatch(club,opponent,league);season=L.getNew(club);
 if(collegeTeam(club)||collegeTeam(opponent))season.collegeRosterYear=COLLEGE_ROSTER_YEAR;
 $('season-label').textContent='EXHIBITION';
 const fixture={opponent,exhibition:true,conditions};
 if(beforeMatch)pickMatchJerseys(fixture,beforeMatch);
 else start(fixture);
}
function startShootaround(){
 L=League;
 const i=Math.floor(Math.random()*L.teams.length);
 const club=L.teams[i].id,opponent=L.teams[(i+1+Math.floor(Math.random()*(L.teams.length-1)))%L.teams.length].id;
 activeSlot=null;season=L.getNew(club);
 start({home:club,opponent,exhibition:true,practice:true});
}
function setUpShootaround(){
 g.players=formation();
 const shooter=g.players[0][0],keeper=g.players[1][GOALIE];
 for(const player of g.players.flat())player.out=player!==shooter&&player!==keeper;
 shooter.x=GOAL[1]-120;shooter.y=MID;
 g.practicePlayer=shooter;g.practiceDefender=g.players[1][7];g.practiceReset=0;
 g.camX=W-480;g.camY=MID-145;
 take(shooter,'Pull back and release to shoot');
}
function practiceResult(message){
 g.flight=null;g.say=message+' · Ball returning';
 g.practiceReset=.55;
}
function togglePracticeDefender(){
 if(!g?.practice||!g.running||matchNeedsLandscape())return;
 const defender=g.practiceDefender;
 defender.out=!defender.out;
 g.pressure=0;
 if(!defender.out){
  const shooter=g.practicePlayer,net=goal(1);
  const target=goalSideSpot(1,shooter,32);
  Object.assign(defender,{x:roleX(defender,target.x),y:target.y,vx:0,vy:0,facing:shooter.x<net.x?-1:1,anim:0});
 }
 g.say=defender.out?'Defender off':'Defender on · Dodge to make space';
 updateHud();
}
function updatePracticeDefender(defender,shooter,dt){
 defender.anim=Math.max(0,defender.anim-dt);
 const target=goalSideSpot(1,shooter,P.onBallGap,.08);
 walk(defender,target.x,target.y,T.markSpeed*1.18,dt);
 const inReach=dist(defender,shooter)<T.checkRange-5;
 g.pressure=g.owner===shooter&&inReach&&!g.dash?g.pressure+dt:0;
 if(g.pressure<T.pressure)return;
 animate(defender,'check');
 g.owner=aimDrag=null;
 g.pressure=0;
 practiceResult('Stick check');
 fx('check');
}
function updateShootaround(dt){
 const shooter=g.practicePlayer;
 g.elapsed+=dt;
 const dash=g.dash>0&&g.owner===shooter;
 const move=dash?T.dodges[shooter.dodgeMove]:null;
 const x=move?move.forward:joy.x,y=move?move.lateral*g.split:joy.y;
 const speed=(dash?T.dodgeSpeed:g.owner===shooter?T.carrierSpeed:T.playerSpeed)*Math.min(1,Math.hypot(x,y));
 walk(shooter,shooter.x+x*100,shooter.y+y*100,speed*sprintSpeed(shooter),dt);
 g.dash=Math.max(0,g.dash-dt);
 shooter.anim=Math.max(0,shooter.anim-dt);
 const keeper=g.players[1][GOALIE],defender=g.practiceDefender;
 keeper.anim=Math.max(0,keeper.anim-dt);
 goalie(keeper,g.flight?.ball||shooter,dt);
 if(!defender.out)updatePracticeDefender(defender,shooter,dt);
 if(g.flight)flight(dt);
 else if(g.practiceReset>0){
  g.practiceReset-=dt;
  if(g.practiceReset<=0)take(shooter,defender.out?'Pull back and release to shoot':'Dodge to create space');
 }
 camera(dt);
}
function resetTeamPractice(message){
 stopInput();
 g.players=formation();
 const defending=defendingPractice();
 g.drillStopped=false;
 const attackingSide=defending?1:0;
 for(const p of g.players[attackingSide])p.out=p.index>=6;
 const defendingSide=1-attackingSide;
 for(const p of g.players[defendingSide]){
  const midfield=p.index>=3&&p.index<3+(g.practiceDefenseMids??0);
  p.out=p.index<6&&!midfield;
  if(midfield){p.x=GOAL[defendingSide]+dir(defendingSide)*150;p.y=MID+(p.index-4)*60;}
 }
 for(const [i,x,y] of [[3,448,76],[FACEOFF,415,MID],[5,448,H-76]]){
  Object.assign(g.players[attackingSide][i],{x:attackingSide?W-x:x,y});
 }
 g.transition=[445,W-445];g.pressers=[null,null];g.dust=[];
 g.face=null;g.wait=g.freeze=g.slow=g.manual=g.dash=g.check=0;
 g.shot=T.shotClock;g.pos=attackingSide;
 g.camX=defending?0:W-480;g.camY=MID-145;
 newPossession();
 let carrier=g.players[0][g.career?g.careerSlot:FACEOFF];
 if(defending){
  const defender=g.players[0][g.career?g.careerSlot:6];
  carrier=g.players[1][0];
  Object.assign(defender,{x:GOAL[0]+90,y:MID-22});
  Object.assign(carrier,{x:defender.x+18,y:defender.y,facing:-1});
 }
 take(carrier,message);
}
function practiceKits(team){
 const home=jerseyColors(team,'home'),away=jerseyColors(team,'away');
 if(jerseyNumberColor(home.jersey)===jerseyNumberColor(away.jersey)){
  const contrast=jerseyNumberColor(home.jersey);
  away.jersey=contrast;
  away.helmet=contrast;
  away.trim=jerseyNumberColor(contrast);
  away.shorts=contrast;
 }
 return [home,away].map(uniform=>({...team,uniform}));
}
function start(fixture,restoring=false){
 if(!fixture)return;
 const quarterLength=fixture.showcase?60:matchSettings.minutes*60;
 const entryQuarter=fixture.careerEntryQuarter??1;
 const difficulty=difficultyForFixture(fixture);
 const allStar=fixture.allStar?allStarMatchSetup(fixture):null;
 const preparation=allStar?0:readinessBonus(fixture);
 const opening=!restoring&&entryQuarter>1?simulateFixture(fixture,Math.random,preparation,null,entryQuarter-1):null;
 g={fixture,preparation,showcase:!!fixture.showcase,teamPracticeMenu:fixture.teamPracticeMenu,teamDrill:fixture.teamDrill,readinessDrill:fixture.readinessDrill,scrimmage:!!fixture.scrimmage,career:!!fixture.career,careerSlot:fixture.career?careerPositions[season.player[2]]:null,exhibition:!!fixture.exhibition,practice:!!fixture.practice,teams:allStar?.teams??[L.team(season.club),L.team(fixture.opponent)],scores:opening?.scores??[0,0],quarter:entryQuarter,faceSpeed:T.faceMeterRate*matchSettings.faceMeterSpeed/100,quarterLength,time:quarterLength,
 cpuSpeedScale:matchSettings.cpuOpponentSpeed/100,realismPlayers:matchSettings.realism?new Map():null,sprint:{requested:null,active:false,players:new Map()},
 running:true,timeouts:MATCH_TIMEOUTS,stoppage:null,playerEnergy:new Map(),midfieldShifts:[null,null],midfieldCheckAt:[0,0],elapsed:0,clock:0,check:0,dodgeReadyAt:new Map(),pen:[0,0],dust:[],slow:0,freeze:0,shake:0,
 difficulty,challenge:difficulty.challenge,level:difficulty.level+Math.min(.28,(season.week+season.stage)*T.difficultyStep),
 stats:[0,1].map(()=>({goals:0,assists:0,shots:0,saves:0,balls:0,wins:0,passes:0,stops:0}))};
 const match=g;
 match.rivalryLevel=allStar?0:rivalryMatchup(season,fixture)?.level??0;
 if(match.career&&!match.scrimmage)match.careerGrade={score:58,passes:0};
 if(match.career&&!match.scrimmage&&!match.showcase){
  match.careerConnections=new Map();
  match.nextCareerPassCall=0;
 }
 applyTeamTheme(match.teams[0]);
 match.clubStyles=match.teams.map(team=>clubStyle(team.id));
 match.cpuTactics=allStar?coachTactics(allStarEvent().coaches[fixture.opponent]):match.showcase?COACH_TACTICS[0]:coachTactics(cpuCoachAssignment(fixture.opponent).name);
 if(!allStar&&!match.practice&&!match.scrimmage&&!match.showcase){
  const cap=difficulty.level+.53;
  match.level=clamp(match.level+(franchiseTeamRating(fixture.opponent)-87)*.055-preparation,-.55,cap);
 }
 const home=fixture.home||season.club;
 match.weather=matchWeather(L,fixture,season,home);
 const weatherBadge=$('match-weather');
 weatherBadge.hidden=match.weather.kind==='clear'&&!match.weather.windX;
 weatherBadge.textContent=weatherMatchLabel(match.weather);
 match.uniforms=match.scrimmage?practiceKits(match.teams[0]):match.teams.map((team,side)=>({...team,uniform:jerseyColors(team,fixture.jerseyKits?.[side]??(team.id===home?'home':'away'))}));
 if(match.showcase){
  match.uniforms.forEach((team,side)=>{team.uniform.helmet=team.helmet;team.uniform.trim=match.teams[side].accent;});
 }
 match.fieldLogo=null;
 for(const team of match.teams)TeamLogos.load(team.id).then(art=>{
  if(team.id===home)match.fieldLogo=art;
 }).catch(()=>{});
 g.lineups=allStar?.lineups??g.teams.map(team=>matchLineup(team.id));
 if(g.career)g.lineups[0][g.careerSlot]=season.player;
 if(matchSettings.realism&&!g.showcase&&!g.practice&&!g.scrimmage){
  const [home,away]=g.teams.map((team,side)=>allStar?lineupOverall(g.lineups[side]):franchiseTeamRating(team.id,g.lineups[side]));
  const edge=realismRatingEdge(home,away);
  g.realismEdge=[edge,-edge];
 }
 g.faceoffSpecialists=allStar?.faceoffSpecialists??g.teams.map((team,side)=>g.career&&side===0&&season.player[2]==='Faceoff'?null:faceoffSpecialist(team.id,injuryRound(),g.lineups[side]));
 if(!allStar&&activeSlot!==null&&!L.college&&!g.career&&!g.exhibition&&!g.practice&&!g.scrimmage){
  g.inboxUsage={starters:g.lineups[0].map(player=>player[3]),seconds:0,players:{}};
 }
 g.playerStats=opening?.playerStats??{};
 if(opening)g.stats=g.stats.map((stats,side)=>({...stats,...opening.stats[side]}));
 g.homeAppearances=new Set([...g.lineups[0].map(player=>player[3]),...(opening?.homeAppearances??[])]);
 for(const player of g.lineups.flat())playerAppearance(player);
 initializeLiveInjuries();
 g.plays=[loadPlaybook(),null];g.manUpSets=[null,null];g.flash=0;g.since=0;
 const drill=g.teamDrill?TEAM_DRILLS[g.teamDrill]:g.readinessDrill&&g.career?CAREER_DRILLS[season.player[2]]:null;
 if(g.practice)setUpShootaround();
 else if(g.teamDrill==='faceoff'||!g.scrimmage)faceoff();
 else {setPracticeDefense();resetTeamPractice(drill?.tip||'Offense vs defense');}
 const showSeasonRecords=!allStar&&!g.exhibition&&!g.showcase&&!g.practice&&!g.scrimmage;
 for(const [id,club] of [['home-code',g.teams[0]],['away-code',g.teams[1]]]){
  const item=$(id);
  item.setAttribute('role','img');
  const rankState=fixture.exhibition?null:season;
  const rankLeague=fixture.exhibition?franchiseLeague(club.id):L;
  const rank=allStar?null:collegeRankEntry(rankLeague,rankState,club.id);
  item.setAttribute('aria-label',(rank?(rank.region?rank.region+' ':'')+'number '+rank.rank+' ':'')+ (allStar?club.name:L.full(club.id)));
  item.innerHTML=mark(club.id);
  const brand=jerseyColors(club,'home',false);
  item.parentElement.style.setProperty('--club-color',brand.trim);
  item.parentElement.style.setProperty('--club-score-base',brand.jersey);
  $(id+'-short').innerHTML=(allStar?'':collegeRankBadge(rankLeague,rankState,club.id))+(club.short??club.id);
  const record=$(id+'-record');
  record.hidden=!showSeasonRecords;
  record.textContent=showSeasonRecords?seasonRecord(club.id):'';
  if(showSeasonRecords)record.setAttribute('aria-label',L.full(club.id)+' regular-season record '+record.textContent);
  else record.removeAttribute('aria-label');
 }
 document.body.classList.add('is-playing');
 $('match').classList.remove('is-warmup');
 $('match').classList.toggle('is-shootaround',g.practice);
 $('warmup-next').hidden=$('warmup-advance').hidden=true;
 $('match').classList.toggle('is-team-practice',g.scrimmage);
 $('practice-title').textContent=drill?.title||(g.scrimmage?'Team practice':'Shootaround');
 $('practice-exit').textContent=drill?'Leave Drill':g.scrimmage?'End practice':'Main menu';
 $('practice-score').hidden=!g.practice&&!g.scrimmage;
 $('practice-defender').hidden=!g.practice;
 $('practice-exit').hidden=true;
 $('office').hidden=true;$('match').hidden=false;$('match-overlay').hidden=true;$('sub-overlay').hidden=true;

 if(fixture.showcase)$('season-label').textContent='STATE CHAMPIONSHIP';
 if(opening){
  g.running=false;g.careerEntryPending=true;
  $('overlay-kicker').textContent='COACH CALLS YOUR NUMBER';
  $('overlay-title').textContent='Enter in Q'+entryQuarter;
  $('overlay-info').textContent='Score '+g.scores.join(' – ')+' · Earn a bigger role with your play.';
  $('overlay-button').textContent='Take the Field';
  $('match-overlay').hidden=false;
 }
 updateHud();draw();
 if(!restoring){
  clearMatchCheckpoint();saveMatchCheckpoint();
  if(!g.practice&&!g.scrimmage){$('match-overlay').hidden=true;showPregameBroadcast(g);}
 }
}
function openQuarterBreak(){
 recoverTeamEnergy(g.quarter===2?SHIFT_FATIGUE.halftimeRecovery:SHIFT_FATIGUE.breakRecovery);
 fx('break');
 g.subMessage='';
 if(g.quarter===2)showHalftimeBroadcast(g);
 else showSubstitutions('quarter');
}
function update(dt){
 if(!g?.running||matchNeedsLandscape())return;
 g.clock+=dt;
 if(g.teamDrill){
  const progress=teamDrillProgress();
  if(progress.success||g.clock>=WEEKLY_DRILL_SECONDS){finishTeamDrill(progress);return;}
 }else if(g.readinessDrill&&(careerDrillProgress().success||g.clock>=WEEKLY_DRILL_SECONDS)){finishWeeklyDrill();return;}
 updateThrowAim(dt);
 tickSprint(dt);
 if(g.practice){updateShootaround(dt);return;}
 if(g.menu)return;
 if(g.freeze>0){g.freeze-=dt;return;}
 if(g.slow>0){g.slow-=dt;dt*=.38;}
 updateOfficial(dt);
 g.shake=Math.max(0,g.shake-dt*11);
 if(g.wait>0){
  GoalSpotlight.celebrate(g,dt);
  g.wait-=dt;if(g.wait<=0){if(g.scrimmage)resetTeamPractice('Goal · New rep');
   else if(g.quarter===5)finishMatch();
   else if(g.time>0)faceoff();
   else if(g.quarter===4&&g.scores[0]!==g.scores[1])finishMatch();
   else openQuarterBreak();}
  return;
 }
 const defendingDrill=defendingPractice();
 if(g.scrimmage&&(g.owner?.side===(defendingDrill?0:1)||g.loose?.age>2.8)){
  resetTeamPractice(g.owner?.keeper?'Goalie save · New rep':'Defense stops the play · New rep');
  return;
 }
 if(g.face){
  if(!settleFaceoffFormation(dt))return;
  const f=g.face;
  if(f.winner!==null){
   f.reveal+=dt;
   if(f.reveal>=T.faceReveal)finishFaceoff(f.winner);
  }else{
   f.age+=dt;
   const active=Math.max(0,f.age-T.faceReady);
   f.value=1-Math.abs((active*g.faceSpeed)%2-1);
   if(g.career&&drawPlayer(0)[3]!==CAREER_PLAYER&&active>=.8){
    f.winner=Math.random()<clamp(.5+faceoffEdge()*4-g.difficulty.drawAdvantage,.08,.92)?0:1;
    g.say=f.winner?'Opponent wins the draw':'Team wins the draw';
   }else if(active>=T.faceTimeout)faceTap(true);
  }
  return;
 }
 if(beginLiveInjury())return;
 if(aimDrag)dt*=T.aimSlow;
 g.elapsed+=dt;g.held+=dt;
 for(const k of ['dash','manual','check'])g[k]=Math.max(0,g[k]-dt);
 g.since+=dt;g.flash=Math.max(0,g.flash-dt);
 for(const p of g.players.flat()){
  p.anim=Math.max(0,p.anim-dt);
  for(const k of ['burst','cpuCool','feedCool','screened','screenCool'])if(p[k]>0)p[k]-=dt;
 }
 const tick=dt*T.clockRate;
 if(g.inboxUsage&&g.quarter<5)trackStarterMinutes(Math.min(g.time,tick));
 for(const s of [0,1])if(g.pen[s]>0){
  g.pen[s]=Math.max(0,g.pen[s]-tick);
  const boxed=g.players[s][PENALTY_DEFENDER];
  walk(boxed,boxed.x,35,T.faceoffChangeSpeed,dt);
  if(!g.pen[s]){const p=g.players[s][PENALTY_DEFENDER];p.out=false;p.vx=p.vy=0;g.say='Penalty released';}
 }
 if(!g.scrimmage&&g.quarter<5)g.time=Math.max(0,g.time-tick);
 if(!g.time&&g.quarter<5&&g.flight?.kind!=='shot'){
  if(g.quarter===4&&g.scores[0]!==g.scores[1]){finishMatch();return;}
  openQuarterBreak();return;
 }
 g.shot=Math.max(0,g.shot-tick);
 if(!g.shot&&!g.flight){turnover('Shot clock violation');return;}
 moveTeams(dt);
 tickMatchFatigue(dt);
 if(g.flight)flight(dt);else if(g.loose)roll(dt);
 if(g.owner&&(!g.owner.keeper||rushingGoalie(g.owner))&&[0,1].some(j=>
  (!g.owner.keeper||j!==g.owner.side)&&dist(g.owner,goal(j))<T.crease))turnover('Crease violation');
 camera(dt);
}
const LIVE_STAT_GROUPS={
  offense:[['goals','G','Goals'],['assists','A','Assists'],['shots','SH','Shots'],['shootingRate','SH%','Shooting percentage'],['balls','GB','Ground balls'],['turnovers','TO','Turnovers']],
  defense:[['caused','CTO','Caused turnovers'],['balls','GB','Ground balls'],['checks','DIS','Disruptions'],['goals','G','Goals'],['assists','A','Assists'],['turnovers','TO','Turnovers']],
  goalie:[['saves','SV','Saves'],['goalsAllowed','GA','Goals allowed'],['saveRate','SV%','Save percentage'],['balls','GB','Ground balls'],['caused','CTO','Caused turnovers'],['turnovers','TO','Turnovers']],
  draws:[['wins','FOW','Faceoff wins'],['faceoffs','FO','Faceoffs taken'],['faceoffRate','FO%','Faceoff win percentage'],['balls','GB','Ground balls'],['caused','CTO','Caused turnovers'],['turnovers','TO','Turnovers']]
};
const LIVE_STAT_ROLES={'Defense':'defense','Long Stick Midfield':'defense','Defensive Midfield':'defense',Goalie:'goalie',Faceoff:'draws'};
function updateLivePlayerStats(){
 const panel=$('live-player-stats');
 const eligible=!g.exhibition&&!g.practice&&!g.scrimmage&&!g.showcase&&!g.teamDrill&&!g.readinessDrill;
 const hidden=!eligible;
 if(panel.hidden!==hidden)panel.hidden=hidden;
 if(!eligible)return;
 const carrier=g.owner&&!g.owner.out?g.owner:null;
 const row=g.career?season.player:carrier&&matchPlayerRow(carrier);
 const [number,name,position,id]=row??[];
 const stats=g.playerStats[id]??{};
 const group=row?LIVE_STAT_GROUPS[LIVE_STAT_ROLES[position]??'offense']:[];
 const values=group.map(([key])=>playerStatValue(stats,key)??(key.endsWith('Rate')?'—':0));
 const status=!row?(g.face?'Faceoff':g.wait?'Goal scored':g.flight?'Ball in flight':'Loose ball'):'';
 const heading=name??status;
 const side=g.career?'0':String(carrier?.side??'');
 const team=side===''?null:g.teams[Number(side)];
 const context=row?[number&&number!=='–'?'#'+number:null,positionShort[position]??position,team?.short??team?.id].filter(Boolean).join(' · '):'';
 const signature=[id,heading,context,side,...values].join('|');
 if(g.livePlayerStatsSignature===signature)return;
 g.livePlayerStatsSignature=signature;
 const who=$('live-player-name');
 who.textContent=heading;
 who.title=heading;
 const contextLine=$('live-player-context');
 if(contextLine)contextLine.textContent=context;
 panel.dataset.carrierSide=side;
 panel.style.setProperty('--live-card-accent',team?teamThemeColors(team).accent:'');
 $('live-player-numbers').innerHTML=group.map(([,short,label],index)=>
  '<div><dt><abbr title="'+label+'">'+short+'</abbr></dt><dd>'+values[index]+'</dd></div>').join('');
}
function updateHud(){
 updateSprintHud();
 updateMidfieldHud();
 updateFieldPlayCall();
 updateGoalieRushHud();
 updateCareerGradeHud();
 updateLivePlayerStats();
 if(g.teamDrill||g.readinessDrill)$('practice-total').textContent=Math.max(0,Math.ceil(WEEKLY_DRILL_SECONDS-g.clock))+'s · '+
  (g.teamDrill?teamDrillProgress().label:careerDrillProgress().label);
 else if(g.warmupMatch){
  const offense=defendingPractice()?1:0,defense=1-offense;
  $('practice-total').textContent=g.stats[offense].goals+' goals · '+g.stats[offense].shots+' shots · '+g.stats[defense].saves+' saves';
  $('warmup-next').disabled=g.owner?.side!==0||!g.running||g.menu;
 }else if(g.scrimmage)$('practice-total').textContent=g.stats[0].goals+' goals · '+g.stats[0].shots+' shots · '+g.stats[1].saves+' saves';
 if(g.practice){
  const tally=g.scores[0]+' goals · '+g.stats[0].shots+' shots';
  $('practice-total').textContent=tally;
  $('possession').textContent=g.teams[0].name.toUpperCase();
  $('call').textContent=g.say;
  $('shoot').textContent='Shoot';
  const cooldown=dodgeTimeRemaining(g.owner),defenderOn=!g.practiceDefender.out;
  $('shoot').disabled=!g.owner;$('pass').disabled=false;
  $('dodge').textContent=cooldown>0?cooldown.toFixed(1)+'s':dodgeLabel();
  $('dodge').disabled=!g.owner||cooldown>0;
  $('practice-defender').setAttribute('aria-pressed',String(defenderOn));
  $('practice-defender').textContent='Defender '+(defenderOn?'On':'Off');
  return;
 }
 const secs=Math.ceil(g.time),t=aimDrag?plan():null,role=specialTeamRole(0);
 const pen=role?Math.ceil(Math.max(...g.pen)):Math.ceil(Math.min(...g.pen));
 $('match').dataset.ballSide=g.face||g.loose||g.wait?'':String(g.pos);
 $('shot-clock').classList.toggle('urgent',g.shot<=8);
 $('home-score').textContent=g.scores[0];$('away-score').textContent=g.scores[1];
 $('game-clock').textContent=g.quarter===5?'SD':Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
 $('quarter').textContent=g.quarter===5?'OT':'Q'+g.quarter;
 $('possession').textContent=pen?(role?.toUpperCase()||'EVEN')+' '+pen:g.face?'FACEOFF':g.loose?'LOOSE':g.pos?'DEFENSE':'YOUR BALL';
 $('call').textContent=t?.label||(t?.kind==='shot'?(!t.onGoal?'Shot aimed wide':!L.college&&dist(g.owner,t)>T.arc?'2-point shot':'On target'):t?(t.receiver?'Pass to '+matchPlayerRow(t.receiver)[1]:receiverFor(g.owner,t)?'Lead pass':'No one can reach that'):g.say);
 $('shot-clock').textContent=':'+String(Math.ceil(g.shot)).padStart(2,'0');
 $('pass').textContent=g.face?'Tap':g.loose?'Scoop':g.pos?'Switch':g.career&&g.owner!==g.control?'Call pass':g.owner?.keeper&&!rushingGoalie(g.owner)?'Clear':'Pass';
 $('pass').disabled=faceoffSettingUp()||!!(g.career&&(g.pos&&!g.loose&&!g.face||g.control.out));
 $('shoot').textContent=g.face?'Draw':g.loose?'Scoop':g.pos?'Check':g.owner?.keeper&&!rushingGoalie(g.owner)?'Clear':'Shoot';
 $('shoot').disabled=faceoffSettingUp()||!!(g.career&&(g.control.out||!g.face&&!g.pos&&!g.loose&&g.owner!==g.control));
 const dodgeCooldown=dodgeTimeRemaining(g.owner);
 $('dodge').textContent=dodgeCooldown>0?dodgeCooldown.toFixed(1)+'s':dodgeLabel();
 const book=$('plays');
 book.hidden=!!g.practice;
 book.disabled=!g.running||g.wait>0||GoalReplay.active();
 book.setAttribute('aria-label',role?'Open man-'+role+' playbook':'Open playbook');
 $('timeout').disabled=!canCallTimeout();
 $('timeout').textContent='TO '+g.timeouts;
 $('dodge').disabled=!!(g.face||g.wait||g.pos||dodgeCooldown||!g.owner||g.owner.keeper||g.career&&g.owner!==g.control);
}
function recordFranchiseMatch(){
 const firstNewGame=season.regular.length,firstNewPlayoff=season.playoffs.length;
 const finalRegularGame=season.week===regularSeasonLength(season)-1;
 L.finish(season,g.scores[0],g.scores[1],id=>franchiseTeamRating(id),{deferPlayoffs:true});
 if(finalRegularGame)season.awardsCeremony={page:0,canContinue:false};
 const playedIndex=season.regular.findIndex((game,index)=>index>=firstNewGame&&(game.a===season.club||game.b===season.club));
 savePlayerStats(playedIndex);
 if(playedIndex>=0)syncLeaderGames(playedIndex);
 const edition=finalizeAwards();
 if(season.finished)queueChampionshipCeremony(edition,g);
 awardMatchXP();updateMatchMorale();season.lastStats=g.stats[0];
 checkStarterTradeRequests(g,playedIndex>=0);
 recordFranchiseInjuries(firstNewGame,firstNewPlayoff,g);
 runCpuRosterWindow();
 refreshPlayerHall();
 reviewCoachingOffseason();
 ensureAllStarEvent();
 g.saved=Franchise.save(activeSlot,season);
}
function finishMatch(){
 fx('final');
 g.running=false;g.finished=true;stopInput();
 const a=g.stats[0];
 if(!g.exhibition&&!g.practice&&!g.scrimmage&&!g.recorded){
  g.recorded=true;
  if(g.fixture.allStar)g.saved=recordAllStarResult(g);
  else if(g.showcase)g.saved=finishCareerShowcase();
  else if(g.career)recordCareerGame();
  else recordFranchiseMatch();
 }
 const finalLabel=g.fixture.allStar?'ALL-STAR GAME FINAL':g.showcase?'STATE CHAMPIONSHIP FINAL':g.exhibition?'EXHIBITION FINAL':'FINAL';
 const status=!g.exhibition&&!g.saved?'STORAGE UNAVAILABLE':g.simulatedRemainder?'REST SIMULATED':!g.fixture.allStar&&!g.exhibition&&!g.showcase?'PLAYER XP EARNED':'';
 $('overlay-kicker').textContent=finalLabel+(status?' · '+status:'');
 $('overlay-title').textContent=g.scores.join(' – ');
 const playerLine=g.career?g.playerStats[CAREER_PLAYER]:null;
 $('overlay-info').textContent=g.showcase?'Recruit grade '+playerCareer.showcase.grade+'/100 · '+playerLine.goals+' goals · '+playerLine.assists+' assists · '+playerLine.balls+' ground balls':playerLine?playerLine.goals+' goals · '+playerLine.assists+' assists · '+playerLine.checks+' checks · +'+g.careerXP+' XP':a.goals+' goals · '+a.assists+' assists · '+a.shots+' shots · '+a.saves+' saves · '+a.balls+' ground balls · '+a.wins+' faceoff wins';
 if(g.careerGrade)$('overlay-info').textContent+=' · Teammate Grade '+careerGradeLetter(g.careerGrade.score);
 if(g.careerInjury)$('overlay-info').textContent+=' · '+g.careerInjury.label+' ('+injuryAvailability(g.careerInjury)+')';
 $('overlay-button').textContent=g.showcase?'View College Offers':g.exhibition?'Main menu':g.career?'Back to Career':(pendingCeremonyLabel()||'Back to clubhouse');
 $('match-overlay').hidden=false;updateHud();
 clearMatchCheckpoint();
}
function leave(){
 closeMatchBroadcast();clearMatchCheckpoint();
 GoalSpotlight.update(null);
 const allStar=g.fixture.allStar,quick=g.exhibition,career=g.career,drill=g.readinessDrill,teamMenu=g.teamPracticeMenu;
 closePlaybook();closeMidfieldMenu();g=null;stopInput();$('sub-overlay').hidden=true;
 document.body.classList.remove('is-playing');
 $('match').classList.remove('is-shootaround','is-team-practice','is-warmup');$('practice-exit').hidden=true;
 $('match').hidden=true;
 if(career){season=null;if(drill)careerTab='preparation';FranchiseMenu.show('career');return;}
 if(quick){
  season=null;$('season-label').textContent='FRANCHISE';FranchiseMenu.show();return;
 }
 $('office').hidden=false;
 if(allStar){openAllStar(season.year||1,'gameday');return;}
 view=drill?'preparation':teamMenu?'team-drills':'gameday';render();
}
function pause(){
 GoalReplay.cancel();
 if(!g||g.finished||!g.running)return;
 if(g.practice||g.scrimmage){
  if(g.menu)closePlaybook();
  stopInput();g.running=false;
  $('overlay-kicker').textContent=g.warmupMatch?'PREGAME WARMUP':g.scrimmage?'TEAM PRACTICE':'SHOOTAROUND';
  $('overlay-title').textContent='Paused';
  $('overlay-info').textContent='';
  $('overlay-button').textContent='Resume';
  $('practice-exit').hidden=false;$('match-overlay').hidden=false;
  return;
 }
 if(g.menu)closePlaybook();
 showSubstitutions('pause');
}
$('pause').onclick=pause;
$('practice-defender').onclick=togglePracticeDefender;
$('dodge').addEventListener('click',event=>{
 if(event.detail===0&&g?.running&&!g.menu&&!g.wait&&!matchNeedsLandscape())dodge();
});
$('practice-exit').onclick=leave;
$('overlay-button').onclick=()=>{
 if(!g||$('match-overlay').hidden)return;
 if(g.liveIncident){continueInjuryPopup();return;}
 if(g?.careerEntryPending){g.careerEntryPending=false;g.running=true;$('match-overlay').hidden=true;return;}
 if((g?.practice||g?.scrimmage)&&!g.running&&!g.finished){
  g.running=true;$('match-overlay').hidden=true;$('practice-exit').hidden=true;return;
 }
 if(g.finished)leave();
};
function fx(key,side){
 StadiumAudio.cue(key,side,g);
 if(['goal','check','save'].includes(key))navigator.vibrate?.(key==='goal'?[50,45,90]:25);
}
function dust(p){
 for(let i=0;i<10&&g.dust.length<T.particleLimit;i++)g.dust.push({x:p.x,y:p.y,dx:Math.random()*38-19,dy:-Math.random()*35,born:g.clock});
}
function impact(p){g.shake=T.shake;dust(p);}
function label(text,y,size,col){
 cx.font=size+'px '+getComputedStyle(document.body).getPropertyValue('--pixel');
 cx.textAlign='center';cx.fillStyle=col;cx.fillText(text,240,y);
}
function drawFaceoff(){
 const f=g.face,done=f.winner!==null,ready=f.age>=T.faceReady;
 const color=done&&f.winner? '#ff967e':mint;
 const progress=clamp(f.reveal/T.faceReveal,0,1);
 const burst=1-Math.pow(1-progress,3);
 box(90,43,300,204,'#081623');
 box(92,45,296,200,'#193748');
 box(94,47,292,25,'#112738');
 label(g.quarter===5?'OVERTIME FACEOFF':'FACEOFF',64,14,white);
 box(95,74,290,91,'#215f4b');
 box(239,74,2,91,'#78af8d');
 ring(240,121,35,'#78af8d',2);
 for(const side of [0,1]){
  const sign=side?1:-1,won=done&&f.winner===side;
  const settle=clamp(f.age/T.faceReady,0,1);
  const x=240+sign*(42+(1-settle)*35+(won?burst*24:done?-Math.sin(progress*Math.PI)*8:0));
  cx.save();cx.translate(x,145);cx.scale(2,2);
  sprite(cx,{x:0,y:0,side,facing:side?-1:1,anim:done?1-progress:.85+.15*settle,action:done?(won?'catch':'check'):'scoop'},g.uniforms[side],false,false,g.clock,drawPlayer(side));
  cx.restore();
  const player=drawPlayer(side),surname=player[1].split(' ').at(-1);
  cx.font='10px '+getComputedStyle(document.body).getPropertyValue('--pixel');
  cx.textAlign='center';cx.fillStyle=white;
  cx.fillText(surname+(player[2]==='Faceoff'?' · FO':''),240+sign*78,158,137);
 }
 const ballX=240+(done?(f.winner?1:-1)*burst*49:0);
 const ballY=135-(done?Math.sin(progress*Math.PI)*18:0);
 box(ballX-4,ballY-4,9,9,ink);box(ballX-2,ballY-2,5,5,white);
 const left=112,width=256,y=188,zone=width*faceoffWindow();
 box(left-2,y-2,width+4,19,'#081623');
 box(left,y,width,15,'#3a5265');
 for(let i=1;i<8;i++)box(left+i*width/8,y+11,1,4,'#7b94a4');
 box(240-zone,y,zone*2,15,done?color:mint);
 box(239,y,2,15,'#d5ffef');
 const marker=left+width*f.value;
 box(marker-4,y-5,9,25,ink);
 box(marker-2,y-3,5,21,done?color:gold);
 label(done?(f.winner?'DRAW LOST':'DRAW WON'):ready?'TAP IN GREEN':'GET SET',226,14,done?color:white);
}
const leagueTurfBadge=document.createElement('canvas');
leagueTurfBadge.width=16;leagueTurfBadge.height=19;
let leagueTurfBadgeReady=false;
const leagueBadgeImage=new Image();
leagueBadgeImage.onload=()=>{
 const painter=leagueTurfBadge.getContext('2d');
 painter.imageSmoothingEnabled=false;
 painter.drawImage(leagueBadgeImage,0,0,16,19);
 leagueTurfBadgeReady=true;
};
leagueBadgeImage.src='./pll-field-reference.png';
function drawTurfMarks(art){
 cx.save();
 cx.globalAlpha=.76;
 if(art){
  const scale=88/Math.max(art.width,art.height);
  const width=Math.round(art.width*scale),height=Math.round(art.height*scale);
  cx.drawImage(art.buffer,art.left,art.top,art.width,art.height,
   Math.round((W-width)/2),Math.round(MID-height/2),width,height);
 }
 if(!L.college&&leagueTurfBadgeReady){
  cx.drawImage(leagueTurfBadge,W/2+100,53,24,29);
 }
 cx.restore();
}
function drawBallCarrierMarker(player){
 if(!player||player.out||g.face||g.flight||g.loose||g.wait)return;
 const x=Math.round(player.x),y=Math.round(player.y)+1;
 cx.beginPath();
 for(const [index,[dx,dy]] of [[-15,0],[-8,-8],[8,-8],[15,0],[8,8],[-8,8]].entries()){
  if(index===0)cx.moveTo(x+dx,y+dy);else cx.lineTo(x+dx,y+dy);
 }
 cx.closePath();
 cx.fillStyle=player.side?'#ffd59117':'#9affdf17';cx.fill();
 cx.strokeStyle=player.side?'#ffd59199':'#9affdfb3';cx.lineWidth=1.3;cx.stroke();
}

function pixelCamera(){
 const p=g.owner||g.control;
 return p?{x:Math.round(p.x)-Math.round(p.x-g.camX),y:Math.round(p.y)-Math.round(p.y-g.camY)}:
  {x:Math.round(g.camX),y:Math.round(g.camY)};
}
function draw(){
 cx.save();
 const {x:camDX,y:camDY}=pixelCamera();
 box(0,0,480,290,'#192e2d');
 cx.translate(-camDX,-camDY);
 StadiumScene.drawWorld(cx,g,camDX,camDY);
 cx.drawImage(L.college?collegeField:field,0,0);
 StadiumScene.drawTouchline(cx,g,camDX,camDY);
 drawTurfMarks(g.fieldLogo??g.warmupMatch?.fieldLogo);
 if(g.weather.kind!=='clear')box(camDX,camDY,canvas.width,canvas.height,g.weather.kind==='rain'?'#365a752d':'#bddeeb29');

 for(const s of [0,1])net(s,g.wait&&s!==g.scored?Math.round(8*g.wait/T.goalPause*Math.abs(Math.sin(g.clock*19))):0);
 g.dust=g.dust.filter(q=>g.clock-q.born<.36);
 for(const q of g.dust){const t=g.clock-q.born;box(q.x+q.dx*t,q.y+q.dy*t,3,2,'#d5cb92');}
 drawBallCarrierMarker(g.owner);
 const onField=g.players.flat().filter(p=>!p.out);
 const official=g.practice?null:g.official;
 const actors=official?[...onField,official]:onField;
 actors.sort((a,b)=>a.y-b.y);
 for(const p of actors){
  if(p===official)officialSprite(cx,p,g.referee?.until>g.clock?g.referee:null,T.fieldSpriteScale);
  else if(g.liveIncident?.player===p&&!g.liveIncident.replaced)drawInjuryFall(cx,p);
  else sprite(cx,p,g.uniforms[p.side],p===g.control,p===g.owner,g.clock,matchPlayerRow(p),undefined,T.fieldSpriteScale);
 }
 drawPlayGuide(camDX,camDY);
 drawPenalizedPlayers();
 let b=g.flight?.ball||g.loose;
 // Blend the visible release from the pocket without moving the collision path.
 if(g.flight?.release){
  const f=g.flight,k=Math.pow(1-f.u,3);
  b={x:b.x+(f.release.x-(f.u?f.ox:b.x))*k,y:b.y+(f.release.y-(f.u?f.oy:b.y))*k};
 }
 if(g.flight?.side===0&&g.flight.kind==='pass')dottedPath(g.flight,'#fff9d4',g.flight.u);
 if(b){
  const h=g.loose?Math.abs(Math.sin(b.age*16))*9*Math.exp(-b.age*2):0;
  if(g.loose)ring(b.x,b.y,10,gold);
  box(b.x-3,b.y-h-3,7,7,ink);box(b.x-2,b.y-h-2,5,5,gold);box(b.x-1,b.y-h-2,3,3,white);
 }
 preview(plan());cx.restore();
 drawMatchWeather(cx,g.weather,g.clock,canvas.width,canvas.height);
 if(g.face){
  if(!faceoffSettingUp())drawFaceoff();
 }
}
let last=0,display=0,checkpointTime=0;
function frame(now){
 if(document.hidden){
  last=0;
  requestAnimationFrame(frame);
  return;
 }
 const dt=last?Math.min(.045,(now-last)/1000):0;
 last=now;
 updateShotMeter(now);
 StadiumAudio.update(g,dt);
 GoalReplay.track(g);
 const canDraw=g&&!matchNeedsLandscape();
 if(canDraw){
  if(g.liveIncident?.fall>0){updateInjuryFall(dt);draw();}
  else if(g.running&&!GoalReplay.play(g,cx,dt)){update(dt);draw();if(!g.liveIncident)GoalReplay.record(g,canvas,now);}
  StadiumScene.drawRail(g,now);
  if(now-display>80){updateHud();display=now;}
  if(g.running&&now-checkpointTime>2200){saveMatchCheckpoint();checkpointTime=now;}
 }
 GoalSpotlight.update(canDraw?g:null);
 requestAnimationFrame(frame);
}
$('season-label').textContent='FRANCHISE';
document.addEventListener('DOMContentLoaded',()=>{
 if(!restoreMatchCheckpoint())FranchiseMenu.show('title');
 requestAnimationFrame(frame);
},{once:true});
