(() => {
  const api='https://zeusjj-guild-tips.e049eed7-30f4-430d-991a-7eef07fecebb.chatgpt.site/api/territory';
  const $=id=>document.getElementById('territory-'+id),canvas=$('canvas'),ctx=canvas.getContext('2d');
  const bitmap=document.createElement('canvas');bitmap.width=bitmap.height=120;const pixels=bitmap.getContext('2d');
  let board=null,revision=-1,me=null,selected=null,zoom=1,pan={x:0,y:0},width=0,height=0;
  let generation=0,busy=false,reading=false,seen=-1,seenBusy=false,offset=0,lastSync=0,pending=null;
  let pollTimer,badgeTimer,authKey='',paintLockedUntil=0,ownReadyAt=0;
  const requests=new Set(),pointers=new Map();let gesture=null;
  const identity=()=>window.GuildAuth?.expiresAt>Date.now()?window.GuildAuth.user?.username:null;
  const active=()=>!!identity()&&location.hash==='#territory'&&!$('canvas').closest('[hidden]')&&!document.hidden;
  const serverNow=()=>Date.now()+offset;
  const nf=new Intl.NumberFormat('ko-KR');
  const rankings=[['ranking','pixels'],['total-ranking','totalPaints'],['invasion-ranking','directSteals'],['loss-ranking','directLosses']];
  const keyboardMoves={KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};
  const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  for(const diagram of document.querySelectorAll('[data-territory-example]')){
    const context=diagram.getContext('2d'),rows=diagram.dataset.territoryExample.split('/'),cell=28;
    const colors={'.':'#f8faf7',M:'#296b59',N:'#296b59',P:'#a44a73',C:'#a6d5c6'};
    rows.forEach((row,y)=>[...row].forEach((value,x)=>{
      context.fillStyle=colors[value];context.fillRect(x*cell,y*cell,cell,cell);
      context.strokeStyle='#d3ded8';context.lineWidth=1;context.strokeRect(x*cell+.5,y*cell+.5,cell-1,cell-1);
      if(value==='N'){context.strokeStyle='#b9801f';context.lineWidth=3;context.strokeRect(x*cell+2,y*cell+2,cell-4,cell-4);context.fillStyle='#fff';context.fillRect(x*cell+7,y*cell+13,14,2);context.fillRect(x*cell+13,y*cell+7,2,14);}
    }));
    if(diagram.dataset.territoryEdge){context.strokeStyle='#536760';context.lineWidth=4;context.beginPath();context.moveTo(0,194);context.lineTo(196,194);context.stroke();}
  }
  function status(text,offline=false){$('connection').textContent=text;$('connection').dataset.offline=String(offline);}
  async function request(path,body){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);requests.add(controller);
    try{const response=await fetch(api+path,{method:body?'POST':'GET',headers:{...window.GuildAuth.headers(),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:controller.signal});
      const data=await response.json();if(!response.ok){const error=new Error(data.error||'연결하지 못했습니다.');error.status=response.status;error.data=data;throw error;}return data;
    }finally{clearTimeout(timer);requests.delete(controller);}
  }
  function handleError(error){
    if(error.status===401){window.GuildAuth?.invalidate();return;}
    status('연결 확인 필요',true);if(!board)$('loading').textContent='서버 연결을 기다리고 있습니다.';$('feedback').textContent=error.status?error.message:'연결이 끊겼습니다. 다시 연결하고 있습니다.';
  }
  function acknowledge(){
    if(!active()||revision<0||revision<=seen||seenBusy)return;
    const version=revision,gen=generation;seenBusy=true;
    request('/seen',{revision:version}).then(()=>{if(gen!==generation)return;seen=Math.max(seen,version);$('menu-new').hidden=revision<=seen;}).catch(()=>{}).finally(()=>{if(gen===generation)seenBusy=false;});
  }
  function accept(data){
    if(data.revision<revision)return;
    offset=data.serverNow-Date.now();me=data.me;lastSync=Date.now();
    if(data.cells){board=data;revision=data.revision;drawBitmap();renderRankings();}
    status('연결됨');$('loading').hidden=true;renderControls();draw();acknowledge();
  }
  async function refresh(){
    if(!active()||reading)return;reading=true;const gen=generation;
    try{const data=await request('/state?since='+revision);if(gen===generation)accept(data);}catch(e){if(gen===generation)handleError(e);}finally{if(gen===generation)reading=false;}
  }
  async function refreshBadge(){
    if(!identity()||document.hidden||active())return;const gen=generation;
    try{const data=await request('/activity');if(gen===generation){seen=Math.max(seen,data.seenRevision);$('menu-new').hidden=data.revision<=seen;}}catch(e){if(gen===generation&&e.status===401)handleError(e);}
  }
  function drawBitmap(){
    pixels.clearRect(0,0,120,120);pixels.fillStyle='#f8faf7';pixels.fillRect(0,0,120,120);
    const colors=new Map(board.players.map(p=>[p.id,p.color]));
    board.cells.forEach((id,i)=>{if(id){pixels.fillStyle=colors.get(id)||'#59786b';pixels.fillRect(i%120,Math.floor(i/120),1,1);}});
  }
  function geometry(){const scale=Math.min(width,height)/120*zoom;return {scale,x:(width-120*scale)/2+pan.x,y:(height-120*scale)/2+pan.y};}
  function draw(){
    if(!width||!height)return;const dpr=Math.min(devicePixelRatio||1,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#e9eeea';ctx.fillRect(0,0,width,height);
    if(!board)return;const g=geometry();ctx.imageSmoothingEnabled=false;ctx.drawImage(bitmap,g.x,g.y,g.scale*120,g.scale*120);
    if(g.scale>=4){ctx.beginPath();for(let i=0;i<=120;i++){ctx.moveTo(g.x+i*g.scale,g.y);ctx.lineTo(g.x+i*g.scale,g.y+120*g.scale);ctx.moveTo(g.x,g.y+i*g.scale);ctx.lineTo(g.x+120*g.scale,g.y+i*g.scale);}ctx.strokeStyle=g.scale>12?'#223c291c':'#223c2910';ctx.lineWidth=.5;ctx.stroke();}
    if(selected){const x=g.x+selected.x*g.scale,y=g.y+selected.y*g.scale;ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.strokeRect(x,y,g.scale,g.scale);ctx.strokeStyle='#182e27';ctx.lineWidth=2;ctx.strokeRect(x,y,g.scale,g.scale);ctx.beginPath();ctx.moveTo(x+g.scale/2,y-7);ctx.lineTo(x+g.scale/2,y);ctx.moveTo(x-7,y+g.scale/2);ctx.lineTo(x,y+g.scale/2);ctx.stroke();}
  }
  function resize(){const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw();}
  new ResizeObserver(resize).observe(canvas);
  function zoomTo(next,anchor={x:width/2,y:height/2}){const old=geometry();next=Math.max(1,Math.min(12,next));zoom=next;const g=geometry();pan.x+=anchor.x-g.x-(anchor.x-old.x)/old.scale*g.scale;pan.y+=anchor.y-g.y-(anchor.y-old.y)/old.scale*g.scale;clampPan();$('zoom').textContent=Math.round(zoom*100)+'%';draw();}
  function clampPan(){const limit=(Math.min(width,height)*(zoom-1))/2;pan.x=Math.max(-limit,Math.min(limit,pan.x));pan.y=Math.max(-limit,Math.min(limit,pan.y));}
  $('zoom-in').onclick=()=>zoomTo(zoom*1.6);$('zoom-out').onclick=()=>zoomTo(zoom/1.6);$('fit').onclick=()=>{zoom=1;pan={x:0,y:0};$('zoom').textContent='100%';draw();};
  canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();zoomTo(zoom*Math.exp(-e.deltaY*.002),{x:e.clientX-r.left,y:e.clientY-r.top});},{passive:false});
  const point=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
  canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);const p=point(e);pointers.set(e.pointerId,p);canvas.focus({preventScroll:true});if(pointers.size===1)gesture={start:p,pan:{...pan},moved:false};else{const [a,b]=[...pointers.values()];gesture={pinch:true,distance:Math.hypot(a.x-b.x,a.y-b.y),zoom,moved:true};}});
  canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!gesture)return;const p=point(e);pointers.set(e.pointerId,p);if(pointers.size===2){const[a,b]=[...pointers.values()];zoomTo(gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});}else if(!gesture.pinch){const dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;if(Math.hypot(dx,dy)>5)gesture.moved=true;if(gesture.moved){pan={x:gesture.pan.x+dx,y:gesture.pan.y+dy};clampPan();draw();}}});
  canvas.addEventListener('pointerup',e=>{if(gesture&&!gesture.moved&&board){const p=point(e),g=geometry(),x=Math.floor((p.x-g.x)/g.scale),y=Math.floor((p.y-g.y)/g.scale);if(x>=0&&x<120&&y>=0&&y<120){selected={x,y};$('feedback').textContent='';renderControls();draw();}}pointers.delete(e.pointerId);if(!pointers.size)gesture=null;});
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);gesture=null;});
  function renderRankings(){
    for(const [id,metric] of rankings){
      const list=$(id),scrollTop=list.scrollTop,players=[...board.players].sort((a,b)=>(b[metric]||0)-(a[metric]||0)||a.id-b.id);
      const rows=players.map((p,index)=>{const row=node('li');row.dataset.me=String(p.id===me.id);const swatch=node('i');swatch.className='territory-rank-color';swatch.style.background=p.color;const name=node('span',p.nickname+(p.id===me.id?' (나)':''));name.title=name.textContent;row.append(node('span',index+1),swatch,name,node('strong',nf.format(p[metric]||0)));return row;});
      if(!rows.length){const empty=node('li','아직 참여자가 없습니다.');empty.className='territory-ranking-empty';rows.push(empty);}
      list.replaceChildren(...rows);list.scrollTop=scrollTop;
    }
    const mine=board.players.find(p=>p.id===me.id);$('score').textContent=nf.format(mine?.pixels||0)+'칸';$('my-color').style.background=mine?.color||'#8ca397';
    const occupied=board.players.reduce((sum,p)=>sum+p.pixels,0);$('occupied').textContent=nf.format(occupied)+'칸 점령 · '+(occupied/14400*100).toFixed(1)+'%';$('revision').textContent='참여 '+board.players.length+'명';
  }
  function renderControls(){
    if(!me)return;
    const capacity=me.capacity??100,now=serverNow(),extra=me.nextChargeAt&&now>=me.nextChargeAt?Math.floor((now-me.nextChargeAt)/60000)+1:0;
    const charges=Math.min(capacity,me.charges+extra),next=charges===capacity?null:me.nextChargeAt+extra*60000;
    $('charges').textContent=charges;$('capacity').textContent='/ '+capacity;
    $('charge-bar').max=capacity;$('charge-bar').value=charges;
    $('recharge').textContent=next?'다음 충전 '+Math.max(0,Math.ceil((next-now)/1000))+'초 · 1분마다 +1':'충전 완료 · 최대 '+capacity+'회';
    const owner=selected&&board?.players.find(p=>p.id===board.cells[selected.y*120+selected.x]);
    $('coordinate').textContent=selected?`${selected.x+1}, ${selected.y+1}`:'선택한 칸 없음';$('owner').textContent=selected?(owner?.nickname||'빈 땅'):'-';
    // This tab's request time is already part of its cooldown; only newer actions from another tab use the server deadline.
    const cooldown=Math.max(me.readyAt>ownReadyAt?me.readyAt-now:0,paintLockedUntil-performance.now());
    const button=$('paint');button.disabled=busy||!selected||!board||!identity()||(!pending&&(charges<1||cooldown>0||owner?.id===me.id));
    button.querySelector('span').textContent=busy?'칠하는 중':pending?'다시 시도':cooldown>0?(Math.ceil(cooldown/100)/10).toFixed(1)+'초 대기':owner?.id===me.id?'내 땅':'칠하기';
    if(Date.now()-lastSync>15000&&active())status('재연결 중',true);
  }
  async function paint(){
    if(!active()||$('paint').disabled)return;busy=true;const gen=generation;
    if(!pending){pending={...selected,id:crypto.randomUUID()};paintLockedUntil=performance.now()+1000;}renderControls();
    try{const result=await request('/paint',pending);if(gen!==generation)return;pending=null;if(result.unchanged)paintLockedUntil=0;else ownReadyAt=Math.max(ownReadyAt,result.readyAt||0);accept(result);$('feedback').textContent=result.unchanged?'이미 내 땅입니다.':result.captured?`둘러싼 ${nf.format(result.captured)}칸을 함께 획득했습니다.`:'1칸을 칠했습니다.';}
    catch(e){if(gen!==generation)return;if(e.status&&e.status<500){pending=null;if(e.data?.readyAt)paintLockedUntil=performance.now()+Math.max(0,e.data.readyAt-e.data.serverNow);}handleError(e);if(pending)$('feedback').textContent='결과 확인이 필요합니다. 다시 시도해도 중복 차감되지 않습니다.';refresh();}
    finally{if(gen===generation){busy=false;renderControls();}}
  }
  $('paint').onclick=paint;
  window.addEventListener('keydown',e=>{if(!active()||!board||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.isContentEditable||e.target.closest('input,textarea,select,[role="textbox"]'))return;
    if(e.code==='Space'&&(e.target===canvas||e.target===document.body||e.target===$('paint'))){e.preventDefault();if(!e.repeat)paint();}
    const movement=keyboardMoves[e.code];
    if(movement&&(!e.code.startsWith('Arrow')||e.target===canvas)){e.preventDefault();canvas.focus({preventScroll:true});selected||={x:60,y:60};selected={x:Math.max(0,Math.min(119,selected.x+movement[0])),y:Math.max(0,Math.min(119,selected.y+movement[1]))};renderControls();draw();}
    if(e.code==='KeyQ'||e.code==='KeyE'){e.preventDefault();canvas.focus({preventScroll:true});zoomTo(e.code==='KeyQ'?zoom/1.6:zoom*1.6);}
  });
  function schedule(){clearInterval(pollTimer);clearInterval(badgeTimer);if(active()){refresh();pollTimer=setInterval(refresh,1000);}else if(identity()&&!document.hidden){refreshBadge();badgeTimer=setInterval(refreshBadge,8000);}}
  function authChanged(){
    const key=identity()||'';if(authKey!==key){authKey=key;generation++;requests.forEach(c=>c.abort());board=null;revision=-1;me=null;selected=null;busy=false;reading=false;seenBusy=false;pending=null;seen=-1;paintLockedUntil=0;ownReadyAt=0;$('menu-new').hidden=true;for(const [id] of rankings)$(id).replaceChildren();$('feedback').textContent='';$('loading').hidden=false;$('paint').disabled=true;draw();}
    schedule();
  }
  window.addEventListener('guild-auth-change',authChanged);window.addEventListener('guild-territory-open',schedule);window.addEventListener('hashchange',()=>queueMicrotask(schedule));document.addEventListener('visibilitychange',schedule);window.addEventListener('online',schedule);
  setInterval(()=>{if(active())renderControls();},100);authChanged();
})();
