'use strict';

const PLAYER_BUILDS={
 Attack:[
  ['finisher','Finisher','Quick Release','accuracy','power'],
  ['creator','Playmaker','Thread the Needle','stick','power']
 ],
 Midfield:[
  ['transition','Transition Runner','Explosive First Step','speed','stick'],
  ['range','Range Shooter','Deep Release','power','accuracy']
 ],
 Defense:[
  ['lockdown','Lockdown Defender','Disruptor','stick','speed'],
  ['cover','Cover Defender','Recovery Steps','speed','stick']
 ],
 Goalie:[
  ['reflex','Reflex Goalie','Quick Hands','accuracy','stick'],
  ['outlet','Outlet Goalie','Fast Clear','power','speed']
 ],
 Faceoff:[
  ['clamp','Draw Specialist','Quick Clamp','stick','speed'],
  ['runner','Loose-Ball Specialist','Ground Ball Burst','speed','stick']
 ]
};
function buildsFor(player){return PLAYER_BUILDS[rosterGroup(player)]??PLAYER_BUILDS.Midfield;}
function playerBuild(player,state=season){
 const builds=buildsFor(player),selected=player[3]===CAREER_PLAYER?state?.careerBuild:null;
 return builds.find(build=>build[0]===selected)??builds[portraitSeed(player[3])%builds.length];
}
function archetypeSkill(player,skill){
 const [, , ,primary,secondary]=playerBuild(player);
 if(skill===primary)return 1+((trainingFor(player)[primary]||0)>=2?.75:0);
 return skill===secondary?.35:0;
}
function careerBuildOptions(player){
 const current=playerBuild(player,playerCareer);
 return '<div class="career-builds" aria-label="Player archetype">'+buildsFor(player).map(([id,name,ability,skill])=>
  '<button type="button" class="quiet" data-career-build="'+id+'" aria-pressed="'+(current[0]===id)+'">'+name+' · '+ability+
  '</button>').join('')+'</div><p class="roster-note">Ability bonus grows at level 2 in '+current[3]+'.</p>';
}
function selectCareerBuild(id){
 if(!playerCareer||!buildsFor(playerCareer.player).some(build=>build[0]===id))return;
 playerCareer.careerBuild=id;
 saveCareer();
}
