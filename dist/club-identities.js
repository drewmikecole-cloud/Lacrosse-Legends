'use strict';

// Gameplay strengths and tradeoffs for pro clubs.
const NEUTRAL_CLUB_STYLE=Object.freeze({});
const CLUB_IDENTITIES={
 DEN:{strength:'Harder shots',tradeoff:'Easier to strip',shotSpeed:.17,protection:-.09},
 UT:{strength:'Better faceoffs',tradeoff:'Weaker stick checks',draw:.023,check:-.10},
 MD:{strength:'Forces turnovers',tradeoff:'Slower ball carriers',check:.13,carry:-.075},
 NY:{strength:'Quicker fast breaks',tradeoff:'Weaker finishing',breakSpeed:.16,finishing:-.95},
 CA:{strength:'Better goalie coverage',tradeoff:'Slower dodges',goalie:1.35,dodge:-.15},
 CAR:{strength:'Explosive dodges',tradeoff:'Less reliable catching',dodge:.18,hands:-.085},
 PHI:{strength:'Protects possession',tradeoff:'Slower shots',protection:.11,shotSpeed:-.12},
 BOS:{strength:'More reliable catching',tradeoff:'Less goalie coverage',hands:.085,goalie:-1.10},
 MIA:{strength:'Faster ball carriers',tradeoff:'Less goalie coverage',carry:.10,goalie:-.90},
 NYL:{strength:'Stronger stick checks',tradeoff:'Slower dodges',check:.11,dodge:-.12},
 ROC:{strength:'Reliable catching',tradeoff:'Weaker faceoffs',hands:.08,draw:-.019},
 LAR:{strength:'Quick counterattacks',tradeoff:'Weaker stick checks',breakSpeed:.14,check:-.085},
 CTH:{strength:'Protects the ball',tradeoff:'Slower ball carriers',protection:.10,carry:-.07},
 ATB:{strength:'Harder shots',tradeoff:'Less goalie coverage',shotSpeed:.15,goalie:-.95},
 CBH:{strength:'Better goalie coverage',tradeoff:'Slower fast breaks',goalie:1.2,breakSpeed:-.12},
 CLH:{strength:'Better finishing',tradeoff:'Less reliable catching',finishing:.92,hands:-.075},
 SFD:{strength:'Explosive dodges',tradeoff:'Easier to strip',dodge:.16,protection:-.08},
 SDS:{strength:'Better goalie coverage',tradeoff:'Weaker stick checks',goalie:1.12,check:-.10},
 PLJ:{strength:'Forces turnovers',tradeoff:'Slower ball carriers',check:.12,carry:-.075},
 AZS:{strength:'Better faceoffs',tradeoff:'Less reliable catching',draw:.022,hands:-.08},
 OTR:{strength:'Protects possession',tradeoff:'Weaker finishing',protection:.10,finishing:-.85},
 GAS:{strength:'Quicker fast breaks',tradeoff:'Easier to strip',breakSpeed:.16,protection:-.075},
 BUF:{strength:'Harder shots',tradeoff:'Slower dodges',shotSpeed:.14,dodge:-.12},
 HFX:{strength:'More reliable catching',tradeoff:'Slower ball carriers',hands:.09,carry:-.07},
 LVD:{strength:'Explosive dodges',tradeoff:'Weaker faceoffs',dodge:.15,draw:-.019},
 NYT:{strength:'Better finishing',tradeoff:'Slower fast breaks',finishing:.95,breakSpeed:-.11},
 KYS:{strength:'Quick fast breaks',tradeoff:'Weaker faceoffs',breakSpeed:.15,draw:-.018},
 CGY:{strength:'Stronger stick checks',tradeoff:'Slower shots',check:.11,shotSpeed:-.10}
};
function clubStyle(id){
 return CLUB_IDENTITIES[id]??NEUTRAL_CLUB_STYLE;
}
function clubStyleMarkup(id){
 const {strength,tradeoff}=clubStyle(id);
 return strength?'<span class="club-play-style"><span>+ '+strength+'</span><span>− '+tradeoff+'</span></span>':'';
}
function matchClubStyle(side){
 return g?.clubStyles?.[side]??NEUTRAL_CLUB_STYLE;
}
function clubMovementFactor(p){
 if(p.keeper||p.side!==g.pos)return 1;
 const style=matchClubStyle(p.side);
 const carry=p===g.owner?(style.carry??0):0;
 const dodge=p===g.owner&&(p.side===0?g.dash>0:p.burst>0)?(style.dodge??0):0;
 const transition=g.since<5.5&&(p===g.owner||p.index<6)?(style.breakSpeed??0):0;
 return 1+carry+dodge+transition;
}
function clubCheckOdds(defender,carrier){
 return (matchClubStyle(defender).check??0)-(matchClubStyle(carrier).protection??0)+(g?.realismEdge?.[defender]??0)*.13;
}
