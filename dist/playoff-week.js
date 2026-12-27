'use strict';

function playoffIdleStatus(){
 if(season.collegeCalendar&&season.stage<2)return 'Awaiting NCAA field';
 const nationalStart=season.collegeCalendar?2:0;
 const lost=season.playoffs.some(game=>game.stage>=nationalStart&&
  (game.a===season.club&&game.x<game.y||game.b===season.club&&game.y<game.x));
 if(lost)return 'Eliminated';
 if(!L.playoffBracket(season).seeds.has(season.club))return 'Missed playoffs';
 return 'Bye week';
}

function renderIdlePlayoffDay(){
 const round=L.playoffRoundLabel(season);
 const upcoming=L.playoffPairs(season).map(([a,b])=>({a,b}));
 const last=season.playoffs.filter(game=>game.stage===season.stage-1);
 const previous=season.stage>0?L.playoffRoundLabel({...season,stage:season.stage-1}):'';
 const scoreRow=(a,b,x,y)=>{
  const team=(id,score)=>'<span class="idle-playoff-team">'+(id?mark(id)+
   '<b title="'+escapeRoster(L.full(id))+'">'+escapeRoster(L.college?L.team(id).city:L.team(id).name)+'</b>':'<b>TBD</b>')+
   (Number.isFinite(score)?'<strong>'+score+'</strong>':'')+'</span>';
  return '<li>'+team(a,x)+'<small aria-hidden="true">'+(Number.isFinite(x)?'–':'vs')+'</small>'+team(b,y)+'</li>';
 };
 function group(title,games){
  const limit=innerHeight<=360?2:3;
  const rows=games.slice(0,limit).map(({a,b,x,y})=>scoreRow(a,b,x,y)).join('');
  return '<section><h3>'+escapeRoster(title)+'</h3>'+
   (rows?'<ul>'+rows+'</ul>':'<p>No games this round.</p>')+
   (games.length>limit?'<small>+'+(games.length-limit)+' in the bracket</small>':'')+'</section>';
 }
 $('desk').innerHTML='<article class="card gameday-matchup idle-playoff-week"><header class="matchup-header"><h2>Playoffs</h2>'+
  '<span class="matchup-label">'+escapeRoster(round)+'</span><button type="button" class="quiet gameday-bracket-link" data-action="gameday-bracket">Playoff Bracket</button></header>'+
  '<div class="idle-playoff-content"><p><b>'+playoffIdleStatus()+'</b> · '+(upcoming.length===1?'1 game':upcoming.length+' games')+' this round</p>'+
  '<div class="idle-playoff-rounds">'+group('Up Next',upcoming)+(last.length?group(previous+' Results',last):'')+'</div></div>'+
  '<footer class="matchup-actions"><button type="button" class="primary" data-action="advance-playoff-week">Advance Week</button></footer></article>';
}

matchMedia('(max-height:360px)').addEventListener('change',()=>{
 if(!$('office').hidden&&$('desk').querySelector('.idle-playoff-week'))renderIdlePlayoffDay();
});

function advanceFranchisePlayoffWeek(){
 if(activeSlot===null||view!=='gameday'||season.awardsCeremony||season.championshipCeremony)return;
 const start=season.playoffs.length;
 if(!L.advanceIdlePlayoffRound(season,id=>franchiseTeamRating(id)))return;
 const edition=finalizeAwards();
 if(season.finished)queueChampionshipCeremony(edition);
 recordFranchiseInjuries(season.regular.length,start);
 reviewCoachingOffseason();
 Franchise.save(activeSlot,season);
 render();
 GameMenus.focus($('desk').querySelector('.primary'));
}
