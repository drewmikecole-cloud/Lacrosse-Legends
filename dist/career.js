'use strict';

const CAREER_KEY='lacrosse-legends-player-career-v1';
const CAREER_PLAYER='career-player';
const careerPositions={Attack:0,Midfield:4,Defense:7};
let playerCareer=null,careerTab='overview',careerNotice='';
function careerRecord(state=playerCareer){
 const rows=[...state.regular,...state.playoffs].filter(game=>game.a===state.club||game.b===state.club);
 const wins=rows.filter(game=>(game.x>game.y?game.a:game.b)===state.club).length;
 return wins+'–'+(rows.length-wins);
}
function careerMatchup(state,league,fixture){
 function clubTile(id){
  const team=league.team(id);
  const record=league.standings(state,team.conference).find(row=>row.id===id);
  return '<div class="matchup-team" style="'+teamMatchupColors(team)+'"><div class="matchup-identity">'+
   matchupIdentity(league.badge(id),{rank:collegeRankBadge(league,state,id),name:league.full(id),
    record:record?record.w+'–'+record.l:'0–0'})+'</div></div>';
 }
 const injury=careerInjury(state),role=careerRole(state);
 const gameLabel=role==='starter'?'Play Game':role==='rotation'?'Play Second Half':'Play Fourth Quarter';
 const play=injury?'<button class="primary" data-franchise="career-sim-recovery">'+(injury.kind==='season'?'Sim Rest of Season':'Sim Until Cleared')+'</button>':
  '<button class="primary" data-franchise="career-play">'+gameLabel+'</button>';
 const rehabLink=state.rehabResults?.length?'<button class="quiet" data-career-tab="rehab">Recovery Results</button>':'';
 return '<section class="card gameday-matchup career-content"><header class="matchup-header"><h2>Game Day</h2><span class="matchup-label">'+escapeRoster(fixture.label)+'</span>'+rivalryButton(state,fixture,true)+'<button class="quiet career-chemistry-link" type="button" data-career-tab="chemistry">Chemistry</button></header>'+
  '<div class="matchup-content"><div class="fixture matchup-board">'+clubTile(state.club)+'<b class="matchup-vs">VS</b>'+clubTile(fixture.opponent)+'</div>'+(injury?careerMedicalStrip(state,injury):gameDayPreparation(fixture,state))+
  gameDayNews(state,league,fixture,true)+'</div><footer class="matchup-actions"><span class="career-depth">'+careerRoleLabels[role]+' · Coach trust '+careerCoachTrust(state)+'%</span>'+rehabLink+play+'</footer></section>';
}

function careerSkin(state=playerCareer){
 const value=state?.playerSkins?.[CAREER_PLAYER];
 return Number.isInteger(value)&&coachSkin[value]?value:portraitSeed(CAREER_PLAYER)%coachSkin.length;
}
function careerFaceAppearance(){return coachAppearance({...playerCareer?.playerFace,skin:careerSkin()});}
function careerFaceFromForm(form){
 return coachAppearance(Object.fromEntries([...form.querySelectorAll('[data-coach-look]')].map(select=>
  [select.dataset.coachLook,Number(select.value)])));
}
function saveCareerFace(state,form){
 const appearance=careerFaceFromForm(form);
 state.playerFace=appearance;
 (state.playerSkins??={})[CAREER_PLAYER]=appearance.skin;
}
function careerFaceMarkup(){
 return '<canvas class="coach-portrait" data-career-face width="28" height="30" role="img" aria-label="Player face preview"></canvas>';
}
function paintCareerPortraits(root){
 const faceTeam=playerCareer?careerLeague(playerCareer).team(playerCareer.club):SHOWCASE_CLUBS[0];
 for(const canvas of root.querySelectorAll('[data-career-face]')){
  const form=canvas.closest('form');
  paintCoachPortrait(canvas,form?careerFaceFromForm(form):careerFaceAppearance(),faceTeam);
 }
 if(!playerCareer)return;
 const row=playerCareer.player,team=careerLeague(playerCareer).team(playerCareer.club);
 const coach=root.querySelector('.career-coach .coach-portrait');
 if(coach){
  const seed=portraitSeed(sharedClubCoachName(team.id)+team.id);
  const appearance=Object.fromEntries(Object.entries(coachLooks).map(([key,looks],index)=>[key,(seed>>>(index*5))%looks.length]));
  paintCoachPortrait(coach,appearance,team);
 }
 for(const canvas of root.querySelectorAll('.career-avatar')){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,44,44);
  c.imageSmoothingEnabled=false;
  const editor=canvas.closest('#career-edit');
  const editNumber=editor?.elements.number.value;
  const tone=editor?careerFaceFromForm(editor).skin:careerSkin();
  const number=/^\d{1,2}$/.test(editNumber)?editNumber:row[0];
  sprite(c,{x:12,y:38,facing:1,side:0},{...team,uniform:jerseyColors(team,'home')},false,false,0,[number,...row.slice(1)],tone);
 }
}
function updateCareerPlayer(form){
 if(!playerCareer)return 'Start a career first.';
 const name=form.elements.playerName.value.trim().replace(/\s+/g,' ');
 const number=form.elements.number.value;
 if(!name)return 'Enter a player name.';
 if(!/^\d{1,2}$/.test(number))return 'Choose a jersey number from 0 to 99.';
 const [,,position,id]=playerCareer.player;
 playerCareer.player=[String(Number(number)),name.slice(0,24),position,id];
 saveCareerFace(playerCareer,form);
 careerTab='player';
 careerNotice=saveCareer()?'Player saved.':'Updated for this session. Browser storage is unavailable.';
 return '';
}
const careerUpgradeBenefits={speed:'Faster cuts',power:'Faster throws',stick:'Control & checks',accuracy:'Tighter shots'};
function careerUpgrades(row,rating,xp,levels){
 return '<section class="card career-content player-training career-upgrade-panel"><header class="matchup-header"><h2>Upgrades</h2><button class="quiet" type="button" data-career-tab="edit">Edit Player</button></header>'+
  '<div class="career-training-body">'+careerMedicalStrip(playerCareer,careerInjury(playerCareer))+'<p class="training-xp"><b>'+xp+' XP available</b>'+
  (careerNotice?'<span class="career-upgrade-status" role="status">'+escapeRoster(careerNotice)+'</span>':'')+
  '<span>'+rating+' OVR</span></p>'+
  careerBuildOptions(row)+'<div class="training-tree">'+TRAINING_TREES.field.map(([key,name,description])=>{
   const level=levels[key]||0,cost=trainingCost(level),max=level>=T.levelCap;
   return '<section title="'+escapeRoster(description)+'"><div><strong>'+name+'</strong><small>'+careerUpgradeBenefits[key]+'</small></div><div class="training-price">'+
    '<span>Lv '+level+'/'+T.levelCap+'</span><button type="button" class="quiet" data-career-upgrade="'+key+'"'+(max||xp<cost?' disabled':'')+'>'+(max?'Max':cost+' XP')+'</button></div></section>';
  }).join('')+'</div></div></section>';
}
function careerEditor(row){
 return '<section class="card career-content career-edit-panel"><header class="matchup-header"><h2>Edit Player</h2><button class="quiet" type="button" data-career-tab="player">Back</button></header>'+
  '<form id="career-edit" class="career-editor" novalidate><div class="career-edit-previews">'+careerFaceMarkup()+
  '<canvas class="career-avatar career-edit-avatar" width="44" height="44" role="img" aria-label="Jersey preview"></canvas></div>'+
  '<div class="career-edit-fields"><label>Name<input name="playerName" type="text" maxlength="24" value="'+escapeRoster(row[1])+'" required></label>'+
  '<label>Jersey number<input name="number" type="text" inputmode="numeric" maxlength="2" value="'+escapeRoster(row[0])+'" required></label>'+
  '<fieldset><legend>Face and hair</legend>'+coachAppearanceInputs(careerFaceAppearance())+'</fieldset></div><footer><p class="game-menu-error" id="career-edit-error" role="status"></p><button class="primary" type="submit">Save changes</button></footer></form></section>';
}

function renderCareerMenu(){
 if(!playerCareer)return careerCreationMarkup();
 if(playerCareer.entry)return careerEntryMarkup(playerCareer);
 const state=playerCareer,league=franchiseLeague(state.club),fixture=league.nextFixture(state),row=state.player;
 const team=league.team(state.club),xp=state.xp,levels=state.training?.[CAREER_PLAYER]||{},rating=careerOverall(levels,state.baseOverall);
 const headline='<button type="button" class="hero career-player" style="--club-color:'+team.color+'" data-career-tab="player" aria-label="Open player upgrades and editing">'+
  '<span class="hero-art"><canvas class="career-avatar" width="44" height="44" aria-hidden="true"></canvas></span>'+
  '<span class="hero-copy"><span class="kicker">'+careerYearLabel(state)+'</span><strong class="career-player-name">'+escapeRoster(row[1])+'</strong>'+
  '<span class="career-player-info">#'+escapeRoster(row[0])+' · '+escapeRoster(row[2])+' · '+escapeRoster(league.full(state.club))+'</span>'+
  '<span class="clubhouse-status"><b class="clubhouse-record">'+rating+' OVR</b><b class="clubhouse-record">'+xp+' XP</b></span></span></button>';
 const selected=careerTab==='edit'?'player':careerTab==='chemistry'?'coach':['preparation','press','rehab','portal','rivalries'].includes(careerTab)?'overview':careerTab;
 const tabs='<nav class="tabs career-tabs" aria-label="Career views">'+[['overview','Game Day'],['stories','Stories'],['player','Upgrades'],['coach','Coach'],['stats','Stats'],['league','League'],['history','History']].map(([tab,label])=>
  '<button type="button" data-career-tab="'+tab+'" aria-pressed="'+(tab===selected)+'">'+label+'</button>').join('')+'</nav>';
 let body;
 if(careerTab==='player')body=careerUpgrades(row,rating,xp,levels);
 else if(careerTab==='stories')body=storiesMarkup(state,league,fixture,true);
 else if(careerTab==='edit')body=careerEditor(row);
 else if(careerTab==='coach')body=renderCareerCoach(state,league);
 else if(careerTab==='chemistry')body=renderCareerChemistry(state,league);
 else if(careerTab==='rivalries')body=renderRivalries(state,league,true);
 else if(careerTab==='stats'){
  body=renderCareerStats(state);
 }else if(careerTab==='league'){
  body=renderCareerLeague(state,league);
 }else if(careerTab==='history'){
  body=renderCareerHistory(state,league);
 }else if(careerTab==='portal'&&canEnterTransferPortal(state)){
  body=careerPortalMarkup(state);
 }else if(careerTab==='rehab'&&state.rehabResults?.length){
  body=renderCareerRecovery(state,league);
 }else if(fixture&&!careerInjury(state)&&['preparation','press'].includes(careerTab)){
  body=careerPreparationContent(state,league,fixture);
 }else{
  body=fixture?careerMatchup(state,league,fixture):
   '<article class="card gameday-card career-content"><h2>'+escapeRoster(league.full(state.champion))+' wins the championship</h2><p>Your record was '+careerRecord()+'.</p>'+careerMedicalStrip(state,careerInjury(state))+rivalryButton(state,null,true)+
   (state.rehabResults?.length?'<button class="quiet" data-career-tab="rehab">Recovery Results</button>':'')+
   careerAdvanceButtons(state,league)+gameDayNews(state,league,null,true)+'</article>';
 }
 return '<div class="career-clubhouse" data-career-view="'+careerTab+'">'+headline+tabs+'<div class="career-desk"><div class="career-panel">'+body+
  (careerNotice&&careerTab!=='player'?'<p class="career-status roster-note" role="status">'+escapeRoster(careerNotice)+'</p>':'')+'</div></div></div>';
}
function careerOverall(levels,base=playerCareer?.baseOverall??68){
 return Math.min(99,base+Math.floor(Object.values(levels).reduce((sum,level)=>sum+level,0)*1.55));
}
function buyCareerUpgrade(key){
 if(!playerCareer||!TRAINING_TREES.field.some(([skill])=>skill===key))return;
 const training=playerCareer.training??={};
 const levels=training[CAREER_PLAYER]??={};
 const current=levels[key]||0,cost=trainingCost(current);
 if(current>=T.levelCap||playerCareer.xp<cost)return;
 playerCareer.xp-=cost;levels[key]=current+1;
 careerNotice=saveCareer()?'Upgrade saved.':'Upgrade applied. Browser storage is unavailable.';
}
function startCareerMatch(onStart){
 if(!playerCareer||playerCareer.entry||careerInjury(playerCareer))return;
 L=franchiseLeague(playerCareer.club);season=playerCareer;activeSlot=null;
 const fixture=L.nextFixture(season);
 if(!fixture)return;
 const careerEntryQuarter=careerRoleQuarter(careerRole(playerCareer));
 pickMatchJerseys({...fixture,career:true,careerEntryQuarter},onStart);
}
function recordCareerGame(){
 careerStageStats(playerCareer);
 const line=g.playerStats[CAREER_PLAYER];
 const earned=matchProgressXP(line,true);
 playerCareer.last={...line};
 saveCareerGrade(playerCareer);
 recordCareerStageGame(playerCareer,line);
 playerCareer.xp+=earned;
 for(const totals of [playerCareer.totals,playerCareer.seasonTotals])addPlayerTotals(totals,line);
 const round=injuryRound(playerCareer);
 updateCareerDepth(playerCareer,line);
 recordCareerChemistry(playerCareer,g);
 const firstGame=playerCareer.regular.length;
 L.finish(playerCareer,...g.scores,!L.college||matchSettings.realism?franchiseTeamRating:undefined);
 const played=playerCareer.regular.findIndex((game,index)=>index>=firstGame&&[game.a,game.b].includes(playerCareer.club));
 if(played>=0)careerLeagueGames(playerCareer,L,played);
 runCpuRosterWindow();
 if(playerCareer.finished){
  const edition=finalizeAwards({career:true,games:careerLeagueGames(playerCareer,L)});
  if(edition?.championship)edition.championship.mvp??=championshipMvp(edition.championship,g);
 }
 g.careerInjury=saveCareerInjury(playerCareer,g.liveInjuries?.get(CAREER_PLAYER)??null,round);
 g.careerXP=earned;
 g.saved=saveCareer();
}
const CAREER_DRAFT_PENALTIES=[0,12,10,8,6,4];

function careerDraftProjection(state){
 const levels=state.training?.[CAREER_PLAYER]??{},base=state.baseOverall??68;
 const overall=careerOverall(levels,base);
 const rookieOverall=Math.max(55,overall-CAREER_DRAFT_PENALTIES[clamp(state.year||1,1,5)]);
 const upgradeBonus=careerOverall(levels,0);
 return {overall,rookieOverall,baseOverall:rookieOverall-upgradeBonus};
}

function advancePlayerCareer(path='next',destination=null){
 const old=playerCareer;
 if(!old?.finished||old.entry)return false;
 const college=!!collegeTeam(old.club),year=old.year||1;
 const progress={rivalryArchive:rivalryLedger(old),careerBuild:old.careerBuild,player:old.player,playerSkins:old.playerSkins,playerFace:old.playerFace,training:old.training,baseOverall:old.baseOverall,
  namePool:old.namePool,collegeRosterYear:old.collegeRosterYear,showcase:old.showcase,transfers:old.transfers,xp:old.xp,totals:old.totals,seasonTotals:{},last:old.last,
  stageStats:careerStageStats(old),unassignedCareerGames:old.unassignedCareerGames,
  teammateGrades:old.teammateGrades?{...old.teammateGrades,season:0,seasonGames:0}:undefined};
 if(college&&path==='pro'){
  const line=old.totals;
  const impact=((line.goals||0)*3+(line.assists||0)*2+(line.balls||0)+(line.caused||0)*2.5+(line.checks||0)*.7)/Math.max(1,line.games||0);
  const {overall,rookieOverall,baseOverall}=careerDraftProjection(old);
  const pick=clamp(League.teams.length-Math.floor(impact+(rookieOverall-72)*.3),1,League.teams.length);
  const club=[...League.teams].sort((a,b)=>a.rating-b.rating||a.id.localeCompare(b.id))[pick-1].id;
  playerCareer={...League.getNew(club),...progress,baseOverall,year:1,
   draft:{pick,club,collegeYear:year,collegeOverall:overall,rookieOverall},depth:{trust:72-(pick-1)*4}};
  careerNotice='Drafted #'+pick+' by '+League.full(club)+' · '+rookieOverall+' rookie OVR.';
 }else if(path==='transfer'&&canEnterTransferPortal(old)){
  const offer=transferCareerOffers(old).offers.find(candidate=>candidate.club===destination);
  if(!offer)return false;
  playerCareer={...collegeLeagueForClub(destination).getNew(destination),...progress,year:year+1,namePool:2,collegeRosterYear:COLLEGE_ROSTER_YEAR,
   depth:careerDepthFromOffer(offer),transfers:[...(old.transfers??[]),{from:old.club,to:destination,year:year+1}]};
  careerNotice='Transferred to '+collegeFull(destination)+' for '+CAREER_CLASSES[year+1]+' year.';
 }else if(college&&(path==='next'&&year<4||path==='fifth'&&year===4)){
  const players=old.personnel?.roster??baseCollegeRoster(old.club,old.namePool===2,old.collegeRosterYear);
  const nextRoster=players.map(row=>row[4]<4?[...row.slice(0,4),row[4]+1,...row.slice(5)]:
   collegePlayer(old.club,row[2],Number(row[0]),year+1,1,true));
  playerCareer={...collegeLeagueForClub(old.club).getNew(old.club),...progress,year:year+1,depth:old.depth,chemistry:old.chemistry,playerMorale:old.playerMorale,personnel:{roster:nextRoster}};
  careerNotice=CAREER_CLASSES[year+1]+' season started.';
 }else if(!college&&path==='next'){
  const previousLeague=L,previousSeason=season;
  L=League;season=old;
  try{runCpuCareerOffseason();}
  finally{L=previousLeague;season=previousSeason;}
  playerCareer={...League.getNew(old.club),...progress,year:year+1,draft:old.draft,depth:old.depth,chemistry:old.chemistry,playerMorale:old.playerMorale,
   personnel:old.personnel,contracts:old.contracts,salaryModel:old.salaryModel,rosterTransactions:old.rosterTransactions};
  careerNotice='New pro season started.';
 }else return false;
 playerCareer.careerHistory=archiveCareerSeason(old,franchiseLeague(old.club));
 if(!saveCareer())careerNotice='Browser storage is unavailable.';
 careerTab='overview';
 resetCareerHub();
 restoreCareerStatLevel(playerCareer);
 return true;
}
function careerAdvanceButtons(state,league){
 if(!league.college)return '<button class="primary" data-franchise="career-advance">Start next season</button>';
 const portal=canEnterTransferPortal(state)?'<button class="quiet" data-career-tab="portal">Transfer Portal</button>':'';
 const stay=state.year<4?'<button class="quiet" data-franchise="career-advance">Stay for '+CAREER_CLASSES[state.year+1]+' Year</button>':
  state.year===4?'<button class="quiet" data-franchise="career-advance" data-path="fifth">Return for Fifth Year</button>':'';
 return '<div class="career-season-choice">'+stay+portal+
  '<button class="'+(stay?'quiet':'primary')+'" data-franchise="career-advance" data-path="pro">Declare for Draft</button></div>';
}
function callCareerPass(){
 const passer=g.owner,player=g.control;
 if(!passer||passer.side||passer===player||player.out)return;
 if(dist(passer,player)>T.range-14){g.say='Move closer to call for a pass';return;}
 const target=leadTo(passer,player);
 if(g.careerConnections){
  if(g.clock<g.nextCareerPassCall)return;
  g.nextCareerPassCall=g.clock+CAREER_CHEMISTRY.callCooldown;
  const rivals=fielders(1),marker=nearest(rivals,player);
  const coverage=marker?clamp(1-dist(marker,player)/T.openSpace,0,1):0;
  const blocked=!laneClear(passer,target,rivals);
  const chemistry=careerChemistry(season);
  const passerId=matchPlayerRow(passer)[3];
  if(Math.random()>=careerPassChance(chemistry,passerId,{coverage,blocked})){
   g.say=coverage>.45||blocked?'Find an open lane for the pass':'Teammate held the ball';
   return;
  }
 }
 launch(passer,{...target,receiver:player});
}
