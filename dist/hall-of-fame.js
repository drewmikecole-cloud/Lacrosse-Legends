'use strict';

const HALL_PAGE_SIZE=6;
let hallPage=0;

function hallEntries(){
 return season.playerHallOfFame||[];
}
function hallEntry(id){
 return hallEntries().find(entry=>entry.player[3]===id);
}
function profilePlayerAwards(player){
 const awards=new Map();
 for(const award of [...(hallEntry(player[3])?.awards||[]),...playerAwardHistory(player)]){
  awards.set([award.year,award.key,award.title].join(':'),award);
 }
 return [...awards.values()].sort((a,b)=>Number(b.year)-Number(a.year));
}
function updateHallEntry(entry,player,club){
 Object.assign(entry,{
  player:[...player],club,clubName:club?L.full(club):'Free agent',
  rating:overall(player),tone:playerTone(player)
 });
}
function refreshPlayerHall(){
 const entries=hallEntries();
 if(!entries.length)return;
 const players=new Map();
 for(const team of L.teams){
  for(const player of roster(team.id))players.set(player[3],{player,club:team.id});
 }
 for(const player of freeAgentPool())players.set(player[3],{player,club:null});
 for(const entry of entries){
  const current=players.get(entry.player[3]);
  if(current)updateHallEntry(entry,current.player,current.club);
  entry.awards=profilePlayerAwards(entry.player);
 }
}
function hallPortrait(entry){
 return playerPortrait(entry.player,entry.club,entry.tone,franchiseLeague(entry.club).team(entry.club));
}
function playerHallButton(player){
 const inducted=!!hallEntry(player[3]);
 return '<button type="button" class="quiet hall-toggle" data-hall-toggle aria-pressed="'+inducted+'">'+
  (inducted?'Remove from Personal Hall':'Add to Personal Hall')+'</button>';
}
function hallMedals(awards){
 const medals=new Map();
 for(const {key,title} of awards){
  const medal=medals.get(title)||{key,count:0};
  medal.count++;
  medals.set(title,medal);
 }
 if(!medals.size)return '<span class="hall-no-awards">No awards</span>';
 const shown=[...medals].slice(0,3);
 return shown.map(([title,{key,count}])=>'<span class="hall-medal" title="'+escapeRoster(title)+'" aria-label="'+escapeRoster(title)+': '+count+'">'+
  awardIcon(key)+(count>1?'×'+count:'')+'</span>').join('')+
  (medals.size>shown.length?'<span>+'+(medals.size-shown.length)+'</span>':'');
}
function renderPlayerHall(){
 const entries=hallEntries(),pages=Math.max(1,Math.ceil(entries.length/HALL_PAGE_SIZE));
 hallPage=Math.max(0,Math.min(hallPage,pages-1));
 const cards=entries.slice(hallPage*HALL_PAGE_SIZE,(hallPage+1)*HALL_PAGE_SIZE).map(entry=>{
  const {player,club,clubName,rating,awards}=entry;
  const name=escapeRoster(player[1]);
  const crest=club?franchiseLeague(club).badge(club):'';
  return '<button type="button" class="hall-player" data-hall-player="'+escapeRoster(player[3])+'" aria-label="'+name+', view player stats">'+
   '<span class="hall-player-top"><span>'+positionShort[player[2]]+'</span><span>'+rating+' OVR</span></span>'+
   '<span class="hall-art"><img src="'+hallPortrait(entry)+'" alt="">'+crest+'</span>'+
   '<strong title="'+name+'">'+name+'</strong><span class="hall-club">'+escapeRoster(clubName)+'</span>'+
   '<span class="hall-medals">'+hallMedals(awards)+'</span></button>';
 }).join('');
 $('desk').innerHTML='<article class="card hall-card"><header class="lobby-card-header"><div><h2>Personal Player Hall of Fame</h2>'+
  '<p>'+entries.length+' '+(entries.length===1?'inductee':'inductees')+'</p></div><button class="quiet" type="button" data-pro-hall-open>PLL Hall of Fame</button><button class="quiet" type="button" data-hall-back>Back to History</button></header>'+
  (cards?'<div class="hall-grid">'+cards+'</div>':'<p class="hall-empty">Open any player profile and select Add to Personal Hall to start your collection.</p>')+
  (pages>1?'<div class="lobby-pager"><button class="quiet" type="button" data-hall-page="-1"'+(!hallPage?' disabled':'')+'>Previous</button>'+
   '<span aria-live="polite">'+(hallPage+1)+' / '+pages+'</span><button class="quiet" type="button" data-hall-page="1"'+(hallPage===pages-1?' disabled':'')+'>Next</button></div>':'')+
  (rosterStatus?'<p class="hall-status" role="status">'+escapeRoster(rosterStatus)+'</p>':'')+'</article>';
}
function handlePlayerHall(button){
 const data=button.dataset;
 if(view==='awards'&&data.hallOpen!==undefined){
  refreshPlayerHall();
  hallPage=0;rosterStatus='';view='hall-of-fame';render();
  GameMenus.focus($('desk').querySelector('[data-hall-back]'));
  return true;
 }
 if(view==='hall-of-fame'){
  if(data.hallBack!==undefined){
   rosterStatus='';view='awards';render();
   GameMenus.focus($('desk').querySelector('[data-hall-open]'));
   return true;
  }
  if(data.hallPage){
   hallPage+=Number(data.hallPage);renderPlayerHall();
   GameMenus.focus($('desk').querySelector('[data-hall-page]:not(:disabled)'));
   return true;
  }
  if(data.hallPlayer){
   const hall=hallEntry(data.hallPlayer);
   if(!hall)return false;
   selectedProfile={player:hall.player,club:hall.club,hall,from:view,tab:'stats',awardPage:0};
   rosterStatus='';view='profile';render();
   GameMenus.focus($('profile-back'));
   return true;
  }
 }
 if(view!=='profile'||data.hallToggle===undefined)return false;
 const {player,club,hall}=selectedProfile;
 const entries=season.playerHallOfFame??=[];
 const current=hallEntry(player[3]);
 if(current)entries.splice(entries.indexOf(current),1);
 else{
  const entry={awards:playerAwardHistory(player)};
  updateHallEntry(entry,player,club);
  entries.unshift(entry);
 }
 rosterStatus=Franchise.save(activeSlot,season)?(current?'Removed from Hall of Fame.':'Added to Hall of Fame.'):'Updated in memory. Storage is unavailable.';
 if(hall){
  view=selectedProfile.from;selectedProfile=null;render();
  GameMenus.focus($('desk').querySelector('[data-hall-back]'));
 }else{
  renderPlayerProfile();
  GameMenus.focus($('desk').querySelector('[data-hall-toggle]'));
 }
 return true;
}
