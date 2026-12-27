'use strict';

const TRAINING_TREES = {
 field:[
  ['speed','Quick feet','Accelerate play with faster movement and cuts.'],
  ['power','Stick power','Increase pass and shot velocity.'],
  ['stick','Stick control','Improve catching, checks and ball protection.'],
  ['accuracy','Finishing','Reduce shot scatter when aiming for corners.']
 ],
 goalie:[
  ['speed','Footwork','Move across the goal mouth faster.'],
  ['power','Clearing','Throw outlet passes faster.'],
  ['stick','Hands','Increase the area you can cover on a save.'],
  ['accuracy','Reflexes','React sooner when a shot is released.']
 ]
};
const XP_EVENTS={goals:6,assists:4,shots:1,saves:4,balls:2,wins:2,checks:2};
function matchProgressXP(line,career=false){
 const earned=Object.entries(XP_EVENTS).reduce((sum,[stat,value])=>sum+(line?.[stat]||0)*value,0);
 return (career?11:8)+Math.min(career?36:27,earned);
}
let trainingNotice='';

function playerTrainingXP(player){
 return season.playerXP?.[player[3]]||{balance:0,earned:0,last:0};
}
function awardMatchXP(){
 const ledger=season.playerXP??={};
 for(const id of g.homeAppearances){
  const line=g.playerStats[id];
  const xp=matchProgressXP(line);
  const previous=ledger[id]||{balance:0,earned:0};
  ledger[id]={balance:previous.balance+xp,earned:previous.earned+xp,last:xp};
 }
}
function migrateTrainingPoints(){
 const total=Math.max(0,Math.floor(Number(season.points)||0))*40;
 if(!total)return;
 const players=matchLineup(season.club);
 const ledger=season.playerXP??={};
 for(const [index,player] of players.entries()){
  const xp=Math.floor(total/players.length)+(index<total%players.length?1:0);
  const previous=playerTrainingXP(player);
  ledger[player[3]]={...previous,balance:previous.balance+xp};
 }
 delete season.points;
 Franchise.save(activeSlot,season);
}
function trainingCost(level){return 55+level*30+level*level*5;}
function renderTraining(){
 const {player,club}=selectedProfile;
 const xp=playerTrainingXP(player),levels=trainingFor(player);
 const tree=TRAINING_TREES[player[2]==='Goalie'?'goalie':'field'];
 $('desk').innerHTML='<article class="card player-training"><header class="profile-header"><img class="player-portrait" alt="" src="'+playerPortrait(player,club)+'"><div><h2>'+escapeRoster(player[1])+'</h2><span>'+player[2]+' · '+overall(player)+' OVR</span></div><button type="button" class="quiet" id="training-back">Profile</button></header>'+
  '<p class="training-xp"><b>'+xp.balance+' XP available</b><span>'+xp.last+' XP last appearance</span></p>'+
  '<div class="training-tree">'+tree.map(([key,name,description])=>{
   const level=levels[key]||0,cap=level>=T.levelCap,cost=trainingCost(level);
   return '<section><div><strong>'+name+'</strong><small>'+description+'</small></div><div class="training-price"><span>Lv '+level+'/'+T.levelCap+'</span><button type="button" class="quiet" data-train-skill="'+key+'" aria-label="Upgrade '+name+'"'+(cap||xp.balance<cost?' disabled':'')+'>'+(cap?'Max':cost+' XP')+'</button></div></section>';
  }).join('')+'</div><p class="training-note" role="status">'+escapeRoster(trainingNotice||'Earn XP by appearing in games and contributing on the field. Later upgrades cost more.')+'</p></article>';
}
function spendPlayerXP(key){
 if(view!=='training'||selectedProfile?.club!==season.club)return;
 const player=selectedProfile.player;
 const tree=TRAINING_TREES[player[2]==='Goalie'?'goalie':'field'];
 const upgrade=tree.find(([skill])=>skill===key);
 if(!upgrade||!roster(season.club).some(row=>row[3]===player[3]))return;
 const levels=trainingFor(player),level=levels[key]||0;
 const cost=trainingCost(level),xp=playerTrainingXP(player);
 if(level>=T.levelCap||xp.balance<cost)return;
 season.training??={};
 season.training[player[3]]={...levels,[key]:level+1};
 season.playerXP[player[3]]={...xp,balance:xp.balance-cost};
 const saved=Franchise.save(activeSlot,season);
 trainingNotice=upgrade[1]+' upgraded to Lv '+(level+1)+(saved?'.':' · Browser storage unavailable.');
 renderTraining();
}

const AUTO_TRAINING_PRIORITY={
 Attack:['accuracy','power','stick','speed'],
 Midfield:['speed','stick','accuracy','power'],
 Defense:['stick','speed','power','accuracy'],
 Goalie:['accuracy','stick','speed','power'],
 Faceoff:['stick','speed','power','accuracy'],
 'Defensive Midfield':['stick','speed','accuracy','power'],
 'Long Stick Midfield':['stick','speed','power','accuracy']
};

function autoUpgradeRoster(){
 if(activeSlot===null||view!=='roster'||rosterMode!=='box')return;
 let upgradedPlayers=0,upgradedLevels=0,spentXP=0;
 for(const player of roster(season.club)){
  const xp=playerTrainingXP(player);
  if(xp.balance<trainingCost(0))continue;
  const levels={...trainingFor(player)};
  const priority=AUTO_TRAINING_PRIORITY[player[2]]??AUTO_TRAINING_PRIORITY.Midfield;
  let balance=xp.balance;
  while(balance>=trainingCost(0)){
   // Train the least-developed skill first, with position deciding ties.
   const skill=priority.reduce((best,key)=>
    (levels[key]||0)<(levels[best]||0)?key:best,priority[0]);
   const level=levels[skill]||0,cost=trainingCost(level);
   if(level>=T.levelCap||cost>balance)break;
   levels[skill]=level+1;
   balance-=cost;
   upgradedLevels++;
  }
  if(balance===xp.balance)continue;
  (season.training??={})[player[3]]=levels;
  season.playerXP[player[3]]={...xp,balance};
  upgradedPlayers++;
  spentXP+=xp.balance-balance;
 }
 if(upgradedPlayers){
  const saved=Franchise.save(activeSlot,season);
  rosterStatus=upgradedPlayers+(upgradedPlayers===1?' player':' players')+' upgraded · '+upgradedLevels+
   (upgradedLevels===1?' level':' levels')+' added · '+spentXP+' XP used'+(saved?'.':' · Browser storage unavailable.');
 }else rosterStatus='No players have an affordable upgrade.';
 renderRoster();
 $('desk').querySelector('[data-auto-upgrade]')?.focus({preventScroll:true});
}
