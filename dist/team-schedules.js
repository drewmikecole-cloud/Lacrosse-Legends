'use strict';

function scheduleSeasonGames(state,league,includeUpcoming=false){
 const games=[];
 let offset=0;
 for(const [week,round] of league.roundsFor(state).entries()){
  for(const [a,b] of round){
   const result=state.regular[offset++];
   if(result)games.push({...result,week:week+1});
   else if(includeUpcoming&&week>=state.week)games.push({a,b,week:week+1});
  }
 }
 for(const result of state.regular.slice(offset))games.push(result);
 return games.concat(state.playoffs.map(result=>({...result,stage:result.stage??0})));
}

function archiveTeamSchedule(state,league){
 const {club,collegeCalendar,proExpansion,clubRelocations}=state;
 const ids=league.teams.map(team=>team.id),positions=new Map(ids.map((id,i)=>[id,i]));
 const games=scheduleSeasonGames(state,league).filter(game=>positions.has(game.a)&&positions.has(game.b));
 const rounds=[];
 for(const {stage} of state.playoffs)if(stage!==undefined)rounds[stage]=league.playoffRoundLabel({...state,stage});
 return {club,collegeCalendar,proExpansion,clubRelocations,ids,rounds,
  games:games.flatMap(({a,b,x,y,week,stage})=>[positions.get(a),positions.get(b),x,y,stage===undefined?week??0:-stage-1])};
}

function historicalScheduleSource(edition,live,legacy){
 if(live){
  const league=franchiseLeagueForSave(live);
  return {league,club:live.club,games:scheduleSeasonGames(live,league),records:scheduleTeamRecords(league,live),
   round:stage=>league.playoffRoundLabel({...live,stage})};
 }
 if(legacy)return historicalScheduleSource(edition,legacy);
 const saved=edition?.teamSchedule,bracket=edition?.playoffBracket;
 if(!saved&&!bracket)return null;
 const league=franchiseLeagueForSave(saved??bracket.state);
 const records=new Map((edition.standings?.groups??[]).flatMap(group=>group.teams.map(team=>[team.id,team.w+'–'+team.l])));
 if(saved){
  const games=[];
  for(let i=0;i<saved.games.length;i+=5){
   const [home,away,x,y,round]=saved.games.slice(i,i+5);
   games.push({a:saved.ids[home],b:saved.ids[away],x,y,week:round>0?round:undefined,stage:round<0?-round-1:undefined});
  }
  return {league,club:saved.club,games,records,round:stage=>saved.rounds[stage]};
 }
 const {state}=bracket;
 const {rounds,playIns=[],opening=[],quarters=[],semis=[],final}=bracket.bracket;
 const playoffRounds=rounds??[playIns,opening,quarters,semis,final?[final]:[]].filter(round=>round.length);
 const games=playoffRounds.flatMap((round,stage)=>round.filter(game=>Number.isFinite(game?.x)&&Number.isFinite(game?.y))
  .map(game=>({...game,stage})));
 const labels=[...(playIns.length?['Play-In']:[]),...(opening.length?['First Round']:[]),'Quarterfinal','Semifinal','Championship'];
 return {league,club:state.club,games,records,partial:true,round:stage=>state.collegeCalendar?collegeRoundName(state,stage):labels[stage]};
}

function currentScheduleSource(state,league){
 return {league,club:state.club,games:scheduleSeasonGames(state,league,true),records:scheduleTeamRecords(league,state),
  currentWeek:state.week+1,rankState:state,round:stage=>league.playoffRoundLabel({...state,stage})};
}

function teamScheduleMarkup(source,{team,page=0,perPage,id,pager,profile=false,allStar=null}){
 if(!source)return '<p class="roster-note">Game results were unavailable when this season was saved.</p>';
 const {league,club,records,round,partial,currentWeek,rankState}=source;
 const selected=league.team(team)?team:club;
 const names=league.teams.map(({id})=>[id,league.full(id)]).sort((a,b)=>a[1].localeCompare(b[1]));
 const selector='<select id="'+id+'" aria-label="Schedule team">'+names.map(([id,name])=>
  '<option value="'+id+'"'+(selected===id?' selected':'')+'>'+escapeRoster(name)+'</option>').join('')+'</select>';
 const games=source.games.filter(({a,b})=>a===selected||b===selected);
 if(allStar&&selected===club)games.splice(ALL_STAR_WEEK,0,{allStar});
 const pages=Math.max(1,Math.ceil(games.length/perPage)),current=clamp(page,0,pages-1),start=current*perPage;
 const rows=games.slice(start,start+perPage).map(game=>{
  if(game.allStar){
   const {year,result}=game.allStar;
   return '<tr><td>★</td><td><button class="quiet" data-all-star-year="'+year+'">East vs West All-Stars</button></td><td>Exhibition</td><td>'+
    (result?result.scores['AS-E']+'–'+result.scores['AS-W']:'Upcoming')+'</td></tr>';
  }
  const home=game.a===selected,opponent=home?game.b:game.a;
  const name=league.team(opponent)?league.full(opponent):opponent;
  const conference=rankState?.collegeCalendar&&league.team(selected).conference!=='Independent'&&
   league.team(opponent)?.conference===league.team(selected).conference;
  const label=(home?'vs ':'at ')+league.badge(opponent)+
   '<span title="'+escapeRoster(name+(conference?' · Conference game':''))+'">'+(rankState?collegeRankBadge(league,rankState,opponent):'')+escapeRoster(name)+'</span>';
  const own=home?game.x:game.y,other=home?game.y:game.x;
  const result=Number.isFinite(own)&&Number.isFinite(other)?(own>other?'W ':own<other?'L ':'T ')+own+'–'+other:'Upcoming';
  const when=game.stage!==undefined?round?.(game.stage)??'Playoff':rankState?.collegeCalendar&&game.week?
   ['Feb','Mar','Apr'][collegeSeasonMonth(rankState,game.week-1)-2]+' · '+game.week:game.week??'Season';
  return '<tr'+(game.week===currentWeek&&currentWeek!==undefined?' class="mine"':'')+'><td>'+when+'</td><td>'+
   (profile&&league.team(opponent)?clubProfileButton(opponent,label):'<span class="team-schedule-opponent">'+label+'</span>')+'</td><td class="schedule-record">'+
   (records.get(opponent)??'—')+'</td><td class="team-schedule-result">'+result+'</td></tr>';
 }).join('');
 return '<div class="team-schedule"><div class="team-schedule-controls">'+selector+
  '<p class="schedule-own-record">Season record <b>'+(records.get(selected)??'—')+'</b></p></div>'+
  (partial?'<p class="roster-note">Only playoff scores were saved for this season.</p>':'')+
  (rows?'<table class="rows schedule-records"><thead><tr><th>Round</th><th>Opponent</th><th>Record</th><th>Result</th></tr></thead><tbody>'+rows+
   '</tbody></table>'+pager(current,pages,games.length):'<p class="roster-note">No recorded games for this team.</p>')+'</div>';
}
