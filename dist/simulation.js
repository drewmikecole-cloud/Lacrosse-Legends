'use strict';

let lastSimulation=null;
const realismRatingEdge=(first,second)=>clamp((first-second)/18,-1,1);
const simStatKeys=countedPlayerStats.filter(key=>key!=='games');

function lineupOverall(lineup){
 return Math.round(lineup.reduce((sum,player)=>sum+overall(player),0)/lineup.length);
}

function simulateFixture(fixture,random=Math.random,preparation=fixture.allStar?0:readinessBonus(fixture),resume=null,stopAfter=4){
 const difficulty=resume?.difficulty??difficultyForFixture(fixture);
 const allStar=fixture.allStar?allStarMatchSetup(fixture):null;
 if(allStar)preparation=0;
 const teams=allStar?.teams??[L.team(season.club),L.team(fixture.opponent)];
 const lineups=resume?.lineups??allStar?.lineups??teams.map(team=>matchLineup(team.id));
 const style=teams.map(team=>clubStyle(team.id));
 const strengths=lineups.map((lineup,side)=>allStar?lineupOverall(lineup):franchiseTeamRating(teams[side].id,lineup));
 const realism=matchSettings.realism;
 const realismEdge=realism?realismRatingEdge(strengths[0],strengths[1]):0;
 const faceoffPlayers=teams.map((team,side)=>(resume?.faceoffSpecialists?resume.faceoffSpecialists[side]:allStar?allStar.faceoffSpecialists[side]:faceoffSpecialist(team.id))||lineups[side][FACEOFF]);
 const attacks=lineups.map(lineup=>lineup.filter(player=>['Attack','Midfield'].includes(player[2])));
 const defenses=lineups.map(lineup=>lineup.slice(6,9));
 const participants=lineups.map((lineup,side)=>[...new Map([...lineup,faceoffPlayers[side]].map(p=>[p[3],p])).values()]);
 const playerStats=Object.fromEntries(participants.flat().map(player=>[player[3],{
  games:1,...Object.fromEntries(simStatKeys.map(key=>[key,0]))
 }]));
 const stats=teams.map(()=>Object.fromEntries(simStatKeys.map(key=>[key,0])));
 const scores=resume?[...resume.scores]:[0,0],periods=[];
 const ratingsByPlayer=new Map(participants.flat().map(player=>[player[3],overall(player)]));
 const rating=player=>ratingsByPlayer.get(player[3]);
 const individual=realism?new Map(participants.flat().map(player=>[player[3],playerRealismRatings(player)])):null;
 const attribute=(player,key)=>individual?.get(player[3])?.[key]??0;
 const averageSkill=(players,key)=>players.reduce((total,player)=>total+attribute(player,key),0)/Math.max(1,players.length);
 const passing=attacks.map(players=>averageSkill(players,'passing'));
 const checking=defenses.map(players=>averageSkill(players,'defense'));
 const average=players=>players.reduce((total,player)=>total+rating(player),0)/players.length;
 const offense=attacks.map(average),defense=defenses.map(average);
 const weight=player=>Math.pow(rating(player)/75,4);
 function credit(side,player,key){
  stats[side][key]++;
  playerStats[player[3]][key]++;
 }
 function faceoff(){
  const edge=clamp((rating(faceoffPlayers[0])-rating(faceoffPlayers[1]))*.014+((style[0].draw??0)-(style[1].draw??0))*2 +realismEdge*.065-difficulty.drawAdvantage*.70,-.29,.29);
  const side=random()<.5+edge?0:1;
  for(const teamSide of [0,1])credit(teamSide,faceoffPlayers[teamSide],'faceoffs');
  credit(side,faceoffPlayers[side],'wins');
  credit(side,faceoffPlayers[side],'faceoffWinsTracked');
  return side;
 }
 function possession(side,forceGoal=false,overtime=false){
  const other=1-side,goalie=lineups[other][GOALIE];
  const ratingGap=strengths[side]-strengths[other];
  const teamEdge=(realism?clamp(ratingGap*.011,-.17,.17):ratingGap*.006)+(side?-1:1)*preparation*.14;
  const shooter=leaderPick(attacks[side],p=>weight(p)*(p[2]==='Attack'?2.2:1),random);
  const attackStyle=style[side], defendStyle=style[other];
  const stickPressure=side?-difficulty.ballSecurity*.23:difficulty.stripChance*.85;
  const causeTurnover=clamp(.19+stickPressure-teamEdge+(defense[other]-offense[side])*.004+
   (checking[other]-passing[side])*.055+
   ((defendStyle.check??0)-(attackStyle.protection??0)-(attackStyle.hands??0))*.34-(attackStyle.breakSpeed??0)*.17,.07,.38);
  if(!forceGoal&&random()<causeTurnover){
   const defender=leaderPick(defenses[other],player=>weight(player)*(1+attribute(player,'defense')*.27),random);
   credit(other,defender,'checks');credit(other,defender,'balls');
   credit(other,defender,'caused');credit(side,shooter,'turnovers');
   return other;
  }
  credit(side,shooter,'shots');
  const goalieEdge=other?difficulty.goalieReach:0;
  const chance=clamp(.46+teamEdge-goalieEdge*.032+(rating(shooter)-rating(goalie))*.008+
   (attribute(shooter,'shooting')-attribute(goalie,'defense'))*.065+
   (offense[side]-defense[other])*.004+(attackStyle.shotSpeed??0)*.25+(attackStyle.finishing??0)*.027+
   (attackStyle.dodge??0)*.19+(attackStyle.carry??0)*.15-(defendStyle.goalie??0)*.027,.19,.72);
  if(!forceGoal&&random()>=chance){
   if(random()<.76+goalieEdge*.035)credit(other,goalie,'saves');
   if(random()<.65)credit(other,leaderPick(lineups[other].slice(3,9),player=>weight(player)*(1+attribute(player,'speed')*.24),random),'balls');
   return other;
  }
  scores[side]+=!overtime&&!L.college&&random()<.09?2:1;
  credit(side,shooter,'goals');
  credit(other,goalie,'goalsAllowed');
  if(random()<.69+passing[side]*.10)credit(side,leaderPick(attacks[side].filter(player=>player!==shooter),
   player=>weight(player)*(1+attribute(player,'passing')*.28),random),'assists');
  return null;
 }
 const quarterMinutes=resume?resume.quarterLength/60:matchSettings.minutes;
 const basePossessions=8+Math.round(quarterMinutes*3);
 const firstPeriod=resume?resume.quarter-1:0;
 for(let period=firstPeriod;period<stopAfter;period++){
  const partial=resume&&period===firstPeriod;
  const fraction=partial?clamp(resume.time/resume.quarterLength,0,1):1;
  const possessions=Math.ceil((basePossessions+Math.floor(random()*5)-2)*fraction);
  if(possessions){
   let side=partial?(resume.pos??faceoff()):faceoff();
   for(let i=0;i<possessions;i++)side=possession(side??faceoff());
  }
  periods.push([...scores]);
 }
 const overtime=stopAfter===4&&scores[0]===scores[1];
 if(overtime){
  let side=firstPeriod===4?(resume.pos??faceoff()):faceoff();
  for(let attempt=0;scores[0]===scores[1];attempt++)side=possession(side??faceoff(),attempt>=30,true);
  periods.push([...scores]);
 }
 return {teams,lineups,participants,ratings:strengths,stats,playerStats,scores,periods,overtime,
  homeAppearances:new Set(participants[0].map(player=>player[3]))};
}

function canSimMatchRemainder(match){
 return !!(match&&!match.running&&!match.finished&&!match.recorded&&!match.practice&&!match.scrimmage&&
  ['pause','timeout','quarter'].includes(match.stoppage));
}

function finishSimulatedMatch(match,{injured=false}={}){
 if(g!==match||match.finished||match.recorded||!match.fixture)return;
 const lineups=match.lineups.map(lineup=>[...lineup]);
 const faceoffSpecialists=[...match.faceoffSpecialists];
 if(injured){
  const {side,slot}=match.liveIncident;
  const replacement=availableLiveReplacements(side,slot)[0]||emergencyLiveReplacement(side,slot);
  if(slot===FACEOFF_LINEUP_SLOT)faceoffSpecialists[side]=replacement;
  else lineups[side][slot]=replacement;
 }
 const faceoffPending=match.face||match.wait||match.loose||match.stoppage==='timeout';
 const resume={
  scores:match.scores,quarter:match.quarter,time:match.time,quarterLength:match.quarterLength,
  difficulty:match.difficulty,pos:faceoffPending?null:match.owner?.side??match.flight?.side??match.pos,lineups,faceoffSpecialists
 };
 const bonus=match.preparation??readinessBonus(match.fixture);
 const result=simulateFixture(match.fixture,Math.random,bonus,resume);
 for(const [side,stats] of result.stats.entries()){
  for(const [key,value] of Object.entries(stats))match.stats[side][key]=(match.stats[side][key]||0)+value;
 }
 for(const [side,players] of result.participants.entries()){
  for(const player of players){
   if(side===0)match.homeAppearances.add(player[3]);
   const stats=result.playerStats[player[3]];
   const line=playerAppearance(player);
   for(const key of simStatKeys)line[key]=(line[key]||0)+stats[key];
  }
 }
 match.scores=result.scores;
 match.simulatedRemainder=true;
 match.quarter=result.overtime||match.quarter===5?5:4;
 match.time=match.shot=0;
 match.stoppage=match.liveIncident=match.face=match.flight=match.loose=null;
 match.wait=0;
 $('sub-overlay').hidden=true;
 finishMatch();
}

function simNextGame(){
 if(activeSlot===null||view!=='gameday'||g?.running)return;
 const fixture=L.nextFixture(season);
 if(!fixture)return;
 const result=simulateFixture(fixture);
 g=result;
 recordFranchiseMatch();
 g=null;
 lastSimulation={...result,label:fixture.label,shown:1};
 const current=lastSimulation;
 view='sim-result';render();
 function revealPeriod(){
  if(view!=='sim-result'||lastSimulation!==current||current.shown>=current.periods.length)return;
  current.shown++;
  renderSimResult();
  if(current.shown<current.periods.length)setTimeout(revealPeriod,450);
 }
 setTimeout(revealPeriod,450);
}

function renderSimResult(){
 const {teams,ratings,stats,playerStats,participants,periods,shown,saved,label}=lastSimulation;
 const final=shown===periods.length;
 const score=periods[shown-1];
 const periodName=index=>index===4?'OT':'Q'+(index+1);
 const teamTotals=side=>stats[side].shots+' shots · '+stats[side].saves+' saves · '+stats[side].wins+' draws won';
 const performance=line=>line.goals*5+line.assists*3+line.saves*.8+line.wins*.7+line.balls*.35;
 const teamMarkup=teams.map((team,side)=>{
  const leaders=[...participants[side]].sort((a,b)=>performance(playerStats[b[3]])-performance(playerStats[a[3]])).slice(0,3);
  return '<section><h3>'+escapeRoster(team.name)+' <small>'+ratings[side]+' OVR</small></h3>'+
   (final?'<p>'+teamTotals(side)+'</p><table class="rows"><thead><tr><th scope="col">Player</th><th scope="col">G</th><th scope="col">A</th><th scope="col">SV</th><th scope="col">FO</th></tr></thead><tbody>'+
    leaders.map(player=>'<tr><th scope="row">'+escapeRoster(player[1])+'</th>'+
     ['goals','assists','saves','wins'].map(key=>'<td>'+playerStats[player[3]][key]+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')+'</section>';
 }).join('');
 $('desk').innerHTML='<article class="card sim-result"><header class="matchup-header"><h2>Sim Game</h2><span>'+escapeRoster(label)+'</span></header>'+
  '<div class="sim-score"><span>'+mark(teams[0].id)+'</span><strong aria-live="polite">'+score.join(' – ')+'</strong><span>'+mark(teams[1].id)+'</span></div>'+
  '<div class="sim-periods">'+periods.slice(0,shown).map((total,index)=>'<span>'+periodName(index)+' <b>'+total.join('–')+'</b></span>').join('')+'</div>'+
  '<div class="sim-teams">'+teamMarkup+'</div>'+
  '<footer class="matchup-actions"><span role="status">'+(final?(saved?'Final · Stats and XP saved':'Final · Browser storage unavailable'):'End of '+periodName(shown-1))+'</span>'+
  (final?'<button class="primary" data-action="sim-done">'+(pendingCeremonyLabel()||'Continue')+'</button>':'<button class="quiet" data-action="sim-skip">Skip to final</button>')+'</footer></article>';
}
