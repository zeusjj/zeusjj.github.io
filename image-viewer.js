(() => {
  const selector='.entry-body img,.official-news-content img';
  const dialog=document.createElement('dialog');dialog.id='image-viewer';dialog.setAttribute('aria-label','첨부 사진 확대');
  dialog.innerHTML='<div class="image-viewer-toolbar"><button type="button" data-command="out" title="축소" aria-label="축소"><i data-lucide="zoom-out"></i></button><output aria-label="확대 비율">100%</output><button type="button" data-command="in" title="확대" aria-label="확대"><i data-lucide="zoom-in"></i></button><button type="button" data-command="fit" title="화면에 맞추기" aria-label="화면에 맞추기"><i data-lucide="scan"></i></button><button type="button" data-command="close" title="닫기" aria-label="닫기"><i data-lucide="x"></i></button></div><div class="image-viewer-stage"><img draggable="false" alt=""></div><p role="status"></p>';
  document.body.append(dialog);
  const stage=dialog.querySelector('.image-viewer-stage'),image=stage.querySelector('img'),output=dialog.querySelector('output'),status=dialog.querySelector('[role=status]');
  let panzoom,source,sourceUrl,previousFocus,down,moved=false,locked=false;
  const editable=img=>img.closest('.rich-editor,[contenteditable="true"]');
  function enhance(root){
    for(const img of [...(root.matches?.(selector)?[root]:[]),...root.querySelectorAll?.(selector)??[]]){
      if(editable(img))continue;
      const trigger=img.closest('a')??img;trigger.setAttribute('aria-haspopup','dialog');trigger.title='사진 확대';
      if(trigger===img){img.tabIndex=0;img.setAttribute('role','button');}
    }
  }
  function close(){if(dialog.open)dialog.close();}
  function fit(){
    if(!dialog.open||!image.naturalWidth)return;
    panzoom?.destroy();panzoom=null;
    const scale=Math.min(1,(stage.clientWidth-24)/image.naturalWidth,(stage.clientHeight-24)/image.naturalHeight);
    image.style.width=Math.max(1,image.naturalWidth*scale)+'px';image.style.height=Math.max(1,image.naturalHeight*scale)+'px';
    panzoom=Panzoom(image,{minScale:1,maxScale:8,step:0.25,animate:false});output.value='100%';
  }
  function open(img){
    const url=img.currentSrc||img.src;
    if(editable(img)||!url||!(/^(https?:|blob:)/.test(url)||/^data:image\//.test(url)))return;
    previousFocus=img.closest('a')??img;source=img;sourceUrl=url;
    status.textContent='사진을 불러오는 중입니다.';image.hidden=true;image.alt=img.alt||'첨부 사진';image.referrerPolicy=img.referrerPolicy;
    if(!dialog.open)dialog.showModal();
    locked=!document.documentElement.classList.contains('image-viewer-open');document.documentElement.classList.add('image-viewer-open');
    window.lucide?.createIcons();dialog.querySelector('[data-command=close]').focus();
    image.src=url;
    if(image.complete&&image.naturalWidth){image.hidden=false;status.textContent='';fit();}
  }
  image.addEventListener('load',()=>{if(dialog.open){image.hidden=false;status.textContent='';fit();}});
  image.addEventListener('error',()=>{if(dialog.open){image.hidden=true;status.textContent='사진을 불러오지 못했습니다.';}});
  image.addEventListener('panzoomchange',event=>{output.value=Math.round(event.detail.scale*100)+'%';});
  stage.addEventListener('wheel',event=>{if(panzoom){event.preventDefault();panzoom.zoomWithWheel(event);}},{passive:false});
  dialog.addEventListener('pointerdown',event=>{down={x:event.clientX,y:event.clientY};moved=false;},true);
  dialog.addEventListener('pointermove',event=>{if(down&&Math.hypot(event.clientX-down.x,event.clientY-down.y)>6)moved=true;},true);
  dialog.addEventListener('click',event=>{
    if(moved){down=null;moved=false;return;}
    const command=event.target.closest('[data-command]')?.dataset.command;
    if(command==='close')close();else if(command==='fit')fit();else if(command==='in')panzoom?.zoomIn();else if(command==='out')panzoom?.zoomOut();
    else if(event.target===stage||event.target===dialog)close();
    down=null;
  });
  dialog.addEventListener('keydown',event=>{
    event.stopPropagation();
    if(event.key==='Escape'){event.preventDefault();close();}
    else if(['+','=','-','0','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();
      if(event.key==='0')fit();else if(event.key==='-')panzoom?.zoomOut();else if(['+','='].includes(event.key))panzoom?.zoomIn();
      else if(panzoom){const {x,y}=panzoom.getPan(),step=40/panzoom.getScale();panzoom.pan(x+(event.key==='ArrowLeft'?step:event.key==='ArrowRight'?-step:0),y+(event.key==='ArrowUp'?step:event.key==='ArrowDown'?-step:0));}
    }
  });
  dialog.addEventListener('close',()=>{
    panzoom?.destroy();panzoom=null;image.removeAttribute('src');image.hidden=true;status.textContent='';source=null;down=null;
    if(locked)document.documentElement.classList.remove('image-viewer-open');locked=false;
    if(previousFocus?.isConnected&&previousFocus.checkVisibility())previousFocus.focus({preventScroll:true});
  });
  document.addEventListener('click',event=>{const img=event.target.closest(selector)??event.target.closest('a')?.querySelector(selector);if(img&&!editable(img)){event.preventDefault();open(img);}});
  document.addEventListener('keydown',event=>{const img=event.target.matches(selector)?event.target:null;if(img&&!editable(img)&&['Enter',' '].includes(event.key)){event.preventDefault();open(img);}});
  new MutationObserver(records=>{
    for(const record of records)for(const added of record.addedNodes)if(added.nodeType===1)enhance(added);
    if(dialog.open&&source&&(!source.isConnected||source.src==='about:blank'||source.src!==sourceUrl&&source.currentSrc!==sourceUrl||source.closest('[hidden],details:not([open])')))close();
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src','hidden','open']});
  enhance(document.body);
  for(const event of ['hashchange','guild-auth-change'])window.addEventListener(event,close);
  window.addEventListener('resize',fit);
})();
