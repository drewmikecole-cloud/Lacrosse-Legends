'use strict';

const CAREER_OFFERS_PER_PAGE=4;
let careerOfferPage=0,careerOfferDivision='';
function resetCareerOffers(){careerOfferPage=0;careerOfferDivision='';}

function canEnterTransferPortal(state){
 return Boolean(state?.finished&&!state.entry&&collegeTeam(state.club)&&state.year>=1&&state.year<=4);
}

function transferRecruitGrade(state,rating){
 const stats=state.seasonTotals??{},games=stats.games||0;
 const impact=(stats.goals||0)*3+(stats.assists||0)*2+(stats.balls||0)*.85+
  (stats.caused||0)*(state.player[2]==='Defense'?3:2)+(stats.checks||0)*.45-(stats.turnovers||0)*1.2;
 const production=impact/Math.max(4,games);
 const performance=production>0?46*production/(production+5):Math.max(-20,production*4);
 return clamp(Math.round(25+(rating-65)*1.15+performance+Math.min(games,12)*.7),0,100);
}

function buildCareerOffers({grade,player,rating,currentClub=null,games=0,year=0}){
 const transfer=!!currentClub;
 const key=player[1]+'-'+player[2]+'-'+grade+'-'+(currentClub??'showcase')+'-'+year;
 const ceiling=grade>=80?82:grade>=62?79:grade>=40?77:75;
 const counts={
  d1:grade>=80?7:grade>=55?5:grade>=35?3:2,
  d2:grade>=60?6:5,
  d3:grade>=45?6:5
 };
 return Object.entries(NCAA_DIVISIONS).flatMap(([division,league])=>{
  const limit=counts[division]-(transfer&&division!=='d1'?1:0);
  const candidates=league.teams.filter(team=>team.id!==currentClub)
   .map(team=>{
    const starterTarget=careerDepthTarget({club:team.id,player,namePool:2,collegeRosterYear:COLLEGE_ROSTER_YEAR});
    const interest=(ceiling-team.rating)*1.4+(rating-starterTarget)*1.15+
     portraitSeed(key+team.id)%19-(team.rating>ceiling?18:0);
    const strength=team.rating>=78?3:0;
    const trust=clamp(Math.round(24+(grade-(team.rating-70)*3)*.66+(rating-starterTarget)*1.02),12,94);
    const qualifies=transfer?games>=5&&grade>=(strength?87:74):!strength&&grade>=84;
    const starter=qualifies&&trust>=CAREER_STARTER_TRUST&&rating>=starterTarget+strength;
    const role=starter?'starter':trust>=CAREER_ROTATION_TRUST&&rating>=starterTarget-CAREER_ROTATION_GAP?'rotation':'reserve';
    return {club:team.id,trust,role,starterTarget,interest,rating:team.rating};
   }).filter(team=>team.rating<=ceiling).sort((a,b)=>b.interest-a.interest||b.rating-a.rating||a.club.localeCompare(b.club));
  // Keep a mix of programs near the player's level and programs with a clearer path to minutes.
  const ambitious=[...candidates].filter(team=>team.rating>=ceiling-2)
   .sort((a,b)=>b.interest-a.interest).slice(0,Math.floor(limit/2));
  return [...ambitious,...candidates.filter(team=>!ambitious.includes(team))].slice(0,limit)
   .map(({club,trust,role,starterTarget})=>({club,trust,role,starterTarget}));
 });
}

function careerOffers(grade,player,rating){
 return buildCareerOffers({grade,player,rating});
}
function transferCareerOffers(state){
 const rating=careerOverall(state.training?.[CAREER_PLAYER]||{},state.baseOverall);
 const grade=transferRecruitGrade(state,rating);
 return {rating,grade,offers:buildCareerOffers({
  grade,rating,player:state.player,games:state.seasonTotals?.games||0,currentClub:state.club,year:state.year
 })};
}

function offerStatLine(stats){
 return (stats.goals||0)+' G · '+(stats.assists||0)+' A · '+(stats.balls||0)+' GB · '+(stats.caused||0)+' CTO';
}
function careerOfferCards(offers,transfer=false){
 const divisions=[['','All'],...Object.entries(collegeDivisionShort)];
 const tabs=divisions.map(([division,label])=>{
  const count=division?offers.filter(offer=>collegeLeagueForClub(offer.club)?.division===division).length:offers.length;
  return '<button type="button" class="quiet" data-career-offer-division="'+division+'" aria-pressed="'+(division===careerOfferDivision)+'">'+label+' · '+count+'</button>';
 }).join('');
 const shown=offers.filter(offer=>!careerOfferDivision||collegeLeagueForClub(offer.club)?.division===careerOfferDivision);
 const pageSize=transfer&&matchMedia('(max-height:560px) and (orientation:portrait)').matches?2:CAREER_OFFERS_PER_PAGE;
 const pages=Math.max(1,Math.ceil(shown.length/pageSize));
 careerOfferPage=clamp(careerOfferPage,0,pages-1);
 const start=careerOfferPage*pageSize;
 const verb=transfer?'Transfer':'Commit';
 return '<nav class="league-pick career-offer-divisions" aria-label="Filter offers by division">'+tabs+'</nav><div class="career-offers">'+shown.slice(start,start+pageSize).map(({club,role,starterTarget})=>{
  const league=collegeLeagueForClub(club),team=league.team(club);
  const level=team.rating>=78?'Top':team.rating>=75?'Established':'Developing';
  return '<section class="career-offer" style="'+teamMatchupColors(team)+'">'+league.badge(club)+'<div><h2>'+collegeRankBadge(league,null,club)+escapeRoster(team.city)+
   '</h2></div><div class="career-offer-details"><p>'+collegeDivisionShort[league.division]+' · '+level+'</p><p>'+careerRoleLabels[role]+(starterTarget?' · '+starterTarget+' OVR':'')+
   '</p></div><button class="primary" data-franchise="'+(transfer?'career-transfer':'career-commit')+'" data-team="'+club+'" aria-label="'+verb+' to '+
   escapeRoster(collegeFull(club))+'">'+verb+'</button></section>';
 }).join('')+(shown.length?'':'<p class="roster-note">No offers in this division.</p>')+'</div><footer class="career-offer-footer">'+
  '<div class="sub-pages"><button class="quiet" data-career-offer-page="-1"'+(!careerOfferPage?' disabled':'')+' aria-label="Previous offers">‹</button><span>'+
  (careerOfferPage+1)+' / '+pages+'</span><button class="quiet" data-career-offer-page="1"'+(careerOfferPage===pages-1?' disabled':'')+' aria-label="Next offers">›</button></div>'+
  (transfer?'<button class="quiet" data-franchise="career-advance" data-path="'+(playerCareer.year===4?'fifth':'next')+'">Stay at '+escapeRoster(collegeTeam(playerCareer.club).city)+'</button>':'')+
  '</footer>';
}

function careerPortalMarkup(state){
 const {rating,grade,offers}=transferCareerOffers(state);
 const stats=state.seasonTotals??{};
 return '<article class="card career-content career-showcase career-transfer-offers"><header class="matchup-header"><h1>Transfer Portal</h1>'+
  '<button class="quiet" type="button" data-career-tab="overview">Back</button></header>'+
  '<p class="career-showcase-result">'+rating+' OVR · '+(stats.games||0)+' GP · '+offerStatLine(stats)+' · '+grade+'/100 market grade · '+offers.length+' offers</p>'+
  careerOfferCards(offers,true)+'</article>';
}
