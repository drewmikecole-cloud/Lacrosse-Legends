'use strict';

const CAREER_SLOTS_KEY='lacrosse-legends-player-career-slots-v1';
const CAREER_SLOT_COUNT=3;
const CAREER_STARTS={65:'Benchwarmer',70:'Glue Guy',80:'Star'};
const CAREER_CLASSES=['','Freshman','Sophomore','Junior','Senior','Fifth Year'];
const SHOWCASE_CLUBS=[
 {id:'EHS',city:'Eastern',name:'Eagles',color:'#1744ad',accent:'#ffffff',helmet:'#171b26',conference:'State',rating:72},
 {id:'STX',short:'ST.X',city:'Saint Xavier',name:'Tigers',color:'#16513e',accent:'#f3bc23',helmet:'#16513e',conference:'State',rating:72}
];
const CAREER_HIGH_SCHOOL={
 college:true,teams:SHOWCASE_CLUBS,
 team:id=>SHOWCASE_CLUBS.find(team=>team.id===id),
 full:id=>{const team=SHOWCASE_CLUBS.find(team=>team.id===id);return team.city+' '+team.name;},
 badge:id=>'<span class="badge club-logo" data-club-logo="'+id+'" aria-hidden="true"><canvas width="104" height="104"></canvas><span class="logo-fallback">'+id+'</span></span>'
};
function careerLeague(state){
 return state?.entry?CAREER_HIGH_SCHOOL:state?franchiseLeague(state.club):null;
}
function validCareer(state){
 return state?.version===1&&state.player?.[3]===CAREER_PLAYER&&Object.hasOwn(careerPositions,state.player[2])&&
  !!careerLeague(state)?.team(state.club)&&Array.isArray(state.regular)&&Array.isArray(state.playoffs);
}
let activeCareerSlot=null;
const careerSlots=Array(CAREER_SLOT_COUNT).fill(null);
try{
 const saved=JSON.parse(localStorage.getItem(CAREER_SLOTS_KEY));
 if(Array.isArray(saved)){
  for(let i=0;i<CAREER_SLOT_COUNT;i++){
   const state=saved[i];
   if(state?.entry&&state.club==='RVH')state.club=SHOWCASE_CLUBS[0].id;
   if(validCareer(state))careerSlots[i]=state;
  }
 }else{
  const legacy=JSON.parse(localStorage.getItem(CAREER_KEY));
  if(validCareer(legacy)){
   careerSlots[0]=legacy;
   localStorage.setItem(CAREER_SLOTS_KEY,JSON.stringify(careerSlots));
  }
 }
}catch{}
function saveCareer({played=false}={}){
 const index=activeCareerSlot??0;
 if(!validCareer(playerCareer))return false;
 if(played)playerCareer.lastPlayedAt=saveOpenedAt();
 else if(playerCareer.lastPlayedAt===undefined&&careerSlots[index]?.lastPlayedAt!==undefined)
  playerCareer.lastPlayedAt=careerSlots[index].lastPlayedAt;
 careerSlots[index]=structuredClone(playerCareer);
 try{localStorage.setItem(CAREER_SLOTS_KEY,JSON.stringify(careerSlots));return true;}
 catch{return false;}
}
function selectCareer(slot){
 if(!Number.isInteger(slot)||slot<0||slot>=CAREER_SLOT_COUNT)return false;
 activeCareerSlot=slot;
 playerCareer=structuredClone(careerSlots[slot]);
 restoreCareerStatLevel(playerCareer);
 resetCareerHub();
 if(playerCareer){
  if(!playerCareer.entry)careerStageStats(playerCareer);
  saveCareer({played:true});
 }
 careerTab='overview';
 resetCareerOffers();
 careerNotice='';
 return true;
}
function moveCareer(from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from===to||!careerSlots[from]||to<0||to>=CAREER_SLOT_COUNT)return false;
 const next=[...careerSlots];
 [next[from],next[to]]=[next[to],next[from]];
 try{localStorage.setItem(CAREER_SLOTS_KEY,JSON.stringify(next));}
 catch{return false;}
 [careerSlots[from],careerSlots[to]]=[next[from],next[to]];
 if(activeCareerSlot===from)activeCareerSlot=to;
 else if(activeCareerSlot===to)activeCareerSlot=from;
 return true;
}
async function clearCareer(slot){
 const save=careerSlots[slot];
 if(!save||!(await GameMenus.ask('Delete '+save.player[1]+'’s career in Slot '+(slot+1)+'?','Delete Career')))return false;
 const next=careerSlots.map((state,index)=>index===slot?null:state);
 try{localStorage.setItem(CAREER_SLOTS_KEY,JSON.stringify(next));}
 catch{careerNotice='Browser storage is unavailable.';return false;}
 careerSlots[slot]=null;
 if(activeCareerSlot===slot){activeCareerSlot=null;playerCareer=null;}
 careerNotice='';
 return true;
}
function careerYearLabel(state){
 const division=collegeLeagueForClub(state.club);
 return division?(CAREER_CLASSES[state.year]??'Year '+state.year)+' · '+division.divisionLabel:'Pro · Season '+state.year;
}
function careerSlotsMarkup(){
 return SaveTransfer.heading(true,careerSlots)+'<div class="slot-list">'+careerSlots.map((state,slot)=>{
  const id=state?.club,league=careerLeague(state),label='Slot '+(slot+1);
  if(!state)return '<article class="save-card"><div class="save-info"><p class="kicker">'+label+
   '</p><h2>Empty</h2></div><button class="primary" data-franchise="career-slot" data-slot="'+slot+'">New career</button></article>';
  const status=state.entry?(state.entry==='offers'?'College offers':'State Championship'):careerYearLabel(state);
  return '<article class="save-card" data-career-save="'+id+'">'+league.badge(id)+'<div class="save-info"><p class="kicker">'+label+
   '</p><h2>'+escapeRoster(state.player[1])+'</h2><p>'+escapeRoster(league.full(id))+' · '+status+
   '</p></div><div class="save-actions"><button class="primary" data-franchise="career-slot" data-slot="'+slot+'" aria-label="Continue '+label+
   '">Continue</button><button class="quiet slot-clear" data-franchise="career-move" data-slot="'+slot+'" aria-label="Move '+label+
   '">Move</button><button class="quiet slot-clear" data-franchise="career-clear" data-slot="'+slot+'" aria-label="Clear '+label+'">Clear</button></div></article>';
 }).join('')+'</div>'+(careerNotice?'<p class="roster-note" role="status">'+escapeRoster(careerNotice)+'</p>':'');
}
function careerCreationMarkup(){
 const picks=Object.entries(CAREER_STARTS).map(([rating,label])=>
  '<label class="career-start-choice"><input type="radio" name="rating" value="'+rating+'"'+(rating==='70'?' checked':'')+
  '><strong>'+label+'</strong><span>'+rating+' OVR</span></label>').join('');
 return '<article class="card career-card career-setup"><div class="front-heading"><h1>Create Player</h1></div>'+
  '<form id="career-create" class="career-create" novalidate>'+
  '<label>Player name<input name="playerName" maxlength="24" placeholder="Your name" required></label>'+
  '<label>Jersey number<input name="number" type="text" inputmode="numeric" maxlength="2" value="11" required></label>'+
  '<label>Position<select name="position">'+Object.keys(careerPositions).map(position=>'<option>'+position+'</option>').join('')+'</select></label>'+
  '<fieldset class="career-start-choices"><legend>Starting level</legend>'+picks+'</fieldset>'+
  '<fieldset class="career-create-face"><legend>Face and hair</legend><div>'+careerFaceMarkup()+coachAppearanceInputs(careerFaceAppearance())+'</div></fieldset>'+
  '<button type="submit" class="primary">Continue to showcase</button><p id="career-create-error" class="game-menu-error" role="status"></p></form></article>';
}
function beginPlayerCareer(form){
 if(playerCareer)return 'This slot is already in use.';
 const name=form.elements.playerName.value.trim().replace(/\s+/g,' '),position=form.elements.position.value;
 const rating=Number(form.elements.rating.value),number=form.elements.number.value;
 if(!name)return 'Enter a player name.';
 if(!Object.hasOwn(careerPositions,position)||!Object.hasOwn(CAREER_STARTS,rating))return 'Select a position and starting level.';
 if(!/^\d{1,2}$/.test(number))return 'Choose a jersey number from 0 to 99.';
 playerCareer={version:1,club:SHOWCASE_CLUBS[0].id,week:0,stage:0,regular:[],playoffs:[],year:1,
  entry:'showcase',player:[String(Number(number)),name.slice(0,24),position,CAREER_PLAYER],
  baseOverall:rating,namePool:2,xp:0,totals:{},seasonTotals:{}};
 saveCareerFace(playerCareer,form);
 careerTab='overview';
 careerNotice=saveCareer({played:true})?'':'Browser storage is unavailable.';
 return '';
}
function launchCareerShowcase(onStart){
 if(playerCareer?.entry!=='showcase')return;
 L=CAREER_HIGH_SCHOOL;season=playerCareer;activeSlot=null;
 onStart();
 start({opponent:SHOWCASE_CLUBS[1].id,home:SHOWCASE_CLUBS[0].id,career:true,showcase:true});
}
function evaluateShowcase(line,position,scores,rating){
 const points=(line.goals||0)*3+(line.assists||0)*2;
 const defense=(line.caused||0)*(position==='Defense'?3:2)+(line.checks||0)*(position==='Defense'?1:.4);
 const impact=points+defense+(line.balls||0)*(position==='Attack'?.7:1.2)-(line.turnovers||0)*1.6;
 return clamp(Math.round(20+(rating-65)*.85+impact*4.4+(scores[0]>scores[1]?7:0)),0,100);
}
function finishCareerShowcase(){
 const stats={...g.playerStats[CAREER_PLAYER]},scores=[...g.scores];
 const grade=evaluateShowcase(stats,playerCareer.player[2],scores,playerCareer.baseOverall);
 playerCareer.showcase={stats,scores,grade,offers:careerOffers(grade,playerCareer.player,playerCareer.baseOverall)};
 resetCareerOffers();
 playerCareer.entry='offers';
 return saveCareer();
}
function acceptCareerOffer(club){
 const old=playerCareer,offer=old?.entry==='offers'&&showcaseCareerOffers(old).find(offer=>offer.club===club);
 if(!offer||!collegeTeam(club))return false;
 old.showcase.offers=showcaseCareerOffers(old);
 playerCareer={...collegeLeagueForClub(club).getNew(club),year:1,namePool:2,collegeRosterYear:COLLEGE_ROSTER_YEAR,player:old.player,baseOverall:old.baseOverall,showcase:old.showcase,
  playerSkins:old.playerSkins,playerFace:old.playerFace,depth:careerDepthFromOffer(offer),xp:0,totals:{},seasonTotals:{}};
 restoreCareerStatLevel(playerCareer);
 careerTab='overview';
 careerNotice=saveCareer()?'Committed to '+collegeFull(club)+'.':'Browser storage is unavailable.';
 return true;
}
function careerEntryMarkup(state){
 if(state.entry==='showcase')return '<article class="card career-showcase"><header class="matchup-header"><h1>State Championship</h1><span>High School Showcase</span></header>'+
  '<div class="career-showcase-pregame"><p class="kicker">'+escapeRoster(state.player[1])+' · '+state.baseOverall+' OVR</p>'+
  '<div class="showcase-rivals">'+SHOWCASE_CLUBS.map(team=>'<div>'+CAREER_HIGH_SCHOOL.badge(team.id)+'<strong>'+CAREER_HIGH_SCHOOL.full(team.id)+'</strong></div>').join('<span>VS</span>')+'</div>'+
  '<p>Play your position. Scouts grade your individual performance and the result.</p>'+
  '<button class="primary" data-franchise="career-showcase">Play State Championship</button></div></article>';
 const {scores,stats,grade}=state.showcase,offers=showcaseCareerOffers(state);
 return '<article class="card career-showcase"><header class="matchup-header"><h1>College Offers</h1><span>Recruit grade '+grade+'/100</span></header>'+
  '<p class="career-showcase-result">State final '+scores.join('–')+' · '+offerStatLine(stats)+' · '+offers.length+' offers</p>'+
  careerOfferCards(offers)+'</article>';
}
const recoveredCareerOffers=new WeakMap();
function showcaseCareerOffers(state){
 const {offers,grade}=state.showcase;
 const valid=[...new Map((Array.isArray(offers)?offers:[]).filter(offer=>
  collegeTeam(offer?.club)&&Object.hasOwn(careerRoleLabels,offer.role)&&Number.isFinite(offer.trust)
 ).map(offer=>[offer.club,offer])).values()];
 if(valid.length>=12&&Object.keys(NCAA_DIVISIONS).every(division=>valid.some(offer=>collegeLeagueForClub(offer.club).division===division)))return valid;
 if(!recoveredCareerOffers.has(state)){
  const expanded=careerOffers(Number.isFinite(grade)?grade:25,state.player,state.baseOverall);
  recoveredCareerOffers.set(state,[...valid,...expanded.filter(candidate=>!valid.some(offer=>offer.club===candidate.club))]);
 }
 return recoveredCareerOffers.get(state);
}
