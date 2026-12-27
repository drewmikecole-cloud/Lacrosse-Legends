'use strict';

function pendingCeremonyLabel(){
 if(season?.awardsCeremony)return 'Season Awards';
 if(season?.championshipCeremony)return 'Championship Ceremony';
 return '';
}

function championshipMvp(title,match){
 const club=title.champion;
 const finalists=[title.champion,title.runnerUp];
 const playedFinal=match?.teams.every(team=>finalists.includes(team.id));
 const players=playedFinal?[...roster(club),...match.lineups[match.teams.findIndex(team=>team.id===club)]]:roster(club);
 const byId=new Map(players.map(player=>[player[3],player]));
 const stats=playedFinal
  ?Object.entries(match.playerStats).filter(([id])=>match.homeAppearances.has(id)===(match.teams[0].id===club))
  :simulateLeaderGame({a:club,b:title.runnerUp,x:title.winnerScore,y:title.runnerUpScore},season.regular.length+season.playoffs.length)
   .filter(line=>line.team===club).map(line=>[line.id,line]);
 const ranked=stats.flatMap(([id,line])=>{
  const player=byId.get(id);
  if(!player)return [];
  const finalStats=Object.fromEntries(['goals','assists','shots','saves','balls','wins','checks']
   .filter(key=>Number.isFinite(line[key])).map(key=>[key,line[key]]));
  return [{player,stats:finalStats,impact:awardImpact(line)}];
 }).sort((a,b)=>b.impact-a.impact||b.stats.goals-a.stats.goals||a.player[1].localeCompare(b.player[1]));
 if(!ranked.length)return null;
 const {player,stats:finalStats}=ranked[0];
 return {player:[...player],tone:playerTone(player),stats:finalStats};
}

function queueChampionshipCeremony(edition,match){
 const title=edition?.championship;
 if(!title)return;
 title.mvp??=championshipMvp(title,match);
 season.championshipCeremony=true;
}

function renderChampionshipCeremony(){
 const {champion,runnerUp,winnerScore,runnerUpScore,mvp}=season.awardsHistory[awardSeason()].championship;
 const championTeam=L.team(champion);
 const winner=escapeRoster(L.full(champion));
 const opponent=escapeRoster(L.full(runnerUp));
 const statLabels={goals:'G',assists:'A',shots:'SH',saves:'SV',balls:'GB',wins:'FOW',checks:'CHK'};
 const mvpCard=mvp?'<div class="ceremony-portrait" style="--winner-color:'+championTeam.color+'">'+
  '<img class="ceremony-player-art" src="'+playerPortrait(mvp.player,champion,mvp.tone)+'" alt="">'+mark(champion)+'</div>'+
  '<strong>'+escapeRoster(mvp.player[1])+'</strong><span class="ceremony-winner-info">'+
   escapeRoster(mvp.player[2])+' · #'+escapeRoster(mvp.player[0])+'</span>'+
  '<dl class="ceremony-stats finals-stats" aria-label="Championship game stats">'+Object.entries(mvp.stats).map(([key,value])=>
   '<div><dt>'+statLabels[key]+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>':
  '<p>Championship player stats are unavailable.</p>';
 $('desk').innerHTML='<article class="card ceremony championship-ceremony" aria-labelledby="championship-heading">'+
  '<header class="ceremony-header"><h2 id="championship-heading">Championship Ceremony</h2><span>Season '+awardSeason()+'</span></header>'+
  '<div class="ceremony-grid championship-grid"><section class="ceremony-champion" style="--winner-color:'+championTeam.color+'">'+
   '<h3>Champions</h3><div class="championship-art">'+mark(champion)+'<div class="ceremony-icon">'+awardIcon('mvp')+'</div></div>'+
   '<strong>'+winner+'</strong><div class="championship-final" aria-label="'+winner+' '+winnerScore+', '+opponent+' '+runnerUpScore+'">'+
   '<strong>'+winnerScore+'–'+runnerUpScore+'</strong><span>Final vs '+opponent+'</span></div></section>'+
  '<section class="ceremony-winner"><h3>'+championshipPlayerTitle(champion)+'</h3>'+mvpCard+'</section></div>'+
  '<footer class="ceremony-footer"><button type="button" class="primary" data-championship-finish>Back to Clubhouse</button></footer></article>';
}

function dismissChampionshipCeremony(){
 delete season.championshipCeremony;
 Franchise.save(activeSlot,season);
 view='gameday';
 render();
 GameMenus.focus($('desk').querySelector('.primary'));
}
