'use strict';

const RIVALRY={closeMargin:2,closeBonus:2,playoffBonus:3,finalBonus:2,thresholds:[5,10,16],pageSize:5};
const RIVALRY_LABELS=['Developing','Rivalry Game','Heated Rivalry','Major Rivalry'];
let rivalryPage=0;

function rivalryLedger(state){
 // Carry completed seasons as totals. Read this season's actual scores for played and simulated games.
 const ledger={...state.rivalryArchive};
 function add(game,postseason){
  if(game.a!==state.club&&game.b!==state.club||!Number.isFinite(game.x)||!Number.isFinite(game.y))return;
  const [first,second]=[game.a,game.b].sort();
  const key=first+'|'+second;
  const last=ledger[key]??{first,second,games:0,firstWins:0,close:0,playoffs:0,heat:0};
  const close=Math.abs(game.x-game.y)<=RIVALRY.closeMargin;
  const winner=game.x>game.y?game.a:game.b;
  ledger[key]={
   ...last,games:last.games+1,firstWins:last.firstWins+Number(winner===first),close:last.close+Number(close),
   playoffs:last.playoffs+Number(postseason),
   playoffDecisions:(last.playoffDecisions??0)+Number(postseason),
   firstPlayoffWins:(last.firstPlayoffWins??0)+Number(postseason&&winner===first),
   heat:last.heat+1+(close?RIVALRY.closeBonus:0)+
    (postseason?RIVALRY.playoffBonus+(game.stage===finalPlayoffStage(state)?RIVALRY.finalBonus:0):0)
  };
 }
 for(const game of state.regular??[])add(game,false);
 for(const game of state.playoffs??[])add(game,true);
 return ledger;
}
function rivalryDetails(entry,club){
 const wins=entry.first===club?entry.firstWins:entry.games-entry.firstWins;
 const decisions=entry.playoffDecisions??0,firstWins=entry.firstPlayoffWins??0;
 const playoffWins=entry.first===club?firstWins:decisions-firstWins;
 const unknownPlayoffs=Math.max(0,entry.playoffs-decisions);
 const playoffRecord=decisions||!unknownPlayoffs?playoffWins+'–'+(decisions-playoffWins):'—';
 const level=entry.games>=2||entry.playoffs?RIVALRY.thresholds.filter(threshold=>entry.heat>=threshold).length:0;
 return {
  ...entry,opponent:entry.first===club?entry.second:entry.first,
  record:wins+'–'+(entry.games-wins),playoffRecord,playoffWins,playoffLosses:decisions-playoffWins,unknownPlayoffs,level,label:RIVALRY_LABELS[level]
 };
}
function rivalryMatchup(state,fixture){
 if(!fixture||fixture.exhibition||fixture.practice||fixture.scrimmage||fixture.showcase)return null;
 const key=[state.club,fixture.opponent].sort().join('|');
 const entry=rivalryLedger(state)[key];
 return entry?rivalryDetails(entry,state.club):null;
}
function rivalryButton(state,fixture,career=false){
 const rivalry=rivalryMatchup(state,fixture),level=rivalry?.level??0;
 return '<button class="quiet rivalry-link" type="button" '+(career?'data-career-tab':'data-action')+'="rivalries"'+
  (level?' data-rivalry-level="'+level+'" aria-label="'+rivalry.label+', head-to-head '+rivalry.record+', view rivalries"':'')+'>'+
  (level?rivalry.label+' · '+rivalry.record:'Rivalries')+'</button>';
}
function editRivalryPlayoffRecord(state,league,opponent,save,refresh){
 const key=[state.club,opponent].sort().join('|');
 const entry=rivalryLedger(state)[key];
 const archived=state.rivalryArchive?.[key];
 if(!entry||!archived)return;
 const details=rivalryDetails(entry,state.club);
 if(!details.unknownPlayoffs)return;
 const opponentLeague=league.team(opponent)?league:franchiseLeague(opponent);
 const label=opponentLeague.team(opponent)?opponentLeague.full(opponent):opponent;
 GameMenus.editForm('Playoff record vs. '+label,
  '<p>Enter your total playoff wins and losses against this team.</p><div class="rivalry-edit-fields">'+
  '<label>Wins<input name="wins" type="text" inputmode="numeric" required value="'+details.playoffWins+'"></label>'+
  '<label>Losses<input name="losses" type="text" inputmode="numeric" required value="'+details.playoffLosses+'"></label></div>',
  fields=>{
   const wins=Number(fields.wins.value),losses=Number(fields.losses.value);
   if(!/^\d+$/.test(fields.wins.value)||!/^\d+$/.test(fields.losses.value)||!Number.isSafeInteger(wins+losses))return 'Enter whole numbers for wins and losses.';
   if(wins<details.playoffWins||losses<details.playoffLosses)return 'Keep at least '+details.playoffWins+' wins and '+details.playoffLosses+' losses already recorded.';
   const knownFirst=entry.firstPlayoffWins??0;
   const currentFirst=knownFirst-(archived.firstPlayoffWins??0);
   const currentDecisions=(entry.playoffDecisions??0)-(archived.playoffDecisions??0);
   const playoffDecisions=wins+losses-currentDecisions;
   const previous=state.rivalryArchive;
   state.rivalryArchive={...previous,[key]:{
    ...archived,playoffs:playoffDecisions,playoffDecisions,
    firstPlayoffWins:(entry.first===state.club?wins:losses)-currentFirst
   }};
   if(save())return '';
   state.rivalryArchive=previous;
   save();
   return 'The browser could not save this record.';
  },
  refresh);
}
function renderRivalries(state,league,career=false){
 const rivals=Object.values(rivalryLedger(state))
  .filter(entry=>entry.first===state.club||entry.second===state.club)
  .map(entry=>rivalryDetails(entry,state.club))
  .sort((a,b)=>b.heat-a.heat||b.games-a.games||a.opponent.localeCompare(b.opponent));
 const pages=Math.max(1,Math.ceil(rivals.length/RIVALRY.pageSize));
 rivalryPage=clamp(rivalryPage,0,pages-1);
 const start=rivalryPage*RIVALRY.pageSize;
 const rows=rivals.slice(start,start+RIVALRY.pageSize).map(rival=>{
  const opponentLeague=league.team(rival.opponent)?league:franchiseLeague(rival.opponent);
  const label=opponentLeague.team(rival.opponent)?opponentLeague.full(rival.opponent):rival.opponent;
  const record=rival.unknownPlayoffs?'<button class="quiet rivalry-record-edit" type="button" data-rivalry-record="'+escapeRoster(rival.opponent)+
   '" aria-label="Edit playoff record against '+escapeRoster(label)+'">'+rival.playoffRecord+'*</button>':rival.playoffRecord;
  return '<tr><td><span class="rivalry-club">'+opponentLeague.badge(rival.opponent)+escapeRoster(label)+'</span></td><td>'+
   rival.record+'</td><td>'+rival.close+'</td><td class="rivalry-playoff-record">'+record+'</td><td><span class="rivalry-tier" data-rivalry-level="'+
   rival.level+'">'+rival.label+'</span></td></tr>';
 });
 const pager=pages>1?'<div class="lobby-pager"><button class="quiet" type="button" data-rivalry-page="-1"'+(!rivalryPage?' disabled':'')+
  '>Previous</button><span aria-live="polite">'+(rivalryPage+1)+' / '+pages+'</span><button class="quiet" type="button" data-rivalry-page="1"'+
  (rivalryPage===pages-1?' disabled':'')+'>Next</button></div>':'';
 return '<section class="card rivalry-panel'+(career?' career-content':'')+'"><header class="matchup-header"><h2>Rivalries</h2>'+
  '<button class="quiet rivalry-link" type="button" '+(career?'data-career-tab="overview"':'data-action="rivalry-back"')+'>Game Day</button></header>'+
  (rows.length?careerTable(['Opponent','W–L','Close','Playoff W–L','Status'],rows)+pager:
   '<p class="roster-note">Your first matchup will appear here after you play.</p>')+
  '<p class="roster-note">'+(rivals.some(rival=>rival.unknownPlayoffs)?'* Tap a marked playoff record to fill in missing results. ':'')+
  'Repeat meetings, close games, and playoff matchups build rivalries across seasons.</p></section>';
}

const coachRivalryQuestions=[
 ({opponent,record})=>pressLine('Your group is '+record+' against '+opponent+'. What’s the message before the rematch?',
  'Use the energy, then settle into our first clear and first defensive stand.','Win the small plays and leave the history in the locker room.','Once the whistle goes, the record matters a lot less.'),
 ({opponent})=>pressLine('What do you tell the team when a rivalry game with '+opponent+' gets chippy?',
  'Keep talking, get back on defense, and make them take the next penalty.','Stay disciplined and trust your teammates to back you up.','We’ll address it if it starts affecting the game.'),
 ({opponent})=>pressLine('What changes when the crowd gets loud against '+opponent+'?',
  'Use hand signals on clears and make sure our bench is ready for each change.','Keep the calls simple and repeat them down the line.','We’ll see how the group handles the noise.')
];
const careerRivalryQuestions=[
 ({opponent})=>pressLine('How do you settle in when the crowd is already loud for '+opponent+'?',
  'Talk early with my line and make the first simple play.','Take a breath and focus on my assignment.','I’ll get a feel for it after my first shift.'),
 ({opponent,record})=>pressLine('You’re '+record+' against '+opponent+' so far. What do you want to do differently this time?',
  'Help us win the next possession, especially after a loose ball.','Make the easy pass early and keep our shifts clean.','We’ll see what they give us.'),
 ({opponent})=>pressLine('What do you say to a teammate who’s getting drawn into it by '+opponent+'?',
  'Save it for the next play. We need your stick in the game.','Get back with us and let the coaches talk to the officials.','I’d let them settle on their own.')
];
