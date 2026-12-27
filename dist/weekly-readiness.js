'use strict';

const WEEKLY_DRILL_SECONDS=40;
const PREP_BASE=35,PREP_FILM=20,PREP_NEUTRAL=65,PREP_PER_POINT=.003;
const PREP_TIMING_WEIGHT=.20,PREP_SAVE_WEIGHT=5;
const PREP_PRACTICE={goal:35,shots:29,complete:26,simulated:30};
const PREP_PRESS_POINTS=10;
const CAREER_PRESS_QUESTIONS=2;
const COACH_PRESS_QUESTIONS=3;

function currentPreparation(fixture,state=season){
 if(fixture===undefined&&state)fixture=franchiseLeague(state.club,state.proExpansion).nextFixture(state);
 if(!fixture)return null;
 const key=[state.year||1,state.club,state.week,state.stage,fixture.opponent].join(':');
 if(state.weeklyPreparation?.key!==key){
  state.weeklyPreparation={key,practice:null,press:null,film:null,answers:[]};
 }
 return state.weeklyPreparation;
}

function readinessPercent(prep){
 return PREP_BASE+(prep?.film?PREP_FILM:0)+(PREP_PRACTICE[prep?.practice]||0)+(prep?.press==='attended'?PREP_PRESS_POINTS:0);
}

function readinessBonus(fixture,state=season){
 if(!fixture||fixture.exhibition||fixture.showcase||fixture.practice||fixture.scrimmage)return 0;
 return (readinessPercent(currentPreparation(fixture,state))-PREP_NEUTRAL)*PREP_PER_POINT;
}

function readinessBadge(prep){
 const value=readinessPercent(prep);
 return '<span class="readiness-badge" data-ready="'+(value>=PREP_NEUTRAL)+'">Ready '+value+'%</span>';
}

function gameDayPreparation(fixture,state=season){
 const prep=currentPreparation(fixture,state);
 const done=Number(Boolean(prep.practice))+Number(Boolean(prep.press))+Number(Boolean(prep.film));
 return '<div class="gameday-preparation">'+readinessBadge(prep)+
  '<span>'+done+'/3 prep activities</span>'+preparationButton('Prepare','preparation')+'</div>';
}

function preparationButton(label,action,description){
 const name=description?' aria-label="'+description+'"':'';
 return '<button class="quiet" type="button" data-prep-action="'+action+'"'+name+'>'+label+'</button>';
}

function filmReport(fixture,league=L,state=season,tip=''){
 const opponent=fixture.opponent,team=league.team(opponent);
 const standings=league.standings(state,team.conference).find(row=>row.id===opponent);
 const danger=tip?null:featuredPlayer(opponent);
 const style=clubStyle(opponent).strength;
 const record=standings?standings.w+'–'+standings.l:'0–0';
 return '<div class="prep-film-team">'+league.badge(opponent)+'<strong>'+escapeRoster(league.full(opponent))+'</strong> <span>'+record+'</span></div>'+
  '<p>'+(tip?escapeRoster(tip):danger?'Key player · '+escapeRoster(danger[1])+' '+overall(danger)+' OVR':'')+(style?' · '+escapeRoster(style):'')+'</p>';
}

function preparationMarkup(prep,film,{drillTitle='Team Drill',drillTip='Practice shooting, passing, defense, or faceoffs.',career=false}={}){
 const practiceStatus=prep.practice==='simulated'?'Simulated':prep.practice?'Completed':'Pending';
 const pressStatus=prep.press==='attended'?'Completed':prep.press==='skipped'?'Skipped':'Pending';
 return '<article class="card prep-card'+(career?' career-content':'')+'"><header class="lobby-card-header"><h2>Weekly Preparation</h2>'+
  readinessBadge(prep)+preparationButton('Game Day','back')+'</header>'+
  '<p class="prep-impact">Boost performance. Play at any readiness.</p>'+
  '<div class="prep-grid"><section><h3>'+escapeRoster(drillTitle)+' <span>'+practiceStatus+'</span></h3>'+
  '<p>'+(prep.practice?(prep.teamDrill&&TEAM_DRILLS[prep.teamDrill]?TEAM_DRILLS[prep.teamDrill].title+' · ':'')+'+'+PREP_PRACTICE[prep.practice]+' readiness':escapeRoster(drillTip))+'</p>'+
  (prep.practice?'':'<div class="prep-buttons">'+preparationButton(career?'Run':'Choose','drill',career?'Run Drill':'Choose Drill')+preparationButton('Sim','sim','Simulate Drill')+'</div>')+'</section>'+
  '<section><h3>Press Conference <span>'+pressStatus+'</span></h3>'+
  '<p>'+(prep.press==='attended'?'+'+PREP_PRESS_POINTS+' readiness · +'+(career?prep.mediaXP+' XP':prep.morale+' morale'):prep.press==='skipped'?'Ready for kickoff':'Answer '+(career?'two':'three')+' questions or skip.')+'</p>'+
  (prep.press?'':'<div class="prep-buttons">'+preparationButton('Talk','press','Start Press Conference')+preparationButton('Skip','skip','Skip Press Conference')+'</div>')+'</section>'+
  '<section><h3>Film Study <span>'+(prep.film?'Studied':'+'+PREP_FILM+' readiness')+'</span></h3><div class="film-inline-report">'+film+'</div><div class="prep-buttons">'+preparationButton(prep.film?'Review Film':'Watch Film','film')+'</div></section></div></article>';
}

function renderPreparation(fixture){
 $('desk').innerHTML=preparationMarkup(currentPreparation(fixture),filmReport(fixture));
}

const coachMatchupQuestions=[
 ({opponent})=>['Where can you put '+opponent+' under pressure?',[
  ['Make them defend a second pass after the first slide.',2],
  ['Use the space behind the cage and see what opens up.',1],
  ['We’ll read their matchups on the first few possessions.',0]]],
 ({opponent})=>['What stood out when you watched film on '+opponent+'?',[
  ['Their goalie starts the break. Our midfield has to recover early.',2],
  ['They protect the middle well. We’ll be patient at X.',1],
  ['We need a few live possessions to see how they want to play us.',0]]],
 ({opponent})=>['How do you keep '+opponent+' from controlling the pace?',[
  ['Win the ground balls and get our first outlet moving quickly.',2],
  ['Make smart changes so our midfield stays fresh.',1],
  ['We’ll see who settles in first.',0]]]
];
const coachLockerRoomQuestions=[
 ({last,won})=>[last?(won?'You won '+last+'. What carries over from that performance?':
  'You dropped the last game '+last+'. How has the team responded?'):'What did you learn about this group in camp?',[
  ['The group took ownership of the details all week. I trust them.',2],
  ['We spent extra time on clears and late-clock offense.',1],
  ['Today will tell us where we stand.',0]]],
 ()=>['What would you tell the players who are coming off the bench?',[
  ['Be ready to change the game. We need everyone in the rotation.',2],
  ['Keep the next shift simple and communicate on changes.',1],
  ['The rotation depends on how the game develops.',0]]],
 ()=>['How do you want your players to respond if the first quarter goes sideways?',[
  ['Stay connected. The next ground ball is a chance to take it back.',2],
  ['Slow it down and get back to our sets.',1],
  ['We’ll make adjustments when we need to.',0]]]
];
const coachTacticsQuestions=[
 ({playoff})=>[playoff?'With the season on the line, what wins a tight fourth quarter?':'What do you want to see from your team in a tight fourth quarter?',[
  ['Trust the extra pass and get the shot we worked for.',2],
  ['Value each possession and get our best matchups on the field.',1],
  ['We’ll let the players read the moment.',0]]],
 ()=>['What’s your plan for getting clean looks against a packed defense?',[
  ['Use cutters away from the ball and move it before the slide arrives.',2],
  ['Start the offense behind the goal and make them turn their heads.',1],
  ['We’ll try a few looks and stay with what works.',0]]],
 ()=>['What’s the priority when your team goes a player down?',[
  ['Talk early, protect the crease, and clear together if we win it.',2],
  ['Keep our sticks in the passing lanes and make them shoot outside.',1],
  ['We’ll lean on the group that’s out there.',0]]]
];
function pressLine(prompt,strong,steady,neutral){return [prompt,[[strong,2],[steady,1],[neutral,0]]];}
function rotatePressChoices([prompt,answers],seed){
 const offset=seed%answers.length;
 return {prompt,answers:answers.slice(offset).concat(answers.slice(0,offset))};
}
function scheduledPressQuestion(prep,state,topics,context){
 const index=prep.answers.length;
 const start=portraitSeed([state.club,state.year,index].join(':'));
 const question=(start+state.week+(inPostseason(state)?state.stage:0))%topics.length;
 return rotatePressChoices(topics[question](context),portraitSeed(prep.key+'/'+index)+state.week);
}
const coachPressTopics=[
 [...coachMatchupQuestions,
  ({opponent})=>pressLine('How do you disrupt '+opponent+' when they get settled at X?','Make the first slide early and protect the skip lane.','Keep our sticks up and force a feed toward the sideline.','We’ll see how deep they want to play.'),
  ({opponent})=>pressLine('What can your draw unit take away from '+opponent+'?', 'Get our wings to the ground ball even when we lose the clamp.','Talk through the exits and make the first outlet count.','It’ll come down to the first few draws.'),
  ({opponent})=>pressLine('How do you pick the right moments to ride '+opponent+'?', 'Press when their first outlet has to turn back toward the cage.','Keep a midfielder over the line so we can recover.','We’ll mix in a few different looks.'),
  ({opponent})=>pressLine('Where can you find room against '+opponent+' off a dead ball?', 'Run a shallow cut first and hit the space it clears.','Get the ball behind the cage before we hurry a shot.','It depends on the restart and the matchup.')],
 [...coachLockerRoomQuestions,
  ()=>pressLine('What did your captains bring to the last practice?', 'They held everyone to game speed, including themselves.','They kept the drills organized and made sure every group got reps.','I’m waiting to see how that translates to the field.'),
  ()=>pressLine('What do your younger players need to hear today?', 'You earned these minutes. Make the next play and trust your teammates.','Play at your own pace and keep the ball moving.','Settle in and pay attention to the early shifts.'),
  ()=>pressLine('What do you tell a goalie after a quick run of goals?', 'The next save is a fresh start. The defense has to help you see it.','Communicate with your defense and reset between shots.','We’ll talk it through at the next stoppage.'),
  ()=>pressLine('How do you handle it when a player pushes for more minutes?', 'Show them what earns the next shift and give them a clear chance to earn it.','Talk it over after practice and be clear about the rotation.','Those conversations stay in the locker room.')],
 [...coachTacticsQuestions,
  ()=>pressLine('What does a good clear look like under pressure?', 'Give the goalie two outlets and make the easy pass before the trap closes.','Use the far sideline if the middle is clogged.','We’ll let the goalie read the first outlet.'),
  ()=>pressLine('How do you get more out of a man-up possession?', 'Move their low defender twice before we look for the crease.','Keep the ball hot and take the open shot.','We’ll call it based on the matchup.'),
  ()=>pressLine('If you need a timeout late, what are you drawing up?', 'Give our ball carrier two reads and keep a safety outlet behind the play.','Find our best matchup and let the cutters work off it.','We’ll make that call when we see how they line up.'),
  ()=>pressLine('How do you want to play with a one-goal lead?', 'Keep attacking good lanes, and make sure we can get back after a miss.','Use the clock and make them chase the ball.','We’ll watch the game clock and adjust.')]
];
function coachPressQuestion(prep,fixture){
 const index=prep.answers.length;
 const last=[...season.regular,...season.playoffs].findLast(({a,b})=>a===season.club||b===season.club);
 const scores=last&&(last.a===season.club?[last.x,last.y]:[last.y,last.x]);
 const context={opponent:L.full(fixture.opponent),last:scores?.join('–'),won:scores&&scores[0]>scores[1],playoff:inPostseason(season)};
 if(prep.coachPressReply?.question)return prep.coachPressReply.question;
 // Keep an already selected response from saves made before the new questions.
 if(prep.coachPressReply){
  const seed=portraitSeed(prep.key+'/'+index);
  return rotatePressChoices(coachPressTopics[index][seed%3](context),seed+season.week);
 }
 const rivalry=index===0?rivalryMatchup(season,fixture):null;
 return rivalry?.level?scheduledPressQuestion(prep,season,coachRivalryQuestions,{...context,record:rivalry.record}):
  scheduledPressQuestion(prep,season,coachPressTopics[index],context);
}
function pressMarkup(prep,question,identity,status,{career=false,logo='',speaker='',reply=null}={}){
 const count=career?CAREER_PRESS_QUESTIONS:COACH_PRESS_QUESTIONS;
 const number=prep.answers.length+1;
 const progress=Array.from({length:count},(_,index)=>'<i data-current="'+(index===number-1)+'" data-complete="'+(index<number-1)+'"></i>').join('');
 const backdrop=logo?'<div class="press-backdrop" aria-hidden="true">'+logo.repeat(9)+'</div>':'';
 const responses=reply?'<div class="press-bubble press-reply"><strong>'+escapeRoster(speaker)+'</strong>'+
  '<p id="press-response" tabindex="-1">'+escapeRoster(reply[0])+'</p></div><footer class="press-footer">'+
  '<span>'+(career?'+'+reply[1]+' XP':['Measured response','Steady message','Strong locker-room message'][reply[1]])+'</span>'+
  preparationButton(number===count?'Finish Interview':'Next Question','press-next')+'</footer>':
  '<div class="press-answers">'+question.answers.map(([answer],index)=>
   '<button class="quiet" type="button" data-prep-action="answer" data-prep-answer="'+index+'">'+escapeRoster(answer)+'</button>').join('')+'</div>';
 return '<article class="card press-room'+(career?' career-content':'')+'"><header class="lobby-card-header"><h2>Press Conference</h2>'+
  preparationButton('Skip Media','skip')+preparationButton('Back','preparation')+'</header>'+
  '<div class="press-room-grid"><div class="press-podium">'+backdrop+'<div class="press-portrait">'+identity+'</div>'+
  '<div class="press-table"><span class="press-mic" aria-hidden="true"></span></div></div>'+
  '<section><div class="press-meta"><span>Question '+number+' / '+count+' <span class="press-progress" aria-hidden="true">'+progress+'</span></span>'+status+'</div>'+
  '<div class="press-bubble"><strong>Reporter</strong><h3 tabindex="-1" id="press-question">'+escapeRoster(question.prompt)+'</h3></div>'+
  responses+'</section></div></article>';
}
function renderPressConference(fixture){
 const prep=currentPreparation(fixture);
 if(prep.press){view='preparation';renderPreparation(fixture);return;}
 const question=coachPressQuestion(prep,fixture);
 const name=season.coach||'Coach',logo=mark(season.club);
 const identity=coachPortraitMarkup()+'<div>'+logo+'<strong>'+escapeRoster(name)+'</strong></div>';
 $('desk').innerHTML=pressMarkup(prep,question,identity,moraleBadge(teamMorale()),{
  speaker:name,logo,reply:question.answers[prep.coachPressReply?.index]
 });
 paintCoachPortrait($('desk').querySelector('.coach-portrait'),season.coachAppearance,L.team(season.club));
}
function advanceCoachInterview(prep,fixture,action,index){
 const question=coachPressQuestion(prep,fixture);
 if(action==='answer'){
  if(prep.coachPressReply||!question.answers[Number(index)])return false;
  prep.coachPressReply={index:Number(index),question};
  return true;
 }
 const reply=question.answers[prep.coachPressReply?.index];
 if(!reply)return false;
 delete prep.coachPressReply;
 prep.answers.push(reply[1]);
 if(prep.answers.length===COACH_PRESS_QUESTIONS){
  prep.press='attended';
  prep.morale=Math.round(prep.answers.reduce((sum,value)=>sum+value,0)/COACH_PRESS_QUESTIONS);
  const records=season.playerMorale??={};
  for(const player of roster(season.club)){
   const id=player[3];
   records[id]={...records[id],value:Math.min(100,individualMorale(player)+prep.morale)};
  }
 }
 return true;
}

function handlePreparation(button){
 const action=button.dataset.prepAction;
 if(!action)return false;
 if(activeSlot===null||season.finished||season.awardsCeremony||season.championshipCeremony)return true;
 const fixture=L.nextFixture(season),prep=currentPreparation(fixture);
 if(!prep)return true;
 if(action==='film'){
  const slot=activeSlot,save=season;
  openFilmStudy(fixture,L,save,filmReport(fixture),()=>{
   if(season!==save||activeSlot!==slot)return;
   Franchise.save(slot,save);
   render();
  });
  return true;
 }
 if(action==='drill'&&!prep.practice){
  view='weekly-drills';render();return true;
 }
 if(action==='sim'&&!prep.practice)prep.practice='simulated';
 if(action==='skip'&&!prep.press){prep.press='skipped';prep.answers=[];delete prep.coachPressReply;}
 if(action==='answer'||action==='press-next'){
  if(prep.press||view!=='press-conference'||!advanceCoachInterview(prep,fixture,action,button.dataset.prepAnswer))return true;
 }
 if(['sim','skip','answer','press-next'].includes(action))Franchise.save(activeSlot,season);
 view=action==='back'?'gameday':['press','answer','press-next'].includes(action)&&!prep.press?'press-conference':'preparation';
 render();
 GameMenus.focus($('desk').querySelector(view==='press-conference'?(prep.coachPressReply?'#press-response':'#press-question'):view==='preparation'?'[data-prep-action="back"]':'[data-prep-action="preparation"]'));
 return true;
}

function finishWeeklyDrill(){
 const prep=currentPreparation();
 if(!prep||prep.key!==g.readinessDrill)return;
 const drill=careerDrillProgress();
 prep.practice=drill.success?'goal':drill.count>0?'shots':'complete';
 const morale=drill.success?rewardPracticeMorale():0;
 saveCareer();
 showDrillResult('PLAYER DRILL COMPLETE',drill.success?'Target reached':'Time up',
  drill.label+' · +'+PREP_PRACTICE[prep.practice]+' readiness'+practiceMoraleLabel(morale),'Back to Preparation');
}
function showDrillResult(kicker,title,info,button){
 g.running=false;g.finished=true;stopInput();
 $('overlay-kicker').textContent=kicker;
 $('overlay-title').textContent=title;
 $('overlay-info').textContent=info;
 $('overlay-button').textContent=button;
 $('practice-exit').hidden=true;$('match-overlay').hidden=false;
}
