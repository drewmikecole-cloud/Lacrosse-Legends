'use strict';

// The cover art uses fixed poses at native pixel resolution.
function drawMenuPlayer(scene,art,{x,y,facing,size,kit,tone,number,running,longStick}){
 const c=art.getContext('2d');
 const [skin,shade,highlight]=coachSkin[tone];
 const dark='#142330',steel='#9cbcc8',light='#f8f7dd';
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 function segment(ax,ay,bx,by,width,color){
  const steps=Math.max(Math.abs(bx-ax),Math.abs(by-ay),1),offset=Math.floor(width/2);
  for(let i=0;i<=steps;i++){
   rect(Math.round(ax+(bx-ax)*i/steps)-offset,Math.round(ay+(by-ay)*i/steps)-offset,width,width,color);
  }
 }
 function limb([shoulder,elbow,hand],width,top,bottom){
  segment(...shoulder,...elbow,width+2,dark);
  segment(...elbow,...hand,width+2,dark);
  segment(...shoulder,...elbow,width,top);
  segment(...elbow,...hand,width,bottom);
 }
 function glove([gx,gy]){
  rect(gx-2,gy-2,5,5,dark);
  rect(gx-1,gy-1,3,3,kit.accent);
  rect(gx-1,gy-1,2,1,light);
 }
 c.clearRect(0,0,art.width,art.height);
 rect(8,41,24,2,'#163e39');
 rect(11,43,18,1,'#163e39');

 const legs=running?[
  [[21,29],[26,33],[26,38]],[[15,29],[12,34],[9,39]]
 ]:[
  [[22,29],[23,35],[25,39]],[[15,29],[14,35],[13,39]]
 ];
 for(const leg of legs){
  const [fx,fy]=leg[2];
  limb(leg,3,kit.color,steel);
  rect(fx-3,fy-1,8,4,dark);
  rect(fx-2,fy,6,2,light);
 }

 const upperHand=longStick?[28,21]:[27,17],lowerHand=[18,26];
 const farArm=[[24,20],[29,24],upperHand],nearArm=[[12,20],[10,25],lowerHand];
 limb(farArm,3,kit.accent,shade);

 // Torso, shoulder pads and shorts.
 rect(13,17,11,15,dark);
 rect(11,18,15,5,dark);
 rect(12,19,13,4,kit.color);
 rect(14,19,9,11,kit.color);
 rect(13,20,2,3,kit.accent);
 rect(22,20,2,3,kit.accent);
 rect(14,28,9,1,kit.accent);
 rect(14,29,9,3,'#243848');
 rect(15,31,3,1,kit.color);
 shirtNumber((x,y,w,h,color)=>rect(x+18,y+39,w,h,color),number,facing,jerseyNumberColor(kit.color));

 // Helmet and grille. The face stays visible in both directions.
 rect(12,5,11,2,dark);rect(10,7,15,11,dark);rect(11,8,13,6,kit.color);
 rect(13,6,8,3,kit.color);rect(13,7,5,1,kit.accent);rect(12,9,2,3,kit.accent);
 rect(14,11,12,6,dark);rect(15,12,10,5,skin);rect(15,15,9,2,shade);
 rect(17,12,2,2,light);rect(18,12,1,2,dark);rect(22,12,1,2,dark);
 rect(21,14,2,1,highlight);
 rect(14,10,12,1,kit.accent);rect(24,11,2,7,steel);
 rect(15,16,11,1,steel);rect(17,18,7,1,steel);rect(19,16,1,2,light);
 rect(14,17,2,2,dark);

 // The shaft passes through both grips. The nearer arm sits in front of it.
 const foot=longStick?[6,32]:[9,36],head=longStick?[38,16]:[33,10];
 segment(...foot,...head,3,dark);segment(...foot,...head,1,steel);
 const angle=Math.atan2(head[1]-foot[1],head[0]-foot[0]);
 for(const pixel of pocketFrame(angle,false))rect(head[0]+pixel.x,head[1]+pixel.y,1,1,pixel.color);
 if(running){
  rect(head[0]-1,head[1]-1,3,3,'#f6c361');
  rect(head[0]-1,head[1]-1,2,1,light);
 }
 glove(upperHand);
 limb(nearArm,3,kit.accent,skin);
 glove(lowerHand);

 scene.save();
 scene.translate(Math.round(x),Math.round(y));
 scene.scale(facing,1);
 scene.imageSmoothingEnabled=false;
 scene.drawImage(art,-Math.round(19*size),-Math.round(41*size),Math.round(art.width*size),Math.round(art.height*size));
 scene.restore();
}

function drawMenuScene(canvas,page){
 const height=240,width=Math.max(100,Math.round(canvas.clientWidth*height/(canvas.clientHeight||1)));
 if(!canvas.clientHeight||(canvas.width===width&&canvas.height===height&&canvas.dataset.scene===page))return;
 canvas.width=width;canvas.height=height;canvas.dataset.scene=page;
 const c=canvas.getContext('2d');
 const portrait=width<height,home=page==='home',fieldTop=home&&portrait?125:141;
 const fill=(color,x,y,w,h)=>{
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
 };
 const path=(color,points)=>{
  c.fillStyle=color;c.beginPath();
  for(const [i,[x,y]] of points.entries()){
   if(i===0)c.moveTo(Math.round(x),Math.round(y));else c.lineTo(Math.round(x),Math.round(y));
  }
  c.closePath();c.fill();
 };
 const random=leaderRandom('legends-opening-stadium');
 const sky=['#182842','#263956','#3a4764','#525878','#806579','#af796f','#e8a17c'];
 sky.forEach((color,i)=>fill(color,0,i*13,width,13));
 const glow=c.createRadialGradient(width*.53,57,3,width*.53,57,width*.57);
 glow.addColorStop(0,'#ffbf8c60');glow.addColorStop(1,'#ffbf8c00');
 fill(glow,0,0,width,91);
 for(let i=0;i<Math.ceil(width/8);i++){
  const x=random()*width,y=4+random()*43;
  if(i%3===0)fill('#f4ce9699',x,y,2,1);
  else fill(i%2?'#d9908570':'#b6a0ae43',x,y+28,12+random()*24,2);
 }

 // Stepped grandstands give the crowd and light towers a clear silhouette.
 const roof=x=>49+Math.round(Math.sin(x/width*Math.PI)*19);
 for(let x=0;x<width;x+=4){
  const top=roof(x);
  fill('#101e32',x,top-4,4,fieldTop-top+4);
  fill('#486278',x,top,4,3);
  fill('#253e53',x,top+4,4,fieldTop-top-4);
  for(let y=top+11;y<fieldTop-7;y+=7)fill('#142839',x,y,4,2);
 }
 for(const x of [width*.08,width*.28,width*.72,width*.92]){
  const top=roof(x)-19;
  fill('#132536',x-1,top+3,3,24);
  fill('#132536',x-9,top-1,19,7);
  fill('#557584',x-8,top,17,5);
  for(let n=-7;n<=7;n+=5)fill('#fff1cb',x+n,top+1,3,2);
 }
 const crowd=['#7e989c','#b0b5a4','#b96c60','#64a7a1','#415c72','#e4ac84'];
 for(let x=1;x<width;x+=3){
  for(let y=roof(x)+7;y<fieldTop-8;y+=4){
   if(random()<.68){
    const offset=random()<.5?1:0;
    fill(crowd[Math.floor(random()*crowd.length)],x+offset,y,1,1);
    fill('#40596a',x+offset,y+1,2,1);
   }
  }
 }
 fill('#789190',0,fieldTop-7,width,2);
 fill('#1c3042',0,fieldTop-5,width,5);
 for(let x=6;x<width;x+=24){
  fill('#476574',x,fieldTop-5,12,2);
  fill('#9eb8b0',x+2,fieldTop-4,8,1);
 }

 const grass=['#317667','#296b5e','#286451','#24594e','#204c45','#173e3b'];
 const fieldHeight=height-fieldTop;
 grass.forEach((color,i)=>fill(color,0,fieldTop+Math.floor(fieldHeight*i/grass.length),width,Math.ceil(fieldHeight/grass.length)));
 for(let n=-4;n<4;n+=2){
  const middle=width*.5;
  path('#81d0a416',[[middle+width*n*.13,fieldTop],[middle+width*(n+1)*.13,fieldTop],
   [middle+width*(n+1)*.38,height],[middle+width*n*.38,height]]);
 }
 const mid=width*.5;
 fill('#a9d8b777',mid-1,fieldTop,2,fieldHeight);
 c.strokeStyle='#a9d8b777';c.lineWidth=1;
 c.beginPath();c.ellipse(mid,fieldTop+fieldHeight*.58,Math.max(20,width*.13),fieldHeight*.21,0,0,Math.PI*2);c.stroke();
 for(let n=0;n<Math.ceil(width*1.3);n++){
  fill('#b8dec82a',random()*width,fieldTop+random()*fieldHeight,1+Math.floor(random()*3),1);
 }
 for(const x of [width*.075,width*.925]){
  c.strokeStyle='#bde5cb55';c.beginPath();
  c.ellipse(x,fieldTop+13,13,6,0,0,2*Math.PI);c.stroke();
  fill('#c88b70',x-4,fieldTop+3,9,1);
  fill('#e0ac8c',x-4,fieldTop+3,1,7);
  fill('#e0ac8c',x+4,fieldTop+3,1,7);
 }

 const kits=[
  {color:'#3089bc',accent:'#abedf1'},{color:'#b55267',accent:'#ffcc9c'},
  {color:'#1a9c83',accent:'#c8f3b0'},{color:'#715bb1',accent:'#efd7ff'},
  {color:'#b97436',accent:'#ffe6a1'}
 ];
 const players=home?(portrait?
  [[.15,143,1,.86],[.84,143,-1,.86],[.46,157,1,1.37]]:
  [[.105,188,1,1.12],[.407,184,-1,1.12],[.258,216,1,2.02]]):
  (portrait?[[.16,167,1,.8],[.84,167,-1,.8],[.24,187,1,.95],[.77,189,-1,.95],[.48,201,1,1.25]]:
   [[.19,174,1,1.03],[.82,173,-1,1.03],[.34,190,1,1.22],[.69,191,-1,1.22],[.50,194,1,1.54]]);
 const art=document.createElement('canvas');
 art.width=46;art.height=44;
 for(const [i,[x,y,facing,size]] of players.entries()){
  drawMenuPlayer(c,art,{x:width*x,y,facing,size,kit:kits[i],tone:i%coachSkin.length,number:7+i*9,
   running:i===players.length-1,longStick:i===1});
 }
}
