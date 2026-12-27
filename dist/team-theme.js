'use strict';

function teamThemeColors(team){
 const {jersey,trim}=jerseyColors(team,'home',false);
 // Black trim still reads as black in the kit, but use the jersey for visible UI accents.
 const visible=value=>Math.max(...value.slice(1).match(/../g).map(channel=>parseInt(channel,16)))>=85;
 const trimColor=visible(trim)?trim:visible(jersey)?jersey:team.accent;
 const tint=visible(jersey)?jersey:trimColor;
 return {base:jersey,trim:trimColor,tint,accent:team.id==='MD'?'#ffca47':trimColor};
}
function teamMatchupColors(team){
 const {tint,accent}=teamThemeColors(team);
 // Team color stays visible at the border and is softened behind text.
 return '--match-color:color-mix(in srgb,'+tint+' 24%,#132330);'+
  '--match-accent:color-mix(in srgb,'+accent+' 20%,white);--match-edge:color-mix(in srgb,'+accent+' 70%,white)';
}
function applyTeamTheme(team,element=document.body){

 if(element.dataset.teamTheme===team?.id)return;
 const vars=['base','trim','tint','accent','signal-weight'];
 if(!team){
  delete element.dataset.teamTheme;
  for(const name of vars)element.style.removeProperty('--team-ui-'+name);
  return;
 }
 const colors=teamThemeColors(team);
 colors['signal-weight']=jerseyNumberColor(colors.accent)==='#102234'?'60%':'36%';
 element.dataset.teamTheme=team.id;
 for(const name of vars)element.style.setProperty('--team-ui-'+name,colors[name]);
}
