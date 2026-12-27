'use strict';

// Headline ratings are game ratings informed by the PLL's 2026 stat leaders.
const standoutRatings = Object.freeze({
 'Michael Sowers':96,'Marcus Holman':94,'CJ Kirst':93,'Coulter Mackesy':92,
 'Joey Spallina':92,"Brennan O'Neill":92,'Aidan Carroll':94,'Sam King':93,
 'Tre Leclaire':91,'Ryder Garnsey':90,'Bryan Costabile':90,'Chad Palumbo':89,
 'Jake Piseno':92,'Jared Conners':91,'Brendan Staub':88,'Ethan Rall':91,
 'Tyler Carpenter':89,'Brian Tevlin':92,'Zach Currier':94,'Zach Geddes':90,
 'Ryan Terefenko':90,'Aidan Maguire':88,'Piper Bond':89,'Brett Makar':95,
 'Ajax Zappitello':94,'Michael Rexrode':91,'Brendan Lavelle':93,'Kenny Brower':90,
 'Jack Kielty':90,'Andrew McMeekin':94,'Mike Sisselberger':93,'TD Ierlan':92,
 'Alec Stathakis':91,'Trevor Baptiste':92,'Emmet Carroll':95,'Blaze Riorden':94,
 'Dillon Ward':93,'Liam Entenmann':91,'Brett Dobson':95,'Logan McNaney':90
});
const positionShort = Object.freeze({
 Attack:'A',Midfield:'M',Defense:'D',Goalie:'G',Faceoff:'FO',
 'Defensive Midfield':'SSDM','Long Stick Midfield':'LSM'
});
function portraitSeed(id){
 let hash=2166136261;
 for(const ch of id)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 return hash>>>0;
}
function basePlayerOverall(player){
 return (Number.isFinite(player[5])?player[5]:null)??draftProfile(player[3])?.ovr??standoutRatings[player[1]]??(70+portraitSeed(player[3])%17);
}
function proRookieRating(player,training=0){
 const development=player[6];
 const history=L.college?season?.pllPlayerHistory:season?.playerHistory;
 const games=history?.[player[3]]?.career?.games??0;
 const seasons=Math.max(0,(season?.year??development.draftYear)-development.draftYear);
 const earned=Math.floor(games/5)+Math.floor(training/3);
 // Keep early gains bounded even when one player dominates the stat sheet.
 return Math.min(development.potential,basePlayerOverall(player)+Math.min(2+seasons*3,earned));
}
function overall(player){
 if(player[3]===CAREER_PLAYER)return careerOverall(trainingFor(player));
 const training=Object.values(trainingFor(player)).reduce((total,level)=>total+level,0);
 return player[6]?.draftYear?proRookieRating(player,training):Math.min(99,basePlayerOverall(player)+Math.floor(training/2));
}
const playerPortraits=new Map();
function playerPortrait(player,club,tone=playerTone(player),team=L.team(club)){
 const uniform=team?jerseyColors(team,'home'):null;
 const cacheKey=player[3]+':'+player[0]+':'+tone+':'+(team?.id||'FA')+':'+(uniform?Object.values(uniform).join(''):'');
 if(playerPortraits.has(cacheKey))return playerPortraits.get(cacheKey);
 const canvas=document.createElement('canvas');
 canvas.width=42;canvas.height=42;
 const context=canvas.getContext('2d');
 context.imageSmoothingEnabled=false;
 sprite(context,{x:12,y:37,facing:1,side:0,keeper:player[2]==='Goalie'},
  team?{...team,uniform}:{color:'#365868',accent:'#a7e3d4'},false,false,0,player,tone);
 const url=canvas.toDataURL('image/png');
 playerPortraits.set(cacheKey,url);
 return url;
}
