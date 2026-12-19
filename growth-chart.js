const number=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:0});
const format=value=>Number.isFinite(value)?number.format(value):'—';
const short=date=>Number(date.slice(5,7))+'/'+Number(date.slice(8,10));

export function mountGrowthChart(host,{history,guildSeries,neighborSeries,ownLabel,compact=false}){
  const series=[
    {kind:'personal',name:ownLabel,points:history},
    {kind:'guild',name:'길드 평균',points:guildSeries},
    ...neighborSeries
  ];
  const root=document.createElement('div'),legend=document.createElement('div');
  root.className='growth-plot'+(compact?' compact':'');
  legend.className='growth-chart-legend';
  const canvas=document.createElement('canvas'),tip=document.createElement('div');
  const first=history[0],last=history.at(-1);
  if(!compact)canvas.id='profile-growth-chart';
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',ownLabel+' '+short(first.date)+' '+format(first.value)+'에서 '+short(last.date)+' '+format(last.value)+' · '+series.slice(1).map(s=>s.name).join(', ')+' 비교. 좌우 방향키로 날짜별 기록 확인');
  tip.className='growth-readout';tip.hidden=true;tip.setAttribute('aria-live','polite');
  const dateLabel=document.createElement('strong');tip.append(dateLabel);
  for(const s of series){
    const label=document.createElement('span');
    label.className='growth-chart-'+s.kind;label.textContent=s.name;
    if(s.kind==='above'||s.kind==='below')label.title='성장도 순위 바로 '+(s.kind==='above'?'위':'아래');
    legend.append(label);
    const row=document.createElement('div'),value=document.createElement('b');
    row.append(label.cloneNode(true),value);tip.append(row);
    s.readout=value;s.values=new Map(s.points.map(p=>[p.date,p.value]));
  }
  root.append(legend,canvas,tip);host.append(root);
  const values=series.flatMap(s=>s.points.map(p=>p.value));
  const low=Math.min(...values),high=Math.max(...values);
  const step=Math.max(100,Math.ceil((high-low)/5000)*1000);
  const min=Math.max(0,Math.floor(low/step)*step),max=Math.max(min+step,Math.ceil(high/step)*step);
  const start=Date.parse(first.date),duration=Date.parse(last.date)-start;
  let selected=-1,x;
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=window.devicePixelRatio||1;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const c=canvas.getContext('2d'),style=getComputedStyle(root),color=key=>style.getPropertyValue('--'+key).trim();
    c.scale(dpr,dpr);c.font='500 '+(compact?11:12)+'px '+style.fontFamily;
    const left=Math.ceil(c.measureText(format(max)).width)+10,right=w-8,top=12,bottom=h-24;
    x=p=>duration?left+(Date.parse(p.date)-start)/duration*(right-left):(left+right)/2;
    const y=v=>bottom-(v-min)/(max-min)*(bottom-top);
    c.fillStyle=color('muted');c.strokeStyle=color('line');c.textAlign='right';
    const ticks=compact||w<440?2:4;
    for(let i=0;i<=ticks;i++){
      const v=min+(max-min)*i/ticks,py=y(v);
      c.fillText(format(v),left-8,py+4);
      c.beginPath();c.moveTo(left,py);c.lineTo(right,py);c.globalAlpha=.65;c.stroke();c.globalAlpha=1;
    }
    c.textAlign=duration?'left':'center';c.fillText(short(first.date),x(first),h-4);
    if(duration){c.textAlign='right';c.fillText(short(last.date),right,h-4);}
    if(duration&&w>380&&history.length>2){
      const mid=history.reduce((a,b)=>Math.abs(x(a)-(left+right)/2)<Math.abs(x(b)-(left+right)/2)?a:b);
      if(x(mid)>left+65&&x(mid)<right-65){c.textAlign='center';c.fillText(short(mid.date),x(mid),h-4);}
    }
    c.lineJoin='round';c.lineCap='round';
    const paths=series.map(s=>{
      const path=new Path2D();
      s.points.forEach((p,i)=>i?path.lineTo(x(p),y(p.value)):path.moveTo(x(p),y(p.value)));
      return path;
    });
    const area=new Path2D(paths[0]);area.lineTo(x(last),bottom);area.lineTo(x(first),bottom);area.closePath();
    const shade=c.createLinearGradient(0,top,0,bottom);
    shade.addColorStop(0,color('growth-personal'));shade.addColorStop(1,'transparent');
    c.fillStyle=shade;c.globalAlpha=.13;c.fill(area);c.globalAlpha=1;
    if(selected>=0){
      const px=x(history[selected]);c.strokeStyle=color('muted');c.setLineDash([2,4]);
      c.beginPath();c.moveTo(px,top);c.lineTo(px,bottom);c.stroke();
    }
    for(let i=series.length-1;i>=0;i--){
      const s=series[i],ink=color('growth-'+s.kind);
      c.strokeStyle=ink;c.lineWidth=i===0?(compact?2.3:2.8):i===1?1.8:1.35;
      c.setLineDash(s.kind==='below'?[4,4]:[]);c.stroke(paths[i]);c.setLineDash([]);
      const point=selected>=0?history[selected]:i===0?last:s.points.length===1?s.points[0]:null;
      const value=point&&s.values.get(point.date);
      if(Number.isFinite(value)){
        c.beginPath();c.arc(x(point),y(value),i===0?4:3,0,2*Math.PI);
        c.fillStyle=ink;c.fill();c.lineWidth=1.5;c.strokeStyle=color('page');c.stroke();
      }
    }
    tip.hidden=selected<0;
    if(selected>=0){
      const point=history[selected],px=x(point);
      dateLabel.textContent=point.date.replaceAll('-','.');
      for(const s of series)s.readout.textContent=format(s.values.get(point.date));
      tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,px>w/2?px-tip.offsetWidth-12:px+12))+'px';
    }
  }
  function select(index){if(selected!==index){selected=index;draw();}}
  function inspect(e){
    if(!x)return;
    const px=e.clientX-canvas.getBoundingClientRect().left;
    let index=0;
    for(let i=1;i<history.length;i++)if(Math.abs(x(history[i])-px)<Math.abs(x(history[index])-px))index=i;
    select(index);
  }
  canvas.addEventListener('pointermove',inspect);
  canvas.addEventListener('pointerdown',inspect);
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')select(-1);});
  canvas.addEventListener('pointercancel',()=>select(-1));
  canvas.addEventListener('blur',()=>select(-1));
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape')select(-1);
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    const end=history.length-1;
    select(e.key==='ArrowLeft'?(selected<0?end:Math.max(0,selected-1)):Math.min(end,selected+1));
  });
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  return {draw,disconnect:()=>observer.disconnect()};
}
