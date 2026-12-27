'use strict';

const StadiumScene=(()=>{
 const rail=document.getElementById('stadium-sideline');
 const railContext=rail.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const venueCache=new Map(),actorCache=new Map();
 const crowdPacks=['#b9cbd8','#687eac','#a48a75','#bfb09f','#9e6173','#577c82'];
 const rows=['#181f2b','#252f3b','#354251'];
 let previousMatch=null,lastRail=-Infinity,lastPulse='',benchKey='',bench=[[],[]];

 function surface(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas;
 }
 function block(c,color,x,y,w,h){
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);
 }
 function pick(seed,values){return values[(seed>>>0)%values.length];}
 function mix(team){return {base:team?.color??'#395569',trim:team?.accent??'#d9e9ed'};}

 function fan(c,x,y,seed,team,raised=false){
  const shade=coachSkin[seed%coachSkin.length],shirt=seed%4===0?team.base:pick(seed>>>7,crowdPacks);
  const jump=raised?2:0;
  block(c,'#111823',x-1,y-7-jump,6,8);
  block(c,pick(seed>>>12,coachHair)[0],x,y-7-jump,4,3);
  block(c,shade[0],x,y-5-jump,4,2);
  block(c,shirt,x-1,y-3-jump,6,4);
  if(raised){
   block(c,shirt,x-2,y-6-jump,2,4);
   block(c,shade[0],x-2,y-7-jump,1,2);
   block(c,team.trim,x+4,y-8-jump,2,3);
  }
 }

 function hostSide(match){
  const fixture=match.warmupMatch?.fixture??match.fixture;
  const home=fixture.home??match.teams[0].id;
  return match.teams[1].id!==match.teams[0].id&&match.teams[1].id===home?1:0;
 }
 function arena(match){
  const venue=match.teams[hostSide(match)],key=venue.id;
  if(venueCache.has(key))return venueCache.get(key);
  const colors=mix(venue),seed=portraitSeed(key);
  const extra=144,margin=45,art=surface(T.width+extra*2,T.height+margin*2);
  const c=art.getContext('2d'),fans=[];
  c.translate(extra,margin);
  block(c,'#151d26',-extra,-margin,art.width,art.height);
  const tunnel=seed%2===0?4:6,tier=seed%3;
  for(const side of [0,1]){
   const sign=side===0?-1:1,edge=side===0?0:T.width;
   const near=distance=>edge+sign*distance;
   block(c,'#29343a',side===0?-22:T.width,0,22,T.height);
   block(c,colors.base,side===0?-16:T.width+12,32,4,T.height-64);
   for(let index=0;index<8;index++){
    const x=near(27+index*14),fill=rows[(index+tier)%rows.length];
    block(c,fill,x-6,-10,14,T.height+20);
    block(c,'#69798246',x+6,0,1,T.height);
    for(let y=8;y<T.height;y+=10){
     if(Math.abs(y-T.height/2)<(index<tunnel?23:13)){
      block(c,'#394756',x-6,y-2,13,1);
      continue;
     }
     const variant=portraitSeed(seed+':'+side+':'+index+':'+y);
     block(c,'#71829155',x-4,y-7,8,8);
     if(variant%8===0)continue;
     block(c,fill,x-5,y-8,9,10);
     fan(c,x-2,y,variant,colors);
     if(variant%4===0)fans.push({x:x-2,y,seed:variant});
    }
   }
   const bannerX=near(16);
   block(c,'#111a22',bannerX-4,T.height/2-29,8,58);
   block(c,colors.base,bannerX-3,T.height/2-25,6,50);
   block(c,colors.trim,bannerX-2,T.height/2-17,4,34);
  }
  for(const [side,y] of [0,T.height].entries()){
   const top=side===0;
   block(c,'#293434',0,top?0:y-18,T.width,18);
   block(c,colors.base,0,top?0:y-4,T.width,4);
   block(c,'#536d68',0,top?16:y-18,T.width,1);
   for(const step of [0,1,2]){
    const rowY=top?-4-step*12:y+12+step*12;
    block(c,rows[(step+tier)%rows.length],0,rowY-9,T.width,12);
    for(let x=8;x<T.width;x+=10){
     if(x%140<23)continue;
     const variant=portraitSeed(seed+':'+rowY+':'+x);
     if(variant%7!==0)fan(c,x,rowY,variant,colors);
    }
   }
   for(let x=46;x<T.width-20;x+=104){
    block(c,'#101925',x,top?2:y-14,43,12);
    block(c,colors.base,x+1,top?3:y-13,41,2);
    for(let mark=7;mark<38;mark+=6)block(c,'#d6e0df64',x+mark,top?7:y-9,4,1);
   }
  }
  const result={art,extra,margin,fans,colors};
  if(venueCache.size>=7)venueCache.delete(venueCache.keys().next().value);
  venueCache.set(key,result);
  return result;
 }

 function coachSprite(match,side){
  const custom=side===0&&Number.isInteger(activeSlot)&&!match.exhibition&&!match.fixture.allStar;
  const team=match.teams[side],name=match.fixture.allStar?(allStarEvent().coaches[team.id]||'Coach'):custom?(season.coach||'Coach'):cpuCoachAssignment(team.id).name;
  const seed=portraitSeed(name+':'+team.id);
  const look=custom?coachAppearance(season.coachAppearance):Object.fromEntries(
   Object.entries(coachLooks).map(([part,options],index)=>[part,(seed>>>(index*4))%options.length]));
  const key='coach:'+team.id+':'+name+':'+JSON.stringify(look);
  if(actorCache.has(key))return actorCache.get(key);
  const bust=surface(28,30),canvas=surface(15,23),c=canvas.getContext('2d');
  paintCoachPortrait(bust,look,team);
  c.imageSmoothingEnabled=false;
  block(c,'#121a26',3,14,9,8);
  block(c,'#435061',4,14,3,7);block(c,'#59697c',8,14,3,7);
  block(c,'#eab970',9,12,5,5);block(c,'#fff3d0',10,13,3,2);
  c.drawImage(bust,5,3,18,27,1,0,12,17);
  return cacheActor(key,canvas);
 }
 function cacheActor(key,canvas){
  if(actorCache.size>=100)actorCache.delete(actorCache.keys().next().value);
  actorCache.set(key,canvas);
  return canvas;
 }
 function playerSprite(match,side,row){
  const kit=match.uniforms[side],tone=playerTone(row);
  const key=[row[3],row[0],side,tone,JSON.stringify(kit.uniform)].join(':');
  if(actorCache.has(key))return actorCache.get(key);
  const canvas=surface(21,20),c=canvas.getContext('2d');
  const actor={x:9,y:20,side,facing:side===0?1:-1,keeper:false};
  sprite(c,actor,kit,false,false,0,row,tone,.54);
  return cacheActor(key,canvas);
 }
 function activeBench(match){
  const sameClub=match.teams[0].id===match.teams[1].id;
  const active=match.lineups.map((rows,side)=>new Set([...rows.map(row=>row[3]),match.faceoffSpecialists[side]?.[3]]));
  const key=active.map(ids=>[...ids].join(',')).join('|')+':'+[...(match.liveInjuries?.keys()??[])].join(',');
  if(benchKey===key)return bench;
  benchKey=key;
  bench=match.teams.map((team,side)=>roster(team.id)
   .filter(row=>!active[side].has(row[3])&&(!sameClub||!active[1-side].has(row[3]))&&
    row[3]!==season.injuredReserve&&!playerInjury(row)&&!match.liveInjuries?.has(row[3]))
   .filter((_,index)=>!sameClub||index%2===side).slice(0,7));
  return bench;
 }

 function drawWorld(c,match,cameraX,cameraY){
  const {art,extra,margin,fans,colors}=arena(match);
  c.drawImage(art,-extra,-margin);
  const logo=match.fieldLogo??match.warmupMatch?.fieldLogo;
  for(const x of [-66,T.width+38]){
   if(x+28<cameraX||x>cameraX+480)continue;
   const y=T.height/2-19;
   block(c,'#101722',x,y,28,38);
   block(c,colors.base,x+2,y+2,24,34);
   block(c,colors.trim,x+3,y+3,22,1);
   if(logo?.width&&logo.height){
    const scale=22/Math.max(logo.width,logo.height);
    const w=Math.round(logo.width*scale),h=Math.round(logo.height*scale);
    c.drawImage(logo.buffer,logo.left,logo.top,logo.width,logo.height,x+Math.round((28-w)/2),y+Math.round((38-h)/2),w,h);
   }
  }
  if(reduced.matches)return;
  const pulse=StadiumAudio.crowdState(),phase=Math.floor(pulse.clock*6);
  for(const {x,y,seed} of fans){
   if(x<cameraX-6||x>cameraX+486||y<cameraY-6||y>cameraY+296)continue;
   if(pulse.energy<.20||((seed+phase)%13)/13>pulse.energy*.42)continue;
   fan(c,x,y,seed,colors,true);
  }
 }

 function drawRail(match,now){
  if(!match||!rail.clientWidth||!rail.clientHeight)return;
  if(previousMatch!==match){previousMatch=match;benchKey='';lastRail=-Infinity;lastPulse='';}
  if(now-lastRail<78)return;
  const ratio=1.65,width=Math.ceil(rail.clientWidth/ratio),height=Math.ceil(rail.clientHeight/ratio);
  const bounds=rail.getBoundingClientRect(),score=document.querySelector('#match .broadcast-score').getBoundingClientRect();
  const pulse=StadiumAudio.crowdState(),phase=Math.floor(pulse.clock*6);
  const heat=reduced.matches?[0,0]:pulse.sections;
  const key=[width,height,score.width,Math.round(pulse.energy*12),phase,...(match.liveInjuries?.keys()??[]),
   ...match.lineups.flat().map(row=>row[3])].join(':');
  if(key===lastPulse)return;
  lastPulse=key;lastRail=now;
  if(rail.width!==width)rail.width=width;
  if(rail.height!==height)rail.height=height;
  railContext.imageSmoothingEnabled=false;
  const c=railContext,colors=mix(match.teams[hostSide(match)]),players=activeBench(match);
  block(c,'#1b2530',0,0,width,height);
  for(let y=0;y<height;y+=10){
   block(c,rows[(y/10)%rows.length],0,y,width,1);
   for(let x=3;x<width;x+=9){
    if(x%115<12)continue;
    const seed=portraitSeed(match.teams[0].id+':rail:'+x+':'+y);
    const side=x<width/2?0:1,raised=!reduced.matches&&((seed+phase)%16)/16<heat[side]*.40;
    fan(c,x,y+8,seed,colors,raised);
   }
  }
  const limits=[Math.round((score.left-bounds.left)/ratio),Math.round((score.right-bounds.left)/ratio)];
  for(const side of [0,1]){
   const room=side?width-limits[1]:limits[0];
   const start=side?limits[1]:0;
   if(room<12)continue;
   const span=Math.min(118,room);
   const x=side?start:start+room-span;
   const team=mix(match.teams[side]),top=Math.max(0,height-23);
   block(c,'#111922',x,top,span,23);
   block(c,team.base,x,top+1,span,2);
   const coach=coachSprite(match,side);
   const coachX=side?x+Math.min(3,span-12):x+span-14;
   c.drawImage(coach,coachX,height-22);
   const count=Math.min(players[side].length,Math.max(0,Math.floor((span-17)/13)));
   for(let i=0;i<count;i++){
    const dx=side?coachX+12+i*13:coachX-15-i*13;
    block(c,'#637582',dx+4,height-11,10,8);
    block(c,'#35434f',dx+5,height-10,8,5);
    const standing=!reduced.matches&&heat[side]>.23&&((i+phase)%5)/5<heat[side];
    const actor=playerSprite(match,side,players[side][i]);
    c.drawImage(actor,dx,height-(standing?22:18));
   }
   block(c,team.trim,x,height-2,span,1);
  }
 }

 function drawTouchline(c,match,cameraX,cameraY){
  const top=cameraY<12,bottom=cameraY+290>T.height-11;
  if(!top&&!bottom)return;
  const players=activeBench(match),pulse=StadiumAudio.crowdState();
  for(const side of [0,1]){
   const origin=side===0?T.width/2-95:T.width/2+95;
   const direction=side===0?-1:1;
   const y=top?-5:T.height-17;
   for(const [index,row] of players[side].slice(0,5).entries()){
    const x=origin+16*(index+1)*direction;
    if(x<cameraX-21||x>cameraX+480)continue;
    block(c,'#607483',x+4,y+11,11,6);
    const rise=!reduced.matches&&pulse.sections[side]>.4&&((index+Math.floor(pulse.clock*6))%4===0)?2:0;
    c.drawImage(playerSprite(match,side,row),x,y-rise);
   }
   if(origin>=cameraX-15&&origin<=cameraX+480)c.drawImage(coachSprite(match,side),origin,y-3);
  }
 }
 return {drawWorld,drawTouchline,drawRail};
})();
