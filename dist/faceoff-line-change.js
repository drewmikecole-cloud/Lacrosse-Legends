'use strict';

function activateDrawPlayers(){
 for(const side of [0,1]){
  const row=g.faceoffSpecialists[side];
  if(!row||g.lineups[side].some(player=>player[3]===row[3]))continue;
  // Keep the Career player on the field if their midfield slot normally rotates.
  const midfieldSlot=side===0&&g.careerSlot===FACEOFF?3:FACEOFF;
  const midfielder=g.players[side][midfieldSlot];
  const center=g.players[side][FACEOFF];
  const drawPlayer={...center,index:FACEOFF_LINEUP_SLOT,faceoffRow:row,midfieldSlot};
  g.players[side][FACEOFF_LINEUP_SLOT]=drawPlayer;
  midfielder.out=true;
  if(midfieldSlot!==FACEOFF){
   center.x=midfielder.x;
   center.y=midfielder.y;
  }
 }
}

function activeDrawPlayer(side){
 return g.players[side][FACEOFF_LINEUP_SLOT]??g.players[side][FACEOFF];
}

function startFaceoffChange(player){
 if(!player?.faceoffRow||player.out||player.changing)return;
 player.changing={
  x:W/2+(player.side?24:-24),
  y:player.y<MID?36:H-26
 };
 if(g.control===player)g.control=nearest(fielders(0),g.flight?.receiver||g.loose||player);
}

function finishFaceoffChange(player,arrival){
 const midfielder=g.players[player.side][player.midfieldSlot];
 player.out=true;
 player.changing=null;
 Object.assign(midfielder,{x:arrival.x,y:arrival.y,vx:0,vy:0,out:false});
 return midfielder;
}

function updateFaceoffChanges(dt){
 for(const side of [0,1]){
  const player=g.players[side][FACEOFF_LINEUP_SLOT],gate=player?.changing;
  if(!gate)continue;
  walk(player,gate.x,gate.y,T.faceoffChangeSpeed,dt);
  if(dist(player,gate)>7)continue;
  const midfielder=finishFaceoffChange(player,player);
  if(side===0&&!g.loose)g.say=matchPlayerRow(midfielder)[1]+' on at midfield';
 }
}

function replaceDrawSpecialist(side,replacement){
 g.faceoffSpecialists[side]=replacement;
 const player=g.players[side][FACEOFF_LINEUP_SLOT];
 if(!player||g.liveIncident?.player!==player)return;
 const midfielder=finishFaceoffChange(player,player);
 if(g.owner===player)take(midfielder,'Midfielder takes over');
 else if(g.control===player)g.control=midfielder;
}
