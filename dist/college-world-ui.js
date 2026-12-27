'use strict';

const collegeWorldView={division:'d1',year:0,school:null,tab:'scores',page:0};


function collegeStandingsPageSize(standard){
 return matchMedia('(max-height:330px) and (orientation:landscape), (max-height:560px) and (orientation:portrait)').matches?3:standard;
}

function collegeStandingsRows(teams,conference){
 if(!conference)return teams;
 const rate=team=>team.conferenceWins/(team.conferenceWins+team.conferenceLosses||1);
 return teams.filter(team=>team.conference===conference).sort((a,b)=>rate(b)-rate(a)||b.conferenceWins-a.conferenceWins);
}

function collegeConferencePicker(teams,selected,id){
 const names=[...new Set(teams.map(team=>team.conference).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 if(!names.length)return '';
 return '<select id="'+id+'" class="college-conference-picker" aria-label="College conference"><option value="">All conferences</option>'+
  names.map(name=>'<option value="'+escapeRoster(name)+'"'+(name===selected?' selected':'')+'>'+escapeRoster(name)+'</option>').join('')+'</select>';
}

function collegeStandingsTable(state,league,page,pageSize,schoolLabel,teams=league.standings(state)){
 const start=page*pageSize;
 const rows=teams.slice(start,start+pageSize).map((team,index)=>
  '<tr'+(team.id===state.club&&!state.parallel?' class="mine"':'')+'><td>'+(start+index+1)+'</td><th scope="row">'+
  schoolLabel(team)+'</th><td>'+team.w+'–'+team.l+'</td><td>'+team.conferenceWins+'–'+team.conferenceLosses+
  '</td><td>'+(team.pf-team.pa)+'</td></tr>');
 return careerTable(['Rank','School','Record','Conf.','Diff'],rows);
}

function resetCollegeWorld(){
 Object.assign(collegeWorldView,{division:L.division??'d1',year:0,school:null,tab:'scores',page:0});
}

function renderCollegeWorld(){
 const screen=collegeWorldView,year=screen.year||season.year||1,league=NCAA_DIVISIONS[screen.division];
 const results=linkedCollegeSeason(screen.division,year),rankings=league.standings(results);
 const school=league.team(screen.school);
 const pageSize=matchMedia('(max-height:305px) and (orientation:landscape)').matches?3:5;
 const winner=league.team(results.champion)?.city;
 const choices=Array.from({length:season.year||1},(_,index)=>(season.year||1)-index);
 const divisionTabs=Object.entries(collegeDivisionShort).map(([id,label])=>
  scoutButton('data-college-world-division',id,label,{pressed:id===screen.division})).join('');
 const selector='<select data-college-world-year aria-label="College season">'+choices.map(option=>
  '<option value="'+option+'"'+(option===year?' selected':'')+'>Season '+option+'</option>').join('')+'</select>';
 let rows,labels,note;
 if(!school){
  rows=rankings.map((row,index)=>'<tr><td>'+(index+1)+'</td><th scope="row"><button type="button" class="club-profile-link" data-college-world-school="'+row.id+'">'+
   league.badge(row.id)+escapeRoster(row.city)+'</button></th><td>'+row.w+'–'+row.l+'</td><td>'+row.conferenceWins+'–'+row.conferenceLosses+'</td></tr>');
  labels=['#','School','Record','Conf.'];
  note=winner?'Champion · '+winner:'Week '+results.week+' / '+regularSeasonLength(results);
 }else if(screen.tab==='scores'){
  const games=[...results.regular,...results.playoffs].filter(game=>game.a===school.id||game.b===school.id);
  rows=games.map((game,index)=>{
   const home=game.a===school.id,ours=home?game.x:game.y,theirs=home?game.y:game.x;
   const opponent=league.team(home?game.b:game.a);
   return '<tr><td>'+(Number.isInteger(game.stage)?escapeRoster(collegeRoundName(results,game.stage)):'Game '+(index+1))+
    '</td><th scope="row">'+(home?'vs ':'at ')+escapeRoster(opponent.city)+'</th><td>'+ (ours>theirs?'W ':'L ')+ours+'–'+theirs+'</td></tr>';
  });
  labels=['Round','Opponent','Result'];
  const record=rankings.find(row=>row.id===school.id);
  note=record.w+'–'+record.l+' regular season'+(school.id===results.champion?' · Champion':'');
 }else{
  const editable=!L.college&&year===(season.year||1);
  const board=editable?draftBoard().filter(player=>player.school===school.id||player.college===school.city):[];
  const published=year===(season.year||1)&&L===league;
  const archived=results.players?.[school.id];
  const history=L.college?season.playerHistory:season.collegePlayerHistory;
  const players=published?roster(school.id):archived??linkedCollegeRoster(school.id,year);
  const historical=Object.values(season.collegeAlumni??{}).filter(player=>player.school===school.id&&player.year===year+1);
  const watched=new Map([...historical,...board].map(player=>[player.sourceId,player]));
  const totals=results.parallel?linkedCollegeTeamStats(school.id,year):null;
  const entries=results.parallel||published||archived?players.map(row=>{
   const prospect=watched.get(row[3]);
   const stats=totals?.get(row[3])??(published||archived?history?.[row[3]]?.bySeason?.[year]:null);
   return {row,prospect,stats};
  }):historical.map(prospect=>({row:rookieRow(prospect),prospect,stats:prospect.collegeStats}));
  const ids=new Set(entries.map(({prospect})=>prospect?.id));
  for(const prospect of board)if(!ids.has(prospect.id))entries.push({row:rookieRow(prospect),prospect,stats:collegeProspectStats(prospect)});
  entries.sort((a,b)=>Number(Boolean(b.prospect))-Number(Boolean(a.prospect))||(b.stats?.games??0)-(a.stats?.games??0)||a.row[1].localeCompare(b.row[1]));
  rows=entries.map(({row,prospect,stats})=>'<tr><th scope="row">'+escapeRoster(row[1])+'</th><td>'+positionShort[row[2]]+'</td>'+
   '<td>'+(stats?.games??'—')+'</td><td>'+(stats?.goals??'—')+'</td><td>'+(stats?.assists??'—')+'</td>'+
   '<td>'+((row[2]==='Goalie'?stats?.saves:row[2]==='Faceoff'?stats?.wins:stats?.balls)??'—')+'</td>'+
   '<td>'+(editable&&prospect&&board.some(player=>player.id===prospect.id)?scoutButton('data-college-world-scout',prospect.id,'Scout'):'—')+'</td></tr>');
  labels=['Player','Pos','GP','G','A','GB / SV / FO','Draft'];
  note=editable?'Draft prospects appear first.':'College player records';
 }
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));
 screen.page=clamp(screen.page,0,pages-1);
 const tabs=school?'<nav class="college-world-tools" aria-label="School views">'+
  scoutButton('data-college-world-tab','scores','Results',{pressed:screen.tab==='scores'})+
  scoutButton('data-college-world-tab','players','Players',{pressed:screen.tab==='players'})+'</nav>':'';
 const status=results.parallel?'Simulated college season':'Played franchise season';
 $('desk').innerHTML='<article class="card college-world"><header class="lobby-card-header"><h2>'+
  (school?escapeRoster(school.city):'College Lacrosse')+'</h2><div class="college-world-tools">'+
  (school?scoutButton('data-college-world-back','1','All Schools'):divisionTabs+selector)+'</div></header>'+
  '<div class="college-world-status"><p class="roster-note">'+escapeRoster(note)+' · '+status+'</p>'+tabs+'</div>'+
  '<table class="rows"><thead><tr>'+labels.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead>'+
  '<tbody>'+(rows.slice(screen.page*pageSize,(screen.page+1)*pageSize).join('')||
   '<tr><td colspan="'+labels.length+'">'+(screen.tab==='scores'?'No final scores yet.':'No player records available.')+'</td></tr>')+'</tbody></table>'+
  (pages>1?'<nav class="lobby-pager" aria-label="College pages">'+scoutButton('data-college-world-page','-1','Prev',{disabled:!screen.page})+
   '<span>'+(screen.page+1)+' / '+pages+'</span>'+scoutButton('data-college-world-page','1','Next',{disabled:screen.page+1===pages})+'</nav>':'')+'</article>';
}
function handleCollegeWorld(button){
 const data=button.dataset,screen=collegeWorldView;
 if(data.openCollegeWorld){
  screen.year=0;screen.school=null;screen.page=0;
  view=leagueView='college-world';render();return true;
 }
 if(view!=='college-world')return false;
 if(data.collegeWorldScout&&!L.college){
  const player=draftBoard().find(prospect=>prospect.id===data.collegeWorldScout);
  if(player){
   const scout=scoutingScreen();
   Object.assign(scout,{list:'all',position:'',school:screen.school,selected:player.id,detail:'stats',page:0,jump:true});
   view='scouting';render();
  }
  return true;
 }
 if(data.collegeWorldDivision){
  screen.division=data.collegeWorldDivision;screen.school=null;screen.page=0;
 }else if(data.collegeWorldSchool){
  screen.school=data.collegeWorldSchool;screen.tab='scores';screen.page=0;
 }else if(data.collegeWorldTab){
  screen.tab=data.collegeWorldTab;screen.page=0;
 }else if(data.collegeWorldBack){
  screen.school=null;screen.page=0;
 }else if(data.collegeWorldPage)screen.page+=Number(data.collegeWorldPage);
 else return false;
 render();return true;
}
