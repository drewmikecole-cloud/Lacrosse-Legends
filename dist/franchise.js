'use strict';
let lastSaveOpenedAt=0;
function saveOpenedAt(){
 lastSaveOpenedAt=Math.max(Date.now(),lastSaveOpenedAt+1);
 return lastSaveOpenedAt;
}

const FranchiseStore=(()=>{
 const key='lacrosse-legends-franchises-v1';
 const slotCount=3;
 const clone=value=>value==null?null:JSON.parse(JSON.stringify(value));
 function create(storage,league,legacySeason){
  let available=true;
  let saved=null;
  try{saved=JSON.parse(storage.getItem(key));}
  catch{available=false;}
  const validSeason=entry=>entry?.version===1&&league.team(entry.club)
   &&Number.isInteger(entry.week)&&entry.week>=0&&entry.week<=regularSeasonLength(entry)
   &&Array.isArray(entry.regular)&&Array.isArray(entry.playoffs);
  const slots=Array.from({length:slotCount},(_,i)=>{
   const entry=saved?.version===1?saved.slots?.[i]:null;
   return validSeason(entry)?entry:null;
  });
  function flush(){
   try{storage.setItem(key,JSON.stringify({version:1,slots}));available=true;return true;}
   catch{available=false;return false;}
  }
  if(saved?.version!==1&&validSeason(legacySeason)){
   slots[0]={...clone(legacySeason),coach:legacySeason.coach||'Coach',year:legacySeason.year||1};
   flush();
  }
  function validSlot(index){return Number.isInteger(index)&&index>=0&&index<slotCount;}
  return {
   available:()=>available,
   list:()=>slots.map(clone),
   load:index=>validSlot(index)?clone(slots[index]):null,
   save(index,state,{played=false}={}){
    if(!validSlot(index)||!validSeason(state))return false;
    const lastPlayedAt=played?saveOpenedAt():state.lastPlayedAt??slots[index]?.lastPlayedAt;
    const previous=slots[index];
    slots[index]=clone({...state,lastPlayedAt});
    if(flush())return true;
    slots[index]=previous;return false;
   },
   move(from,to){
    if(!validSlot(from)||!validSlot(to)||from===to||!slots[from])return false;
    [slots[from],slots[to]]=[slots[to],slots[from]];
    if(flush())return true;
    [slots[from],slots[to]]=[slots[to],slots[from]];
    return false;
   },
   clear(index){
    if(!validSlot(index)||!slots[index])return false;
    const previous=slots[index];
    slots[index]=null;
    if(flush())return true;
    slots[index]=previous;
    return false;
   }
  };
 }
 return {create,key};
})();

const Franchise=FranchiseStore.create({
 getItem:key=>localStorage.getItem(key),
 setItem:(key,value)=>localStorage.setItem(key,value)
},{team:id=>franchiseLeague(id).team(id)},League.load());

const FranchiseMenu=(()=>{
 const screen=document.getElementById('front-office');
 const panel=document.getElementById('franchise-panel');
 const back=document.getElementById('franchise-back');
 const careerSettings=document.getElementById('career-settings');
 const artwork=document.getElementById('menu-art');
 const picks=[0,1],exhibitionLeagues=[League,League],exhibitionPicks=[new Map(),new Map()];
 let exhibitionSide=0,exhibitionPage=0;
 const exhibitionLeagueTabs=side=>'<nav class="league-pick exhibition-leagues" data-exhibition-side="'+side+'" aria-label="'+(side?'Opponent':'Your team')+' league">'+collegeDivisionButtons('data-exhibition-league',exhibitionLeagues[side].division??'pro')+'</nav>';
 const selectedExhibitionTeam=side=>exhibitionTeams(side)[picks[side]];
 const isOtherExhibitionTeam=(side,team)=>team.id===selectedExhibitionTeam(1-side).id;
 let slotMoveNotice='';
 function exhibitionTeams(side){
  const league=exhibitionLeagues[side];
  return league.college?collegeProgramList(league):league.teams;
 }
 const exhibitionChoices={weather:Object.entries(WEATHER_CHOICES),wind:Object.entries(WIND_CHOICES),difficulty:DIFFICULTIES.map(({name},index)=>[index,name])};
 const exhibitionLabels={weather:'Weather',wind:'Wind',difficulty:'Difficulty'};
 let exhibitionOptions={weather:'auto',wind:'auto',difficulty:matchSettings.difficulty};

 function exhibitionSetting(key){
  const label=exhibitionLabels[key];
  const value=exhibitionChoices[key].find(([value])=>value===exhibitionOptions[key])[1];
  return '<div class="exhibition-setting" role="group" aria-label="'+label+'">'+
   '<span>'+label+'</span><div><button type="button" class="quiet" data-exhibition-setting="'+key+'" data-step="-1" aria-label="Previous '+label.toLowerCase()+'">‹</button>'+
   '<output id="exhibition-'+key+'" aria-live="polite">'+value+'</output>'+
   '<button type="button" class="quiet" data-exhibition-setting="'+key+'" data-step="1" aria-label="Next '+label.toLowerCase()+'">›</button></div></div>';
 }

 let page='title',draft=null,clearSlot=null,programPage=0,settingsFrom='home';
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const logo=id=>franchiseLeague(id).badge(id);

 function chooseSaveDestination(career,from){
  const slots=career?careerSlots:Franchise.list();
  if(!slots[from])return;
  const choices=slots.flatMap((state,index)=>index===from?[]:[{
   value:index,label:(state?'Swap with Slot ':'Move to Slot ')+(index+1)+(state?' · '+(career?state.player[1]:franchiseLeagueForSave(state).full(state.club)):' · Empty')
  }]);
  GameMenus.choose('Move Slot '+(from+1),choices,to=>{
   const swap=Boolean(slots[to]);
   const moved=career?moveCareer(from,to):Franchise.move(from,to);
   const notice=moved?(swap?'Swapped with Slot ':'Moved to Slot ')+(to+1)+'.':'Browser storage is unavailable.';
   if(career)careerNotice=notice;else slotMoveNotice=notice;
   paint();
  });
 }

 function quickSave(){
  const entries=[
   ...Franchise.list().flatMap((state,slot)=>state?.coach?[{state,slot,career:false}]:[]),
   ...careerSlots.flatMap((state,slot)=>state?[{state,slot,career:true}]:[])
  ];
  if(entries.length===1)return entries[0];
  return entries.filter(({state})=>Number.isFinite(state.lastPlayedAt))
   .sort((a,b)=>b.state.lastPlayedAt-a.state.lastPlayedAt)[0];
 }

 function quickSaveCard(){
  const save=quickSave();
  if(!save)return '';
  const {state,slot,career}=save;
  const league=career?careerLeague(state):franchiseLeagueForSave(state),team=league.team(state.club);
  const mode=career?'Career':'Franchise',name=league.full(team.id);
  const progress=state.entry?(state.entry==='offers'?'College offers':'State Championship'):
   state.foundingDraft?'Expansion Draft':state.finished?'Offseason':inPostseason(state)?'Playoffs':'Game '+(state.week+1);
  const detail='Slot '+(slot+1)+' · Season '+(state.year||1)+' · '+progress;
  return '<button type="button" class="quick-resume" data-franchise="quick-resume" aria-label="'+
   escape('Continue '+mode+' with '+name+', '+detail)+'" style="'+teamMatchupColors(team)+'">'+
   league.badge(team.id)+'<span class="quick-resume-copy"><small>Continue '+mode+'</small><strong title="'+escape(name)+'">'+
   escape(name)+'</strong><span>'+escape(detail)+'</span></span><span class="quick-resume-arrow" aria-hidden="true">›</span></button>';
 }

 function paint(){
  screen.dataset.page=page;
  applyTeamTheme(page==='career'&&playerCareer?careerLeague(playerCareer).team(playerCareer.club):null);
  screen.setAttribute('aria-label',page==='title'?'Lacrosse Legends title screen':'Main menu');
  document.getElementById('season-label').textContent=page==='home'?'MAIN MENU':['career','career-slots'].includes(page)?'PLAYER CAREER':['exhibition','exhibition-teams'].includes(page)?'EXHIBITION':(['settings','jerseys','club-ratings'].includes(page))?'SETTINGS':'FRANCHISE';
  back.hidden=page==='home'||page==='title';
  careerSettings.hidden=page!=='career'&&page!=='career-slots';
  back.textContent=page==='settings'&&settingsFrom==='exhibition'?'Exhibition':
   page==='settings'&&settingsFrom==='career'?'Career':page==='settings'&&settingsFrom==='career-slots'?'Career saves':
   page==='career'?'Career saves':page==='exhibition-teams'?'Exhibition':['slots','exhibition','settings','career-slots'].includes(page)?'Main menu':page==='team'?'Coach setup':['jerseys','club-ratings'].includes(page)?'Settings':'Save slots';
  const warning=Franchise.available()?'':'<p class="franchise-warning">This browser blocked saving. New progress will only last while this game is open.</p>';
  if(page==='title'){
   panel.innerHTML='<h1 class="title-wordmark">Lacrosse <span>Legends</span></h1><button type="button" class="title-start" data-franchise="start"><span>Tap to Start</span></button><button class="quiet title-audio" type="button" data-franchise="title-audio">'+StadiumAudio.titleAudioLabel()+'</button>';
  }else if(page==='home'){
   panel.innerHTML='<div class="front-heading"><h1>Lacrosse <span>Legends</span></h1></div>'+quickSaveCard()+'<div class="front-actions"><button class="primary franchise-launch" data-franchise="slots">Franchise</button><button class="primary" data-franchise="career">Career</button><button class="primary" data-franchise="exhibition">Exhibition Game</button><button class="primary shootaround-launch" type="button" data-franchise="shootaround">Shootaround</button><div class="home-secondary"><button class="quiet" type="button" data-app-fullscreen>Full screen</button>'+StadiumAudio.buttonMarkup()+'<button class="quiet" type="button" data-franchise="soundtrack-credits">Music Credits</button></div></div>';
  }else if(page==='career-slots'){
   panel.innerHTML=careerSlotsMarkup();
   panel.querySelectorAll('[data-career-save]').forEach(card=>{
    const id=card.dataset.careerSave,team=CAREER_HIGH_SCHOOL.team(id)??franchiseLeague(id).team(id);
    applyTeamTheme(team,card);
   });
  }else if(page==='career'){
   panel.innerHTML=renderCareerMenu();
   paintCareerPortraits(panel);
  }else if(page==='settings'){
   panel.innerHTML=matchSettingsMarkup();
  }else if(page==='club-ratings'){
   panel.innerHTML=clubRatingsMarkup();
  }else if(page==='jerseys'){
   panel.innerHTML=renderJerseyEditor();paintJerseyPreview(panel);
  }else if(page==='exhibition'){
   const cards=picks.map((idx,i)=>{
    const league=exhibitionLeagues[i],team=selectedExhibitionTeam(i);
    return '<section class="match-pick"><header><b>'+(i?'Opponent':'Your team')+'</b>'+exhibitionLeagueTabs(i)+'</header>'+
     '<div class="exhibition-club"><div class="exhibition-crest"><button aria-label="Previous '+(i?'opponent':'team')+'" data-franchise="cycle" data-side="'+i+'" data-step="-1">‹</button>'+league.badge(team.id)+'<button aria-label="Next '+(i?'opponent':'team')+'" data-franchise="cycle" data-side="'+i+'" data-step="1">›</button></div>'+
     '<div class="exhibition-club-info"><span>'+collegeRankBadge(league,null,team.id)+escape(team.city)+'</span><strong>'+escape(team.name)+'</strong><small>'+sharedTeamRating(team.id,league)+' Team OVR</small></div></div>'+
     '<div class="exhibition-card-footer"><small title="'+escape(sharedClubCoachName(team.id))+'">'+escape(sharedClubCoachName(team.id))+' · '+clubCoachBaseline(team.id,league)+' Coach OVR</small><button class="quiet exhibition-team-select" data-franchise="exhibition-teams" data-side="'+i+'">Choose team</button></div></section>';
   });
   panel.innerHTML='<div class="exhibition-heading"><h1>Exhibition Game</h1></div><div class="versus">'+cards.join('<b>VS</b>')+'</div><div class="exhibition-options" aria-label="Match settings">'+Object.keys(exhibitionChoices).map(exhibitionSetting).join('')+'</div><div class="exhibition-actions"><button class="quiet" data-franchise="settings" data-settings-from="exhibition">Settings</button><button class="primary" data-franchise="play-now">Play game</button></div>';
  }else if(page==='exhibition-teams'){
   const league=exhibitionLeagues[exhibitionSide],teams=exhibitionTeams(exhibitionSide);
   const cards=teams.slice(exhibitionPage*PROGRAMS_PER_PAGE,(exhibitionPage+1)*PROGRAMS_PER_PAGE).map((team,i)=>{
    const index=exhibitionPage*PROGRAMS_PER_PAGE+i;
    return '<button type="button" data-franchise="exhibition-pick" data-team-index="'+index+'" aria-pressed="'+(index===picks[exhibitionSide])+'"'+
     (isOtherExhibitionTeam(exhibitionSide,team)?' disabled':'')+'>'+league.badge(team.id)+'<span>'+collegeRankBadge(league,null,team.id)+escape(team.city)+'<small>'+escape(team.name)+'</small></span></button>';
   }).join('');
   const pageCount=Math.ceil(teams.length/PROGRAMS_PER_PAGE);
   const blanks=Array.from({length:PROGRAMS_PER_PAGE-Math.min(PROGRAMS_PER_PAGE,teams.length-exhibitionPage*PROGRAMS_PER_PAGE)},()=>'<div class="exhibition-team-blank" aria-hidden="true"></div>').join('');
   panel.innerHTML='<div class="exhibition-heading"><h1>Choose '+(exhibitionSide?'opponent':'your team')+'</h1>'+exhibitionLeagueTabs(exhibitionSide)+'</div>'+
    '<div class="team-pick franchise-teams exhibition-team-grid">'+cards+blanks+'</div><div class="lobby-pager exhibition-pager">'+
    '<button class="quiet" type="button" data-franchise="exhibition-page" data-step="-1"'+(!exhibitionPage?' disabled':'')+'>Previous</button>'+
    '<span aria-live="polite">'+(exhibitionPage+1)+' / '+pageCount+'</span>'+
    '<button class="quiet" type="button" data-franchise="exhibition-page" data-step="1"'+(exhibitionPage+1===pageCount?' disabled':'')+'>Next</button></div>';
  }else if(page==='slots'){
   const slots=Franchise.list();
   panel.innerHTML=SaveTransfer.heading(false,slots)+'<div class="slot-list">'+slots.map((state,index)=>{
    const slot='Slot '+(index+1);
    if(!state)return '<article class="save-card"><div class="save-info"><p class="kicker">'+slot+'</p><h2>Empty</h2></div><button class="primary" data-franchise="pick" data-slot="'+index+'" aria-label="New franchise in '+slot+'">New franchise</button></article>';
    const id=state.club,league=franchiseLeagueForSave(state),conf=league.team(id).conference;
    const record=league.standings(state,conf).find(team=>team.id===id);
    const progress=state.finished?'Season complete':inPostseason(state)?'Playoffs':'Game '+(state.week+1)+' / '+regularSeasonLength(state);
    return '<article class="save-card">'+logo(id)+'<div class="save-info"><p class="kicker">'+slot+'</p><h2>'+escape(league.full(id))+'</h2><p>'+escape(state.coach||'Coach')+' · '+(league.division?league.divisionLabel+' · ':'')+progress+' · '+record.w+'–'+record.l+'</p></div><div class="save-actions"><button class="primary" data-franchise="pick" data-slot="'+index+'" aria-label="Continue '+slot+'">Continue</button><button class="quiet slot-clear" data-franchise="franchise-move" data-slot="'+index+'" aria-label="Move '+slot+'">Move</button><button class="quiet slot-clear" data-franchise="confirm" data-slot="'+index+'" aria-label="Clear '+slot+'">Clear</button></div></article>';
   }).join('')+'</div>'+warning+(slotMoveNotice?'<p class="roster-note" role="status">'+escape(slotMoveNotice)+'</p>':'');
   panel.querySelectorAll('.save-card').forEach((card,index)=>{
    const state=slots[index];
    if(state)applyTeamTheme(franchiseLeagueForSave(state).team(state.club),card);
   });
  }else if(page==='coach'){
   panel.innerHTML='<div class="front-heading"><p class="kicker">SLOT '+(draft.slot+1)+'</p><h1>Create a coach</h1></div><form id="coach-form" novalidate><div class="coach-creator">'+coachPortraitMarkup()+coachAppearanceInputs(draft.appearance)+'</div><div class="coach-name-field"><label for="coach-name">Coach name</label><input id="coach-name" name="coach" type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Your name" value="'+escape(draft.coach)+'" required></div><p id="coach-error" class="franchise-warning" role="alert" hidden>Enter a coach name to continue.</p><div class="coach-create-actions"><button type="button" class="quiet" data-franchise="random-coach">Random Coach</button><button type="submit" class="primary">'+(draft.existing?'Continue franchise':'Choose a team')+'</button></div></form>'+warning;
   paintCoachPortrait(panel.querySelector('.coach-portrait'),draft.appearance);
  }else if(page==='team'){
   const league=collegeDivisionLeague(draft.college)??proLeague(draft.expansion);
   const founding=draft.teamMode==='expansion',adding=draft.teamMode==='add-clubs';
   const needsDraft=founding||!draft.college&&Boolean(expansionTeam(draft.club));
   const teams=founding||adding?EXPANSION_TEAMS:draft.college?collegeProgramList(league):league.teams;
   const setup=draft.college?'<p class="roster-note">'+league.divisionLabel+' · '+teams.length+' playable programs · 2025–26 roster data</p>':
    '<nav class="league-pick franchise-modes" aria-label="Franchise setup">'+
    '<button type="button" class="quiet" data-franchise="takeover" aria-pressed="'+(!founding&&!adding)+'">Take Over</button>'+
    '<button type="button" class="quiet" data-franchise="expansion-team" aria-pressed="'+founding+'">Expansion Team</button>'+
    '<button type="button" class="quiet" data-franchise="add-clubs" aria-pressed="'+adding+'">Add Clubs'+(draft.expansion.length?' ('+draft.expansion.length+')':'')+'</button></nav>';
   const label=founding?'Found an expansion team':adding?'Add expansion clubs':'Take over a team';
   const pageTeams=teams.slice(programPage*PROGRAMS_PER_PAGE,(programPage+1)*PROGRAMS_PER_PAGE);
   const clubCards=pageTeams.map(team=>
    '<button type="button" data-franchise="'+(adding?'expansion':'team')+'" data-team="'+team.id+'" aria-pressed="'+(adding?draft.expansion.includes(team.id):draft.club===team.id)+
    '" title="'+escape(team.city+' '+team.name)+'">'+logo(team.id)+
    '<span class="franchise-team-label"><span>'+escape(team.city)+'</span><small>'+escape(team.name)+(founding||adding?' · '+team.conference:'')+
    '</small></span>'+collegeRankBadge(league,null,team.id)+'</button>').join('');
   const blanks='<span class="franchise-team-blank" aria-hidden="true"></span>'.repeat(PROGRAMS_PER_PAGE-pageTeams.length);
   const extra=founding||adding?randomExpansionButtons(adding?teams.filter(team=>!draft.expansion.includes(team.id)):teams,'data-franchise-expansion-random'):
    draft.club?clubStyleMarkup(draft.club):'';
   const action=adding?'<button class="primary take-over" data-franchise="takeover">Done</button>':
    '<button class="primary take-over" data-franchise="create"'+(draft.club?'':' disabled')+'>'+(needsDraft?'Start Expansion Draft':'Take over team')+'</button>';
   panel.innerHTML='<div class="front-heading"><p class="kicker">SLOT '+(draft.slot+1)+' · '+escape(draft.coach)+'</p><h1>'+label+'</h1></div><div class="franchise-team-options"><div class="league-pick" aria-label="Franchise league">'+collegeDivisionButtons('data-franchise',draft.college||'pro')+'</div><div class="franchise-team-mode-slot">'+setup+'</div></div><div class="team-pick franchise-teams franchise-setup-grid">'+clubCards+blanks+
    '</div><div class="franchise-team-style">'+extra+'</div><div class="franchise-team-footer">'+
    programPager(programPage,teams.length,'data-franchise="program-page" data-step',PROGRAMS_PER_PAGE,{always:true})+action+'</div>'+warning;
  }else{
   const state=Franchise.load(clearSlot);
   if(!state){page='slots';paint();return;}
   panel.innerHTML='<div class="front-heading"><p class="kicker">SLOT '+(clearSlot+1)+'</p><h1>Clear this slot?</h1></div><p class="confirm-copy">This deletes '+escape(state.coach||'Coach')+'’s '+escape(franchiseLeagueForSave(state).full(state.club))+' franchise from this browser.</p><div class="confirm-actions"><button class="quiet" data-franchise="slots">Keep franchise</button><button class="primary" data-franchise="clear">Clear slot</button></div><p class="franchise-warning" id="clear-error" role="alert" hidden>The slot could not be cleared.</p>';
  }
 }
 function show(next='home'){
  page=next;
  if(next==='home'||next==='slots'){draft=null;clearSlot=null;}
  screen.hidden=false;
  document.getElementById('office').hidden=true;
  document.getElementById('lobby-help').hidden=true;
  document.getElementById('return-menu').hidden=true;
  document.getElementById('franchise-inbox').hidden=true;
  paint();
  paintArt();
 }

 careerSettings.onclick=()=>{
  settingsFrom=page;
  show('settings');
  GameMenus.focus(panel.querySelector('#match-difficulty'));
 };
 back.onclick=()=>{
  if(page==='jerseys'||page==='club-ratings'){show('settings');return;}
  if(page==='settings'){show(settingsFrom);if(!careerSettings.hidden)GameMenus.focus(careerSettings);return;}
  if(page==='exhibition-teams'){show('exhibition');return;}
  if(page==='career'){show('career-slots');return;}
  if(['slots','exhibition','career-slots'].includes(page)){show('home');return;}
  if(page==='team'){page='coach';paint();return;}
  show('slots');
 };
 for(const type of ['input','change'])panel.addEventListener(type,event=>{
  if(page==='jerseys'&&handleJerseySetting(event,panel,paint))return;
  if(page==='career'&&event.type==='change'&&['career-schedule-team','career-history-schedule-team'].includes(event.target.id)){
   const {id,value}=event.target;
   if(id==='career-schedule-team'){careerScheduleTeam=value;careerLeaguePage=0;}
   else {careerHistoryScheduleTeam=value;careerHistoryPage=0;}
   paint();GameMenus.focus(panel.querySelector('#'+id));return;
  }
  if(page==='career'&&event.target.id==='career-history-season'&&event.type==='change'){
   careerHistoryIndex=Number(event.target.value);careerHistoryPage=0;careerHistoryConference='';paint();
   GameMenus.focus(panel.querySelector('#career-history-season'));return;
  }
  if(page==='career'&&event.target.id==='career-stat-year'&&event.type==='change'){
   careerStatYear=Number(event.target.value);paint();GameMenus.focus(panel.querySelector('#career-stat-year'));return;
  }
  if(page==='club-ratings'&&event.type==='change'&&event.target.hasAttribute('data-club-rating-team')){
   openClubRatings(event.target.value);paint();GameMenus.focus(panel.querySelector('#club-rating-team'));return;
  }
  if(page==='career'&&event.type==='change'&&['career-conference','career-history-conference'].includes(event.target.id)){
   if(event.target.id==='career-conference'){careerStandingsConference=event.target.value;careerLeaguePage=0;}
   else {careerHistoryConference=event.target.value;careerHistoryPage=0;}
   const id=event.target.id;paint();GameMenus.focus(panel.querySelector('#'+id));return;
  }
  if(event.target.dataset.matchSetting)saveMatchSetting(event.target);
  const look=event.target.dataset.coachLook;
  if(page==='career'&&event.type==='change'&&look&&event.target.form?.matches('#career-create,#career-edit')){
   paintCareerPortraits(event.target.form);return;
  }
  if(page==='coach'&&draft&&Object.hasOwn(coachLooks,look)){
   draft.appearance=coachAppearance({...draft.appearance,[look]:Number(event.target.value)});
   paintCoachPortrait(panel.querySelector('.coach-portrait'),draft.appearance);
  }
 });
 panel.addEventListener('input',event=>{
  if(page==='career'&&event.target.name==='number'&&event.target.form?.id==='career-edit')paintCareerPortraits(event.target.form);
 });
 panel.addEventListener('submit',event=>{
  if(page==='club-ratings'&&event.target.matches('[data-club-ratings-form]')){
   event.preventDefault();
   const message=saveClubRatings(event.target,event.submitter?.value==='reset');
   paint();panel.querySelector('[role="status"]').textContent=message;
   return;
  }
  if(event.target.id==='career-edit'){
   event.preventDefault();
   const error=updateCareerPlayer(event.target);
   if(error){panel.querySelector('#career-edit-error').textContent=error;return;}
   paint();return;
  }
  if(event.target.id==='career-create'){
   event.preventDefault();
   const error=beginPlayerCareer(event.target);
   if(error){panel.querySelector('#career-create-error').textContent=error;return;}
   paint();return;
  }
  if(event.target.id!=='coach-form'||!draft)return;
  event.preventDefault();
  const input=document.getElementById('coach-name');
  const name=input.value.trim().replace(/\s+/g,' ');
  if(!name){document.getElementById('coach-error').hidden=false;input.focus();return;}
  draft.coach=name;
  if(draft.existing){
   const existing=Franchise.load(draft.slot);
   if(!existing){show('slots');return;}
   existing.coach=name;
   existing.coachAppearance=draft.appearance;
   Franchise.save(draft.slot,existing);
   enterFranchise(draft.slot);
   return;
  }
  page='team';paint();
 });
 panel.addEventListener('click',event=>{
  const transfer=event.target.closest('[data-transfer]');
  if(transfer&&(page==='slots'||page==='career-slots')){
   const target=page,career=page==='career-slots';
   const current=()=>page===target&&!screen.hidden;
   SaveTransfer.run(transfer.dataset.transfer,career,message=>{
    if(!current())return;
    if(career)careerNotice=message;else slotMoveNotice=message;
    paint();
    panel.querySelector('[role="status"]')?.scrollIntoView({block:'nearest'});
   },current);
   return;
  }
  if(page==='jerseys'&&handleJerseySetting(event,panel,paint))return;
  const rankingAction=event.target.closest('button[data-college-ranks]');
  if(page==='career'&&rankingAction&&careerLeague(playerCareer)?.division){
   adjustCollegeRankView(rankingAction,playerCareer);paint();return;
  }
  const prep=event.target.closest('button[data-prep-action]');
  if(page==='career'&&prep){
   if(handleCareerPreparation(prep,()=>{screen.hidden=back.hidden=true;},paint))return;
   paint();
   GameMenus.focus(panel.querySelector(careerTab==='press'?(panel.querySelector('#press-response')?'#press-response':'#press-question'):careerTab==='preparation'?'[data-prep-action="back"]':'[data-prep-action="preparation"]'));
   return;
  }
  const rehab=event.target.closest('button[data-career-rehab-page]');
  if(page==='career'&&rehab){
   careerRehabPage+=Number(rehab.dataset.careerRehabPage);
   paint();
   GameMenus.focus(panel.querySelector('[data-career-rehab-page]:not(:disabled)'));
   return;
  }
  const offerDivision=event.target.closest('button[data-career-offer-division]');
  if(page==='career'&&offerDivision){
   careerOfferDivision=offerDivision.dataset.careerOfferDivision;careerOfferPage=0;
   paint();GameMenus.focus(panel.querySelector('[data-career-offer-division][aria-pressed="true"]'));return;
  }
  const offers=event.target.closest('button[data-career-offer-page]');
  if(page==='career'&&offers){
   careerOfferPage+=Number(offers.dataset.careerOfferPage);
   paint();
   GameMenus.focus(panel.querySelector('[data-career-offer-page]:not(:disabled)'));
   return;
  }
  const honors=event.target.closest('button[data-career-college-record],button[data-career-college-honors]');
  if(page==='career'&&careerTab==='stats'&&honors){
   careerCollegeAwardsPage=honors.dataset.careerCollegeRecord==='stats'?null:
    honors.dataset.careerCollegeRecord==='awards'?0:careerCollegeAwardsPage+Number(honors.dataset.careerCollegeHonors);
   paint();GameMenus.focus(panel.querySelector('[data-career-college-record][aria-pressed="true"]'));return;
  }
  const level=event.target.closest('button[data-career-stat-level]');
  if(page==='career'&&careerTab==='stats'&&level&&Object.hasOwn(CAREER_STAT_LEVELS,level.dataset.careerStatLevel)){
   careerStatLevel=level.dataset.careerStatLevel;careerStatYear=null;careerCollegeAwardsPage=null;paint();
   GameMenus.focus(panel.querySelector('[data-career-stat-level][aria-pressed=true]'));return;
  }
  const seasonStep=event.target.closest('button[data-career-stat-step]');
  if(page==='career'&&careerTab==='stats'&&seasonStep){
   const entries=careerSeasonStatEntries(playerCareer,careerStatLevel);
   const index=Math.max(0,entries.findIndex(entry=>entry.year===careerStatYear));
   const step=Number(seasonStep.dataset.careerStatStep);
   const target=entries[index+step];
   if(target){
    careerStatYear=target.year;paint();
    GameMenus.focus(panel.querySelector('[data-career-stat-step="'+step+'"]:not(:disabled)')??panel.querySelector('#career-stat-year'));
   }
   return;
  }
  const seasonStats=event.target.closest('button[data-career-season-stats]');
  if(page==='career'&&careerTab==='history'&&seasonStats){
   careerStatLevel=seasonStats.dataset.statLevel;
   careerStatYear=Number(seasonStats.dataset.careerSeasonStats);
   careerCollegeAwardsPage=null;careerTab='stats';paint();
   GameMenus.focus(panel.querySelector('#career-stat-year'));return;
  }
  const roleButton=event.target.closest('button[data-career-role]');
  if(page==='career'&&careerTab==='coach'&&playerCareer&&roleButton){
   careerNotice=requestCareerRole(playerCareer,roleButton.dataset.careerRole);
   paint();
   GameMenus.focus(panel.querySelector('[data-career-role="'+roleButton.dataset.careerRole+'"]:not(:disabled)')??panel.querySelector('#career-coach-title'));
   return;
  }
  const rivalryRecord=event.target.closest('button[data-rivalry-record]');
  if(page==='career'&&careerTab==='rivalries'&&rivalryRecord){
   editRivalryPlayoffRecord(playerCareer,careerLeague(playerCareer),rivalryRecord.dataset.rivalryRecord,saveCareer,paint);
   return;
  }
  const rivalryPager=event.target.closest('button[data-rivalry-page]');
  if(page==='career'&&careerTab==='rivalries'&&rivalryPager){rivalryPage+=Number(rivalryPager.dataset.rivalryPage);paint();return;}
  const hubButton=event.target.closest('button');
  if(page==='career'&&careerTab==='stories'&&hubButton?.dataset.storyFilter){
   filterStories(playerCareer,hubButton.dataset.storyFilter);paint();
   GameMenus.focus(panel.querySelector('[data-story-filter][aria-pressed=true]'));return;
  }
  if(page==='career'&&careerTab==='stories'&&hubButton?.dataset.storyStep){
   storiesPages.set(playerCareer,(storiesPages.get(playerCareer)??0)+Number(hubButton.dataset.storyStep));paint();
   GameMenus.focus(panel.querySelector('[data-story-step="'+hubButton.dataset.storyStep+'"]:not(:disabled),[data-story-step]:not(:disabled)'));return;
  }
  if(page==='career'&&hubButton?.dataset.ncaaBracket){
   const bracketState=careerTab==='history'?careerHistoryBracketState:playerCareer;
   if(bracketState?.collegeCalendar){adjustCollegeBracket(hubButton,bracketState);paint();return;}
  }
  if(page==='career'&&hubButton&&handleCareerHub(hubButton)){
   paint();
   if(hubButton.dataset.careerStandingsDivision)GameMenus.focus(panel.querySelector('[data-career-standings-division][aria-pressed=true]'));
   return;
  }
  const careerButton=event.target.closest('button[data-career-tab],button[data-career-upgrade],button[data-career-build]');
  if(page==='career'&&careerButton){
   if(careerButton.dataset.careerTab){
    careerTab=careerButton.dataset.careerTab;careerNotice='';
    if(careerButton.hasAttribute('data-open-rankings')){careerLeagueView='rankings';careerLeaguePage=0;}
    if(careerTab==='portal')resetCareerOffers();
    if(careerTab==='chemistry')careerChemistryPage=0;
    if(careerTab==='rivalries')rivalryPage=0;
   }
   if(careerButton.dataset.careerUpgrade)buyCareerUpgrade(careerButton.dataset.careerUpgrade);
   if(careerButton.dataset.careerBuild)selectCareerBuild(careerButton.dataset.careerBuild);
   paint();
   if(careerTab==='coach')GameMenus.focus(panel.querySelector('#career-coach-title'));
   return;
  }
  const leagueButton=event.target.closest('button[data-exhibition-league]');
  if((page==='exhibition'||page==='exhibition-teams')&&leagueButton){
   const side=Number(leagueButton.closest('[data-exhibition-side]').dataset.exhibitionSide);
   exhibitionPicks[side].set(exhibitionLeagues[side],picks[side]);
   const league=collegeDivisionLeague(leagueButton.dataset.exhibitionLeague)??League;
   exhibitionLeagues[side]=league;
   const teams=exhibitionTeams(side),index=exhibitionPicks[side].get(league)??side;
   picks[side]=isOtherExhibitionTeam(side,teams[index])?teams.findIndex(team=>!isOtherExhibitionTeam(side,team)):index;
   exhibitionPage=Math.floor(picks[exhibitionSide]/PROGRAMS_PER_PAGE);
   paint();GameMenus.focus(panel.querySelector('[data-exhibition-side="'+side+'"] [aria-pressed="true"]'));return;
  }
  const setting=event.target.closest('button[data-exhibition-setting]');
  if(page==='exhibition'&&setting){
   const key=setting.dataset.exhibitionSetting,choices=exhibitionChoices[key];
   const index=choices.findIndex(([value])=>value===exhibitionOptions[key]);
   const [value,label]=choices[(index+Number(setting.dataset.step)+choices.length)%choices.length];
   exhibitionOptions[key]=value;
   panel.querySelector('#exhibition-'+key).textContent=label;
   return;
  }
  const button=event.target.closest('button[data-franchise],button[data-franchise-expansion-random]');
  if(!button)return;
  const action=button.dataset.franchise;
  const slot=Number(button.dataset.slot);
  if(action==='start'&&page==='title'){
   show('home');
   GameMenus.focus(panel.querySelector('.franchise-launch'));
   return;
  }
  if(action==='title-audio'&&page==='title'){StadiumAudio.titleAudio();return;}
  if(action==='quick-resume'&&page==='home'){
   const save=quickSave();
   if(save?.career){if(selectCareer(save.slot))show('career');}
   else if(save)enterFranchise(save.slot);
   return;
  }
  if(action==='soundtrack-credits'&&page==='home'){showSoundtrackCredits();return;}
  if(action==='audio'){
   StadiumAudio.toggle();
   paint();
   panel.querySelector('[data-franchise="audio"]').focus({preventScroll:true});
   return;
  }
  if(action==='random-coach'&&page==='coach'&&draft){
   const coach=randomCoach(panel.querySelector('#coach-name').value.trim(),draft.appearance);
   draft.coach=coach.name;
   draft.appearance=coach.appearance;
   paint();
   panel.querySelector('[data-franchise="random-coach"]').focus({preventScroll:true});
   return;
  }
  if(action==='career'&&page==='home'){careerNotice='';show('career-slots');return;}
  if(page==='career-slots'&&action==='career-slot'&&selectCareer(slot)){show('career');return;}
  if(page==='career-slots'&&action==='career-clear'){
   clearCareer(slot).then(()=>{if(page==='career-slots')paint();});return;
  }
  if(action==='career-showcase'&&page==='career'){
   launchCareerShowcase(()=>{screen.hidden=back.hidden=true;});return;
  }
  if(action==='career-commit'&&page==='career'){
   if(acceptCareerOffer(button.dataset.team))paint();
   return;
  }
  if(action==='career-transfer'&&page==='career'&&careerTab==='portal'){
   if(advancePlayerCareer('transfer',button.dataset.team))paint();
   return;
  }
  if(action==='career-play'){
   startCareerMatch(()=>{screen.hidden=back.hidden=true;});return;
  }
  if(action==='career-sim-recovery'){
   if(simulateCareerRecovery()){
    paint();
    GameMenus.focus(panel.querySelector('.career-content .matchup-header button'));
   }
   return;
  }
  if(action==='career-advance'&&page==='career'){
   if(button.dataset.path!=='pro'){if(advancePlayerCareer(button.dataset.path))paint();return;}
   const declaring=playerCareer;
   if(!declaring?.finished||!careerLeague(declaring)?.division)return;
   const {overall,rookieOverall}=careerDraftProjection(declaring);
   GameMenus.ask('Declaring ends your college career and starts your rookie pro season.','Declare',{title:'Declare for the Pro Draft',
    details:[['College OVR',String(overall)],['Rookie OVR',String(rookieOverall)]]}).then(accepted=>{
    if(accepted&&page==='career'&&playerCareer===declaring&&advancePlayerCareer('pro'))paint();
   });
   return;
  }
  if(action==='jerseys'){openJerseyEditor(settingsFrom==='career'?playerCareer?.club:undefined);show('jerseys');return;}
  if(action==='settings'){if(button.dataset.settingsFrom)settingsFrom=button.dataset.settingsFrom;show('settings');return;}
  if(action==='club-ratings'){
   const club=settingsFrom==='career'&&!playerCareer?.entry?playerCareer?.club:null;
   openClubRatings(club??League.teams[picks[0]].id);show('club-ratings');return;
  }
  if(action==='exhibition'){
   exhibitionOptions={weather:'auto',wind:'auto',difficulty:matchSettings.difficulty};
   show('exhibition');return;
  }
  if(action==='exhibition-teams'&&page==='exhibition'){
   exhibitionSide=Number(button.dataset.side);exhibitionPage=Math.floor(picks[exhibitionSide]/PROGRAMS_PER_PAGE);
   show('exhibition-teams');return;
  }
  if(page==='exhibition-teams'&&action==='exhibition-page'){
   const pages=Math.ceil(exhibitionTeams(exhibitionSide).length/PROGRAMS_PER_PAGE);
   exhibitionPage=(exhibitionPage+Number(button.dataset.step)+pages)%pages;paint();return;
  }
  if(page==='exhibition-teams'&&action==='exhibition-pick'){
   const index=Number(button.dataset.teamIndex);
   const team=exhibitionTeams(exhibitionSide)[index];
   if(team&&!isOtherExhibitionTeam(exhibitionSide,team))picks[exhibitionSide]=index;
   show('exhibition');return;
  }
  if(action==='cycle'){
   const side=Number(button.dataset.side),teams=exhibitionTeams(side),n=teams.length;
   do{picks[side]=(picks[side]+Number(button.dataset.step)+n)%n;}while(isOtherExhibitionTeam(side,teams[picks[side]]));
   paint();return;
  }
  if(action==='shootaround'){
   screen.hidden=back.hidden=true;
   startShootaround();return;
  }
  if(action==='play-now'){
   exhibition(selectedExhibitionTeam(0).id,selectedExhibitionTeam(1).id,()=>{screen.hidden=back.hidden=true;},{...exhibitionOptions});
   return;
  }
  if(action==='slots'){slotMoveNotice='';show('slots');return;}
  if(page==='slots'&&action==='franchise-move'){chooseSaveDestination(false,slot);return;}
  if(page==='career-slots'&&action==='career-move'){chooseSaveDestination(true,slot);return;}
  if(action==='pick'){
   const existing=Franchise.load(slot);
   if(existing?.coach){enterFranchise(slot);return;}
   programPage=0;
   draft={slot,club:existing?.club??null,coach:'',appearance:coachAppearance(existing?.coachAppearance),existing:Boolean(existing),college:false,expansion:[],teamMode:'takeover'};
   page='coach';paint();return;
  }
  if(draft&&page==='team'&&(action==='pro'||collegeDivisionLeague(action))){
   draft.college=action==='pro'?null:action;draft.club=null;draft.teamMode='takeover';programPage=0;paint();return;
  }
  if(page==='team'&&draft&&button.dataset.franchiseExpansionRandom){
   const adding=draft.teamMode==='add-clubs';
   if(!adding&&draft.teamMode!=='expansion')return;
   const candidates=EXPANSION_TEAMS.filter(team=>adding?!draft.expansion.includes(team.id):team.id!==draft.club);
   const candidate=randomExpansionTeam(candidates,button.dataset.franchiseExpansionRandom);
   if(!candidate)return;
   if(adding)draft.expansion.push(candidate.id);
   else draft.club=candidate.id;
   programPage=Math.floor(EXPANSION_TEAMS.indexOf(candidate)/PROGRAMS_PER_PAGE);
   paint();return;
  }
  if(action==='program-page'&&draft){programPage+=Number(button.dataset.step);paint();return;}
  if(page==='team'&&draft&&!draft.college&&['takeover','expansion-team','add-clubs'].includes(action)){
   draft.teamMode=action==='expansion-team'?'expansion':action;
   draft.club=null;programPage=0;paint();return;
  }
  if(action==='expansion'&&draft?.teamMode==='add-clubs'&&expansionTeam(button.dataset.team)){
   const id=button.dataset.team;
   draft.expansion=draft.expansion.includes(id)?draft.expansion.filter(team=>team!==id):[...draft.expansion,id];
   paint();return;
  }
  if(action==='team'&&draft&&(draft.teamMode==='expansion'?expansionTeam(button.dataset.team):(collegeDivisionLeague(draft.college)??proLeague(draft.expansion)).team(button.dataset.team))){
   draft.club=button.dataset.team;
   for(const pick of panel.querySelectorAll('[data-franchise=team]'))pick.setAttribute('aria-pressed',String(pick.dataset.team===draft.club));
   const start=panel.querySelector('.take-over');
   start.disabled=false;
   start.textContent=!draft.college&&expansionTeam(draft.club)?'Start Expansion Draft':'Take over team';
   if(draft.teamMode!=='expansion')panel.querySelector('.franchise-team-style').innerHTML=clubStyleMarkup(draft.club);
   return;
  }
  if(action==='create'&&draft?.club&&draft.coach){
   if(Franchise.load(draft.slot)){show('slots');return;}
   const founding=!draft.college&&Boolean(expansionTeam(draft.club));
   const clubs=founding?[...new Set([...draft.expansion,draft.club])]:draft.expansion;
   const league=collegeDivisionLeague(draft.college)??proLeague(clubs);
   Franchise.save(draft.slot,{...league.getNew(draft.club),coach:draft.coach,coachAppearance:draft.appearance,year:1,namePool:2,
    collegeRosterYear:draft.college?COLLEGE_ROSTER_YEAR:undefined,...(founding?{foundingDraft:{picks:[]},personnel:{roster:[]}}:{})});
   enterFranchise(draft.slot);return;
  }
  if(action==='confirm'&&Franchise.load(slot)){clearSlot=slot;page='confirm';paint();return;}
  if(action==='clear'){
   if(Franchise.clear(clearSlot))show('slots');
   else document.getElementById('clear-error').hidden=false;
  }
 });
 function paintArt(){
  if(!screen.hidden&&(page==='title'||page==='home'))drawMenuScene(artwork,page);
 }
 for(const query of ['(max-height:350px)','(max-height:360px)','(max-height:420px)','(max-height:560px)',
  '(max-height:600px)','(max-width:360px)','(max-width:390px)'])matchMedia(query).addEventListener('change',()=>{
  if(page==='career'&&['history','league','chemistry'].includes(careerTab)&&!screen.hidden)paint();
 });
 return {show,paintArt};
})();
