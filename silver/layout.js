import {mountSilk} from './silk.js?v=20261215-motion';
import {installInteractions} from './interactions.js';
import {renderDashboard, icon, el} from './weekly.js';
import {koreaDay} from '../guild-overview-model.js?v=20261122-rejoin-v2';

const $ = selector => document.querySelector(selector);
const mast = document.createElement('guild-mast');
const home = document.createElement('guild-home');
mast.hidden = home.hidden = true;
$('.workspace').prepend(mast);
$('#weekly').prepend(home);
const head = mast.attachShadow({mode:'open'});
const dashboard = home.attachShadow({mode:'open'});
const get = selector => head.querySelector(selector);
head.innerHTML = `
  <div class="top">
    <div class="wrap">
      <button class="mobile" aria-label="메뉴" aria-expanded="false" aria-controls="main-nav"><i data-icon="Menu"></i></button>
      <div class="utility">
        <button data-button="guestbook-open">방명록 <span>Today <b id="visits"></b></span></button>
        <button data-button="shortcut-install"><i data-icon="Download"></i>바로가기 등록</button>
        <a href="https://zeus.com2us.com/" target="_blank" rel="noopener noreferrer">제우스 공홈 <i data-icon="ArrowUpRight"></i></a>
        <a href="#community">디시글 모아보기</a>
      </div>
      <div class="account">
        <button data-button="main-menu-share" title="현재 메뉴 링크 복사" aria-label="현재 메뉴 링크 복사"><i data-icon="Link"></i></button>
        <button data-button="push-settings-open" title="알림 설정" aria-label="알림 설정"><i data-icon="Bell"></i></button>
        <a href="#profile" class="identity" title="내 정보"><img width="25" height="25" src="assets/guild-emblem.png" alt=""><span></span></a>
        <div class="session"></div>
      </div>
      <slot></slot>
    </div>
  </div>
  <nav id="main-nav" aria-label="길드 메뉴">
    <div class="wrap routes"></div><div class="extra"></div>
  </nav>
  <div class="banner">
    <canvas id="silk" aria-hidden="true"></canvas>
    <button type="button" class="spin" title="길드 문장 돌리기" aria-label="길드 문장 돌리기" hidden></button>
    <div class="wrap intro">
      <div class="server"><a class="logo" href="#weekly" aria-label="제우스 오만의 신 홈">ZEUS<small>오만의 신</small></a>
      <div>아테나 2</div><b>/</b><div id="season"></div></div>
      <h1><a href="#weekly">절대중립</a></h1>
      <div class="meta"><a href="#members"><i data-icon="Users"></i>길드원 <strong></strong></a>
      <span><i data-icon="Target"></i><label></label><strong></strong></span></div>
    </div>
  </div>`;
head.querySelectorAll('[data-icon]').forEach(node=>node.replaceWith(icon(node.dataset.icon)));
const loadCSS=(root,file)=>new Promise((resolve,reject)=>{
  const link=el('link');
  link.rel='stylesheet';
  link.href=new URL(file+'?v=20261215-motion',import.meta.url);
  link.onload=resolve;
  link.onerror=()=>reject(new Error('Stylesheet unavailable: '+file));
  root.append(link);
});
export const ready=Promise.all([loadCSS(document.head,'content.css'),loadCSS(head,'home.css'),loadCSS(head,'nav.css'),loadCSS(dashboard,'home.css'),loadCSS(document.head,'responsive.css')]);

let enabled=false, source, mounted=false, frame;
function toggleMenu(open){
  get('nav').classList.toggle('open',open);
  get('.mobile').setAttribute('aria-expanded',String(open));
}
function syncLinks(){
  const links = get('.routes');
  const buttons = [...document.querySelectorAll('#site-navigation nav [data-tab]')].filter(b=>!b.hidden);
  const route = location.hash.slice(1).split('/')[0];
  const current = route || buttons.find(b=>b.classList.contains('active'))?.dataset.tab;
  const items = buttons.map(b=>{
    const id=b.dataset.tab;
    const link = links.querySelector('a[href="#'+id+'"]') || el('a',b.querySelector('span').firstChild.textContent.trim());
    link.href='#'+id;
    if(current===id)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    link.classList.toggle('unread',!!b.querySelector('small:not([hidden])'));
    return link;
  });
  if(items.length!==links.childElementCount||items.some((a,i)=>links.children[i]!==a))links.replaceChildren(...items);
  get('.banner').classList.toggle('compact', $('#weekly').hidden);
  for(const count of head.querySelectorAll('[data-button="guestbook-open"] b')){
    count.textContent=$('#visitor-count').textContent;
    count.parentElement.hidden=count.textContent==='-';
  }
  const today=koreaDay(),season=window.GuildArcadiaSeasons?.seasonFor(today);
  get('#season').textContent=season?'아카디아 시즌 '+season.number:'프리시즌';
  const goal=$('#weekly-growth-goal');
  get('.meta a strong').textContent=source?source.members.length+'명':'–';
  get('.meta span').hidden=!goal;
  if(goal){
    get('.meta label').textContent=goal.firstElementChild.textContent;
    get('.meta span strong').textContent=goal.lastElementChild.textContent.replace('성장도 ','').split(' (~')[0];
    get('.meta span').title=goal.textContent;
  }
}
function syncAccount(){
  const name=$('#header-nickname .member-session-identity strong')?.textContent;
  get('.identity span').textContent=name||'로그인';
  get('.identity').href=name?'#profile':'#login';
  get('.identity').title=name?'내 정보':'로그인';
  const session=get('.session');
  session.replaceChildren();
  for(const button of document.querySelectorAll('#header-nickname button:not(.member-login-button)')){
    const proxy=el('button');
    proxy.title=button.title;
    proxy.setAttribute('aria-label',button.title);
    proxy.classList.toggle('unread',button.classList.contains('password-change-required'));
    proxy.append(icon(button.title==='로그아웃'?'LogOut':button.title==='비밀번호 변경'?'Settings':'ShieldCheck'));
    proxy.onclick=()=>button.click();
    session.append(proxy);
  }
  get('.extra').replaceChildren(...[...get('.utility').children].map(item=>item.cloneNode(true)),...Array.from(session.children,button=>{
    const proxy=el('button',button.title);
    proxy.onclick=()=>button.click();
    return proxy;
  }));
  get('.extra #visits')?.removeAttribute('id');
}
get('.mobile').onclick=()=>toggleMenu(!get('nav').classList.contains('open'));
head.addEventListener('click',e=>{
  const target=e.target.closest('button,a');
  if(!target||target.matches('.mobile'))return;
  toggleMenu(false);
  if(target.dataset.button)document.getElementById(target.dataset.button)?.click();
});
document.addEventListener('keydown',event=>{
  if(enabled&&event.key==='Escape'&&get('nav').classList.contains('open')){
    toggleMenu(false);get('.mobile').focus();
  }
});
document.addEventListener('click',event=>{if(enabled&&!event.composedPath().includes(mast))toggleMenu(false)});
function update(){
  if(!enabled)return;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
    syncLinks();
    if(!$('#weekly').hidden&&source&&$('.weekly-dashboard')){
      const root=dashboard.querySelector('.grid')||el('div');
      if(!root.parentNode){root.className='grid';dashboard.append(root);}
      renderDashboard(root,source);
      home.hidden=false;
    }
  });
}
const observer=new MutationObserver(update);
const menuObserver=new MutationObserver(syncLinks);
const accountObserver=new MutationObserver(syncAccount);
window.addEventListener('guild-members-data',event=>{source=event.detail;update()});
window.addEventListener('hashchange',()=>{toggleMenu(false);update()});
window.addEventListener('guild-auth-change',()=>{if(enabled){syncAccount();update()}});
export function show(control){
  enabled=true;
  source=window.currentMemberSource?.()||source;
  mast.append(control);
  mast.hidden=false;
  if(!mounted){
    mountSilk(get('.banner'));
    installInteractions(head);
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('webgl2',{alpha:false,antialias:true});
    if(context){
      canvas.className='metal';
      canvas.setAttribute('aria-hidden','true');
      get('.banner').prepend(canvas);
      import('./insignia.js').then(({mountInsignia})=>mountInsignia(get('.banner'),get('.spin'),context))
        .then(()=>get('#silk').hidden=true)
        .catch(()=>{canvas.remove();get('.spin').hidden=true});
      canvas.addEventListener('webglcontextlost',()=>get('#silk').hidden=false);
      canvas.addEventListener('webglcontextrestored',()=>get('#silk').hidden=true);
    }
    mounted=true;
  }
  menuObserver.observe($('#site-navigation'),{attributes:true,subtree:true,attributeFilter:['hidden','class'],childList:true});
  observer.observe($('#weekly-content'),{childList:true,subtree:true});
  observer.observe($('#weekly'),{attributes:true,attributeFilter:['hidden']});
  accountObserver.observe($('#header-nickname'),{childList:true});
  syncAccount();syncLinks();update();
}
export function hide(){
  enabled=false;
  cancelAnimationFrame(frame);
  observer.disconnect();menuObserver.disconnect();accountObserver.disconnect();
  toggleMenu(false);
  mast.hidden=home.hidden=true;
}
