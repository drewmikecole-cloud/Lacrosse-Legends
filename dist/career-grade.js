'use strict';

const CAREER_GRADE_EVENTS=Object.freeze({
 goals:[9,'Goal'],assists:[7,'Assist'],balls:[3,'Ground ball'],caused:[5,'Caused turnover'],
 checks:[1,'Disruption'],pass:[1,'Completed pass'],turnovers:[-7,'Turnover'],
 penalty:[-7,'Penalty'],wide:[-2,'Shot wide']
});
const CAREER_GRADE_SCALE=[[96,'A+'],[90,'A'],[84,'A−'],[78,'B+'],[72,'B'],[66,'B−'],
 [61,'C+'],[55,'C'],[49,'C−'],[42,'D+'],[35,'D'],[28,'D−'],[0,'F']];
function careerGradeLetter(score){
 return CAREER_GRADE_SCALE.find(([minimum])=>score>=minimum)?.[1]??'–';
}
function changeCareerGrade(row,event){
 const grade=g?.careerGrade,rule=CAREER_GRADE_EVENTS[event];
 if(!grade||row?.[3]!==CAREER_PLAYER||!rule)return;
 if(event==='pass'){
  if(grade.passes>=6)return;
  grade.passes++;
 }
 grade.score=clamp(grade.score+rule[0],0,100);
 grade.feedback=rule[1];
 grade.change=rule[0];
}
function updateCareerGradeHud(){
 const hud=$('career-grade'),grade=g.careerGrade;
 hud.hidden=!grade;
 if(!grade){if($('career-grade-detail').textContent)$('career-grade-detail').textContent='';return;}
 const label=careerGradeLetter(grade.score);
 const change=grade.change>0?'+'+grade.change:String(grade.change||'');
 const detail=grade.feedback?grade.feedback+' '+change:'';
 const letter=$('career-grade-letter');
 if(letter.textContent!==label){letter.textContent=label;letter.setAttribute('aria-label','Teammate grade '+label);}
 if($('career-grade-detail').textContent!==detail)$('career-grade-detail').textContent=detail;
 hud.dataset.grade=label[0];
}
function saveCareerGrade(state){
 if(!g.careerGrade)return;
 const {score}=g.careerGrade;
 const grades=state.teammateGrades??={career:0,games:0,season:0,seasonGames:0};
 state.last.teammateGrade=score;
 grades.career+=score;
 grades.games++;
 grades.season+=score;
 grades.seasonGames++;
}
function careerGradeSummary(state){
 const grades=state.teammateGrades;
 if(!grades?.games)return '';
 const items=[['Last game',state.last?.teammateGrade],['Season',grades.seasonGames?grades.season/grades.seasonGames:null],
  ['Career',grades.career/grades.games]];
 return '<div class="career-grade-summary"><strong>Teammate grade</strong>'+items.map(([label,score])=>
  '<span>'+label+' <b>'+(Number.isFinite(score)?careerGradeLetter(Math.round(score)):'–')+'</b></span>').join('')+'</div>';
}
