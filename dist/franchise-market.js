'use strict';

const GAME_CAP=735000;
const PRO_ROSTER_LIMIT=25;
const PRO_MINIMUM_SALARY=25000;
const DEFAULT_PRO_ROSTER_SIZE=23;
const CPU_DEPTH={Attack:5,Midfield:6,Defense:6,Goalie:2,Faceoff:2};
const CPU_MINIMUM={Attack:3,Midfield:3,Defense:3,Goalie:1,Faceoff:0};

function estimatedSalary(rating){
 return PRO_MINIMUM_SALARY+Math.max(0,Math.round((rating-79)*1.8))*500;
}
function rosterGroup(player){
 return eligibleForRole(player,'Defense')?'Defense':player[2];
}
function bestCpuPlayers(players){
 return [...players].sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]));
}
function defaultProRoster(players){
 const ordered=[...players].sort((a,b)=>basePlayerOverall(b)-basePlayerOverall(a)||a[1].localeCompare(b[1]));
 const starters=lineup(null,ordered).filter(Boolean);
 const specialist=ordered.find(player=>player[2]==='Faceoff');
 const core=specialist?[...starters,specialist]:starters;
 return [...core,...ordered.filter(player=>!core.includes(player))].slice(0,DEFAULT_PRO_ROSTER_SIZE);
}
function freeAgentPool(){
 if(season.personnel?.pool)return season.personnel.pool.filter(player=>!retiredProPlayer(player[3]));
 const signed=new Set(L.teams.flatMap(team=>roster(team.id).map(player=>player[3])));
 const players=new Map([...initialPool,...knownPlayers].filter(row=>!signed.has(row[3])&&!retiredProPlayer(row[3])).map(row=>[row[3],row]));
 return [...players.values()];
}
function rosterLimitMessage(players){
 if(players.length>PRO_ROSTER_LIMIT)return 'Cut to '+PRO_ROSTER_LIMIT+' players to start the season.';
 if(payroll(players)>GAME_CAP)return 'Get under the '+dollars(GAME_CAP)+' salary cap.';
 if(!lineup(season.club,players).every(Boolean))return 'Fill all 10 starting positions.';
 return '';
}
function developCpuPlayers(){
 const year=season.year||1,previous=season.cpuDevelopmentThrough??1;
 if(year<=previous)return false;
 season.training??={};
 for(const team of L.teams){
  if(team.id===season.club)continue;
  const starters=new Set(matchLineup(team.id).map(player=>player[3]));
  const coach=franchiseCoachRating(team.id);
  const developmentLimit=clamp(Math.round((coach-55)/3),4,14);
  for(const player of roster(team.id)){
   const id=player[3],priority=AUTO_TRAINING_PRIORITY[player[2]]??AUTO_TRAINING_PRIORITY.Midfield;
   const levels={...trainingFor(player)};
   const growth=Math.max(0,developmentLimit-Object.values(levels).reduce((sum,level)=>sum+level,0));
   const rate=starters.has(id)?Math.max(1,Math.floor((coach-65)/8)+portraitSeed(id)%2):1;
   const points=Math.min(growth,(year-previous)*rate);
   for(let i=0;i<Math.min(points,T.levelCap*priority.length);i++){
    const skill=priority.reduce((best,key)=>(levels[key]||0)<(levels[best]||0)?key:best,priority[0]);
    const level=levels[skill]||0;
    if(level>=T.levelCap)break;
    levels[skill]=level+1;
   }
   season.training[id]=levels;
  }
 }
 season.cpuDevelopmentThrough=year;
 return true;
}

function cpuRosterGroupCount(players,group){
 return players.filter(player=>rosterGroup(player)===group).length;
}
const TEAM_NEED_LABELS={Attack:'A',Midfield:'M',Defense:'D',Goalie:'G',Faceoff:'FO'};
const TEAM_NEED_MINIMUM={...CPU_MINIMUM,Faceoff:1};

function rosterPositionNeeds(players){
 return Object.entries(TEAM_NEED_LABELS).map(([group,label])=>{
  const depth=bestCpuPlayers(players.filter(player=>rosterGroup(player)===group));
  const minimum=TEAM_NEED_MINIMUM[group];
  const starters=depth.slice(0,minimum);
  const rating=starters.length?Math.round(starters.reduce((sum,row)=>sum+overall(row),0)/starters.length):0;
  const reserves=depth.slice(minimum,CPU_DEPTH[group]);
  const depthGrade=reserves.length?reserves.reduce((sum,row)=>sum+overall(row),0)/reserves.length:rating;
  const vacancies=minimum-starters.length;
  const depthGap=Math.max(0,CPU_DEPTH[group]-depth.length);
  const strength=rating*.85+depthGrade*.15-vacancies*30-depthGap*1.5;
  return {group,label,count:depth.length,rating,vacancies,strength};
 }).sort((a,b)=>a.strength-b.strength);
}

function teamNeedsMarkup(players){
 const badges=rosterPositionNeeds(players).map(({group,label,count,rating,vacancies},index)=>{
  const state=vacancies||index===0?'urgent':index<3?'depth':'set';
  const status=vacancies?'starter needed':state==='urgent'?'weakest group':state==='depth'?'upgrade target':'stronger group';
  const detail=group+': '+(rating?rating+' starter OVR':'no starter')+' · '+count+' rostered · '+status;
  return '<span class="need-badge need-'+state+'" title="'+detail+'" aria-label="'+detail+'">'+label+
   ' <strong>'+(rating||'—')+'</strong><i aria-hidden="true">'+(state==='urgent'?'!':state==='depth'?'−':'✓')+'</i></span>';
 }).join('');
 return '<div class="team-needs" aria-label="Team needs, weakest positions first"><span>Team Needs</span>'+badges+'</div>';
}

function canReleaseCpuPlayer(players,player){
 const group=rosterGroup(player);
 return cpuRosterGroupCount(players,group)>CPU_MINIMUM[group];
}
function prepareCpuOffseason(players,pool,club,afterDraft=false){
 const year=season.year||1;
 let current=[...players],released=0;
 function release(player){
  current=current.filter(row=>row[3]!==player[3]);
  delete season.contracts[player[3]];
  pool.set(player[3],player);
  recordRosterMove({kind:'cut',club,player:rosterMovePlayer(player)},'Offseason');
 }
 const drafted=new Set(afterDraft?season.rookieDraft.picks.filter(pick=>pick.team===club).map(pick=>pick.id):[]);
 for(const player of afterDraft?[]:bestCpuPlayers(current).reverse()){
  if(!expiresThisSeason(player))continue;
  const group=rosterGroup(player);
  const depth=cpuRosterGroupCount(current,group);
  if(released<2&&depth>CPU_MINIMUM[group]+1){
   release(player);
   released++;
  }else{
   season.contracts[player[3]]={annual:contractPrice(player,1),through:year+1+portraitSeed(player[3])%2};
  }
 }
 while(current.length>PRO_ROSTER_LIMIT||payroll(current)>GAME_CAP){
  const removable=current.filter(player=>canReleaseCpuPlayer(current,player));
  const cut=removable.sort((a,b)=>drafted.has(a[3])-drafted.has(b[3])||overall(a)-overall(b)||salary(b)-salary(a))[0];
  if(!cut)break;
  release(cut);
 }
 return current;
}

function renewCpuRosters(pool,afterDraft=false){
 const otherRosters={...season.personnel?.otherRosters};
 for(const team of L.teams){
  if(team.id!==season.club)otherRosters[team.id]=prepareCpuOffseason(roster(team.id),pool,team.id,afterDraft);
 }
 return otherRosters;
}

function cpuSignPlayer(team,pool,phase){
 const players=roster(team.id),budget=GAME_CAP-payroll(players);
 const draftIds=new Set(season.rookieDraft?.picks.filter(pick=>pick.team===team.id).map(pick=>pick.id));
 const depth=Object.fromEntries(Object.keys(CPU_DEPTH).map(group=>[group,bestCpuPlayers(players.filter(row=>rosterGroup(row)===group))]));
 const healthy=healthyRoster(team.id);
 const needs=Object.keys(depth).filter(group=>cpuRosterGroupCount(healthy,group)<CPU_MINIMUM[group]);
 const candidates=[];
 for(const player of pool.values()){
  const group=rosterGroup(player),atPosition=depth[group];
  if(!atPosition||(needs.length&&!needs.includes(group)))continue;
  const annual=contractPrice(player,1);
  const vacancy=players.length<PRO_ROSTER_LIMIT&&(atPosition.length<CPU_DEPTH[group]||needs.includes(group));
  const replace=vacancy&&budget>=annual?null:atPosition.findLast(row=>!draftIds.has(row[3])&&
   (!needs.includes(group)||!playerCanPlay(row,team.id)));
  if(annual>budget+(replace?salary(replace):0))continue;
  if(replace&&playerCanPlay(replace,team.id)&&overall(player)<overall(replace)+2)continue;
  if(!replace&&(!vacancy||annual>budget))continue;
  const impact=overall(player)-(replace?overall(replace):73)+(needs.includes(group)?34:0);
  if(impact<1&&!needs.includes(group))continue;
  candidates.push({player,replace,annual,impact});
 }
 const offer=candidates.sort((a,b)=>b.impact-a.impact||overall(b.player)-overall(a.player)||a.annual-b.annual)[0];
 if(!offer)return false;
 const {player,replace,annual}=offer;
 if(replace){
  delete season.contracts[replace[3]];
  pool.set(replace[3],replace);
  recordRosterMove({kind:'cut',club:team.id,player:rosterMovePlayer(replace)},phase);
 }
 season.personnel.otherRosters[team.id]=[...players.filter(row=>row!==replace),player];
 pool.delete(player[3]);
 season.contracts[player[3]]={annual,through:(season.year||1)+1+portraitSeed(player[3])%2};
 recordRosterMove({kind:'sign',club:team.id,player:rosterMovePlayer(player),annual},phase);
 return true;
}
function runCpuMarket(passes,{phase='Offseason',limit=Infinity}={}){
 if(L.college)return 0;
 ensureContracts();
 const signed=new Set(L.teams.flatMap(team=>roster(team.id).map(player=>player[3])));
 const pool=new Map(freeAgentPool().filter(player=>!signed.has(player[3])).map(player=>[player[3],player]));
 season.personnel??={};
 season.personnel.otherRosters??={};
 const teams=L.teams.filter(team=>team.id!==season.club)
  .sort((a,b)=>franchiseTeamRating(a.id)-franchiseTeamRating(b.id));
 let signedCount=0;
 for(let pass=0;pass<passes&&signedCount<limit;pass++){
  for(const team of teams){
   if(signedCount>=limit)break;
   if(cpuSignPlayer(team,pool,phase))signedCount++;
  }
 }
 season.personnel.pool=[...pool.values()];
 return signedCount;
}
