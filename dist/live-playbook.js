'use strict';

const PLAY_GUIDE_SECONDS=9,PLAYBOOK_PAGE_SIZE=4;
let playbookSelection=null;

function playbookSide(){
 const role=specialTeamRole(0);
 return role==='up'?'off':role==='down'?'def':g.pos===1?'def':'off';
}

function renderPlaybook(){
 const {row,key,page}=playbookSelection;
 const {slot,label,options}=playbookRow(row);
 $('off-play-label').textContent=playbookRow('off').label;
 $('def-play-label').textContent=playbookRow('def').label;
 for(const side of ['off','def'])$(side+'-play-label').setAttribute('aria-pressed',String(side===row));
 const choices=$('playbook-choices');
 const entries=Object.entries(options),pages=Math.ceil(entries.length/PLAYBOOK_PAGE_SIZE);
 const tiles=entries.slice(page*PLAYBOOK_PAGE_SIZE,(page+1)*PLAYBOOK_PAGE_SIZE);
 $('playbook-pages').hidden=pages<=1;
 $('playbook-prev').disabled=page===0;
 $('playbook-next').disabled=page>=pages-1;
 $('playbook-page').textContent=(page+1)+' / '+pages;
 choices.style.setProperty('--play-count',tiles.length);
 choices.innerHTML=tiles.map(([id,play])=>
  '<button class="quiet play-tile" type="button" data-play="'+id+'" aria-pressed="'+(id===key)+'"><span>'+play.name+'</span>'+
  '<canvas width="112" height="62" aria-hidden="true"></canvas></button>').join('');
 for(const tile of choices.children)drawPlayCard(tile.querySelector('canvas'),slot,tile.dataset.play);
 $('play-tip').textContent=options[key].tip;
 $('playbook').setAttribute('aria-label',label+' playbook');
}

function playDiagram(slot,key,waiting=true){
 const defense=slot==='def'||slot==='down';
 if(slot==='off'){
  const carrier=spotAt(1,157,35),marker=spotAt(1,124,28);
  return [[157,35],...offensivePlaySpots({play:key,wing:1,net:1,carrier,marker,waiting,started:g.elapsed-.85})];
 }
 if(slot==='up')return key==='skipPass'?[[124,50],[69,-96],[58,74],[42,-34],[132,51]]:
  [[118,63],[35,-9],[75,80],[88,-86],[132,48]];
 if(defense&&key==='zone')return [[113,0],...ZONE_SPOTS.slice(0,4)];
 if(key==='pack')return [[57,0],[31,-20],[31,20],[49,-32],[49,32]];
 if(key==='pressure'||key==='press')return [[142,37],[43,-32],[43,32],[70,-58],[70,59]];
 return [[110,32],[41,-47],[43,38],[88,-76],[98,79]];
}

function drawPlayCard(canvas,slot,key){
 const context=canvas.getContext('2d'),defense=slot==='def'||slot==='down';
 const w=canvas.width,h=canvas.height,net=defense?19:93;
 context.fillStyle='#173f39';context.fillRect(0,0,w,h);
 context.strokeStyle='#9ccab46b';context.lineWidth=1;
 context.strokeRect(4,4,w-8,h-8);
 context.beginPath();context.arc(net,h/2,11,0,Math.PI*2);context.stroke();
 context.strokeRect(net+(defense?-4:0),h/2-4,4,8);
 const diagramPoint=([u,v])=>({x:clamp(net+(defense?1:-1)*u*.39,8,w-8),y:h/2+v*.22});
 const points=playDiagram(slot,key).map(diagramPoint);
 const paths=slot==='off'?playDiagram(slot,key,false).map(diagramPoint):points;
 const routes=points.map((from,i)=>[from,paths[i]]).filter(([from,to])=>Math.hypot(from.x-to.x,from.y-to.y)>5);
 if(!routes.length)routes.push([points[0],points[1]]);
 context.strokeStyle='#e4ffe4b0';
 for(const [from,to] of routes.slice(0,3)){
  const direction=Math.atan2(to.y-from.y,to.x-from.x);
  context.beginPath();context.moveTo(from.x,from.y);context.lineTo(to.x,to.y);
  for(const side of [-1,1]){
   context.moveTo(to.x,to.y);context.lineTo(to.x-Math.cos(direction+side*.55)*5,to.y-Math.sin(direction+side*.55)*5);
  }
  context.stroke();
 }
 points.forEach(({x,y},index)=>drawAssignmentMarker(context,x,y,index+1,6,1));
}

function drawAssignmentMarker(context,x,y,number,radius,alpha,fillOpacity=1){
 const star=number===1;
 context.save();
 context.globalAlpha=alpha;
 context.fillStyle=star?'#655014':'#163748';
 context.strokeStyle=star?'#ffe176':'#caf6ee';
 context.lineWidth=radius>8?2:1;
 context.beginPath();
 if(star){
  for(let i=0;i<10;i++){
   const angle=Math.PI*(i/5-.5),r=radius*(i%2?.52:1.16);
   const px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;
   if(i===0)context.moveTo(px,py);else context.lineTo(px,py);
  }
  context.closePath();
 }else context.arc(x,y,radius,0,Math.PI*2);
 context.globalAlpha=alpha*fillOpacity;
 context.fill();
 context.globalAlpha=alpha;
 context.stroke();
 context.font='bold '+Math.round(radius*1.27)+'px monospace';
 context.fillStyle=star?'#fff3b1':'#fff';context.textAlign='center';context.textBaseline='middle';
 context.fillText(String(number),x,y+.5);
 context.restore();
}

function selectPlaybookSide(row){
 const {slot,options}=playbookRow(row);
 const key=slot==='off'&&g.attackCall?g.attackCall.guide.key:g.plays[0][slot];
 const page=Math.max(0,Math.floor(Object.keys(options).indexOf(key)/PLAYBOOK_PAGE_SIZE));
 playbookSelection={row,key,page};
 renderPlaybook();
}

function openPlaybook(){
 if(!g||g.finished||!g.running||g.wait||g.practice||GoalReplay.active()||matchNeedsLandscape())return;
 closeMidfieldMenu();
 g.menu=true;stopInput();
 $('playbook').hidden=false;
 $('plays').setAttribute('aria-expanded','true');
 const row=playbookSide();
 selectPlaybookSide(row);
 $(row+'-play-label').focus({preventScroll:true});
}

function closePlaybook(){
 if(g)g.menu=false;
 $('playbook').hidden=true;
 $('plays').setAttribute('aria-expanded','false');
 playbookSelection=null;
}

function callSelectedPlay(){
 if(!g?.menu||!playbookSelection)return;
 const {row,key}=playbookSelection,{slot,options}=playbookRow(row);
 if(!Object.hasOwn(options,key))return;
 g.plays[0][slot]=key;savePlaybook(g.plays[0]);
 g.set[0]=null;g.manUpSets[0]=null;g.defensePlans[0]=null;
 g.playGuide={row,slot,key,started:null};
 g.playTargets=null;
 g.say=options[key].name+(g.face||g.pos!==(row==='off'?0:1)?' queued':' called');
 closePlaybook();
 $('plays').focus({preventScroll:true});
}

function updateAttackCall(){
 if(g.pos!==0||g.face||g.wait||g.loose||specialTeamRole(0)==='up'||g.teamDrill||g.readinessDrill)return;
 const ball=g.owner;
 const player=g.control;
 if(!ball||ball.side!==0||ball.keeper||!player||player.out||player.changing||player.keeper||player.index>=6&&!player.faceoffRow)return;
 const pending=g.playGuide?.slot==='off'&&g.playGuide.started===null?g.playGuide:null;
 if(!g.attackCall||pending){
  const {u,v}=goalRel(1,ball);
  if(u>P.settledDepth+15||u<0&&!pending)return;
  const choices=Object.keys(PLAYS.offense).filter(key=>key!==g.lastAutoAttack);
  const key=pending?.key??choices[Math.floor(Math.random()*choices.length)];
  const wing=Math.sign(v)||1;
  const depth=clamp(u-24,56,175);
  const lane=Math.abs(player.y-(MID+wing*43))<22?wing*73:wing*43;
  const anchor=spotAt(1,depth,lane);
  g.attackCall={wing,anchor,guide:{row:'off',slot:'off',key,started:null}};
  if(pending)g.playGuide=null;
  else g.lastAutoAttack=key;
  g.set[0]=null;
 }
 const {anchor,guide}=g.attackCall;
 if(guide.started===null&&dist(player,{x:roleX(player,anchor.x),y:anchor.y})<=16){
  guide.started=g.elapsed;
  g.say=PLAYS.offense[guide.key].name+' running';
 }
}

function activePlayGuide(){
 if(g.face||g.wait||g.loose)return null;
 const attack=g.pos===0&&specialTeamRole(0)!=='up'?g.attackCall?.guide:null;
 if(attack)return attack.started===null||g.elapsed-attack.started<PLAY_GUIDE_SECONDS?attack:null;
 const guide=g.playGuide;
 if(!guide||guide.slot==='off')return null;
 if(guide.slot!==playbookRow(guide.row).slot){g.playGuide=null;return null;}
 if(g.pos!==(guide.row==='off'?0:1)){
  if(guide.started!==null)g.playGuide=null;
  return null;
 }
 guide.started??=g.elapsed;
 if(g.elapsed-guide.started>=PLAY_GUIDE_SECONDS){g.playGuide=null;return null;}
 return guide;
}

function manualPlaySpot(player,ball,guide,defense){
 if(player.keeper)return {x:GOAL[0]+6,y:clamp(ball.y,MID-16,MID+16)};
 if(guide.row==='off'){
  if(guide===g.attackCall?.guide)return g.attackCall.anchor;
  const u=goalRel(1,player).u;
  const wing=Math.sign(player.y-MID)||1;
  return spotAt(1,u>P.settledDepth?Math.max(P.settledDepth,u-75):
   guide.key==='iso'?100:guide.key==='crease'?124:143,wing*(guide.key==='iso'?66:35));
 }
 if(guide.key==='zone'||guide.key==='pack'){
  return spotAt(0,guide.key==='zone'?96:58,clamp((ball.y-MID)*.44,-37,37));
 }
 const mark=defense?.marks?.get(player)||ball;
 return goalSideSpot(0,mark,guide.key==='press'||guide.key==='pressure'?P.pressGap:P.onBallGap,0);
}

function updateFieldPlayCall(){
 const badge=$('field-play-call');
 const guide=activePlayGuide()||g.playGuide;
 badge.hidden=!guide||g.menu||!g.running||g.wait>0;
 if(badge.hidden)return;
 const details=playbookRow(guide.row);
 const play=details.slot===guide.slot?details.options[guide.key]:null;
 if(!play){badge.hidden=true;return;}
 const status=guide===g.attackCall?.guide?(guide.started===null?'Move to ★ 1':'Play Running'):
  details.label+(guide.started===null?' · QUEUED':' · PLAY CALL');
 const heading=badge.querySelector('small'),title=badge.querySelector('strong');
 if(heading.textContent!==status)heading.textContent=status;
 if(title.textContent!==play.name)title.textContent=play.name;
}

function drawPlayGuide(camX,camY){
 const guide=activePlayGuide(),targets=g.playTargets;
 if(!guide||!targets?.size||g.face||g.wait||g.loose||g.pos!==(guide.row==='off'?0:1))return;
 const controlled=targets.has(g.control)?g.control:targets.keys().next().value;
 const ordered=[controlled,...[...targets.keys()].filter(player=>player!==controlled).sort((a,b)=>a.index-b.index)];
 const drawn=[];
 ordered.forEach((player,index)=>{
  if(player.out||player.changing)return;
  const target=targets.get(player);
  const nextX=Math.round(roleX(player,target.x)),nextY=Math.round(clamp(target.y,36,H-26));
  const x=index===0?clamp(nextX,camX+18,camX+462):nextX;
  const y=index===0?clamp(nextY,camY+18,camY+272):nextY;
  if(x<camX+8||x>camX+472||y<camY+11||y>camY+280)return;
  // Keep stacked destinations legible while preserving their order and approximate positions.
  const nudges=[0,15,-15,28,-28];
  const offset=nudges.find(n=>!drawn.some(point=>Math.hypot(point.x-x,point.y-y-n)<15))??0;
  drawn.push({x,y:y+offset});
  const distance=dist(player,{x:nextX,y:nextY});
  const fade=.18+.82*clamp((distance-12)/14,0,1);
  drawAssignmentMarker(cx,x,y+offset,index+1,index===0?11:7,(index===0?.62:.4)*fade,.22);
 });
}

function pagePlaybook(step){
 if(!playbookSelection)return;
 const options=Object.keys(playbookRow(playbookSelection.row).options);
 const page=playbookSelection.page+step;
 const key=options[page*PLAYBOOK_PAGE_SIZE];
 if(!key)return;
 Object.assign(playbookSelection,{page,key});
 renderPlaybook();
 const next=$(step>0?'playbook-next':'playbook-prev');
 (next.disabled?$('playbook-choices').querySelector('[aria-pressed="true"]'):next)?.focus({preventScroll:true});
}
document.getElementById('playbook-prev').onclick=()=>pagePlaybook(-1);
document.getElementById('playbook-next').onclick=()=>pagePlaybook(1);
document.getElementById('plays').onclick=openPlaybook;
document.getElementById('playbook-close').onclick=callSelectedPlay;
document.getElementById('playbook-cancel').onclick=()=>{closePlaybook();$('plays').focus({preventScroll:true});};
document.getElementById('playbook').addEventListener('click',event=>{
 const tab=event.target.closest('[data-playbook-side]');
 if(tab){selectPlaybookSide(tab.dataset.playbookSide);return;}
 const tile=event.target.closest('[data-play]');
 if(!tile||!playbookSelection)return;
 const {row}=playbookSelection;
 if(!Object.hasOwn(playbookRow(row).options,tile.dataset.play))return;
 playbookSelection.key=tile.dataset.play;
 renderPlaybook();
 $('playbook-choices').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
});
document.getElementById('playbook').addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();closePlaybook();$('plays').focus({preventScroll:true});return;}
 if(event.key!=='Tab')return;
 const buttons=[...event.currentTarget.querySelectorAll('button:not(:disabled)')],first=buttons[0],last=buttons.at(-1);
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
});
