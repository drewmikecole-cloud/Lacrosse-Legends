'use strict';

function renderPlayoffBracket({gameDay=false,league=L,state=season,interactive=true,compact=false,showRecords=false,bracket=league.playoffBracket(state)}={}){
 const records=showRecords?scheduleTeamRecords(league,state):null;
 if(state.collegeCalendar)return renderCollegePlayoffs(state,league,interactive,gameDay,bracket,compact,records);
 const {playIns=[],opening=[],quarters,semis,final,seeds}=bracket;
 const middle=quarters.length/2;
 const projected=state.week<12;
 const sideLabel=side=>league.college?(side===0?'Top half':'Bottom half'):(side===0?'East':'West');
 function gameCard(game){
  const played=Number.isFinite(game.x);
  const winner=played?(game.x>game.y?game.a:game.b):null;
  const next=!played&&!projected&&[game.a,game.b].includes(state.club)&&game.stage===state.stage;
  function teamRow(id,score,slot){
   if(!id)return '<div class="bracket-team pending"><span>—</span><span>TBD</span><span>—</span></div>';
   const name=escapeRoster(league.full(id));
   const bye=!league.college&&middle===1&&semis.includes(game)&&slot===0;
   const result=played?(id===winner?', winner':', eliminated'):'';
   const tag=interactive?'button':'div';
   return '<'+tag+(interactive?' type="button" data-club-profile="'+id+'"':'')+' class="bracket-team'+(id===winner?' winner':'')+(id===state.club?' user-club':'')+
    '" title="'+name+'" aria-label="'+name+result+(played?', '+score+' points':'')+(bye?', first-round bye':'')+'">'+
    '<span class="bracket-seed">'+(seeds.get(id)??'')+'</span>'+
    '<span class="bracket-club">'+league.badge(id)+'<b>'+(league.team(id)?.short??id)+'</b>'+(bye?'<small>BYE</small>':'')+scheduleBracketRecord(records,id)+'</span>'+
    '<strong>'+ (played?score:'—')+'</strong></'+tag+'>';
  }
  return '<div class="bracket-game'+(next?' next':'')+'" aria-label="'+(next?'Your next playoff game':played?'Final score':'Upcoming matchup')+'">'+
   teamRow(game.a,game.x,0)+teamRow(game.b,game.y,1)+'</div>';
 }
 function column(title,short,titleSide,games,cssClass){
  const trophy=gameDay&&cssClass==='championship'?awardIcon('mvp'):'';
  return '<section class="bracket-round '+cssClass+'"><header><span>'+trophy+titleSide+'</span><h3 aria-label="'+title+'"><span>'+title+'</span><abbr title="'+title+'">'+short+'</abbr></h3></header>'+
   '<div class="bracket-games">'+games.map(gameCard).join('')+'</div></section>';
 }
 const champion=state.finished&&Number.isFinite(final.x)?(final.x>final.y?final.a:final.b):null;
 const status=projected?'Projected from current standings':champion?'Champion · '+escapeRoster(league.full(champion)):'Season '+(state.year||1)+' playoffs';
 const openingRounds=[['Play-In',playIns],['First Round',opening]].filter(([,games])=>games.length);
 const roundStrips=openingRounds.map(([label,games])=>'<section class="bracket-play-in" aria-label="'+label+'"><h3>'+label+'</h3>'+games.map(gameCard).join('')+'</section>').join('');
 const standard=!league.college&&quarters.length===4&&!playIns.length&&!opening.length;
 return roundStrips+'<div class="playoff-bracket'+(standard?' bracket-standard':'')+'" aria-label="Playoff bracket">'+
  column('Quarterfinals','QF',sideLabel(0),quarters.slice(0,middle),'left outer')+
  column('Semifinal','SF',sideLabel(0),[semis[0]],'left inner')+
  column('Championship','Final','Title game',[final],'championship')+
  column('Semifinal','SF',sideLabel(1),[semis[1]],'right inner')+
  column('Quarterfinals','QF',sideLabel(1),quarters.slice(middle),'right outer')+
  '</div>'+(gameDay?'':'<p class="bracket-status">'+status+'</p>');
}

const collegeBracketViews=new WeakMap();
function collegeBracketView(state){
 const stage=Number.isInteger(state.stage)?state.stage:state.finished?finalPlayoffStage(state):0;
 const saved=collegeBracketViews.get(state);
 if(saved?.current===stage)return saved;
 const display={current:stage,round:stage,page:0};
 collegeBracketViews.set(state,display);
 return display;
}

function adjustCollegeBracket(button,state){
 const view=collegeBracketView(state),step=Number(button.dataset.step);
 if(button.dataset.ncaaBracket==='round'){view.round=clamp(view.round+step,0,finalPlayoffStage(state));view.page=0;}
 else view.page+=step;
}

function scheduleBracketRecord(records,id){
 return records?.has(id)?'<small class="schedule-record" title="Regular-season record">'+records.get(id)+'</small>':'';
}
function renderCollegePlayoffs(state,league,interactive,gameDay,bracket,compact,records){
 const {rounds,field,seeds,automatic}=bracket;
 const view=collegeBracketView(state),round=view.round;
 const games=[...rounds[round]].sort((a,b)=>Number(b.a===state.club||b.b===state.club)-Number(a.a===state.club||a.b===state.club));
 const perPage=gameDay||compact?2:4,pages=Math.max(1,Math.ceil(games.length/perPage));
 view.page=clamp(view.page,0,pages-1);
 const button=(kind,step,label,disabled)=>'<button type="button" class="quiet" data-ncaa-bracket="'+kind+'" data-step="'+step+'" aria-label="'+label+'"'+(disabled?' disabled':'')+'>'+(step<0?'‹':'›')+'</button>';
 const teamRow=(id,score,won)=>{
  if(!id)return '<span class="ncaa-team">TBD</span>';
  const label=(round>=2?'<small>'+seeds.get(id)+'</small>':'')+league.badge(id)+'<span>'+escapeRoster(league.team(id).city)+'</span>'+scheduleBracketRecord(records,id)+'<b>'+(score??'—')+'</b>';
  return '<div class="ncaa-team'+(won?' won':'')+'">'+(interactive?clubProfileButton(id,label):label)+'</div>';
 };
 const cards=games.slice(view.page*perPage,view.page*perPage+perPage).map(game=>
  '<div class="ncaa-match'+([game.a,game.b].includes(state.club)?' mine':'')+'">'+
  (game.label?'<header>'+escapeRoster(game.label)+'</header>':'')+teamRow(game.a,game.x,game.x>game.y)+teamRow(game.b,game.y,game.y>game.x)+'</div>').join('');
 const selected=state.stage>=2||state.finished;
 const status=selected?(field.includes(state.club)?automatic.has(state.club)?'Automatic bid':'At-large bid':'Missed the NCAA field'):'Projected field';
 return '<section class="ncaa-bracket" aria-label="College postseason"><div class="ncaa-round-bar">'+
  button('round',-1,'Previous round',round===0)+'<strong>'+collegeRoundName(state,round)+'</strong>'+
  button('round',1,'Next round',round===finalPlayoffStage(state))+'</div><div class="ncaa-games">'+
  (cards||'<p class="roster-note">No games in this round.</p>')+'</div><div class="ncaa-bracket-foot"><span>'+field.length+' teams · '+status+'</span>'+
  (pages>1?button('page',-1,'Previous matchups',view.page===0)+'<span>'+(view.page+1)+' / '+pages+'</span>'+button('page',1,'Next matchups',view.page===pages-1):'')+
  '</div></section>';
}
