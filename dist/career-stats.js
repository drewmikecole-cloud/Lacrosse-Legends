'use strict';

const CAREER_STAT_LEVELS={highSchool:'High School',college:'College',pro:'Pro'};
let careerStatLevel='college',careerStatYear=null,careerCollegeAwardsPage=null;

function restoreCareerStatLevel(state){
 careerStatLevel=state?.entry?'highSchool':state&&League.team(state.club)?'pro':'college';
 careerStatYear=null;careerCollegeAwardsPage=null;
}
function careerStageStats(state){
 if(state.stageStats)return state.stageStats;
 const phases={college:{total:{},years:{}},pro:{total:{},years:{}}};
 const active=collegeTeam(state.club)?'college':'pro';
 const phase=phases[active],year=state.year||1;
 if(state.seasonTotals?.games){
  phase.years[year]={...state.seasonTotals};
  phase.last=state.last?{...state.last}:undefined;
 }
 if(active==='college'&&!state.entry){
  phase.total={...state.totals};
  phase.grades=state.teammateGrades?{...state.teammateGrades}:undefined;
 }else if(active==='pro'&&!state.entry){
  phase.total={...state.seasonTotals};
  const known=state.seasonTotals?.games||0,total=state.totals?.games||0;
  const grades=state.teammateGrades;
  if(grades)phase.grades={career:grades.season,games:grades.seasonGames,season:grades.season,seasonGames:grades.seasonGames};
  if(year===1&&total>known){
   // A first-year pro save only has one possible pro season to subtract.
   phases.college.total=Object.fromEntries(Object.entries(state.totals)
    .filter(([,value])=>Number.isFinite(value))
    .map(([key,value])=>[key,Math.max(0,value-(state.seasonTotals?.[key]||0))]));
   if(!known&&state.last)phases.college.last={...state.last};
  }else if(year>1&&total>known)state.unassignedCareerGames=total-known;
 }
 state.stageStats=phases;
 return phases;
}
function recordCareerStageGame(state,line){
 const phase=careerStageStats(state)[collegeTeam(state.club)?'college':'pro'];
 const year=state.year||1;
 phase.last={...line,teammateGrade:state.last.teammateGrade};
 addPlayerTotals(phase.total,line);
 addPlayerTotals(phase.years[year]??={},line);
 if(Number.isFinite(state.last.teammateGrade)){
  const grades=phase.grades??={career:0,games:0,yearScores:{}};
  grades.yearScores??={};
  const yearGrade=grades.yearScores[year]??={score:0,games:0};
  grades.career+=state.last.teammateGrade;
  grades.games++;
  yearGrade.score+=state.last.teammateGrade;
  yearGrade.games++;
 }
}
function careerLevelGradeMarkup(phase,year,last){
 const grades=phase.grades,season=grades?.yearScores?.[year];
 return careerGradeSummary({last,teammateGrades:grades&&{
  career:grades.career,games:grades.games,season:season?.score,seasonGames:season?.games
 }});
}
function careerCollegeHonors(state){
 const seasons=(state.careerHistory??[]).filter(edition=>edition.college);
 if(state.finished&&collegeTeam(state.club))seasons.push(careerSeasonSummary(state,careerLeague(state)));
 return seasons.reverse().flatMap(edition=>{
  const league=franchiseLeague(edition.club);
  const awards=seasonAwardList(league,{awardDivision:edition.awardDivision,winners:edition.awards});
  const honors=awards.filter(([key])=>edition.awards[key]?.id===CAREER_PLAYER).map(([key,title])=>[key,title]);
  for(const honor of edition.allAmericans??[])if(honor.id===CAREER_PLAYER)honors.push(['all-america',collegeAllAmericaTitle(honor.tier)]);
  if(edition.championship?.mvp?.player[3]===CAREER_PLAYER)honors.push(['tournament',championshipPlayerTitle(edition.club)]);
  return honors.map(([key,title])=>({key,title,club:edition.club,year:edition.year,division:league.divisionLabel}));
 });
}
function careerCollegeHonorsMarkup(state){
 const awards=careerCollegeHonors(state);
 const pages=Math.max(1,Math.ceil(awards.length/4));
 careerCollegeAwardsPage=clamp(careerCollegeAwardsPage,0,pages-1);
 const start=careerCollegeAwardsPage*4;
 return (awards.length?careerTable(['College Award','Program','Year'],awards.slice(start,start+4).map(award=>
  '<tr><td>'+awardIcon(award.key)+escapeRoster(award.title)+'</td><td>'+escapeRoster(collegeTeam(award.club).city)+' · '+award.division+'</td><td>'+
  (CAREER_CLASSES[award.year]??award.year)+'</td></tr>')):'<p class="roster-note">No college awards earned yet.</p>')+
  (pages>1?'<div class="lobby-pager"><button class="quiet" data-career-college-honors="-1"'+(!careerCollegeAwardsPage?' disabled':'')+
   '>Previous</button><span>'+(careerCollegeAwardsPage+1)+' / '+pages+'</span><button class="quiet" data-career-college-honors="1"'+(careerCollegeAwardsPage+1===pages?' disabled':'')+'>Next</button></div>':'');
}
function careerSeasonStatEntries(state,level){
 const phase=careerStageStats(state)[level],college=level==='college';
 const records=new Map();
 for(const season of state.careerHistory??[]){
  if(Boolean(season.college)!==college)continue;
  records.set(season.year,{year:season.year,club:season.club,stats:season.stats??{},last:season.last});
 }
 for(const [key,stats] of Object.entries(phase.years)){
  const year=Number(key),record=records.get(year);
  if(!record||(stats.games??0)>=(record.stats.games??0))records.set(year,{...record,year,stats});
 }
 if(!state.entry&&Boolean(collegeTeam(state.club))===college){
  const year=state.year||1,stats=state.seasonTotals??{};
  records.set(year,{year,club:state.club,stats,last:stats.games?state.last:undefined});
 }
 return [...records.values()].sort((a,b)=>b.year-a.year);
}

function careerStatSeasonLabel(level,year){
 return level==='college'?(CAREER_CLASSES[year]??'Season '+year):'Season '+year;
}

function renderCareerStats(state){
 const levels=Object.entries(CAREER_STAT_LEVELS).map(([key,label])=>
  '<button class="quiet" type="button" data-career-stat-level="'+key+'" aria-pressed="'+(careerStatLevel===key)+'">'+label+'</button>').join('');
 let heading='',body;
 const collegeView=careerStatLevel==='college';
 const showHonors=collegeView&&careerCollegeAwardsPage!==null;
 if(showHonors)body=careerCollegeHonorsMarkup(state);
 else if(careerStatLevel==='highSchool'){
  const showcase=state.showcase;
  body=showcase?'<p class="roster-note">State Championship · '+showcase.scores.join('–')+' · Recruit grade '+showcase.grade+'/100</p>'+
   playerStatPeriods([['State Final',showcase.stats]]):'<p class="roster-note">The State Championship box score appears here after the showcase.</p>';
 }else{
  const phase=careerStageStats(state)[careerStatLevel],entries=careerSeasonStatEntries(state,careerStatLevel);
  const index=Math.max(0,entries.findIndex(entry=>entry.year===careerStatYear));
  const current=entries[index],year=current?.year;
  const name=careerStatSeasonLabel(careerStatLevel,year);
  if(current)heading='<div class="career-season-picker"><button type="button" class="quiet" data-career-stat-step="1" aria-label="Older season"'+
   (index>=entries.length-1?' disabled':'')+'>‹</button><select id="career-stat-year" aria-label="Stats season">'+entries.map(entry=>
   '<option value="'+entry.year+'"'+(entry.year===year?' selected':'')+'>'+escapeRoster(careerStatSeasonLabel(careerStatLevel,entry.year)+
    (entry.club?' · '+franchiseLeague(entry.club).team(entry.club).city:''))+'</option>').join('')+'</select>'+
   '<button type="button" class="quiet" data-career-stat-step="-1" aria-label="Newer season"'+(!index?' disabled':'')+'>›</button></div>';
  const archiveTotal=profileCareerTotals(entries.map(entry=>entry.stats))??{};
  const total=(archiveTotal.games??0)>(phase.total.games??0)?archiveTotal:phase.total;
  const periods=current?[[name,{games:0,...current.stats}]]:[];
  if(current?.last)periods.push(['Last Game',current.last]);
  periods.push([CAREER_STAT_LEVELS[careerStatLevel]+' Total',total]);
  body=current||total.games?careerLevelGradeMarkup(phase,year,current?.last)+playerStatPeriods(periods):
   '<p class="roster-note">Season stats appear after your first '+CAREER_STAT_LEVELS[careerStatLevel].toLowerCase()+' game.</p>';
  if(state.unassignedCareerGames)body+='<p class="roster-note">Combined totals from some earlier games were saved without a league breakdown.</p>';
 }
 return '<section class="card career-content career-stats-sheet"><header class="matchup-header"><h2>Player Stats</h2>'+heading+'</header>'+
  '<div class="career-stat-levels" role="group" aria-label="Competition level">'+levels+'</div>'+(collegeView?'<div class="career-stat-levels" aria-label="College record"><button type="button" class="quiet" data-career-college-record="stats" aria-pressed="'+!showHonors+'">College Stats</button><button type="button" class="quiet" data-career-college-record="awards" aria-pressed="'+showHonors+'">College Awards</button></div>':'')+body+'</section>';
}
