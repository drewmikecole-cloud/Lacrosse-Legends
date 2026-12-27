'use strict';

const REAL_PLL_AWARD_SOURCES={
 'pll-2026':'https://premierlacrosseleague.com/articles/cj-kirst-wins-2026-pll-jim-brown-most-valuable-player-award',
 'pll-final':'https://premierlacrosseleague.com/articles/cj-kirsts-championship-mvp-makes-for-a-24th-birthday-to-remember',
 d1:'https://usila.org/news/2026/5/21/mens-lacrosse-usila-announces-2026-division-i-all-americans-and-award-winners.aspx',
 d2:'https://usila.org/news/2026/5/21/mens-lacrosse-usila-announces-2026-division-ii-all-americans-and-award-winners.aspx',
 d3:'https://usila.org/news/2026/5/20/mens-lacrosse-usila-announces-2026-division-iii-all-americans-and-award-winners.aspx',
 regionNorth:'https://usila.org/news/2026/5/19/mens-lacrosse-2026-usila-division-ii-all-region-north-teams-and-award-winners-announced.aspx',
 regionSouth:'https://usila.org/news/2026/5/19/mens-lacrosse-2026-usila-division-ii-all-region-south-teams-and-award-winners-announced.aspx',
 tewaaraton:'https://www.tewaaraton.com/the-tewaaraton-award',
 'cornell-bio':'https://cornellbigred.com/sports/mens-lacrosse/roster/jeff-teat/56273',
 'duke-bio':'https://goduke.com/sports/mens-lacrosse/roster/sowers-michael/16962'
};
const REAL_PLL_AWARD_NAMES={
 MVP:'mvp',AOY:'attack',MOY:'midfield',DPOY:'defense',GOY:'goalie',FOY:'faceoff',LSMOY:'lsm',SSDMOY:'ssdm',
 ROY:'rookie',CPOY:'comeback',Sportsmanship:'sportsmanship',Teammate:'teammate',Humanitarian:'humanitarian',Leadership:'leadership'
};

function realPlayerHistory(player){
 const id=player[3],data=REAL_PLAYER_DATA;
 const sourceId=data.collegeLinks[id]??profileCollegeIdentity(player);
 const college=data.college[sourceId],alumniCollege=college?null:data.alumniCollege?.[id],pll=data.pll[id],proHistory=data.proHistory?.[id];
 const awards=[...(data.awards[id]??[]),...(sourceId!==id?data.awards[sourceId]??[]:[])];
 return {id,college,alumniCollege,pll,proHistory,awards:awards.sort((a,b)=>b[2]-a[2])};
}
function publishedPllSeasons(history){
 const seasons={...history.proHistory?.seasons};
 if(history.pll&&(history.pll[1]>0||!seasons[2026]))seasons[2026]=history.pll;
 return Object.fromEntries(Object.entries(seasons).filter(([year])=>Number(year)>=2019));
}
function publishedStatLine(row,pro){
 const [,games,goals,assists,points,shots,balls,turnovers,caused,wins,faceoffs,saves,defense]=row;
 const goalsAllowed=pro?defense:Number.isFinite(defense)&&Number.isFinite(saves)?Math.max(0,defense-saves):undefined;
 return {games,goals,assists,points,shots,balls,turnovers,caused,wins,faceoffs,faceoffWinsTracked:wins,saves,goalsAllowed};
}
function publishedPllTotals(history){
 const career=history.proHistory?.career;
 return career?publishedStatLine(career,true):profileCareerTotals(Object.values(publishedPllSeasons(history)).map(row=>publishedStatLine(row,true)));
}
function publishedCollegeTotals(history){
 const college=history.college??(history.alumniCollege?[history.alumniCollege[3],...history.alumniCollege.slice(4)]:null);
 return college&&publishedStatLine(college,false);
}
function publishedProfileAwards(history){
 return history.awards.map(([source,title,year,team])=>{
  const key=REAL_PLL_AWARD_NAMES[title]??(title.includes('MVP')?'mvp':'medal');
  return {key,title:PLL_AWARDS.find(([id])=>id===key)?.[1]??title,team,year,
   source:REAL_PLL_AWARD_SOURCES[source]??'https://www.premierlacrosseleague.com/player/'+history.id};
 });
}
