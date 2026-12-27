'use strict';
// Match tuning. Distances are field pixels, speeds are pixels per second.
// Clocks use scoreboard seconds. Other durations use real seconds.
const T = Object.freeze({
 width:680,height:322, goalInset:77, post:21, crease:28, arc:132, behindGoal:42,
 minimumPull:9,fullPull:96,range:213,autoPassDepth:24,passPower:185,passSpeed:208,
 catchRadius:27,catchChance:.98,coverage:40,intercept:.53,deflect:.31,
 laneReach:12,userPassLaneReach:8,laneHeight:12,laneEnd:.86,receiverSpeed:98,supportSpeed:88,supportGap:36,receiverSlack:.1,openSpace:44,
 shootingRange:190,snap:13,shotSpeed:275,shotPower:255,scatter:4,
 meterCycle:1.1,meterGreenStart:.68,meterGreenEnd:.84,meterSaveBonus:3,
 reaction:.135,goalieSpeed:51,saveRadius:10,clearDelay:1.65,goalieRushWindow:4,goalieSaveDepth:22,
 playerSpeed:97,carrierSpeed:83,markSpeed:57,pressSpeed:68,cpuSpeed:61,
 midfieldAdvance:38,midfieldSupportGap:65,midfieldGoalSide:30,midfieldMinDepth:95,
 midfieldSafetyDrop:24,midfieldWingAdvance:18,midfieldRecoverRate:3.1,
 checkRange:24,checkSuccess:.23,helpCheckSuccess:.15,checkDelay:1,helpCheckDelay:1.2,checkCradleProtection:.12,pressure:.82,
 cradleTilt:.55,cradleWindow:.58,cradleDuration:.78,cradleTurnDot:-.65,
 carrierCheckDelay:.48,carrierCheckOdds:.60,cradleCheckDelay:.45,cradleCheckOdds:.24,
 fieldSpriteScale:.875,
 dodgeSpeed:190,dodgeCooldown:2.6,scoopRadius:24,
 dodges:Object.freeze({faceDodge:{duration:.21,animation:.33,forward:.79,lateral:.66},spinDodge:{duration:.3,animation:.46,forward:.58,lateral:.82}}),
 sprintBoost:1.42,sprintDuration:2.2,sprintRecharge:1.8,sprintCooldown:2.5,sprintTilt:.15,
 faceMeterRate:.72,faceWindow:.12,faceSpecialistBonus:.0015,faceTimeout:2.9,faceReady:.42,faceReveal:.62,faceoffChangeSpeed:132,
 clockRate:2,shotClock:36,penalty:24,goalPause:1.55,
 camera:6,aimSlow:.48,levelCap:5,
 speedBonus:.036,stickBonus:.04,accuracyBonus:.14,powerBonus:.05,
 difficultyStep:.065,shake:0,particleLimit:32,slowTime:.3
});
const DragAim={
 vector(a,b){
  const x=a.x-b.x,y=a.y-b.y,d=Math.hypot(x,y);
  return d<T.minimumPull?null:{x:x/d,y:y/d,power:Math.min(1,d/T.fullPull)};
 },
 pass(p,v){
  const xEdge=v.x>0?(W-12-p.x)/v.x:v.x<0?(12-p.x)/v.x:Infinity;
  const yEdge=v.y>0?(H-22-p.y)/v.y:v.y<0?(26-p.y)/v.y:Infinity;
  const r=Math.max(0,Math.min(T.range*v.power,xEdge,yEdge));
  return {kind:'pass',x:p.x+r*v.x,y:p.y+r*v.y,power:v.power};
 }
};
