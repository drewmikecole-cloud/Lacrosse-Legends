'use strict';

function ceremonyPlayerTotals(id){
 const totals={games:0,goals:0,assists:0,saves:0,balls:0,wins:0};
 let position;
 for(const game of season.leaderGames||[]){
  const line=game?.find(player=>player.id===id);
  if(!line)continue;
  totals.games++;
  position=line.position||position;
  for(const key of ['goals','assists','saves','balls','wins'])totals[key]+=line[key]||0;
 }
 return {totals,position};
}

function ceremonyWinnerCard(key,winner){
 if(!winner)return '<section class="ceremony-winner ceremony-empty"><h3>Winner</h3><p>No eligible winner</p></section>';
 const {id,team:club,name}=winner;
 const team=L.team(club);
 const coach=key==='coach';
 const result=coach?null:ceremonyPlayerTotals(id);
 const player=coach?null:(team?roster(club).find(row=>row[3]===id):null)||
  knownPlayers.find(row=>row[3]===id)||['–',name,result.position||'Midfield',id||name];
 const info=coach?['COACH','RECORD '+seasonRecord(club)]:[positionShort[player[2]]||player[2]];
 if(team)info.push(L.full(club));
 const portrait=coach?coachPortraitMarkup():'<img class="ceremony-player-art" src="'+playerPortrait(player,club)+'" alt="">';
 const stats=coach||!result.totals.games?'':'<dl class="ceremony-stats">'+
  Object.entries(result.totals).map(([key,value])=>'<div><dt>'+playerStatLabels[key]+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
 return '<section class="ceremony-winner"><h3>Winner</h3><div class="ceremony-portrait" style="--winner-color:'+(team?.color||'#264553')+'">'+
  portrait+(team?mark(club):'')+'</div><strong>'+escapeRoster(name)+'</strong>'+
  '<span class="ceremony-winner-info">'+escapeRoster(info.join(' · '))+'</span>'+stats+'</section>';
}

function ceremonyAwardHistory(key,title){
 const rows=Object.entries(season.awardsHistory||{}).sort(([a],[b])=>Number(b)-Number(a)).flatMap(([year,edition])=>{
  const winner=edition.winners?.[key];
  if(!seasonAwardList(L,edition).some(([id,label])=>id===key&&label===title))return [];
  if(!winner)return [];
  return ['<li><span>S'+escapeRoster(year)+'</span><strong>'+escapeRoster(winner.name)+'</strong>'+
   '<span>'+escapeRoster(winner.team)+'</span></li>'];
 }).slice(0,4);
 return '<section class="ceremony-history"><h3>Recent Winners</h3>'+
  (rows.length?'<ol>'+rows.join('')+'</ol>':'<p>No winners recorded yet.</p>')+'</section>';
}

function renderAwardCeremony(){
 const progress=season.awardsCeremony;
 const awards=franchiseAwards();
 progress.page=clamp(progress.page,0,awards.length-1);
 if(progress.page===awards.length-1)progress.canContinue=true;
 const [key,title]=awards[progress.page];
 const winner=season.awardsHistory?.[awardSeason()]?.winners?.[key];
 $('desk').innerHTML='<article class="card ceremony" aria-labelledby="ceremony-heading">'+
  '<header class="ceremony-header"><h2 id="ceremony-heading" tabindex="-1">Season Awards</h2><span>Season '+awardSeason()+'</span></header>'+
  '<div class="ceremony-grid">'+ceremonyWinnerCard(key,winner)+
  '<section class="ceremony-trophy"><div class="ceremony-icon">'+awardIcon(key)+'</div><h3 aria-live="polite">'+escapeRoster(title)+'</h3></section>'+
  ceremonyAwardHistory(key,title)+'</div>'+
  '<footer class="ceremony-footer"><nav aria-label="Browse season awards">'+
  '<button type="button" class="quiet" data-ceremony-step="-1" aria-label="Previous award"'+(!progress.page?' disabled':'')+'>←</button>'+
  '<span aria-live="polite">'+(progress.page+1)+' / '+awards.length+'</span>'+
  '<button type="button" class="quiet" data-ceremony-step="1" aria-label="Next award"'+(progress.page===awards.length-1?' disabled':'')+'>→</button></nav>'+
  (progress.canContinue?'<button type="button" class="primary" data-ceremony-finish>Continue to Playoffs</button>':
   '<span class="ceremony-hint">Reach the last award to continue</span>')+'</footer></article>';
 if(key==='coach'&&winner){
  const seed=portraitSeed(winner.name);
  const look=winner.team===season.club?season.coachAppearance:{skin:seed%coachLooks.skin.length,hair:seed%coachLooks.hair.length,color:seed%coachLooks.color.length};
  paintCoachPortrait($('desk').querySelector('.coach-portrait'),look,L.team(winner.team));
 }
}

function handleAwardCeremony(button){
 const progress=season.awardsCeremony;
 if(button.dataset.ceremonyStep){
  const last=franchiseAwards().length-1;
  progress.page=clamp(progress.page+Number(button.dataset.ceremonyStep),0,last);
  if(progress.page===last)progress.canContinue=true;
  Franchise.save(activeSlot,season);
  renderAwardCeremony();
  const controls=$('desk');
  GameMenus.focus(controls.querySelector('[data-ceremony-step="'+button.dataset.ceremonyStep+'"]:not(:disabled)')||
   controls.querySelector('[data-ceremony-finish]')||controls.querySelector('[data-ceremony-step]:not(:disabled)'));
 }
 if(button.hasAttribute('data-ceremony-finish')&&progress.canContinue){
  delete season.awardsCeremony;
  Franchise.save(activeSlot,season);
  leagueView='schedule';scheduleType='playoffs';view='gameday';render();
  GameMenus.focus($('desk').querySelector('.primary'));
 }
}
