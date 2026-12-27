'use strict';

const CLUB_PROFILE_SETTINGS_KEY='lacrosse-legends-club-profiles-v1';
let sharedClubProfiles={},editingClub='BOS';
try{
 const saved=JSON.parse(localStorage.getItem(CLUB_PROFILE_SETTINGS_KEY));
 if(saved&&typeof saved==='object'&&!Array.isArray(saved))sharedClubProfiles=saved;
}catch{}

function clubProfileSetting(id){
 return Object.hasOwn(sharedClubProfiles,id)?sharedClubProfiles[id]:null;
}

function originalClubCoachName(id){
 return COLLEGE_FRANCHISE_COACHES[id]||PRO_FRANCHISE_COACHES[id]||EXPANSION_FRANCHISE_COACHES[id]||'Head coach';
}

function sharedClubCoachName(id){
 return clubProfileSetting(id)?.coachName||originalClubCoachName(id);
}

function baselineTeamRating(id,league){
 const players=league.college?baseCollegeRoster(id,true,COLLEGE_ROSTER_YEAR):baseRoster(id);
 const starters=lineup(id,[...players].sort((a,b)=>basePlayerOverall(b)-basePlayerOverall(a))).filter(Boolean);
 const lineupRating=starters.length?Math.round(starters.reduce((sum,row)=>sum+basePlayerOverall(row),0)/starters.length):league.team(id).rating;
 const [coach]=clubCoachTraits(id,league);
 return clamp(Math.round(lineupRating*.44+coach*.56),80,95);
}

function sharedTeamRating(id,league=L){
 return clubProfileSetting(id)?.teamRating??baselineTeamRating(id,league);
}

function openClubRatings(club='BOS'){
 editingClub=club;
}

function clubRatingsMarkup(franchise=false,message=''){
 const pro=proLeague(EXPANSION_TEAMS.map(team=>team.id));
 const mine=franchise&&editingClub==='my-coach';
 const club=mine?season.club:editingClub;
 const league=franchiseLeague(club);
 const team=league.team(club);
 const option=(value,label)=>'<option value="'+escapeRoster(value)+'"'+(editingClub===value?' selected':'')+'>'+escapeRoster(label)+'</option>';
 const group=(label,source)=>'<optgroup label="'+label+'">'+source.teams.map(team=>option(team.id,source.full(team.id))).join('')+'</optgroup>';
 const coach=mine?season.coach||'Coach':sharedClubCoachName(club);
 const rating=mine?franchiseCoachRating(club):clubCoachBaseline(club,league);
 return '<article class="card club-rating-editor"><header class="lobby-card-header"><h2>Coaches &amp; Ratings</h2>'+
  '<button class="quiet" type="button" '+(franchise?'data-action="club-ratings-back"':'data-franchise="settings"')+'>Back</button></header>'+
  '<form id="club-ratings-form" data-club-ratings-form '+(franchise?'data-franchise-club-ratings':'')+'>'+
  '<label for="club-rating-team">Club profile<select id="club-rating-team" data-club-rating-team>'+
  (franchise?option('my-coach','My franchise coach'):'')+group('Pro',pro)+Object.values(NCAA_DIVISIONS).map(league=>group(league.divisionLabel,league)).join('')+'</select></label>'+
  '<div class="club-rating-fields">'+league.badge(team.id)+'<label>Head coach<input name="coachName" type="text" value="'+escapeRoster(coach)+'" maxlength="36" required></label>'+
  '<label>Coach OVR<input name="coachRating" type="number" min="1" max="99" step="1" value="'+rating+'" required></label>'+
  (mine?'':'<label>Team OVR<input name="teamRating" type="number" min="1" max="99" step="1" value="'+sharedTeamRating(club,league)+'" required></label>')+'</div>'+
  '<p>'+(mine?'This coach belongs to your current Franchise save.':'Shared by Exhibition and all Franchise saves. Franchise hires and form can change as a season unfolds.')+'</p>'+
  '<footer class="matchup-actions"><span role="status">'+escapeRoster(message)+'</span>'+
  (mine?'':'<button class="quiet" type="submit" value="reset" formnovalidate>Restore Defaults</button>')+
  '<button class="primary" type="submit" value="save">Save</button></footer></form></article>';
}

function saveClubRatings(form,reset){
 const mine=form.hasAttribute('data-franchise-club-ratings')&&editingClub==='my-coach';
 const coachName=form.elements.coachName.value.trim().replace(/\s+/g,' ');
 const coachRating=Number(form.elements.coachRating.value),teamRating=Number(form.elements.teamRating?.value);
 const isRating=value=>Number.isInteger(value)&&value>=1&&value<=99;
 if(!reset&&(!coachName||!isRating(coachRating)||(!mine&&!isRating(teamRating))))return 'Enter a coach name and ratings from 1 to 99.';
 if(mine){
  if(reset)return '';
  season.coach=coachName.slice(0,36);
  coachCareer().rating=coachRating;
  return Franchise.save(activeSlot,season)?'My coach saved.':'Changed for this session. Browser storage is unavailable.';
 }
 const old=clubProfileSetting(editingClub);
 const revision=Math.max(Date.now(),(old?.revision||0)+1);
 sharedClubProfiles[editingClub]=reset?{revision}:{revision,coachName:coachName.slice(0,36),coachRating,teamRating};
 try{localStorage.setItem(CLUB_PROFILE_SETTINGS_KEY,JSON.stringify(sharedClubProfiles));}
 catch{return 'Changed for this session. Browser storage is unavailable.';}
 return reset?'Shared defaults restored.':'Shared club profile saved.';
}
