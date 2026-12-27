'use strict';

const WEATHER_CHOICES={auto:'Auto',clear:'Clear',rain:'Light Rain',snow:'Light Snow'};
const WIND_CHOICES={auto:'Auto',calm:'Calm',breezy:'Breezy'};
const COLD_LACROSSE_VENUES=new Set([
 'BOS','NY','PHI','DEN','UT','NYL','ROC','SYR','COR','PRIN','ND','ALB','BING','BRY','UML','UVM',
 'AF','UUT','UDEN','MARQ','MICH','OSU','PSU','RUT','FAIR','HOF','STBK','BRWN','DART','HARV',
 'PENN','YALE','CAN','IONA','MAN','MAR','MERR','QUIN','SHU','SIEN','CSU','DET','LEM','LIU','RMU','WAG',
 'ARMY','BU','BUCK','COLG','HC','LAF','LEH','MON','NJIT','STJ','NOVA'
]);
const DRIER_LACROSSE_VENUES=new Set(['CA','DEN','UT','LAR','AF','UDEN','UUT']);

function matchWeatherMonth(league,fixture,state){
 if(fixture.exhibition)return new Date().getMonth()+1;
 if(inPostseason(state))return league.college?5:9;
 if(state.collegeCalendar)return collegeSeasonMonth(state);
 return (league.college?2:6)+Math.floor(state.week/4);
}

function chooseMatchWeather(venue,month,{weather='auto',wind='auto'}={},random=Math.random){
 const coldMonths=month<=3||month===12;
 const snowChance=COLD_LACROSSE_VENUES.has(venue)&&coldMonths?(month===3?.023:.06):0;
 const rainChance=DRIER_LACROSSE_VENUES.has(venue)?.08:.14;
 const roll=weather==='auto'?random():1;
 const kind=weather==='auto'?(roll<snowChance?'snow':roll<snowChance+rainChance?'rain':'clear'):weather;
 const breeze=wind==='breezy'||(wind==='auto'&&random()<(kind==='clear'?.13:.4));
 const windX=breeze?(random()<.5?-1:1)*(0.55+random()*.35):0;
 return {kind,windX};
}

function matchWeather(league,fixture,state,home){
 const conditions=fixture.practice||fixture.scrimmage?{kind:'clear',windX:0}:
  chooseMatchWeather(home,matchWeatherMonth(league,fixture,state),fixture.conditions);
 const random=leaderRandom('weather-'+Math.random());
 const count=conditions.kind==='rain'?46:conditions.kind==='snow'?38:conditions.windX?8:0;
 return {...conditions,particles:Array.from({length:count},()=>[random(),random(),random()])};
}

function weatherMatchLabel({kind,windX}){
 const label=WEATHER_CHOICES[kind];
 return windX?label+' · Breezy '+(windX>0?'→':'←'):label;
}

const weatherReducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function drawMatchWeather(c,weather,time,width,height){
 if(!weather.particles.length||weatherReducedMotion.matches)return;
 const {kind,windX,particles}=weather;
 const wrap=(position,span)=>((position%span)+span)%span;
 c.save();
 if(kind==='snow'){
  c.fillStyle='#effaff9e';
  for(const [a,b,depth] of particles){
   const x=Math.round(wrap(a*width+time*(windX*24+3)+Math.sin(time*1.6+a*25)*5,width));
   const y=Math.round(wrap(b*height+time*(16+depth*19),height));
   const size=depth>.72?2:1;
   c.fillRect(x,y,size,size);
  }
 }else{
  c.strokeStyle=kind==='rain'?'#a9d6ec66':'#e7ebc35a';
  c.lineWidth=1;
  c.beginPath();
  for(const [a,b,depth] of particles){
   const rain=kind==='rain';
   const x=Math.round(wrap(a*width+time*(windX*(rain?105:91)+(rain?8:0)),width))+.5;
   const y=Math.round(wrap(b*height+time*(rain?150+depth*85:Math.sin(a*9)*10),height))+.5;
   c.moveTo(x,y);
   c.lineTo(x+windX*(rain?2+depth*4:8+depth*8)+(rain?1:0),y+(rain?4+depth*6:1));
  }
  c.stroke();
 }
 c.restore();
}
