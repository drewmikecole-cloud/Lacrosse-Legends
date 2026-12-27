'use strict';

const careerRoleLabels={starter:'Starter',rotation:'Rotation',reserve:'Reserve'};
const CAREER_STARTER_TRUST=78,CAREER_ROTATION_TRUST=52,CAREER_ROTATION_GAP=7;
const CAREER_ROLE_RULES={
 starter:{automatic:CAREER_STARTER_TRUST,request:68,ratingGap:0},
 rotation:{automatic:CAREER_ROTATION_TRUST,request:42,ratingGap:CAREER_ROTATION_GAP}
};
const CAREER_ROLE_ORDER=['reserve','rotation','starter'];

function careerDepthFromOffer(offer){
 // Preserve the role promised by a recruiting offer until the player builds more trust.
 const cap=offer.role==='reserve'?CAREER_ROTATION_TRUST-1:offer.role==='rotation'?CAREER_STARTER_TRUST-1:100;
 return {trust:Math.min(offer.trust,cap)};
}
function careerCoachTrust(state){
 const trust=state.depth?.trust;
 return Number.isFinite(trust)?clamp(trust,0,100):collegeTeam(state.club)?CAREER_ROTATION_TRUST-1:CAREER_STARTER_TRUST;
}
function careerDepthTarget(state){
 const college=collegeTeam(state.club);
 const team=college??franchiseLeague(state.club).team(state.club);
 const players=state.personnel?.roster??(college?baseCollegeRoster(state.club,state.namePool===2,state.collegeRosterYear):baseRoster(state.club));
 const positionRatings=players.filter(row=>eligibleForRole(row,state.player[2])).map(basePlayerOverall).sort((a,b)=>b-a);
 return Math.max(team.rating>=78?77:70,(positionRatings[2]??team.rating)-4);
}
function careerRole(state){
 const trust=careerCoachTrust(state);
 if(trust>=CAREER_STARTER_TRUST)return 'starter';
 const approved=state.depth?.requestedRole;
 if(approved==='starter'&&trust>=CAREER_ROLE_RULES.starter.request)return 'starter';
 if(trust>=CAREER_ROTATION_TRUST||approved==='rotation'&&trust>=CAREER_ROLE_RULES.rotation.request)return 'rotation';
 return 'reserve';
}
function careerRoleQuarter(role){
 return role==='starter'?1:role==='rotation'?3:4;
}
function requestCareerRole(state,role){
 if(state.entry||state.finished||careerInjury(state)||!Object.hasOwn(CAREER_ROLE_RULES,role))return '';
 const current=careerRole(state);
 if(CAREER_ROLE_ORDER.indexOf(role)<=CAREER_ROLE_ORDER.indexOf(current))return 'You already have that much playing time.';
 const rule=CAREER_ROLE_RULES[role],trust=careerCoachTrust(state);
 const rating=careerOverall(state.training?.[CAREER_PLAYER]??{},state.baseOverall);
 const target=careerDepthTarget(state)-rule.ratingGap;
 if(trust<rule.request)return 'Show me a little more. Ask again at '+rule.request+'% coach trust.';
 if(rating<target)return 'Reach '+target+' OVR for an early promotion. At '+rule.automatic+'% trust, I’ll move you up automatically.';
 state.depth??={trust};
 state.depth.requestedRole=role;
 const response=role==='starter'?'You’ll start the next game.':'You’re in the rotation. Be ready for the second half.';
 return saveCareer()?response:response+' Browser storage is unavailable.';
}
function updateCareerDepth(state,line){
 const performance=(line.goals||0)*3+(line.assists||0)*2+(line.caused||0)*2+(line.checks||0)*.7+(line.balls||0)-(line.turnovers||0);
 const prep=currentPreparation(undefined,state);
 const change=clamp(Math.round(2+(prep?.practice&&prep?.press?2:0)+(prep?.practice==='goal'?1:0)+performance*1.55),-6,14);
 const trust=careerCoachTrust(state);
 state.depth??={};
 state.depth.trust=clamp(trust+change,0,100);
}

function renderCareerCoach(state,league){
 const club=state.club,coach=sharedClubCoachName(club);
 const trust=careerCoachTrust(state),role=careerRole(state),injury=careerInjury(state);
 const chemistry=careerChemistry(state);
 const target=careerDepthTarget(state);
 const unavailable=state.finished?'Requests reopen next season.':injury?'Get cleared to play before asking for a new role.':'';
 const options=Object.entries(CAREER_ROLE_RULES).map(([key,{request,automatic,ratingGap}])=>{
  const current=CAREER_ROLE_ORDER.indexOf(key)<=CAREER_ROLE_ORDER.indexOf(role);
  const label=key==='starter'?'Ask to Start':'Ask to Join Rotation';
  const requirements='Early request: '+request+'% trust + '+(target-ratingGap)+' OVR';
  return '<section class="career-coach-option"><h3>'+careerRoleLabels[key]+'</h3><p>'+requirements+'</p><p>Automatic at '+automatic+'% trust</p>'+
   '<button type="button" class="quiet" data-career-role="'+key+'"'+(current||unavailable?' disabled':'')+'>'+
   (current?(key===role?'Current role':'Already exceeded'):label)+'</button></section>';
 }).join('');
 return '<article class="card career-content career-coach"><header class="matchup-header"><h2 id="career-coach-title" tabindex="-1">Coach Profile</h2><button class="quiet career-chemistry-link" type="button" data-career-tab="chemistry">Chemistry</button></header>'+
  '<div class="career-coach-body"><section class="career-coach-identity">'+coachPortraitMarkup()+
  '<div><h3>'+escapeRoster(coach)+'</h3><p>'+escapeRoster(league.full(club))+' · '+clubCoachBaseline(club,league)+' Coach OVR · '+chemistry.coachScore+'% chemistry</p></div></section>'+
  '<div class="career-coach-trust"><label for="career-trust-meter">Coach trust <strong>'+trust+'%</strong></label>'+
  '<meter id="career-trust-meter" min="0" max="100" value="'+trust+'"></meter><b>'+careerRoleLabels[role]+'</b></div>'+
  '<div class="career-coach-options">'+options+'</div>'+
  (unavailable?'<p class="roster-note">'+unavailable+'</p>':'')+'</div></article>';
}
