'use strict';

// Position specialties supplement the base roster rating. Training adds to the relevant skill.
const REALISM_POSITION_BONUSES={
 Attack:{shooting:4},
 Midfield:{speed:4,passing:3},
 Defense:{defense:5,shooting:-5},
 Goalie:{defense:5,speed:-4,shooting:-8},
 Faceoff:{speed:2,defense:2},
 'Long Stick Midfield':{speed:3,defense:4,shooting:-3},
 'Defensive Midfield':{speed:3,defense:4,shooting:-2}
};
const PLAYER_REALISM=Object.freeze({
 midpoint:80,spread:20,
 speed:.18,shotVelocity:.13,shotScatter:.3,shotSnap:4,greenWindow:.035,
 finishing:2.5,passVelocity:.17,laneInterception:.26,laneDeflection:.18,
 checkOdds:.12,checkReach:4,checkDelay:.16,goalieReach:2.6,goalieReaction:.20
});
function playerRealismRatings(row){
 const base=row[3]===CAREER_PLAYER&&Number.isFinite(season?.baseOverall)?season.baseOverall:
  row[6]?.draftYear?proRookieRating(row):basePlayerOverall(row);
 const role=REALISM_POSITION_BONUSES[row[2]]??{};
 const {speed=0,power=0,stick=0,accuracy=0}=trainingFor(row);
 const scale=(key,bonus)=>clamp((base+(role[key]??0)+bonus-PLAYER_REALISM.midpoint)/PLAYER_REALISM.spread,-1,1);
 return {
  speed:scale('speed',speed*2.65),
  shooting:scale('shooting',accuracy*2.45+power*.65),
  passing:scale('passing',stick*1.8+power*1.45),
  defense:scale('defense',stick*2.6+(row[2]==='Goalie'?accuracy*1.4:speed*.35))
 };
}
function matchRealismSkill(player,skill){
 const ratings=g?.realismPlayers;
 if(!player||!ratings)return 0;
 const row=matchPlayerRow(player);
 if(!row)return 0;
 if(!ratings.has(row))ratings.set(row,playerRealismRatings(row));
 return ratings.get(row)[skill];
}
function realismCheckEdge(defender,carrier){
 return PLAYER_REALISM.checkOdds*(matchRealismSkill(defender,'defense')-matchRealismSkill(carrier,'passing'));
}
