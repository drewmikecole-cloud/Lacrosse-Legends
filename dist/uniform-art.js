'use strict';

function jerseyKitButtons(team,side){
 return Object.entries(JERSEY_KITS).map(([kit,label])=>{
  const color=jerseyColors(team,kit).jersey;
  const mode=side===undefined?'data-jersey-kit="'+kit+'" aria-pressed="'+(jerseyKit===kit)+'"':
   'data-match-side="'+side+'" data-match-kit="'+kit+'"';
  return '<button type="button" class="quiet kit-choice" '+mode+' style="--kit-swatch:'+color+'">'+label+'</button>';
 }).join('');
}

// All tops use the same 12-by-8 panel layout so the preview and field sprites share the cuts.
function uniformPanels(draw,uniform){
 const {trim,style}=uniform;
 switch(style){
  case 'away':
   draw(0,1,2,5,trim);draw(10,1,2,5,trim);draw(2,6,8,1,trim);break;
  case 'alternate':
   draw(0,0,4,2,trim);draw(1,2,2,2,trim);draw(2,4,2,2,trim);draw(4,6,3,1,trim);
   draw(10,0,2,2,trim);break;
  case 'heritage':
   draw(0,0,3,1,trim);draw(9,0,3,1,trim);
   draw(0,3,2,1,trim);draw(10,3,2,1,trim);
   draw(0,5,2,1,trim);draw(10,5,2,1,trim);
   draw(0,7,12,1,trim);break;
  case 'blackout':
   draw(0,0,1,7,trim);draw(11,0,1,7,trim);draw(4,0,4,1,trim);break;
  case 'rush':
   draw(0,0,3,2,trim);draw(9,0,3,2,trim);
   draw(0,2,2,2,trim);draw(10,2,2,2,trim);draw(0,4,1,3,trim);draw(11,4,1,3,trim);break;
  default:
   draw(0,0,3,2,trim);draw(9,0,3,2,trim);
   draw(0,3,1,3,trim);draw(11,3,1,3,trim);draw(0,7,12,1,trim);
 }
}

function uniformCrest(context,id,x,y,width,height){
 const art=TeamLogos.peek(id);
 if(!art||width<1||height<1)return;
 const scale=Math.min(width/art.width,height/art.height);
 const w=Math.max(1,Math.round(art.width*scale)),h=Math.max(1,Math.round(art.height*scale));
 context.imageSmoothingEnabled=false;
 context.drawImage(art.buffer,art.left,art.top,art.width,art.height,
  x+Math.floor((width-w)/2),y+Math.floor((height-h)/2),w,h);
}

function paintUniformPreview(canvas,team,kit){
 const key=team.id+':'+kit;
 canvas.dataset.uniformPreview=key;
 canvas.setAttribute('aria-label',team.city+' '+team.name+' '+JERSEY_KITS[kit]+' uniform preview');
 function draw(){
  const uniform=jerseyColors(team,kit),{jersey,helmet,shorts,trim}=uniform;
  const c=canvas.getContext('2d'),border='#09131d',metal='#bacbd7';
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  rect(0,0,112,70,'#17303b');
  for(let x=4;x<112;x+=14)rect(x,4,1,62,'#23434d');
  rect(3,65,106,1,'#30505a');
  // Jersey and sleeve seams.
  rect(18,9,34,49,border);rect(14,13,42,36,border);rect(9,18,52,15,border);
  rect(17,14,36,41,jersey);rect(12,20,46,11,jersey);
  rect(12,29,6,2,trim);rect(52,29,6,2,trim);
  uniformPanels((x,y,w,h,color)=>rect(17+x*3,14+y*5,w*3,h*5,color),uniform);
  rect(28,10,14,5,trim);rect(30,10,10,3,border);
  rect(19,53,32,2,trim);rect(18,34,1,18,'#10182070');rect(51,34,1,18,'#10182070');
  uniformCrest(c,team.id,26,16,18,18);
  shirtNumber((x,y,w,h,color)=>rect(34+x*2,70+y*2,w*2,h*2,color),'12',1,jerseyNumberColor(jersey));
  // Helmet with lead crest, cage, vents and crown stripe.
  rect(74,8,23,21,border);rect(70,12,30,17,border);rect(76,10,18,17,helmet);rect(72,14,25,12,helmet);
  rect(77,11,12,2,trim);rect(73,25,26,3,trim);rect(94,18,8,3,border);
  rect(95,21,2,13,metal);rect(97,23,8,2,metal);rect(97,27,8,2,metal);rect(99,33,6,2,metal);rect(104,24,2,10,metal);
  uniformCrest(c,team.id,75,14,16,12);
  // Shorts and side piping.
  rect(73,43,31,17,border);rect(71,49,34,14,border);
  rect(74,44,29,13,shorts);rect(73,51,13,10,shorts);rect(90,51,13,10,shorts);
  rect(74,45,28,2,trim);rect(74,49,2,10,trim);rect(100,49,2,10,trim);
  rect(86,54,4,10,border);
 }
 draw();
 if(!TeamLogos.peek(team.id))TeamLogos.load(team.id).then(()=>{
  if(canvas.isConnected&&canvas.dataset.uniformPreview===key)draw();
 }).catch(()=>{});
}
