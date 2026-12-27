'use strict';

const playerStatLabels=Object.freeze({
 games:'GP',goals:'G',assists:'A',shots:'SH',saves:'SV',balls:'GB',wins:'FOW'
});
const countedPlayerStats=[...Object.keys(playerStatLabels),'checks','turnovers','caused','faceoffs','faceoffWinsTracked','goalsAllowed'];
let selectedProfile=null;
const playerStatGroups={
 Offense:[
  ['games','GP','Games played'],['goals','G','Goals'],['assists','A','Assists'],['points','PTS','Points (goals + assists)'],
  ['shots','SH','Shots'],['shootingRate','SH%','Shooting percentage'],['turnovers','TO','Turnovers']
 ],
 'Defense & Faceoffs':[
  ['balls','Ground balls','Ground balls'],['caused','CTO','Caused turnovers'],['checks','DIS','Disruptions'],
  ['saves','SV','Saves'],['wins','FOW','Faceoff wins'],['faceoffs','FO','Faceoffs taken'],['faceoffRate','FO%','Faceoff win percentage']
 ]
};
function playerStatValue(box,stat){
 if(!box)return null;
 if(stat==='points')return box.points??(box.goals===undefined&&box.assists===undefined?null:(box.goals??0)+(box.assists??0));
 if(stat==='shootingRate')return box.shots?Math.round((box.shotGoals??box.goals??0)/box.shots*100)+'%':null;
 if(stat==='saveRate'){
  const onGoal=(box.saves??0)+(box.goalsAllowed??0);
  return onGoal?Math.round((box.saves??0)/onGoal*100)+'%':null;
 }
 if(stat==='faceoffRate')return box.faceoffs?Math.round((box.faceoffWinsTracked??0)/box.faceoffs*100)+'%':null;
 return box[stat]??null;
}
function playerStatPeriods(periods){
 return '<div class="profile-stat-groups">'+Object.entries(playerStatGroups).map(([title,stats])=>
  '<table class="rows profile-stats"><thead><tr><th scope="col">'+title+'</th>'+
  periods.map(([label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+
  stats.map(([stat,label,full])=>'<tr><th scope="row"><abbr title="'+full+'">'+label+'</abbr></th>'+
   periods.map(([,box])=>'<td data-profile-stat="'+stat+'">'+(playerStatValue(box,stat)??'–')+'</td>').join('')+
   '</tr>').join('')+'</tbody></table>').join('')+'</div>';
}

function playerAppearance(row){
 const id=row[3];
 g.playerStats[id]??={...Object.fromEntries(countedPlayerStats.map(key=>[key,0])),games:1};
 return g.playerStats[id];
}
function creditPlayer(player,stat){
 const row=matchPlayerRow(player);
 playerAppearance(row)[stat]++;
 changeCareerGrade(row,stat);
}
function addPlayerTotals(totals,box){
 if(totals.shots!==undefined)totals.shotGoals??=totals.goals||0;
 if(Number.isFinite(box.shots))totals.shotGoals=(totals.shotGoals||0)+(box.goals||0);
 for(const stat of countedPlayerStats){
  if(Number.isFinite(box[stat]))totals[stat]=(totals[stat]||0)+box[stat];
 }
}
function profileCareerTotals(records){
 const totals={};
 for(const box of new Set(records.filter(Boolean))){
  for(const key of countedPlayerStats){
   if(Number.isFinite(box[key]))totals[key]=(totals[key]??0)+box[key];
  }
  const points=playerStatValue(box,'points');
  if(Number.isFinite(points))totals.points=(totals.points??0)+points;
  if(Number.isFinite(box.shots))totals.shotGoals=(totals.shotGoals??0)+(box.shotGoals??box.goals??0);
 }
 return Object.keys(totals).length?totals:undefined;
}

function recordPlayerBox(id,line,metadata){
 const records=season.playerHistory??={};
 const record=records[id]??={career:{},bySeason:{}};
 const year=season.year||1,last=record.last;
 if(!last||last.year<year||last.year===year&&(metadata.order>=(last.order??Infinity)||metadata.played&&last.order===undefined)){
  record.last={...line,year,matchup:metadata.matchup,score:metadata.score,order:metadata.order};
 }
 addPlayerTotals(record.career,line);
 addPlayerTotals(record.bySeason[year]??={},line);
}
function savePlayerStats(playedIndex){
 const order=playedIndex>=0?playedIndex:season.regular.length+season.playoffs.length;
 const metadata={order,played:true,matchup:g.teams.map(team=>team.id).join(' vs '),score:g.scores.join('–')};
 for(const [id,line] of Object.entries(g.playerStats))recordPlayerBox(id,line,metadata);
}
function recordPlayerTurnover(player,defender){
 creditPlayer(player,'turnovers');
 if(defender)creditPlayer(defender,'caused');
}
function openPlayerProfile(id,club,showAwards=false){
 const players=club?roster(club):freeAgentPool();
 const player=players.find(row=>row[3]===id)||
  (club===season.club?matchLineup(club).find(row=>row[3]===id):null)||
  (showAwards?archivedAwardPlayer(id,club)||knownPlayers.find(row=>row[3]===id)||initialPool.find(row=>row[3]===id):null);
 if(!player)return;
 rosterStatus='';
 selectedProfile={player,club,from:view,tab:showAwards?'awards':'stats',awardPage:0};
 view='profile';
 render();
 $('profile-back').focus();
}
function profileCollegeIdentity(player){
 const prospect=draftProfile(player[3]);
 if(prospect?.sourceId)return prospect.sourceId;
 if(!prospect?.real)return player[3];
 const team=College.teams.find(team=>team.city===prospect.college);
 const rows=team?baseCollegeRoster(team.id,true,COLLEGE_ROSTER_YEAR):[];
 const match=rows.find(row=>row[1]===player[1]&&row[2]===player[2]);
 return match?.[3]??player[3];
}
function playerAwardsFromEdition(edition,year,ids,name,league=L){
 const awards=[];
 for(const [key,title] of seasonAwardList(league,edition)){
  if(key==='coach')continue;
  const winner=edition.winners?.[key];
  if(winner&&(winner.id?ids.has(winner.id):winner.name===name))awards.push({key,year,title,team:winner.team});
 }
 for(const honor of edition.allAmericans??[])if(ids.has(honor.id))awards.push({key:'all-america',year,title:collegeAllAmericaTitle(honor.tier),team:honor.team});
 const final=edition.championship;
 if(collegeTeam(final?.champion)&&final.mvp?.player&&ids.has(final.mvp.player[3])){
  awards.push({key:'tournament',year,title:championshipPlayerTitle(final.champion),team:final.champion});
 }
 return awards;
}
function playerAwardHistory(player){
 finalizeAwards();
 const ids=new Set([player[3],profileCollegeIdentity(player)]);
 const prospect=draftProfile(player[3]);
 const awards=prospect?.enteredDraft||playerDraftSelection(player[3])?collegeProspectAwards(prospect):[];
 return [...allStarPlayerAwards(player[3]),...awards,...Object.entries(season.awardsHistory??{}).flatMap(([year,edition])=>playerAwardsFromEdition(edition,year,ids,player[1]))];
}
function profileCollegeAndDraft(player,prospect,history,club){
 const school=prospect?.college??collegeTeam(history.college?.[0]??history.alumniCollege?.[3])?.city??collegeTeam(club)?.city;
 const selection=playerDraftSelection(player[3]);
 const legacyYear=Object.entries(season.draftClasses??{}).find(([,ids])=>ids.includes(player[3]))?.[0];
 const draft=selection?'Season '+selection.year+' Draft · Round '+selection.round+' · Pick '+selection.pick+' (#'+selection.overall+' overall)':
  legacyYear?'Drafted for Season '+legacyYear:prospect?'Draft class Season '+(prospect.enteredDraft??prospect.year):null;
 const potential=player[6]?.potential??prospect?.potential;
 const parts=[school?'College '+school:null,draft,potential===undefined?null:potential+' POT'].filter(Boolean);
 return parts.length?'<p class="roster-note profile-college-draft">'+escapeRoster(parts.join(' · '))+'</p>':'';
}
function profileAwardsTable(awards){
 const perPage=4,pages=Math.max(1,Math.ceil(awards.length/perPage));
 const page=Math.max(0,Math.min(selectedProfile.awardPage,pages-1));
 selectedProfile.awardPage=page;
 if(!awards.length)return '<p class="profile-empty">No awards recorded.</p>';
 const rows=awards.slice(page*perPage,(page+1)*perPage).map(({key,year,title,team,source})=>{
  const date=source?'<a class="profile-award-source" href="'+escapeRoster(source)+'" target="_blank" rel="noopener noreferrer" title="Published award source">'+year+'</a>':'Season '+year;
  return '<tr><td>'+awardIcon(key)+escapeRoster(title)+'</td><td>'+escapeRoster(collegeTeam(team)?.city??(team||'—'))+'</td><td>'+date+'</td></tr>';
 }).join('');
 const nav=pages>1?'<div class="lobby-pager"><button type="button" class="quiet" data-profile-award-page="-1"'+(!page?' disabled':'')+'>Previous</button><span>'+(page+1)+' / '+pages+'</span><button type="button" class="quiet" data-profile-award-page="1"'+(page===pages-1?' disabled':'')+'>Next</button></div>':'';
 return '<table class="rows profile-awards"><thead><tr><th scope="col">Award</th><th scope="col">Club</th><th scope="col">Season</th></tr></thead><tbody>'+rows+'</tbody></table>'+nav;
}
function profileLevelStats(player,club,hall,history,prospect,tab){
 const id=player[3],sourceId=profileCollegeIdentity(player);
 const playingCollege=club?!!collegeTeam(club):L.college;
 const retiredPro=hall?.response==='retired';
 const college=tab==='college-stats'||(tab==='stats'&&playingCollege&&!retiredPro);
 const proHistory=L.college?season.pllPlayerHistory:season.playerHistory;
 const collegeHistory=L.college?season.playerHistory:season.collegePlayerHistory;
 const collegeRecord=collegeHistory?.[sourceId]??(!L.college&&sourceId!==id?season.playerHistory?.[sourceId]:null);
 const proRecord=proHistory?.[id]??proHistory?.['college-rookie:'+sourceId];
 const record=college?collegeRecord:proRecord;
 const archive=college?(prospect?.collegeCareer??prospect?.collegeStats):null;
 const published=college?publishedCollegeTotals(history):publishedPllTotals(history);
 const saved=record?.career??archive;
 const career=profileCareerTotals([saved,published]);
 const active=college===L.college&&!hall;
 const archivedYear=Object.keys(record?.bySeason??{}).map(Number).sort((a,b)=>b-a)[0];
 const currentYear=season.year||1,year=active?currentYear:archivedYear;
 return {college,last:record?.last,periods:[
  ['Last Game',record?.last],
  [year?'Season '+year:'Season',year?record?.bySeason?.[year]:null],
  ['Career',career],
  ['Since League Creation',saved]
 ]};
}

function renderPlayerProfile(){
 if(selectedProfile.edit)return renderPlayerEditor();
 const {player,club,tab,hall}=selectedProfile;
 const deal=!hall&&club&&!L.college?contractFor(player):null;
 const prospect=draftProfile(player[3]);
 const playerTraining=!hall&&club===season.club&&roster(club).some(row=>row[3]===player[3]);
 const history=realPlayerHistory(player),showAwards=tab==='awards';
 const induction=retiredProPlayer(player[3])?.inducted;
 const awards=[...profilePlayerAwards(player),...publishedProfileAwards(history)];
 if(induction)awards.unshift({key:'medal',year:induction,title:'PLL Hall of Fame',team:club});
 const {college,last,periods}=profileLevelStats(player,club,hall,history,prospect,tab);
 const stats=playerStatPeriods(periods)+'<p class="roster-note">Since League Creation counts '+(college?'college':'pro')+' games in this save.</p>';
 $('desk').innerHTML='<article class="card player-profile"><div class="profile-overview">'+
  '<div class="profile-header"><img class="player-portrait" src="'+(hall?hallPortrait(hall):playerPortrait(player,club))+'" alt=""><div><h2>#'+escapeRoster(player[0])+' '+escapeRoster(player[1])+'</h2><span>'+player[2]+' · '+(hall?.rating??overall(player))+' OVR · '+escapeRoster(hall?.clubName||(club?L.full(club):'Free agent'))+'</span></div>'+
  '<button class="quiet" id="profile-back" type="button">Back</button></div><div class="profile-details">'+
  (!hall?injuryProfileNote(player,club):'')+
  profileCollegeAndDraft(player,prospect,history,club)+
  (!hall&&L.college&&player[4]?'<p class="roster-note">'+collegeClasses[player[4]]+'</p>':'')+
  (hall?.response==='retired'?'<p class="roster-note">Retired after Season '+hall.year+' · '+proHallStatus(hall)+'</p>':'')+
  (deal?'<p class="roster-note">'+dollars(deal.annual)+' per year · Signed through Season '+deal.through+(expiresThisSeason(player)?' · Expiring':'')+'</p>':'')+
  (!hall&&club&&!L.college?capSummary(payroll(roster(club))):'')+
  '<p class="roster-note">'+playerBuild(player).slice(1,3).join(' · ')+'</p>'+
  (!hall&&club===season.club?'<div class="profile-morale">'+moraleBadge(individualMorale(player))+moraleChange(player)+'</div>':'')+
  '</div></div><nav class="profile-switch" aria-label="Player profile"><button type="button" class="quiet" data-profile-tab="college-stats" aria-label="College Stats" aria-pressed="'+(!showAwards&&college)+'">College</button>'+
  '<button type="button" class="quiet" data-profile-tab="pro-stats" aria-label="Pro Stats" aria-pressed="'+(!showAwards&&!college)+'">Pro</button>'+
  '<button type="button" class="quiet" data-profile-tab="awards" aria-pressed="'+showAwards+'">Awards ('+awards.length+')</button>'+
  profileTradeButton(selectedProfile)+profileTradeBlockButton(selectedProfile)+playerHallButton(player)+(playerTraining?'<button type="button" class="quiet" data-edit-player>Edit player</button>':'')+'</nav><div class="profile-body">'+
  (showAwards?profileAwardsTable(awards):stats)+'</div>'+
  '<div class="profile-footer"><p>'+(!last?'Last-game stats appear after a completed '+(college?'college':'pro')+' franchise game.':'Last appearance · Season '+last.year+' · '+last.matchup+' '+last.score)+'</p>'+
  (rosterStatus?'<p role="status">'+escapeRoster(rosterStatus)+'</p>':'')+
  (playerTraining?(L.college?'':'<button type="button" class="quiet" data-cut-player>Cut player</button>')+'<button type="button" class="quiet" data-profile-training>Training</button>':'')+'</div></article>';
}

// Draft changes stay here until Save. Never modify the shared league roster.
function renderPlayerEditor(){
 const {player,club,edit}=selectedProfile;
 const taken=roster(club).find(row=>row[3]!==player[3]&&Number(row[0])===Number(edit.number));
 const tones=coachSkin.map(([tone],i)=>'<button type="button" class="quiet" data-tone="'+i+'" aria-label="Skin tone '+(i+1)+'" aria-pressed="'+(i===edit.skin)+'" style="--tone:'+tone+'"></button>').join('');
 const adjust=(step,label)=>'<button type="button" class="quiet" data-number-step="'+step+'" aria-label="'+label+'">'+(step>0?'+':'−')+Math.abs(step)+'</button>';
 $('desk').innerHTML='<article class="card player-editor">'+
  '<header><h2>'+escapeRoster(player[1])+'</h2><button type="button" class="quiet" data-edit-cancel>Cancel</button></header>'+
  '<div class="editor-layout"><canvas width="42" height="42" id="edit-preview" aria-label="Player preview"></canvas><div>'+
  '<div class="edit-label">Skin tone</div><div class="edit-tones">'+tones+'</div>'+
  '<div class="edit-label">Jersey number</div><div class="edit-number">'+adjust(-10,'Subtract ten')+adjust(-1,'Subtract one')+
  '<output>#'+escapeRoster(edit.number)+'</output>'+adjust(1,'Add one')+adjust(10,'Add ten')+'</div></div></div>'+
  '<footer><span role="status">'+(taken?'Also worn by '+escapeRoster(taken[1]):'')+'</span><button type="button" class="primary" data-edit-save>Save changes</button></footer></article>';
 const team=L.team(club),c=$('edit-preview').getContext('2d');
 sprite(c,{x:12,y:37,facing:1,side:0,keeper:player[2]==='Goalie'},
  {...team,uniform:jerseyColors(team,'home')},false,false,0,[edit.number,...player.slice(1)],edit.skin);
}
function handlePlayerEdit(button){
 const profile=selectedProfile;
 if(!profile||profile.club!==season.club)return false;
 const {player,club}=profile,id=player[3];
 const data=button.dataset;
 if(data.editPlayer!==undefined){
  if(!roster(club).some(row=>row[3]===id))return false;
  profile.edit={number:String(player[0]),skin:playerTone(player)};
  rosterStatus='';
 }else if(!profile.edit)return false;
 else if(data.editCancel!==undefined){
  delete profile.edit;renderPlayerProfile();return true;
 }else if(data.editSave!==undefined){
  const {number,skin}=profile.edit;
  const updated=[number,...player.slice(1)];
  const rows=roster(club).map(row=>row[3]===id?updated:row);
  season.personnel={...season.personnel,roster:rows};
  (season.playerSkins??={})[id]=skin;
  profile.player=updated;
  delete profile.edit;
  rosterStatus=Franchise.save(activeSlot,season)?'Player saved.':'Changed in memory only. Storage unavailable.';
  renderPlayerProfile();return true;
 }else if(data.tone!==undefined)profile.edit.skin=Number(data.tone);
 else if(data.numberStep!==undefined){
  profile.edit.number=String((Number(profile.edit.number)+Number(data.numberStep)+100)%100);
 }else return false;
 renderPlayerEditor();
 const focus=data.tone!==undefined?'[data-tone="'+data.tone+'"]':data.numberStep?'[data-number-step="'+data.numberStep+'"]':'[data-tone][aria-pressed="true"]';
 $('desk').querySelector(focus)?.focus({preventScroll:true});
 return true;
}
