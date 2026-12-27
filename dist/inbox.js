'use strict';

const INBOX_WINDOW=6,INBOX_PAGE_SIZE=4;
let inboxPage=0,inboxSelected=null,inboxReturn='gameday';

function franchiseInbox(){
 return season.inbox??={messages:[],usage:{}};
}
function clubInboxMessages(){
 return (season.inbox?.messages??[]).filter(message=>message.club===season.club);
}
function updateInboxBadge(){
 const button=$('franchise-inbox');
 button.hidden=L.college;
 const unread=L.college?0:clubInboxMessages().filter(message=>!message.read).length;
 button.querySelector('b').hidden=!unread;
 button.querySelector('b').textContent=unread;
 button.setAttribute('aria-label',unread?'Inbox, '+unread+' unread messages':'Inbox');
}
function trackStarterMinutes(seconds){
 const usage=g.inboxUsage;
 if(!usage||seconds<=0)return;
 usage.seconds+=seconds;
 for(const player of g.players[0]){
  if(player.out||player.changing)continue;
  const id=matchPlayerRow(player)?.[3];
  if(id)usage.players[id]=(usage.players[id]??0)+seconds;
 }
}
function starterProduction(row,line={}){
 switch(rosterGroup(row)){
  case 'Goalie':return line.saves??0;
  case 'Defense':return (line.balls??0)+(line.caused??0)*2+(line.checks??0)*.5;
  default:return (line.goals??0)*2+(line.assists??0)*1.5+(line.balls??0)*.5;
 }
}
function checkStarterTradeRequests(match,playedRegularGame){
 if(L.college||!playedRegularGame)return;
 const inbox=franchiseInbox(),year=season.year||1,club=season.club;
 const starting=match.inboxUsage?.starters??match.lineups[0].map(row=>row[3]);
 const recentRequests=clubInboxMessages().filter(message=>message.year===year);
 const hasOpen=clubInboxMessages().some(message=>message.status==='requested'&&roster(club).some(row=>row[3]===message.player));
 const candidates=[];
 for(const player of franchiseStarters().filter(Boolean)){
  const id=player[3];
  if(!starting.includes(id)||!playerCanPlay(player,club)||match.liveInjuries?.has(id))continue;
  const usage=match.inboxUsage;
  const minutes=usage?.seconds&&!match.simulatedRemainder?clamp((usage.players[id]??0)/usage.seconds,0,1):null;
  const samples=(inbox.usage[id]??[]).filter(row=>row.year===year&&row.club===club&&season.week-row.week<8);
  samples.push({club,year,week:season.week,minutes,production:starterProduction(player,match.playerStats[id])});
  inbox.usage[id]=samples.slice(-INBOX_WINDOW);
  if(samples.length<5||recentRequests.some(message=>message.player===id))continue;
  const latest=samples.slice(-3),earlier=samples.slice(0,-3).slice(-3);
  const mean=(rows,key)=>rows.reduce((sum,row)=>sum+row[key],0)/rows.length;
  const earlierMinutes=earlier.filter(row=>row.minutes!==null);
  const minutesLost=earlierMinutes.length>=2&&latest.every(row=>row.minutes!==null&&row.minutes<.50)&&mean(earlierMinutes,'minutes')>=.70;
  const before=mean(earlier,'production'),after=mean(latest,'production');
  const productionLost=before>=2&&after<=before*.35&&latest.every(row=>row.production<before*.6);
  if(minutesLost||productionLost)candidates.push({player,minutesLost,score:minutesLost?4+mean(earlierMinutes,'minutes')-mean(latest,'minutes'):1+Math.min(2,before-after)});
 }
 if(hasOpen||recentRequests.length>=2||!candidates.length)return;
 const {player,minutesLost}=candidates.sort((a,b)=>b.score-a.score||overall(b.player)-overall(a.player))[0];
 inbox.messages.unshift({id:club+':'+year+':'+player[3],player:player[3],name:player[1],club,year,week:season.week,
  reason:minutesLost?'I’ve been getting fewer minutes lately. I’d like a trade to a club where I can play more.':
   'My production has dropped over the last few games. I’d like a trade and a fresh start.',
  status:'requested',read:false});
 inbox.messages=inbox.messages.slice(0,32);
}
function completeInboxTrade(playerIds){
 for(const message of clubInboxMessages()){
  if(message.status==='requested'&&playerIds.includes(message.player)){
   message.status='traded';
   message.read=true;
  }
 }
}
function inboxTradePartner(){
 return L.teams.find(team=>team.id!==season.club&&!tradeNegotiation(team.id).weeks);
}
function renderFranchiseInbox(){
 const messages=clubInboxMessages();
 const pages=Math.max(1,Math.ceil(messages.length/INBOX_PAGE_SIZE));
 inboxPage=clamp(inboxPage,0,pages-1);
 const selected=messages.find(message=>message.id===inboxSelected);
 const owns=selected&&roster(season.club).some(row=>row[3]===selected.player);
 const response=selected?.status==='requested'&&(owns?'Trade requested':'Player has left the club');
 const tradeAvailable=selected?.status==='requested'&&owns&&offersOpen()&&selected.player!==season.injuredReserve&&inboxTradePartner();
 const rows=messages.slice(inboxPage*INBOX_PAGE_SIZE,(inboxPage+1)*INBOX_PAGE_SIZE).map(message=>
  '<button class="quiet" type="button" data-inbox-message="'+escapeRoster(message.id)+'" aria-pressed="'+(message===selected)+'">'+
   (message.read?'':'<i aria-label="Unread"></i>')+'<span>'+escapeRoster(message.name)+'</span><small>Y'+message.year+' · W'+message.week+'</small></button>').join('');
 const content=selected?'<div class="inbox-message"><h3>'+escapeRoster(selected.name)+'</h3><p>'+escapeRoster(selected.reason)+'</p><p class="roster-note">'+
  (response||({declined:'Request declined',traded:'Trade completed'})[selected.status])+'</p>'+
  (selected.status==='requested'&&owns?'<footer><button class="quiet" data-inbox-reply="decline">Decline</button><button class="primary" data-inbox-reply="trade"'+
   (!tradeAvailable?' disabled':'')+'>Trade Player</button></footer>':'')+'</div>':
  '<p class="roster-note">'+(messages.length?'Select a message to read it.':'No messages yet.')+'</p>';
 $('desk').innerHTML='<article class="card inbox-panel"><header class="lobby-card-header"><h2>Inbox</h2>'+
  '<button class="quiet" data-inbox-back>Back</button></header><div class="inbox-content"><div class="inbox-list">'+rows+
  (pages>1?legacyPager('inbox-page',inboxPage,pages):'')+'</div>'+content+'</div></article>';
}
function handleInbox(button){
 if(view!=='inbox')return false;
 const {inboxBack,inboxPage:step,inboxMessage,inboxReply}=button.dataset;
 if(inboxBack!==undefined){view=inboxReturn;render();GameMenus.focus($('franchise-inbox'));return true;}
 if(step){inboxPage+=Number(step);renderFranchiseInbox();return true;}
 if(inboxMessage){
  const message=clubInboxMessages().find(entry=>entry.id===inboxMessage);
  if(!message)return true;
  inboxSelected=message.id;message.read=true;
 }else if(inboxReply){
  const message=clubInboxMessages().find(entry=>entry.id===inboxSelected);
  if(!message||message.status!=='requested'||!roster(season.club).some(row=>row[3]===message.player))return true;
  if(inboxReply==='trade'){
   if(!offersOpen()||message.player===season.injuredReserve)return true;
   const partner=inboxTradePartner();
   if(!partner)return true;
   tradeDraft=createTradeDraft(partner.id);
   tradeDraft.offer=[message.player];
   view='roster';rosterMode='trade';render();return true;
  }
  if(inboxReply==='decline')message.status='declined';
 }else return false;
 Franchise.save(activeSlot,season);
 updateInboxBadge();renderFranchiseInbox();
 GameMenus.focus($('desk').querySelector('[data-inbox-message][aria-pressed="true"]'));
 return true;
}
