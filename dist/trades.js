'use strict';
let tradeDraft=null;

const TRADE_ATTEMPTS=3,TRADE_COOLDOWN_WEEKS=3;
const TRADE_CASH_BUDGET=100000,TRADE_CASH_MAX=50000,TRADE_CASH_STEP=5000;

function tradeWeek(){
 return (season.tradeWeekBase??0)+season.week+(season.stage??0)+Number(season.finished)+(season.freeAgency?.completedWeeks??0);
}
function tradeNegotiation(club){
 const key=season.club+':'+club;
 const record=season.tradeNegotiations?.[key];
 const weeks=Math.max(0,(record?.until??0)-tradeWeek());
 return {key,weeks,attempts:record?.until&&!weeks?0:record?.attempts??0};
}
function tradeCashBalance(club){
 return season.tradeCash?.[club]??TRADE_CASH_BUDGET;
}

function tradePackage(players,ids){
 const selected=new Set(ids.filter(Boolean));
 return players.filter(player=>selected.has(player[3]));
}

function tradePickId(year,round,club){return 'pick:'+year+':'+round+':'+club;}
function tradePickAssets(club){
 const first=(season.year||1)+(season.rookieDraft?2:1);
 const active=season.offseason==='draft'?season.rookieDraft:null;
 const live=active?draftPickIds(active).flatMap((id,index)=>{
  if(index<active.picks.length||active.order[index]!==club)return [];
  const {round,overall,pick}=draftSlot(active,index),origin=id.split(':')[3];
  const premium=1-pick/(active.order.length/DRAFT_ROUNDS+1);
  return [{id,index,label:'R'+round+' #'+overall+' · '+origin+(index===active.picks.length?' · On clock':''),
   value:[43500,25200,14800,8200][round-1]*(.82+premium*.40)}];
 }):[];
 return live.concat([first,first+1].flatMap(year=>Array.from({length:DRAFT_ROUNDS},(_,i)=>i+1).flatMap(round=>
  L.teams.filter(team=>(season.draftPickOwners?.[tradePickId(year,round,team.id)]??team.id)===club)
   .map(team=>{
    const id=tradePickId(year,round,team.id),record=L.standings(season,team.conference).find(row=>row.id===team.id);
    const projection=1-(record?.w??6)/Math.max(1,(record?.w??6)+(record?.l??6)||12);
    return {id,label:year+' Rd '+round+' · '+team.id,value:[43500,25200,14800,8200][round-1]*(.82+projection*.40)/(year===first?1:1.28)};
   }))));
}
function tradePlayerValue(player,club,goingOut){
 const rating=overall(player),base=(Math.max(0,rating-65)**2)*95+2500;
 const group=rosterGroup(player);
 const starter=matchLineup(club).some(row=>row[3]===player[3]);
 const depth=cpuRosterGroupCount(roster(club),group);
 return base*(goingOut&&starter?1.14:1)*(depth<=(CPU_DEPTH[group]??3)?1.10:1)*
  (1-clamp((salary(player)-estimatedSalary(rating))/150000,-.10,.20));
}

function tradePlayerAge(player){
 return estimatedProAge(player,realPlayerHistory(player),season.year||1);
}

function veteranTradePremium(requested,playerValues,offered,offerValues,sendPicks){
 const veteranValue=requested.reduce((sum,row,index)=>{
  const age=tradePlayerAge(row);
  return sum+(age>=30?playerValues[index]*Math.min(.24,.07+(age-30)*.025):0);
 },0);
 if(!veteranValue)return 0;
 const youngPlayerValue=offered.reduce((sum,row,index)=>sum+(tradePlayerAge(row)<=26?offerValues[index]:0),0);
 const draftValue=sendPicks.reduce((sum,pick)=>sum+pick.value,0);
 return Math.min(veteranValue,(youngPlayerValue+draftValue)*.28);
}

function reviewTrade(draft=tradeDraft,{cpuOffer=false}={}){
 const home=roster(season.club),away=roster(draft.club);
 const offered=tradePackage(home,draft.offer),requested=tradePackage(away,draft.receive);
 const sendPicks=tradePickAssets(season.club).filter(pick=>draft.offer.includes(pick.id));
 const receivePicks=tradePickAssets(draft.club).filter(pick=>draft.receive.includes(pick.id));
 const remove=(players,packageRows)=>players.filter(row=>!packageRows.includes(row));
 const nextHome=[...remove(home,offered),...requested];
 const nextAway=[...remove(away,requested),...offered];
 const homeSpace=GAME_CAP-payroll(nextHome),awaySpace=GAME_CAP-payroll(nextAway);
 const cash=draft.cash??0;
 const result={nextHome,nextAway,homeSpace,awaySpace,sendPicks,receivePicks,cash};
 const {weeks,attempts}=tradeNegotiation(draft.club);
 const reject=message=>({...result,message,accepted:false,canSubmit:false,chance:0});
 if(!offersOpen()&&!(season.offseason==='draft'&&draft.fromDraft))return reject('Trades reopen when offseason free agency opens.');
 if(weeks)return reject('Trade talks reopen in '+weeks+(weeks===1?' week.':' weeks.'));
 if(!Number.isInteger(cash)||cash<0||cash>Math.min(TRADE_CASH_MAX,tradeCashBalance(season.club)))
  return reject('This cash offer exceeds your available trade budget.');
 if(!(offered.length+sendPicks.length+cash)||!(requested.length+receivePicks.length))
  return reject('Add assets to both sides.');
 if(offered.length+sendPicks.length!==draft.offer.length||requested.length+receivePicks.length!==draft.receive.length)
  return reject('A player or pick is no longer available.');
 if(offered.some(row=>row[3]===season.injuredReserve))return reject('Activate a player before trading them off IR.');
 const changesPlayers=offered.length||requested.length;
 if(changesPlayers&&(activeRosterCount(nextHome)>PRO_ROSTER_LIMIT||nextAway.length>PRO_ROSTER_LIMIT))return reject('Each club must finish the trade with at most '+PRO_ROSTER_LIMIT+' players.');
 if(homeSpace<Math.min(0,GAME_CAP-payroll(home))||awaySpace<Math.min(0,GAME_CAP-payroll(away)))return reject('This deal would put a club over the salary cap.');
 if([nextHome,nextAway].some(rows=>new Set(rows.map(row=>row[3])).size!==rows.length))
  return reject('One club already lists that player.');
 if(changesPlayers&&(lineup(season.club,nextHome).some(row=>!row)||lineup(draft.club,nextAway).some(row=>!row)))
  return reject('Both clubs need a complete 10-player lineup.');
 const offerValues=offered.map(row=>tradePlayerValue(row,draft.club,false));
 const playerValues=requested.map(row=>tradePlayerValue(row,draft.club,true));
 const incoming=[...offerValues,...sendPicks.map(pick=>pick.value)];
 const outgoing=[...playerValues,...receivePicks.map(pick=>pick.value)];
 const sum=values=>values.reduce((total,value)=>total+value,0);
 if(cpuOffer){
  const ratio=sum(outgoing)/sum(incoming);
  return ratio>=TRADE_BLOCK_OFFER_MIN&&ratio<=TRADE_BLOCK_OFFER_MAX
   ?{...result,accepted:true,message:'Offer available.'}:reject('The CPU has withdrawn this offer.');
 }
 const cashValue=cash*.60;
 const premium=veteranTradePremium(requested,playerValues,offered,offerValues,sendPicks);
 const ratio=(sum(incoming)+cashValue+premium)/sum(outgoing);
 const lead=Math.max(cashValue,...incoming)/Math.max(...outgoing);
 const chance=clamp(Math.round((ratio-1.18)*160+50-Math.max(0,.60-lead)*60),1,100);
 const left=TRADE_ATTEMPTS-attempts;
 return {...result,chance,canSubmit:true,message:left+(left===1?' attempt':' attempts')+' left with this club.'};
}

function tradePageSize(){
 return window.innerHeight<=440?4:6;
}
const TRADE_MAX_PLAYERS=3;

function createTradeDraft(club=L.teams.find(team=>team.id!==season.club).id){
 return {club,offer:[],receive:[],cash:0,pages:{offer:0,receive:0},assets:{offer:'players',receive:'players'},positions:{offer:'',receive:''},status:''};
}

function openDraftTrade(){
 const draft=season.rookieDraft,index=draft?.picks.length;
 if(season.offseason!=='draft'||draft?.order[index]!==season.club)return;
 tradeDraft=createTradeDraft();
 tradeDraft.fromDraft=true;
 tradeDraft.assets={offer:'picks',receive:'picks'};
 tradeDraft.offer=[draftPickIds(draft)[index]];
 view='roster';rosterMode='trade';
 render();
}

function setTradePartner(club){
 if(tradeDraft.club===club)return;
 tradeDraft.club=club;
 tradeDraft.receive=[];
 tradeDraft.pages.receive=0;
 tradeDraft.positions.receive='';
 tradeDraft.browse='';
 tradeDraft.status='';
}

function tradeRoster(club){
 return roster(club).filter(row=>club!==season.club||row[3]!==season.injuredReserve)
  .sort((a,b)=>a[1].localeCompare(b[1]));
}

function profileTradeClub(profile){
 if(activeSlot===null||!season||L.college||!profile?.player)return null;
 const id=profile.player[3];
 // Use the current roster even when an award or Hall of Fame entry shows a former team.
 return L.teams.find(team=>roster(team.id).some(row=>row[3]===id))?.id??null;
}

function profileTradeButton(profile){
 const club=profileTradeClub(profile);
 if(!club)return '';
 const id=profile.player[3],own=club===season.club;
 if(own&&id===season.injuredReserve){
  return '<button type="button" class="quiet" title="Activate this player from IR to trade them" disabled>Add to Trade</button>';
 }
 const selected=own?tradeDraft?.offer.includes(id):tradeDraft?.club===club&&tradeDraft.receive.includes(id);
 return '<button type="button" class="quiet" data-trade-from-profile>'+(selected?'Open Trade':'Add to Trade')+'</button>';
}

function addProfilePlayerToTrade(){
 const club=profileTradeClub(selectedProfile);
 if(view!=='profile'||!club)return;
 const id=selectedProfile.player[3],own=club===season.club,side=own?'offer':'receive';
 const rosterRows=tradeRoster(club);
 const player=rosterRows.find(row=>row[3]===id);
 if(!player)return;
 tradeDraft??=own?createTradeDraft():createTradeDraft(club);
 if(!own)setTradePartner(club);
 const assets=tradeDraft[side],alreadyAdded=assets.includes(id);
 if(!alreadyAdded&&assets.length<TRADE_MAX_PLAYERS)assets.push(id);
 tradeDraft.status=assets.includes(id)?'':'This side is full. Remove an asset before adding '+selectedProfile.player[1]+'.';
 tradeDraft.assets[side]='players';
 if(tradeDraft.positions[side]&&tradeDraft.positions[side]!==player[2])tradeDraft.positions[side]=player[2];
 tradeDraft.pages[side]=0;
 tradeDraft.browse='';
 view='roster';rosterMode='trade';
 render();
 const rows=$('desk').querySelectorAll('[data-trade-pick]');
 [...rows].find(button=>button.dataset.tradePackage===side&&button.dataset.tradePick===id&&!button.disabled)?.focus({preventScroll:true});
}

function tradeAssetCard(side,asset,club,selected){
 const button='type="button" class="trade-asset-card" data-trade-pick="'+escapeRoster(asset.id)+'" data-trade-package="'+side+'"';
 if(!asset.row){
  const name=asset.label;
  return '<button '+button+' aria-label="'+(selected?'Remove ':'Add ')+escapeRoster(name)+'"><span class="trade-pick-icon" aria-hidden="true">PICK</span>'+
   '<span class="trade-asset-copy"><strong title="'+escapeRoster(name)+'">'+escapeRoster(name)+'</strong><small>Draft pick</small></span>'+
   '<b aria-hidden="true">'+(selected?'×':'+')+'</b></button>';
 }
 const row=asset.row,name=escapeRoster(row[1]),rating=overall(row);
 const info=positionShort[row[2]]+' · Age '+tradePlayerAge(row)+' · '+dollars(salary(row));
 return '<button '+button+' aria-label="'+(selected?'Remove ':'Add ')+name+', '+row[2]+', '+rating+' overall">'+
  '<img src="'+playerPortrait(row,club)+'" alt=""><span class="trade-asset-copy"><strong title="'+name+'">'+name+'</strong><small>'+info+'</small></span>'+
  '<span class="trade-ovr" data-rating="'+(rating>=85?'high':rating>=75?'mid':'low')+'">'+rating+'<small>OVR</small></span><b aria-hidden="true">'+(selected?'×':'+')+'</b></button>';
}
function tradeAssetsFor(club){
 const players=tradeRoster(club).map(row=>({id:row[3],row}));
 return {players,picks:tradePickAssets(club)};
}
function tradeBoardSide(side,club,assets){
 const selected=tradeDraft[side];
 const slots=Array.from({length:TRADE_MAX_PLAYERS},(_,index)=>{
  const id=selected[index],asset=[...assets.players,...assets.picks].find(item=>item.id===id);
  if(asset)return tradeAssetCard(side,asset,club,true);
  if(id)return '<button type="button" class="trade-asset-card trade-empty" data-trade-pick="'+escapeRoster(id)+'" data-trade-package="'+side+'">Remove unavailable asset</button>';
  return '<button type="button" class="trade-asset-card trade-empty" data-trade-browse="'+side+'"><b aria-hidden="true">+</b> Add asset</button>';
 }).join('');
 return '<section class="trade-side" data-trade-side="'+side+'"><h3>'+mark(club)+'<span>'+escapeRoster(L.full(club))+
  '<small>'+(side==='offer'?'You send':'You receive')+'</small></span><b>'+selected.length+'/'+TRADE_MAX_PLAYERS+'</b></h3><div class="trade-slots">'+slots+'</div></section>';
}
function tradeAssetPicker(side,club,assets){
 const selected=tradeDraft[side];
 const showPicks=tradeDraft.assets[side]==='picks';
 const options=[...new Set(assets.players.map(({row})=>row[2]))];
 const position=options.includes(tradeDraft.positions[side])?tradeDraft.positions[side]:'';
 const available=(showPicks?assets.picks:assets.players.filter(({row})=>!position||row[2]===position))
  .filter(asset=>!selected.includes(asset.id));
 const size=tradePageSize();
 const pages=Math.max(1,Math.ceil(available.length/size));
 const page=clamp(tradeDraft.pages[side],0,pages-1);
 tradeDraft.pages[side]=page;
 const pager='<div class="sub-pages"><button class="quiet" data-trade-page="-1" data-trade-package="'+side+'"'+(!page?' disabled':'')+'>Prev</button><span>'+(page+1)+' / '+pages+'</span>'+
  '<button class="quiet" data-trade-page="1" data-trade-package="'+side+'"'+(page+1===pages?' disabled':'')+'>Next</button></div>';
 return '<section class="trade-asset-picker"><div class="trade-picker-tools"><strong>'+escapeRoster(L.full(club))+'</strong>'+
  '<button type="button" class="quiet" data-trade-assets="players" data-trade-package="'+side+'" aria-pressed="'+!showPicks+'">Players</button>'+
  '<button type="button" class="quiet" data-trade-assets="picks" data-trade-package="'+side+'" aria-pressed="'+showPicks+'">Picks</button>'+
  (showPicks?'':'<select data-trade-filter="'+side+'" aria-label="Filter players by position"><option value="">All positions</option>'+
   options.map(value=>'<option value="'+value+'"'+(value===position?' selected':'')+'>'+positionShort[value]+'</option>').join('')+'</select>')+
  '</div><div class="trade-picker-list">'+(available.slice(page*size,(page+1)*size).map(asset=>tradeAssetCard(side,asset,club,false)).join('')||
   '<p>No available assets.</p>')+'</div>'+pager+'</section>';
}
function tradeInterestMarkup(result){
 const {chance}=result;
 const band=chance>=70?'high':chance>=35?'mid':'low';
 return '<div class="trade-interest" data-interest="'+band+'"><span>Trade Interest</span><b>'+chance+'%</b>'+
  '<div class="trade-meter" role="meter" aria-label="Trade acceptance chance" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+chance+'">'+
  '<i style="width:'+chance+'%"></i></div></div>';
}
function tradeSummary(result){
 const {club,cash}=tradeDraft;
 const room=space=>space<0?dollars(-space)+' over':dollars(space);
 return '<aside class="trade-summary" aria-label="Trade finances and team needs"><div class="trade-finances">'+
  '<span title="Your projected cap room">Your cap <b>'+room(result.homeSpace)+'</b></span>'+
  '<span title="Their projected cap room">Their cap <b>'+room(result.awaySpace)+'</b></span>'+
  '<span>Their roster <b>'+result.nextAway.length+'/'+PRO_ROSTER_LIMIT+'</b></span></div>'+
  teamNeedsMarkup(result.nextAway)+
  '<div class="trade-cash"><button type="button" class="quiet" data-trade-cash>'+(!cash?'Add cash':'Cash '+dollars(cash))+'</button>'+
  '<small>'+dollars(tradeCashBalance(season.club))+' left</small></div></aside>';
}
function chooseTradeCash(){
 const draft=tradeDraft;
 const limit=Math.min(TRADE_CASH_MAX,tradeCashBalance(season.club));
 const choices=Array.from({length:Math.floor(limit/TRADE_CASH_STEP)+1},(_,index)=>{
  const value=index*TRADE_CASH_STEP;
  return {value,label:value?dollars(value):'No cash'};
 });
 GameMenus.choose('Trade Cash · '+dollars(tradeCashBalance(season.club))+' available',choices,value=>{
  if(tradeDraft!==draft||view!=='roster'||rosterMode!=='trade')return;
  draft.cash=value;draft.status='';
  renderTrade();
  GameMenus.focus($('desk').querySelector('[data-trade-cash]'));
 });
}
function browseTradeAssets(side){
 if(!tradeDraft||!['offer','receive',''].includes(side))return;
 tradeDraft.browse=side;
 renderTrade();
 const control=side?'[data-trade-assets][aria-pressed="true"]':'[data-trade-browse], [data-submit-trade]';
 GameMenus.focus($('desk').querySelector(control));
}
function renderTrade(){
 const partners=L.teams.filter(team=>team.id!==season.club);
 tradeDraft??=createTradeDraft();
 const result=reviewTrade();
 const {club,browse}=tradeDraft;
 const teamOptions=partners.map(team=>'<option value="'+team.id+'"'+(team.id===club?' selected':'')+'>'+escapeRoster(L.full(team.id))+'</option>').join('');
 const board=browse?tradeAssetPicker(browse,browse==='offer'?season.club:club,tradeAssetsFor(browse==='offer'?season.club:club)):
  '<div class="trade-board">'+tradeBoardSide('offer',season.club,tradeAssetsFor(season.club))+tradeBoardSide('receive',club,tradeAssetsFor(club))+tradeSummary(result)+'</div>';
 $('desk').innerHTML='<article class="box-score lobby-box-score trade-sheet trade-workspace"><header><h2>'+(tradeDraft.fromDraft?'Draft Trade':'Trade Center')+'</h2>'+
  '<select data-trade-team aria-label="Trade partner">'+teamOptions+'</select>'+(!tradeDraft.fromDraft?'<button class="quiet trade-block-link" type="button" data-roster="trade-block">Trade Block</button>':'')+'</header>'+
  board+'<div class="trade-evaluation">'+tradeInterestMarkup(result)+'<p class="roster-note" role="status">'+escapeRoster(tradeDraft.status||result.message)+'</p></div>'+
  '<footer class="sub-actions">'+(browse?'<button class="primary" data-trade-browse="">Back to Offer</button>':
   (tradeDraft.fromDraft?'<button class="quiet" data-action="enter-draft">Back to Draft</button>':'<button class="quiet" type="button" data-roster="box">Roster</button>')+
   '<button class="primary" type="button" data-submit-trade'+(result.canSubmit?'':' disabled')+'>Submit trade</button>')+'</footer></article>';
}

function pickTradePlayer(button){
 const side=button.dataset.tradePackage,id=button.dataset.tradePick;
 const list=tradeDraft[side],selected=list.includes(id);
 if(!selected&&list.length>=TRADE_MAX_PLAYERS)return;
 tradeDraft[side]=selected?list.filter(player=>player!==id):[...list,id];
 tradeDraft.status='';
 tradeDraft.browse='';
 renderTrade();
 const candidates=$('desk').querySelectorAll('[data-trade-pick]');
 [...candidates].find(item=>item.dataset.tradePackage===side&&item.dataset.tradePick===id)?.focus();
}

function pageTradePlayers(button){
 const side=button.dataset.tradePackage,step=button.dataset.tradePage;
 tradeDraft.pages[side]+=Number(step);
 renderTrade();
 const buttons=[...$('desk').querySelectorAll('[data-trade-page]')];
 const enabled=buttons.filter(item=>item.dataset.tradePackage===side&&!item.disabled);
 (enabled.find(item=>item.dataset.tradePage===step)||enabled[0])?.focus();
}

function applyTrade(draft,result){
 const firstPackage=tradePackage(roster(season.club),draft.offer).map(rosterMovePlayer);
 const secondPackage=tradePackage(roster(draft.club),draft.receive).map(rosterMovePlayer);
 season.personnel={
  ...season.personnel,
  roster:result.nextHome,
  otherRosters:{...season.personnel?.otherRosters,[draft.club]:result.nextAway}
 };
 const owners={...season.draftPickOwners};
 for(const pick of result.sendPicks)owners[pick.id]=draft.club;
 for(const pick of result.receivePicks)owners[pick.id]=season.club;
 season.draftPickOwners=owners;
 if(season.offseason==='draft'){
  const active=season.rookieDraft;
  for(const pick of [...result.sendPicks,...result.receivePicks]){
   if(pick.index!==undefined)active.order[pick.index]=owners[pick.id];
  }
 }
 completeInboxTrade(firstPackage.map(player=>player.id));
 if(season.tradeBlock?.club===season.club)season.tradeBlock.players=listedTradePlayers().map(row=>row[3]);
 recordRosterMove({kind:'trade',first:season.club,second:draft.club,firstPackage,secondPackage,
  firstPicks:result.sendPicks.map(pick=>pick.label),secondPicks:result.receivePicks.map(pick=>pick.label),firstCash:result.cash||undefined,user:true});
 if(result.cash){
  const balances=season.tradeCash??={};
  balances[season.club]=tradeCashBalance(season.club)-result.cash;
  balances[draft.club]=tradeCashBalance(draft.club)+result.cash;
 }
 if(season.tradeNegotiations)delete season.tradeNegotiations[tradeNegotiation(draft.club).key];
 if(draft.fromDraft)advanceCpuDraft();
 const saved=Franchise.save(activeSlot,season);
 return saved?'Trade completed. Rosters, picks and cap space updated.':'Trade completed for this session. Browser storage unavailable.';
}

function submitTrade(){
 const result=reviewTrade();
 if(!result.canSubmit){renderTrade();return;}
 if(Math.random()*100>=result.chance){
  const {key,attempts}=tradeNegotiation(tradeDraft.club);
  const rejected=attempts+1;
  const paused=rejected>=TRADE_ATTEMPTS;
  (season.tradeNegotiations??={})[key]={attempts:rejected,until:paused?tradeWeek()+TRADE_COOLDOWN_WEEKS:0};
  tradeDraft.status=paused?'Offer declined. Trade talks reopen in '+TRADE_COOLDOWN_WEEKS+' weeks.':
   'Offer declined · '+(TRADE_ATTEMPTS-rejected)+' attempts left.';
  Franchise.save(activeSlot,season);
  renderTrade();
  GameMenus.focus($('desk').querySelector(paused?'[data-trade-team]':'[data-submit-trade]'));
  return;
 }
 const revealFrom=tradeDraft.fromDraft?season.rookieDraft.picks.length:null;
 tradeDraft.status=applyTrade(tradeDraft,result);
 if(tradeDraft.fromDraft){
  const notice=tradeDraft.status;
  tradeDraft=null;
  showRookieDraft(notice,revealFrom);
  return;
 }
 tradeDraft.offer=[];
 tradeDraft.receive=[];
 tradeDraft.cash=0;
 renderTrade();
}
