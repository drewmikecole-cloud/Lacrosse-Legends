'use strict';

// Original 8-by-8 award artwork drawn as crisp squares.
const AWARD_ART={
 figure:['00011000','00111001','00011010','00111100','01011000','00100100','01000110','11111111'],
 cup:['01111110','11000011','11000011','01100110','00111100','00011000','00011000','01111110'],
 shield:['11111111','11000011','11011011','11011011','11000011','01100110','00111100','00011000'],
 star:['00011000','00011000','11111111','01111110','00111100','00111100','01100110','01000010'],
 clip:['00111100','01111110','01000010','01011010','01000010','01011010','01000010','01111110'],
 medal:['10000001','01000010','00100100','00011000','00111100','01111110','01111110','00111100']
};
function awardIcon(key){
 const shape=['coach','all-star-coach'].includes(key)?'clip':key==='tewaaraton'?'figure':['mvp','tournament','all-star-mvp'].includes(key)?'cup':['rookie','all-star'].includes(key)?'star':
  ['defense','goalie','lsm','ssdm'].includes(key)?'shield':'medal';
 const pixels=[];
 for(const [y,row] of AWARD_ART[shape].entries())for(const [x,pixel] of [...row].entries()){
  if(pixel==='1')pixels.push(x+'px '+y+'px currentColor');
 }
 return '<span class="award-icon award-'+shape+'" aria-hidden="true"><i style="box-shadow:'+pixels.join(',')+'"></i></span>';
}
