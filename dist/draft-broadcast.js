'use strict';

let draftBroadcast=null,draftBroadcastTimer=null;
const DRAFT_SCREEN_TIMES={signal:620,announcement:1650,leadAnnouncement:2050,jersey:2700};
const DRAFT_HOST_LOOK={skin:1,hair:0,color:1,facial:4};

function beginDraftBroadcast(draft,start){
 clearTimeout(draftBroadcastTimer);
 draftBroadcast=Number.isInteger(start)&&start<draft.picks.length?
  {draft,index:start,end:draft.picks.length,phase:'signal'}:null;
}

function draftBroadcastActive(){
 return !!draftBroadcast&&view==='draft'&&draftBroadcast.draft===season?.rookieDraft;
}

function advanceDraftBroadcast(command){
 if(!draftBroadcastActive())return;
 clearTimeout(draftBroadcastTimer);
 const focus=document.activeElement?.dataset.draftStage;
 const show=draftBroadcast,pick=show.draft.picks[show.index];
 if(command==='skip'){
  draftBroadcast=null;
 }else if(command!=='next'&&show.phase==='signal'){
  show.phase='announcement';
 }else if(command!=='next'&&show.phase==='announcement'&&show.index===0&&pick.id){
  show.phase='jersey';
 }else if(++show.index<show.end){
  show.phase='signal';
 }else{
  draftBroadcast=null;
 }
 renderDraft();
 if(!draftBroadcast)GameMenus.focus($('desk').querySelector('[data-draft-pick]:not(:disabled), [data-action="offseason-gameday"]'));
 else if(focus==='next'||focus==='skip')GameMenus.focus($('desk').querySelector('[data-draft-stage="'+focus+'"]'));
}

function paintDraftStage(canvas,team,player,photo,drop=0){
 const ctx=canvas.getContext('2d');
 ctx.imageSmoothingEnabled=false;
 ctx.clearRect(0,0,canvas.width,canvas.height);
 const block=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 const ink='#090e1c',white='#eef5f9';
 const uniform=jerseyColors(team,'home');
 const face=document.createElement('canvas');
 face.width=28;face.height=30;
 function person(center,look,jacket,trim){
  block(ink,center-16,38,32,24);block(jacket,center-13,36,26,27);
  block(trim,center-14,39,4,24);block(trim,center+10,39,4,24);
  block(white,center-4,36,8,24);block('#9aa9ba',center-2,49,3,14);
  block(trim,center-8,37,4,9);block(trim,center+4,37,4,9);
  paintCoachPortrait(face,look,{color:jacket,accent:white});
  ctx.drawImage(face,5,2,18,25,center-12,9,24,33);
 }
 for(let i=0;i<12;i++){
  const x=i*11;
  block('#111d2d',x,0,2,68);
  block(i%3===0?uniform.trim:'#b2c8e4',x,4,2,2);
 }
 for(let i=0;i<6;i++)block('#56657e',i*23,65,13,1);
 if(photo){
  const seed=portraitSeed(player[3]),skin=playerTone(player);
  person(35,{skin,hair:seed%5,color:seed%3,facial:seed%3===0?1:0},'#34486e','#263656');
  person(93,DRAFT_HOST_LOOK,'#202e4d','#15223c');
  ctx.save();ctx.translate(0,drop);
  block('#10192f',39,42,11,7);block('#172741',78,42,12,7);
  block(ink,44,42,40,15);block(ink,49,42,30,24);
  block(uniform.jersey,46,43,36,12);block(uniform.jersey,51,50,26,17);
  block(uniform.trim,46,44,4,8);block(uniform.trim,78,44,4,8);
  block(uniform.trim,60,43,8,3);
  const digit=jerseyNumberColor(uniform.jersey);
  block(digit,60,51,5,2);block(digit,63,50,3,13);block(digit,60,63,10,2);
  block(coachSkin[skin][0],47,41,6,5);block(coachSkin[DRAFT_HOST_LOOK.skin][0],75,41,6,5);
  ctx.restore();
 }else{
  person(64,DRAFT_HOST_LOOK,'#263b62','#1a2e4c');
  block(ink,86,29,2,19);block(ink,81,28,7,4);block('#607088',81,27,6,2);
  block('#0a1324',44,50,40,18);block('#2f4b69',48,51,32,17);
  block('#8ea0b8',44,49,40,2);block(uniform.trim,55,54,18,2);
  block('#152638',56,56,16,10);block(white,59,59,10,1);block(white,61,62,6,1);
 }
}

function renderDraftBroadcast(){
 if(!draftBroadcastActive())return false;
 const {draft,index,phase,end}=draftBroadcast;
 const pick=draft.picks[index],club=L.team(pick.team),selection=draftSlot(draft,index);
 const prospect=pick.id?draftProfile(pick.id):null;
 const row=prospect?rookieRow(prospect):null;
 const signal=phase==='signal',photo=phase==='jersey';
 const draftFinished=season.offseason==='postdraft';
 const teamName=escapeRoster(L.full(pick.team));
 const playerName=prospect?escapeRoster(prospect.name):'Selection passed';
 const kit=jerseyColors(club,'home');
 const crest=mark(pick.team);
 const stageLabel=photo?'First overall pick jersey presentation':'Paul Rabil at the draft podium';
 const title=signal?'The Pick Is In':photo?'First Overall':playerName;
 const supporting=signal?teamName:prospect?escapeRoster(prospect.position)+' · '+escapeRoster(prospect.college):teamName;
 const status=signal?'Selection submitted by '+teamName+'.':
  prospect?playerName+' goes to '+teamName+'.':teamName+' passed on this selection.';
 const nameplate=signal?'':photo?'Jersey Presentation · Paul Rabil':'Paul Rabil · Draft Commissioner';
 $('desk').innerHTML='<article class="draft-broadcast" data-draft-phase="'+phase+'" style="--draft-color:'+kit.jersey+';--draft-trim:'+kit.trim+'">'+
  '<header class="draft-broadcast-header"><span>PLL College Draft</span><b>Round '+selection.round+' · Pick #'+selection.overall+'</b></header>'+
  '<div class="draft-production">'+
   '<div class="draft-stage-floor">'+(!signal?'<canvas class="draft-stage-art" width="128" height="68" role="img" aria-label="'+stageLabel+'"></canvas>':'<div class="draft-signal-crest">'+crest+'</div>')+
    (nameplate?'<div class="draft-stage-nameplate">'+nameplate+'</div>':'')+'</div>'+
   '<section class="draft-video-wall" aria-live="polite">'+
    '<div class="draft-wall-team">'+crest+'<span>'+teamName+'</span></div>'+
    (!signal&&row&&!photo?'<img class="draft-prospect-art" alt="" src="'+playerPortrait(row,pick.team)+'">':'')+
    '<h2>'+title+'</h2>'+(photo?'<strong class="draft-photo-player">'+playerName+'</strong>':'')+
    '<div class="draft-wall-detail">'+supporting+'</div></section></div>'+
  '<footer class="draft-broadcast-footer"><p>'+status+'</p>'+
   '<button type="button" class="quiet" data-draft-stage="next">'+(index+1<end?'Next Pick':'Continue')+'</button>'+
   '<button type="button" class="primary" data-draft-stage="skip">'+(draftFinished?'Skip to Results':'Skip to Your Pick')+'</button></footer></article>';
 const canvas=$('desk').querySelector('.draft-stage-art');
 if(canvas&&photo&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const started=performance.now();
  function raiseJersey(now){
   if(!canvas.isConnected)return;
   const progress=clamp((now-started)/410,0,1);
   paintDraftStage(canvas,club,row,true,Math.round(9*(1-progress)**2));
   if(progress<1)requestAnimationFrame(raiseJersey);
  }
  raiseJersey(started);
 }else if(canvas)paintDraftStage(canvas,club,row,photo);
 clearTimeout(draftBroadcastTimer);
 const wait=phase==='announcement'&&index===0?DRAFT_SCREEN_TIMES.leadAnnouncement:DRAFT_SCREEN_TIMES[phase];
 draftBroadcastTimer=setTimeout(()=>advanceDraftBroadcast(),wait);
 return true;
}
