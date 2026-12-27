'use strict';

const MATCH_TIMEOUTS=2;
const BENCH_PAGE_SIZE=5;
const SUB_PAGE_SIZE=4;
function substitutionPageSize(){
 const room=$('sub-overlay').clientHeight;
 return room<280?2:room<470||g.stoppage==='injury'?3:SUB_PAGE_SIZE;
}
const SUB_ROLES=['Attack','Midfield','Defense','Goalie','Faceoff'];
const subRole=slot=>slot===FACEOFF_LINEUP_SLOT?'Faceoff':roles[slot];
const canSubAtRole=(player,role)=>eligibleForRole(player,role)||role==='Midfield'&&player[2]==='Faceoff';

function canCallTimeout(fromPause=false){
 if(!g||g.scrimmage||g.finished||g.menu||g.wait||g.flight||g.timeouts<=0)return false;
 return fromPause?g.stoppage==='pause':g.running&&!g.face;
}

function callTimeout(){
 if(!canCallTimeout())return;
 fx('break');
 showSubstitutions('timeout');
 g.timeouts--;
 renderSubstitutions();
 updateHud();
}

function showSubstitutions(kind,slot){
 g.stoppage=kind;
 g.subSlot=slot??(g.control?.side===0?g.control.index:0);
 g.benchPage=0;
 g.subMessage='';
 g.running=false;
 stopInput();
 $('sub-title').textContent=kind==='injury'?'Injury Substitution':kind==='quarter'?(g.quarter===2?'Halftime':'End of quarter '+g.quarter):kind==='timeout'?'Timeout':'Paused';
 $('sub-continue').textContent=kind==='quarter'?(g.quarter===4?'Start overtime':'Start quarter '+(g.quarter+1)):kind==='timeout'?'Take faceoff':'Resume match';
 $('sub-exit').textContent=g.exhibition?'Main menu':'Exit match';
 $('sub-overlay').hidden=false;
 renderSubstitutions();
 saveMatchCheckpoint();
 if(kind==='injury')$('sub-bench').querySelector('[data-bench]')?.focus({preventScroll:true});
 else $('sub-continue').focus({preventScroll:true});
 updateHud();
}

function benchFor(slot){
 if(g.career)return [];
 if(g.stoppage==='injury'){
  if(g.liveIncident.replaced)return [];
  const reserves=availableLiveReplacements(0,slot);
  return reserves.length?reserves:[emergencyLiveReplacement(0,slot)];
 }
 const active=new Set(g.lineups[0].map(player=>player[3]));
 const specialist=g.faceoffSpecialists[0],role=subRole(slot);
 return healthyRoster(g.teams[0].id).filter(player=>!g.liveInjuries?.has(player[3])&&canSubAtRole(player,role)&&
  player[3]!==specialist?.[3]&&!active.has(player[3]))
  .sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]));
}
function subStarterRows(role){
 const entries=g.lineups[0].map((player,slot)=>({player,slot}));
 if(!g.career&&g.faceoffSpecialists[0])entries.push({player:g.faceoffSpecialists[0],slot:FACEOFF_LINEUP_SLOT});
 return entries.filter(({slot})=>subRole(slot)===role);
}
function liveSubRow(player,index,bench=false){
 const name=escapeRoster(player[1]),position=positionShort[player[2]],rating=overall(player);
 if(bench){
  const disabled=g.stoppage==='pause'&&!canCallTimeout(true);
  return '<tr><td title="'+name+'">'+name+'</td><td>'+position+'</td><td>'+rating+'</td><td><button type="button" class="quiet sub-in" data-bench="'+index+'" aria-label="Sub in '+name+', '+position+', '+rating+' overall"'+(disabled?' disabled':'')+'>Sub in</button></td></tr>';
 }
 const chosen=index===g.subSlot,stats=g.playerStats[player[3]]||{};
 return '<tr'+(chosen?' class="sub-selected"':'')+'><td><button type="button" data-starter-slot="'+index+'"'+(g.stoppage==='injury'?' disabled':'')+' aria-pressed="'+chosen+'" title="'+name+'">'+name+'</button></td>'+
  '<td>'+position+'</td><td>'+rating+'</td><td>'+(subRole(index)==='Faceoff'?(stats.wins||0):(stats.goals||0)+' / '+(stats.assists||0))+'</td></tr>';
}

function renderSubstitutions(){
 const role=subRole(g.subSlot),injury=g.stoppage==='injury'?g.liveIncident:null;
 const starters=subStarterRows(role).filter(row=>!injury||row.slot===g.subSlot);
 $('sub-overlay').classList.toggle('is-injury-stop',Boolean(injury));
 $('sub-positions').hidden=Boolean(injury);
 const bench=benchFor(g.subSlot);
 const pageSize=substitutionPageSize();
 if(g.subPageSize&&g.subPageSize!==pageSize)g.benchPage=Math.floor(g.benchPage*g.subPageSize/pageSize);
 g.subPageSize=pageSize;
 const pages=Math.max(1,Math.ceil(bench.length/pageSize));
 $('sub-positions').innerHTML=SUB_ROLES.filter(position=>subStarterRows(position).length).map(position=>
  '<button class="quiet" type="button" data-sub-role="'+position+'" aria-pressed="'+(position===role)+'"'+(injury?' disabled':'')+'>'+position+'</button>').join('');
 g.benchPage=Math.min(g.benchPage,pages-1);
 const first=g.benchPage*pageSize;
 $('sub-starter-stat').textContent=role==='Faceoff'?'FOW':'G / A';
 $('sub-starters').innerHTML=starters.map(({player,slot})=>liveSubRow(player,slot)).join('');
 $('sub-bench').innerHTML=bench.slice(first,first+pageSize).map((row,index)=>liveSubRow(row,first+index,true)).join('')||
  '<tr><td colspan="4">'+(injury?.replaced?'Replacement ready':g.career?'Substitutions are unavailable in Player Career.':'No eligible bench players')+'</td></tr>';
 const selected=starters.find(({slot})=>slot===g.subSlot)?.player;
 $('sub-bench-label').textContent=g.career?'Player Career':'Bench · '+role+' ('+bench.length+')';
 $('sub-bench-target').textContent=!g.career&&selected?'Replacing '+selected[1]:'';
 $('sub-bench-pages').hidden=pages<2;
 $('sub-bench-prev').disabled=!g.benchPage;
 $('sub-bench-next').disabled=g.benchPage===pages-1;
 $('sub-bench-count').textContent=(g.benchPage+1)+' / '+pages;
 const clock=g.quarter===5?'OT':'Q'+g.quarter+' '+$('game-clock').textContent;
 $('sub-score').innerHTML='<span>'+mark(g.teams[0].id)+' '+g.teams[0].id+'</span><b>'+g.scores[0]+'</b><small>'+clock+'</small><b>'+g.scores[1]+'</b><span>'+g.teams[1].id+' '+mark(g.teams[1].id)+'</span>';
 $('sub-timeout').textContent='Timeout ('+g.timeouts+')';
 $('sub-timeout').hidden=g.stoppage!=='pause';
 $('sub-timeout').disabled=!canCallTimeout(true);
 $('sub-continue').disabled=!!injury&&!injury.replaced;
 $('sub-sim').hidden=!canSimMatchRemainder(g);
 $('sub-note').textContent=injury?(g.subMessage||injury.row[1]+' · '+injury.injury.label+'. Choose a replacement.'):g.career?'You control your career player for the full match.':g.subMessage||(g.stoppage!=='pause'?'Select a starter, then tap Sub in.':
  canCallTimeout(true)?'Subbing from pause uses one timeout.':
  g.timeouts?'Resume until the play settles to make a swap.':'No timeouts left. Swap players at the next quarter break.');
}

function beginPausedTimeout(){
 if(!canCallTimeout(true))return false;
 g.timeouts--;
 g.stoppage='timeout';
 fx('break');
 $('sub-title').textContent='Timeout';
 $('sub-continue').textContent='Take faceoff';
 return true;
}
function swapFromBench(index){
 if(!g?.stoppage)return;
 const replacement=benchFor(g.subSlot)[index];
 if(!replacement)return;
 if(g.stoppage==='pause'&&!beginPausedTimeout())return;
 const drawOnly=g.subSlot===FACEOFF_LINEUP_SLOT;
 const previous=drawOnly?g.faceoffSpecialists[0]:g.lineups[0][g.subSlot];
 if(drawOnly)replaceDrawSpecialist(0,replacement);
 else{
  g.lineups[0][g.subSlot]=replacement;
  playerAppearance(replacement);
  g.homeAppearances.add(replacement[3]);
  trackLiveInjury(0,replacement);
  const player=g.players[0][g.subSlot];
  player.vx=player.vy=player.anim=0;
 }
 if(g.stoppage==='injury')g.liveIncident.replaced=true;
 g.subMessage=replacement[1]+' replaces '+previous[1]+'.';
 renderSubstitutions();
 if(g.stoppage==='injury')$('sub-continue').focus({preventScroll:true});
 else $('sub-starters').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 updateHud();
 draw();
}
$('timeout').onclick=callTimeout;
$('sub-timeout').onclick=()=>{
 if(!beginPausedTimeout())return;
 g.subMessage='';
 renderSubstitutions();
 updateHud();
};
$('sub-positions').onclick=event=>{
 const button=event.target.closest('[data-sub-role]');
 if(!button)return;
 const role=button.dataset.subRole;
 const starters=subStarterRows(role);
 if(!starters.length)return;
 if(subRole(g.subSlot)!==role)g.subSlot=starters[0].slot;
 g.benchPage=0;g.subMessage='';
 renderSubstitutions();
 $('sub-positions').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
};
$('sub-starters').onclick=event=>{
 const button=event.target.closest('[data-starter-slot]');
 if(!button)return;
 g.subSlot=Number(button.dataset.starterSlot);
 g.benchPage=0;
 g.subMessage='';
 renderSubstitutions();
 $('sub-starters').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
};
$('sub-bench').onclick=event=>{
 const button=event.target.closest('[data-bench]');
 if(button)swapFromBench(Number(button.dataset.bench));
};
function pageSubstitutions(step){
 g.benchPage+=step;
 renderSubstitutions();
 const current=$(step<0?'sub-bench-prev':'sub-bench-next');
 if(current.disabled)$(step<0?'sub-bench-next':'sub-bench-prev').focus({preventScroll:true});
}
$('sub-bench-prev').onclick=()=>pageSubstitutions(-1);
$('sub-bench-next').onclick=()=>pageSubstitutions(1);
new ResizeObserver(()=>{
 if(g?.stoppage&&!$('sub-overlay').hidden&&g.subPageSize!==substitutionPageSize())renderSubstitutions();
}).observe($('sub-overlay'));
$('sub-sim').onclick=async()=>{
 const match=g;
 if(!canSimMatchRemainder(match))return;
 const message=match.exhibition?'Simulate the remaining time from the current score?':'Simulate the remaining time and save the final result?';
 const confirmed=await GameMenus.ask(message,'Sim Rest of Game');
 if(confirmed&&g===match&&canSimMatchRemainder(match))finishSimulatedMatch(match);
};
$('sub-exit').onclick=async()=>{
 if(g?.stoppage&&await GameMenus.ask('Leave this match without saving the result?','Exit match'))leave();
};
$('sub-continue').onclick=()=>{
 if(!g?.stoppage||(g.stoppage==='injury'&&!g.liveIncident.replaced))return;
 if(g.stoppage==='injury'){
  g.liveIncident=null;
  g.say=g.subMessage;
 }
 if(g.stoppage==='quarter'){
  g.quarter++;
  g.time=g.quarterLength;
  faceoff();
 }else if(g.stoppage==='timeout'){
  faceoff();
 }
 g.stoppage=null;
 g.running=true;
 $('sub-overlay').hidden=true;
 updateHud();
 draw();
};
