import {koreaDay,guildGrowthSeries,events,shiftDay} from '../guild-overview-model.js?v=20261219-mon';
import {el,icon} from './weekly.js';
const nf=n=>Number(n).toLocaleString('ko-KR');
function trend(root,series,activity,history){
 const $=selector=>root.querySelector(selector);
 const canvas=$('canvas'),ctx=canvas.getContext('2d');
 let mode=0,records,selected,w,h,points;
 const levels=series.filter(r=>r[3]!=null).map(([day,,,avg,count])=>[day,avg,count]);
 const headcounts=history.slice(-28);
 const titles=['길드 평균 성장도','길드 평균 레벨','콘텐츠 참여율','길드원 수'];
 const histories=[series,levels,activity.map(([name,date,yes,total])=>[date,Math.round(1000*yes/total)/10,name]),headcounts];
 const buttons=[...root.querySelectorAll('.series button')];
 function choose(i){
   const day=mode<2&&i<2&&records?.[selected]?.[0];
   mode=i;
   records=histories[i];
   points=null;
   buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
   selected=records.findIndex(r=>r[0]===day);
   if(selected<0)selected=records.length-1;
   canvas.setAttribute('aria-valuemax',Math.max(0,records.length-1));
   canvas.setAttribute('aria-label',titles[i]);
   $('.plot').hidden=!records.length;
   $('.headcount').hidden=mode===3&&records.length>0;
   if(!records.length){$('.readings').textContent='아직 기록이 없습니다.';canvas.removeAttribute('aria-valuetext');return}
   draw();
 }
 function draw(){
   w=canvas.clientWidth;h=canvas.clientHeight;
   if(!w||!h||!records.length)return;
   const dpi=Math.min(devicePixelRatio*1.5,2.5);canvas.width=w*dpi;canvas.height=h*dpi;ctx.setTransform(dpi,0,0,dpi,0,0);
   const nums=records.map(a=>a[1]), min=Math.min(...nums),max=Math.max(...nums);
   const start=mode===3?Math.max(.04,41/w):w<640?.065:mode===2?Math.max(.16,208/w):.032,end=w<640?.93:.966;
   const yScale=w<640?.61:.72;
   points=records.map((r,i)=>[w*(start+(end-start)*(records.length===1?.5:i/(records.length-1))),h*(.87-yScale*(r[1]-min)/(max-min||1))]);
   const text=(d)=>d.slice(5).replace('-','.');
   $('.axis').innerHTML=points.map(([x],i)=>i===points.length-1||i%Math.ceil(60*(points.length-1)/(w*(end-start)))===0&&x+55<points.at(-1)[0]?`<span style="left:${x}px">${text(records[i][0])}</span>`:'').join('');
   if(mode===3){drawHeadcounts(min,max);peek(selected);return}
   ctx.lineWidth=.7;ctx.strokeStyle='#d3d2ca';ctx.setLineDash([3,5]);
   points.forEach(([x],i)=>{if(i%2)return;ctx.beginPath();ctx.moveTo(x,h*(x<w*.45?.72:.18));ctx.lineTo(x,h);ctx.stroke()});ctx.setLineDash([]);
   const red='#fa461c';
   function value(t){
    const k=Math.max(0,Math.min(t,1))*(points.length-1),i=Math.floor(k),u=k-i;
    const get=j=>points[Math.max(0,Math.min(j,points.length-1))][1];
    let a=get(i-1),b=get(i),c=get(i+1),d=get(i+2);
    return b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*(b-c)+d-a)))
   }
   function xy(t,z){
     const x=w*(start+t*(end-start));
     const s=Math.sin(z*Math.PI),v=value(t);
     const fold=(Math.sin(t*12.5+z*3.6)+Math.sin(t*17.2-z*3)*.48+Math.cos(t*6+z*4)*.46);
     const y=v+(h-v)*(z+.22*s*fold);
     return [x+(1-t)*s*w*.025-z*w*.024, y];
   }
   function path(z){
     ctx.beginPath();for(let i=0;i<=240;i++){const [x,y]=xy(i/240,z);ctx.lineTo(x,y)}
   }
   for(let j=0;j<=84;j++){
     const z=j/84;path(z);ctx.lineWidth=j===0?2.3:1.05;
     ctx.strokeStyle=j===0?'#252420':red;ctx.stroke();
     if(!j){ctx.lineTo(points.at(-1)[0]-w*.024,h);ctx.lineTo(points[0][0]-w*.024,h);ctx.fillStyle='#ff4b2214';ctx.fill()}
   }
   ctx.lineWidth=.62;ctx.strokeStyle='#ff502cb0';
   for(let j=0;j<=156;j++){
      ctx.beginPath();for(let k=0;k<=48;k++)ctx.lineTo(...xy(j/156,k/48));ctx.stroke();
   }
   for(const [x,y] of points){ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle='#1b1a17';ctx.fill()}
   peek(selected)
 }
 function drawHeadcounts(min,max){
   // Draw discrete totals without smoothing across a membership change.
   const top=matchMedia('(max-width:900px)').matches?60:122;
   const bottom=h-19,low=min===max?Math.max(0,min-1):min,high=min===max?max+1:max;
   const y=n=>bottom-(bottom-top)*(n-low)/(high-low);
   const step=Math.max(1,Math.ceil((high-low)/Math.max(1,Math.floor((bottom-top)/30))));
   ctx.font='600 12px Pretendard, sans-serif';ctx.textBaseline='middle';ctx.fillStyle='#5f5e58';
   ctx.lineWidth=1;ctx.strokeStyle='#d3d2ca';ctx.setLineDash([3,4]);
   for(let n=high;n>=low;n-=step){
     ctx.fillText(n+'명',0,y(n));ctx.beginPath();ctx.moveTo(34,y(n));ctx.lineTo(w,y(n));ctx.stroke();
   }
   ctx.setLineDash([]);
   points.forEach((p,i)=>p[1]=y(records[i][1]));
   ctx.beginPath();ctx.moveTo(...points[0]);
   points.slice(1).forEach(([x,v],i)=>{ctx.lineTo(x,points[i][1]);ctx.lineTo(x,v)});
   ctx.strokeStyle='#da3c12';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();
   ctx.lineTo(points.at(-1)[0],h);ctx.lineTo(points[0][0],h);ctx.closePath();
   const wash=ctx.createLinearGradient(0,top,0,h);
   wash.addColorStop(0,'#fa461c38');wash.addColorStop(1,'#fa461c05');ctx.fillStyle=wash;ctx.fill();
   points.forEach(([x,v],i)=>{
     if(i&&v===points[i-1][1])return;
     ctx.beginPath();ctx.arc(x,v,3.2,0,2*Math.PI);ctx.fillStyle='#191918';ctx.fill();
   });
 }
 function headcountMetric(i){
   const [date,n]=headcounts[i],prev=i?headcounts[i-1]:history.at(-29),box=el('div',null,'figure'),value=el('div',nf(n)),detail=el('p');
   value.append(el('small','명'));
   box.append(el('span',date.slice(5).replace('-','.')+' 길드원 수'),value,detail);
   if(prev){
     const delta=n-prev[1];
     detail.append(el('b',delta?(delta>0?'↑ ':'↓ ')+Math.abs(delta)+'명':'변동 없음',delta?'':'flat'),el('span','전일 대비'));
   }else detail.textContent='첫 기록';
   return box;
 }
 function metric(kind,index){
   const rows=histories[kind],row=rows[index],prev=rows[index-1];
   const box=el('div',null,'figure'),detail=el('p');
   const format=n=>kind===1?n.toFixed(2):nf(n)+(kind===2?'%':'');
   box.append(el('span',titles[kind]),el('div',row?format(row[1]):'—'),detail);
   if(!row){detail.textContent='기록 없음';return box;}
   if(prev){
     const delta=+(row[1]-prev[1]).toFixed(kind===1?2:1);
     const change=el('b',delta===0?'변동 없음':(delta>0?'↑ ':'↓ ')+(kind===1?Math.abs(delta).toFixed(2):nf(Math.abs(delta)))+(kind===2?'%p':''));
     if(delta===0)change.className='flat';
     detail.append(change);detail.title='직전 기록 대비 · '+prev[0];
   }
   detail.append(el('span',kind===2?row[2]:'기록 '+row[2]+'명'));
   return box;
 }
 function peek(i){
   selected=i;const day=records[i][0],display=$('.readings');
   if(mode===3)display.replaceChildren(headcountMetric(i));
   else if(mode===2)display.replaceChildren(metric(2,i));
   else display.replaceChildren(...[0,1].map(kind=>metric(kind,histories[kind].findIndex(row=>row[0]===day))));
   canvas.setAttribute('aria-valuenow',i);
   canvas.setAttribute('aria-valuetext',day+' '+display.innerText.replaceAll('\n',' '));
   let [x,y]=points[i],tip=$('.probe');tip.style.left=x+'px';tip.style.top=y+'px';
   tip.innerHTML=`<b>${day.slice(5).replace('-','.')}</b>`;tip.classList.toggle('right',x>w*.8);tip.classList.toggle('left',x<w*.2)
 }

 function inspect(e){
   if(!points?.length)return;
   const x=e.clientX-canvas.getBoundingClientRect().left;
   const i=points.reduce((best,[px],index)=>Math.abs(px-x)<Math.abs(points[best][0]-x)?index:best,0);
   if(i!==selected)peek(i);
 }
 canvas.onpointerdown=canvas.onpointermove=inspect;
 canvas.onpointerleave=e=>{if(e.pointerType==='mouse'&&points?.length)peek(records.length-1)};
 canvas.onkeydown=e=>{
   if(!points?.length)return;
   const index={ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:records.length-1}[e.key];
   if(index!=null){e.preventDefault();peek(Math.min(records.length-1,Math.max(0,index)))}
 };
 buttons.forEach((button,i)=>button.onclick=()=>choose(i));
 choose(series.length?0:2);
 const observer=new ResizeObserver(draw);observer.observe(canvas);
 return ()=>observer.disconnect();
}

function entries(source,until){
 const historical=source.guildParticipation?.filter(e=>e.start<=until).map(e=>[
   e.header,e.start,...['attended','eligible'].map(field=>e.groups.reduce((sum,g)=>sum+g[field],0))
 ]).filter(a=>a[3]>0);
 if(historical?.length)return historical.sort((a,b)=>a[1].localeCompare(b[1])).slice(-12);
 return events(source,until).slice(0,12).reverse().map(e=>[e.header,e.date,e.attended,e.eligible.length]);
}

export function renderReport(root,source){
 const today=koreaDay(),start=document.querySelector('#overview-week').value;
 const end=start?shiftDay(start,6):today,until=end<today?end:today;
 const nameIndex=source.headers.indexOf('닉네임');
 const series=guildGrowthSeries(source,until).slice(-16).map(r=>{
   const column=source.headers.findIndex((h,i)=>h==='성장도 기록'&&source.dates[i]?.start===r.date);
   const recorded=source.levels?.[r.date];
   const values=source.members.filter(row=>Number.isFinite(row[column])).map(row=>recorded?.[row[nameIndex]]).filter(v=>Number.isInteger(v)&&v>0);
   const average=values.length?values.reduce((sum,v)=>sum+v,0)/values.length:null;
   return [r.date,Math.round(r.value),r.count,average,values.length];
 });
 const activity=entries(source,until);
 const counts=new Map(),c=source.headers.indexOf('클래스');
 for(const row of source.members){const name=row[c]||'미등록';counts.set(name,(counts.get(name)||0)+1)}
 const classes=[...counts].sort((a,b)=>b[1]-a[1]);
 root.innerHTML=`<section class="poster" aria-label="성장도, 레벨, 참여율, 길드원 수 추이">
 <div class="series"><button>성장도</button><button>레벨</button><button>참여율</button><button>길드원 수</button></div>
 <div class="metric">
   <div class="readings"></div>
   <div class="figure headcount"><span>현재 길드원</span><div>${nf(source.members.length)}<small>명</small></div></div>
 </div>
 <div class="plot"><canvas tabindex="0" role="slider" aria-valuemin="0"></canvas><div class="axis"></div><div class="probe"></div></div></section>
 <div class="inkgrid"></div>`;
 const grid=root.querySelector('.inkgrid');
 function column(n,title){
   const section=el('section'),heading=el('h2'),button=el('button');
   button.append(el('em','0'+n),title,icon('ArrowUpRight'));
   heading.append(button);section.append(heading);grid.append(section);
   return [section,button];
 }
 const [schedule,open]=column(1,'다음 일정');
 const agenda=el('div',null,'agenda');
 for(const event of document.querySelectorAll('.home-schedule .home-event')){
   const day=event.querySelector('time'),row=el('div',null,'inrow');
   const date=el('time',day.dateTime.slice(5).replace('-','.'));
   date.append(el('small',day.querySelector('small').textContent));
   row.append(date,el('span',event.querySelector('strong').firstChild.textContent),el('b',event.querySelector('.home-event-time').textContent));
   row.title=event.querySelector('.home-event-status').textContent;agenda.append(row);
 }
 if(!agenda.childElementCount)agenda.append(el('p','7일 이내에 등록된 일정이 없습니다.'));
 schedule.append(agenda);
 const dialog=el('dialog'),close=el('button');
 dialog.setAttribute('aria-labelledby','detail-title');
 close.append(icon('X'));close.setAttribute('aria-label','닫기');close.onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 root.append(dialog);
 function detail(title,body){
   const wrap=el('div'),name=el('h2',title);name.id='detail-title';
   wrap.append(close,name,body);dialog.replaceChildren(wrap);dialog.showModal();
 }
 open.onclick=()=>detail('7일 이내 일정',agenda.cloneNode(true));
 const [composition,more]=column(2,'클래스 구성');
 const bars=el('div',null,'roster');
 for(const [name,count] of classes){
   const row=el('div'),bar=el('i');bar.style.setProperty('--w',100*count/classes[0][1]+'%');
   row.append(name,bar,el('b',count));bars.append(row);
 }
 composition.append(bars);more.onclick=()=>detail('클래스 구성 · '+source.members.length+'명',bars.cloneNode(true));
 const [recent,all]=column(3,'최근 참여율');
 const list=el('div',null,'recent');
 for(const [name,day,yes,total] of activity.slice().reverse()){
   const row=el('div',null,'inrow');
   row.append(el('time',day.slice(5).replace('-','.')),el('span',name),el('small',yes+' / '+total),el('b',nf(Math.round(1000*yes/total)/10)+'%'));
   list.append(row);
 }
 if(!list.childElementCount)list.append(el('p','집계된 참여 기록이 없습니다.'));
 recent.append(list);all.onclick=()=>detail('최근 참여율',list.cloneNode(true));
 const headcounts=(source.headcountHistory??[]).filter(([date])=>date<=until).slice(-29);
 return trend(root,series,activity,headcounts);
}
