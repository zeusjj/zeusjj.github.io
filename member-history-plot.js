// Plot coordinates span the full history. Only the current scroll window owns pixels.
export function mountHistoryPlot({frame,scroll,canvas,axisCanvas,format,date,displayName,hideTooltip}){
 const track=document.createElement('div');
 track.className='history-track';
 scroll.append(track);track.append(canvas);
 const bar=document.createElement('div');
 bar.className='history-timeline';
 bar.innerHTML='<strong></strong><div><button type="button" aria-label="이전 날짜">‹</button><button type="button" aria-label="다음 날짜">›</button><button type="button">최신</button></div>';
 frame.before(bar);
 const [back,next,latest]=bar.querySelectorAll('button');
 const range=bar.querySelector('strong');
 const move=(direction)=>scroll.scrollBy({left:direction*scroll.clientWidth*.75,behavior:'instant'});
 back.onclick=()=>move(-1);next.onclick=()=>move(1);latest.onclick=()=>scroll.scrollLeft=scroll.scrollWidth;
 const palette=['#276c64','#9c5d39','#536fa0','#925674','#56774b','#755999','#ad7222','#288397','#b2513b','#596052'];
 const seriesColor=name=>palette[Array.from(name).reduce((v,c)=>v*31+c.codePointAt(0)>>>0,0)%palette.length];
 const ink='#272620',muted='#756f65',accent='#d74217',paper='#fffefa';
 const font=(size,weight=500)=>weight+' '+size+'px Pretendard, sans-serif';
 const table=document.querySelector('#member-history-values tbody');
 let model,tile,queue=0,hover=null,visible=[],shown=[],lastRows,active=false,tableTimer,edgeTimer;
 function surface(el,x,y,w,h,ratio){
   el.style.left=x+'px';el.style.top=y+'px';
   el.style.width=w+'px';el.style.height=h+'px';
   const sw=Math.ceil(w*ratio),sh=Math.ceil(h*ratio);
   if(el.width!==sw)el.width=sw;
   if(el.height!==sh)el.height=sh;
   const ctx=el.getContext('2d');
   ctx.setTransform(sw/w,0,0,sh/h,-x*sw/w,-y*sh/h);
   ctx.fillStyle=paper;ctx.fillRect(x,y,w,h);
   ctx.lineCap='round';ctx.lineJoin='round';ctx.textBaseline='middle';
   return ctx;
 }
 function stroke(ctx,x,y,u,v,color,width=1){
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
 }
 function dot(ctx,x,y,r,color){
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
 function paint(){
   const {x,y,w,h,ratio}=tile;
   const {bottom,top,axis,yFor,ticks,metric,labels,end,series}=model;
   const ctx=surface(canvas,x,y,w,h,ratio),side=surface(axisCanvas,0,y,72,h,ratio);
   const x2=x+w,y2=y+h,screenLeft=scroll.scrollLeft,screenRight=screenLeft+scroll.clientWidth;
   tile.paintedAt=screenLeft;
   if(!ticks.length){ctx.font=font(14);ctx.fillStyle=muted;ctx.fillText(metric+' 기록이 없습니다.',15,55);return}
   side.textAlign='right';side.font=font(11);ctx.font=font(11);ctx.textAlign='center';
   side.fillStyle=ink;side.font=font(11,650);side.fillText(metric==='최근 4주 참여율'?'참여율':metric,62,17);side.font=font(11);
   const {minimum,maximum,step,breaks}=axis;
   for(let n=Math.ceil(minimum/step)*step;n<=maximum;n+=step){
     const py=yFor(n);
     if(py<y-8||py>y2+8||breaks.some(g=>n>g.from&&n<g.to))continue;
     const major=n%(step*5)===0;
     side.fillStyle=major?ink:muted;side.fillText(format(n),62,py);
     stroke(ctx,x,py,Math.min(end,x2),py,major?'#dedbd1':'#efede6');
   }
   for(const gap of breaks){
     const mid=(yFor(gap.from)+yFor(gap.to))/2;
     if(mid<y-28||mid>y2+28)continue;
     for(const offset of [-4,4]){
       stroke(side,43,mid+offset+3,60,mid+offset-3,muted,1.5);
       ctx.setLineDash([4,5]);stroke(ctx,x,mid+offset,Math.min(end,x2),mid+offset,'#cbc5b6');ctx.setLineDash([]);
     }
   }
   for(let i=lowerBound(ticks,x-25);i<ticks.length&&ticks[i].x<=x2+25;i++){
     const tick=ticks[i];
     if(!tick.label)continue;
     ctx.setLineDash([2,5]);stroke(ctx,tick.x,top,tick.x,bottom,'#e2dfd6');ctx.setLineDash([]);
     ctx.fillStyle=tick===ticks.at(-1)?accent:muted;
     const tx=labels.length?Math.min(tick.x,end-7):tick.x;
     if(Math.abs(tx-screenLeft)<17||Math.abs(tx-screenRight)<17)continue;
     ctx.fillText(tick.label,tx,17);ctx.fillText(tick.label,tx,bottom+25);
   }
   const few=series.length<=3;
   function line(s){
     const focused=hover===s,pts=s.points;
     const color=focused?accent:s.color;
     ctx.globalAlpha=hover&&!focused?.13:!few&&!focused?.7:1;
     ctx.beginPath();
     for(const p of pts)ctx.lineTo(p.x,p.y);
     ctx.strokeStyle=color;ctx.lineWidth=focused?2.8:few?2.3:1.45;ctx.stroke();
     if(series.length===1){
       const wash=ctx.createLinearGradient(0,top,0,bottom);
       wash.addColorStop(0,'#f453201f');wash.addColorStop(1,'#f4532002');
       ctx.lineTo(pts.at(-1).x,bottom);ctx.lineTo(pts[0].x,bottom);ctx.closePath();ctx.fillStyle=wash;ctx.fill();
     }
     let prev=Infinity;
     for(let i=pts.length-1;i>=0;i--){
       const p=pts[i];
       if(p.x<x-30||p.x>x2+30||p.y<y-22||p.y>y2+22)continue;
       const last=p===s.last;
       if(focused||few||last)dot(ctx,p.x,p.y,4.3,paper);
       dot(ctx,p.x,p.y,focused||few||last?3:1.6,color);
       const tx=labels.length?Math.min(p.x,end-15):p.x;
       if(few&&prev-tx>55&&Math.abs(tx-screenLeft)>22&&Math.abs(tx-screenRight)>22){
         ctx.font=font(11,650);ctx.fillStyle=ink;ctx.textAlign='center';
         ctx.fillText(format(p.point.value),tx,p.y-14);prev=tx;
       }
     }
     ctx.globalAlpha=1;
   }
   for(const s of visible)if(s!==hover)line(s);
   if(hover)line(hover);
   if(labels.length&&end+10<x2){
     ctx.fillStyle='#f7f6f0';ctx.fillRect(end+10,y,model.width-end-10,h);
     ctx.font=font(11,600);ctx.fillStyle=muted;ctx.textAlign='left';ctx.fillText('닉네임',end+24,17);
     if(model.values){ctx.textAlign='right';ctx.fillText('최근 기록',model.width-10,17)}
     for(const tag of labels){
       const selected=hover?.name===tag.name;
       const color=selected?accent:tag.color;
       ctx.globalAlpha=hover&&!selected?.42:1;
       if(selected){ctx.fillStyle='#ffe4d6';ctx.fillRect(end+10,tag.y-8,model.width-end-10,16)}
       stroke(ctx,tag.end.x+4,tag.end.y,tag.x-6,tag.y,selected?accent:color+'41',selected?1.5:.9);
       dot(ctx,tag.x,tag.y,2.5,color);
       ctx.fillStyle=selected?accent:ink;ctx.font=font(12,selected?750:550);ctx.textAlign='left';
       ctx.fillText(displayName(tag.name),tag.x+8,tag.y);
       if(model.values){ctx.textAlign='right';ctx.fillStyle=selected?accent:muted;ctx.font=font(11,600);ctx.fillText(format(tag.end.point.value),model.width-10,tag.y);}
       ctx.globalAlpha=1;
     }
   }
 }
 function accessible(){
   // Keep full single-series detail. Multiple members share the plotted date window.
   const {series,metric}=model;
   const rows=series.length===1?series[0].points:shown;
   if(lastRows===rows)return;
   lastRows=rows;
   const frag=document.createDocumentFragment();
   for(const {point:p} of rows){
     const row=document.createElement('tr');
     for(const text of [(p.name?displayName(p.name)+' ':'')+p.date,format(p.value),p.count]){
       const cell=document.createElement('td');cell.textContent=text;row.append(cell);
     }
     frag.append(row);
   }
   table.replaceChildren(frag);
   canvas.setAttribute('aria-label',rows.length?metric+' · '+range.textContent+' · '+(series.length===1?format(rows.at(-1).point.value):series.length+'명'):(series.length?metric:metric+' 기록이 없습니다.'));
 }
 function refresh(){
   queue=0;
   if(!active||!model||!scroll.clientWidth)return;
   const {width,height,ticks,series}=model;
   const rect=scroll.getBoundingClientRect();
   const x=Math.max(0,Math.min(width-scroll.clientWidth,scroll.scrollLeft)),right=x+scroll.clientWidth;
   const y=Math.min(height,Math.max(0,-rect.top)),bottom=Math.min(height,Math.max(0,innerHeight-rect.top));
   if(rect.top>innerHeight+320||rect.bottom< -320)return;
   back.disabled=x<1;latest.disabled=next.disabled=right>=width-1;
   const first=lowerBound(ticks,x-1),last=lowerBound(ticks,right+1)-1;
   const span=first<=last?[...new Set([ticks[first].date,ticks[last].date])].map(date).join(' – '):'';
   if(range.textContent!==span)range.textContent=span;
   if(tile&&(tile.x===0||x>=tile.x+28)&&(tile.x+tile.w>=width||right<=tile.x+tile.w-28)
      &&(tile.y===0||y>=tile.y+64)&&(tile.y+tile.h>=height||bottom<=tile.y+tile.h-64))return;
   const from=Math.max(0,Math.floor(x)-120),to=Math.min(width,Math.ceil(right)+120);
   const top=Math.max(0,Math.floor(y)-360),end=Math.min(height,Math.ceil(bottom)+360);
   if(end<=top)return;
   const sameX=tile&&tile.x===from&&tile.w===to-from,initial=!tile;
   tile={x:from,y:top,w:to-from,h:end-top,ratio:Math.min(devicePixelRatio||1,2,Math.sqrt(4000000/((to-from)*(end-top))))};
   if(!sameX){
     hover=null;visible=[];shown=[];
     for(const s of series){
       const pts=s.points;
       const a=lowerBound(pts,from),b=lowerBound(pts,to+1);
       shown.push(...pts.slice(a,b));
       // Keep both adjoining segments when a line crosses the window without a record inside.
       if(!b||a===pts.length){
         if(a===pts.length&&model.end+10<to)visible.push({...s,points:[s.last]});
         continue;
       }
       visible.push({...s,points:pts.slice(Math.max(0,a-1),b+1)});
     }
     clearTimeout(tableTimer);
     if(initial)accessible();
     else if(series.length>1)tableTimer=setTimeout(accessible,160);
   }
   paint();
 }
 function request(){if(active&&!queue)queue=requestAnimationFrame(refresh)}
 function onScroll(event){
   if(!active)return;
   hideTooltip();request();
   if(event.target===scroll){
     clearTimeout(edgeTimer);
     edgeTimer=setTimeout(()=>{if(active&&tile&&tile.paintedAt!==scroll.scrollLeft)paint()},100);
   }
 }
 scroll.addEventListener('scroll',onScroll,{passive:true});
 window.addEventListener('scroll',onScroll,{passive:true});
 window.addEventListener('resize',request);
 return {
   setActive(value){active=value;if(active)request()},
   render(data,followEnd){
     clearTimeout(tableTimer);model=data;tile=null;hover=null;
     const {series,width,height,labels}=model;
     for(const s of series){s.color=series.length===1?accent:seriesColor(s.name);s.last=s.points.at(-1)}
     for(const tag of labels)tag.color=series.length===1?accent:seriesColor(tag.name);
     track.style.width=width+'px';track.style.height=height+'px';
     canvas.style.left='0';canvas.style.top='0';canvas.style.width='1px';canvas.style.height='1px';
     scroll.scrollLeft=followEnd?width:scroll.scrollLeft;
     refresh();
   },
   highlight(s){if(s!==hover){hover=s;if(active&&tile)paint()}},
   labelAt(x,y){
     if(!model||x<model.end+10)return;
     const tag=model.labels.find(t=>Math.abs(t.y-y)<=8.5);
     return tag&&visible.find(s=>s.name===tag.name);
   },
   get lines(){return visible}
 };
}
function lowerBound(points,x){
 let lo=0,hi=points.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].x<x)lo=mid+1;else hi=mid}
 return lo;
}
