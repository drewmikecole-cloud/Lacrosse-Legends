'use strict';

const storiesPages=new WeakMap();

function teamRankings(state,league){
 if(league.division){
  return (currentRankingsAreSimulated(state)?playedCollegeRanks(league,state):officialCollegeRanks(league))
   .filter(entry=>league.team(entry.id));
 }
 if(league.college)return [];
 return ['East','West'].flatMap(conference=>league.standings(state,conference))
  .sort((a,b)=>b.w/(b.w+b.l||1)-a.w/(a.w+a.l||1)||(b.pf-b.pa)-(a.pf-a.pa)||b.rating-a.rating||a.id.localeCompare(b.id))
  .map((team,index)=>({id:team.id,rank:index+1}));
}

function teamRankLabel(entry){
 if(!entry)return 'Unranked';
 const region=entry.region?.replace(/^Region /,'');
 return (region?region+' ':'')+'#'+entry.rank;
}

function rankingRecord(state,league,id){
 const record=league.standings?.(state,league.team(id).conference)?.find(team=>team.id===id);
 return (record?.w??0)+'–'+(record?.l??0);
}

function rankingRows(entries,state,league,{interactive=false,preview=false}={}){
 return '<ol class="news-rankings">'+entries.map(entry=>{
  const {id}=entry,team=league.team(id);
  const fullRank=escapeRoster(teamRankLabel(entry));
  const name=escapeRoster(league.college?team.city||team.name:team.name);
  const rank=preview?'<b aria-label="'+fullRank+'">#'+entry.rank+'</b>':'<b>'+fullRank+'</b>';
  const label=rank+league.badge(id)+'<span class="news-rank-name" title="'+name+'">'+name+'</span><small>'+rankingRecord(state,league,id)+'</small>';
  return '<li'+(id===state.club?' class="news-own-rank"':'')+'>'+ (interactive?clubProfileButton(id,label,'news-rank-row club-profile-link'):'<div class="news-rank-row">'+label+'</div>')+'</li>';
 }).join('')+'</ol>';
}

function proRankingsMarkup(state,league,interactive=false){
 return '<section class="league-rankings-panel"><h3>League Rankings</h3><p class="roster-note">Win percentage and goal differential. Team ratings break ties.</p>'+
  rankingRows(teamRankings(state,league),state,league,{interactive})+'</section>';
}

const storyFilters=new WeakMap();
const MOVE_TAGS={trade:'Trade',sign:'Signing',renew:'Extension',cut:'Release',retire:'Retirement',return:'One More Season'};

function rosterMoveStory(move,state,league){
 const trade=move.kind==='trade';
 if(!Object.hasOwn(MOVE_TAGS,move.kind)||trade&&(!league.team(move.first)||!league.team(move.second))||
    !trade&&move.club&&!league.team(move.club)||!trade&&!move.player)return null;
 const club=trade?move.first:move.club;
 const name=club?league.full(club):'Free agent';
 const when='Season '+move.year+' · '+move.phase;
 const featured=move.user||club===state.club;
 if(trade){
  const first=tradeStoryPackage(move,'first'),second=tradeStoryPackage(move,'second');
  const sent=tradeStoryAssets(move,'first'),received=tradeStoryAssets(move,'second');
  const opponent=league.full(move.second);
  return {club,opponent:move.second,tag:MOVE_TAGS.trade,kind:'trade',move,when,
   title:first[0]?opponent+' acquire '+first[0].name:second[0]?name+' acquire '+second[0].name:name+' and '+opponent+(move.firstCash||move.secondCash?' complete a trade':' swap picks'),
   body:opponent+' receive '+sent+'. '+name+' receive '+received+'.',
   actors:[{player:first[0],club:move.second},{player:second[0],club}].filter(actor=>actor.player)};
 }
 const {player,kind,term,annual}=move;
 if(!featured&&!['retire','return'].includes(kind)&&Number.isFinite(player.rating)&&player.rating<86)return null;
 const contract=term?term+'-year deal'+(annual?' at '+dollars(annual)+' per year':''):annual?'Deal worth '+dollars(annual)+' per year':'';
 const playerDetails=[player.row?.[2],Number.isFinite(player.rating)?player.rating+' OVR':''].filter(Boolean).join(' · ');
 const descriptions={
  sign:[name+' sign '+player.name,contract||playerDetails],
  renew:[player.name+' re-signs with '+name,contract||playerDetails],
  cut:[name+' release '+player.name,move.expired?'The player enters free agency after their contract expired.':'The player is now available in free agency.'],
  retire:[player.name+' retires',[club?'Last club '+name:'Free agent',Number.isFinite(move.age)?'Estimated age '+move.age:'',Number.isFinite(move.service)?move.service+' pro seasons':''].filter(Boolean).join(' · ')],
  return:[player.name+' will play another year',name+' persuaded the veteran to return.'+(contract?' '+contract+'.':'')]
 };
 const [title,body]=descriptions[kind];
 return {club:club??state.club,neutral:!club,tag:MOVE_TAGS[kind],kind,move,when,title,body:body||when,actors:[{player,club}]};
}
function rosterMoveStories(state,league){
 const logged=state.rosterTransactions??[];
 const covered=new Set(logged.filter(move=>move.kind==='retire').map(move=>move.player.id));
 const pastRetirements=Object.values(state.proLegacy?.retired??{}).filter(entry=>!covered.has(entry.player[3])).map(entry=>({
  kind:'retire',club:entry.club,phase:'Offseason',year:entry.year,age:entry.age,service:entry.service,
  player:{id:entry.player[3],name:entry.player[1],row:entry.player,tone:entry.tone,rating:entry.rating}
 }));
 return [...logged,...pastRetirements].sort((a,b)=>b.year-a.year)
  .map(move=>rosterMoveStory(move,state,league)).filter(Boolean);
}

function currentStories(state,league,fixture,filter='all'){
 const moves=rosterMoveStories(state,league);
 if(filter==='moves')return moves.length?moves:[{club:state.club,kind:'warmup',tag:'Roster Moves',
  title:'No roster headlines yet',body:'Trades, signings, cuts and retirements appear here.'}];
 const rounds=league.roundsFor?.(state)??[];
 const recent=state.playoffs.length?state.playoffs.slice(-3):state.regular.slice(-Math.min(state.regular.length,rounds[Math.max(0,state.week-1)]?.length||1));
 const results=recent.filter(game=>league.team(game.a)&&league.team(game.b)&&Number.isFinite(game.x)&&Number.isFinite(game.y))
  .sort((a,b)=>Number(b.a===state.club||b.b===state.club)-Number(a.a===state.club||a.b===state.club));
 const stories=results.slice(0,4).map(game=>{
  const [winner,loser,winScore,lossScore]=game.x>game.y?[game.a,game.b,game.x,game.y]:[game.b,game.a,game.y,game.x];
  const title=league.full(winner)+' beat '+league.full(loser)+' '+winScore+'–'+lossScore;
  return {club:winner,opponent:loser,kind:'result',tag:state.playoffs.includes(game)?'Playoff result':'Scoreboard',
   title,body:league.full(winner)+' are '+rankingRecord(state,league,winner)+' in the regular season. '+league.full(loser)+' are '+rankingRecord(state,league,loser)+'.'};
 });
 if(fixture&&league.team(fixture.opponent)){
  const opponent=fixture.opponent;
  stories.push({club:state.club,opponent,kind:'warmup',tag:fixture.label,
   title:league.full(state.club)+' vs '+league.full(opponent),
   body:league.full(state.club)+' ('+rankingRecord(state,league,state.club)+') face '+league.full(opponent)+' ('+rankingRecord(state,league,opponent)+').'});
 }
 if(filter==='games'||!moves.length)return stories.length?stories:[{club:state.club,kind:'warmup',tag:'Club news',title:league.full(state.club),
  body:'Game results will appear here as the season gets underway.'}];
 const year=state.year||1;
 const fresh=move=>move.year===year&&(move.week===undefined||move.week>=state.week-1)||
  move.year===year-1&&state.week===0&&['Offseason','Preseason'].includes(move.phase);
 return [...moves.filter(story=>fresh(story.move)),...stories,...moves.filter(story=>!fresh(story.move))];
}

const storySprites=new Map();
function filterStories(state,filter){
 storyFilters.set(state,filter);
 storiesPages.set(state,0);
}

const STORY_FRAMES=8;
function storySprite(row,team,tone,pose,facing,animated){
 const uniform=team?jerseyColors(team,'home'):undefined;
 const key=JSON.stringify([row[3],row[0],row[2],uniform,tone,pose,facing,animated]);
 if(storySprites.has(key))return storySprites.get(key);
 const canvas=document.createElement('canvas'),frames=animated?STORY_FRAMES:1;
 const width=56,height=52;
 canvas.width=width*frames;canvas.height=height;
 const context=canvas.getContext('2d');
 const kit=team?{...team,uniform}:{color:'#395971',accent:'#a7d7cc'};
 for(let frame=0;frame<frames;frame++){
  const progress=animated?frame/(frames-1):.43;
  const action=({
   result:'celebrate',sign:'salute',renew:'salute',return:'celebrate',retire:'salute',
   trade:'catch',cut:'',warmup:row[2]==='Goalie'?'save':row[2]==='Defense'?'check':'shoot'
  })[pose];
  const run=pose==='cut'||pose==='warmup'&&progress<.3;
  const actor={x:frame*width+28+(pose==='cut'?Math.round(progress*10)*facing:0),y:45,facing,side:0,
   keeper:row[2]==='Goalie',action:run?'':action,animLength:1,anim:Math.max(.01,1-progress),
   stride:progress*6,vx:run?42:0,cradleUntil:0};
  context.save();
  context.beginPath();context.rect(frame*width,0,width,height);context.clip();
  sprite(context,actor,kit,false,false,progress*1.15,row,tone);
  context.restore();
 }
 const url=canvas.toDataURL();
 if(storySprites.size>=120)storySprites.delete(storySprites.keys().next().value);
 storySprites.set(key,url);
 return url;
}

function storyArt(story,state,league,animated=false){
 const team=league.team(story.club);
 const actors=careerLeagueContext(state,league,()=>{
  const entries=story.actors??[{player:{row:featuredPlayer(story.club)},club:story.club}];
  return entries.map(({player,club},index)=>{
   const row=player.row??(player.id&&(retiredProPlayer(player.id)?.player??knownPlayers.find(row=>row[3]===player.id)??(club&&roster(club).find(row=>row[3]===player.id))));
   if(!row)return '';
   const facing=story.kind==='cut'||index===1?-1:1;
   const image=storySprite(row,league.team(club),player.tone??playerTone(row),story.kind,facing,animated);
   return '<span class="story-sprite'+(animated?' story-sprite-animated':'')+'" style="--story-sprite:url('+image+')"></span>';
  }).join('');
 });
 return '<div class="news-art" data-story-pose="'+story.kind+'" aria-hidden="true" style="'+teamMatchupColors(team)+'">'+
  (story.club&&!story.neutral?league.badge(story.club):'')+'<div class="story-actors">'+actors+'</div>'+
  (story.opponent?league.badge(story.opponent):'')+'</div>';
}

function gameDayNews(state,league,fixture,career=false){
 const story=currentStories(state,league,fixture)[0];
 const rank=teamRankings(state,league);
 const region=league.team(state.club).region;
 const preview=(region?rank.filter(entry=>entry.region===region):rank).slice(0,4);
 const storiesLink=career?'data-career-tab="stories"':'data-action="open-stories"';
 const rankingsLink=career?'data-career-tab="league" data-open-rankings':'data-league-view="rankings"';
 return '<div class="gameday-news"><button class="quiet game-story-preview" type="button" '+storiesLink+'>'+
  storyArt(story,state,league)+'<span><small>Top Stories</small><strong>'+escapeRoster(story.title)+'</strong></span><i aria-hidden="true">›</i></button>'+
  (preview.length?'<section class="gameday-rankings" aria-label="Rankings"><button class="quiet" type="button" '+rankingsLink+
   '>Top 4 Rankings <span aria-hidden="true">›</span></button>'+rankingRows(preview,state,league,{preview:true})+'</section>':'')+'</div>';
}

function storiesMarkup(state,league,fixture,career=false){
 const filter=storyFilters.get(state)??'all';
 const stories=currentStories(state,league,fixture,filter);
 const index=clamp(storiesPages.get(state)??0,0,stories.length-1);
 storiesPages.set(state,index);
 const story=stories[index];
 const tabs=[['all','All'],['moves','Roster Moves'],['games','Games']].map(([id,label])=>
  '<button class="quiet" type="button" data-story-filter="'+id+'" aria-pressed="'+(filter===id)+'">'+label+'</button>').join('');
 return '<article class="card stories-panel'+(career?' career-content':'')+'"><header class="matchup-header"><h2>Top Stories</h2>'+
  '<button class="quiet" type="button" '+(career?'data-career-tab="overview"':'data-action="stories-back"')+'><span>Game Day</span></button></header><nav class="story-filters" aria-label="Filter stories">'+tabs+'</nav>'+
  '<div class="story-feature">'+storyArt(story,state,league,true)+'<div class="story-copy" aria-live="polite"><small>'+escapeRoster(story.tag)+'</small><h3>'+
  escapeRoster(story.title)+'</h3><p>'+escapeRoster(story.body)+'</p>'+(story.when?'<time>'+escapeRoster(story.when)+'</time>':'')+'</div></div>'+
  ('<nav class="sub-pages story-pages" aria-label="Browse stories"><button class="quiet" type="button" data-story-step="-1" aria-label="Previous story"'+(!index?' disabled':'')+
   '>‹</button><span>'+(index+1)+' / '+stories.length+'</span><button class="quiet" type="button" data-story-step="1" aria-label="Next story"'+(index===stories.length-1?' disabled':'')+'>›</button></nav>')+'</article>';
}

function capSummary(used,{label='Salary cap',projected}={}){
 const room=GAME_CAP-used;
 return '<div class="team-cap" data-over-cap="'+((projected??room)<0)+'" aria-label="'+label+'">'+
  '<span><small>'+label+'</small><b>'+dollars(used)+' / '+dollars(GAME_CAP)+'</b></span>'+
  '<span class="cap-track" aria-hidden="true"><i style="width:'+clamp(used/GAME_CAP*100,0,100)+'%"></i></span>'+
  '<span><small>'+(room<0?'Over cap':'Cap space')+'</small><b>'+dollars(Math.abs(room))+'</b></span>'+
  (projected===undefined?'':'<span class="cap-projection"><small>After trade</small><b>'+dollars(Math.abs(projected))+(projected<0?' over':' space')+'</b></span>')+'</div>';
}
