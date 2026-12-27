'use strict';

const PRO_SCOUT_CATEGORIES={shooting:'Shooting',passing:'Passing',speed:'Speed',defense:'Defense',handling:'Stick skills',
 goalie:'Goaltending',faceoff:'Faceoffs'};
const proScoutBase=['passing','speed','defense','handling'];
const SCOUT_PREFERRED={Attack:['shooting','handling'],Midfield:['speed','passing'],Defense:['defense','speed'],
 'Long Stick Midfield':['defense','handling'],'Defensive Midfield':['defense','speed'],Goalie:['goalie','passing'],Faceoff:['faceoff','handling']};
const PROSPECT_ALIASES={'Dom Pietramala':'Dominic Pietramala'};
const prospectRecordKeys=new Map();

function proScoutCategories(prospect){
 const special=prospect.position==='Goalie'?'goalie':prospect.position==='Faceoff'?'faceoff':'shooting';
 return [special,...proScoutBase];
}
function proScoutState(){
 return season.proScouting??=Object.fromEntries(collegeShortlist().map(id=>[id,Object.keys(PRO_SCOUT_CATEGORIES)]));
}
function proScoutReport(prospect){
 const categories=proScoutCategories(prospect);
 return proScoutState()[prospect.id]?.filter(key=>categories.includes(key))??[];
}
function scoutProspectCategory(prospect,key){
 if(season.offseason==='postdraft'||!proScoutCategories(prospect).includes(key))return false;
 const report=proScoutReport(prospect);
 if(report.includes(key))return false;
 proScoutState()[prospect.id]=[...report,key];
 return true;
}
function proScoutGrade(prospect,key){
 const prime=SCOUT_PREFERRED[prospect.position]?.includes(key);
 const relevant=key!=='shooting'||['Attack','Midfield'].includes(prospect.position);
 const spread=portraitSeed(prospect.id+':'+key)%15-7;
 return clamp(prospect.ovr+(prime?5:relevant?-2:-9)+spread,45,99);
}
function proScoutComplete(prospect){
 return proScoutReport(prospect).length===proScoutCategories(prospect).length;
}
function publishedProspectRecord(prospect){
 const name=PROSPECT_ALIASES[prospect.name]??prospect.name;
 if(!prospectRecordKeys.has(name)){
  const entries=Object.entries({...COLLEGE_ROSTERS,...LOWER_COLLEGE_ROSTERS});
  const candidates=entries.flatMap(([,rows])=>rows.filter(row=>row[1]===name&&REAL_PLAYER_DATA.college[row[3]]));
  prospectRecordKeys.set(name,candidates);
 }
 const matching=prospectRecordKeys.get(name);
 const sourceId=prospect.sourceId??matching.find(row=>collegeTeam(REAL_PLAYER_DATA.college[row[3]]?.[0])?.city===prospect.college)?.[3]??matching[0]?.[3];
 const line=REAL_PLAYER_DATA.college[sourceId];
 return line?{label:'2026 published · '+(collegeTeam(line[0])?.city??line[0]),stats:publishedStatLine(line,false)}:null;
}
function prospectCollegeRecords(prospect){
 const published=prospect.real||prospect.sourceId?publishedProspectRecord(prospect):null;
 const played=collegeProspectStats(prospect);
 return [published,played&&{label:prospect.linked?'Franchise college season':'Franchise college career',stats:played}].filter(Boolean);
}
