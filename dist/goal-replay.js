'use strict';

const GoalReplay=(()=>{
 const maxFrames=26;
 const frameInterval=75;
 const playbackSpeed=.7;
 const replayBadge=document.getElementById('goal-replay');
 let match=null,frames=[],next=0,count=0,lastFrame=-Infinity;
 let replay=null,credit=0;
 function resetHistory(){
  next=0;count=0;lastFrame=-Infinity;
 }
 function track(current){
  if(match===current)return;
  match=current;
  replay=null;
  replayBadge.hidden=true;
  resetHistory();
  credit=100-matchSettings.goalReplay;
  if(!current)frames=[];
 }
 function snapshot(scene,now){
  let slot=frames[next];
  if(!slot){
   const canvas=document.createElement('canvas');
   canvas.width=scene.width;canvas.height=scene.height;
   slot=frames[next]={canvas,context:canvas.getContext('2d')};
  }
  const {canvas,context}=slot;
  context.clearRect(0,0,canvas.width,canvas.height);
  context.drawImage(scene,0,0);
  slot.time=now;
  next=(next+1)%maxFrames;
  count=Math.min(maxFrames,count+1);
  lastFrame=now;
 }
 function record(current,scene,now){
  track(current);
  if(!current||!matchSettings.goalReplay)return;
  if(current.face){resetHistory();return;}
  if(replay||current.wait||current.menu||current.practiceReset>0||now-lastFrame<frameInterval)return;
  if(now-lastFrame>300)resetHistory();
  snapshot(scene,now);
 }
 function goal(current,scene,drawFrame,now=performance.now()){
  track(current);
  const frequency=matchSettings.goalReplay;
  if(!frequency||count<2||replay||now-lastFrame>300)return;
  credit+=frequency;
  if(credit<100)return;
  credit-=100;
  // Capture the actual ball crossing before normal goal handling clears it.
  drawFrame();
  snapshot(scene,now);
  const start=(next-count+maxFrames)%maxFrames;
  const clip=Array.from({length:count},(_,i)=>frames[(start+i)%maxFrames]);
  replay={clip,hold:(current.scrimmage||current.practice) ? .34 : 1.18,elapsed:0};
 }
 function finish(fastResume){
  if(!replay)return;
  replay=null;
  replayBadge.hidden=true;
  resetHistory();
  if(fastResume&&match){
   if(match.wait>0)match.wait=Math.min(match.wait,.15);
   if(match.practiceReset>0)match.practiceReset=Math.min(match.practiceReset,.12);
  }
 }
 function play(current,context,dt){
  track(current);
  if(!replay)return false;
  if(replay.hold>0){
   replay.hold-=dt;
   if(replay.hold>0)return false;
   stopInput();
   replayBadge.hidden=false;
  }
  const {clip}=replay;
  replay.elapsed+=dt*1000*playbackSpeed;
  const position=clip[0].time+replay.elapsed;
  if(position>clip.at(-1).time+180){
   finish(true);
   return false;
  }
  const slot=clip.findLast(frame=>frame.time<=position)??clip[0];
  context.drawImage(slot.canvas,0,0);
  return true;
 }
 document.getElementById('skip-goal-replay').onclick=()=>finish(true);
 return {record,goal,play,track,active:()=>!!replay&&replay.hold<=0,cancel:()=>{finish(false);resetHistory();}};
})();
