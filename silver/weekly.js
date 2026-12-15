import {weightedParticipation,growthSeries,shiftDay,koreaDay} from '../guild-overview-model.js?v=20261122-rejoin-v2';
export function el(tag,text,cls){
  const element=document.createElement(tag);
  if(text!=null)element.textContent=text;
  if(cls)element.className=cls;
  return element;
}
export function icon(name){
  const glyph=window.lucide.createElement(window.lucide.icons[name]||window.lucide.icons.ArrowUpRight);
  glyph.setAttribute('aria-hidden','true');
  return glyph;
}
const short=date=>date.slice(5).replace('-','.');
const number=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'–';
const link=(text,href,cls)=>Object.assign(el('a',text,cls),{href});
function section(root,cls,title,extra){
  const area=el('section',null,cls),head=el('div',null,'heading');
  head.append(el('h2',title));
  if(extra)head.append(extra);
  area.append(head);root.append(area);
  return area;
}
function schedule(root,today){
  const date=el('span',short(today)+' ~ '+short(shiftDay(today,6)),'light');
  date.prepend(icon('CalendarDays'));
  const host=section(root,'events','7일 이내 일정',date);
  const rows=document.querySelectorAll('.weekly-dashboard .home-event');
  if(!rows.length)host.append(el('p','등록된 일정이 없습니다.'));
  for(const row of rows){
    const day=row.querySelector('time'),weekday=day.querySelector('small').textContent;
    const event=el('div',null,'event'),time=el('time',short(day.dateTime),weekday==='일'?'sunday':'');
    time.dateTime=day.dateTime;time.append(el('small',weekday));
    const title=row.querySelector('strong').firstChild.textContent;
    const glyph=el('span',null,'glyph');
    glyph.append(icon(title.includes('항아리')?'Amphora':title.includes('성물')?'ShieldCheck':'Swords'));
    const label=el('strong');
    title.split(' → ').forEach((part,i)=>{if(i)label.append(icon('ArrowRight'));label.append(el('span',part))});
    const when=el('span',row.querySelector('.home-event-time').textContent,'clock');
    const days=(Date.parse(day.dateTime)-Date.parse(today))/86400000;
    const recorded=row.querySelector('.home-event-status').textContent;
    const due=el('span',days?'D-'+days:recorded==='예정'?'오늘':recorded,'due');
    event.title=row.textContent;
    event.append(time,glyph,label,when,due);
    host.append(event);
  }
}
function trend(scores){
  const chart=el('div',null,'chart'),points=el('div',null,'points');
  const values=scores.map(p=>p.score).filter(Number.isFinite);
  if(!values.length)return el('p','참여율을 산정할 기록이 없습니다.');
  const min=Math.min(...values),max=Math.max(...values);
  let line='',area='',previous;
  scores.forEach(({date,score},i)=>{
    const x=6+i*116, y=max===min?44:10+55*(max-score)/(max-min);
    const point=el('span',short(date),'point');
    point.style.left=x/3.6+'%';
    point.style.setProperty('--y',(y*82/88)+'px');
    point.dataset.score=Number.isFinite(score)?number(score)+'%':'미기록';
    point.setAttribute('aria-label',date+' 참여율 '+point.dataset.score);
    point.tabIndex=0;
    points.append(point);
    if(!Number.isFinite(score)){point.classList.add('missing');previous=null;return;}
    if(previous){
      const curve='M'+previous.x+' '+previous.y+' C'+(x-60)+' '+previous.y+' '+(x-58)+' '+y+' '+x+' '+y;
      line+=curve;
      area+=curve+' V88 H'+previous.x+' Z';
    }
    previous={x,y};
  });
  chart.innerHTML='<svg viewBox="0 0 360 88" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path stroke="#414345" stroke-dasharray="3 4" d="M0 12H360 M0 44H360 M0 76H360"/><path fill="url(#fade)" d="'+area+'"/><path stroke="currentColor" stroke-width="2.4" fill="none" vector-effect="non-scaling-stroke" d="'+line+'"/></svg>';
  chart.append(points);return chart;
}
function activity(root,data,today){
  const auth=window.GuildAuth;
  const name=auth?.expiresAt>Date.now()?auth.user?.nickname:null;
  const profile=link(name?'내 기록':'로그인',name?'#profile':'#login','light');
  profile.append(icon('ArrowUpRight'));
  const host=section(root,'activity','내 활동',profile);
  const row=name&&data.members.find(r=>r[data.headers.indexOf('닉네임')]===name);
  if(!row){
    host.append(el('p',name?'현재 연결된 길드 기록이 없습니다.':'로그인 후 내 참여율과 성장 기록을 확인하세요.'));
    return;
  }
  const scores=[-21,-14,-7,0].map(n=>{
    const date=shiftDay(today,n);
    const record=weightedParticipation(data,date).rows.find(r=>r.name===name);
    return {date,score:record?.breakdown.some(p=>p.missing<p.total)?record.score:null};
  });
  const box=el('div',null,'metrics'),stat=el('div',null,'stat');
  const score=scores[3].score,previous=scores[2].score;
  const value=el('strong',number(score));
  if(Number.isFinite(score))value.append(el('em','%'));
  stat.append(el('div','최근 4주 참여율'),value);
  if(Number.isFinite(score)&&Number.isFinite(previous)&&score!==previous){
    const delta=el('span',number(Math.abs(score-previous))+'%p',score<previous?'down':'up');
    delta.title='지난주 같은 요일 대비';
    delta.prepend(icon(score<previous?'TrendingDown':'TrendingUp'));
    stat.append(delta);
  }
  const details=el('div',null,'details'),last=growthSeries(data,row,today).at(-1);
  for(const [label,n] of [['레벨',data.levels?.[last?.date]?.[name]],['성장도',last?.value]]){
    const item=el('span',label);item.append(el('b',number(n)));details.append(item);
  }
  box.append(stat,trend(scores),details);host.append(box);
}
function news(root,selection,scroll){
  const filters=el('div',null,'filters'),host=section(root,'news','최근 소식',filters);
  const list=el('div',null,'posts');
  const message=el('p');
  host.append(list,message);
  function filter(kind){
    filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
    let count=0;
    for(const a of list.children){
      a.hidden=!!kind&&a.dataset.kind!==kind;
      if(!a.hidden)count++;
    }
    message.hidden=count>0;
    message.textContent=document.querySelector('.weekly-dashboard .home-news .overview-note')?.textContent||'최근 7일간 등록된 소식이 없습니다.';
  }
  for(const [kind,title] of [['','전체'],['notices','길드 공지'],['official','공식 소식'],['tips','팁 공유']]){
    const button=el('button',title);button.dataset.kind=kind;
    button.onclick=()=>{filter(kind);list.scrollTop=0};
    filters.append(button);
  }
  for(const source of document.querySelectorAll('.weekly-dashboard .home-news-list a')){
    const [tag,title,time]=source.children;
    const item=source.cloneNode(false);item.className='post';item.dataset.kind=tag.dataset.kind;
    const badge=el('small',tag.textContent);badge.dataset.type=tag.textContent;
    item.append(badge,el('span',title.textContent),el('time',short(time.dateTime)));
    list.append(item);
  }
  filter(selection);list.scrollTop=scroll;
}
export function renderDashboard(root,data){
  const today=koreaDay();
  const selected=root.querySelector('[aria-pressed=true]')?.dataset.kind||'';
  const scroll=root.querySelector('.posts')?.scrollTop||0;
  root.replaceChildren();
  schedule(root,today);activity(root,data,today);news(root,selected,scroll);
  const shortcuts=section(root,'links','바로가기');
  for(const a of document.querySelectorAll('.weekly-dashboard .home-tool-list a')){
    const item=link(a.textContent,a.getAttribute('href'),'tool');
    const svg=a.querySelector('svg');
    if(svg)item.prepend(svg.cloneNode(true));
    item.append(icon('ArrowUpRight'));
    shortcuts.append(item);
  }
  const game=link('땅따먹기','#territory','tool');
  game.prepend(icon('Grid2x2'));game.append(icon('ArrowUpRight'));shortcuts.append(game);
}
