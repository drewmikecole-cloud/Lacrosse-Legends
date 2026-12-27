'use strict';

let clubProfile=null;
const CLUB_ROSTER_PAGE_SIZE=5;

function clubProfileButton(id,label,cssClass='club-profile-link'){
 return '<button type="button" class="'+cssClass+'" data-club-profile="'+escapeRoster(id)+
  '" aria-label="View '+escapeRoster(L.full(id))+' roster and coach">'+label+'</button>';
}
function openClubProfile(id){
 if(!season||!L.team(id))return;
 const from=['club-profile','relocation'].includes(view)?clubProfile?.from??'gameday':view;
 clubProfile={id,from,page:0,position:''};
 view='club-profile';
 render();
 $('desk').querySelector('[data-club-back]')?.focus({preventScroll:true});
}
function renderClubProfile(){
 const {id,page,position}=clubProfile;
 const team=L.team(id);
 const ownClub=id===season.club;
 const staff=ownClub?null:cpuCoachAssignment(id);
 const vacant=!ownClub&&season.coaching?.vacancies?.[id];
 const coach=ownClub?season.coach||'Coach':vacant?'Position open':staff.name;
 const coachLabel=staff?.hiredAfter?'Hired after Season '+staff.hiredAfter:'Head coach';
 const coachRating=franchiseCoachRating(id);
 const tactics=staff&&!vacant?'<span>'+coachTactics(staff.name).label+'</span>':'';
 const lastReview=ownClub?season.coachCareer?.lastReview:vacant?null:staff?.lastReview;
 const lineup=matchLineup(id);
 const starterIds=new Set(lineup.map(player=>player[3]));
 const specialist=faceoffSpecialist(id);
 const all=roster(id);
 const players=sortRosterPositions(all.filter(row=>!position||row[2]===position),
  (a,b)=>Number(starterIds.has(b[3]))-Number(starterIds.has(a[3]))||overall(b)-overall(a)||a[1].localeCompare(b[1]));
 const pages=Math.max(1,Math.ceil(players.length/CLUB_ROSTER_PAGE_SIZE));
 const current=clamp(page,0,pages-1);
 clubProfile.page=current;
 const rows=groupedRosterRows(players.slice(current*CLUB_ROSTER_PAGE_SIZE,(current+1)*CLUB_ROSTER_PAGE_SIZE),(player,tr)=>{
  const role=starterIds.has(player[3])?'Starter':specialist?.[3]===player[3]?'Draw specialist':'Bench';
  return tr+'<td><button type="button" class="club-player-link" data-player-profile="'+escapeRoster(player[3])+
   '" data-profile-club="'+id+'"><img src="'+playerPortrait(player,id)+'" alt=""><span>'+escapeRoster(player[1])+'</span></button></td>'+
   '<td>'+escapeRoster(player[0])+'</td>'+rosterPositionCell(player)+'<td>'+overall(player)+'</td><td>'+role+'</td></tr>';
 });
 const pager=pages>1?'<div class="lobby-pager"><button type="button" class="quiet" data-club-page="-1"'+(current===0?' disabled':'')+'>Previous</button>'+
  '<span aria-live="polite">'+(current+1)+' / '+pages+'</span><button type="button" class="quiet" data-club-page="1"'+(current===pages-1?' disabled':'')+'>Next</button></div>':'';
 $('desk').innerHTML='<article class="card club-profile"><header class="lobby-card-header"><div>'+mark(id)+
  '<h2>'+(L.college?collegeRankBadge(L,season,id):'<span class="college-rank">'+teamRankLabel(teamRankings(season,L).find(rank=>rank.id===id))+'</span> ')+escapeRoster(L.full(id))+'</h2></div><div class="club-profile-actions">'+
  (canRelocateClub(id)?'<button type="button" class="quiet" data-relocation-action="open">Relocate</button>':'')+
  '<button type="button" class="quiet" data-club-schedule="'+escapeRoster(id)+'">Schedule</button>'+
  '<button type="button" class="quiet" data-club-back>Back</button></div></header>'+
  (clubProfile.relocationNotice?'<p class="roster-note" role="status">'+escapeRoster(clubProfile.relocationNotice)+'</p>':'')+
  '<div class="club-profile-summary" style="--club-jersey:'+jerseyColors(team,'home').jersey+'"><div><span>'+coachLabel+'</span><strong>'+escapeRoster(coach||'Unlisted')+(vacant?'':' · '+coachRating+' OVR')+
  '</strong>'+tactics+'</div><div><span>Record</span><strong>'+seasonRecord(id)+'</strong></div><div><span>Team OVR</span><strong>'+franchiseTeamRating(id,lineup)+'</strong><span>'+lineupOverall(lineup)+' lineup OVR</span></div></div>'+clubStyleMarkup(id)+(L.college?'':capSummary(payroll(all)))+
  rosterPositionTabs(all,position,'data-club-position')+
  '<table class="rows"><thead><tr><th scope="col">Player</th><th scope="col">#</th><th scope="col">Pos</th><th scope="col">OVR</th><th scope="col">Lineup</th></tr></thead><tbody>'+
  (rows||'<tr><td colspan="5">No players at this position</td></tr>')+'</tbody></table>'+pager+'</article>';
}
