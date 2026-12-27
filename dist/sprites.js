'use strict';

// Three-bit scanlines keep the shirt lettering legible at native resolution.
const shirtDigits=[
 [7,5,5,5,7],[2,6,2,2,7],[7,1,7,4,7],[7,1,7,1,7],[5,5,7,1,1],
 [7,4,7,1,7],[7,4,7,5,7],[7,1,2,2,2],[7,5,7,5,7],[7,5,7,1,7]
];
function shirtNumber(b,value,facing,color){
 const digits=String(value??'12').replace(/\D/g,'')||'12';
 const start=-Math.floor(digits.length*4/2)+1;
 for(let i=0;i<digits.length;i++){
  const rows=shirtDigits[digits[i]];
  for(let y=0;y<5;y++)for(let x=0;x<3;x++){
   if(rows[y]&(4>>x))b((start+i*4+x)*facing-(facing<0?1:0),-17+y,1,1,color);
  }
 }
}

// Quantize only the mesh artwork. The hands and shaft move continuously.
const pocketFrames=new Map();
const carryPockets=new WeakMap();
function pocketFrame(angle,keeper){
 const frame=Math.round(angle*24),key=frame+(keeper?200:0);
 if(pocketFrames.has(key))return pocketFrames.get(key);
 const dx=Math.cos(frame/24),dy=Math.sin(frame/24),pixels=[];
 const widths=keeper?[3,5,6,6,6,6,6,5,5,4,3,2,1]:[2,3,4,4,4,3,3,2,1];
 const size=keeper?8:6;
 for(let y=-size;y<=size;y++)for(let x=-size;x<=size;x++){
  const j=(widths.length-1)/2-Math.round(x*dx+y*dy);
  const w=widths[j],k=Math.abs(Math.round(y*dx-x*dy));
  if(!w||k>w)continue;
  const color=k===w||j===0?ink:k===w-1||j===1?'#f3fcff':(x+y)%2?'#324857':'#92afbc';
  pixels.push({x,y,color});
 }
 pocketFrames.set(key,pixels);
 return pixels;
}

function playerTone(row){
 return season?.playerSkins?.[row?.[3]]??portraitSeed(String(row?.[3]??'legends'))%coachSkin.length;
}
function sprite(c,p,team,control,carrier,time=0,row,tone=playerTone(row),size=1){
 const seed=portraitSeed(String(row?.[3]??'legends'));
 const [skin,shade,edge]=coachSkin[tone];
 const heading=p.facing||1,uniform=team.uniform;
 const main=uniform?.helmet??team.color,kit=uniform?.jersey??(p.side?white:main);
 const band=uniform?.trim??(p.side?main:team.accent),shorts=uniform?.shorts??main;
 const number=jerseyNumberColor(kit),steel='#afc7d5',light='#f7fcff';
 const a=p.anim>0?p.action:'',t=clamp(1-p.anim/(p.animLength||1),0,1);
 const spin=a==='spinDodge',faceDodge=a==='faceDodge';
 const turn=spin?Math.cos(t*Math.PI*2):1,profile=.58+.42*Math.abs(turn);
 const facing=turn<0?-heading:heading;
 const phase=(p.stride||0)*Math.PI/3,run=Math.min(1,Math.hypot(p.vx||0,p.vy||0)/46);
 const cycle=Math.sin(phase)*run,breath=Math.sin(time*3+seed%17);
 const throwBall=a==='shoot'||a==='pass',celebrate=a==='celebrate',goalSalute=a==='goalSalute';
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const pulse=Math.sin(Math.PI*t);
 const reach=a==='catch'||a==='scoop'||a==='save'?1-ease(t):a==='check'?pulse:0;
 const low=a==='scoop'?reach:faceDodge?pulse*.85:spin?pulse*.54:0;
 const follow=throwBall?ease(t*3.4)*(1-ease((t-.36)/.64)):0;
 const jump=goalSalute?Math.abs(Math.sin(time*8))*3:celebrate?Math.abs(Math.sin(time*10+seed%4))*6:a==='save'?reach*3:0;
 const lean=Math.round(run*1.2+low*3+follow*2+(spin?Math.sin(t*Math.PI*2)*2:0));
 const bob=Math.round(low*4+Math.cos(phase*2)*run+.6*breath*(1-run));
 c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(facing,1);
 const b=(x,y,w,h,color)=>{
  const left=Math.round(x*size*profile),top=Math.round(y*size);
  box(left,top,Math.round((x+w)*size*profile)-left,Math.round((y+h)*size)-top,color,c);
 };
 function line(x,y,u,v,size,color){
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
  for(let i=0;i<=steps;i++)b(x+(u-x)*i/steps,y+(v-y)*i/steps,size,size,color);
 }
 b(-9,-1,18,3,'#154739');b(-6,2,12,1,'#154739');
 if(control){b(-10,3,20,2,mint);b(-12,0,3,4,mint);b(9,0,3,4,mint);}
 c.translate(0,-Math.round(jump*size));
 // Feet travel in opposite arcs, lifting only on the recovery stroke.
 for(const d of [-1,1]){
  const x=Math.round(d*(3-run+5*cycle+2*low));
  const y=-Math.round(Math.max(0,d*Math.cos(phase))*run*4);
  const knee=Math.round(d*2+cycle*d*2-y*.6);
  line(knee-2,-6,x-2,y-3,4,ink);
  line(knee-1,-6,x-1,y-3,2,white);
  b(x-2,y-2,6,3,ink);b(x-1,y-2,4,1,d===1?light:steel);
 }
 b(-6,-11+bob,12,6,ink);b(-5,-10+bob,10,4,shorts);
 b(-5,-9+bob,1,3,band);b(4,-9+bob,1,3,band);b(0,-8+bob,1,3,ink);
 c.translate(Math.round(lean*size),Math.round(bob*size));
 b(-7,-19,14,9,ink);b(-6,-19,12,8,kit);
 uniformPanels((x,y,w,h,color)=>b(x-6,y-19,w,h,color),uniform??{trim:band,style:'home'});
 b(-8,-18,3,5,ink);b(5,-18,3,5,ink);
 b(-7,-18,2,4,band);b(5,-18,2,4,band);
 b(-2,-19,4,1,band);
 shirtNumber(b,row?.[0],facing,number);

 // Helmet shell, vents, brow, open face and chin guard.
 b(-6,-30,12,10,ink);b(-4,-32,8,2,ink);b(-5,-31,10,2,ink);
 b(-5,-29,11,7,main);b(-4,-30,9,3,main);b(-3,-31,7,2,main);
 b(-3,-30,4,1,steel);b(1,-31,2,4,band);
 b(-5,-27,3,2,band);b(-4,-24,2,2,ink);
 b(-3,-27,11,8,ink);b(-2,-26,9,6,shade);b(-1,-26,8,5,skin);
 b(-2,-28,10,1,band);b(-2,-27,11,1,ink);
 for(const x of [0,5]){
  b(x,-25,2,2,light);b(x+1,-25,1,2,ink);
 }
 b(3,-23,1,1,edge);b(2,-21,3,1,edge);
 b(-3,-22,2,1,steel);b(-2,-21,1,2,steel);b(-1,-20,9,1,steel);
 b(7,-24,1,5,steel);b(1,-20,4,1,light);
 if(uniform&&TeamLogos.peek(team.id)){
  uniformCrest(c,team.id,Math.round(-5*size*profile),Math.round(-29*size),Math.round(4*size*profile),Math.round(5*size));
  uniformCrest(c,team.id,Math.round(-7*size*profile),Math.round(-18*size),Math.round(3*size*profile),Math.round(4*size));
 }

 // Pivot the shaft at the lower glove. The upper glove rides the shaft.
 const pole=row?.[2]==='Defense'||row?.[2]==='Long Stick Midfield';
 const cradling=carrier&&p.cradleUntil>time;
 const swing=Math.sin(time*(cradling?23:7)+seed%11);
 let angle=(pole?-.54:p.keeper?-1.03:-.95)+cycle*.13+(carrier ? (cradling ? .46:.19)*swing:.05*breath);
 if(throwBall)angle+=follow*((a==='shoot' ? .12:-.12)-angle);
 if(a==='check')angle+=(-.08-angle)*reach;
 if(a==='catch')angle+=(-.32-angle)*reach;
 if(a==='scoop')angle+=(.28-angle)*reach;
 if(faceDodge)angle+=(-2.22-angle)*pulse;
 if(spin)angle+=(-1.39-angle)*pulse;
 if(a==='save')angle+=(-1.16-angle)*reach;
 if(celebrate)angle=-1.17+.09*swing;
 if(a==='salute')angle+=(-1.82-angle)*pulse;
 if(goalSalute)angle=-1.77+.18*Math.sin(time*9);
 const dx=Math.cos(angle),dy=Math.sin(angle);
 const lift=goalSalute?6:a==='salute'?pulse*5:0;
 const bx=4+follow*2+low-(faceDodge?pulse*5:0),by=-9+cycle*.65-(faceDodge?pulse*5:0)-lift;
 const len=pole?23:p.keeper?18:16;
 const hx=Math.round(bx+dx*len),hy=Math.round(by+dy*len);
 const gx=Math.round(bx+dx*7),gy=Math.round(by+dy*7);
 const endX=bx-dx*5,endY=by-dy*5;
 line(endX-1,endY-1,hx-1,hy-1,3,ink);
 line(endX,endY,hx,hy,1,light);line(endX,endY,bx,by,1,band);
 // Flared scoop, narrow throat and alternating mesh knots.
 for(const pixel of pocketFrame(angle,p.keeper))b(hx+pixel.x,hy+pixel.y,1,1,pixel.color);
 if(carrier){
  carryPockets.set(p,{x:p.x+facing*(Math.round(lean*size)+Math.round(hx*size*profile)),y:p.y+Math.round(bob*size)+Math.round(hy*size)-Math.round(jump*size)});
  b(hx-2,hy-2,5,5,gold);b(hx-1,hy-2,3,3,light);
 }
 for(const [shoulder,x,y] of [[-7,bx,by],[6,gx,gy]]){
  const ex=shoulder<0?-6:8,ey=shoulder<0?-8:-12;
  line(ex-2,ey-2,x-2,y-2,5,ink);
  line(shoulder-1,-14,ex-1,ey-1,3,skin);
  line(ex-1,ey-1,x-1,y-1,3,shade);
  line(ex,ey,x,y,1,skin);
  b(x-2,y-2,5,5,ink);b(x-1,y-1,3,3,band);b(x-1,y-1,3,1,light);
 }
 c.restore();
}

function officialSprite(c,p,signal,size){
 const [skin,shade,edge]=coachSkin[2];
 const dark='#192434',black='#0c1420',light='#eef5f4',steel='#9fb0ba';
 const phase=(p.stride||0)*Math.PI/3;
 const run=Math.min(1,Math.hypot(p.vx,p.vy)/54),swing=Math.sin(phase)*run;
 const bob=Math.round(Math.cos(phase*2)*run);
 c.save();
 c.translate(Math.round(p.x),Math.round(p.y));
 c.scale(p.facing,1);
 const b=(x,y,w,h,color)=>{
  const left=Math.round(x*size),top=Math.round(y*size);
  box(left,top,Math.round((x+w)*size)-left,Math.round((y+h)*size)-top,color,c);
 };
 const limb=(x,y,toX,toY,width,color)=>{
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(toX-x),Math.abs(toY-y))));
  for(let i=0;i<=steps;i++)b(x+(toX-x)*i/steps,y+(toY-y)*i/steps,width,width,color);
 };
 b(-9,-1,18,3,'#154739');
 b(-6,2,12,1,'#154739');
 for(const foot of [-1,1]){
  const x=foot*4+Math.round(swing*foot*5);
  const lift=-Math.round(Math.max(0,foot*Math.cos(phase))*run*4);
  limb(foot*3-2,-9+bob,x-2,-3+lift,4,black);
  b(x-2,-3+lift,6,3,black);
  b(x-1,-2+lift,4,1,steel);
 }
 c.translate(Math.round(run*size),Math.round(bob*size));
 for(const arm of [-1,1]){
  const raised=signal&&arm===1;
  const x=raised?12:arm*8+Math.round(arm*swing*4),y=raised?-25:-13+Math.round(arm*swing*3);
  limb(arm*6-2,-19,x-2,y-1,4,black);
  limb(arm*6-1,-18,x-1,y,2,arm===1?skin:shade);
  b(x-1,y,3,3,skin);
  if(raised&&signal.flag){b(x,y-11,1,9,black);b(x+1,y-11,6,4,'#ffd05a');}
 }
 b(-7,-22,14,13,black);
 b(-6,-21,12,11,light);
 for(const x of [-5,-1,3])b(x,-21,2,10,dark);
 b(-6,-12,12,2,dark);
 b(-2,-12,3,2,steel);
 b(-5,-32,11,11,black);
 b(-4,-30,9,8,shade);
 b(-2,-29,7,6,skin);
 b(4,-27,2,2,skin);
 b(1,-28,1,2,black);
 b(3,-24,2,1,edge);
 b(-6,-33,12,4,black);
 b(-4,-34,9,2,dark);
 b(-5,-31,10,1,light);
 b(4,-31,5,2,black);
 b(1,-21,1,4,black);
 b(1,-18,2,1,steel);
 c.restore();
}
