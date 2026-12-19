import {el,icon} from './weekly.js';
import {recordPanel} from '../admin-records.js?v=20261219';

// Keep the original forms and permission-controlled hidden attributes intact.
export function installAdmin(){
 const admin=document.getElementById('admin'),stats=document.getElementById('admin-statistics');
 const records=recordPanel(admin);
 const groups=[
  ['members','회원 관리','UsersRound','#admin-member-management'],
  ['records','기록 관리','CalendarDays','#admin-records'],
  ['accounts','계정 통계','UserRoundCheck','#admin-member-statistics'],
  ['traffic','방문 통계','ChartColumn','.admin-statistics-toolbar, #admin-statistics-status, #admin-statistics-content > :not(#header-announcements-admin)'],
  ['menus','메뉴 통계','MousePointerClick','.admin-menu-statistics'],
  ['notice','전광판','Megaphone','#header-announcements-admin'],
  ['guest','방명록','NotebookPen','.admin-guestbook'],
  ['feedback','건의','MessageSquareText','.admin-suggestions'],
  ['epic','서사시','Music2','#admin-epic-practice']
 ];
 const nav=el('div',null,'admin-index');
 nav.setAttribute('role','group');nav.setAttribute('aria-label','관리 업무');
 const panels=new Map();
 for(const [id,name,mark,selector] of groups){
   const b=el('button',name);b.type='button';b.prepend(icon(mark));nav.append(b);
   panels.set(id,{b,sections:[...admin.querySelectorAll(selector)]});
   b.onclick=()=>select(id);
 }
 admin.querySelector('.page-heading').after(nav);
 const hint=el('p',null,'admin-hint');hint.setAttribute('role','status');nav.after(hint);
 let selected='members';
 function access(){
   nav.hidden=stats.hidden;
   hint.hidden=true;
   if(stats.hidden){if(selected!=='members')select('members');return}
   if(selected==='notice'&&(document.getElementById('admin-statistics-content').hidden||document.getElementById('header-announcements-admin').hidden)){
     hint.textContent=document.getElementById('admin-statistics-status').textContent||'전광판을 불러오는 중입니다.';
     hint.hidden=false;
   }
 }
 function select(id){
   selected=id;
   records(id==='records');
   for(const [key,{b,sections}] of panels){
     b.setAttribute('aria-pressed',String(key===id));
     sections.forEach(section=>section.classList.toggle('report-inactive',key!==id));
   }
   access();
 }
 select(selected);
 const watcher=new MutationObserver(access);
 for(const item of [stats,document.getElementById('admin-statistics-content'),document.getElementById('header-announcements-admin')])
   watcher.observe(item,{attributes:true,attributeFilter:['hidden']});
 watcher.observe(document.getElementById('admin-statistics-status'),{childList:true});
}
