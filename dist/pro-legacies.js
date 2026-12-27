'use strict';

const PRO_RETIREMENT={earliestAge:29,peakAge:33,lastAge:41,service:5,waiting:3,classSize:3,ballotCutoff:.75};
const PLL_HALL_SOURCE='https://premierlacrosseleague.com/hall-of-fame';
const PLL_HALL_CLASSES={
 2022:[['Casey Powell','Attack'],['John Grant Jr.','Attack'],['Mark Millon','Attack'],['Gary Gait','Midfield'],['Jay Jalbert','Midfield'],['Matt Striebel','Midfield'],['Pat McCabe','Defense'],['John Gagliardi','Defense'],['Nicky Polanco','Defense'],['Brian Dougherty','Goalie'],['Paul Cantabene','Faceoff']],
 2023:[['Ryan Boyle','Attack'],['Greg Cattrano','Goalie'],['Roy Colsey','Midfield'],['Jesse Hubbard','Attack'],['Ryan Powell','Attack'],['Brian Spallina','Defense']],
 2024:[['Brendan Mundorf','Attack'],['Josh Sims','Midfield'],['Kyle Sweeney','Defense'],['Lee Zink','Defense']],
 2025:[['Kyle Harrison','Midfield'],['Kevin Leveille','Attack'],['Paul Rabil','Midfield'],['Joe Walters','Midfield']],
 2026:[['Drew Adams','Goalie'],['Greg Gurenlian','Faceoff'],['Brodie Merrill','Long Stick Midfield'],['Joe Tsai','Contributor']]
};

let retirementPage=0,proHallPage=0,proHallView='official',proHallBack='awards',retirementNotice='';
function proLegacy(){
 return season.proLegacy??={retired:{},retained:{},completed:0};
}
function retiredProPlayer(id){
 return season?.proLegacy?.retired[id];
}
function estimatedProAge(player,history,year){
 const prospect=draftProfile(player[3]);
 const draftYear=/^rookie-(\d+)-/.exec(player[3])?.[1];
 const entry=prospect?.enteredDraft??draftYear??Object.entries(season.draftClasses??{}).find(([,ids])=>ids.includes(player[3]))?.[0];
 if(entry)return 22+Math.max(0,year-Number(entry));
 const graduation=history.alumniCollege?.[0];
 if(Number.isFinite(graduation)&&graduation>=1990)return Math.max(22,22+2026-graduation)+year-1;
 const debut=Object.entries(history.proHistory?.seasons??{}).filter(([,box])=>box[1]>0).map(([key])=>Number(key));
 const variation=portraitSeed(player[3])%4;
 return 22+(debut.length?2026-Math.min(...debut):1)+variation+year-1;
}
function playerRetirementOdds(age,starter,injury,freeAgent){
 const {earliestAge,peakAge,lastAge}=PRO_RETIREMENT;
 if(age>=lastAge)return 1;
 if(age<earliestAge)return 0;
 const years=Math.max(0,age-peakAge);
 return clamp(.008+(age-earliestAge)*.008+years*years*.024+
  (starter?0:.035)+(freeAgent ? .035 : 0)+(injury ? .05 : 0),0,.94);
}
function proCareerSeasons(player,history){
 const real=Object.values(publishedPllSeasons(history)).filter(box=>box[1]>0).length;
 const saved=Object.values(season.playerHistory?.[player[3]]?.bySeason??{}).filter(box=>box.games>0).length;
 return real+saved;
}
function retirementBallotScore(player,history){
 const box=profileCareerTotals([publishedPllTotals(history),season.playerHistory?.[player[3]]?.career])??{};
 const games=box.games??0,group=rosterGroup(player);
 const production={Goalie:(box.saves??0)/7,Faceoff:(box.wins??0)/8,Defense:(box.caused??0)*1.3+(box.balls??0)*.21};
 const impact=production[group]??((box.goals??0)+(box.assists??0)*.8);
 const benchmark={Goalie:1.15,Faceoff:1.25,Defense:1.2,Attack:2.4,Midfield:1.8}[group]??2;
 const awards=[...playerAwardHistory(player),...publishedProfileAwards(history)].filter(award=>
  ['mvp','attack','midfield','defense','goalie','faceoff','lsm','ssdm'].includes(award.key)&&!collegeTeam(award.team)&&
  (!award.source||award.source.includes('premierlacrosseleague.com')));
 const honors=awards.reduce((total,award)=>total+(award.key==='mvp' ? .17 : .10),0);
 return Math.min(1,Math.min(.48,games/240)+Math.min(.39,impact/Math.max(1,games)/benchmark*.35)+Math.min(.38,honors));
}
function advanceProHall(legacy,year){
 const eligible=Object.values(legacy.retired).filter(entry=>!entry.inducted&&
  legacy.completed-entry.clock>=PRO_RETIREMENT.waiting&&entry.service>=PRO_RETIREMENT.service&&entry.ballot>=PRO_RETIREMENT.ballotCutoff);
 eligible.sort((a,b)=>b.ballot-a.ballot||a.clock-b.clock||a.player[1].localeCompare(b.player[1]));
 for(const entry of eligible.slice(0,PRO_RETIREMENT.classSize))entry.inducted=year;
}
function planProRetirements(){
 const legacy=proLegacy(),year=season.year||1;
 if(legacy.reviewed===year)return legacy.announcements;
 legacy.reviewed=year;
 legacy.completed++;
 advanceProHall(legacy,year);
 const announcements=[],seen=new Set();
 function consider(player,club,starter){
  const id=player[3];
  if(seen.has(id))return;
  seen.add(id);
  const history=realPlayerHistory(player);
  const age=estimatedProAge(player,history,year);
  const injury=season.injuries?.[id]?.kind==='season';
  const odds=playerRetirementOdds(age,starter,injury,!club);
  if(portraitSeed(id+' retirement '+year)%10000>=odds*10000)return;
  announcements.push({player:[...player],club,age,year,clock:legacy.completed,starter,injury,
   rating:overall(player),tone:playerTone(player),service:proCareerSeasons(player,history),
   ballot:retirementBallotScore(player,history),response:'pending'});
 }
 for(const team of L.teams){
  const players=roster(team.id);
  const starters=new Set(lineup(team.id,bestCpuPlayers(players)).filter(Boolean).map(player=>player[3]));
  const specialist=bestCpuPlayers(players).find(player=>player[2]==='Faceoff');
  if(specialist)starters.add(specialist[3]);
  for(const player of players)consider(player,team.id,starters.has(player[3]));
 }
 for(const player of freeAgentPool())consider(player,null,false);
 legacy.announcements=announcements.sort((a,b)=>Number(b.club===season.club)-Number(a.club===season.club)||b.rating-a.rating);
 return legacy.announcements;
}
function retirementOfferSalary(player){
 return Math.max(contractPrice(player,1),contractFor(player)?.annual??0);
}
function retirementNegotiation(entry){
 const {player,age,injury}=entry,id=player[3],year=season.year||1;
 const current=coachSeasonResult(),career=coachCareer().seasons.filter(row=>row.year!==year).concat(current);
 const totalWins=career.reduce((sum,row)=>sum+(row.wins||0),0);
 const totalGames=career.reduce((sum,row)=>sum+(row.wins||0)+(row.losses||0),0);
 const titles=career.filter(row=>row.title).length;
 const awards=career.filter(row=>row.coachAward||coachWonSeasonAward(row.year,row.club)).length;
 const coachRating=franchiseCoachRating(season.club);
 const teamRating=franchiseTeamRating(season.club);
 const regular=L.standings(season,L.team(season.club).conference).find(row=>row.id===season.club);
 const teamGames=regular.w+regular.l;
 const teamWinRate=teamGames?regular.w/teamGames:.5;
 const games=current.wins+current.losses;
 const appearances=season.playerHistory?.[id]?.bySeason?.[year]?.games;
 const lineup=franchiseStarters();
 const starter=lineup.some(row=>row?.[3]===id)||faceoffSpecialist(season.club,injuryRound(),lineup)?.[3]===id||
  (injury&&entry.starter);
 const gamesShare=games?clamp((appearances??0)/games,0,1):0;
 const morale=individualMorale(player);
 const recovery=playerInjury(player);
 const returnedBefore=(proLegacy().retained[id]??year)<year;
 const factors=[
  ['Age and prior return',age+' years old'+(returnedBefore?' · already postponed once or more':''),(33-age)*6-(returnedBefore?10:0)],
  ['Team strength',teamRating+' OVR · '+regular.w+'–'+regular.l,clamp((teamRating-85)*.75+(teamWinRate-.5)*22,-16,16)],
  ['Coach résumé',coachRating+' OVR · '+titles+' titles · '+awards+' coach awards',
   clamp((coachRating-82)*.55+((totalWins+4)/(totalGames+8)-.5)*16+titles*4+awards*2,-12,22)],
  ['Playing time',(starter?'Starter':'Reserve')+(Number.isFinite(appearances)&&games?' · '+appearances+'/'+games+' GP':''),
   (starter?8:-6)+(Number.isFinite(appearances)&&games?(gamesShare-.55)*18:0)],
  ['Player morale',morale+'/100',clamp((morale-60)*.3,-14,12)],
  ['Health',injury?'Season-ending injury':recovery?.label??'Available',injury?-15:recovery?-5:0]
 ].map(([label,value,points])=>({label,value,points:Math.round(points)}));
 const chance=age>=PRO_RETIREMENT.lastAge?0:clamp(48+factors.reduce((sum,factor)=>sum+factor.points,0),3,93);
 return {chance,factors};
}
function pendingRetirementPitch(entry){
 return entry.club===season.club&&entry.response==='pending'&&proLegacy().retained[entry.player[3]]!==(season.year||1);
}
function retirementOfferFits(player,annual){
 const retiring=new Set(proLegacy().announcements.filter(entry=>entry.response!=='returning').map(entry=>entry.player[3]));
 const committed=roster(season.club).filter(row=>row[3]!==player[3]&&!retiring.has(row[3])&&!expiresThisSeason(row));
 return payroll(committed)+annual<=GAME_CAP;
}
async function pitchAnotherSeason(id){
 if(season.offseason!=='retirement')return;
 const state=season,slot=activeSlot,legacy=proLegacy();
 const entry=legacy.announcements.find(item=>item.player[3]===id&&pendingRetirementPitch(item));
 if(!entry)return;
 const player=entry.player,year=season.year||1;
 const annual=retirementOfferSalary(player);
 const {chance,factors}=retirementNegotiation(entry);
 if(!chance)return;
 const fits=retirementOfferFits(player,annual);
 const details=factors.map(({label,value,points})=>[label,value+' · '+(points>0?'+':'')+points+' pp']);
 const message=player[1]+' has a '+chance+'% chance of accepting '+dollars(annual)+' for next season.'+
  (fits?' You get one offer this offseason.':' Clear cap space to make the offer.');
 const confirmed=await GameMenus.ask(message,'Make offer',{title:'Retirement Talks',details,canAccept:fits});
 if(!confirmed||state!==season||activeSlot!==slot||season.offseason!=='retirement'||!pendingRetirementPitch(entry)||!retirementOfferFits(player,annual))return;
 const accepted=portraitSeed(id+' return '+year)%10000<chance*100;
 entry.response=accepted?'returning':'declined';
 entry.returnChance=chance;
 if(accepted){
  legacy.retained[id]=year;
  season.contracts[id]={annual,through:Math.max(year+1,contractFor(player)?.through??0)};
  recordRosterMove({kind:'return',club:entry.club,player:rosterMovePlayer(player),annual,term:1,user:true});
 }
 retirementNotice=player[1]+(accepted?' agreed to play another season.':' is sticking with retirement.');
 Franchise.save(activeSlot,season);
 renderRetirements();
 GameMenus.focus($('desk').querySelector('[data-retirement-next]'));
}
function resolveProRetirements(){
 const legacy=proLegacy();
 for(const entry of legacy.announcements){
  if(entry.response==='returning')continue;
  const id=entry.player[3];
  entry.response='retired';
  entry.clubName=entry.club?L.full(entry.club):'Free agent';
  legacy.retired[id]=entry;
  recordRosterMove({kind:'retire',club:entry.club,player:rosterMovePlayer(entry.player),age:entry.age,service:entry.service});
  delete season.contracts[id];
  if(season.injuredReserve===id)delete season.injuredReserve;
 }
 const otherRosters={...season.personnel?.otherRosters};
 for(const team of L.teams)if(team.id!==season.club)otherRosters[team.id]=roster(team.id);
 season.personnel={...season.personnel,roster:roster(season.club),otherRosters,pool:freeAgentPool()};
 season.offseason='renewals';
 Franchise.save(activeSlot,season);
}
function legacyPager(action,page,pages){
 return '<div class="lobby-pager"><button type="button" class="quiet" data-'+action+'="-1" aria-label="Previous page"'+(!page?' disabled':'')+'>‹</button>'+
  '<span aria-live="polite">'+(page+1)+' / '+pages+'</span><button type="button" class="quiet" data-'+action+'="1" aria-label="Next page"'+(page===pages-1?' disabled':'')+'>›</button></div>';
}
function renderRetirements(){
 const rows=proLegacy().announcements;
 const pageSize=window.innerHeight<=350?3:5;
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));
 retirementPage=clamp(retirementPage,0,pages-1);
 const table=rows.slice(retirementPage*pageSize,(retirementPage+1)*pageSize).map(entry=>{
  const {player,club,age,response}=entry,id=player[3];
  const canPitch=pendingRetirementPitch(entry);
  const chance=canPitch?retirementNegotiation(entry).chance:entry.returnChance;
  const band=chance>=65?'high':chance>=35?'medium':'low';
  const odds=Number.isFinite(chance)?'<span class="retirement-odds" data-odds="'+band+'">'+chance+'%</span>':'—';
  const decision=canPitch&&chance?
   '<button class="quiet" type="button" data-retirement-pitch="'+escapeRoster(id)+'" aria-label="Review return offer for '+escapeRoster(player[1])+'">Review Offer</button>':
   '<span>'+({pending:'Retiring',returning:'Returning',declined:'Declined',retired:'Retired'})[response]+'</span>';
  return '<tr><th scope="row">'+escapeRoster(player[1])+'</th><td>'+escapeRoster(club?L.full(club):'Free agent')+'</td><td>'+age+'</td><td>'+odds+'</td><td>'+decision+'</td></tr>';
 }).join('');
 $('desk').innerHTML='<article class="card legacy-panel retirement-panel"><header class="lobby-card-header"><h2>Retirement Announcements</h2></header>'+
  '<div class="legacy-content"><p>Review each player’s odds before offering a deal for next season.</p>'+
  '<table class="rows legacy-table"><thead><tr><th>Player</th><th>Club</th><th>Est. age</th><th>Return odds</th><th>Decision</th></tr></thead><tbody>'+
  (table||'<tr><td colspan="5">No retirement announcements this season.</td></tr>')+'</tbody></table></div>'+
  '<footer class="legacy-footer"><span role="status">'+escapeRoster(retirementNotice)+'</span>'+
  legacyPager('retirement-page',retirementPage,pages)+'<button class="primary" type="button" data-retirement-next>Continue to contracts</button></footer></article>';
}
function proHallStatus(entry){
 const remaining=PRO_RETIREMENT.waiting-(season.proLegacy?.completed-entry.clock);
 if(entry.inducted)return 'Inducted · Season '+entry.inducted;
 if(entry.service<PRO_RETIREMENT.service)return 'Below 5 pro seasons';
 return remaining>0?'Eligible in '+remaining+' '+(remaining===1?'season':'seasons'):'Eligible for ballot';
}
function renderProHall(){
 const official=proHallView==='official';
 const rows=official?Object.entries(PLL_HALL_CLASSES).reverse().flatMap(([year,people])=>people.map(([name,role])=>[name,role,year])):
  Object.values(season.proLegacy?.retired??{}).filter(entry=>proHallView==='eligibility'||entry.inducted)
   .sort((a,b)=>(b.inducted??0)-(a.inducted??0)||b.year-a.year||b.rating-a.rating);
 const pages=Math.max(1,Math.ceil(rows.length/6));
 proHallPage=clamp(proHallPage,0,pages-1);
 const body=rows.slice(proHallPage*6,proHallPage*6+6).map(row=>{
  if(official){
   const [name,role,year]=row;
   return '<tr><th scope="row">'+escapeRoster(name)+'</th><td>'+role+'</td><td>Class of '+year+'</td></tr>';
  }
  const {player,service}=row;
  return '<tr><th scope="row"><button type="button" class="quiet" data-pro-hall-player="'+escapeRoster(player[3])+'">'+escapeRoster(player[1])+'</button></th>'+
   '<td>'+service+'</td><td>'+proHallStatus(row)+'</td></tr>';
 }).join('');
 const tabs=[['official','Real PLL'],['inducted','Franchise Classes'],['eligibility','Retired Players']].map(([id,label])=>
  '<button type="button" class="quiet" data-pro-hall-tab="'+id+'" aria-pressed="'+(proHallView===id)+'">'+label+'</button>').join('');
 $('desk').innerHTML='<article class="card legacy-panel pro-hall"><header class="lobby-card-header"><h2>PLL Hall of Fame</h2><button type="button" class="quiet" data-hall-back>'+(proHallBack==='hall-of-fame'?'Back to Personal Hall':'Back to History')+'</button></header>'+
  '<nav class="legacy-tabs" aria-label="Hall of Fame">'+tabs+'</nav><div class="legacy-content"><table class="rows legacy-table"><thead><tr>'+
  (official?'<th>Inductee</th><th>Position</th><th>Class</th>':'<th>Player</th><th>Pro seasons</th><th>Status</th>')+
  '</tr></thead><tbody>'+(body||'<tr><td colspan="3">'+(proHallView==='inducted'?'No franchise inductees yet.':'No players have retired in this franchise.')+'</td></tr>')+'</tbody></table></div>'+
  '<footer class="legacy-footer">'+(official?'<a href="'+PLL_HALL_SOURCE+'" target="_blank" rel="noopener noreferrer">Official PLL Hall</a>':'<span>5 pro seasons · 3 seasons retired</span>')+
  legacyPager('pro-hall-page',proHallPage,pages)+'</footer></article>';
}
function handleProLegacies(button){
 const data=button.dataset;
 if(data.proHallOpen!==undefined&&['awards','hall-of-fame'].includes(view)){
  proHallBack=view;proHallView='official';proHallPage=0;view='pro-hall';render();return true;
 }
 if(view==='pro-hall'){
  if(data.proHallTab){proHallView=data.proHallTab;proHallPage=0;renderProHall();return true;}
  if(data.proHallPage){proHallPage+=Number(data.proHallPage);renderProHall();return true;}
  if(data.hallBack!==undefined){view=proHallBack;render();GameMenus.focus($('desk').querySelector('[data-pro-hall-open]'));return true;}
  if(data.proHallPlayer){
   const hall=retiredProPlayer(data.proHallPlayer);
   if(hall){
    selectedProfile={player:hall.player,club:hall.club,hall,from:view,tab:'stats',awardPage:0};
    view='profile';render();GameMenus.focus($('profile-back'));
   }
   return true;
  }
 }
 if(view==='retirement'&&season.offseason==='retirement'){
  if(data.retirementPitch){pitchAnotherSeason(data.retirementPitch);return true;}
  if(data.retirementPage){retirementPage+=Number(data.retirementPage);renderRetirements();return true;}
  if(data.retirementNext!==undefined){resolveProRetirements();view='offseason';render();return true;}
 }
 return false;
}
