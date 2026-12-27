'use strict';

const CAREER_DRILLS={
 Attack:{title:'Finishing Drill',tip:'Score twice with your player.',key:'goals',target:2,label:'goals'},
 Midfield:{title:'Passing Drill',tip:'Complete four passes with your player.',key:'passes',target:4,label:'completed passes'},
 Defense:{title:'Defensive Drill',tip:'Win two reps with checks or scoops.',key:'defense',target:2,label:'stops'}
};

function careerDrillProgress(){
 const drill=CAREER_DRILLS[playerCareer.player[2]],line=g.playerStats[CAREER_PLAYER];
 const count=drill.key==='passes'?(g.drillPasses||0):drill.key==='defense'?g.stats[0].stops:line.goals;
 return {count,success:count>=drill.target,label:count+'/'+drill.target+' '+drill.label};
}

const careerPositionQuestions={
 Attack:[
  ({opponent})=>pressLine('Where can you get a clean shot against '+opponent+'?', 'Cut behind the first slide and be ready to catch and release.','Take the lane they give me or hit the next cutter.','I’ll read the defender on my first touch.'),
  ()=>pressLine('How do you stay involved when you’re playing at X?', 'Pull my defender behind the cage and find whoever cuts into the gap.','Keep moving until my hands are free.','I’ll wait for the play call.'),
  ()=>pressLine('Teams have started sending help early on your dodges. How do you handle it?', 'Get it out before the second stick arrives and cut for the return pass.','Change speeds and use the nearest outlet.','I’ll see how long they can keep doing it.'),
  ()=>pressLine('What are you watching when the goalie sets for a shot?', 'His feet. If he’s moving, I’ll finish back where he came from.','I’ll pick a corner and get it off quickly.','Mostly I’m trying to get it on cage.'),
  ()=>pressLine('What makes a good attacking shift when you don’t get a shot?', 'Move a defender with a cut so a teammate gets the better look.','Keep the ball moving and ride hard after a turnover.','Some shifts are just about keeping possession.')
 ],
 Midfield:[
  ({opponent})=>pressLine('Where can you push the pace against '+opponent+'?', 'Win the first ground ball and move it before their midfield gets back.','Look for a short outlet and run into the space ahead.','I’ll see how quickly both teams settle in.'),
  ()=>pressLine('What do you look for on a fast break?', 'Find the defender guarding two players and make him pick one.','Carry to the middle and keep an outlet wide.','I’ll take it as far as the defense lets me.'),
  ()=>pressLine('How do you keep your legs for the fourth quarter?', 'Take hard, short shifts and call my changes before I’m stuck out there.','Pick the moments to push and get an early sub when I can.','I’ll see how the game feels.'),
  ()=>pressLine('What is your first job when possession flips?', 'Get goal-side and stop the ball before we worry about matchups.','Find the nearest open stick and talk through the switch.','I’ll listen for the call from our defense.'),
  ()=>pressLine('Where do you fit when the attack starts behind the cage?', 'Cut when the low defender turns his head and clear out if the pass isn’t there.','Stay wide enough to be an outlet and keep the next pass moving.','I’ll wait to see where the attack takes it.')
 ],
 Defense:[
  ({opponent})=>pressLine('What’s your first look against '+opponent+'’s attack?', 'Protect the inside lane and call out the first cutter for our goalie.','Keep my feet under me and make them show me their strong hand.','I’ll feel out my matchup on the first possession.'),
  ()=>pressLine('What tells you it’s time to slide?', 'When the ball carrier gets a step into the middle, I call it and go.','Watch my teammate’s hips and make sure help is behind me.','I’ll lean on our goalie to make the call.'),
  ()=>pressLine('How do you decide when to throw a check?', 'Wait until the stick comes away from the body and keep my feet moving.','Play the hands first and stay between them and the cage.','I’ll take what my matchup gives me.'),
  ()=>pressLine('What makes a loose ball near your crease so tough?', 'You have to talk and take the body away before someone scoops.','Protect the front first and look for an outlet after we win it.','Those usually come down to who gets there first.'),
  ()=>pressLine('What do you do after forcing a turnover?', 'Make the first pass to a moving outlet before the ride can trap us.','Carry out of traffic and listen for the goalie.','Get it away from our cage and see who’s open.')
 ]
};
const careerPersonalQuestions=[
 ({line,position})=>{
  const [stat,label]=position==='Attack'?['goals','goals']:position==='Defense'?['balls','ground balls']:['assists','assists'];
  return pressLine(line?'You had '+(line[stat]??0)+' '+label+' last game. Where can you build on that?':'What do you want to show in your first game?', 'Keep making the next simple play and help my teammates get involved.','Build on my practice and clean up the little mistakes.','I’ll do what the game asks of me.');
 },
 ({role})=>pressLine(role==='Starter'?'How do you set the tone when you start?':'What are you watching before the coach sends you in?', 'Look for where our team needs help so my first shift makes a difference.','Get a feel for the matchup and make the easy play first.','I’m just trying to stay ready.'),
 ({playoff})=>pressLine(playoff?'What’s different about this playoff game for you?':'What do you do when you start pressing for a big play?', 'Take care of the next possession and trust the work I’ve put in.','Talk to my teammates and settle back into the plan.','It’s one shift at a time.'),
 ()=>pressLine('Which part of your game has improved the most in practice?', 'Making a decision before the ball or my matchup gets to me.','My footwork. I’m getting to the right spot earlier.','I’ll know more after I see it work in a game.'),
 ()=>pressLine('What do you want the coach to see when you step on the field?', 'Someone who can handle a tough matchup and make the players around them better.','That I’ve been listening and I know my assignment.','That I’m ready when called.'),
 ()=>pressLine('How do you bounce back after a turnover?', 'Get back right away and make the next defensive play.','Take a breath, talk through the mistake, and reset.','Put it behind me and keep playing.'),
 ()=>pressLine('Who helps you prepare for a matchup like this?', 'The players I go against in practice. They show me where I can be better.','I talk with my position group and watch a few extra clips.','I like to review the matchup on my own.')
];
function careerPressQuestion(state,league,fixture,prep){
 if(prep.careerPressReply?.question)return prep.careerPressReply.question;
 const rivalry=prep.answers.length===0?rivalryMatchup(state,fixture):null;
 const topics=rivalry?.level?careerRivalryQuestions:prep.answers.length===0?careerPositionQuestions[state.player[2]]:careerPersonalQuestions;
 return scheduledPressQuestion(prep,state,topics,
  {opponent:league.full(fixture.opponent),role:careerRoleLabels[careerRole(state)],line:state.last,playoff:inPostseason(state),record:rivalry?.record});
}

function careerPreparationContent(state,league,fixture){
 const prep=currentPreparation(fixture,state),drill=CAREER_DRILLS[state.player[2]];
 if(careerTab==='press'&&!prep.press){
  const team=league.team(state.club);
  const identity=careerFaceMarkup()+'<div>'+
   league.badge(team.id)+'<strong>'+escapeRoster(state.player[1])+'</strong></div>';
  const question=careerPressQuestion(state,league,fixture,prep);
  return pressMarkup(prep,question,identity,readinessBadge(prep),{
   career:true,logo:league.badge(team.id),speaker:state.player[1],reply:question.answers[prep.careerPressReply?.index]
  });
 }
 const tips={
  Attack:'Watch when the defense slides and find the open lane.',
  Midfield:'Look for the first outlet when possession changes.',
  Defense:'Stay between your matchup and the crease.'
 };
 return preparationMarkup(prep,filmReport(fixture,league,state,tips[state.player[2]]),{
  drillTitle:drill.title,drillTip:drill.tip+' '+WEEKLY_DRILL_SECONDS+' sec.',career:true
 });
}

function handleCareerPreparation(button,onStart,onStudy){
 const state=playerCareer;
 if(!state||state.entry||state.finished||careerInjury(state))return;
 const league=franchiseLeague(state.club),fixture=league.nextFixture(state),prep=currentPreparation(fixture,state);
 if(!prep)return;
 const action=button.dataset.prepAction;
 if(action==='film'){
  openFilmStudy(fixture,league,state,$('front-office').querySelector('.film-inline-report').innerHTML,()=>{
   if(playerCareer!==state)return;
   saveCareer();
   onStudy();
  });
  return true;
 }
 if(action==='drill'&&!prep.practice){
  L=league;season=state;activeSlot=null;
  onStart();
  start({opponent:state.club,home:state.club,scrimmage:true,career:true,readinessDrill:prep.key});
  return true;
 }
 if(action==='sim'&&!prep.practice)prep.practice='simulated';
 if(action==='skip'&&!prep.press){prep.press='skipped';prep.answers=[];delete prep.careerPressReply;}
 if(['answer','press-next'].includes(action)){
  if(prep.press||careerTab!=='press')return;
  const question=careerPressQuestion(state,league,fixture,prep);
  if(action==='answer'){
   const index=Number(button.dataset.prepAnswer);
   if(prep.careerPressReply||!question.answers[index])return;
   prep.careerPressReply={index,question};
  }else{
   const answer=question.answers[prep.careerPressReply?.index];
   if(!answer)return;
   delete prep.careerPressReply;
   prep.answers.push(answer[1]);
  }
  if(prep.answers.length===CAREER_PRESS_QUESTIONS){
   prep.press='attended';
   prep.mediaXP=prep.answers.reduce((sum,value)=>sum+value,0);
   state.xp+=prep.mediaXP;
  }
 }
 if(['sim','skip','answer','press-next'].includes(action))saveCareer();
 careerTab=action==='back'?'overview':(['press','answer','press-next'].includes(action)&&!prep.press?'press':'preparation');
}
