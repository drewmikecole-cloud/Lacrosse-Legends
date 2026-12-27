'use strict';
const TeamLogos = (() => {
  // The original uploads stay intact. Each team badge displays only its
  // artwork area, with the green screen keyed out on a transparent canvas.
  const crop = {
    DEN: [76, 500, 425, 313],
    UT:  [133, 470, 315, 365],
    MD:  [51, 394, 463, 514],
    NY:  [70, 422, 422, 507],
    CA:  [119, 393, 337, 510],
    CAR: [101, 388, 364, 529],
    PHI: [76, 393, 443, 504],
    BOS: [103, 509, 366, 325]
  };
  const showcaseCrops={EHS:[65,60,317,324],STX:[52,70,295,289]};
  const expansionPhotoLogos=new Set(['CTH','ATB','CBH','CLH','SFD','SDS','PLJ','AZS','OTR','GAS','BUF','HFX','LVD','NYT','KYS','CGY']);
  const artworks = new Map(), loadedArt = new Map();

  function remember(team,promise){
    const pending=promise.then(art=>{loadedArt.set(team,art);return art;});
    artworks.set(team,pending);
    return pending;
  }

  function pixelTeamLogo(team,picture){
    const frame=document.createElement('canvas');
    const [left,top,sourceWidth,sourceHeight]=showcaseCrops[team]??[0,0,picture.naturalWidth,picture.naturalHeight];
    // The Bayhawks crest has separate city and team wordmarks. Keep the bird and team name.
    const cityBand=team==='CBH'?[218,249]:null;
    const croppedHeight=sourceHeight-(cityBand?cityBand[1]-cityBand[0]:0);
    const detailed=team==='KYS';
    const scale=(detailed?128:88)/Math.max(sourceWidth,croppedHeight);
    const width=frame.width=Math.round(sourceWidth*scale);
    const height=frame.height=Math.round(croppedHeight*scale);
    const context=frame.getContext('2d');
    context.imageSmoothingEnabled=true;
    if(cityBand){
      const [cityTop,cityBottom]=cityBand;
      const crestHeight=Math.round(cityTop*scale);
      context.drawImage(picture,0,0,sourceWidth,cityTop,0,0,width,crestHeight);
      context.drawImage(picture,0,cityBottom,sourceWidth,sourceHeight-cityBottom,0,crestHeight,width,height-crestHeight);
    }else{
      context.drawImage(picture,left,top,sourceWidth,sourceHeight,0,0,width,height);
    }
    const pixels=context.getImageData(0,0,width,height);
    if(['ROC','EHS','STX'].includes(team)||expansionPhotoLogos.has(team)){
      // Remove the outside matte while preserving colors inside the crest.
      const [red,green,blue]=pixels.data;
      const background=(r,g,b)=>team==='STX'?Math.hypot(r-red,g-green,b-blue)<42:
        Math.min(r,g,b)>=138&&Math.max(r,g,b)-Math.min(r,g,b)<=25;
      const queued=new Uint8Array(width*height);
      const open=[];
      for(let index=0;index<queued.length;index++){
        if(index<width||index>=queued.length-width||index%width===0||index%width===width-1){
          open.push(index);queued[index]=1;
        }
      }
      for(let cursor=0;cursor<open.length;cursor++){
        const i=open[cursor],j=i*4;
        const r=pixels.data[j],g=pixels.data[j+1],b=pixels.data[j+2];
        if(!background(r,g,b))continue;
        pixels.data[j+3]=0;
        const x=i%width,y=Math.floor(i/width);
        for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
          if(nx<0||nx>=width||ny<0||ny>=height)continue;
          const next=ny*width+nx;
          if(!queued[next]){queued[next]=1;open.push(next);}
        }
      }
    }
    context.putImageData(pixels,0,0);
    // Kentucky's fine lettering and stick mesh need more pixels to stay readable.
    if(detailed)return {buffer:frame,left:0,top:0,width,height};
    // Reuse the same crisp 48-pixel artwork in badges and on the field.
    const buffer=document.createElement('canvas');
    const reduction=48/Math.max(width,height);
    buffer.width=Math.round(width*reduction);buffer.height=Math.round(height*reduction);
    const reduced=buffer.getContext('2d');
    reduced.imageSmoothingEnabled=false;
    reduced.drawImage(frame,0,0,buffer.width,buffer.height);
    return {buffer,left:0,top:0,width:buffer.width,height:buffer.height};
  }

  function load(team) {
    if (artworks.has(team)) return artworks.get(team);
    const college=collegeTeam(team);
    if (college||expansionTeam(team)||Object.hasOwn(showcaseCrops,team)) {
      const hasPhoto=expansionPhotoLogos.has(team);
      const promise = new Promise((resolve, reject) => {
        const picture = new Image();
        picture.decoding = 'async';
        picture.onerror = reject;
        picture.onload = () => resolve(hasPhoto||['ROC','LAR','EHS','STX'].includes(team)?pixelTeamLogo(team,picture):{
          buffer: picture, left: 0, top: 0,
          width: picture.naturalWidth, height: picture.naturalHeight
        });
        picture.src = (college?'./college-art/':'./team-art/') + team + (team==='LVD'?'.webp':hasPhoto?'.jpg':'.png');
      });
      return remember(team,promise);
    }
    const promise = new Promise((resolve, reject) => {
      const picture = new Image();
      picture.decoding = 'async';
      picture.onerror = reject;
      picture.onload = () => {
        const [x, y, width, height] = crop[team];
        const buffer = document.createElement('canvas');
        buffer.width = width;
        buffer.height = height;
        const context = buffer.getContext('2d', {willReadFrequently: true});
        context.drawImage(picture, x, y, width, height, 0, 0, width, height);
        const sample = document.createElement('canvas');
        sample.width = sample.height = 1;
        const keyContext = sample.getContext('2d', {willReadFrequently: true});
        keyContext.drawImage(picture, 10, 550, 1, 1, 0, 0, 1, 1);
        const [keyRed, keyGreen, keyBlue] = keyContext.getImageData(0, 0, 1, 1).data;
        const frame = context.getImageData(0, 0, width, height);
        const rgba = frame.data;
        let left = width, right = -1, top = height, bottom = -1;
        for (let index = 0; index < rgba.length; index += 4) {
          const red = rgba[index], green = rgba[index + 1], blue = rgba[index + 2];
          const distance = Math.hypot(red - keyRed, green - keyGreen, blue - keyBlue);
          const nearGreen = green > red * 1.08 && green > blue * 1.55 && blue < 53;
          if (distance < 34 || (nearGreen && distance < 49)) rgba[index + 3] = 0;
          if (!rgba[index + 3]) continue;
          const position = index / 4;
          const px = position % width, py = Math.floor(position / width);
          left = Math.min(left, px);
          right = Math.max(right, px);
          top = Math.min(top, py);
          bottom = Math.max(bottom, py);
        }
        if (right < left) {
          reject(new Error('The logo has no visible pixels.'));
          return;
        }
        context.putImageData(frame, 0, 0);
        resolve({buffer, left, top, width: right - left + 1, height: bottom - top + 1});
      };
      picture.src = './team-art/' + team + '.png';
    });
    return remember(team,promise);
  }

  function hasLogo(team){return Object.hasOwn(crop,team)||collegeTeam(team)||expansionTeam(team)||Object.hasOwn(showcaseCrops,team);}

  function draw(container) {
    const team = container.dataset.clubLogo;
    if (!hasLogo(team)||container.dataset.logoState)return;
    container.dataset.logoState = 'loading';
    load(team).then(art => {
      const canvas = container.querySelector('canvas');
      if (!canvas) return;
      const context = canvas.getContext('2d');
      const size = canvas.width - 4;
      const scale = size / Math.max(art.width, art.height);
      const width = Math.round(art.width * scale), height = Math.round(art.height * scale);
      context.imageSmoothingEnabled = team==='KYS';
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(art.buffer, art.left, art.top, art.width, art.height,
        Math.floor((canvas.width - width) / 2), Math.floor((canvas.height - height) / 2), width, height);
      container.dataset.logoState = 'ready';
    }).catch(() => { container.dataset.logoState = 'unavailable'; });
  }

  function scan(root) {
    for (const container of root.querySelectorAll('[data-club-logo]')) draw(container);
  }

  for (const id of ['franchise-panel', 'desk', 'home-code', 'away-code', 'sub-score', 'clubhouse-art', 'pregame-jersey-teams', 'match-broadcast']) {
    const root = document.getElementById(id);
    new MutationObserver(() => scan(root)).observe(root, {childList: true, subtree: true});
    scan(root);
  }
  return {load,peek:team=>loadedArt.get(team)};
})();
