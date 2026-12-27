'use strict';
const leaderCategories={goals:'Goals',assists:'Assists',points:'Points',shots:'Shots',
 balls:'Ground balls',caused:'Caused TOs',saves:'Saves',wins:'Faceoff wins'};
const LEADERS_PER_PAGE=5;
let leaderCategory='goals',leaderPage=0;
function leaderRandom(key){
 let value=portraitSeed(key);
 return ()=>{
  value=(Math.imul(1664525,value)+1013904223)>>>0;
  return value/4294967296;
 };
}
function leaderPick(rows,weight,random){
 let draw=random()*rows.reduce((total,row)=>total+weight(row),0);
 return rows.find(row=>(draw-=weight(row))<0)||rows.at(-1);
}
function simulateLeaderGame(game,index,{
 year=season.year,league=L,rosterFor=roster,lineupFor=matchLineup,drawFor=faceoffSpecialist,rating=overall,
 rookieFor=row=>draftedThisSeason(row[3])
}={}){
 const seed=year+'-'+index+'-'+game.a+'-'+game.b;
 const random=leaderRandom(seed),boxRandom=leaderRandom(seed+':box');
 const sides=[game.a,game.b],score=[game.x,game.y];
 const entries=sides.map(team=>{
  const starters=lineupFor(team);
  const faceoff=drawFor(team)||starters[FACEOFF];
  const specialty=['Long Stick Midfield','Defensive Midfield'].map(position=>
   rosterFor(team).filter(row=>row[2]===position).sort((a,b)=>(standoutRatings[b[1]]||75)-(standoutRatings[a[1]]||75))[0]).filter(Boolean);
  const rookie=rosterFor(team).find(row=>rookieFor(row)&&!starters.includes(row));
  const active=[...new Set([...starters,faceoff,...specialty,...(rookie?[rookie]:[])])];
  return {starters,faceoff,active,stats:new Map(active.map(player=>[player[3],{
   id:player[3],name:player[1],team,position:player[2],games:1,goals:0,assists:0,saves:0,wins:0,shots:0,
   turnovers:0,caused:0,faceoffs:0,faceoffWinsTracked:0,balls:Math.floor(random()*5),checks:Math.floor(random()*(player[2]==='Attack'?2:4))
  }]))};
 });
 const goals=[];
 for(const side of [0,1]){
  const {starters,stats,active}=entries[side];
  const skaters=active.filter(row=>!['Goalie','Faceoff'].includes(row[2]));
  const weight=player=>(player[2]==='Attack'?4:player[2]==='Midfield'?2:.3)*
    (1+Math.max(0,rating(player)-75)/10);
  let remaining=score[side],count=0;
  while(remaining>0){
   remaining-=!league.college&&remaining>1&&random()<.085?2:1;
   const scorer=leaderPick(skaters,weight,random);
   stats.get(scorer[3]).goals++;count++;
   if(random()<.65){
    const passer=leaderPick(skaters.filter(row=>row!==scorer),weight,random);
    stats.get(passer[3]).assists++;
   }
  }
  stats.get(starters[9][3]).saves=8+Math.floor(random()*9)+Math.floor(score[1-side]/3);
  goals.push(count);
 }
 for(let i=0;i<goals[0]+goals[1]+4;i++){
  const edge=clamp((rating(entries[0].faceoff)-rating(entries[1].faceoff))*.012,-.25,.25);
  const side=random()<.5+edge?0:1,{faceoff,stats}=entries[side];
  for(const entry of entries)entry.stats.get(entry.faceoff[3]).faceoffs++;
  stats.get(faceoff[3]).wins++;
  stats.get(faceoff[3]).faceoffWinsTracked++;
 }
 for(const side of [0,1]){
  const {active,stats}=entries[side],opponent=entries[1-side];
  const shooters=active.filter(player=>['Attack','Midfield'].includes(player[2]));
  const shotWeight=player=>player[2]==='Attack'?3:2;
  for(const line of stats.values())line.shots=line.goals;
  const missed=opponent.stats.get(opponent.starters[GOALIE][3]).saves+Math.floor(boxRandom()*7)+4;
  for(let i=0;i<missed;i++)stats.get(leaderPick(shooters,shotWeight,boxRandom)[3]).shots++;
  for(const defender of opponent.stats.values()){
   for(let i=0;i<defender.checks;i++){
    if(boxRandom()>=.45)continue;
    defender.caused++;
    stats.get(leaderPick(shooters,shotWeight,boxRandom)[3]).turnovers++;
   }
  }
 }
 return entries.flatMap(({stats})=>[...stats.values()]);
}

function leaderMatchRows(match){
 const teams=match.teams.map(team=>team.id);
 const active=new Map([...match.lineups.flat(),...(match.faceoffSpecialists??[]).filter(Boolean),...roster(teams[0]),...roster(teams[1])].map(player=>[player[3],player]));
 return Object.entries(match.playerStats).map(([id,line])=>({
  id,name:active.get(id)?.[1]||knownPlayers.find(player=>player[3]===id)?.[1]||id,
  team:match.homeAppearances.has(id)?teams[0]:teams[1],position:active.get(id)?.[2],...line
 }));
}
function syncLeaderGames(playedIndex=-1,{trackProfiles=true,ledger}={}){
 const games=ledger??(season.leaderGames??=[]);
 for(let index=games.length;index<season.regular.length;index++){
  const game=season.regular[index];
  if(index===playedIndex){
   games.push(leaderMatchRows(g));
  }else if(game.a===season.club||game.b===season.club){
   // Old saves did not store the box score by fixture.
   games.push(null);
  }else games.push(simulateLeaderGame(game,index));
 }
 if(trackProfiles)syncLeaguePlayerHistory(games);
 return games;
}
function syncLeaguePlayerHistory(games){
 for(let i=season.leaderHistoryThrough??0;i<games.length;i++){
  const game=season.regular[i];
  // Games involving the user's club already went into player history at the final whistle.
  if(!game||game.a===season.club||game.b===season.club||!games[i])continue;
  const metadata={order:i,matchup:game.a+' vs '+game.b,score:game.x+'–'+game.y};
  for(const line of games[i])recordPlayerBox(line.id,{...line,games:1},metadata);
 }
 season.leaderHistoryThrough=games.length;
}
function leagueLeaderRows(games,stat){
 const totals=new Map();
 for(const game of games){
  for(const player of game||[]){
   const row=totals.get(player.id)||{name:player.name,team:player.team,value:0};
   row.value+=playerStatValue(player,stat)??0;
   row.team=player.team;
   totals.set(player.id,row);
  }
 }
 return [...totals.values()].filter(row=>row.value>0).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name));
}
function renderLeaders(){
 const games=syncLeaderGames(),rows=leagueLeaderRows(games,leaderCategory);
 const pages=Math.max(1,Math.ceil(rows.length/LEADERS_PER_PAGE));
 leaderPage=Math.max(0,Math.min(leaderPage,pages-1));
 const start=leaderPage*LEADERS_PER_PAGE;
 const tabs=Object.entries(leaderCategories).map(([key,label])=>
  '<button type="button" class="quiet" data-leader-stat="'+key+'" aria-pressed="'+(leaderCategory===key)+'">'+label+'</button>').join('');
 const table='<table class="rows"><thead><tr><th>Rank</th><th>Player</th><th>Club</th><th>'+leaderCategories[leaderCategory]+'</th></tr></thead><tbody>'+
  rows.slice(start,start+LEADERS_PER_PAGE).map(row=>'<tr><td>'+(1+rows.findIndex(r=>r.value===row.value))+'</td><td>'+escapeRoster(row.name)+'</td><td>'+row.team+'</td><td>'+row.value+'</td></tr>').join('')+'</tbody></table>';
 const pager=pages>1?'<div class="lobby-pager"><button type="button" class="quiet" data-leader-page="-1"'+(!leaderPage?' disabled':'')+'>Previous</button><span>'+(leaderPage+1)+' / '+pages+'</span><button type="button" class="quiet" data-leader-page="1"'+(leaderPage===pages-1?' disabled':'')+'>Next</button></div>':'';
 $('desk').innerHTML='<article class="card league-leaders"><div class="leader-categories">'+tabs+'</div>'+
  (rows.length?table:'<p>No recorded '+leaderCategories[leaderCategory].toLowerCase()+' yet this season.</p>')+pager+
  '<p class="leader-note">Regular season · Other matchups use simulated stats.'+(games.includes(null)?' Older played games have no recorded box score.':'')+'</p></article>';
}
