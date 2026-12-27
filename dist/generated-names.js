'use strict';

const generatedGivenNames=[
 'Adrian','Alex','Amari','Andre','Ansel','Avery','Ayan','Beckett','Blake','Caleb','Cameron','Casey','Cole','Darius','Devin',
 'Diego','Drew','Elias','Emmett','Evan','Felix','Finn','Gabriel','Grant','Harvey','Hayden','Isaiah','Jalen','Jasper','Jude',
 'Kai','Keon','Kieran','Leo','Logan','Luca','Malachi','Marco','Mateo','Micah','Milan','Miles','Morgan','Nasir','Nico','Noah',
 'Omar','Oscar','Parker','Quinn','Reese','Reid','Riley','Rory','Rowan','Samir','Santiago','Sean','Silas','Tariq','Taylor','Theo',
 'Tristan','Wesley','Wyatt','Zane'
];
const generatedFamilyNames=[
 'Alvarez','Archer','Barrett','Bennett','Bishop','Brooks','Carter','Castillo','Chen','Choi','Coleman','Cruz','Dalton','Davis',
 'Delgado','Dorsey','Ellis','Figueroa','Foster','Gibson','Grady','Hale','Hassan','Hayes','Holt','Ibrahim','Jackson','Jensen',
 'Keller','Khan','Kim','King','Lewis','Lin','Liu','Lopez','Lowell','Marin','McBride','McKay','Mercer','Mitchell','Montoya',
 'Nash','Nguyen','Nolan','Ortega','Owens','Park','Patel','Price','Ramsey','Reed','Reyes','Rivera','Robinson','Shaw','Silva',
 'Singh','Soto','Stewart','Torres','Vaughn','Walker','Wells','Yamamoto','Young'
];
function generatedPersonName(random,excluded=new Set()){
 const families=generatedFamilyNames.length,total=generatedGivenNames.length*families;
 const first=Math.floor(random()*total);
 for(let offset=0;offset<total;offset++){
  const index=(first+offset)%total;
  const name=generatedGivenNames[Math.floor(index/families)]+' '+generatedFamilyNames[index%families];
  if(!excluded.has(name))return name;
 }
 return 'Alex West';
}
