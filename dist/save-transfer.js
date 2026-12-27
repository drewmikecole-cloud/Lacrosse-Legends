'use strict';

// A portable copy of one slot, with no device settings or unrelated save data.
const SaveTransfer=(()=>{
 const format='lacrosse-legends-slot';
 function heading(career,slots){
  return '<div class="front-heading transfer-heading"><h1>'+(career?'Career saves':'Save slots')+'</h1>'+
   '<div class="transfer-tools"><button type="button" class="quiet" data-transfer="export"'+(slots.some(Boolean)?'':' disabled')+'>Export</button>'+
   '<button type="button" class="quiet" data-transfer="import">Import</button></div></div>';
 }
 function describe(state,career){
  return career?state.player[1]+' · '+state.club:franchiseLeagueForSave(state).full(state.club)+' · '+(state.coach||'Coach');
 }
 function checksum(data){
  let sum=2166136261;
  for(let i=0;i<data.length;i++)sum=Math.imul(sum^data.charCodeAt(i),16777619);
  return (sum>>>0).toString(16);
 }
 function encode(state,mode){
  const payload={format,version:1,mode,state};
  return JSON.stringify({...payload,checksum:checksum(JSON.stringify(payload))});
 }
 function decode(text,mode){
  const file=JSON.parse(text.replace(/^\uFEFF/,''));
  if(file?.format!==format||file.version!==1||!['career','franchise'].includes(file.mode))throw Error();
  const state=file.state;
  if(file.checksum!==checksum(JSON.stringify({format,version:1,mode:file.mode,state})))throw Error();
  if(file.mode!==mode)return null;
  function check(value,depth){
   if(depth>70||typeof value==='number'&&!Number.isFinite(value))throw Error();
   if(typeof value==='string'&&/<[!/?a-z]/i.test(value))throw Error();
   if(value&&typeof value==='object')for(const key of Object.keys(value)){
    if(['__proto__','constructor','prototype'].includes(key)||key.includes('<'))throw Error();
    check(value[key],depth+1);
   }
  }
  check(state,0);
  if(state?.version!==1||typeof state.club!=='string'||!Number.isInteger(state.week)||state.week<0||
    !Array.isArray(state.regular)||!Array.isArray(state.playoffs)||state.regular.some(game=>!game||typeof game!=='object')||
    (state.year!=null&&(!Number.isInteger(state.year)||state.year<1)))throw Error();
  if(mode==='career'){
   if(!Array.isArray(state.player)||typeof state.player[1]!=='string'||!validCareer(state))throw Error();
  }else{
   if(state.player?.[3]===CAREER_PLAYER||state.week>regularSeasonLength(state))throw Error();
   const league=franchiseLeagueForSave(state),team=league.team(state.club);
   if(!team||!league.standings(state,team.conference).some(row=>row.id===state.club))throw Error();
  }
  return state;
 }
 function run(action,career,notify,current){
  const mode=career?'career':'franchise';
  const slots=career?careerSlots.slice():Franchise.list();
  const label=i=>'Slot '+(i+1);
  if(action==='export'){
   GameMenus.choose('Export '+mode,slots.flatMap((state,i)=>state?[{value:i,label:label(i)+' · '+describe(state,career)}]:[]),i=>{
    const state=slots[i];
    const url=URL.createObjectURL(new Blob([encode(state,mode)],{type:'application/json'}));
    const link=document.createElement('a');
    link.download='Lacrosse-Legends-'+mode+'-'+state.club+'-slot'+(i+1)+'-'+new Date().toISOString().slice(0,10)+'.json';
    link.href=url;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    notify('Transfer the downloaded .json file to your other device, then choose Import here.');
   });
   return;
  }
  const input=document.createElement('input');
  input.type='file';input.accept='.json,application/json';input.hidden=true;
  document.body.append(input);
  input.oncancel=()=>input.remove();
  input.onchange=async()=>{
   const file=input.files[0];input.remove();
   if(!file)return;
   let state;
   try{
    if(file.size>12*1024*1024)throw Error();
    state=decode(await file.text(),mode);
   }catch{notify('Invalid or damaged save. Choose a Lacrosse Legends export (.json).');return;}
   if(!current())return;
   if(!state){notify('Open '+(career?'Franchise':'Career')+' saves to import this file.');return;}
   const name=describe(state,career);
   const choices=slots.map((s,i)=>({value:i,label:label(i)+(s?' · Replace '+describe(s,career):' · Empty')}));
   GameMenus.choose('Import '+name,choices,i=>{
    // Wait for the chooser to close before opening a second modal.
    document.getElementById('game-menu').addEventListener('close',async()=>{
     if(!current())return;
     if(slots[i]&&!await GameMenus.ask('Replace '+describe(slots[i],career)+' with '+name+'? This removes the existing save.','Replace',{title:label(i)}))return;
     if(!current())return;
     try{
      const stored=JSON.parse(localStorage.getItem(career?CAREER_SLOTS_KEY:FranchiseStore.key));
      const disk=career?stored:stored?.slots;
      if(disk&&slots.some((s,j)=>JSON.stringify(s)!==JSON.stringify(disk[j]??null))){
       notify('Saves changed in another tab. Reload before importing.');return;
      }
      if(career){
       const next=slots.slice();next[i]=state;
       localStorage.setItem(CAREER_SLOTS_KEY,JSON.stringify(next));
       careerSlots[i]=state;
       if(activeCareerSlot===i){activeCareerSlot=null;playerCareer=null;}
      }else{
       if(!Franchise.save(i,state))throw Error();
       if(activeSlot===i){activeSlot=null;season=null;}
      }
     }catch{notify('Could not store this save. Check available browser space and try again.');return;}
     notify('Imported '+name+' into '+label(i)+'.');
    },{once:true});
   });
  };
  input.click();
 }
 return {heading,run};
})();