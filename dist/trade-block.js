'use strict';

const TRADE_BLOCK_OFFER_MIN=.73;
const TRADE_BLOCK_OFFER_MAX=1.05;
const TRADE_BLOCK_PAGE_SIZE=4;
let tradeBlockTab='mine',tradeBlockPage=0,tradeBlockPosition='',tradeBlockNotice='',visibleBlockOffers=[];

function resetTradeBlock(){
 tradeBlockTab='mine';
 tradeBlockPage=0;
 tradeBlockPosition='';
 tradeBlockNotice='';
 visibleBlockOffers=[];
}
function listedTradePlayers(){
 const block=season.tradeBlock;
 return block?.club===season.club?tradePackage(roster(season.club),block.players):[];
}
function profileTradeBlockButton(profile){
 if(profileTradeClub(profile)!==season.club)return '';
 const id=profile.player[3],listed=listedTradePlayers().some(row=>row[3]===id);
 return '<button type="button" class="quiet" data-block-player="'+escapeRoster(id)+'"'+
  (!listed&&id===season.injuredReserve?' disabled':'')+'>'+(listed?'Remove from Block':'Add to Block')+'</button>';
}
function toggleTradeListing(id){
 const player=roster(season.club).find(row=>row[3]===id);
 if(!player)return;
 const listed=listedTradePlayers().map(row=>row[3]),removing=listed.includes(id);
 if(!removing&&id===season.injuredReserve)return;
 season.tradeBlock={club:season.club,players:removing?listed.filter(playerId=>playerId!==id):[...listed,id]};
 const saved=Franchise.save(activeSlot,season);
 tradeBlockNotice=player[1]+(removing?' removed from the block.':' added to the block.')+
  (saved?'':' Browser storage unavailable.');
 if(view==='profile'){
  view='roster';rosterMode='trade-block';
  tradeBlockTab=removing?'mine':'offers';
  tradeBlockPage=removing?0:listedTradePlayers().findIndex(row=>row[3]===id);
  tradeBlockPosition='';
 }
 render();
 GameMenus.focus($('desk').querySelector('[data-block-tab][aria-pressed="true"]'));
}
function tradeBlockClubs(){
 const protectedIds=recentCpuTradePlayers();
 for(const pick of season.rookieDraft?.picks??[])if(pick.id)protectedIds.add(pick.id);
 return L.teams.filter(team=>team.id!==season.club&&!tradeNegotiation(team.id).weeks).map(team=>cpuTradeSnapshot(team,protectedIds));
}
function cpuOfferForPlayer(row){
 if(!offersOpen()||row[3]===season.injuredReserve)return [];
 const group=rosterGroup(row),rating=overall(row);
 return tradeBlockClubs().flatMap(team=>{
  const incoming=tradePlayerValue(row,team.id,false);
  const assets=[
   ...team.offers.map(({row:player})=>({id:player[3],label:player[1]+' ('+overall(player)+' OVR)',value:tradePlayerValue(player,team.id,true)})),
   ...tradePickAssets(team.id).sort((a,b)=>b.value-a.value).slice(0,6)
  ].filter(asset=>asset.value<=incoming*TRADE_BLOCK_OFFER_MAX);
  const packages=[{assets:[],value:0}];
  for(const asset of assets){
   for(const previous of [...packages]){
    const value=previous.value+asset.value;
    if(previous.assets.length<TRADE_MAX_PLAYERS&&value<=incoming*TRADE_BLOCK_OFFER_MAX)
     packages.push({assets:[...previous.assets,asset],value});
   }
  }
  const leverage=cpuTradeUpgrade(team,{group,rating});
  const target=.83+Math.min(.16,leverage*.025);
  const cost=deal=>Math.abs(deal.value/incoming-target)+.025*(deal.assets.length-1);
  const options=packages.filter(deal=>deal.value>=incoming*TRADE_BLOCK_OFFER_MIN).sort((a,b)=>cost(a)-cost(b));
  for(const deal of options){
   const draft=createTradeDraft(team.id);
   draft.offer=[row[3]];
   draft.receive=deal.assets.map(asset=>asset.id);
   const review=reviewTrade(draft,{cpuOffer:true});
   if(review.accepted)return [{draft,assets:deal.assets,score:deal.value/incoming,review}];
  }
  return [];
 }).sort((a,b)=>b.score-a.score).slice(0,2);
}
function tradeBlockPageControls(pages){
 return '<nav class="lobby-pager" aria-label="Trade block pages">'+
  '<button type="button" class="quiet" data-block-page="-1"'+(!tradeBlockPage?' disabled':'')+'>Prev</button>'+
  '<span aria-live="polite">'+(tradeBlockPage+1)+' / '+pages+'</span>'+
  '<button type="button" class="quiet" data-block-page="1"'+(tradeBlockPage+1>=pages?' disabled':'')+'>Next</button></nav>';
}
function cappedTradeBlockPage(items,pageSize){
 const pages=Math.max(1,Math.ceil(items.length/pageSize));
 tradeBlockPage=clamp(tradeBlockPage,0,pages-1);
 return pages;
}
function tradeBlockPlayerRows(entries){
 return entries.map(({club,row})=>{
  const id=escapeRoster(row[3]),mine=club===season.club;
  const label=escapeRoster(row[1]);
  return '<tr><td><button class="free-agent-name" data-player-profile="'+id+'" data-profile-club="'+club+'">'+label+'</button></td>'+
   '<td>'+mark(club)+escapeRoster(L.team(club).name)+'</td><td>'+positionShort[row[2]]+'</td><td>'+overall(row)+'</td><td>'+dollars(salary(row))+'</td><td>'+
   (mine?'<button type="button" class="agent-sign" data-block-player="'+id+'" aria-label="Remove '+label+' from trade block">Remove</button>':
   '<button type="button" class="agent-sign" data-block-target="'+id+'" data-block-club="'+club+'"'+(!offersOpen()?' disabled':'')+'>Propose</button>')+'</td></tr>';
 }).join('');
}
function renderTradeBlock(){
 const listed=listedTradePlayers();
 visibleBlockOffers=[];
 let content='',pager='',empty='';
 if(tradeBlockTab==='offers'){
  const pages=cappedTradeBlockPage(listed,1);
  const player=listed[tradeBlockPage];
  if(player){
   visibleBlockOffers=cpuOfferForPlayer(player);
   const marketStatus=!offersOpen()?'Offers resume when trades reopen.':player[3]===season.injuredReserve?'Activate this player to receive offers.':'No offers for this player right now.';
   const rows=visibleBlockOffers.map(({draft,assets,review},index)=>
    '<tr><td>'+mark(draft.club)+escapeRoster(L.full(draft.club))+'</td><td>'+assets.map(asset=>escapeRoster(asset.label)).join(' + ')+'</td>'+
    '<td>'+dollars(review.homeSpace)+'</td><td><button type="button" class="agent-sign" data-block-counter="'+index+'">Counter</button> '+
    '<button type="button" class="agent-sign" data-block-accept="'+index+'">Accept</button></td></tr>').join('');
   content='<p class="roster-note block-highlight">You send <b>'+escapeRoster(player[1])+'</b> · '+positionShort[player[2]]+' · '+overall(player)+' OVR</p>'+
    tradeBlockTable(['Club','You receive','Your cap space','Move'],rows,marketStatus);
   pager=tradeBlockPageControls(pages);
  }else empty='Add a player from their profile to get offers.';
 }else{
  const mine=tradeBlockTab==='mine';
  const entries=mine?listed.map(row=>({club:season.club,row})):
   tradeBlockClubs().flatMap(team=>team.offers.map(({row})=>({club:team.id,row}))).sort((a,b)=>overall(b.row)-overall(a.row)||a.row[1].localeCompare(b.row[1]));
  if(!entries.some(({row})=>row[2]===tradeBlockPosition))tradeBlockPosition='';
  const filtered=entries.filter(({row})=>!tradeBlockPosition||row[2]===tradeBlockPosition);
  const pages=cappedTradeBlockPage(filtered,TRADE_BLOCK_PAGE_SIZE),start=tradeBlockPage*TRADE_BLOCK_PAGE_SIZE;
  const rows=tradeBlockPlayerRows(filtered.slice(start,start+TRADE_BLOCK_PAGE_SIZE));
  const noPlayers=mine?'Open a player from your Roster and select Add to Block.':'No clubs are shopping players right now.';
  content=(entries.length?rosterPositionTabs(entries.map(({row})=>row),tradeBlockPosition,'data-block-position'):'')+
   tradeBlockTable(['Player','Club','Pos','OVR','Salary','Move'],rows,noPlayers);
  if(pages>1)pager=tradeBlockPageControls(pages);
 }
 const tabs=[['mine','My Block ('+listed.length+')'],['offers','Offers'],['league','League Block']].map(([key,label])=>
  '<button type="button" class="quiet" data-block-tab="'+key+'" aria-pressed="'+(tradeBlockTab===key)+'">'+label+'</button>').join('');
 $('desk').innerHTML='<article class="box-score free-agents-sheet block-sheet'+(tradeBlockTab==='offers'?' block-offers':'')+'">'+
  '<header><h2>Trade Block</h2><nav aria-label="Trade block views">'+tabs+'</nav></header>'+
  (content||'<p class="roster-note">'+empty+'</p>')+
  '<footer class="agent-footer"><p class="roster-note" role="status">'+escapeRoster(tradeBlockNotice||(!offersOpen()?'Trades are currently closed.':''))+'</p>'+
  pager+'<button type="button" class="quiet" data-roster="box">Roster</button><button type="button" class="quiet" data-roster="trade">Trade</button></footer></article>';
}
function tradeBlockTable(labels,rows,empty){
 return '<div class="sub-tables"><section><table><thead><tr>'+labels.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead>'+
  '<tbody>'+(rows||'<tr><td colspan="'+labels.length+'">'+escapeRoster(empty)+'</td></tr>')+'</tbody></table></section></div>';
}
function handleTradeBlock(button){
 const data=button.dataset;
 if(L.college||!Number.isInteger(activeSlot))return false;
 if(data.blockPlayer&&(view==='profile'||view==='roster'&&rosterMode==='trade-block')){
  toggleTradeListing(data.blockPlayer);return true;
 }
 if(view!=='roster'||rosterMode!=='trade-block')return false;
 if(data.blockTab){
  tradeBlockTab=data.blockTab;tradeBlockPage=0;tradeBlockPosition='';tradeBlockNotice='';
  renderTradeBlock();GameMenus.focus($('desk').querySelector('[data-block-tab][aria-pressed="true"]'));return true;
 }
 if(data.blockPosition!==undefined){
  tradeBlockPosition=data.blockPosition;tradeBlockPage=0;
  renderTradeBlock();GameMenus.focus($('desk').querySelector('[data-block-position][aria-pressed="true"]'));return true;
 }
 if(data.blockPage){
  tradeBlockPage+=Number(data.blockPage);renderTradeBlock();
  GameMenus.focus($('desk').querySelector('[data-block-page="'+data.blockPage+'"]:not(:disabled),[data-block-page]:not(:disabled)'));return true;
 }
 if(data.blockAccept!==undefined){
  const proposal=visibleBlockOffers[Number(data.blockAccept)];
  if(!proposal)return true;
  const result=reviewTrade(proposal.draft,{cpuOffer:true});
  tradeBlockNotice=result.accepted?applyTrade(proposal.draft,result):result.message;
  if(result.accepted){tradeDraft=null;tradeBlockTab='mine';tradeBlockPage=0;}
  renderTradeBlock();return true;
 }
 if(data.blockCounter!==undefined||data.blockTarget){
  const proposal=visibleBlockOffers[Number(data.blockCounter)];
  if(!offersOpen())return true;
  if(proposal){
   tradeDraft=proposal.draft;
  }else if(data.blockTarget&&data.blockClub!==season.club&&L.team(data.blockClub)&&roster(data.blockClub).some(row=>row[3]===data.blockTarget)){
   tradeDraft=createTradeDraft(data.blockClub);
   tradeDraft.receive=[data.blockTarget];
  }else return true;
  rosterMode='trade';render();return true;
 }
 return false;
}
