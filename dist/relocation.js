'use strict';

const RELOCATION_MARKETS=new Map([
 ['ABQ','Albuquerque','NM'],['ANC','Anchorage','AK'],['ATX','Austin','TX'],
 ['BOI','Boise','ID'],['BUF','Buffalo','NY'],['CGY','Calgary','AB'],
 ['CIN','Cincinnati','OH'],['CLE','Cleveland','OH'],['DAL','Dallas','TX'],
 ['EDM','Edmonton','AB'],['FRE','Fresno','CA'],['HOU','Houston','TX'],
 ['IND','Indianapolis','IN'],['KAN','Kansas City','MO'],['LV','Las Vegas','NV'],
 ['LOU','Louisville','KY'],['MEM','Memphis','TN'],['MKE','Milwaukee','WI'],
 ['MIN','Minneapolis','MN'],['MTL','Montreal','QC'],['NSH','Nashville','TN'],
 ['NO','New Orleans','LA'],['OKC','Oklahoma City','OK'],['OMA','Omaha','NE'],
 ['ORL','Orlando','FL'],['OTT','Ottawa','ON'],['PHX','Phoenix','AZ'],
 ['PIT','Pittsburgh','PA'],['PDX','Portland','OR'],['SAC','Sacramento','CA'],
 ['SD','San Diego','CA'],['SJ','San Jose','CA'],['SEA','Seattle','WA'],
 ['SPK','Spokane','WA'],['STL','St. Louis','MO'],['TPA','Tampa','FL'],
 ['TOR','Toronto','ON'],['TUC','Tucson','AZ'],['VAN','Vancouver','BC'],
 ['WDC','Washington','DC','Washington DC'],['WPG','Winnipeg','MB']
].map(([code,city,region,displayCity=city])=>[code,{code,city:displayCity,label:city+', '+region}]));
const RELOCATION_PAGE_SIZE=8;

function canRelocateClub(id){
 return Number.isInteger(activeSlot)&&season?.club===id&&!L.college&&!season.foundingDraft;
}
function openRelocationMarkets(){
 const usedCities=new Set(L.teams.map(team=>team.city));
 for(const id of [...upcomingProExpansion(),season.expansionProtection?.club]){
  const expansion=expansionTeam(id);
  if(expansion)usedCities.add(expansion.city);
 }
 return [...RELOCATION_MARKETS.values()].filter(market=>!usedCities.has(market.city));
}
function renderRelocation(){
 const team=L.team(clubProfile.id);
 const markets=openRelocationMarkets();
 const selected=markets.find(market=>market.code===clubProfile.destination);
 const pages=Math.max(1,Math.ceil(markets.length/RELOCATION_PAGE_SIZE));
 const page=clubProfile.relocationPage=clamp(clubProfile.relocationPage,0,pages-1);
 const start=page*RELOCATION_PAGE_SIZE;
 const cards=markets.slice(start,start+RELOCATION_PAGE_SIZE).map(market=>
  '<button type="button" class="quiet" data-relocation-city="'+market.code+'" aria-pressed="'+(selected===market)+'">'+
  escapeRoster(market.label)+'</button>').join('');
 const current=RELOCATION_MARKETS.get(team.relocation)?.label??team.city;
 $('desk').innerHTML='<article class="card relocation-card"><header class="lobby-card-header"><h2>Relocate '+escapeRoster(team.name)+'</h2>'+
  '<button type="button" class="quiet" data-relocation-action="back">Back to team</button></header>'+
  '<p class="roster-note">'+escapeRoster(current)+' <span aria-hidden="true">→</span> '+escapeRoster(selected?.label??'Choose a city')+'</p>'+
  '<div class="relocation-cities" aria-label="Open cities">'+cards+'</div>'+
  '<footer>'+
  programPager(page,markets.length,'data-relocation-page')+
  '<button type="button" class="primary" data-relocation-action="confirm"'+(selected?'':' disabled')+'>Confirm Move</button></footer></article>';
}
function handleClubRelocation(button){
 const {relocationAction,relocationPage,relocationCity}=button.dataset;
 if(!relocationAction&&!relocationPage&&!relocationCity)return false;
 if(!canRelocateClub(clubProfile?.id))return true;
 if(relocationAction==='open'&&view==='club-profile'){
  clubProfile.relocationPage=0;
  clubProfile.destination=null;
  clubProfile.relocationNotice='';
  view='relocation';
  render();
  GameMenus.focus($('desk').querySelector('[data-relocation-city]'));
  return true;
 }
 if(view!=='relocation')return true;
 const markets=openRelocationMarkets();
 if(relocationAction==='back'){
  view='club-profile';
  render();
  GameMenus.focus($('desk').querySelector('[data-relocation-action="open"]'));
 }else if(relocationAction==='confirm'){
  const market=markets.find(city=>city.code===clubProfile.destination);
  if(!market)return true;
  season.clubRelocations={...season.clubRelocations,[season.club]:market.code};
  L=franchiseLeagueForSave(season);
  const saved=Franchise.save(activeSlot,season);
  clubProfile.relocationNotice='Club moved to '+market.label+(saved?'.':' for this session.');
  view='club-profile';
  render();
  GameMenus.focus($('desk').querySelector('[data-relocation-action="open"]'));
 }else if(relocationPage){
  clubProfile.relocationPage+=Number(relocationPage);
  renderRelocation();
  GameMenus.focus($('desk').querySelector('[data-relocation-page="'+relocationPage+'"]:not(:disabled),[data-relocation-page]:not(:disabled)'));
 }else if(markets.some(market=>market.code===relocationCity)){
  clubProfile.destination=relocationCity;
  renderRelocation();
  GameMenus.focus($('desk').querySelector('[data-relocation-city][aria-pressed="true"]'));
 }
 return true;
}
