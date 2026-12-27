'use strict';
let lineupDraft=null;

function franchiseStarters(round=injuryRound()){
 const players=healthyRoster(season.club,round);
 const used=new Set(),preferences=season.startingLineup||[];
 const slots=roles.map((role,index)=>{
  const player=players.find(row=>eligibleForRole(row,role)&&row[3]===preferences[index]&&!used.has(row[3]));
  if(player)used.add(player[3]);
  return player;
 });
 return slots.map((player,index)=>{
  if(player)return player;
  const replacement=players.find(row=>eligibleForRole(row,roles[index])&&!used.has(row[3]));
  if(replacement)used.add(replacement[3]);
  return replacement;
 });
}
function legalLineup(ids){
 if(!Array.isArray(ids)||ids.length!==roles.length||new Set(ids).size!==roles.length)return false;
 const players=healthyRoster(season.club);
 return ids.every((id,index)=>players.some(row=>row[3]===id&&eligibleForRole(row,roles[index])));
}
function saveStartingLineup(ids,message,faceoffId){
 if(!legalLineup(ids)){
  rosterStatus='Sign enough players for 3 attack, 3 midfield, 3 defense and 1 goalie.';
  renderRoster();return false;
 }
 season.startingLineup=[...ids];
 if(faceoffId!==undefined)season.faceoffStarter=faceoffId;
 const saved=Franchise.save(activeSlot,season);
 rosterStatus=saved?message:message+' Browser storage unavailable.';
 lineupDraft=null;
 rosterMode='box';
 renderRoster();
 return true;
}
function startBestLineup(){
 const ordered=healthyRoster(season.club).sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]));
 const best=lineup(season.club,ordered).map(row=>row?.[3]);
 const bestDraw=ordered.find(row=>row[2]==='Faceoff');
 saveStartingLineup(best,'Best OVR lineup saved.',bestDraw?.[3]||'');
}
function openLineupEditor(){
 lineupDraft=franchiseStarters().map(row=>row?.[3]||'');
 lineupDraft[FACEOFF_LINEUP_SLOT]=faceoffSpecialist(season.club)?.[3]||'';
 rosterStatus='';
 rosterMode='edit';
 renderRoster();
 GameMenus.focus($('lineup-slot-0'));
}
function changeLineupSlot(index,id){
 if(!lineupDraft)return;
 const role=index===FACEOFF_LINEUP_SLOT?'Faceoff':roles[index];
 const player=healthyRoster(season.club).find(row=>row[3]===id&&eligibleForRole(row,role));
 if(index===FACEOFF_LINEUP_SLOT){
  if(player)lineupDraft[index]=id;
  return;
 }
 if(!player)return;
 const other=lineupDraft.indexOf(id);
 if(other>=0)lineupDraft[other]=lineupDraft[index];
 lineupDraft[index]=id;
 renderLineupEditor();
 GameMenus.focus($('lineup-slot-'+index));
}
function renderLineupEditor(){
 const players=healthyRoster(season.club);
 const children=roles.map((role,index)=>{
  const choices=players.filter(row=>eligibleForRole(row,role)).sort((a,b)=>overall(b)-overall(a)||a[1].localeCompare(b[1]));
  const number=roles.slice(0,index+1).filter(position=>position===role).length;
  const label=role==='Goalie'?role:role+' '+number;
  const options=choices.map(row=>'<option value="'+escapeRoster(row[3])+'"'+(lineupDraft[index]===row[3]?' selected':'')+'>'+
   escapeRoster(row[1])+' · '+positionShort[row[2]]+' · '+overall(row)+' OVR</option>').join('');
  return '<label for="lineup-slot-'+index+'"><span>'+label+'</span><select id="lineup-slot-'+index+'" data-lineup-slot="'+index+'"'+(!choices.length?' disabled':'')+'>'+
   (!lineupDraft[index]?'<option value="" selected disabled>Open slot</option>':'')+options+'</select></label>';
 }).join('');
 const faceoffChoices=players.filter(row=>row[2]==='Faceoff').sort((a,b)=>overall(b)-overall(a));
 const faceoffSelect='<label for="lineup-slot-'+FACEOFF_LINEUP_SLOT+'"><span>Faceoff</span><select id="lineup-slot-'+FACEOFF_LINEUP_SLOT+'" data-lineup-slot="'+FACEOFF_LINEUP_SLOT+'"'+(!faceoffChoices.length?' disabled':'')+'>'+
  (faceoffChoices.length?faceoffChoices.map(row=>'<option value="'+escapeRoster(row[3])+'"'+(lineupDraft[FACEOFF_LINEUP_SLOT]===row[3]?' selected':'')+'>'+escapeRoster(row[1])+' · '+overall(row)+' OVR</option>').join(''):'<option>Draw midfielder</option>')+'</select></label>';
 const starters=lineupDraft.slice(0,roles.length),ready=legalLineup(starters);
 $('desk').innerHTML='<article class="box-score lineup-editor"><header><h2>Edit lineup</h2><span>'+starters.filter(Boolean).length+'/10</span></header>'+
  '<div class="lineup-slots">'+children+faceoffSelect+'</div><footer class="sub-actions"><p role="status">'+escapeRoster(rosterStatus||(ready?'Choose players at each position, then confirm.':'A complete lineup is required.'))+'</p>'+
  '<button class="quiet" type="button" data-lineup-action="cancel">Cancel</button><button class="primary" type="button" data-lineup-action="confirm"'+(!ready?' disabled':'')+'>Confirm lineup</button></footer></article>';
}
