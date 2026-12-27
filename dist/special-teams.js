'use strict';

function specialTeamRole(side){
 const own=g.pen[side]>0,opponent=g.pen[1-side]>0;
 return own===opponent?null:own?'down':'up';
}

function playbookRow(row){
 const role=specialTeamRole(0);
 if(row==='off'&&role==='up')return {slot:'up',options:PLAYS.manUp,label:'MAN UP'};
 if(row==='def'&&role==='down')return {slot:'down',options:PLAYS.manDown,label:'MAN DOWN'};
 return row==='off'
  ?{slot:'off',options:PLAYS.offense,label:'OFFENSE'}
  :{slot:'def',options:PLAYS.defense,label:'DEFENSE'};
}

function manUpSet(side){
 const carrier=g.owner||g.flight?.from;
 const key=g.plays[side].up,net=1-side;
 if(!carrier||carrier.side!==side||carrier.keeper&&!rushingGoalie(carrier)||goalRel(net,carrier).u>240)return null;
 const cached=g.manUpSets[side];
 if(cached?.carrier===carrier&&cached.key===key)return cached;
 const ball=goalRel(net,carrier),wing=Math.sign(ball.v)||1;
 const front=key==='skipPass'
  ?[[69,-wing*96],[58,wing*74],[42,-wing*34],[132,wing*51],[-13,wing*38]]
  :[[63,-wing*50],[75,wing*80],[88,-wing*86],[132,wing*48],[-13,wing*36]];
 const players=fielders(side).filter(p=>p.index<6&&p!==carrier&&(side!==0||p!==g.control));
 const roles=assignPlaySpots(net,players,front);
 return g.manUpSets[side]={carrier,key,net,wing,front,roles,started:g.elapsed};
}

function manUpTarget(set,player){
 const index=set.roles.indexOf(player);
 if(index<0)return null;
 const [u,v]=set.front[index];
 if(index!==0||set.key==='skipPass')return spotAt(set.net,u,v);
 const phase=(g.elapsed-set.started)%3;
 if(phase<.45)return spotAt(set.net,u,v);
 if(phase<1.72)return spotAt(set.net,35,-set.wing*9);
 return spotAt(set.net,58,set.wing*42);
}

function specialTeamsOutlet(carrier){
 if(specialTeamRole(carrier.side)!=='up')return null;
 const set=manUpSet(carrier.side),receiver=set?.roles[0];
 if(!receiver||receiver.out||dist(carrier,receiver)>T.range)return null;
 const spot=manUpTarget(set,receiver);
 if(set.key==='creaseCut'&&goalRel(set.net,spot).u!==35)return null;
 if(dist(receiver,spot)>24||!laneClear(carrier,receiver,fielders(1-carrier.side)))return null;
 return receiverPass(carrier,receiver);
}

function manDownPlan(side,helpers,carrier,ball,userPressing,previous){
 const pressure=g.plays[side].down==='pressure';
 const targets=new Map(),free=[...helpers];
 let press=null;
 if(!g.loose&&carrier&&dist(carrier,goal(side))<=(pressure?190:61)){
  const target=goalSideSpot(side,carrier,pressure?P.pressGap:P.onBallGap,.09);
  const cost=p=>dist(p,target)+2*Math.abs(roleX(p,target.x)-target.x)-(p===previous?.press?P.coverageStickiness:0);
  free.sort((a,b)=>cost(a)-cost(b));
  press=userPressing?g.control:free.shift();
  if(press)targets.set(press,target);
 }
 const shift=clamp((ball.y-MID)*(pressure?.32:.14),pressure?-26:-12,pressure?26:12);
 const spots=pressure?[[34,-26],[34,26],[66,-52],[66,52],[89,0]]
  :[[31,-20],[31,20],[49,-32],[49,32],[57,0]];
 const wings=spots.map(([u,v])=>[u,v+shift]);
 const cover=assignPlaySpots(side,free,wings,previous?.cover);
 cover.forEach((player,index)=>{
  if(player)targets.set(player,spotAt(side,...wings[index]));
 });
 return {press,targets,cover};
}
