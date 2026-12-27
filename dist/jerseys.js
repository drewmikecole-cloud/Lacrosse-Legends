'use strict';

const JERSEY_STORAGE='lacrosse-legends-jerseys-v1';
const JERSEY_KITS=Object.freeze({home:'Home',away:'Away',alternate:'Alternate',heritage:'Heritage',blackout:'Blackout',rush:'Color Rush'});
const JERSEY_FIELDS={jersey:'Jersey',helmet:'Helmet',trim:'Trim',shorts:'Shorts'};
const jerseyHex=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
let savedJerseys={};
try{
 const saved=JSON.parse(localStorage.getItem(JERSEY_STORAGE));
 if(saved&&typeof saved==='object'&&!Array.isArray(saved))savedJerseys=saved;
}catch{}
let jerseyLeague='pro',jerseyTeam='BOS',jerseyKit='home';

function jerseyColors(team,kit,useCustom=true){
 const [primary,trim,alternate]=PRO_KIT_PALETTES[team.id]??COLLEGE_KIT_PALETTES[team.id]??[team.color,team.accent];
 const alt=alternate??(trim==='#ffffff'?'#171e29':trim);
 const dark='#151b25',cream='#f2e5cc';
 const rush=trim.toLowerCase()==='#ffffff'||jerseyColorsClose(trim,primary)?
  '#'+[1,3,5].map(index=>Math.round(parseInt(primary.slice(index,index+2),16)*.62+255*.38).toString(16).padStart(2,'0')).join(''):trim;
 let defaults;
 switch(kit){
  case 'away': defaults={jersey:'#ffffff',helmet:primary,trim:primary,shorts:primary};break;
  case 'alternate': defaults={jersey:alt,helmet:primary,trim:alt===primary?trim:primary,shorts:alt};break;
  case 'heritage': defaults={jersey:cream,helmet:cream,trim:primary,shorts:primary};break;
  case 'blackout': defaults={jersey:dark,helmet:'#222a36',trim:jerseyColorsClose(trim,dark)?team.accent:trim,shorts:dark};break;
  case 'rush': defaults={jersey:rush,helmet:rush,trim:jerseyColorsClose(rush,primary)?jerseyNumberColor(rush):primary,shorts:rush};break;
  default: defaults={jersey:primary,helmet:primary,trim,shorts:primary};
 }
 const custom=useCustom?savedJerseys[team.id]?.[kit]:null;
 for(const field of Object.keys(defaults)){
  if(jerseyHex(custom?.[field]))defaults[field]=custom[field];
 }
 return {...defaults,style:Object.hasOwn(JERSEY_KITS,kit)?kit:'home'};
}
function jerseyNumberColor(color){
 const brightness=[1,3,5].reduce((sum,position,index)=>{
  const channel=parseInt(color.slice(position,position+2),16)/255;
  const linear=channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;
  return sum+linear*[.2126,.7152,.0722][index];
 },0);
 return brightness>.21?'#102234':'#fff6de';
}
function jerseyTeams(){
 const division=collegeDivisionLeague(jerseyLeague);
 return division?collegeProgramList(division):[...League.teams,...EXPANSION_TEAMS];
}
function openJerseyEditor(club){
 jerseyLeague=collegeLeagueForClub(club)?.division??'pro';
 jerseyTeam=jerseyTeams().some(team=>team.id===club)?club:jerseyTeams()[0].id;
 jerseyKit='home';
}
function renderJerseyEditor(inFranchise=false){
 const teams=jerseyTeams(),team=teams.find(team=>team.id===jerseyTeam);
 const colors=jerseyColors(team,jerseyKit);
 return '<article class="card jersey-editor"><header><h2>Jerseys</h2><div class="jersey-editor-actions"><button type="button" class="quiet" data-jersey-reset="true">Reset this kit</button><button class="quiet" '+(inFranchise?'data-action="match-settings"':'data-franchise="settings"')+'>Settings</button></div></header>'+
  '<div class="jersey-selectors"><label>League<select data-jersey-select="league">'+Object.entries({pro:'Pro',...collegeDivisionNames}).map(([value,label])=>'<option value="'+value+'"'+(jerseyLeague===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
  '<label>Team<select data-jersey-select="team">'+teams.map(t=>'<option value="'+t.id+'"'+(t.id===jerseyTeam?' selected':'')+'>'+t.city+' '+t.name+'</option>').join('')+'</select></label></div>'+
  '<div class="jersey-controls"><canvas class="jersey-preview" width="112" height="70" role="img" aria-label="Uniform preview"></canvas><div>'+
  '<div class="jersey-kits" aria-label="Uniform options">'+jerseyKitButtons(team)+'</div>'+
  '<div class="jersey-colors">'+Object.entries(JERSEY_FIELDS).map(([field,label])=>'<label>'+label+'<input type="color" data-jersey-color="'+field+'" value="'+colors[field]+'"></label>').join('')+'</div>'+
  '</div></div><p class="jersey-status" role="status">Colors save on this device.</p></article>';
}
function paintJerseyPreview(root){
 const canvas=root.querySelector('.jersey-preview');
 if(!canvas)return;
 const team=jerseyTeams().find(team=>team.id===jerseyTeam);
 paintUniformPreview(canvas,team,jerseyKit);
}
function handleJerseySetting(event,root,refresh){
 const target=event.target;
 const {jerseySelect,jerseyColor,jerseyReset,jerseyKit:kit}=target.dataset;
 if(jerseySelect&&event.type==='change'){
  if(jerseySelect==='league'){
   jerseyLeague=collegeDivisionLeague(target.value)?target.value:'pro';
   jerseyTeam=jerseyTeams()[0].id;
  }else if(jerseyTeams().some(team=>team.id===target.value))jerseyTeam=target.value;
  refresh();
  GameMenus.focus(root.querySelector('[data-jersey-select="'+jerseySelect+'"]'));
  return true;
 }
 if(kit&&Object.hasOwn(JERSEY_KITS,kit)&&event.type==='click'){
  jerseyKit=kit;
  refresh();root.querySelector('[data-jersey-kit="'+jerseyKit+'"]').focus();
  return true;
 }
 const reset=jerseyReset&&event.type==='click';
 const edit=Object.hasOwn(JERSEY_FIELDS,jerseyColor)&&jerseyHex(target.value)&&
  (event.type==='input'||event.type==='change');
 if(!reset&&!edit)return false;
 if(reset){
  if(savedJerseys[jerseyTeam])delete savedJerseys[jerseyTeam][jerseyKit];
  refresh();
  root.querySelector('[data-jersey-reset]').focus();
 }else{
  const team=savedJerseys[jerseyTeam]??={};
  const colors=team[jerseyKit]??={};
  colors[jerseyColor]=target.value;
  const choice=root.querySelector('[data-jersey-kit][aria-pressed="true"]');
  choice?.style.setProperty('--kit-swatch',jerseyColors(jerseyTeams().find(team=>team.id===jerseyTeam),jerseyKit).jersey);
  paintJerseyPreview(root);
 }
 let status=reset?'Default colors restored.':'Colors saved on this device.';
 try{localStorage.setItem(JERSEY_STORAGE,JSON.stringify(savedJerseys));}
 catch{status='Colors applied for this session. Browser storage is unavailable.';}
 root.querySelector('.jersey-status').textContent=status;
 return true;
}

function jerseyColorsClose(first,second){
 const channels=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const a=channels(first),b=channels(second);
 return Math.hypot(...a.map((value,i)=>value-b[i]))<95;
}

function pickMatchJerseys(fixture,onStart){
 if(!fixture)return;
 const dialog=$('pregame-jerseys');
 const teams=[L.team(season.club),L.team(fixture.opponent)];
 const home=fixture.home||season.club;
 const kits=teams.map(team=>team.id===home?'home':'away');
 const matchup=$('pregame-jersey-teams');
 matchup.innerHTML=teams.map((team,side)=>{
  const venue=team.id===home?'Home team':'Away team';
  return '<section><span class="pregame-venue">'+venue+'</span><h3>'+L.badge(team.id)+collegeRankBadge(fixture.exhibition?franchiseLeague(team.id):L,fixture.exhibition?null:season,team.id)+escapeRoster(L.full(team.id))+'</h3>'+
   '<canvas class="pregame-jersey-preview" width="112" height="70" role="img"></canvas>'+
   '<div class="pregame-kits" role="group" aria-label="'+venue+' jerseys">'+jerseyKitButtons(team,side)+
   '</div></section>';
 }).join('');
 function paint(){
  const uniforms=teams.map((team,side)=>jerseyColors(team,kits[side]));
  matchup.querySelectorAll('.pregame-jersey-preview').forEach((canvas,side)=>paintUniformPreview(canvas,teams[side],kits[side]));
  matchup.querySelectorAll('[data-match-kit]').forEach(button=>{
   button.setAttribute('aria-pressed',String(kits[button.dataset.matchSide]===button.dataset.matchKit));
  });
  $('pregame-jersey-status').textContent=jerseyColorsClose(uniforms[0].jersey,uniforms[1].jersey)?
   'These jerseys may be hard to tell apart.':'';
 }
 matchup.onclick=event=>{
  const button=event.target.closest('[data-match-kit]');
  if(!button)return;
  kits[Number(button.dataset.matchSide)]=button.dataset.matchKit;
  paint();
 };
 $('pregame-jersey-start').onclick=()=>{
  dialog.close();
  onStart?.();
  start({...fixture,jerseyKits:kits});
 };
 paint();
 dialog.showModal();
}
