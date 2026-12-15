import {el,icon} from './weekly.js';

const active=()=>document.documentElement.classList.contains('silver-on');

function navigation(head) {
  const nav=head.querySelector('.routes');
  // The indicator follows the pointer or keyboard, then returns to the active route.
  function point(at) {
    const item=at||nav.querySelector('[aria-current]');
    nav.classList.toggle('marked',!!item);
    if(!item)return;
    nav.style.setProperty('--left',item.offsetLeft+'px');
    nav.style.setProperty('--width',item.offsetWidth+'px');
    nav.style.setProperty('--top',item.offsetTop+item.offsetHeight-2+'px');
  }
  nav.addEventListener('pointerover',e=>point(e.target.closest('a')));
  nav.addEventListener('focusin',e=>point(e.target.closest('a')));
  nav.addEventListener('pointerleave',()=>point());
  nav.addEventListener('focusout',()=>point());
  new ResizeObserver(()=>point()).observe(nav);
  new MutationObserver(()=>point()).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current']});
}

function memberLens(){
  const members=document.querySelector('#members');
  const table=members.querySelector('#member-table');
  const scroll=table.closest('.table-scroll');
  const grid=scroll.closest('.member-grid');
  // Align whole columns after the original date centering, without snapping during a swipe.
  let alignment=0;
  function alignColumns(){
    cancelAnimationFrame(alignment);
    alignment=requestAnimationFrame(()=>{
      if(!active()||!scroll.clientWidth)return;
      const first=table.querySelector('col.content-column:not([hidden])');
      if(!first)return;
      const fixed=[...table.querySelectorAll('col:not(.content-column)')].reduce((sum,c)=>sum+c.getBoundingClientRect().width,0);
      const available=scroll.clientWidth-fixed;
      if(available<80)return;
      const desired=members.dataset.view==='participation'?92:110;
      const count=Math.max(1,Math.round(available/desired));
      const old=first.getBoundingClientRect().width;
      if(!old)return;
      const offset=scroll.scrollLeft/old;
      grid.style.setProperty('--silver-column',available/count+'px');
      const width=first.getBoundingClientRect().width;
      scroll.scrollLeft=Math.round(offset)*width;
    });
  }
  new ResizeObserver(alignColumns).observe(scroll);
  const panel=el('aside',null,'silver-lens');
  const top=el('div'),title=el('b'),label=el('span'),result=el('strong'),date=el('time');
  const close=el('button'),profile=el('button','개인 기록'),actions=el('div');
  profile.append(icon('ArrowUpRight'));
  close.setAttribute('aria-label','닫기');close.append(icon('X'));
  panel.hidden=true;
  panel.id='record-lens';
  panel.setAttribute('role','status');
  top.append(title,date);actions.append(profile,close);
  panel.append(top,label,result,actions);
  document.body.append(panel);
  const valid=cell=>cell?.matches('tbody td:not([hidden])')&&cell.querySelector('.status')&&table.tHead?.rows[0].cells[cell.cellIndex]?.querySelector('.content-date');
  let current=null,pinned=false,tabStop=null,columns=[],pointer=null;
  const list=row=>[...row.cells].filter(valid);
  function clear(){
    if(!current)return;
    current.closest('tr')?.classList.remove('lens-row');
    current.classList.remove('lens-cell');
    current.removeAttribute('aria-describedby');
    columns.forEach(node=>node.classList.remove('lens-col'));
    columns=[];current=null;pinned=false;pointer=null;panel.hidden=true;
  }
  function position(){
    if(!current)return;
    const box=current.getBoundingClientRect();
    const w=panel.offsetWidth,h=panel.offsetHeight;
    let x=box.x+(box.width-w)/2, y=box.bottom+10;
    if(y+h>innerHeight-8)y=box.y-h-10;
    if(pinned&&innerWidth<=700){
      x=(innerWidth-w)/2;
      y=box.top>innerHeight-h-24?12:innerHeight-h-14;
    }
    panel.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+'px';
    panel.style.top=Math.max(8,y)+'px';
  }
  function inspect(cell,pin=false){
    const day=valid(cell);
    if(!active()||!day)return;
    if(cell===current&&pinned===pin)return;
    clear();
    const row=cell.parentElement;
    const header=day.closest('th');
    const status=cell.querySelector('.status');
    current=cell;pinned=pin;
    row.classList.add('lens-row');
    columns=[...table.rows].map(tr=>tr.cells[cell.cellIndex]).filter(Boolean);
    columns.forEach(c=>c.classList.add('lens-col'));
    cell.classList.add('lens-cell');
    title.textContent=row.dataset.memberName;
    date.textContent=[...day.children].map(n=>n.textContent).join(' ');
    label.textContent=header.querySelector('.column-title').textContent;
    result.textContent=status.classList.contains('yes')?'참여':status.classList.contains('no')?'미참여':
      status.classList.contains('pending')?(header.dataset.period==='future'?'예정':'미기록'):status.textContent;
    result.className=status.classList.contains('no')?'negative':status.classList.contains('pending')?'unknown':'';
    panel.classList.toggle('pinned',pin);
    actions.hidden=!pin;
    panel.hidden=false;
    cell.setAttribute('aria-describedby',panel.id);
    position();
  }
  function openRecord(row){
    clear();
    row?.querySelector('.member-name-label')?.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
  }
  profile.onclick=()=>openRecord(current?.parentElement);
  close.onclick=clear;
  table.addEventListener('pointermove',e=>{
    if(!active()||pinned||e.pointerType!=='mouse')return;
    const cell=e.target.closest('td');
    if(valid(cell)){
      inspect(cell);
      pointer={x:e.clientX,y:e.clientY};
    }else clear();
  });
  table.addEventListener('pointerleave',()=>{if(!pinned)clear()});
  table.addEventListener('click',e=>{
    if(!active())return;
    const cell=e.target.closest('td');
    if(cell===current&&pinned){clear();return}
    if(e.pointerType==='touch'&&cell?.matches('.member-name'))openRecord(cell.parentElement);
    else if(valid(cell)){rove(cell);inspect(cell,true)}
    else clear();
  });
  document.addEventListener('pointerdown',e=>{
    if(current&&!panel.contains(e.target)&&!current.contains(e.target))clear();
  },true);
  table.addEventListener('focusin',e=>{if(active()&&valid(e.target))inspect(e.target)});
  table.addEventListener('focusout',()=>{if(!pinned)clear()});
  function rove(cell){
    if(tabStop)tabStop.removeAttribute('tabindex');
    tabStop=cell;
    if(cell)cell.tabIndex=0;
  }
  table.addEventListener('keydown',e=>{
    const cell=e.target;
    if(!active()||!valid(cell))return;
    if(e.key==='Enter'){e.preventDefault();openRecord(cell.parentElement);return}
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const row=cell.parentElement, cells=list(row);
    const next=e.key==='ArrowUp'?row.previousElementSibling?.cells[cell.cellIndex]:
      e.key==='ArrowDown'?row.nextElementSibling?.cells[cell.cellIndex]:
      cells[cells.indexOf(cell)+(e.key==='ArrowLeft'?-1:1)];
    if(!next)return;
    rove(next);next.focus({preventScroll:true});
    next.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    inspect(next);
  });
  function reset(){
    clear();
    if(active())alignColumns();
    else grid.style.removeProperty('--silver-column');
    rove(active()&&table.tBodies[0]?.rows.length?list(table.tBodies[0].rows[0])[0]:null);
  }
  new MutationObserver(reset).observe(table,{childList:true});
  window.addEventListener('guild-theme-change',reset);
  window.addEventListener('hashchange',clear);
  window.addEventListener('resize',clear);
  document.addEventListener('scroll',()=>{
    if(!current)return;
    if(pointer){
      if(!current.contains(document.elementFromPoint(pointer.x,pointer.y)))clear();
      else position();
      return;
    }
    const rect=current.getBoundingClientRect(),bounds=scroll.getBoundingClientRect();
    const start=current.parentElement.querySelector('.member-name').getBoundingClientRect().right;
    const top=table.tHead.querySelector('th:not([hidden])').getBoundingClientRect().bottom;
    if(rect.right<=start||rect.left>=bounds.right||rect.bottom<=Math.max(0,top)||rect.top>=Math.min(innerHeight,bounds.bottom))clear();
    else position();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()});
  reset();
}
export function installInteractions(head){
  navigation(head);
  memberLens();
  const tools=document.querySelector('#tools .calculator-tabs');
  function alignTool(){
    if(!active()||tools.scrollWidth<=tools.clientWidth)return;
    const selected=tools.querySelector('[aria-selected=true]');
    if(!selected)return;
    const bounds=tools.getBoundingClientRect(),item=selected.getBoundingClientRect();
    tools.scrollLeft+=item.left-bounds.left+(item.width-bounds.width)/2;
  }
  new MutationObserver(alignTool).observe(tools,{subtree:true,attributes:true,attributeFilter:['aria-selected']});
  new ResizeObserver(alignTool).observe(tools);
  window.addEventListener('guild-theme-change',alignTool);
}
