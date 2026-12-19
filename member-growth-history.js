import {mountHistoryPlot} from './member-history-plot.js?v=20261219-window';
import {personalParticipationHistory,guildParticipationHistory} from './participation-history.js?v=20261115-siege';
export function growthHistory(data,name=''){
 const nameIndex=data.headers.indexOf('닉네임'),rows=name?data.members.filter(row=>row[nameIndex]===name):data.members;
 return data.headers.flatMap((header,index)=>{const date=data.dates?.[index]?.start;if(header!=='성장도 기록'||!date)return [];const values=rows.map(row=>row[index]).filter(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0);return values.length?[{date,value:values.reduce((n,v)=>n+v,0)/values.length,count:values.length}]:[];}).sort((a,b)=>a.date.localeCompare(b.date));
}
const growthSteps=[100,500,750,1000,2500,5000];
const defaultGrowthStep=750;
export function growthAxis(data,previousMaximum=0,step=defaultGrowthStep,protectedValues=[]){
 const columns=data.headers.flatMap((header,index)=>header==='성장도 기록'?[index]:[]),values=data.members.flatMap(row=>columns.map(index=>row[index])).filter(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0),all=[...values,...protectedValues.filter(value=>Number.isFinite(value)&&value>=0)];
 const minimum=all.length?Math.floor((Math.min(...all)-1000)/100)*100:0,maximum=Math.max(previousMaximum,...all,minimum+step),roundedMaximum=Math.ceil(maximum/step)*step,unique=[...new Set(all)].sort((a,b)=>a-b),breaks=[];
 for(let index=1;index<unique.length;index++)if(unique[index]-unique[index-1]>=10000)breaks.push({from:unique[index-1],to:unique[index]});
 const axis={minimum,maximum:roundedMaximum,step,breaks,breakSize:54};axis.visibleRange=axis.maximum-axis.minimum-breaks.reduce((sum,gap)=>sum+gap.to-gap.from,0);return axis;
}
export function growthAxisY(value,axis,top,bottom){
 const breaks=axis.breaks??[];if(!breaks.length)return bottom-(value-axis.minimum)/(axis.maximum-axis.minimum)*(bottom-top);const available=bottom-top-axis.breakSize*breaks.length,scale=available/(axis.visibleRange??axis.maximum-axis.minimum);let skipped=0,pixels=0;
 for(const gap of breaks){if(value<=gap.from)break;const start=(gap.from-axis.minimum-skipped)*scale+pixels;if(value<gap.to)return bottom-(start+axis.breakSize/2);skipped+=gap.to-gap.from;pixels+=axis.breakSize;}
 return bottom-((value-axis.minimum-skipped)*scale+pixels);
}
export function growthDateOffset(date,firstDate){return (Date.parse(date+'T00:00:00Z')-Date.parse(firstDate+'T00:00:00Z'))/86400000*250/4;}
export function nearestHistoryPoint(points,x){return points.reduce((closest,point)=>!closest||Math.abs(point.x-x)<Math.abs(closest.x-x)?point:closest,null);}
export function levelHistory(data,name=''){
 const nameIndex=data.headers.indexOf('닉네임'),rows=name?data.members.filter(row=>row[nameIndex]===name):data.members;
 return data.headers.flatMap((header,index)=>{
  const date=data.dates?.[index]?.start;if(header!=='성장도 기록'||!date)return [];
  const values=rows.filter(row=>typeof row[index]==='number'&&Number.isFinite(row[index])).map(row=>data.levels?.[date]?.[row[nameIndex]]).filter(Number.isInteger);
  return values.length?[{date,value:values.reduce((n,v)=>n+v,0)/values.length,count:values.length}]:[];
 }).sort((a,b)=>a.date.localeCompare(b.date));
}
export function levelAxis(data,step=1){const values=data.members.flatMap(row=>levelHistory({...data,members:[row]}).map(point=>point.value)),minimum=values.length?Math.min(...values)-1:0,maximum=Math.max(...values,minimum+step);return {minimum,maximum:minimum+Math.ceil((maximum-minimum)/step)*step,step};}
export function overlappingHistoryLines(lines,x,y){
 const distances=lines.map(line=>Math.min(...line.points.map((a,i)=>{const b=line.points[i+1]||a,dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy,t=length?Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length)):0;return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);}))),minimum=Math.min(...distances);
 return minimum<16?lines.filter((line,index)=>Math.abs(distances[index]-minimum)<.0001):[];
}
export function historyEndLabels(lines,top,bottom,x,spacing=12){
 const labels=lines.filter(line=>line.name&&line.points.length).map(line=>({name:line.name,color:line.color,end:line.points.at(-1),x,y:line.points.at(-1).y})).sort((a,b)=>a.y-b.y||a.name.localeCompare(b.name,'ko'));
 for(let i=0;i<labels.length;i++)labels[i].y=Math.max(labels[i].y,top,i?labels[i-1].y+spacing:top);
 for(let i=labels.length-1;i>=0;i--)labels[i].y=Math.min(labels[i].y,bottom,i<labels.length-1?labels[i+1].y-spacing:bottom);
 return labels;
}
export function resetHistoryAxisDOM(root=document){
 for(const frame of root.querySelectorAll('.member-history-frame')){
  const scroll=frame.querySelector('#member-history-scroll');
  if(scroll)frame.replaceWith(scroll);else frame.remove();
 }
 root.querySelectorAll('#member-history-axis').forEach(axis=>axis.remove());
}
if(typeof document!=='undefined'&&document.documentElement.dataset.memberGrowthHistoryInitialized!=='true'){
 document.documentElement.dataset.memberGrowthHistoryInitialized='true';
 const oldMode=document.getElementById('member-history-individual').closest('label'),modes=document.createElement('div');modes.className='member-history-modes';modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label','성장 그래프 보기');
 for(const [value,text] of [['individual','개인'],['guild','길드']]){const label=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');input.type='radio';input.name='member-history-mode';input.value=value;input.id='member-history-'+value;input.checked=value==='individual';caption.textContent=text;label.append(input,caption);modes.append(label);}oldMode.replaceWith(modes);
 const metricModes=document.createElement('div'),modeControls=document.createElement('div');metricModes.className='member-history-modes';metricModes.role='radiogroup';metricModes.setAttribute('aria-label','그래프 지표');modeControls.className='member-history-mode-controls';modes.before(modeControls);modeControls.append(metricModes,modes);
 for(const [value,text] of [['growth','성장도'],['level','Lv'],['participation','참여율']]){const label=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');input.type='radio';input.name='member-history-metric';input.value=value;input.id='member-history-metric-'+value;input.checked=value==='growth';caption.textContent=text;label.append(input,caption);metricModes.append(label);}
 const growthMetric=document.getElementById('member-history-metric-growth'),levelMetric=document.getElementById('member-history-metric-level'),participationMetric=document.getElementById('member-history-metric-participation');
 const scroll=document.getElementById('member-history-scroll'),canvas=document.getElementById('member-history-canvas'),select=document.getElementById('member-growth-person'),status=document.getElementById('member-history-point'),classes=document.getElementById('member-history-class'),bands=document.getElementById('member-history-band'),individual=document.getElementById('member-history-individual');
 resetHistoryAxisDOM(document);
 const frame=document.createElement('div'),axisCanvas=document.createElement('canvas');frame.className='member-history-frame';axisCanvas.id='member-history-axis';axisCanvas.setAttribute('aria-hidden','true');axisCanvas.width=72;axisCanvas.height=300;scroll.before(frame);frame.append(axisCanvas,scroll);
 const guild=document.getElementById('member-history-guild'),tooltip=document.createElement('div');tooltip.id='member-history-tooltip';tooltip.className='member-history-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;document.body.append(tooltip);
 const footer=document.createElement('div'),stepLabel=document.createElement('label'),step=document.createElement('select');footer.className='member-history-footer';step.id='member-history-step';step.setAttribute('aria-label','눈금 간격');step.append(new Option("자동","auto"));for(const value of growthSteps)step.add(new Option(value.toLocaleString('ko-KR'),String(value)));step.value=String(defaultGrowthStep);stepLabel.append('눈금 간격 ',step);status.before(footer);footer.append(status,stepLabel);
 const participationBasis=document.createElement('small');participationBasis.className='member-history-basis';participationBasis.hidden=true;participationBasis.textContent='최근 28일 · 진행 콘텐츠 기준 (일요일 20% + 성물 5%). 길드 집계는 당시 O/X 기록 기준이며 탈퇴자를 포함합니다. 미기록(-)은 불참으로 간주하지 않습니다.';footer.after(participationBasis);
 function hideTooltip(){tooltip.hidden=true;canvas.removeAttribute('aria-describedby');plot.highlight(null);}
 const number=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:0});let source,points=[],scrollEnd=true,lastEnd=0,axis={minimum:0,maximum:500,step:500};
 const levelNumber=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:1}),percent=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});let lastMetric='growth';const savedSteps={growth:String(defaultGrowthStep),level:'1',participation:'10'};
 const metricKey=()=>participationMetric.checked?'participation':levelMetric.checked?'level':'growth';
 const history=data=>participationMetric.checked?(guild.checked?guildParticipationHistory(source,{klass:classes.value,band:bands.value}):personalParticipationHistory(data,source)):levelMetric.checked?levelHistory(data):growthHistory(data),formatValue=value=>participationMetric.checked?percent.format(value)+'%':levelMetric.checked?(guild.checked?'':'Lv. ')+levelNumber.format(value):number.format(value);
 const names=document.getElementById('member-history-names'),open=document.getElementById('member-history-open');let active=-1;
 const clear=document.createElement('button'),clearIcon=document.createElement('i');clear.id='member-history-clear';clear.type='button';clear.hidden=true;clear.title='검색 지우고 전체 현황 보기';clear.setAttribute('aria-label',clear.title);clearIcon.dataset.lucide='x';clearIcon.setAttribute('aria-hidden','true');clear.append(clearIcon);open.before(clear);window.lucide?.createIcons();
 function updateClear(){clear.hidden=!select.value.trim();}
 function suggestions(){if(!source)return [];const index=source.headers.indexOf('닉네임');return GuildNicknameSearch.suggest(window.GuildMemberArchive.all(source).map(row=>row[index]),select.value);}
 function displayName(name){return name+(name&&window.GuildMemberArchive.has(source,name)?' (탈퇴자)':'');}
 function endLabelWidth(series){
   const context=canvas.getContext('2d');context.font='550 12px Pretendard, sans-serif';
   return Math.max(85,...series.map(line=>Math.ceil(context.measureText(displayName(line.name)).width)+36));
 }
 function choose(name){name=[...names.querySelectorAll('[role=option]')].find(option=>option.textContent===name)?.dataset.nickname??name;select.value=name;updateClear();individual.checked=true;scrollEnd=true;draw();select.focus({preventScroll:true});close();}
 function close(){names.hidden=true;select.setAttribute('aria-expanded','false');select.removeAttribute('aria-activedescendant');active=-1;}
 function suggest(){names.replaceChildren();active=-1;select.removeAttribute('aria-activedescendant');for(const [index,name] of suggestions().entries()){const option=document.createElement('button');option.type='button';option.role='option';option.id='growth-option-'+index;option.tabIndex=-1;option.dataset.nickname=name;option.textContent=displayName(name);option.setAttribute('aria-selected',String(select.value===name));names.append(option);}if(!names.children.length){const empty=document.createElement('span');empty.textContent='일치하는 길드원이 없습니다.';names.append(empty);}names.hidden=false;select.setAttribute('aria-expanded','true');}
 GuildNicknameSearch.bindOptions(select,names,{choose,hide:close});
 open.addEventListener('click',()=>{if(names.hidden){select.focus();suggest();}else close();});select.addEventListener('focus',suggest);select.addEventListener('input',()=>{updateClear();if(select.value.trim())individual.checked=true;suggest();});
 clear.addEventListener('click',()=>{select.value='';classes.value='';bands.value='';individual.checked=true;scrollEnd=true;updateClear();draw();select.focus({preventScroll:true});close();});
 select.addEventListener('keydown',event=>{const options=[...names.querySelectorAll('[role=option]')];if(event.key==='Escape'){close();return;}if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(names.hidden)suggest();const available=[...names.querySelectorAll('[role=option]')];if(!available.length)return;active=(active+(event.key==='ArrowDown'?1:-1)+available.length)%available.length;available.forEach((o,i)=>o.setAttribute('aria-selected',String(i===active)));select.setAttribute('aria-activedescendant',available[active].id);available[active].scrollIntoView({block:'nearest'});}else if(event.key==='Enter'&&!names.hidden&&options.length){event.preventDefault();choose(options[Math.max(0,active)].textContent);}});
 const date=value=>value.slice(5).replace('-','/');
 function describe(point){if(participationMetric.checked)return `${date(point.date)} · ${displayName(point.name)||'길드'} ${formatValue(point.value)} · 최근 4주${point.eligible?' · 당일 참여기록 '+point.attended+'/'+point.eligible:''}${point.incomplete?' · 미기록 포함':''}`;return `${date(point.date)} · ${displayName(point.name)||'평균'} ${formatValue(point.value)}${point.name?'':' · '+point.count+'명 기록'}`;}
 function filtered(){const query=select.value.trim().toLowerCase();classes.disabled=bands.disabled=Boolean(query);if(query)individual.checked=true;const nameIndex=source.headers.indexOf('닉네임'),classIndex=source.headers.indexOf('클래스'),available=query?window.GuildMemberArchive.all(source):source.members,exact=available.find(row=>String(row[nameIndex]).toLowerCase()===query),matches=query?new Set(exact?[exact[nameIndex]]:suggestions()):null;return {...source,members:available.filter(row=>{if(query)return matches.has(row[nameIndex]);if(classes.value&&row[classIndex]!==classes.value)return false;if(bands.value){const last=growthHistory({...source,members:[row]}).at(-1);if(!last||Math.floor(last.value/5000)*5000!==Number(bands.value))return false;}return true;})};}
 const plot=mountHistoryPlot({frame,scroll,canvas,axisCanvas,format:formatValue,date,displayName,hideTooltip});
 let nearChart=false,dirty=true,drawnWidth=0,drawnRatio=0;
 function draw(){dirty=true;drawIfNeeded();}
 function drawIfNeeded(){
  if(!source)return;
  if(dirty)document.getElementById('member-history-count').textContent=source.members.length+'명';
  if(!nearChart)return;
  const size=scroll.clientWidth;
  if(!size||(!dirty&&size===drawnWidth&&drawnRatio===devicePixelRatio))return;
  drawnWidth=size;drawnRatio=devicePixelRatio;dirty=false;
  const selected=filtered(),metric=participationMetric.checked?'최근 4주 참여율':levelMetric.checked?'레벨':'성장도';
  participationBasis.hidden=!participationMetric.checked;
  const followEnd=scrollEnd||Math.abs(scroll.scrollLeft-lastEnd)<2;
  points=history(selected);
  document.getElementById('member-history-count').textContent=participationMetric.checked&&guild.checked?
    '당시 집계 '+(points.at(-1)?.count??0)+'명':selected.members.length+'명';
  const nameIndex=source.headers.indexOf('닉네임');
  const series=individual.checked?selected.members.map(row=>({name:row[nameIndex],points:history({...source,members:[row]})})).filter(s=>s.points.length):
    points.length?[{name:'',points}]:[];
  const auto=step.value==='auto';
  const target=Math.max(360,series.length*17);
  if(participationMetric.checked)axis={minimum:0,maximum:100,step:Number(step.value)};
  else if(levelMetric.checked)axis=levelAxis(selected,Number(step.value));
  else{
    const axisSource=auto&&guild.checked?{...selected,members:[]}:selected;
    const compute=n=>growthAxis(axisSource,0,n,points.map(point=>point.value));
    axis=compute(auto?500:Number(step.value));
    if(auto)axis=compute(growthSteps.find(n=>axis.visibleRange/n*19<=target)??5000);
  }
  axis.breaks??=[];axis.breakSize??=0;axis.visibleRange??=axis.maximum-axis.minimum;
  const values=size>=600,top=43,left=32,right=individual.checked&&series.length?endLabelWidth(series)+(values?65:0):40;
  const span=points.length?growthDateOffset(points.at(-1).date,points[0].date):0;
  const scale=Math.min(1,Math.max(.16,(size-left-right)/740));
  const height=Math.ceil(Math.max(395,axis.visibleRange/axis.step*19+92+axis.breaks.length*axis.breakSize,series.length*17+92));
  const width=Math.ceil(Math.max(size,left+span*scale+right)),bottom=height-49,end=width-right;
  const x=d=>span?left+growthDateOffset(d,points[0].date)*(end-left)/span:end;
  const y=v=>growthMetric.checked?growthAxisY(v,axis,top,bottom):bottom-(v-axis.minimum)/(axis.maximum-axis.minimum)*(bottom-top);
  const ticks=points.map(p=>({date:p.date,x:x(p.date)}));
  let last=Infinity;
  for(let i=ticks.length-1;i>=0;i--){
    const t=ticks[i];if(last-t.x<52)continue;
    t.label=date(t.date);last=t.x;
  }
  for(const s of series)s.points=s.points.map(p=>({x:x(p.date),y:y(p.value),point:{...p,name:s.name}}));
  const labels=historyEndLabels(series,top,bottom,end+17,17);
  const meta={axisMinimum:axis.minimum,axisMaximum:axis.maximum,axisStep:axis.step,axisBreaks:JSON.stringify(axis.breaks),
    axisVisibleRange:axis.visibleRange,axisBreakSize:axis.breakSize,metric:metricKey()};
  for(const target of [canvas,axisCanvas])Object.assign(target.dataset,meta);
  canvas.dataset.endLabelCount=labels.length;
  document.querySelector('#member-history-values caption').textContent='날짜별 '+metric;
  document.querySelectorAll('#member-history-values th')[1].textContent=metric;
  hideTooltip();
  status.textContent=points.length?(series.length===1?describe(series[0].points.at(-1).point):''):'';
  plot.render({width,height,end,series,ticks,metric,values,labels,axis,top,bottom,yFor:y},followEnd);
  lastEnd=scroll.scrollWidth-size;scrollEnd=false;
 }
 for(const control of [select,classes,bands,individual,guild,step])control.addEventListener(control===select?'input':'change',()=>{if(control===guild&&guild.checked){select.value='';updateClear();close();}scrollEnd=true;draw();});
 for(const control of [growthMetric,levelMetric,participationMetric])control.addEventListener('change',()=>{
  savedSteps[lastMetric]=step.value;lastMetric=metricKey();
  step.replaceChildren(...(growthMetric.checked?[new Option("자동","auto")]:[]),...(participationMetric.checked?[5,10,20,25]:levelMetric.checked?[1,2,5]:growthSteps).map(value=>new Option(participationMetric.checked?value+'%':number.format(value),String(value))));step.value=savedSteps[lastMetric];scrollEnd=true;draw();
 });
 function showTooltip(event){
  const lines=plot.lines;
  if(!lines.length)return hideTooltip();
  const rect=scroll.getBoundingClientRect(),x=event.clientX-rect.left+scroll.scrollLeft,y=event.clientY-rect.top;
  const named=plot.labelAt(x,y);
  const overlaps=named?[named]:overlappingHistoryLines(lines,x,y);
  const line=overlaps[0];
  if(!line)return hideTooltip();
  plot.highlight(line);
  const closest=nearestHistoryPoint(line.points,x);
  status.textContent=describe(closest.point)+(overlaps.length>1?' · 겹친 '+overlaps.length+'명':'');
  tooltip.textContent=describe(closest.point).replace(date(closest.point.date),closest.point.date);
  if(overlaps.length>1){const groups=new Map();for(const line of overlaps){const point=nearestHistoryPoint(line.points,x).point,key=date(point.date)+' · '+formatValue(point.value);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(displayName(point.name));}tooltip.textContent=[...groups].map(([label,names])=>label+'\n'+names.sort((a,b)=>a.localeCompare(b,'ko')).join(', ')).join('\n');}
  tooltip.hidden=false;canvas.setAttribute('aria-describedby',tooltip.id);const box=tooltip.getBoundingClientRect();tooltip.style.left=Math.max(8,Math.min(event.clientX+14,innerWidth-box.width-8))+'px';tooltip.style.top=Math.max(8,Math.min(innerHeight-box.height-8,event.clientY+14+box.height>innerHeight-8?event.clientY-box.height-14:event.clientY+14))+'px';}
 canvas.addEventListener('pointerenter',showTooltip);canvas.addEventListener('pointermove',showTooltip);
 canvas.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')showTooltip(event)});
 canvas.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch')hideTooltip()});
 canvas.addEventListener('pointercancel',hideTooltip);
 document.addEventListener('pointerdown',event=>{if(!tooltip.hidden&&event.target!==canvas)hideTooltip()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTooltip();});
 new IntersectionObserver(([entry])=>{
  nearChart=entry.isIntersecting;plot.setActive(nearChart);
  if(nearChart)drawIfNeeded();
  else hideTooltip();
 },{rootMargin:'300px 0px'}).observe(frame);
 new ResizeObserver(drawIfNeeded).observe(scroll);
 window.addEventListener('guild-theme-change',draw);
 window.addEventListener('guild-members-data',event=>{if(source===event.detail)return;source=event.detail;const nameIndex=source.headers.indexOf('닉네임');if(select.value&&!window.GuildMemberArchive.all(source).some(row=>row[nameIndex]===select.value)){select.value='';updateClear();}names.replaceChildren();close();const classIndex=source.headers.indexOf('클래스');classes.replaceChildren(new Option('전체',''),...[...new Set(source.members.map(row=>row[classIndex]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko')).map(name=>new Option(name,name)));const values=source.members.map(row=>growthHistory({...source,members:[row]}).at(-1)?.value).filter(Number.isFinite),starts=[...new Set(values.map(v=>Math.floor(v/5000)*5000))].sort((a,b)=>a-b);bands.replaceChildren(new Option('전체',''),...starts.map(start=>new Option(number.format(start)+'~'+number.format(start+4999),String(start))));scrollEnd=true;draw();});
 if(typeof memberData!=='undefined'&&memberData){window.dispatchEvent(new CustomEvent('guild-members-data',{detail:memberData}));}
}
