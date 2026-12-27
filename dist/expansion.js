'use strict';

const EXPANSION_PROTECTION_LIMIT=10;
const OFFSEASON_EXPANSION_LIMIT=2;
const expansionPageSize=()=>matchMedia('(orientation:landscape) and (max-height:270px)').matches?2:
 matchMedia('(orientation:landscape) and (max-height:340px)').matches?3:5;
const EXPANSION_DEPTH={Attack:4,Midfield:6,Defense:6,Goalie:2,Faceoff:2};
const EXPANSION_ROLES=Object.keys(EXPANSION_DEPTH);
const EXPANSION_ROSTER_SIZE=Object.values(EXPANSION_DEPTH).reduce((sum,count)=>sum+count,0);
let expansionPage=0,expansionPosition='',expansionResults=null,foundingDraftView='board';

function offseasonExpansionDrafts(state=season){
 return state.expansionDrafts??(state.expansionDraft?[state.expansionDraft]:[]);
}
function expansionCandidates(){
 const drafts=offseasonExpansionDrafts();
 if(!season.finished||L.college||drafts.length>=OFFSEASON_EXPANSION_LIMIT||season.offseason==='draft')return [];
 return EXPANSION_TEAMS.filter(team=>!L.team(team.id)&&!drafts.some(draft=>draft.club===team.id));
}
function randomExpansionTeam(teams,conference){
 const eligible=teams.filter(team=>team.conference===conference);
 return eligible[Math.floor(Math.random()*eligible.length)];
}
function randomExpansionButtons(teams,attribute){
 return ['East','West'].map(conference=>'<button type="button" class="quiet" '+attribute+'="'+conference+'"'+
  (teams.some(team=>team.conference===conference)?'':' disabled')+'>Random '+conference+'</button>').join('');
}
function pendingExpansion(){
 const pending=season.expansionProtection;
 return pending&&expansionCandidates().some(team=>team.id===pending.club)?pending:null;
}
function expansionEligible(id){
 return bestCpuPlayers(roster(id).filter(row=>!expiresThisSeason(row)));
}
function expansionProtectedIds(players,ids){
 return players.filter(row=>ids.includes(row[3])).slice(0,EXPANSION_PROTECTION_LIMIT).map(row=>row[3]);
}
function beginExpansion(id){
 if(pendingExpansion()||!expansionCandidates().some(team=>team.id===id))return;
 ensureContracts();
 expansionResults=null;expansionPage=0;
 season.expansionProtection={club:id,ids:[]};
 saveExpansion();
}
function cancelExpansion(){
 if(!pendingExpansion())return;
 delete season.expansionProtection;
 expansionPage=0;
 saveExpansion();
}
function saveExpansion(){
 Franchise.save(activeSlot,season);
 renderExpansionDraft();
}
function editExpansionProtection(id){
 const pending=pendingExpansion();
 if(!pending)return;
 const players=expansionEligible(season.club);
 if(id&&!players.some(row=>row[3]===id))return;
 const ids=expansionProtectedIds(players,pending.ids);
 if(!id)pending.ids=players.slice(0,EXPANSION_PROTECTION_LIMIT).map(row=>row[3]);
 else if(ids.includes(id))pending.ids=ids.filter(player=>player!==id);
 else if(ids.length<EXPANSION_PROTECTION_LIMIT)pending.ids=[...ids,id];
 else return;
 saveExpansion();
}
function expansionProtection(userIds){
 return Object.fromEntries(L.teams.filter(team=>!season.foundingDraft||team.id!==season.club).map(team=>{
  const players=season.foundingDraft?bestCpuPlayers(roster(team.id)):expansionEligible(team.id);
  return [team.id,team.id===season.club&&userIds?userIds:players.slice(0,EXPANSION_PROTECTION_LIMIT).map(row=>row[3])];
 }));
}
function expansionBoard(club,protection){
 const available=[],limits={};
 for(const [from,ids] of Object.entries(protection)){
  const players=roster(from),protectedIds=new Set(ids);
  limits[from]=Object.fromEntries(EXPANSION_ROLES.map(role=>[role,Math.max(0,cpuRosterGroupCount(players,role)-(role==='Faceoff'?1:CPU_MINIMUM[role]))]));
  for(const row of players){
   if(!protectedIds.has(row[3])&&(season.foundingDraft||!expiresThisSeason(row))&&limits[from][rosterGroup(row)])available.push({from,row});
  }
 }
 const board={available,limits};
 if(expansionCompletionCost(board,[])>GAME_CAP){
  available.push(...freeAgentPool().filter(row=>EXPANSION_ROLES.includes(rosterGroup(row))).map(row=>({from:null,row})));
 }
 if(expansionCompletionCost(board,[])>GAME_CAP){
  let number=0;
  for(const role of EXPANSION_ROLES){
   for(let i=0;i<EXPANSION_DEPTH[role];i++){
    number++;
    const player=collegePlayer(club,role,number,season.year||1,1,true);
    available.push({from:null,row:[...player.slice(0,3),club+'-expansion-reserve-'+number]});
   }
  }
 }
 return board;
}
function expansionCompletionCost({available,limits},picks){
 const drafted=picks.map(({row})=>row),selected=new Set(drafted.map(row=>row[3]));
 if(selected.size!==picks.length)return Infinity;
 let cost=payroll(drafted);
 for(const role of EXPANSION_ROLES){
  const needs=EXPANSION_DEPTH[role]-cpuRosterGroupCount(drafted,role);
  if(needs<0)return Infinity;
  const amounts=[];
  for(const from of [...Object.keys(limits),null]){
   const taken=picks.filter(pick=>pick.from===from&&rosterGroup(pick.row)===role).length;
   const remaining=from?limits[from][role]-taken:needs;
   if(remaining<0)return Infinity;
   if(!remaining||!needs)continue;
   const prices=available.filter(pick=>pick.from===from&&!selected.has(pick.row[3])&&rosterGroup(pick.row)===role)
    .map(pick=>salary(pick.row)).sort((a,b)=>a-b);
   amounts.push(...prices.slice(0,remaining));
  }
  if(amounts.length<needs)return Infinity;
  cost+=amounts.sort((a,b)=>a-b).slice(0,needs).reduce((sum,annual)=>sum+annual,0);
 }
 return cost;
}
function draftExposedPlayers(board,initial=[]){
 const picks=[...initial];
 const counts=new Map();
 for(const {from} of picks)counts.set(from,(counts.get(from)||0)+1);
 while(picks.length<EXPANSION_ROSTER_SIZE){
  const picked=new Set(picks.map(({row})=>row[3]));
  const score=({from,row})=>overall(row)-(counts.get(from)||0)*4+(from?6:0);
  const options=board.available.filter(({row})=>!picked.has(row[3])).sort((a,b)=>score(b)-score(a)||salary(a.row)-salary(b.row)||a.row[1].localeCompare(b.row[1]));
  const pick=options.find(candidate=>expansionCompletionCost(board,[...picks,candidate])<=GAME_CAP);
  if(!pick)break;
  picks.push(pick);
  counts.set(pick.from,(counts.get(pick.from)||0)+1);
 }
 return picks;
}
function applyExpansionRoster(club,picks,founding){
 const signed=bestCpuPlayers(picks.map(({row})=>row)),signedIds=new Set(signed.map(row=>row[3]));
 const touched=new Set(picks.map(({from})=>from).filter(Boolean));
 const otherRosters={...season.personnel?.otherRosters};
 let home=founding?signed:roster(season.club);
 const pool=freeAgentPool().filter(row=>!signedIds.has(row[3]));
 for(const from of touched){
  const remaining=roster(from).filter(player=>!signedIds.has(player[3]));
  if(from===season.club)home=remaining;
  else otherRosters[from]=remaining;
 }
 if(!founding)otherRosters[club]=signed;
 if(signedIds.has(season.injuredReserve))delete season.injuredReserve;
 if(signedIds.has(season.faceoffStarter))delete season.faceoffStarter;
 const through=(season.year||1)+(founding?0:2);
 for(const player of signed)season.contracts[player[3]]??={annual:baseSalary(player),through};
 season.personnel={...season.personnel,roster:home,otherRosters,pool};
}
function updateFoundingDraft(action,id){
 const draft=season.foundingDraft;
 if(!draft)return;
 const board=expansionBoard(season.club,draft.protection);
 if(action==='expansion-finish'){
  if(draft.picks.length!==EXPANSION_ROSTER_SIZE||expansionCompletionCost(board,draft.picks)>GAME_CAP)return;
  applyExpansionRoster(season.club,draft.picks,true);
  delete season.foundingDraft;
  view='gameday';
 }else if(action==='expansion-fill'){
  draft.picks=draftExposedPlayers(board,draft.picks);
 }else if(action==='expansion-undo'){
  draft.picks.pop();expansionPage=0;
 }else if(action==='expansion-select'){
  const next=board.available.find(({row})=>row[3]===id);
  if(!next||expansionCompletionCost(board,[...draft.picks,next])>GAME_CAP)return;
  draft.picks.push(next);
 }
 Franchise.save(activeSlot,season);
 render();
}
function finalizeExpansionDraft(){
 const pending=pendingExpansion();
 if(!pending)return;
 const players=expansionEligible(season.club);
 const ids=expansionProtectedIds(players,pending.ids);
 if(ids.length!==Math.min(EXPANSION_PROTECTION_LIMIT,players.length))return;
 const protection=expansionProtection(ids);
 const picks=draftExposedPlayers(expansionBoard(pending.club,protection));
 if(picks.length!==EXPANSION_ROSTER_SIZE)return;
 applyExpansionRoster(pending.club,picks,false);
 season.expansionDrafts=[...offseasonExpansionDrafts(),{club:pending.club,picks,protection}];
 hireExpansionCoaches();
 delete season.expansionDraft;
 expansionResults=pending.club;
 delete season.expansionProtection;
 expansionPage=0;
 saveExpansion();
}
function renderFoundingDraft(){
 const draft=season.foundingDraft,team=L.team(season.club),board=expansionBoard(season.club,draft.protection),picks=draft.picks;
 const done=picks.length===EXPANSION_ROSTER_SIZE,showPicks=done||foundingDraftView==='picks';
 const selected=new Set(picks.map(({row})=>row[3]));
 const entries=showPicks?picks.map(pick=>({pick,canDraft:false})):board.available
  .filter(({row})=>!selected.has(row[3])&&(!expansionPosition||rosterGroup(row)===expansionPosition))
  .map(pick=>({pick,canDraft:expansionCompletionCost(board,[...picks,pick])<=GAME_CAP}))
  .sort((a,b)=>Number(b.canDraft)-Number(a.canDraft)||Number(Boolean(b.pick.from))-Number(Boolean(a.pick.from))||
   overall(b.pick.row)-overall(a.pick.row)||a.pick.row[1].localeCompare(b.pick.row[1]));
 const pageSize=expansionPageSize();
 const pages=Math.max(1,Math.ceil(entries.length/pageSize));
 expansionPage=clamp(expansionPage,0,pages-1);
 const start=expansionPage*pageSize;
 const rows=entries.slice(start,start+pageSize).map(({pick:{from,row},canDraft})=>{
  return '<tr><td>'+escapeRoster(row[1])+'</td><td>'+(from?mark(from)+escapeRoster(L.team(from).name):'Free agent')+'</td><td>'+positionShort[row[2]]+'</td><td>'+overall(row)+'</td><td>'+dollars(salary(row))+'</td>'+
   (!showPicks?'<td><button type="button" class="agent-sign" data-expansion-pick="'+escapeRoster(row[3])+'" aria-label="Draft '+escapeRoster(row[1])+'"'+(canDraft?'':' disabled')+'>Draft</button></td>':'')+'</tr>';
 }).join('');
 const counts=EXPANSION_ROLES.map(role=>positionShort[role]+' '+cpuRosterGroupCount(picks.map(({row})=>row),role)+'/'+EXPANSION_DEPTH[role]).join(' · ');
 const pagesMarkup=pages>1?legacyPager('expansion-page',expansionPage,pages):'';
 $('desk').innerHTML='<article class="box-score free-agents-sheet draft-sheet expansion-sheet founding-draft-sheet"><header><h2>'+mark(team.id)+' '+team.name+' Expansion Draft</h2>'+
  (!showPicks?'<nav class="expansion-positions" aria-label="Filter by position">'+['',...EXPANSION_ROLES].map(role=>
    '<button class="quiet" data-expansion-position="'+role+'" aria-pressed="'+(expansionPosition===role)+'">'+(positionShort[role]||'All')+'</button>').join('')+'</nav>':'')+'</header>'+
  capSummary(payroll(picks.map(({row})=>row)))+ '<p class="roster-note" aria-live="polite">'+(showPicks?'My picks':'Unprotected players')+' · '+picks.length+' / '+EXPANSION_ROSTER_SIZE+' drafted · '+counts+'</p>'+
  expansionTable('From',rows,showPicks?'No players drafted yet.':'No remaining players for this position.',showPicks?['Salary']:['Salary','Pick'])+
  '<footer class="agent-footer">'+pagesMarkup+
  (!done?'<button type="button" class="quiet" data-founding-draft-view="'+(showPicks?'board':'picks')+'">'+(showPicks?'Unprotected Players':'My Picks')+'</button>':'')+
  '<button class="quiet" data-action="expansion-undo"'+(!picks.length?' disabled':'')+'>Undo last pick</button>'+
  (done?'<button class="primary" data-action="expansion-finish">Start Season</button>':'<button class="quiet" data-action="expansion-fill">Auto-fill</button>')+'</footer></article>';
}
function renderExpansionDraft(){
 if(season.foundingDraft){renderFoundingDraft();return;}
 const drafts=offseasonExpansionDrafts(),pending=pendingExpansion();
 const candidates=expansionCandidates();
 const draft=pending?null:drafts.find(item=>item.club===expansionResults)??(!candidates.length?drafts.at(-1):null);
 const team=expansionTeam(draft?.club||pending?.club);
 const players=pending?expansionEligible(season.club):[];
 const ids=pending?expansionProtectedIds(players,pending.ids):[];
 const quota=Math.min(players.length,EXPANSION_PROTECTION_LIMIT);
 const choices=pending||draft?[]:candidates;
 const pageSize=choices.length?4:expansionPageSize();
 const pages=Math.max(1,Math.ceil((draft?draft.picks.length:pending?players.length:choices.length)/pageSize));
 expansionPage=clamp(expansionPage,0,pages-1);
 const start=expansionPage*pageSize,pager=pages>1?
  '<div class="sub-pages"><button class="quiet" data-expansion-page="-1"'+(!expansionPage?' disabled':'')+' aria-label="Previous page">‹</button><span>'+
  (expansionPage+1)+' / '+pages+'</span><button class="quiet" data-expansion-page="1"'+(expansionPage===pages-1?' disabled':'')+' aria-label="Next page">›</button></div>':'';
 const gameDay='<button class="quiet" data-action="expansion-back">Game Day</button>';
 let body;
 if(draft){
  const rows=draft.picks.slice(start,start+pageSize).map(({from,row})=>
   '<tr'+(from===season.club?' class="mine"':'')+'><td>'+escapeRoster(row[1])+'</td><td>'+(from?mark(from)+' '+L.full(from):'Free agent')+
   '</td><td>'+positionShort[row[2]]+'</td><td>'+overall(row)+'</td></tr>').join('');
  body='<p class="roster-note">'+team.city+' '+team.name+' joins next season · '+draft.picks.length+' selected</p>'+
   expansionTable('From',rows,'No eligible players were selected.')+'<footer class="agent-footer">'+pager+
   (candidates.length?'<button class="primary" data-action="expansion-another">Add second team</button>':'')+gameDay+'</footer>';
 }else if(pending){
  const rows=players.slice(start,start+pageSize).map(row=>{
   const selected=ids.includes(row[3]);
   return '<tr><td>'+escapeRoster(row[1])+'</td><td><button class="agent-sign" data-expansion-protect="'+escapeRoster(row[3])+
    '" aria-pressed="'+selected+'"'+(!selected&&ids.length===quota?' disabled':'')+'>'+(selected?'Protected':'Protect')+
    '</button></td><td>'+positionShort[row[2]]+'</td><td>'+overall(row)+'</td></tr>';
  }).join('');
  body='<p class="roster-note"><strong>'+ids.length+' / '+quota+' protected.</strong> Unprotected players signed for next season can be drafted if their club has enough depth.</p>'+
   expansionTable('Protection',rows,'No players under contract for next season.')+
   '<footer class="agent-footer">'+pager+'<button class="quiet" data-action="expansion-auto"'+(!quota?' disabled':'')+'>Auto-protect</button>'+
   '<button class="primary" data-action="expansion-confirm"'+(ids.length!==quota?' disabled':'')+'>Lock &amp; Draft</button></footer>';
 }else{
  const cards=choices.slice(start,start+pageSize).map(candidate=>'<button class="quiet" data-expansion-club="'+candidate.id+'">'+mark(candidate.id)+
   '<span>'+candidate.city+' '+candidate.name+'</span><small>'+candidate.conference+'</small></button>').join('');
  body='<p class="roster-note">'+drafts.length+' / '+OFFSEASON_EXPANSION_LIMIT+' drafts complete. Each club protects up to '+EXPANSION_PROTECTION_LIMIT+' players per draft.</p>'+
   '<div class="expansion-clubs">'+cards+'</div><footer class="agent-footer">'+pager+'</footer>';
 }
 $('desk').innerHTML='<article class="box-score free-agents-sheet draft-sheet expansion-sheet"><header><h2>'+
  (team?'Expansion · '+team.name:'Expansion drafts')+'</h2><div class="expansion-nav">'+
   (pending?'<button class="quiet" data-action="expansion-cancel">Cancel draft</button>':draft?'':randomExpansionButtons(choices,'data-expansion-random'))+
   (!pending?drafts.filter(item=>item!==draft).map(item=>'<button class="quiet" data-expansion-results="'+item.club+'">'+escapeRoster(expansionTeam(item.club).name)+' picks</button>').join(''):'')+
   (draft?'':gameDay)+'</div></header>'+body+'</article>';
}
function expansionTable(column,rows,empty,extra=[]){
 return '<div class="sub-tables"><section><table><thead><tr>'+['Player',column,'Pos','OVR',...extra].map(label=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+
  (rows||'<tr><td colspan="'+(4+extra.length)+'">'+empty+'</td></tr>')+'</tbody></table></section></div>';
}
function upcomingProExpansion(){
 return [...new Set([...(season.proExpansion||[]),...offseasonExpansionDrafts().map(draft=>draft.club)])];
}
