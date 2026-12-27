'use strict';
(() => {
  GameMenus.start();
  document.addEventListener('visibilitychange',StadiumAudio.visibility);
  for(const gesture of ['pointerdown','click','keydown']){
   document.addEventListener(gesture,event=>{
     if(!event.target.closest?.('[data-franchise="title-audio"]'))StadiumAudio.unlock();
   },{capture:true,passive:true});
  }
  const viewport=document.getElementById('app-viewport');
  const shell=viewport.querySelector('.shell');
  const mast=shell.querySelector('.mast');
  const menu=document.getElementById('front-office');
  const desk=document.getElementById('desk');
  const deskFrame=document.getElementById('desk-frame');
  const match=document.getElementById('match');
  const rotate=document.getElementById('landscape-match-prompt');
  const installDialog=document.getElementById('app-install-help');
  const standalone=window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
  let frame=0,deskView='',frontPage='';

  function setVariable(property,value){
    if(viewport.style.getPropertyValue(property)!==value)viewport.style.setProperty(property,value);
  }
  // Block pinch and double-tap zoom, and snap back if the page still ends up zoomed.
  const viewportMeta=document.querySelector('meta[name=viewport]');
  const baseViewport=viewportMeta?.content||'';
  let zoomReset=0;
  for(const type of ['gesturestart','gesturechange'])document.addEventListener(type,event=>event.preventDefault(),{passive:false});
  const editable='input[type=text],input[type=search],input:not([type]),textarea,[contenteditable]:not([contenteditable=false])';
  const elementAt=node=>node?.nodeType===1?node:node?.parentElement;
  const canSelect=node=>Boolean(elementAt(node)?.closest(editable));
  for(const type of ['contextmenu','selectstart']){
    document.addEventListener(type,event=>{if(!canSelect(event.target))event.preventDefault();},{capture:true});
  }
  document.addEventListener('selectionchange',()=>{
    const selection=window.getSelection();
    if(selection&&!selection.isCollapsed&&(!canSelect(selection.anchorNode)||!canSelect(selection.focusNode)))selection.removeAllRanges();
  });
  document.addEventListener('dblclick',event=>event.preventDefault(),{passive:false});
  function resetZoom(){
    if(!viewportMeta||zoomReset)return;
    viewportMeta.content=baseViewport+',minimum-scale=1';
    zoomReset=requestAnimationFrame(()=>{viewportMeta.content=baseViewport;zoomReset=0;});
  }
  function layout(){
    frame=0;
    if(document.hidden)return;
    const visual=window.visualViewport;
    if(visual&&visual.scale>1.02)resetZoom();
    // Use the keyboard-adjusted viewport at the default zoom level.
    if(visual&&(!visual.width||!visual.height))return;
    if(visual&&Math.abs(visual.scale-1)<.025){
      setVariable('--app-height', Math.floor(visual.height)+'px');
      setVariable('--app-top', Math.round(visual.offsetTop)+'px');
    }else{
      viewport.style.removeProperty('--app-height');
      viewport.style.removeProperty('--app-top');
    }
    const fullMenu=!menu.hidden&&['title','home'].includes(menu.dataset.page);
    if(fullMenu)FranchiseMenu.paintArt();
    const view=deskFrame.parentElement.dataset.view+':'+(desk.firstElementChild?.className??'');
    if(deskView!==view){deskFrame.scrollTop=0;deskView=view;}
    if(frontPage!==menu.dataset.page){menu.scrollTop=0;frontPage=menu.dataset.page;}
  }
  function updateLandscapeGuard(){
    const blocked=!match.hidden&&matchNeedsLandscape();
    if(blocked&&!match.inert)stopInput();
    match.inert=blocked;
    rotate.hidden=!blocked;
  }
  function lockLandscape(){
    if(!matchMedia('(any-pointer: coarse)').matches||(!standalone.matches&&!document.fullscreenElement&&navigator.standalone!==true))return;
    screen.orientation?.lock?.('landscape').catch(()=>{});
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(layout);
  }
  function updateDisplayMode(){
    document.body.classList.toggle('is-standalone',standalone.matches&&!document.fullscreenElement||navigator.standalone===true);
    const button=menu.querySelector('[data-app-fullscreen]');
    if(button){
      button.textContent=document.fullscreenElement?'Exit full screen':document.fullscreenEnabled?'Full screen':'Play full screen';
    }
    schedule();
  }
  window.addEventListener('resize',schedule);
  window.addEventListener('orientationchange',()=>{schedule();updateLandscapeGuard();});
  screen.orientation?.addEventListener?.('change',updateLandscapeGuard);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){schedule();updateLandscapeGuard();}});
  window.visualViewport?.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('scroll',schedule);
  document.addEventListener('fullscreenchange',()=>{updateDisplayMode();lockLandscape();});
  standalone.addEventListener?.('change',()=>{updateDisplayMode();lockLandscape();});
  portraitMatchViewport.addEventListener('change',updateLandscapeGuard);
  new MutationObserver(updateLandscapeGuard).observe(match,{attributes:true,attributeFilter:['hidden']});
  const observer=new ResizeObserver(schedule);
  observer.observe(shell);
  observer.observe(mast);
  observer.observe(desk);
  observer.observe(deskFrame);
  new MutationObserver(schedule).observe(desk,{childList:true});
  new MutationObserver(schedule).observe(document.getElementById('franchise-panel'),{childList:true,subtree:true});
  new MutationObserver(updateDisplayMode).observe(menu,{attributes:true,attributeFilter:['data-page','hidden']});
  document.fonts?.ready.then(schedule);
  updateDisplayMode();
  updateLandscapeGuard();
  lockLandscape();
  StadiumAudio.unlock();

  menu.addEventListener('click',async event=>{
    const button=event.target.closest('[data-app-fullscreen]');
    if(!button)return;
    if(document.fullscreenElement){
      await document.exitFullscreen().catch(()=>{});
      return;
    }
    if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){
      try{await document.documentElement.requestFullscreen();return;}
      catch{}
    }
    if(!installDialog.open)installDialog.showModal();
  });
})();
