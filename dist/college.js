'use strict';

// 2026 Division I program directory. College identifiers are distinct from PLL club IDs.
const additionalPrograms=[
 ['America East','#205f65','ALB:Albany:Great Danes|BING:Binghamton:Bearcats|BRY:Bryant:Bulldogs|NJIT:NJIT:Highlanders|UML:UMass Lowell:River Hawks|UMBC:UMBC:Retrievers|UVM:Vermont:Catamounts'],
 ['ASUN','#3b578a','AF:Air Force:Falcons|BELL:Bellarmine:Knights|JAX:Jacksonville:Dolphins|MER:Mercer:Bears|QU:Queens:Royals|UUT:Utah:Utes'],
 ['Atlantic 10','#7d2d50','HP:High Point:Panthers|HOB:Hobart:Statesmen|UMASS:Massachusetts:Minutemen|RICH:Richmond:Spiders|SBU:St. Bonaventure:Bonnies|SJU:Saint Joseph’s:Hawks'],
 ['Big East','#305174','UDEN:Denver:Pioneers|GTWN:Georgetown:Hoyas|MARQ:Marquette:Golden Eagles|PROV:Providence:Friars|STJ:St. John’s:Red Storm|NOVA:Villanova:Wildcats'],
 ['Big Ten','#43546f','JHU:Johns Hopkins:Blue Jays|MICH:Michigan:Wolverines|OSU:Ohio State:Buckeyes|PSU:Penn State:Nittany Lions|RUT:Rutgers:Scarlet Knights'],
 ['CAA','#315f76','DEL:Delaware:Blue Hens|DREX:Drexel:Dragons|FAIR:Fairfield:Stags|HAM:Hampton:Pirates|HOF:Hofstra:Pride|MON:Monmouth:Hawks|STBK:Stony Brook:Seawolves|TOW:Towson:Tigers'],
 ['Ivy League','#79424b','BRWN:Brown:Bears|DART:Dartmouth:Big Green|HARV:Harvard:Crimson|PENN:Penn:Quakers|YALE:Yale:Bulldogs'],
 ['MAAC','#3e5980','CAN:Canisius:Golden Griffins|IONA:Iona:Gaels|MAN:Manhattan:Jaspers|MAR:Marist:Red Foxes|MERR:Merrimack:Warriors|MSM:Mount St. Mary’s:Mountaineers|QUIN:Quinnipiac:Bobcats|SHU:Sacred Heart:Pioneers|SIEN:Siena:Saints'],
 ['NEC','#635184','CSU:Cleveland State:Vikings|DET:Detroit Mercy:Titans|LEM:Le Moyne:Dolphins|LIU:LIU:Sharks|RMU:Robert Morris:Colonials|MERCY:Mercyhurst:Lakers|VMI:VMI:Keydets|WAG:Wagner:Seahawks'],
 ['Patriot League','#325b61','ARMY:Army:Black Knights|BU:Boston University:Terriers|BUCK:Bucknell:Bison|COLG:Colgate:Raiders|HC:Holy Cross:Crusaders|LAF:Lafayette:Leopards|LEH:Lehigh:Mountain Hawks|LOY:Loyola Maryland:Greyhounds|NAVY:Navy:Midshipmen']
].flatMap(([conference,color,entries])=>entries.split('|').map((entry,i)=>{
 const [id,city,name]=entry.split(':');
 return {id,city,name,conference,color,accent:'#f6f0da',rating:71+i%7};
}));

const College=makeLeague([
 {id:'SYR',city:'Syracuse',name:'Orange',color:'#c44a19',accent:'#fff4e0',rating:81},
 {id:'COR',city:'Cornell',name:'Big Red',color:'#aa2430',accent:'#fff6ec',rating:81},
 {id:'PRIN',city:'Princeton',name:'Tigers',color:'#a64718',accent:'#fff1d9',rating:82},
 {id:'UMD',city:'Maryland',name:'Terrapins',color:'#a52c33',accent:'#ffe193',rating:79},
 {id:'DUKE',city:'Duke',name:'Blue Devils',color:'#24499e',accent:'#ecf3ff',rating:79},
 {id:'UVA',city:'Virginia',name:'Cavaliers',color:'#283858',accent:'#ffad76',rating:78},
 {id:'ND',city:'Notre Dame',name:'Fighting Irish',color:'#25364d',accent:'#f2d287',rating:82},
 {id:'UNC',city:'North Carolina',name:'Tar Heels',color:'#346993',accent:'#e6f6ff',rating:79}
].map((team,i)=>({...team,conference:['ACC','Ivy League','Ivy League','Big Ten','ACC','ACC','ACC','ACC'][i]})).concat(additionalPrograms),true);

const NCAA_DIVISIONS={d1:College,d2:makeLeague(LOWER_COLLEGE_PROGRAMS.d2,true),d3:makeLeague(LOWER_COLLEGE_PROGRAMS.d3,true)};
const collegeDivisionNames={d1:'Division I',d2:'Division II',d3:'Division III'};
const collegeDivisionShort={d1:'D-I',d2:'D-II',d3:'D-III'};
const collegeDivisionLeague=division=>NCAA_DIVISIONS[division];
const collegeByClub=new Map();
for(const [division,league] of Object.entries(NCAA_DIVISIONS)){
 Object.assign(league,{division,divisionLabel:collegeDivisionNames[division]});
 for(const club of league.teams)collegeByClub.set(club.id,league);
}
const collegeLeagueForClub=club=>collegeByClub.get(club);
const collegeTeam=club=>collegeLeagueForClub(club)?.team(club);
const collegeFull=club=>collegeLeagueForClub(club)?.full(club)??club;
const collegeProgramList=(league=College)=>[...league.teams].sort((a,b)=>a.city.localeCompare(b.city));
const franchiseLeague=(club,selected,relocations)=>collegeLeagueForClub(club)??proLeague(selected??(expansionTeam(club)?[club]:[]),relocations);
const franchiseLeagueForSave=state=>franchiseLeague(state.club,state.proExpansion,state.clubRelocations);
function collegeDivisionButtons(attribute,active,proKey='pro'){
 return Object.entries({[proKey]:'PLL',...collegeDivisionShort}).map(([key,label])=>
  '<button type="button" class="quiet" '+attribute+'="'+key+'" aria-pressed="'+(active===key)+'" aria-label="'+(collegeDivisionNames[key]??label)+'">'+label+'</button>').join('');
}
const collegeRoles=['Attack','Attack','Attack','Attack','Attack','Midfield','Midfield','Midfield','Midfield','Midfield','Defense','Defense','Defense','Defense','Defense','Goalie','Goalie'];
const collegeClasses=['','Freshman','Sophomore','Junior','Senior','Graduate'];
const recruitRoles=['Attack','Midfield','Defense','Goalie'];
const firstNames=['Adrian','Avery','Blake','Cameron','Casey','Cole','Evan','Finn','Hayden','Jalen','Jude','Lane','Logan','Micah','Miles','Parker','Quinn','Reid','Rory','Tate'];
const surnames=['Alvarado','Barrett','Bennett','Bishop','Coleman','Dorsey','Ellis','Ford','Grady','Hale','Holt','Keller','Liu','Marin','Nolan','Patel','Quinn','Ramsey','Reyes','Silva','Vaughn','Wells','Young'];

function collegePlayer(club,position,number,year,grade=1,expanded=year>1){
 const id=club+'-college-'+year+'-'+number;
 const hash=portraitSeed(id);
 const legacy=firstNames[hash%firstNames.length]+' '+surnames[(hash>>>8)%surnames.length];
 const name=expanded?generatedPersonName(leaderRandom('roster:'+id)):legacy;
 return [String(number),name,position,id,grade];
}
function baseCollegeRoster(club,expanded=false,rosterYear){
 const official=COLLEGE_ROSTERS[club]??LOWER_COLLEGE_ROSTERS[club];
 if(rosterYear===COLLEGE_ROSTER_YEAR&&official)return official;
 return collegeRoles.map((position,i)=>collegePlayer(club,position,i+1,1,i%4+1,expanded));
}
function advanceCollegeRosters(year,commitments=collegeRecruitCommitments()){
 const club=season.club,otherRosters={};
 for(const team of collegeLeagueForClub(club).teams){
  const incoming=commitments.filter(prospect=>prospect.school===team.id).map(prospect=>prospect.row);
  otherRosters[team.id]=roster(team.id).map(row=>{
   if(row[4]<4)return [...row.slice(0,4),row[4]+1,...row.slice(5)];
   const index=incoming.findIndex(player=>player[2]===row[2]);
   if(index>=0)return [row[0],...incoming.splice(index,1)[0].slice(1)];
   return collegePlayer(team.id,row[2],Number(row[0]),year);
  });
  const occupied=new Set(otherRosters[team.id].map(row=>Number(row[0])));
  let number=18;
  for(const recruit of incoming){
   while(occupied.has(number))number++;
   otherRosters[team.id].push([String(number++),...recruit.slice(1)]);
  }
 }
 return otherRosters;
}
function archiveCollegeGraduates(state,league){
 const alumni=state.collegeAlumni??={};
 const graduates=[];
 for(const team of league.teams)for(const row of roster(team.id)){
  const record=state.playerHistory?.[row[3]];
  const year=state.year||1;
  if(!(row[4]>=4)||!record?.bySeason?.[year]?.games)continue;
  const id='college-rookie:'+row[3];
  if(alumni[id])continue;
  const ovr=overall(row);
  graduates.push({id,sourceId:row[3],school:team.id,college:team.city,name:row[1],position:row[2],
   year:year+1,ovr,potential:Math.min(97,ovr+7),collegeStats:{...record.career}});
 }
 graduates.sort((a,b)=>b.ovr-a.ovr||a.id.localeCompare(b.id));
 for(const prospect of graduates.slice(0,24))alumni[prospect.id]=prospect;
}

function startNextCollegeSeason(){
 if(!season.finished||!L.college||coachContractExpired())return;
 finalizeAwards();
 reviewCoachingOffseason();
 archiveCoachSeason();
 const year=(season.year||1)+1;
 const commitments=collegeRecruitCommitments();
 refreshPlayerHall();
 const {club,coach,proLegacy,rosterTransactions,coachAppearance,coachCareer,coaching,proExpansion,clubRelocations,namePool,collegeRosterYear,faceoffStarter,training,cpuDevelopmentThrough,playerHistory,playerSkins,playerXP,playerMorale,playerHallOfFame,awardsHistory}=season;
 archiveCollegeGraduates(season,L);
 archiveLinkedCollegeSeason();
 const education={inbox:season.inbox,allStarHistory:season.allStarHistory,tradeWeekBase:tradeWeek(),tradeNegotiations:season.tradeNegotiations,draftSelections:season.draftSelections,draftClasses:season.draftClasses,collegeAlumni:season.collegeAlumni,pllPlayerHistory:season.pllPlayerHistory,collegeResults:season.collegeResults,collegeRosterSeeds:season.collegeRosterSeeds};
 const otherRosters=advanceCollegeRosters(year,commitments);
 season={...L.getNew(club),proLegacy,rosterTransactions,...education,rivalryArchive:rivalryLedger(season),year,coach,coachAppearance,coachCareer,coaching,proExpansion,clubRelocations,namePool,collegeRosterYear,faceoffStarter,training,cpuDevelopmentThrough,playerHistory,playerSkins,playerXP,playerMorale,playerHallOfFame,awardsHistory,
  collegeRecruitResults:commitments,personnel:{roster:otherRosters[club],otherRosters}};
 developCpuPlayers();
 Franchise.save(activeSlot,season);
 view='gameday';leagueView='schedule';scheduleType='regular';schedulePage=0;rosterPage=0;
 render();
}
