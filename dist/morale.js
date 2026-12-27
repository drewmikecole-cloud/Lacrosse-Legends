'use strict';

const STARTING_MORALE=60;
const BENCH_MORALE_FLOOR=50;
const MAX_BENCH_PENALTY=2;
const PRACTICE_MORALE_GAIN=1;
function individualMorale(player){
 const record=season.playerMorale?.[player[3]];
 const value=record?.value;
 if(!Number.isFinite(value))return STARTING_MORALE;
 // Recover old bench records immediately, including players just promoted from the bench.
 if(value<BENCH_MORALE_FLOOR&&(record.missed>0||
    !franchiseStarters().some(row=>row?.[3]===player[3])&&faceoffSpecialist(season.club)?.[3]!==player[3])){
  return BENCH_MORALE_FLOOR;
 }
 return value;
}
function teamMorale(){
 const players=roster(season.club);
 return players.length?Math.round(players.reduce((sum,player)=>sum+individualMorale(player),0)/players.length):STARTING_MORALE;
}
function rewardPracticeMorale(){
 const key=[season.club,season.year||1,season.week,season.stage].join(':');
 if(season.practiceMoraleKey===key)return 0;
 const before=teamMorale();
 const records=season.playerMorale??={};
 for(const player of roster(season.club)){
  const id=player[3];
  records[id]={...records[id],value:Math.min(100,individualMorale(player)+PRACTICE_MORALE_GAIN)};
 }
 season.practiceMoraleKey=key;
 return teamMorale()-before;
}
function practiceMoraleLabel(gain){
 return gain?' · +'+gain+' team morale':'';
}
function moraleBand(value){
 return value>=75?'high':value<45?'low':'medium';
}
function moraleBadge(value,compact=false){
 const band=moraleBand(value);
 const status=band[0].toUpperCase()+band.slice(1);
 return '<span class="morale-badge" data-morale="'+band+'" aria-label="'+status+' morale, '+value+' out of 100">'+
  (compact?String(value):'Morale '+value+' · '+status)+'</span>';
}
function updateMatchMorale(){
 const records=season.playerMorale??={};
 const won=g.scores[0]>g.scores[1];
 for(const player of roster(season.club)){
  const id=player[3],previous=records[id];
  const played=g.homeAppearances.has(id);
  const line=played?g.playerStats[id]:null;
  const missed=played?0:(previous?.missed||0)+1;
  const contribution=line?Math.min(4,line.goals*2+line.assists+Math.floor(line.saves/3)+Math.floor(line.wins/4)+Math.floor(line.balls/2)):0;
  const delta=(won?4:-4)+(played?2+contribution:-Math.min(MAX_BENCH_PENALTY,missed));
  const before=individualMorale(player);
  const value=Math.max(played?0:BENCH_MORALE_FLOOR,Math.min(100,before+delta));
  records[id]={value,missed,change:value-before};
 }
}
function moraleChange(player){
 const record=season.playerMorale?.[player[3]];
 const change=record?.change;
 if(change===undefined||record.value!==individualMorale(player))return '';
 return '<span class="morale-change">Last game '+(change>0?'+':'')+change+'</span>';
}
