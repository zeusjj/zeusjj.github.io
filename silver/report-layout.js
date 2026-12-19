import {installInteractions} from './interactions.js';
import {el,icon} from './weekly.js';
import {renderReport} from './report.js';
import {installAdmin} from './report-admin.js';
import {koreaDay} from '../guild-overview-model.js?v=20261219-mon';

const $=selector=>document.querySelector(selector);
const mast=el('guild-mast'),home=el('guild-home');
mast.hidden=home.hidden=true;
$('.workspace').prepend(mast);
$('#weekly').prepend(home);
const head=mast.attachShadow({mode:'open'}),dashboard=home.attachShadow({mode:'open'});
const get=selector=>head.querySelector(selector);
head.innerHTML=`
<header>
 <a class="brand" href="#weekly"><b class="stamp"><i></i><i></i><i></i></b>절대중립</a>
 <nav class="routes" aria-label="주 메뉴">
  <div role="group" aria-label="길드"><span aria-hidden="true">길드</span><div class="guild-links"></div></div>
  <div role="group" aria-label="커뮤니티"><span aria-hidden="true">커뮤니티</span><div class="community-links"></div></div>
 </nav>
 <div class="tools"><slot></slot>
 <button data-button="push-settings-open" aria-label="알림 설정" title="알림 설정"><i data-icon="Bell"></i></button>
 <a class="account"><i data-icon="UserRound"></i></a>
 <button class="more" aria-haspopup="dialog" aria-label="전체 메뉴"><i data-icon="Menu"></i></button>
 </div>
</header>
<div class="issue"><span></span><time></time></div>
<nav class="dock" aria-label="모바일 메뉴"></nav>
<dialog aria-label="전체 메뉴"><div class="menu">
 <div class="title"><h2>전체 메뉴<span>.</span></h2><button class="dismiss" aria-label="닫기"><i data-icon="X"></i></button></div>
 <div class="group"><h3>길드</h3><div class="guild-links"></div></div>
 <div class="group"><h3>커뮤니티</h3><div class="community-links"></div>
 <button data-button="guestbook-open"><i data-icon="NotebookPen"></i>방명록 <small></small></button>
 <a href="#community"><i data-icon="MessagesSquare"></i>디시글 모아보기</a>
 </div>
 <div class="group"><h3>바로가기</h3>
 <button data-button="shortcut-install"><i data-icon="Download"></i>바로가기 등록</button>
 <button data-button="main-menu-share"><i data-icon="Link"></i>현재 메뉴 링크 복사</button>
 <a href="https://zeus.com2us.com/" target="_blank" rel="noopener"><i data-icon="ArrowUpRight"></i>제우스 공홈</a>
 </div>
 <div class="group"><h3>계정</h3><div class="session"></div></div>
</div></dialog>`;
head.querySelectorAll('[data-icon]').forEach(node=>node.replaceWith(icon(node.dataset.icon)));
const menu=get('dialog'),dock=get('.dock'),report=el('div');
dashboard.append(report);
const css=(target,file)=>new Promise((resolve,reject)=>{
 const link=el('link');link.rel='stylesheet';link.href=new URL(file+'.css?v=20261219-groups',import.meta.url);
 link.onload=resolve;link.onerror=reject;target.append(link);
});
export const ready=Promise.all([css(document.head,'responsive'),css(document.head,'report-site'),css(head,'report-nav'),css(dashboard,'report')]);
let enabled=false,installed=false,frame,dispose,source,agenda=false;
const tabs=[['weekly','홈','House'],['agenda','일정','CalendarDays'],['members','참여','UsersRound'],['tools','편의 기능','LayoutGrid'],['menu','전체','Menu']];
for(const [id,name,mark] of tabs){
 const item=el('button');item.dataset.tab=id;item.append(icon(mark),el('span',name));dock.append(item);
}
function current(){
 const route=location.hash.slice(1).split('/')[0];
 return route||$('#site-navigation .active')?.dataset.tab;
}
const signed=()=>Boolean(window.GuildAuth?.user&&window.GuildAuth.expiresAt>Date.now());
function mark(){
 const tab=menu.open?'menu':agenda?'agenda':current()==='rules'&&!signed()?'weekly':current();
 for(const b of dock.children){
   if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
const icons={weekly:'House',notices:'Megaphone',members:'UsersRound',distribution:'Coins',history:'History',rules:'BookOpen',tips:'MessagesSquare',tools:'LayoutGrid',territory:'Gamepad2'};
const communityTabs=new Set(['tips','tools','territory']);
const routeGroups=['guild','community'].map(name=>({
 routes:get('.routes .'+name+'-links'),pages:get('.menu .'+name+'-links')
}));
function sync(){
 const day=koreaDay(),season=window.GuildArcadiaSeasons?.seasonFor(day);
 get('.issue span').textContent='ATHENA Ⅱ　 /　 '+(season?'ARCADIA S.'+String(season.number).padStart(2,'0'):'PRESEASON');
 get('.issue time').textContent=day.replaceAll('-','.')+'　'+['SUN','MON','TUE','WED','THU','FRI','SAT'][new Date(day).getUTCDay()];
 const groups=routeGroups.map(group=>({...group,links:[],items:[]}));
 for(const b of document.querySelectorAll('#site-navigation nav [data-tab]:not([hidden])')){
   const id=b.dataset.tab,label=b.querySelector('span').firstChild.textContent.trim();
   const {routes,pages,links,items}=groups[communityTabs.has(id)?1:0];
   const a=routes.querySelector('[href="#'+id+'"]')||el('a',({weekly:'홈',members:'길드원',history:'길드 히스토리'})[id]||label);
   a.href='#'+id;
   if(id==='weekly')a.textContent=signed()?'홈':'이번 주';
   if(current()===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
   const unread=!!b.querySelector('small:not([hidden])');
   a.classList.toggle('unread',unread);
   const row=pages.querySelector('[href="#'+id+'"]')||el('a',label);
   if(!row.hasAttribute('href')){row.href='#'+id;row.prepend(icon(icons[id]||'FileText'));row.append(icon('ArrowUpRight'))}
   if(current()===id)row.setAttribute('aria-current','page');else row.removeAttribute('aria-current');
   row.classList.toggle('unread',unread);items.push(row);links.push(a);
   dock.querySelector('[data-tab="'+id+'"]')?.classList.toggle('unread',unread);
 }
 for(const {routes,pages,links,items} of groups){
   for(const [host,array] of [[routes,links],[pages,items]])if(host.children.length!==array.length||array.some((a,i)=>a!==host.children[i]))host.replaceChildren(...array);
 }
 const count=$('#visitor-count').textContent;
 get('.menu small').textContent=count==='-'?'':'오늘 '+count+'명';
 mark();
}
function account(){
 const name=$('#header-nickname .member-session-identity strong')?.textContent;
 get('.brand').href=signed()?'#weekly':'#rules';
 const a=get('.account');a.href=name?'#profile':'#login';a.title=name||'로그인';a.setAttribute('aria-label',name?'내 정보':'로그인');
 const session=get('.session'),profile=el('a',name?'내 정보 · '+name:'로그인');
 profile.href=a.href;profile.prepend(icon('UserRound'));session.replaceChildren(profile);
 for(const b of document.querySelectorAll('#header-nickname button:not(.member-login-button)')){
   const item=el('button',b.title);item.prepend(icon(b.title==='로그아웃'?'LogOut':'Settings'));item.onclick=()=>b.click();session.append(item);
 }
 if(window.GuildAuth?.user?.isAdmin&&window.GuildAuth.expiresAt>Date.now()){
   const admin=el('a','관리자');admin.href='#admin';admin.prepend(icon('ShieldCheck'));session.append(admin);
 }
}
function update(){
 if(!enabled)return;
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>{
   sync();
   if(!$('#weekly').hidden&&source&&$('.weekly-dashboard')){
     dispose?.();home.hidden=false;dispose=renderReport(report,source);
     if(agenda)report.querySelector('.inkgrid').scrollIntoView({block:'start'});
   }
 });
}
function showMenu(){sync();account();menu.showModal();menu.scrollTop=0;mark()}
menu.onclose=mark;
menu.onclick=e=>{if(e.target===menu)menu.close()};
head.addEventListener('click',e=>{
 const target=e.target.closest('button,a');
 if(!target)return;
 const tab=target.dataset.tab;
 if(target.matches('.more')||tab==='menu'){showMenu();return}
 if(menu.open)menu.close();
 if(target.dataset.button)document.getElementById(target.dataset.button)?.click();
 if(tab){
   if(tab==='weekly'&&!signed()){agenda=false;location.hash='rules';mark();window.scrollTo(0,0);return}
   agenda=tab==='agenda';
   const hash=agenda?'#weekly':'#'+tab;
   if(location.hash!==hash)location.hash=hash;
   else if(agenda)report.querySelector('.inkgrid')?.scrollIntoView({block:'start'});
   else window.scrollTo(0,0);
   mark();
 }else if(target.matches('a[href="#weekly"]')){agenda=false;mark();window.scrollTo(0,0)}
});
const observer=new MutationObserver(update),menuObserver=new MutationObserver(sync),accountObserver=new MutationObserver(account);
window.addEventListener('guild-members-data',event=>{source=event.detail;update()});
window.addEventListener('hashchange',()=>{
 if(menu.open)menu.close();
 if(current()!=='weekly')agenda=false;
 update();
});
window.addEventListener('guild-auth-change',()=>{if(enabled){account();update()}});
export function show(control){
 enabled=true;source=window.currentMemberSource?.()||source;
 mast.append(control);mast.hidden=false;
 if(!installed){installInteractions(head);installAdmin();installed=true}
 menuObserver.observe($('#site-navigation'),{attributes:true,subtree:true,attributeFilter:['hidden','class'],childList:true});
 observer.observe($('#weekly-content'),{childList:true});
 observer.observe($('#weekly'),{attributes:true,attributeFilter:['hidden']});
 accountObserver.observe($('#header-nickname'),{childList:true,subtree:true});
 account();sync();update();
}
export function hide(){
 enabled=false;agenda=false;cancelAnimationFrame(frame);dispose?.();
 observer.disconnect();menuObserver.disconnect();accountObserver.disconnect();
 if(menu.open)menu.close();
 mast.hidden=home.hidden=true;
}
