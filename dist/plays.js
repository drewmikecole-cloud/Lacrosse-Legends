'use strict';
// Formations, offensive playbook and defensive schemes.
// Spots are goal-relative: u is the distance out in front of a goal (negative is behind it, at "X"),
// v is the distance sideways from the middle of the field.
const PLAYS={
 offense:{
  motion:{name:'Motion',tip:'Swing the ball between wings as they take turns flashing into the middle.'},
  crease:{name:'X Feed',tip:'Pass behind the goal to X, then look for the cutter flashing in front.'},
  pick:{name:'Pick & Roll',tip:'Run past the screen, then pass to the teammate rolling toward goal.'},
  iso:{name:'Wing Iso',tip:'Dodge into the cleared lane or reset with the high outlet.'},
  motion231:{name:'2-3-1 Motion',tip:'Two up top, three across the middle and one at X. Swing high to open the crease cut.'},
  high141:{name:'1-4-1 High',tip:'Four players stretch the middle with a feeder at X. Look for the inside flash.'},
  pairs222:{name:'2-2-2 Pairs',tip:'Use paired players high, on the wings and behind goal to create a two-player game.'},
  overload312:{name:'3-1-2 Overload',tip:'Keep three players high, two at X and a crease cutter inside.'},
  giveGo:{name:'Give & Go',tip:'Hit the wing and cut. The next pass can come right back to the first passer.'},
  backdoor:{name:'Backdoor Cut',tip:'Hold the strong side as the weak-side wing cuts behind their defender.'},
  wheel:{name:'Wheel Exchange',tip:'Rotate through the wings and X to move defenders across the formation.'}
 },
 defense:{
  man:{name:'Man',tip:'Goal-side on every man. Help slides when a dodger gets by.'},
  zone:{name:'Zone',tip:'Guard areas around the crease. Strong inside, open outside.'},
  press:{name:'Press',tip:'Close the gap on the ball and mark nearby outlets tightly.'}
 },
 manUp:{
  creaseCut:{name:'Crease Cut',short:'Cut',tip:'A cutter flashes in front of goal. Tap Pass when the lane opens.'},
  skipPass:{name:'Skip Pass',short:'Skip',tip:'Spread the defense and look for the far-side wing.'}
 },
 manDown:{
  pack:{name:'Pack the Middle',short:'Pack',tip:'Protect the crease and give up the outside lanes.'},
  pressure:{name:'Pressure Ball',short:'Press',tip:'Close down the carrier while teammates shift across to cover.'}
 }
};
const PLAYBOOK_KEY='lacrosse-legends-playbook-v1';
const P=Object.freeze({
 motionBeat:2.7,cutBeat:2.45,pickCycle:5.6,pickSetTime:2.45,settledDepth:220,passSpotReach:30,
 screenReach:22,screenTime:.65,screenSlow:.32,screenCool:1.6,
 coverageRange:285,coverageStickiness:20,userPressureRange:19,
 onBallGap:11,offBallGap:15,pressGap:8,laneWidth:13,flash:1.8,
 slideRange:105,slideOpen:24,slideReach:72,slideGain:12,slideHold:.6,slideSpeed:115,teammateLevel:2
});
function loadPlaybook(){
 const defaults={off:'motion',def:'man',up:'creaseCut',down:'pack'};
 try{
  const saved=JSON.parse(localStorage.getItem(PLAYBOOK_KEY)||'{}');
  const groups={off:PLAYS.offense,def:PLAYS.defense,up:PLAYS.manUp,down:PLAYS.manDown};
  for(const slot of Object.keys(defaults))if(Object.hasOwn(groups[slot],saved?.[slot]))defaults[slot]=saved[slot];
 }catch{}
 return defaults;
}
function savePlaybook(choice){try{localStorage.setItem(PLAYBOOK_KEY,JSON.stringify(choice));}catch{}}
const spotAt=(goalSide,u,v)=>({x:clamp(GOAL[goalSide]+dir(goalSide)*u,22,W-22),y:clamp(MID+v,36,H-26)});
const goalRel=(goalSide,p)=>({u:(p.x-GOAL[goalSide])*dir(goalSide),v:p.y-MID});
function segmentGap(a,b,p){
 const x=b.x-a.x,y=b.y-a.y,l=x*x+y*y||1,t=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/l,0,1);
 return Math.hypot(a.x+x*t-p.x,a.y+y*t-p.y);
}
const laneClear=(a,b,list)=>list.every(q=>dist(q,a)<10||segmentGap(a,b,q)>P.laneWidth);
function leadTo(p,q){
 const t=g.realismPlayers?passTime(p,{x:q.x,y:q.y,power:.65}):dist(p,q)/(T.passSpeed+T.passPower*.65);
 return {kind:'pass',x:clamp(q.x+q.vx*t,20,W-20),y:clamp(q.y+q.vy*t,30,H-24),power:.65};
}
// Each new possession: the CPU picks a set and a defense; matchups are rebuilt.
function cpuPlays(){
 const r=Math.random(),pressure=g.challenge,tactics=g.cpuTactics??COACH_TACTICS[0];
 const defense=r<.39-pressure*.24?'man':r<.79-pressure*.38?'zone':'press';
 const def=tactics.defense&&r<.37-pressure*.24?tactics.defense:defense;
 g.plays[1]={off:tactics.sets[Math.floor(Math.random()*tactics.sets.length)],def,
  up:g.poss%3===0?'skipPass':'creaseCut',down:def==='press'?'pressure':'pack'};
}
function newPossession(){
 g.poss=(g.poss||0)+1;g.since=0;g.set=[null,null];g.manUpSets=[null,null];g.defensePlans=[null,null];
 g.attackCall=null;
 cpuPlays();if(g.pos===0)g.flash=P.flash;
}

// Favor players who can reach each spot and keep an established assignment on close calls.
function assignPlaySpots(side,players,spots,previous){
 const available=[...players];
 return spots.map(([u,v],index)=>{
  const target=spotAt(side,u,v);
  const cost=p=>dist(p,target)+2*Math.abs(roleX(p,target.x)-target.x)-(p===previous?.[index]?P.coverageStickiness:0);
  available.sort((a,b)=>cost(a)-cost(b));
  return available.shift();
 });
}

// ---------- Offense ----------
function calledAttackShape(set){
 const {play,wing:w,waiting}=set;
 const t=waiting?0:g.elapsed-set.started;
 const cutting=!waiting&&t%4<1.65;
 const beat=Math.floor(t/2.35)%2;
 if(play==='motion231')return [[148,-w*52],[72,w*91],[cutting?36:61,cutting?-w*13:0],[78,-w*96],[-20,w*22]];
 if(play==='high141')return [[88,-w*105],[cutting?39:71,-w*25],[76,w*28],[84,w*104],[-18,w*24]];
 if(play==='pairs222')return [[cutting?44:73,w*65],[72,-w*77],[-17,w*48],[-20,-w*42],[157,-w*48]];
 if(play==='overload312')return [[cutting?35:58,w*24],[-15,w*55],[-19,-w*42],[139,w*94],[149,-w*81]];
 if(play==='giveGo')return [[cutting?49:82,w*46],[65,-w*78],[-14,-w*30],[127,w*94],[171,-w*39]];
 if(play==='backdoor')return [[cutting?34:72,-w*(cutting?14:103)],[77,w*71],[-19,w*34],[119,-w*42],[165,w*63]];
 if(play==='wheel'){
  const wheel=[[57,w*84],[-17,w*43],[-17,-w*43],[65,-w*87],[139,-w*50]];
  return beat?[wheel[1],wheel[2],wheel[3],wheel[4],wheel[0]]:wheel;
 }
 return null;
}

function offensivePlaySpots(set){
 const {play,wing,net,carrier,started,waiting}=set;
 const shape=calledAttackShape(set);
 if(shape)return shape;
 const t=waiting?0:g.elapsed-started,ball=goalRel(net,carrier);
 const high=[171,-wing*52];
 if(play==='crease'){
  const fromX=ball.u<0;
  const beat=Math.floor(t/P.cutBeat)%2,live=!waiting&&t%P.cutBeat<1.25;
  return [fromX?[78,wing*83]:[-18,-wing*34],
   live&&!beat?[39,-wing*11]:[56,-wing*65],
   live&&beat?[43,wing*13]:[61,wing*65],
   [119,-wing*24],high];
 }
 if(play==='pick'){
  if(waiting)return [[109,wing*31],[64,-wing*91],[110,-wing*39],[143,wing*64],high];
  const marker=set.marker&&goalRel(net,set.marker);
  const setting=marker&&ball.u>56&&ball.u<164&&t%P.pickCycle<P.pickSetTime;
  if(setting){
   const edge=Math.abs(ball.v)>85?-Math.sign(ball.v):wing;
   return [[clamp(marker.u+3,44,150),marker.v+edge*15],[64,-wing*91],[110,-wing*39],[143,wing*64],high];
  }
  return [[40,wing*20],[65,-wing*91],[110,-wing*39],[143,wing*64],high];
 }
 if(play==='iso')return [[126,-wing*35],[53,-wing*86],[87,-wing*106],[-17,-wing*43],high];
 if(waiting)return [[68,-wing*86],[66,wing*86],[119,-wing*16],[89,wing*104],high];
 const beat=Math.floor(t/P.motionBeat)%2;
 return [beat?[64,-wing*86]:[49,-wing*29],
  beat?[51,wing*29]:[66,wing*86],
  [119,wing*-16],[89,wing*104],high];
}

function offenseSet(side,players){
 const carrier=g.owner||g.flight?.from;
 const call=side===0?g.attackCall:null;
 const net=1-side,play=call?.guide.key??g.plays[side].off;
 if(!carrier||carrier.side!==side||carrier.keeper&&!rushingGoalie(carrier)||!call&&goalRel(net,carrier).u>P.settledDepth)return null;
 let set=g.set[side];
 const marker=nearest(fielders(net),carrier);
 const off=players.filter(p=>p.index<6&&p!==carrier&&p!==g.control);
 if(set?.carrier===carrier&&set.play===play&&set.off.length===off.length&&set.off.every(p=>off.includes(p))){
  set.marker=marker;
  if(call){set.waiting=call.guide.started===null;set.started=call.guide.started;}
  return set;
 }
 set={carrier,play,net,wing:call?.wing??(Math.sign(carrier.y-MID)||1),marker,
  off,waiting:!!call&&call.guide.started===null,started:call?call.guide.started:g.elapsed};
 // CPU sets keep a midfielder high as a safety outlet. Called sets use all of their plotted positions.
 const safety=call?null:off.find(p=>p.index===FACEOFF)||off.find(p=>p.index>=3);
 const spots=offensivePlaySpots(set).slice(0,call?5:4);
 const give=play==='giveGo'&&!set.waiting&&off.find(p=>p!==safety&&matchPlayerRow(p)[3]===g.assist?.[3]);
 const cutters=off.filter(p=>p!==safety&&p!==give);
 set.roles=give?[give,...assignPlaySpots(net,cutters,spots.slice(1))]:assignPlaySpots(net,cutters,spots);
 return g.set[side]=set;
}

function offenseSpot(set,p,spots){
 const index=set.roles.indexOf(p);
 if(index<0)return null;
 const [u,v]=spots[index];
 const current=goalRel(set.net,p);
 // Route outside the posts when crossing goal-line extended.
 if((u<0)!==(current.u<0)&&Math.abs(current.v)<T.post+12)
  return spotAt(set.net,current.u,Math.sign(v||current.v||1)*(T.post+16));
 return spotAt(set.net,u,v);
}

function calledPlayOutlet(carrier){
 const set=g.set[carrier.side];
 if(!set||set.waiting||set.carrier!==carrier||specialTeamRole(carrier.side)==='up')return null;
 const {play,net}=set,spots=offensivePlaySpots(set),rivals=fielders(net);
 const order=play==='motion'&&Math.floor((g.elapsed-set.started)/P.motionBeat)%2?[1,0,2,3,4]:
  play==='crease'&&goalRel(net,carrier).u<0?[1,2,0,3,4]:[0,1,2,3,4];
 for(const index of order){
  const receiver=set.roles[index];
  if(!receiver||receiver.out||dist(carrier,receiver)>T.range)continue;
  if(play==='pick'&&index===0&&spots[0][0]>40)continue;
  if(dist(receiver,spotAt(net,...spots[index]))>P.passSpotReach||!laneClear(carrier,receiver,rivals))continue;
  return receiverPass(carrier,receiver);
 }
 return null;
}

function receiverPass(carrier,receiver){
 const lead=leadTo(carrier,receiver);
 return dist(carrier,lead)<=T.range?{...lead,receiver}:{...lead,x:receiver.x,y:receiver.y,receiver};
}

// ---------- Defense ----------
function goalSideSpot(side,player,gap,lead=0){
 const net=goal(side),x=player.x+(player.vx||0)*lead,y=player.y+(player.vy||0)*lead;
 const length=Math.hypot(net.x-x,net.y-y)||1;
 return {x:x+(net.x-x)*gap/length,y:y+(net.y-y)*gap/length};
}
const ZONE_SPOTS=[[37,-30],[37,30],[67,-64],[67,64],[102,-40],[102,40]];

function zoneDefensePlan(side,helpers,carrier,ball,previous){
 const pressure=side?g.challenge:0;
 const shift=clamp((ball.y-MID)*(.25+pressure*.12),-22,22);
 const lanes=ZONE_SPOTS.map(([depth,width])=>[depth,width+shift]);
 const cover=assignPlaySpots(side,helpers,lanes,previous?.cover);
 const targets=new Map();
 for(const [index,player] of cover.entries())if(player)targets.set(player,spotAt(side,...lanes[index]));
 let press=null;
 if(carrier&&!g.loose&&dist(carrier,goal(side))<78+pressure*33){
  press=nearest(helpers,carrier);
  if(press)targets.set(press,goalSideSpot(side,carrier,P.onBallGap*(1-pressure*.4),.07+pressure*.09));
 }
 return {press,targets,cover};
}

function defensivePlan(side,players,looseChaser,manualControl){
 const net=goal(side),opponents=fielders(1-side);
 const ballThreat=g.flight?.receiver||g.owner;
 const carrier=ballThreat?.side===1-side&&(!ballThreat.keeper||rushingGoalie(ballThreat))?ballThreat:null;
 const previous=g.defensePlans[side];
 const threats=opponents.filter(p=>p!==carrier&&dist(p,net)<=P.coverageRange)
  .sort((a,b)=>dist(a,net)-dist(b,net));
 const helpers=players.filter(p=>p.index>=3&&p!==looseChaser&&(!manualControl||p!==g.control));
 const userPressing=manualControl&&carrier&&g.control.side===side&&dist(g.control,carrier)<P.userPressureRange;
 const ball=g.owner||g.flight?.ball||g.loose;
 if(specialTeamRole(side)==='down')return g.defensePlans[side]=manDownPlan(side,helpers,carrier,ball,userPressing,previous);
 if(g.plays[side].def==='zone')return g.defensePlans[side]=zoneDefensePlan(side,helpers,carrier,ball,previous);
 const free=[...helpers];
 const marks=new Map();
 function assign(threat,old,gap){
  const target=goalSideSpot(side,threat,gap);
  const cost=p=>dist(p,target)+Math.abs(roleX(p,target.x)-target.x)*2+(p===old?-P.coverageStickiness:0);
  let best=null,lowest=Infinity;
  for(const defender of free){
   const value=cost(defender);
   if(value<lowest){best=defender;lowest=value;}
  }
  if(best)free.splice(free.indexOf(best),1);
  return best;
 }
 const press=carrier&&(rushingGoalie(carrier)||dist(carrier,net)<=P.coverageRange)&&!g.loose
  ?userPressing?g.control:assign(carrier,previous?.press,P.onBallGap)
  :null;
 if(press)marks.set(press,carrier);
 for(const threat of threats){
  const previousMarker=previous?.markers?.get(threat);
  const marker=assign(threat,previousMarker,P.offBallGap);
  if(!marker)break;
  marks.set(marker,threat);
 }
 const markers=new Map([...marks].map(([defender,threat])=>[threat,defender]));
 const slide=!g.loose?defensiveSlide(side,carrier,threats,helpers,marks,markers,press,previous?.slide,manualControl):null;
 return g.defensePlans[side]={press:slide&&slide.threat===carrier?slide.defender:press,marks,markers,slide};
}
function defensiveSlide(side,carrier,threats,helpers,marks,markers,press,previous,manualControl){
 const pressure=side?g.challenge:0;
 const dangerRange=P.slideRange+pressure*24,reach=P.slideReach+pressure*16;
 const danger=[carrier,...threats].filter(threat=>threat&&goalRel(side,threat).u>=0&&dist(threat,goal(side))<=dangerRange);
 if(previous&&g.elapsed<previous.until&&danger.includes(previous.threat)&&
  helpers.includes(previous.defender)&&marks.get(previous.defender)===previous.threat)return previous;
 const cost=(defender,target)=>dist(defender,target)+Math.abs(roleX(defender,target.x)-target.x)*2;
 for(const threat of danger){
  const onBall=threat===carrier;
  const target=goalSideSpot(side,threat,onBall?P.onBallGap:P.offBallGap,.12+pressure*.09);
  const marker=markers.get(threat),current=marker?cost(marker,target):Infinity;
  if(current<=P.slideOpen-pressure*7)continue;
  let option=null,best=Infinity;
  for(const defender of helpers){
   if(defender===marker||defender===press)continue;
   const slideCost=cost(defender,target);
   if(slideCost>reach||slideCost+P.slideGain-pressure*4>=current)continue;
   const vacated=marks.get(defender);
   const recover=vacated&&marker&&(!manualControl||marker!==g.control)?marker:null;
   const vacatedNearNet=vacated&&dist(vacated,goal(side))<=dangerRange;
   const recoveryCost=recover?cost(recover,goalSideSpot(side,vacated,P.offBallGap)):Infinity;
   if(vacatedNearNet&&(!recover||recoveryCost>reach))continue;
   const score=slideCost+(vacated?Math.min(reach,recoveryCost)*.35:0);
   if(score<best){best=score;option={defender,recover,vacated};}
  }
  if(!option)continue;
  const {defender,recover,vacated}=option;
  if(marker)marks.delete(marker);
  if(vacated)markers.delete(vacated);
  marks.set(defender,threat);
  markers.set(threat,defender);
  if(recover){
   marks.set(recover,vacated);
   markers.set(vacated,recover);
  }
  return {defender,recover,threat,until:g.elapsed+P.slideHold};
 }
 return null;
}
function defensiveTarget(side,player,plan){
 if(plan.targets)return plan.targets.get(player);
 const mark=plan.marks.get(player);
 if(!mark)return null;
 const scheme=g.plays[side].def,pressing=player===plan.press;
 const gap=scheme==='press'?P.pressGap:pressing?P.onBallGap:P.offBallGap;
 const pressure=side?g.challenge:0;
 return goalSideSpot(side,mark,gap*(1-pressure*.38),(pressing?.06:.12)+pressure*.09);
}
function screenDefender(set,spots){
 if(set.waiting||set.play!=='pick'||spots[0][0]<=40||g.owner!==set.carrier)return;
 const [picker]=set.roles,marker=set.marker;
 if(!picker||!marker||marker.screenCool>0||dist(marker,picker)>P.screenReach||
  dist(picker,spotAt(set.net,...spots[0]))>12)return;
 marker.screened=P.screenTime;marker.screenCool=P.screenCool;
 g.say=set.carrier.side?'Screen set · Switch':'Screen set · Drive';
}

// ---------- CPU ball carrier ----------
function cpuCarrier(p,dt){
 const s=p.side,gl=goal(1-s),range=dist(p,gl),mine=fielders(s),def=fielders(1-s);
 const marker=nearest(def,p),lvl=(s?g.level:P.teammateLevel)+(g.realismEdge?.[s]??0)*.44,set=g.set[s];
 const urgency=s?g.challenge:0;
 if(behindGoal(p)){
  const cut=mine.filter(q=>q!==p&&!behindGoal(q)&&dist(q,gl)<115&&dist(p,q)<T.range&&laneClear(p,q,def))
   .sort((a,b)=>dist(a,gl)-dist(b,gl))[0];
  if(cut&&g.held>.8-urgency*.28){launch(p,receiverPass(p,cut));return;}
  const flank=p.y>=MID?MID+44:MID-44;
  const around=Math.abs(p.y-MID)<T.crease+5;
  walk(p,around?p.x:gl.x-dir(s)*52,flank,T.cpuSpeed,dt);return;
 }
 if(p.burst>0){
  const move=T.dodges[p.dodgeMove];
  walk(p,p.x+dir(s)*move.forward*100,p.y+p.burstV*move.lateral*100,T.dodgeSpeed*.9,dt);return;
 }
 const lane=laneClear(p,gl,def);
 const pressured=dist(marker,p)<18;
 const inside=range<T.arc-8&&g.held>.8-urgency*.28&&!pressured&&(lane||range<64||g.held>1.5);
 const outside=range<T.shootingRange&&g.held>1.6-urgency*.35&&lane&&!pressured;
 if(range<T.shootingRange&&(g.shot<5||inside||outside)){shoot(p);return;}
 const called=g.held>.8-urgency*.23&&(specialTeamsOutlet(p)||calledPlayOutlet(p));
 if(called&&matchPlayerRow(called.receiver)!==g.assist){launch(p,called);return;}
 if(g.held>.7-urgency*.27&&!(p.feedCool>0)){
  p.feedCool=.35-urgency*.12;
  const cutter=mine.filter(q=>q!==p&&dist(q,gl)<90&&isOpen(q)&&laneClear(p,q,def)).sort((a,b)=>dist(a,gl)-dist(b,gl))[0];
  if(cutter&&Math.random()<(s?.65+urgency*.30:.92)){launch(p,receiverPass(p,cutter));return;}
 }
 // Under pressure: dodge, or move it forward to someone open nearer the goal. Never ping-pong backward.
 const forward=()=>mine.filter(q=>q!==p&&dist(q,gl)<range-20&&dist(q,p)<T.range&&laneClear(p,q,def)).sort((a,b)=>dist(nearest(def,b),b)-dist(nearest(def,a),a))[0];
 if(marker&&dist(marker,p)<24&&g.held>.9-urgency*.25){
  if(!(p.cpuCool>0)&&Math.random()<(s?.07+urgency*.12:.06)){
   p.dodgeMove=Math.random()<.55?'faceDodge':'spinDodge';
   const move=T.dodges[p.dodgeMove];
   p.burst=move.duration;p.cpuCool=T.dodgeCooldown;p.burstV=p.y>marker.y?1:-1;
   animate(p,p.dodgeMove,move.animation);dust(p);return;
  }
  const q=g.held>1.8-urgency*.48&&forward();
  if(q){launch(p,receiverPass(p,q));return;}
 }
 if(g.held>3.6&&range>T.arc){const q=forward();if(q){launch(p,receiverPass(p,q));return;}if(g.held>5.5){outlet(p);return;}}
 const play=g.plays[s].off,sv=set?.sv||1;
 let target=spotAt(1-s,70+Math.sin(g.elapsed*1.3)*28,Math.sin(g.elapsed*.9)*62);
 if(play==='iso')target=spotAt(1-s,46,sv*44);
 else if(play==='pick'&&set?.marker?.screened>0)target=spotAt(1-s,48,sv*34);
 walk(p,target.x,target.y,(range>T.arc+40?72+lvl*11:T.cpuSpeed)+lvl*7,dt);
}
