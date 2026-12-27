'use strict';

const scoutScreens=new WeakMap();
function scoutingScreen(){
 let screen=scoutScreens.get(season);
 if(!screen){
  screen={list:'all',position:'',school:null,page:0,selected:null,detail:'overview'};
  scoutScreens.set(season,screen);
 }
 return screen;
}
function scoutingPagesSize(){
 if(matchMedia('(max-height:305px) and (orientation:landscape)').matches)return 3;
 if(matchMedia('(max-height:355px) and (orientation:landscape)').matches)return 4;
 if(matchMedia('(max-height:475px) and (orientation:landscape)').matches)return 5;
 if(matchMedia('(orientation:portrait) and (max-width:550px)').matches)return 7;
 return clamp(Math.floor(($('desk-frame').clientHeight-190)/26),3,8);
}
function scoutingEntries(screen,college){
 const board=college?collegeRecruitBoard():draftBoard();
 const targets=college?collegeRecruitingState().targets:collegeShortlist();
 const list=screen.list==='last'?season.collegeRecruitResults??[]:board.filter(entry=>screen.list!=='targets'||targets.includes(entry.id));
 return list.filter(entry=>(!screen.position||entry.position===screen.position)&&
  (college||!screen.school||entry.school===screen.school||entry.college===collegeTeam(screen.school)?.city));
}
function scoutButton(attribute,value,label,options={}){
 const {disabled=false,pressed,primary=false,title}=options;
 return '<button type="button" class="'+(primary?'primary':'quiet')+'" '+attribute+'="'+escapeRoster(value)+'"'+
  (pressed===undefined?'':' aria-pressed="'+pressed+'"')+(disabled?' disabled':'')+(title?' title="'+escapeRoster(title)+'"':'')+'>'+escapeRoster(label)+'</button>';
}
function prospectPortrait(prospect,college){
 const leagueTeam=college?L.team(season.club):
  collegeTeam(prospect.school)??College.teams.find(team=>team.city===prospect.college);
 const row=prospect.row??rookieRow(prospect);
 return playerPortrait(row,leagueTeam?.id,playerTone(row),leagueTeam);
}
function prospectDetailHeader(prospect,college){
 const info=college?(prospect.merit?prospect.merit+'-star recruit · '+prospect.hometown:prospect.hometown):prospect.college;
 return '<header class="prospect-player"><img src="'+prospectPortrait(prospect,college)+'" alt=""><div>'+
  '<span>'+escapeRoster(prospect.position)+'</span><h3>'+escapeRoster(prospect.name)+'</h3>'+
  '<small>'+escapeRoster(info??'')+'</small></div></header>';
}
function collegeRecruitDetail(prospect,last){
 if(last)return '<p class="prospect-empty">Signed with '+escapeRoster(L.full(prospect.school))+' · '+prospect.ovr+' OVR</p>';
 const state=collegeRecruitingState(),target=state.targets.includes(prospect.id),offer=state.offers.includes(prospect.id);
 const available=recruitingRules().hours-recruitHours();
 const used=recruitHours(prospect),race=recruitRace(prospect);
 const bar=clamp(Math.round(race.yours/Math.max(1,race.target)*78),0,100);
 const actions=RECRUIT_ACTIONS.map(action=>scoutButton('data-recruit-action',action.id,action.label+' · '+action.hours+'h',{
  disabled:!target||action.hours>available||action.hours+used>RECRUIT_WEEK_CAP||action.id==='visit'&&state.allocations[prospect.id]?.visit
 })).join('');
 return '<div class="recruit-race"><div><b>'+race.yours+' interest</b><span>'+
  (race.leading?'You lead':race.rival?'Leader '+escapeRoster(L.team(race.rival.club).city)+' · '+race.rival.score:'Open recruitment')+
  '</span></div><meter min="0" max="100" value="'+bar+'" aria-label="Progress toward the leading school"></meter></div>'+
  '<div class="prospect-actions">'+scoutButton('data-scout-target',prospect.id,target?'Remove target':'Add target',{
   disabled:offer||!target&&state.targets.length>=RECRUIT_TARGET_LIMIT
  })+scoutButton('data-recruit-offer',prospect.id,offer?'Withdraw offer':'Offer roster spot',{
   disabled:!target||!offer&&state.offers.length>=recruitSpotLimit(),pressed:offer
  })+'</div><section class="recruit-contact" aria-label="Recruiting actions"><div><b>Weekly contact</b><small>'+
   used+' / '+RECRUIT_WEEK_CAP+'h</small></div><div class="prospect-actions">'+actions+'</div></section>';
}
function scoutingStatsMarkup(prospect){
 const records=prospectCollegeRecords(prospect);
 if(!records.length)return '<p class="prospect-empty">No college stats are available for this prospect.</p>';
 const stats=[['games','GP'],['goals','G'],['assists','A'],['shots','SH'],['balls','GB'],['caused','CTO'],['saves','SV'],['wins','FOW']];
 return '<div class="scout-stat-groups">'+records.map(({label,stats:line})=>'<section><h4>'+escapeRoster(label)+'</h4><dl>'+
  stats.map(([key,name])=>'<div><dt>'+name+'</dt><dd>'+(playerStatValue(line,key)??'—')+'</dd></div>').join('')+'</dl></section>').join('')+'</div>';
}
function proProspectDetail(prospect,detail){
 const report=proScoutReport(prospect),categories=proScoutCategories(prospect),complete=proScoutComplete(prospect);
 const targets=collegeShortlist();
 const tabs=scoutButton('data-scout-detail','overview','Overview',{pressed:detail==='overview'})+
  scoutButton('data-scout-detail','stats','College Stats',{pressed:detail==='stats'})+
  scoutButton('data-scout-detail','report','Report '+report.length+'/'+categories.length,{pressed:detail==='report'});
 let content;
 if(detail==='stats')content=scoutingStatsMarkup(prospect);
 else if(detail==='report')content='<div class="scout-grades">'+categories.map(key=>{
  const known=report.includes(key);
  const label=PRO_SCOUT_CATEGORIES[key],grade=known?proScoutGrade(prospect,key):'Scout';
  return '<button type="button" class="quiet" data-scout-grade="'+key+'" data-known="'+known+'" aria-label="'+label+' · '+grade+'"'+
   (known||season.offseason==='postdraft'?' disabled':'')+'><span>'+label+'</span><b>'+grade+'</b></button>';
 }).join('')+'</div><p class="scout-overall">'+(complete?'OVR '+prospect.ovr+' · POT '+prospect.potential:'Scout all 5 for OVR / POT.')+'</p>';
 else content='<div class="pro-scout-overview"><p>'+ (complete?'OVR '+prospect.ovr+' · POT '+prospect.potential:'Projected OVR '+(prospect.ovr-5)+'–'+(prospect.ovr+5))+'</p>'+
  scoutButton('data-scout-target',prospect.id,targets.includes(prospect.id)?'Remove target':'Add target',
  {disabled:!targets.includes(prospect.id)&&targets.length>=SCOUT_LIMIT})+
  (prospect.real?'<a class="scout-source" href="'+COLLEGE_BOARD_SOURCE+'" target="_blank" rel="noopener noreferrer">PLL Big Board</a>':'')+'</div>';
 return '<nav class="scout-detail-tabs" aria-label="Prospect sections">'+tabs+'</nav>'+content;
}
function renderScoutingBoard(college=L.college){
 const screen=scoutingScreen(),targets=college?collegeRecruitingState().targets:collegeShortlist();
 const entries=scoutingEntries(screen,college),pageSize=scoutingPagesSize(),pages=Math.max(1,Math.ceil(entries.length/pageSize));
 if(screen.jump){screen.page=Math.floor(entries.findIndex(entry=>entry.id===screen.selected)/pageSize);screen.jump=false;}
 screen.page=clamp(screen.page,0,pages-1);
 const page=entries.slice(screen.page*pageSize,(screen.page+1)*pageSize);
 screen.pageSize=pageSize;
 const prospect=page.find(entry=>entry.id===screen.selected)??page[0];
 screen.selected=prospect?.id??null;
 const title=college?'Recruiting Board':screen.school?collegeTeam(screen.school)?.city+' Scouting':'Draft Scouting';
 const positions=college?recruitRoles:DRAFT_POSITIONS;
 const select='<select aria-label="Filter prospects by position" data-scout-position><option value="">All positions</option>'+
  positions.map(key=>'<option value="'+escapeRoster(key)+'"'+(screen.position===key?' selected':'')+'>'+escapeRoster(key)+'</option>').join('')+'</select>';
 const tabs=scoutButton('data-scout-list','all','Prospects',{pressed:screen.list==='all'})+
  scoutButton('data-scout-list','targets','Targets',{pressed:screen.list==='targets'})+
  (college&&season.collegeRecruitResults?.length?scoutButton('data-scout-list','last','Last Class',{pressed:screen.list==='last'}):'')+
  (!college?scoutButton('data-open-college-world','1','College'):'' );
 const nameRows=page.map(entry=>{
  const watched=targets.includes(entry.id);
  const score=screen.list==='last'?entry.ovr+' OVR':college?entry.merit+'★':proScoutReport(entry).length+'/5';
  return '<button class="quiet scout-row" type="button" data-scout-player="'+escapeRoster(entry.id)+'" aria-pressed="'+(entry===prospect)+'">'+
   '<span class="scout-position">'+positionShort[entry.position]+'</span><b>'+escapeRoster(entry.name)+'</b>'+
   '<small>'+ (watched?'<i aria-label="On targets">◆</i> ':'')+score+'</small></button>';
 }).join('');
 const pager='<nav class="scout-pager" aria-label="Prospect pages">'+
  scoutButton('data-scout-page','-1','‹',{disabled:screen.page===0,title:'Previous page'})+
  '<span aria-live="polite">'+(screen.page+1)+' / '+pages+'</span>'+
  scoutButton('data-scout-page','1','›',{disabled:screen.page===pages-1,title:'Next page'})+'</nav>';
 const stats=college?
  '<span>'+targets.length+'/'+RECRUIT_TARGET_LIMIT+' targets</span><b>'+ (recruitingRules().hours-recruitHours())+'/'+recruitingRules().hours+'h left</b><span>'+
  collegeRecruitingState().offers.length+'/'+recruitSpotLimit()+' offers</span>':
  '<span>'+targets.length+'/'+SCOUT_LIMIT+' targets</span><span>Class '+((season.year||1)+1)+'</span>';
 const action=college&&season.finished?
  scoutButton('data-action',coachContractExpired()?'coach-jobs':'next-college-season',coachContractExpired()?'Coaching offers':'Start next season',{primary:true}):
  !college&&['draft','postdraft'].includes(season.offseason)?scoutButton('data-action','enter-draft',season.offseason==='draft'?'Draft room':'Draft results',{primary:true}):'';
 const detail=prospect?prospectDetailHeader(prospect,college)+(college?collegeRecruitDetail(prospect,screen.list==='last'):proProspectDetail(prospect,screen.detail)):'<p class="prospect-empty">No prospects match this view.</p>';
 const note=college?(season.finished?'Signing week':'Week '+(recruitWeek()+1))+
  (season.finished?' · Offers settle when you start next season.':' · Hours refresh each week.'):
  'College results and player stats feed the draft board.';
 $('desk').innerHTML='<article class="card scout-sheet"><header class="lobby-card-header"><h2>'+title+'</h2><div class="scout-budget">'+stats+'</div></header>'+
  '<div class="scout-columns"><aside class="scout-sidebar"><nav class="scout-list-tabs" aria-label="Prospect list">'+tabs+'</nav>'+select+
  '<div class="scout-list" aria-label="Prospects">'+nameRows+'</div>'+pager+'</aside><section class="scout-detail" aria-label="Prospect details">'+detail+'</section></div>'+
  '<footer class="scout-footer"><span role="status">'+note+'</span>'+action+'</footer></article>';
}
function handleScouting(button){
 if(view!=='scouting'&&!(view==='draft'&&L.college))return false;
 const data=button.dataset,screen=scoutingScreen();
 const entries=scoutingEntries(screen,L.college);
 const prospect=entries.find(entry=>entry.id===screen.selected);
 let save=false;
 if(data.scoutList){screen.list=data.scoutList;screen.page=0;screen.position='';screen.school=null;}
 else if(data.scoutPage)screen.page+=Number(data.scoutPage);
 else if(data.scoutPlayer)screen.selected=data.scoutPlayer;
 else if(data.scoutDetail)screen.detail=data.scoutDetail;
 else if(data.scoutTarget&&prospect){
  if(L.college)save=setRecruitTarget(prospect);
  else{
   proScoutState();
   const selected=collegeShortlist();
   if(selected.includes(prospect.id)){season.scoutedProspects=selected.filter(id=>id!==prospect.id);save=true;}
   else if(selected.length<SCOUT_LIMIT){season.scoutedProspects=[...selected,prospect.id];save=true;}
  }
 }else if(data.recruitOffer&&prospect&&L.college)save=setRecruitOffer(prospect);
 else if(data.recruitAction&&prospect&&L.college)save=spendRecruitHours(prospect,RECRUIT_ACTIONS.find(action=>action.id===data.recruitAction));
 else if(data.scoutGrade&&prospect&&!L.college)save=scoutProspectCategory(prospect,data.scoutGrade);
 else return false;
 if(save)Franchise.save(activeSlot,season);
 renderScoutingBoard();
 const focus=[...$('desk').querySelectorAll('.scout-sheet button')].find(node=>Object.entries(data).every(([key,value])=>node.dataset[key]===value)&&!node.disabled);
 GameMenus.focus(focus??$('desk').querySelector('.scout-row[aria-pressed=true]'));
 return true;
}

new ResizeObserver(()=>{
 if(!document.querySelector('#desk > .scout-sheet')||activeSlot===null)return;
 if(scoutingScreen().pageSize!==scoutingPagesSize())renderScoutingBoard();
}).observe(document.getElementById('desk-frame'));
