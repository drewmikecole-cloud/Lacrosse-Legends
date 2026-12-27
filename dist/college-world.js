'use strict';

const linkedCollegeSeasons=new WeakMap();
const linkedCollegeBoxes=new WeakMap();
const linkedCollegeAwards=new WeakMap();
const linkedCollegeRosters=new WeakMap();
const linkedCollegeBoards=new WeakMap();
const linkedDraftSpots={d1:44,d2:16,d3:12};

function linkedCollegeSeason(division,year=season.year||1){
 const league=NCAA_DIVISIONS[division],currentYear=season.year||1;
 if(L===league&&year===currentYear)return season;
 const recorded=season.collegeResults?.[division+':'+year];
 if(recorded)return recorded;
 const complete=year<currentYear||season.finished||inPostseason(season);
 const weeks=complete?COLLEGE_SEASON[division].games:
  Math.floor(season.week/regularSeasonLength(season)*COLLEGE_SEASON[division].games);
 const key=division+':'+year+':'+weeks;
 const cache=linkedCollegeSeasons.get(season)??new Map();
 linkedCollegeSeasons.set(season,cache);
 if(cache.has(key))return cache.get(key);
 const results={...league.getNew(league.teams[0].id),year,week:weeks,parallel:true};
 const strength=new Map(league.teams.map(team=>[team.id,team.rating+(portraitSeed(team.id+':form:'+year)%13)-6]));
 const play=(a,b,seed)=>{
  const random=leaderRandom(division+':'+year+':'+seed+':'+a+':'+b);
  const x=Math.max(2,Math.round(9+random()*10+(strength.get(a)-strength.get(b))*.37));
  const y=Math.max(2,Math.round(8+random()*10+(strength.get(b)-strength.get(a))*.37));
  return {a,b,x:x+(x===y?1:0),y};
 };
 for(const [week,games] of league.roundsFor(results).slice(0,weeks).entries()){
  for(const [index,[a,b]] of games.entries())results.regular.push(play(a,b,'week:'+week+':'+index));
 }
 if(complete){
  for(let stage=0;stage<=finalPlayoffStage(results);stage++){
   for(const game of collegePostseason(results,league).rounds[stage]??[]){
    if(game.a&&game.b)results.playoffs.push({...game,...play(game.a,game.b,'stage:'+stage)});
   }
  }
  const final=results.playoffs.at(-1);
  results.champion=final?.x>final?.y?final.a:final?.b;
  results.finished=true;
 }
 cache.set(key,results);
 return results;
}

function archiveLinkedCollegeSeason(){
 if(!L.college||!season.finished)return;
 const year=season.year||1,key=L.division+':'+year;
 const players=Object.fromEntries(L.teams.map(team=>[team.id,roster(team.id).filter(row=>season.playerHistory?.[row[3]]?.bySeason?.[year]).map(row=>row.slice(0,4))]));
 (season.collegeResults??={})[key]={club:season.club,year,week:season.week,collegeCalendar:season.collegeCalendar,players,
  collegeSchedule:season.collegeSchedule,regular:season.regular,playoffs:season.playoffs,finished:true,champion:season.champion};
}

function linkedCollegeRoster(club,year=season.year||1){
 const division=collegeLeagueForClub(club).division;
 const imported=season.collegeRosterSeeds?.[division];
 const from=imported?.year<=year?imported.year:1;
 const cache=linkedCollegeRosters.get(season)??new Map();
 linkedCollegeRosters.set(season,cache);
 const key=club+':'+year+':'+from;
 if(cache.has(key))return cache.get(key);
 const source=(from===imported?.year?imported.teams[club]:null)??baseCollegeRoster(club,true,COLLEGE_ROSTER_YEAR);
 const players=source.map((row,index)=>{
  const pos=positionNames[row[2]]??row[2],classYear=Math.min(4,Math.max(1,row[4]||1));
  const age=classYear+year-from;
  if(age<=4)return [row[0],row[1],pos,row[3],age,...row.slice(5)];
  const arrival=year-(age-5)%4;
  const recruit=collegePlayer(club,pos,index+1,arrival,1+(age-5)%4,true);
  recruit[0]=row[0];
  return recruit;
 });
 cache.set(key,players);
 return players;
}

function linkedCollegeBoxCache(results,league){
 let cache=linkedCollegeBoxes.get(results);
 if(cache)return cache;
 const year=results.year;
 const rosterFor=team=>linkedCollegeRoster(team,year);
 const rating=basePlayerOverall;
 const lineupFor=team=>lineup(team,[...rosterFor(team)].sort((a,b)=>rating(b)-rating(a)))
  .map((row,index)=>row??[String(90+index),'Reserve '+roles[index],roles[index],team+'-reserve-'+index]);
 const fixtures=[...results.regular,...results.playoffs];
 const boxes=new Map();
 cache={teams:new Map(),box(index){
  if(!boxes.has(index))boxes.set(index,simulateLeaderGame(fixtures[index],index,{
   year,league,rosterFor,lineupFor,rating,drawFor:team=>rosterFor(team).find(row=>row[2]==='Faceoff'),rookieFor:()=>false
  }));
  return boxes.get(index);
 }};
 linkedCollegeBoxes.set(results,cache);
 return cache;
}

function linkedCollegeTeamStats(club,year=season.year||1){
 const league=collegeLeagueForClub(club);
 const results=linkedCollegeSeason(league.division,year);
 if(!results.parallel)return null;
 const cache=linkedCollegeBoxCache(results,league);
 if(cache.teams.has(club))return cache.teams.get(club);
 const totals=new Map();
 [...results.regular,...results.playoffs].forEach((game,index)=>{
  if(game.a!==club&&game.b!==club)return;
  for(const line of cache.box(index)){
   if(line.team!==club)continue;
   const total=totals.get(line.id)??{};
   addPlayerTotals(total,line);
   totals.set(line.id,total);
  }
 });
 cache.teams.set(club,totals);
 return totals;
}

function linkedCollegeAwardEdition(league,year){
 const results=linkedCollegeSeason(league.division,year);
 if(!results.parallel||!results.finished)return null;
 if(linkedCollegeAwards.has(results))return linkedCollegeAwards.get(results);
 const cache=linkedCollegeBoxCache(results,league);
 const rosterFor=team=>linkedCollegeRoster(team,year);
 const edition=buildAwardEdition(league,results,results.regular.map((_,index)=>cache.box(index)),{
  rosterFor,coachFor:()=>({name:'Head coach'})
 });
 if(edition.championship){
  const index=results.playoffs.findIndex(game=>game.stage===finalPlayoffStage(results));
  const club=edition.championship.champion;
  const best=cache.box(results.regular.length+index).filter(line=>line.team===club)
   .sort((a,b)=>awardImpact(b)-awardImpact(a))[0];
  const player=rosterFor(club).find(row=>row[3]===best?.id);
  if(player)edition.championship.mvp={player};
 }
 linkedCollegeAwards.set(results,edition);
 return edition;
}

function collegeProspectAwards(prospect){
 if(!prospect?.sourceId||!prospect.school)return [];
 if(prospect.collegeAwards)return prospect.collegeAwards;
 const league=collegeLeagueForClub(prospect.school);
 const honors=[];
 const ids=new Set([prospect.sourceId]);
 for(let year=prospect.year-1;year>=Math.max(1,prospect.year-4);year--){
  const archived=season.awardsHistory?.[year];
  const edition=archived?.awardDivision===league.division?archived:prospect.linked&&
   linkedCollegeRoster(prospect.school,year).some(row=>ids.has(row[3]))&&linkedCollegeAwardEdition(league,year);
  if(edition)honors.push(...playerAwardsFromEdition(edition,year,ids,prospect.name,league));
 }
 return honors;
}

function linkedCollegeProspects(year){
 const cache=linkedCollegeBoards.get(season)??new Map();
 linkedCollegeBoards.set(season,cache);
 if(cache.has(year))return cache.get(year);
 const candidates=Object.entries(NCAA_DIVISIONS).flatMap(([division,league])=>{
  const origin=year-1;
  if(season.collegeResults?.[division+':'+origin]||L===league&&origin===(season.year||1))return [];
  return league.teams.flatMap(team=>linkedCollegeRoster(team.id,origin).filter(row=>row[4]>=4).map(row=>{
   const ovr=clamp(basePlayerOverall(row)-(division==='d3'?4:division==='d2'?2:0),65,90);
   return {id:'linked-rookie:'+year+':'+row[3],sourceId:row[3],school:team.id,college:team.city,name:row[1],position:row[2],
    year,ovr,potential:Math.min(97,ovr+6+portraitSeed(row[3])%5),linked:true};
  }).sort((a,b)=>b.ovr-a.ovr||b.potential-a.potential||a.id.localeCompare(b.id)).slice(0,2))
   .sort((a,b)=>b.ovr-a.ovr||b.potential-a.potential||a.id.localeCompare(b.id)).slice(0,linkedDraftSpots[division]);
 });
 cache.set(year,candidates);
 return candidates;
}

function collegeProspectCareer(prospect){
 if(prospect.collegeCareer)return prospect.collegeCareer;
 const latest=collegeProspectStats(prospect);
 if(!prospect.linked)return latest;
 const seasons=[latest];
 for(let year=prospect.year-2;year>=Math.max(1,prospect.year-4);year--){
  if(!linkedCollegeRoster(prospect.school,year).some(row=>row[3]===prospect.sourceId))break;
  seasons.push(linkedCollegeTeamStats(prospect.school,year)?.get(prospect.sourceId));
 }
 return profileCareerTotals(seasons);
}

function collegeProspectStats(prospect){
 if(prospect.collegeStats)return prospect.collegeStats;
 const played=prospect.sourceId&&(L.college?season.playerHistory:season.collegePlayerHistory)?.[prospect.sourceId]?.career;
 if(played?.games)return played;
 if(!prospect.linked||!prospect.school)return null;
 return linkedCollegeTeamStats(prospect.school,prospect.year-1)?.get(prospect.sourceId)??null;
}
