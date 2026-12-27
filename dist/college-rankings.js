'use strict';

const NCAA_RANKINGS={
 d1:{label:'NCAA committee top 10',date:'April 18, 2026',source:'https://www.ncaa.com/news/lacrosse-men/article/2026-04-18/division-i-mens-lacrosse-committee-reveals-top-10',
  order:['ND','PRIN','UNC','SYR','RICH','JHU','COR','HARV','UMD','UVA']},
 d2:{label:'NCAA regional tournament seeds',date:'May 3, 2026',source:'https://autrojans.com/news/2026/5/3/mens-lacrosse-we-are-in-trojans-earn-second-straight-ncaa-championships-at-large-bid.aspx'},
 d3:{label:'NCAA regional NPI rankings',date:'May 3, 2026',source:'https://www.ncaa.com/rankings/lacrosse-men/d3/regional-rankings'}
};
const collegeRankCache=new WeakMap();
const collegeRankViews=new WeakMap();
const COLLEGE_RANKS_PER_PAGE=5;

function officialCollegeRanks(league){
 const snapshot=NCAA_RANKINGS[league.division];
 if(!snapshot)return [];
 return snapshot.order?snapshot.order.map((id,i)=>({id,rank:i+1,region:''})):
  league.teams.filter(team=>team.ncaaRank).map(team=>({id:team.id,rank:team.ncaaRank,region:team.region}));
}

function playedCollegeRanks(league,state){
 const games=state.regular;
 const cached=collegeRankCache.get(state);
 if(cached?.games===games&&cached.total===games.length)return cached.entries;
 const records=new Map(league.teams.map(team=>[team.id,[]]));
 for(const {a,b,x,y} of games){
  if(!records.has(a)||!records.has(b)||!Number.isFinite(x)||!Number.isFinite(y))continue;
  records.get(a).push({opponent:b,won:x>y?1:0});
  records.get(b).push({opponent:a,won:y>x?1:0});
 }
 function average(values){return values.length?values.reduce((sum,n)=>sum+n,0)/values.length:.5;}
 const gamesFor=(id,skip)=>records.get(id).filter(game=>game.opponent!==skip);
 const winPct=(id,skip)=>average(gamesFor(id,skip).map(game=>game.won));
 const opponentPct=(id,skip)=>average(gamesFor(id,skip).map(({opponent})=>winPct(opponent,id)));
 const gameScore=team=>.25*winPct(team.id)+.50*opponentPct(team.id)+
  .25*average(records.get(team.id).map(({opponent})=>opponentPct(opponent,team.id)));
 const entries=league.teams.filter(team=>records.get(team.id).length>=2)
  .map(team=>({id:team.id,score:gameScore(team),wins:records.get(team.id).reduce((total,game)=>total+game.won,0),region:team.region||''}))
  .sort((a,b)=>b.score-a.score||b.wins-a.wins||a.id.localeCompare(b.id));
 const counts=new Map();
 const ranked=entries.filter(entry=>{
  entry.rank=(counts.get(entry.region)??0)+1;
  counts.set(entry.region,entry.rank);
  return entry.rank<=(league.division==='d1'?10:league.division==='d2'?8:7);
 }).sort((a,b)=>a.region.localeCompare(b.region)||a.rank-b.rank);
 collegeRankCache.set(state,{games,total:games.length,entries:ranked,lookup:new Map(ranked.map(entry=>[entry.id,entry]))});
 return ranked;
}

const currentRankingsAreSimulated=state=>Boolean(state?.week>=3&&Array.isArray(state.regular)&&state.regular.length);
function collegeRankEntry(league,state,id){
 if(!NCAA_RANKINGS[league?.division])return null;
 if(!currentRankingsAreSimulated(state))return officialCollegeRanks(league).find(entry=>entry.id===id);
 playedCollegeRanks(league,state);
 return collegeRankCache.get(state).lookup.get(id);
}
function collegeRankBadge(league,state,id){
 const entry=collegeRankEntry(league,state,id);
 if(!entry)return '';
 const prefix=entry.region.startsWith('Region ')?entry.region.slice(7):entry.region.charAt(0);
 const subtitle=currentRankingsAreSimulated(state)?'Season ranking':NCAA_RANKINGS[league.division].label;
 return '<span class="college-rank" title="'+subtitle+(entry.region?' · '+entry.region:'')+
  '" aria-label="'+subtitle+(entry.region?' '+entry.region:'')+' number '+entry.rank+'">'+
  (prefix?prefix+' ':'')+'#'+entry.rank+'</span> ';
}

function collegeRankView(state){
 if(!collegeRankViews.has(state))collegeRankViews.set(state,{mode:'season',page:0});
 return collegeRankViews.get(state);
}
function adjustCollegeRankView(button,state){
 const view=collegeRankView(state);
 if(button.dataset.collegeRanks==='official'||button.dataset.collegeRanks==='season'){
  view.mode=button.dataset.collegeRanks;view.page=0;
 }else if(button.dataset.collegeRanks==='page')view.page+=Number(button.dataset.step);
}
function renderCollegeRankings(state,league,perPage=COLLEGE_RANKS_PER_PAGE){
 const snapshot=NCAA_RANKINGS[league.division],view=collegeRankView(state);
 const live=view.mode==='season'&&currentRankingsAreSimulated(state);
 const entries=live?playedCollegeRanks(league,state):officialCollegeRanks(league);
 const pages=Math.max(1,Math.ceil(entries.length/perPage));
 view.page=Math.max(0,Math.min(view.page,pages-1));
 const start=view.page*perPage;
 const rows=entries.slice(start,start+perPage).map(({id,region,rank,wins})=>{
  const own=id===state.club?' class="mine"':'';
  return '<tr'+own+'><td>#'+rank+'</td><td>'+league.badge(id)+escapeRoster(league.team(id).city)+'</td><td>'+
   (region||'National')+'</td>'+(live?'<td>'+wins+'</td>':'')+'</tr>';
 }).join('');
 return '<section class="college-rankings"><div class="rankings-toolbar"><h3>'+league.divisionLabel+' Rankings</h3><div>'+
  ['season','official'].map(mode=>'<button class="quiet" data-college-ranks="'+mode+'" aria-pressed="'+(view.mode===mode)+'">'+
   (mode==='season'?'This season':'NCAA 2026')+'</button>').join('')+'</div></div><p class="rankings-caption">'+
  (live?'In-game results and strength of schedule. Updates after each week.':snapshot.label+' · '+snapshot.date+
   ' · <a href="'+snapshot.source+'" target="_blank" rel="noopener noreferrer">Source</a>'+
   (view.mode==='season'?' · Season ranks begin after three games.':''))+'</p>'+
  '<table class="rows"><thead><tr><th scope="col">Rank</th><th scope="col">Program</th><th scope="col">Region</th>'+
  (live?'<th scope="col">Wins</th>':'')+'</tr></thead><tbody>'+rows+'</tbody></table>'+
  (pages>1?'<div class="lobby-pager"><button class="quiet" data-college-ranks="page" data-step="-1"'+(!view.page?' disabled':'')+
   '>Previous</button><span aria-live="polite">'+(view.page+1)+' / '+pages+'</span>'+
   '<button class="quiet" data-college-ranks="page" data-step="1"'+(view.page===pages-1?' disabled':'')+
   '>Next</button></div>':'')+'</section>';
}
