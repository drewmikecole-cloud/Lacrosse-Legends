'use strict';

const coachLooks={
 skin: ['Fair','Peach','Olive','Warm brown','Deep brown','Dark brown'],
 hair: ['Side part','Close crop','Curls','High top','Long','Shaved','Cap'],
 color: ['Black','Brown','Auburn','Blond','Gray'],
 facial: ['Clean shaven','Stubble','Mustache','Goatee','Full beard']
};
const coachSkin=[
 ['#f6c39b','#cc8b72','#a46155'],
 ['#e9ab83','#bc755a','#965548'],
 ['#ca9169','#9f6448','#784639'],
 ['#ab704d','#834d39','#5e352e'],
 ['#86543d','#633e32','#482921'],
 ['#684333','#4c3028','#361f1c']
];
const coachHair=[
 ['#24252e','#444756'],['#473026','#704331'],['#7a3730','#ac5741'],
 ['#b58446','#ecc177'],['#656578','#a4a7b2']
];
const coachPortraitOptions={
 skin:'Skin tone',hair:'Hairstyle',color:'Hair color',facial:'Facial hair'
};


function randomCoach(currentName,appearance){
 const look=Object.fromEntries(Object.entries(coachLooks).map(([key,options])=>[key,Math.floor(Math.random()*options.length)]));
 if(look.skin===appearance.skin)look.skin=(look.skin+1)%coachLooks.skin.length;
 return {name:generatedPersonName(Math.random,new Set([currentName])),appearance:look};
}

function coachAppearance(value){
 return Object.fromEntries(Object.entries(coachLooks).map(([key,options])=>{
  const index=value?.[key];
  return [key,Number.isInteger(index)&&index>=0&&index<options.length?index:0];
 }));
}
function coachPortraitMarkup(){
 return '<canvas class="coach-portrait" width="28" height="30" role="img" aria-label="Pixel coach portrait"></canvas>';
}
function coachAppearanceInputs(appearance){
 return '<div class="coach-appearance">'+Object.entries(coachPortraitOptions).map(([key,label])=>
  '<label>'+label+'<select data-coach-look="'+key+'">'+coachLooks[key].map((option,index)=>
   '<option value="'+index+'"'+(index===appearance[key]?' selected':'')+'>'+option+'</option>'
  ).join('')+'</select></label>'
 ).join('')+'</div>';
}
function paintCoachPortrait(canvas,value,team){
 if(!canvas)return;
 const look=coachAppearance(value);
 const [skin,shadow,edge]=coachSkin[look.skin];
 const [hair,highlight]=coachHair[look.color];
 const c=canvas.getContext('2d');
 const block=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const outline='#121e2c',shirt=team?.color||'#3c8593',trim=team?.accent||'#9cf4dc';
 c.clearRect(0,0,28,30);
 // Jacket and collar.
 block(outline,3,27,22,3);block(outline,6,25,16,3);
 block(shirt,4,28,20,2);block(shirt,7,26,14,3);
 block(shadow,11,22,6,5);block(skin,12,22,4,5);
 block(trim,8,26,4,1);block(trim,16,26,4,1);block(outline,13,28,2,2);
 // Face silhouette, ears, and side lighting.
 block(outline,8,7,12,17);block(outline,6,13,3,6);block(outline,19,13,3,6);
 block(edge,7,14,2,4);block(shadow,19,14,2,4);
 block(shadow,9,8,10,14);block(skin,10,9,8,12);block(shadow,18,10,1,10);
 block(skin,11,21,6,2);block(edge,10,22,1,1);block(edge,17,22,1,1);
 // Small, offset features give the face a slight turn.
 block(edge,10,13,3,1);block(edge,16,13,2,1);
 block('#fff2dc',10,14,3,1);block('#fff2dc',16,14,2,1);
 block(outline,11,14,1,1);block(outline,16,14,1,1);
 block(shadow,14,15,1,3);block(edge,14,17,2,1);
 block(edge,12,20,4,1);block(skin,13,21,2,1);
 switch(look.hair){
  case 0:
   block(outline,8,6,13,5);block(hair,9,5,10,4);block(hair,8,8,4,5);block(hair,18,7,2,6);
   block(highlight,10,6,8,1);block(highlight,10,7,6,1);block(skin,13,9,5,1);
   break;
  case 1:
   block(hair,9,7,10,3);block(hair,10,6,8,1);block(hair,8,9,2,4);block(hair,18,9,2,4);
   block(highlight,11,7,6,1);break;
  case 2:
   block(outline,7,7,14,5);block(hair,8,6,12,5);block(hair,10,4,7,3);
   block(hair,7,8,3,5);block(hair,18,8,3,5);
   for(const [x,y] of [[10,6],[14,5],[17,7],[9,9],[14,9]])block(highlight,x,y,2,1);
   break;
  case 3:
   block(outline,8,4,12,7);block(hair,9,3,10,6);block(hair,8,5,12,4);
   block(highlight,10,4,8,1);block(hair,8,9,2,3);block(hair,18,9,2,3);break;
  case 4:
   block(outline,7,6,14,6);block(hair,8,5,12,6);block(hair,7,8,3,13);block(hair,18,8,3,13);
   block(highlight,9,7,8,1);block(highlight,8,11,1,7);block(highlight,19,11,1,7);break;
  case 5:
   block(shadow,10,7,8,1);block(skin,11,7,6,2);break;
  case 6:
   block(outline,7,6,14,5);block(shirt,9,4,10,5);block(shirt,8,6,12,3);
   block(trim,13,5,3,2);block(outline,12,9,11,2);block(shirt,13,9,9,1);break;
 }
 if(look.facial===1){
  for(const [x,y] of [[10,18],[11,20],[13,22],[15,22],[17,21],[18,19]])block(highlight,x,y,1,1);
 }else if(look.facial===2){block(hair,11,18,6,2);block(skin,13,18,1,1);}
 else if(look.facial===3){block(hair,11,18,6,1);block(hair,12,21,4,2);block(highlight,13,22,2,1);}
 else if(look.facial===4){
  block(hair,9,17,2,5);block(hair,17,17,2,5);block(hair,10,21,8,2);
  block(hair,11,18,6,1);block(hair,11,22,6,2);block(highlight,12,22,4,1);
 }
}
