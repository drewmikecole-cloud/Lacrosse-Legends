'use strict';

let rosterPosition='',starterRosterPage=0;
const rosterPageLayouts=[
 ['(orientation:landscape) and (max-height:305px)',3],
 ['(orientation:landscape) and (max-height:350px)',4],
 ['(orientation:landscape) and (max-height:420px)',6],
 ['(orientation:landscape) and (max-height:560px)',8],
 ['(orientation:landscape) and (max-height:640px)',5],
 ['(orientation:landscape) and (max-height:820px)',8],
 ['(orientation:landscape) and (max-height:920px)',10],
 ['(orientation:portrait) and (max-height:740px)',3],
 ['(orientation:portrait) and (max-height:850px)',6]
].map(([query,rows])=>[matchMedia(query),rows]);
for(const [layout] of rosterPageLayouts){
 layout.addEventListener('change',()=>{
  if(activeSlot!==null&&view==='roster'&&rosterMode==='box'&&!$('office').hidden)renderLobbyBoxScore();
 });
}

function focusRosterPager(attribute,direction){
 GameMenus.focus($('desk').querySelector('['+attribute+'="'+direction+'"]:not(:disabled),['+attribute+']:not(:disabled)'));
}

function rosterTablePage(label,rows,page,pageSize,attribute,renderRow){
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));
 const index=clamp(page,0,pages-1);
 const visible=rows.slice(index*pageSize,(index+1)*pageSize);
 const control=direction=>'<button class="quiet" type="button" '+attribute+'="'+direction+'" aria-label="'+
  (direction<0?'Previous ':'Next ')+label.toLowerCase()+' page"'+((direction<0?index===0:index===pages-1)?' disabled':'')+'>'+(direction<0?'‹':'›')+'</button>';
 const markup='<section aria-label="'+label+'"><header class="roster-table-header"><h3>'+label+'</h3><nav aria-label="'+label+' pages">'+
  control(-1)+'<span aria-live="polite">'+(index+1)+' / '+pages+'</span>'+control(1)+'</nav></header>'+
  '<table><thead><tr><th>Player</th><th>Pos</th><th>G</th><th>A</th><th>SH</th><th>SV</th></tr></thead><tbody>'+
  (groupedRosterRows(visible,renderRow)||'<tr><td colspan="6">No players at this position</td></tr>')+'</tbody></table></section>';
 return {index,markup};
}
const ROSTER_POSITIONS=[
 ['Attack','Attack'],
 ['Midfield','Midfield'],
 ['Defense','Defense'],
 ['Goalie','Goalie'],
 ['Faceoff','Faceoff'],
 ['Long Stick Midfield','LSM'],
 ['Defensive Midfield','SSDM']
];
const POSITION_ORDER=new Map(ROSTER_POSITIONS.map(([position],index)=>[position,index]));

function sortRosterPositions(players,compare){
 const priority=row=>POSITION_ORDER.get(row[2])??ROSTER_POSITIONS.length;
 return [...players].sort((a,b)=>priority(a)-priority(b)||(compare?.(a,b)??0));
}

function rosterPositionTabs(players,position,attribute,labelText='Filter roster by position'){
 const present=new Set(players.map(row=>row[2]));
 const choices=[['','All'],...ROSTER_POSITIONS.filter(([key])=>present.has(key))];
 return '<nav class="roster-position-tabs" aria-label="'+escapeRoster(labelText)+'">'+choices.map(([key,label])=>
  '<button class="quiet" type="button" '+attribute+'="'+key+'" aria-label="'+(key||'All positions')+'" aria-pressed="'+(key===position)+'">'+label+'</button>'
 ).join('')+'</nav>';
}

function groupedRosterRows(players,renderRow){
 return players.map((player,index)=>{
  const order=POSITION_ORDER.get(player[2]);
  const groupStart=index===0||players[index-1][2]!==player[2];
  return renderRow(player,'<tr data-position-group="'+(order??'other')+'"'+(groupStart?' class="roster-group-start"':'')+'>');
 }).join('');
}

function rosterPositionCell(player){
 return '<td class="roster-position-cell"><span title="'+escapeRoster(player[2])+'" aria-label="'+escapeRoster(player[2])+'">'+
  (positionShort[player[2]]??'—')+'</span></td>';
}

function lobbyRosterRow(player,club,stats,tr){
 const name=escapeRoster(player[1]),rating=overall(player),morale=individualMorale(player);
 const grade=rating>=90?'elite':rating>=80?'strong':rating>=70?'solid':'developing';
 return tr+'<td><button type="button" class="roster-player-summary" data-player-profile="'+escapeRoster(player[3])+'" data-profile-club="'+escapeRoster(club)+'" title="'+name+'">'+
  '<span class="box-player-name">'+name+'</span>'+
  '<span class="roster-rating" data-grade="'+grade+'" aria-label="'+rating+' overall">'+rating+'</span>'+
  '<small class="roster-morale" aria-label="Morale '+morale+' out of 100">MOR '+morale+'</small>'+
  '</button></td>'+rosterPositionCell(player)+
  ['goals','assists','shots','saves'].map(key=>'<td>'+(stats?.[key]||0)+'</td>').join('')+'</tr>';
}

function renderLobbyBoxScore(){
 const club=season.club,team=L.team(club),starters=matchLineup(club);
 const specialist=faceoffSpecialist(club);
 const startersAndDraw=specialist?[...starters,specialist]:starters;
 const active=new Set(startersAndDraw.map(row=>row[3]));
 const available=healthyRoster(club);
 const positions=[...startersAndDraw,...available];
 if(rosterPosition&&!positions.some(row=>row[2]===rosterPosition))rosterPosition='';
 const show=row=>!rosterPosition||row[2]===rosterPosition;
 const groupedStarters=sortRosterPositions(startersAndDraw.filter(show));
 const bench=sortRosterPositions(available.filter(row=>!active.has(row[3])&&show(row)),(a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]));
 const year=season.year||1;
 const rank=teamRankLabel(teamRankings(season,L).find(entry=>entry.id===club));
 const players=roster(club);
 const row=(player,tr)=>lobbyRosterRow(player,club,season.playerHistory?.[player[3]]?.bySeason?.[year],tr);
 const pageSize=rosterPageLayouts.find(([layout])=>layout.matches)?.[1]??12;
 const startingPage=rosterTablePage('Starters',groupedStarters,starterRosterPage,pageSize,'data-starter-roster-page',row);
 const benchPage=rosterTablePage('Bench',bench,rosterPage,pageSize,'data-roster-page',row);
 starterRosterPage=startingPage.index;
 rosterPage=benchPage.index;
 $('desk').innerHTML='<article class="box-score lobby-box-score franchise-roster-sheet"><header><h2>'+escapeRoster(team.name)+' roster</h2><span>SEASON '+year+'</span>'+
  (L.college?'':'<nav class="roster-trade-nav" aria-label="Trade tools"><button class="quiet" data-roster="trade">Trade</button><button class="quiet" data-roster="trade-block">Trade Block</button></nav>')+'</header>'+
  '<div class="roster-ranking-strip"><span><b>'+escapeRoster(rank)+'</b> '+(L.division?'Poll':'League rank')+'</span><span>'+franchiseTeamRating(club,starters)+' OVR</span><span>'+(L.college?players.length+' players':activeRosterCount(players)+' / '+PRO_ROSTER_LIMIT+' active')+'</span></div>'+
  (L.college?'':capSummary(payroll(players)))+
  rosterPositionTabs(positions,rosterPosition,'data-roster-position')+
  '<div class="sub-tables">'+startingPage.markup+benchPage.markup+'</div>'+
  '<p class="roster-note" role="status">'+escapeRoster(rosterStatus)+'</p>'+
  '<footer class="sub-actions">'+injuriesButton()+'<button type="button" class="quiet" data-auto-upgrade>Auto upgrade all</button><button class="quiet" data-lineup-action="best">Best OVR lineup</button><button class="quiet" data-lineup-action="edit">Edit lineup</button>'+(season.offseason==='draft'?'<button class="primary" data-action="enter-draft">Return to draft</button>':'')+'</footer></article>';
}
