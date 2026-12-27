'use strict';

const MENU_TRACKS=[
 {file:'sports-fm',title:'Sports FM',year:2020},
 {file:'switch-me-on',title:'Switch Me On',year:2019},
 {file:'gladiatores-et-circenses',title:'Gladiatores et Circenses',year:2016},
 {file:'driftmaster',title:'DriftMaster',year:2020},
 {file:'funk-in-the-trunk',title:'Funk In The Trunk',year:2016},
 {file:'sprinkles',title:'Sprinkles',year:2021}
];

function createMenuPlaylist(audio,output,onStateChange){
 const player=new Audio();
 player.preload='none';
 audio.createMediaElementSource(player).connect(output);
 let index=0,failed=0,wanted=false,starting=false,pauseTimer;
 function load(){
  player.src='./soundtrack/'+MENU_TRACKS[index].file+'.mp3';
 }
 function advance(){
  index=(index+1)%MENU_TRACKS.length;
  load();
 }
 function play(){
  if(starting||!player.paused)return;
  starting=true;
  player.play().catch(()=>{}).finally(()=>{
   starting=false;
   if(wanted&&player.error&&failed<MENU_TRACKS.length)skipError();
  });
 }
 function skipError(){
  if(++failed>=MENU_TRACKS.length){onStateChange();return;}
  advance();
  play();
 }
 function start(){
  wanted=true;
  clearTimeout(pauseTimer);
  if(failed>=MENU_TRACKS.length){
   failed=0;
   load();
  }else if(player.ended)advance();
  play();
 }
 function stop(immediate=false){
  wanted=false;
  clearTimeout(pauseTimer);
  if(immediate)player.pause();
  else pauseTimer=setTimeout(()=>{if(!wanted)player.pause();},350);
 }
 player.addEventListener('ended',()=>{
  if(wanted){advance();play();}
 });
 player.addEventListener('error',()=>{if(wanted&&!starting&&player.error)skipError();});
 player.addEventListener('playing',()=>{failed=0;onStateChange();});
 player.addEventListener('pause',onStateChange);
 audio.addEventListener('statechange',onStateChange);
 load();
 return {start,stop,playing:()=>!player.paused&&!player.ended&&audio.state==='running'};
}

function showSoundtrackCredits(){
 const dialog=document.getElementById('soundtrack-credits');
 const list=dialog.querySelector('ul');
 if(!list.childElementCount)for(const track of MENU_TRACKS){
  const row=document.createElement('li');
  const link=document.createElement('a');
  link.href='https://www.silvermansound.com/free-music/'+track.file;
  link.textContent=track.title+' © '+track.year;
  link.target='_blank';
  link.rel='noopener';
  row.append(link);
  list.append(row);
 }
 dialog.showModal();
}
