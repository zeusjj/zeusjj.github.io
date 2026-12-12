function normalizeProbabilityRoute(){if(/^#probabilities(?:\/|$)/.test(location.hash))history.replaceState(null,'','#tools/probabilities'+location.hash.slice('#probabilities'.length));}
normalizeProbabilityRoute();
const tabs = ['rules', 'november-plan', 'notices', 'members', 'distribution', 'siege-distribution', 'tips', 'tools', 'history', 'territory', 'admin', 'profile', 'weekly', 'community', 'login'];
const novemberPlanPublic=true;
const octoberArchiveDeadline=Date.parse('2026-10-29T00:00:00+09:00');
let octoberArchiveTimer;
function canViewNovemberPlan(){const auth=window.GuildAuth;return novemberPlanPublic||(auth?.user?.username==='케이론'&&auth.user.isAdmin&&auth.expiresAt>Date.now());}
function syncOctoberArchive(){
  clearTimeout(octoberArchiveTimer);
  const archive=document.getElementById('allocation-october');if(!archive)return;
  const remaining=octoberArchiveDeadline-Date.now();archive.hidden=remaining<=0;
  if(archive.hidden)archive.open=false;
  if(remaining>0)octoberArchiveTimer=setTimeout(syncOctoberArchive,Math.min(2147483647,remaining+1));
  updateChapterNavigation();
}
function syncNovemberPlanAccess(){
  document.getElementById('november-plan-menu').hidden=true;
  if(location.hash.split('/')[0]==='#november-plan')switchTab(canViewNovemberPlan()?'november-plan':'rules');
}
window.addEventListener('guild-auth-change',syncNovemberPlanAccess);
window.addEventListener('pageshow',syncOctoberArchive);
document.addEventListener('visibilitychange',syncOctoberArchive);
let tipsLoaded=false;
let tipsRequest=null,pendingTips=null;
let noticesLoaded=false;
let noticesLoading=false;
let noticeLoadSequence=0,noticeLoadController;
const noticeImageBlobs=new Map();
function releaseNoticeImages(){for(const image of noticeImageBlobs.values())URL.revokeObjectURL(image.url);noticeImageBlobs.clear();}
let memberData=null,memberCentered=false;
let publicMemberSource=null,memberArchive=null,joinedMemberArchive=null,memberArchiveSequence=0;
function currentMemberSource(){
  if(!publicMemberSource)return null;
  if(!window.GuildAuth?.user?.isAdmin||!memberArchive)return publicMemberSource;
  if(joinedMemberArchive)return joinedMemberArchive;
  const levels=structuredClone(publicMemberSource.levels??{});
  for(const [day,entries]of Object.entries(memberArchive.levels??{}))levels[day]={...entries,...levels[day]};
  const key=(headers,dates,i)=>JSON.stringify([headers[i],dates?.[i]?.start??null,dates?.[i]?.end??null]);
  const indices=new Map(memberArchive.headers.map((_,i)=>[key(memberArchive.headers,memberArchive.dates,i),i]));
  const archivedMembers=memberArchive.members.map(row=>publicMemberSource.headers.map((_,i)=>row[indices.get(key(publicMemberSource.headers,publicMemberSource.dates,i))]??null));
  return joinedMemberArchive={...publicMemberSource,archivedMembers,levels};
}
async function refreshMemberArchive(){
  const sequence=++memberArchiveSequence;memberArchive=null;joinedMemberArchive=null;
  if(publicMemberSource)renderMembers(currentMemberSource(),document.getElementById('search').value);
  if(!window.GuildAuth?.user?.isAdmin)return;
  try{
    const response=await fetch('https://zeusjj-guild-tips.e049eed7-30f4-430d-991a-7eef07fecebb.chatgpt.site/api/member/departures',{headers:window.GuildAuth.headers(),cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Archive unavailable');const data=await response.json();
    if(!Array.isArray(data.headers)||!Array.isArray(data.dates)||!Array.isArray(data.members)||data.members.length>500||data.members.some(row=>!Array.isArray(row)||row[0]!=='탈퇴'||typeof row[1]!=='string'))throw Error('Invalid archive');
    if(sequence!==memberArchiveSequence||!window.GuildAuth?.user?.isAdmin)return;
    memberArchive=data;if(publicMemberSource)renderMembers(currentMemberSource(),document.getElementById('search').value);
  }catch{if(sequence===memberArchiveSequence)memberArchive=null;}
}
window.addEventListener('guild-auth-change',refreshMemberArchive);
let memberSort=null;
let memberDateTimer;
let calculateParticipation;
const participationModel=import('./guild-overview-model.js?v=20261115-siege').then(model=>{calculateParticipation=model.weightedParticipation;}).catch(error=>{console.error('Participation model unavailable:',error);});
const refreshIcons=()=>window.lucide?.createIcons({attrs:{'aria-hidden':'true','stroke-width':1.7}});
function updateChapterNavigation(){
  let current='guild-operations';
  for(const id of ['guild-operations','guild-allocation']){const section=document.getElementById(id);if(!section||section.closest('[hidden]'))continue;const rect=section.getBoundingClientRect();if(rect.top<170)current=id;}
  document.querySelectorAll('[data-scroll]').forEach(button=>{const active=button.dataset.scroll===current;button.classList.toggle('active',active);button.setAttribute('aria-current',active?'location':'false');});
}
window.addEventListener('scroll',updateChapterNavigation,{passive:true});
function switchTab(route) {
  let tab=route.split('/')[0];
  if (!tabs.includes(tab) || tab === 'alarms') tab = distributionSignedIn()?'weekly':'rules';
  const memberReturn=location.hash.match(/^#login\/(distribution|siege-distribution(?:\/(?:second|third))?|history|territory)$/)?.[1];
  if(memberReturn&&distributionSignedIn()){route=memberReturn;tab=route.split('/')[0];history.replaceState(null,'','#'+route);}
  if(['history','territory'].includes(tab)&&!distributionSignedIn()){
    route='login/'+tab;
    tab='login';
    history.replaceState(null,'','#'+route);
  }
  if(tab==='siege-distribution'){
    route=/^siege-distribution\/(?:second|third)$/.test(route)?route:'siege-distribution/second';
    const target=distributionSignedIn()?'#'+route:'#login/'+route;
    if(location.hash!==target)history.replaceState(null,'',target);
    if(!distributionSignedIn())tab='login';
  }else if(tab==='distribution'&&!distributionSignedIn()){history.replaceState(null,'','#login/distribution');tab='login';}
  if(tab==='november-plan'&&!canViewNovemberPlan())tab='rules';
  for (const id of tabs) document.getElementById(id).hidden = id !== tab;
  for (const button of document.querySelectorAll('[data-tab]')) {
    const active = button.dataset.tab === tab || (tab==='admin' && button.dataset.tab==='notices');
    button.classList.toggle('active', active);
    button.setAttribute('aria-current', active ? 'page' : 'false');
  }
  const label=tab==='login'?'로그인':tab==='admin'?'관리자':tab==='siege-distribution'?`공성전 ${route.endsWith('/third')?'3':'2'}등 분배표`:document.querySelector(`[data-tab="${tab}"] span`).firstChild.textContent.trim();
  document.getElementById('current-view').textContent=label;
  document.title=`${label} | 절대중립`;
  window.scrollTo({top:0,behavior:'instant'});
  updateChapterNavigation();
  if(tab==='tips' && !tipsLoaded) loadTips();
  else if(tab==='tips')openSharedTip();
  if(tab==='notices' && !noticesLoaded) loadNotices();
  else if(tab==='notices')openSharedNotice();
  if(tab==='members')requestAnimationFrame(centerMemberToday);
  if(tab==='history')window.dispatchEvent(new Event('guild-history-open'));
  if(tab==='territory')window.dispatchEvent(new Event('guild-territory-open'));
  if(tab==='admin')window.dispatchEvent(new Event('guild-admin-open'));
  if(tab==='siege-distribution')window.dispatchEvent(new Event('guild-siege-distribution-open'));
  if(tab==='distribution')window.dispatchEvent(new Event('guild-distribution-open'));
  document.querySelectorAll(`#${tab} .board-entry[open]`).forEach(entry=>entry.dispatchEvent(new Event('guild-view')));
}
document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {location.hash = button.dataset.tab;}));
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.getElementById('main-content').focus();});
document.querySelectorAll('[data-scroll]').forEach(button=>button.addEventListener('click',()=>{const target=document.getElementById(button.dataset.scroll),archive=target?.closest('details');if(target?.closest('[hidden]'))return;if(archive)archive.open=true;target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}));
window.addEventListener('hashchange', () => {normalizeProbabilityRoute();switchTab(location.hash.slice(1));});
function distributionSignedIn(){return !!window.GuildAuth?.user&&window.GuildAuth.expiresAt>Date.now();}
function syncDistributionMenu(){document.querySelector('[data-tab="distribution"]').hidden=!distributionSignedIn();}
syncDistributionMenu();
window.addEventListener('guild-auth-change',()=>{
  syncDistributionMenu();
  if(!location.hash)switchTab('');
  renderDistribution(publicMemberSource?.distribution??[]);
  if(['#history','#territory'].includes(location.hash.split('/')[0])&&!distributionSignedIn())switchTab(location.hash.slice(1));
  if(['#distribution','#siege-distribution'].includes(location.hash.split('/')[0])||/^#login\/(distribution|siege-distribution(?:\/(?:second|third))?|history|territory)$/.test(location.hash))switchTab(location.hash.slice(1));
});
const element = (tag, text, className) => {const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
function renderRules(text) {
  const target=document.getElementById('rule-content');
  const modified=document.getElementById('rules-modified-date'),lastModified=text.match(/마지막 수정일:\s*(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  modified.hidden=!lastModified;
  if(lastModified){modified.textContent=lastModified[2].padStart(2,'0')+'.'+lastModified[3].padStart(2,'0')+' 수정';modified.title=lastModified[1]+'년 '+lastModified[2]+'월 '+lastModified[3]+'일 마지막 수정';}
  target.replaceChildren();
  const sections=new Map();
  function bodyContent(text, parent) {
    const lines=text.replace(/\r/g,'').split('\n');
    let list=null,lastItem=null,nestedList=null;
    for(let i=0;i<lines.length;i++) {
      const indented=/^\s+-/.test(lines[i]);
      let line=lines[i].trim();
      if(!line) {list=null;lastItem=null;nestedList=null;continue;}
      while(i+1<lines.length && lines[i+1].trim() && !/^\s*(?:[-▶※]|[ABC]\.\s)/.test(lines[i+1])) line+=' '+lines[++i].trim();
      if(line.startsWith('-')) {
        if(!list){list=element('ul');parent.append(list);}
        const item=element('li',line.replace(/^-\s*/,''));
        if(indented && lastItem){if(!nestedList){nestedList=element('ul');lastItem.append(nestedList);}nestedList.append(item);}
        else {list.append(item);lastItem=item;nestedList=null;}
      } else {
        list=null;lastItem=null;nestedList=null;
        parent.append(element(line.startsWith('▶')?'h3':'p',line.replace(/^▶\s*/,''),line.startsWith('※')?'policy-note':undefined));
      }
    }
  }
  const layouts={'길드 운영 방향성':'direction','시간':'schedule','인터':'relations','길드원 활동 기준':'growth','분배 기조':'principles','분배 시스템':'system','1. 분배 아이템 유형':'types','2. 공통 분배 및 입찰 조건':'conditions','3. 최소 입찰가':'prices','4. 클래스 전용 아이템 분배':'class-items','5. 방어구,장신구 분배':'armor','6. 방어구,장신구 분배 로테이션':'rotation','입찰 규칙':'bidding','분배 시간':'timing','경매 시작가':'auction-start','분배 관련 안내':'updates'};
  for(const section of text.split(/\r?\n(?=\[)/)) {
    const match=section.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
    if(!match) continue;
    const kind=match[1]==='성장 목표'?'target':match[1]==='단톡방'?'chat':layouts[match[1]] || 'updates';
    if(kind==='system')continue;
    const wrapper=element('section',undefined,'policy-section policy-'+kind);
    wrapper.append(element('h2',match[1].replace(/^\d+\.\s*/,'')));
    const body=element('div',undefined,'policy-body');
    const content=match[2].trim();
    if(kind==='chat') {
      for(const text of content.split(/\r?\n/).filter(line=>line.trim())){
        const linkMatch=text.match(/^(.*?)\s*(https:\/\/open\.kakao\.com\/o\/[A-Za-z0-9]+)\s*$/);
        if(linkMatch){const line=element('p'),link=element('a',linkMatch[2]);link.href=linkMatch[2];link.target='_blank';link.rel='noopener noreferrer';line.append(document.createTextNode(linkMatch[1]+' '),link);body.append(line);}
        else bodyContent(text,body);
      }
    } else if(kind==='target') {
      const match=content.match(/^(.*?)\s*(\([^)]*\))$/);
      if(match){const line=element('p');line.append(document.createTextNode(match[1]+' '),element('small',match[2]));body.append(line);}
      else bodyContent(content,body);
    } else if(kind==='schedule') {
      wrapper.firstElementChild.textContent='콘텐츠 시간';
      const blocks=content.split(/\r?\n(?=성물 방어전\s*$|항아리\s*$|[월화수목금토일]요일\s*$)/m);
      const weekend=element('div',undefined,'content-schedule-group');
      weekend.append(element('h3','주말 콘텐츠'));
      const schedule=blocks[0].match(/^-\s*(\S+)\s+(\d+:\d+)/m);
      if(schedule){const time=element('div',undefined,'content-schedule-time');time.append(element('span',schedule[1]),element('strong',schedule[2]));weekend.append(time);}
      bodyContent(blocks[0].replace(/^-\s*\S+\s+\d+:\d+\s*$/m,''),weekend);
      body.append(weekend);
      if(blocks.length>1){
        const weekday=element('div',undefined,'content-schedule-group');weekday.append(element('h3','평일 콘텐츠'));
        for(const block of blocks.slice(1)){
          const [title,...lines]=block.trim().split(/\r?\n/),activity=element('div',undefined,'content-schedule-activity'),times=element('dl',undefined,'content-schedule-times');
          activity.append(element('h4',title));
          if (/^[월화수목금토일]요일$/.test(title)) {
            bodyContent(lines.join('\n'), activity);
            weekday.append(activity);
            continue;
          }
          for(const line of lines){
            if(!line.trim())continue;
            const match=line.match(/^-\s*(메인|서브):\s*(\S+)\s+(\d+:\d+(?:\s*~\s*\d+:\d+)?)(.*)$/);
            if(match){
              if(title==='성물 방어전'&&match[1]==='서브')continue;
              const row=element('div'),value=element('dd'),time=element('div',undefined,'content-schedule-time');
              time.append(element('span',match[2]),element('strong',match[3]));value.append(time);
              const detail=match[4].replace(/^[\s,]+/,'');if(detail)value.append(element('p',detail,'content-schedule-note'));
              row.append(value);times.append(row);
            }else activity.append(element('p',line.replace(/^-\s*/,''),'content-schedule-note'));
          }
          activity.insertBefore(times,activity.children[1]??null);weekday.append(activity);
        }
        body.append(weekday);
      }
    } else if(kind==='types') {
      for(const group of content.split('▶').filter(part=>part.trim())) {
        const parts=group.trim().split(/\s+-\s+/);body.append(element('h3',parts.shift()));
        const chips=element('ul',undefined,'item-chips');for(const part of parts)chips.append(element('li',part));body.append(chips);
      }
    } else if(kind==='armor') {
      const chunks=content.split(/\n(?=[ABC]\. )/);
      bodyContent(chunks.shift(),body);
      const steps=element('div',undefined,'armor-steps');
      for(const chunk of chunks){
        const split=chunk.indexOf('\n');const step=element('section',undefined,'armor-step');
        const heading=chunk.slice(0,split);step.append(element('span',heading[0],'allocation-letter'),element('h3',heading.slice(3)));
        const facts=element('dl',undefined,'allocation-facts');
        for(const fact of chunk.slice(split+1).split('▶').filter(value=>value.trim())){
          const divider=fact.indexOf(' - ');if(divider<0)continue;
          const row=element('div');row.append(element('dt',fact.slice(0,divider).trim()),element('dd',fact.slice(divider+3).replace(/\s+/g,' ').trim()));facts.append(row);
        }
        step.append(facts);steps.append(step);
      }
      body.append(steps);
    } else if(kind==='prices') {
      const explanation=element('div',undefined,'price-explanation');
      const rates=element('dl',undefined,'price-rates');
      const remaining=[];
      for(const line of content.split(/\r?\n/)) {
        const rate=line.match(/^\s*-\s*(스킬북|T5):\s*([\d,]+)\s*$/);
        if(rate){const item=element('div');item.append(element('dt',rate[1]),element('dd',rate[2]));rates.append(item);}
        else remaining.push(line);
      }
      bodyContent(remaining.join('\n'),explanation);
      body.append(explanation,rates);
    } else if(kind==='conditions') {
      const chunks=content.split(/(?=▶)/);
      const columns=element('div',undefined,'condition-columns');
      for(const chunk of chunks){if(!chunk.trim())continue;const column=element('div');bodyContent(chunk,column);columns.append(column);}
      body.append(columns);
    } else if(kind==='class-items') {
      const chunks=content.split(/\n/).map(line=>line.trim()).filter(Boolean);
      const priorities=element('ol',undefined,'priority-list');
      let method='';
      for(const line of chunks){if(/^\d순위/.test(line))priorities.append(element('li',line.replace(/^\d순위\s*-\s*/,'')));else if(line.startsWith('▶ 입찰 방식'))method=line;else bodyContent(line,body);}
      body.append(priorities);bodyContent(method,body);
    } else bodyContent(content,body);
    wrapper.append(body);
    window.GuildSectionEditor?.decorate(wrapper,match[1]);
    sections.set(kind,wrapper);
  }
  const group=(className,kinds)=>{const node=element('div',undefined,className);for(const kind of kinds){const section=sections.get(kind);if(section){node.append(section);sections.delete(kind);}}return node;};
  const overview=element('div',undefined,'operations-layout');overview.id='guild-operations';
  const operationCopy=group('operation-copy',['direction','growth','relations','chat']);
  const additional=window.GuildSectionEditor?.getAdditionalSections?.()??{visible:[],nextIndex:1};
  const renderAdditional=(entry,reserve=false)=>{
    const section=element('section',undefined,'policy-section policy-extra-section');section.dataset.extraSection='true';
    section.append(element('h2',reserve?'예비 섹션':entry.title));const body=element('div',undefined,'policy-body');
    if(!reserve)bodyContent(entry.body,body);section.append(body);
    window.GuildSectionEditor?.decorateStandalone(section,entry.key,entry.body,entry.title);
    if(reserve&&!section.querySelector('.section-edit-trigger'))section.hidden=true;
    operationCopy.append(section);
  };
  for(const entry of additional.visible)renderAdditional(entry);
  if(additional.nextIndex<=50)renderAdditional({key:`운영 추가 섹션 ${additional.nextIndex}`,title:'예비 섹션',body:''},true);
  overview.append(operationCopy,group('schedule-rail',['target','schedule','timing','auction-start']));target.append(overview);
  const chapter=(id,title,icon)=>{const node=element('section',undefined,'policy-chapter');node.id=id;const heading=element('div',undefined,'chapter-heading');const symbol=element('i');symbol.dataset.lucide=icon;heading.append(symbol,element('h2',title));node.append(heading);return node;};
  const distribution=chapter('guild-distribution','분배 기준','scale');
  distribution.append(group('distribution-intro',['principles']),group('eligibility-layout',['types','conditions']),group('price-band',['prices']));
  const allocation=chapter('guild-allocation','길드레이드 아이템 분배','swords');
  const archive=element('details',undefined,'allocation-archive');archive.id='allocation-october';
  const archiveTitle=element('summary'),archiveIcon=element('i');archiveIcon.dataset.lucide='chevron-right';
  archiveTitle.append(archiveIcon,element('span','10월 분배규칙 보기'));
  archive.append(archiveTitle,distribution,group('allocation-layout',['class-items','armor']),group('allocation-notes',['rotation','bidding','updates']));
  const cards=element('div');cards.id='raid-distribution-cards';
  allocation.append(cards,archive);target.append(allocation);
  syncOctoberArchive();window.GuildDistributionCards.mount(cards);
  for(const section of sections.values())target.append(section);
  updateChapterNavigation();
  refreshIcons();
}
const noticesApi='https://zeusjj-guild-tips.e049eed7-30f4-430d-991a-7eef07fecebb.chatgpt.site/api/notices';
const noticeLogin=document.getElementById('notice-login'),noticeForm=document.getElementById('notice-form');
const noticeVisibility=document.createElement('label'),noticeVisibilityToggle=document.createElement('input');noticeVisibility.className='full-field notice-visibility-toggle';noticeVisibilityToggle.type='checkbox';noticeVisibilityToggle.name='members_only';noticeVisibilityToggle.setAttribute('role','switch');noticeVisibility.append(noticeVisibilityToggle,document.createTextNode('로그인한 사람만 공개'));noticeForm.querySelector('.form-fields').prepend(noticeVisibility);
let noticeToken='',noticeExpiry=0,noticeRecords=[],editingNotice=null,noticePage=1,menuTips=[];
const noticePageSize=7;
function recentBoardUpdate(value){const age=Date.now()-new Date(value).getTime();return age>=0 && age<86400000;}
function refreshMenuNew(){document.getElementById('notice-menu-new').hidden=!noticeRecords.some(record=>recentBoardUpdate(record.created_at));document.getElementById('member-menu-new').hidden=!recentBoardUpdate(memberData?.membersUpdatedAt);document.getElementById('tip-menu-new').hidden=!menuTips.some(record=>recentBoardUpdate(record.created_at));document.getElementById('distribution-menu-new').hidden=!recentBoardUpdate(memberData?.distributionUpdatedAt);}
function clearSharedNotice(){if(location.hash.startsWith('#notices/'))history.replaceState(null,'','#notices');}
function renderNoticePagination(count){
  const nav=document.getElementById('notice-pagination'),pages=Math.max(1,Math.ceil(count/noticePageSize));nav.replaceChildren();nav.hidden=pages<=1;
  if(nav.hidden)return;
  const change=page=>{
    const left=window.scrollX,top=window.scrollY;
    noticePage=page;clearSharedNotice();renderNotices(noticeRecords);
    requestAnimationFrame(()=>{
      document.querySelector('#notice-pagination [aria-current=page]')?.focus({preventScroll:true});
      window.scrollTo({left,top,behavior:'instant'});
    });
  };
  const arrow=(icon,label,page,disabled)=>{const button=element('button',undefined,'icon-button');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.disabled=disabled;const glyph=element('i');glyph.dataset.lucide=icon;button.append(glyph);button.addEventListener('click',()=>change(page));nav.append(button);};
  arrow('chevron-left','이전 공지 페이지',noticePage-1,noticePage===1);
  const numbers=[...new Set([1,...Array.from({length:5},(_,i)=>noticePage+i-2).filter(p=>p>0&&p<=pages),pages])].sort((a,b)=>a-b);
  for(const [index,page] of numbers.entries()){if(index && page>numbers[index-1]+1)nav.append(element('span','…','pagination-gap'));const button=element('button',String(page),'notice-page');button.type='button';button.setAttribute('aria-label',`공지 ${page}페이지`);if(page===noticePage)button.setAttribute('aria-current','page');button.addEventListener('click',()=>change(page));nav.append(button);}
  arrow('chevron-right','다음 공지 페이지',noticePage+1,noticePage===pages);
}
let noticeSaving=false;
const noticeImageEndpoint=(postId,imageId)=>noticesApi+'/'+encodeURIComponent(postId)+'/images/'+encodeURIComponent(imageId);
const noticeImageUrl=(postId,imageId)=>noticeRecords.find(record=>record.id===postId)?.members_only?(noticeImageBlobs.get(postId+':'+imageId)?.data||'about:blank'):noticeImageEndpoint(postId,imageId);
const noticeImageLinkUrl=(postId,imageId)=>noticeImageBlobs.get(postId+':'+imageId)?.url||noticeImageUrl(postId,imageId);
async function encodeNoticeImage(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('PNG, JPG, WebP 사진을 첨부해주세요.');
  if(file.size>20971520)throw new Error('원본 사진은 20MB 이하여야 합니다.');
  const bitmap=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas'),scale=Math.min(1,3200/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [.92,.8,.65]){
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
      if(blob && blob.size<=2097152){const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(new Error('사진을 읽지 못했습니다.'));reader.readAsDataURL(blob);});return {mime:blob.type,data};}
    }throw new Error('사진 용량이 큽니다. 더 작은 사진을 첨부해주세요.');
  }finally{bitmap.close();}
}
noticeForm.querySelector('.notice-attachments').remove();
const noticeRich=GuildRich.editor(noticeForm,{status:document.getElementById('notice-form-status'),url:image=>noticeImageUrl(editingNotice,image.id),encode:encodeNoticeImage});
function noticeAdmin(){return !!window.GuildAuth?.user?.isAdmin && !!noticeToken && Date.now()<noticeExpiry;}
function syncMemberAdministrator(){
  const auth=window.GuildAuth,administrator=auth?.user?.isAdmin;
  noticeToken=administrator?(auth.headers().Authorization||'').replace(/^Bearer /,''):'';noticeExpiry=administrator?auth.expiresAt:0;
  if(!administrator)closeNoticeForms(true);
  releaseNoticeImages();renderNotices(noticeRecords.filter(record=>!record.members_only));noticesLoaded=false;loadNotices();
  syncNovemberPlanAccess();
}
window.addEventListener('guild-auth-change',syncMemberAdministrator);
function showNoticeEditor(record=null){
  editingNotice=record?.id || null;noticeForm.reset();noticeForm.elements.title.value=record?.title || '';noticeForm.elements.content.value=record?.content || '';noticeForm.elements.category.value=record?.category || '공지';
  noticeForm.elements.members_only.checked=!!record?.members_only;
  noticeRich.reset(record?.content || '',record?.images || []);
  document.getElementById('notice-form-heading').textContent=record?'공지 수정':'새 공지';noticeForm.querySelector('[type="submit"]').textContent=record?'저장':'등록';
  document.getElementById('notice-form-status').textContent='';noticeLogin.hidden=true;noticeForm.hidden=false;document.getElementById('new-notice').setAttribute('aria-expanded','true');noticeForm.elements.title.focus();
}
function closeNoticeForms(force=false){if(noticeSaving&&force!==true)return;noticeForm.reset();editingNotice=null;noticeRich.reset();noticeForm.hidden=true;noticeLogin.hidden=true;noticeLogin.reset();document.getElementById('new-notice').setAttribute('aria-expanded','false');}
const boardViews=new Map(),viewRequests=new Map(),boardViewClaims=new Set();
window.guildRecordPostView=async(board,id)=>{
  const visitorId=await window.guildVisitorIdentity(),nickname=window.GuildNickname?.get()||'익명';
  const response=await fetch((board==='tips'?tipsApi:noticesApi)+'/'+encodeURIComponent(id)+'/view',{method:'POST',headers:{'Content-Type':'application/json',...window.GuildAuth?.headers()},body:JSON.stringify({visitorId,nickname}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('View unavailable');const data=await response.json();if(!Number.isSafeInteger(data.views)||data.views<0)throw new Error('Invalid view count');return data;
};
function bindBoardViews(entry,summary,record,board){
  const key='guild-post-view-v1:'+board+':'+record.id;
  const sharedKey='guild-post-view-v2:'+board+':'+record.id;
  let stored;try{stored=Number(sessionStorage.getItem(key));}catch{}
  if(stored>0)boardViews.set(key,stored);
  const badge=element('span',undefined,'entry-views'),icon=element('i'),number=element('span');icon.dataset.lucide='eye';badge.append(icon,number);summary.append(badge);
  const display=()=>{const views=Math.max(Number(record.views)||0,boardViews.get(key)||0);number.textContent=views.toLocaleString('ko-KR');badge.setAttribute('aria-label',`조회수 ${views}`);badge.title='조회수';};display();
  const track=async()=>{
    if(!entry.open || entry.closest('section')?.hidden)return;
    const claim=key+':'+(window.GuildNickname?.get()||'익명');
    if(boardViewClaims.has(claim)){display();return;}
    if(!viewRequests.has(key)){
      const register=async()=>{
        const data=await window.guildRecordPostView(board,record.id);
        if(!Number.isSafeInteger(data.views) || data.views<1)throw new Error('Invalid view count');
        boardViews.set(key,data.views);try{sessionStorage.setItem(key,String(data.views));}catch{}
        boardViewClaims.add(claim);
        try{localStorage.setItem(sharedKey,JSON.stringify({views:data.views,viewedAt:Date.now()}));}catch{}
      };
      // Serialize registrations across tabs before checking the shared cooldown.
      const request=navigator.locks?.request?navigator.locks.request(sharedKey,register):register();viewRequests.set(key,request);
    }
    const request=viewRequests.get(key);
    try{await request;display();}catch{}finally{if(viewRequests.get(key)===request)viewRequests.delete(key);}
  };
  entry.addEventListener('toggle',track);entry.addEventListener('guild-view',track);
}
function renderNotices(records){
  records=records.filter(record=>!record.members_only||window.GuildAuth?.user);noticeRecords=records;const target=document.getElementById('notices-list');target.replaceChildren();
  const filter=document.getElementById('notice-filter').value;
  const visible=records.filter(record=>filter==='all' || (record.category || '공지')===filter);
  noticePage=Math.max(1,Math.min(noticePage,Math.max(1,Math.ceil(visible.length/noticePageSize))));
  document.getElementById('notice-count').textContent=filter==='all'?`전체 ${records.length}건`:`${filter} ${visible.length}건 / 전체 ${records.length}건`;document.getElementById('notices-status').textContent=visible.length?'':records.length?'해당 태그의 글이 없습니다.':'등록된 공지가 없습니다.';
  document.getElementById('notice-logout').hidden=!noticeAdmin();
  document.getElementById('new-notice').hidden=!noticeAdmin();
  for(const record of visible.slice((noticePage-1)*noticePageSize,noticePage*noticePageSize)){
    const entry=element('details',undefined,'board-entry'),summary=element('summary');entry.dataset.noticeId=record.id;
    const date=new Date(record.created_at),time=element('time',date.toLocaleString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}));time.dateTime=date.toISOString();
    const category=record.category || '공지',categoryClass={'공지':'announcement','운영':'operations','한마디':'chat','안내':'guide'}[category] || 'announcement';
    const title=element('span',undefined,'entry-title');title.append(element('span',record.title,'notice-title-text'));
    if(record.members_only){const memberBadge=element('span','로그인 전용','notice-member-badge');title.append(memberBadge);}
    const age=Date.now()-date.getTime();if(age>=0 && age<86400000){const badge=element('span','New','notice-new');badge.title='작성 후 24시간 이내';title.append(badge);}
    const icon=element('i',undefined,'disclosure-icon');icon.dataset.lucide='chevron-down';summary.append(element('span',category,'notice-tag notice-tag-'+categoryClass),title,time);bindBoardViews(entry,summary,record,'notices');summary.append(icon);
    const share=element('button',undefined,'icon-button notice-share');share.type='button';share.title='링크 복사';share.setAttribute('aria-label','공지 링크 복사');const shareIcon=element('i');shareIcon.dataset.lucide='link';share.append(shareIcon);share.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();copyTipLink(record.id,share,'notices');});summary.append(share);
    const body=element('div',undefined,'entry-body'),rich=GuildRich.render(body,record.content,record.images || [],image=>noticeImageUrl(record.id,image.id));if(!rich)body.append(element('p',record.content,'notice-content'));
    for(const [index,image] of (rich?[]:record.images || []).entries()){
      const link=element('a',undefined,'notice-photo');link.href=noticeImageLinkUrl(record.id,image.id);link.target='_blank';link.rel='noopener noreferrer';const photo=element('img');photo.src=noticeImageUrl(record.id,image.id);photo.alt=`공지 첨부 사진 ${index+1}`;photo.loading='lazy';photo.decoding='async';link.append(photo);body.append(link);
    }
    if(noticeAdmin()){
      const actions=element('div',undefined,'notice-actions');
      const edit=element('button','수정','secondary-button');edit.type='button';edit.addEventListener('click',()=>showNoticeEditor(record));
      const remove=element('button','삭제','secondary-button');remove.type='button';remove.addEventListener('click',async()=>{
        if(!confirm('이 공지를 삭제할까요?'))return;remove.disabled=true;
        try{await noticeWrite('/'+record.id,'DELETE');await loadNotices();}catch(error){document.getElementById('notices-status').textContent=error.message;}finally{remove.disabled=false;}
      });actions.append(edit,remove);body.append(actions);
    }
    entry.append(summary,body);target.append(entry);
  }renderNoticePagination(visible.length);refreshMenuNew();refreshIcons();window.dispatchEvent(new Event('guild-admin-auth'));openSharedNotice();
}
function openSharedNotice(){let id;try{id=location.hash.startsWith('#notices/')?decodeURIComponent(location.hash.slice(9)):'';}catch{return;}if(!id)return;
  if(document.getElementById('notice-filter').value!=='all'){document.getElementById('notice-filter').value='all';renderNotices(noticeRecords);return;}
  const index=noticeRecords.findIndex(record=>record.id===id),page=Math.floor(index/noticePageSize)+1;
  if(index>=0 && noticePage!==page){noticePage=page;renderNotices(noticeRecords);return;}
  const entry=[...document.querySelectorAll('#notices-list details')].find(entry=>entry.dataset.noticeId===id);if(!entry){const status=document.getElementById('notices-status');status.textContent='공유된 공지를 찾을 수 없습니다.';if(!window.GuildAuth?.user&&/^[a-f0-9-]{36}$/i.test(id)){const login=element('a','로그인 후 확인');login.href='#login/notices/'+encodeURIComponent(id);status.append(document.createTextNode(' '),login);}return;}
  entry.open=true;requestAnimationFrame(()=>{if(location.hash==='#notices/'+encodeURIComponent(id)){entry.scrollIntoView({block:'start'});entry.querySelector('summary').focus({preventScroll:true});}});
}
async function loadNotices(){
  const sequence=++noticeLoadSequence;noticeLoadController?.abort();const controller=new AbortController();noticeLoadController=controller;noticesLoading=true;
  const status=document.getElementById('notices-status'),refresh=document.getElementById('refresh-notices');status.textContent='공지를 불러오는 중입니다.';refresh.disabled=true;
  const blobs=new Map(),headers=window.GuildAuth?.headers()??{},signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
  try{
    const response=await fetch(noticesApi,{headers,cache:'no-store',signal});if(!response.ok)throw new Error();const data=await response.json();if(!Array.isArray(data.notices))throw new Error();
    for(const record of data.notices.filter(record=>record.members_only))for(const image of record.images??[]){const response=await fetch(noticeImageEndpoint(record.id,image.id),{headers,cache:'no-store',signal});if(!response.ok)throw new Error();const blob=await response.blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Image unavailable'));reader.readAsDataURL(blob);});blobs.set(record.id+':'+image.id,{url:URL.createObjectURL(blob),data});}
    if(sequence!==noticeLoadSequence)return;
    releaseNoticeImages();for(const [key,url]of blobs)noticeImageBlobs.set(key,url);blobs.clear();renderNotices(data.notices);noticesLoaded=true;
  }catch{if(sequence===noticeLoadSequence&& !controller.signal.aborted)status.textContent='공지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.';}
  finally{for(const image of blobs.values())URL.revokeObjectURL(image.url);if(sequence===noticeLoadSequence){refresh.disabled=false;noticesLoading=false;}}
}
async function noticeWrite(path,method,values){
  const response=await fetch(noticesApi+path,{method,headers:{'Content-Type':'application/json','Authorization':'Bearer '+noticeToken},...(values?{body:JSON.stringify(values)}:{}),signal:AbortSignal.timeout(60000)});
  const data=await response.json();if(response.status===401){window.GuildAuth?.invalidate();noticeToken='';noticeExpiry=0;renderNotices(noticeRecords);}if(!response.ok)throw new Error(data.error || '요청을 처리하지 못했습니다.');return data;
}
document.getElementById('new-notice').addEventListener('click',()=>{
  if(!noticeAdmin())return;
  if(!noticeForm.hidden || !noticeLogin.hidden){closeNoticeForms();return;}
  if(noticeAdmin())showNoticeEditor();else {noticeLogin.hidden=false;document.getElementById('notice-login-status').textContent='';document.getElementById('new-notice').setAttribute('aria-expanded','true');noticeLogin.elements.password.focus();}
});
document.getElementById('cancel-notice-login').addEventListener('click',closeNoticeForms);
document.getElementById('cancel-notice').addEventListener('click',closeNoticeForms);
document.getElementById('refresh-notices').addEventListener('click',loadNotices);
document.getElementById('notice-filter').addEventListener('change',()=>{noticePage=1;clearSharedNotice();renderNotices(noticeRecords);});
setInterval(()=>{refreshMenuNew();document.querySelectorAll('#notices-list .notice-new, #tips-list .notice-new').forEach(badge=>{if(!recentBoardUpdate(badge.closest('summary').querySelector('time').dateTime))badge.remove();});},60000);
document.getElementById('notice-logout').addEventListener('click',async()=>{
  try{await window.GuildAuth.logout();}catch{}syncMemberAdministrator();
});
noticeLogin.addEventListener('submit',async event=>{
  event.preventDefault();const submit=noticeLogin.querySelector('[type="submit"]'),status=document.getElementById('notice-login-status');submit.disabled=true;status.textContent='확인 중입니다.';
  try{await window.GuildAuth.login('케이론',noticeLogin.elements.password.value);noticeLogin.reset();syncMemberAdministrator();if(!noticeAdmin())throw new Error('케이론 계정의 비밀번호를 먼저 변경해주세요.');showNoticeEditor();}
  catch(error){status.textContent=error.name==='TimeoutError'?'응답이 지연되고 있습니다. 다시 시도해주세요.':error.message;}finally{submit.disabled=false;}
});
noticeForm.addEventListener('submit',async event=>{
  event.preventDefault();if(noticeSaving)return;noticeSaving=true;const submit=noticeForm.querySelector('[type="submit"]'),status=document.getElementById('notice-form-status');submit.disabled=true;document.getElementById('cancel-notice').disabled=true;
  try{const rich=await noticeRich.values();status.textContent='저장 중입니다.';const values={...Object.fromEntries(new FormData(noticeForm)),...rich,members_only:noticeForm.elements.members_only.checked};if(editingNotice)values.updated_at=noticeRecords.find(record=>record.id===editingNotice)?.updated_at;await noticeWrite(editingNotice?'/'+editingNotice:'',editingNotice?'PUT':'POST',values);noticeForm.reset();noticeSaving=false;closeNoticeForms();await loadNotices();}
  catch(error){status.textContent=error.name==='TimeoutError'?'응답을 확인하지 못했습니다. 새로고침하여 등록 여부를 확인해주세요.':error.message;}finally{noticeSaving=false;submit.disabled=false;document.getElementById('cancel-notice').disabled=false;noticeRich.unlock();}
});
const tipsApi='https://zeusjj-guild-tips.e049eed7-30f4-430d-991a-7eef07fecebb.chatgpt.site/api/tips';
const tipForm=document.getElementById('tip-form');
tipForm.elements.content.required=false;
function tipImageUrl(id,imageId){return tipsApi+'/'+encodeURIComponent(id)+'/images/'+encodeURIComponent(imageId);}
const tipAttachments=GuildRich.editor(tipForm,{status:document.getElementById('tip-form-status'),url:image=>tipImageUrl('',image.id),encode:encodeNoticeImage,allowEmpty:true});
const tipVideoInput=document.getElementById('tip-video-input'),tipVideoPreview=document.getElementById('tip-video-preview');let tipVideoFile=null,tipVideoPreviewUrl='';
document.getElementById('tip-video-button').addEventListener('click',()=>tipVideoInput.click());
tipVideoInput.addEventListener('change',()=>{const file=tipVideoInput.files?.[0];if(!file)return;if(!/\.mp4$/i.test(file.name)||file.type&&file.type!=='video/mp4'){tipVideoInput.value='';document.getElementById('tip-form-status').textContent='MP4 영상만 첨부할 수 있습니다.';return;}if(file.size>10000000){tipVideoInput.value='';document.getElementById('tip-form-status').textContent='영상은 10MB 이하여야 합니다.';return;}clearTipVideo();tipVideoFile=file;tipVideoPreviewUrl=URL.createObjectURL(file);const video=element('video');video.controls=true;video.preload='metadata';video.playsInline=true;video.src=tipVideoPreviewUrl;tipVideoPreview.replaceChildren(video,element('span',`${file.name} · ${(file.size/1048576).toFixed(1)}MB`));document.getElementById('tip-form-status').textContent='';});
function clearTipVideo(){if(tipVideoPreviewUrl)URL.revokeObjectURL(tipVideoPreviewUrl);tipVideoPreviewUrl='';tipVideoFile=null;tipVideoInput.value='';tipVideoPreview.replaceChildren();}
function tipVideoUrl(id){return tipsApi+'/'+encodeURIComponent(id)+'/video';}
const tipSearch=document.getElementById('tip-search');
const normalizeTipSearch=value=>String(value).normalize('NFKC').toLocaleLowerCase('ko-KR');
function filterTips(){
  const terms=normalizeTipSearch(tipSearch.value).trim().split(/\s+/).filter(Boolean);
  const entries=[...document.querySelectorAll('#tips-list details')];let matches=0;
  for(const entry of entries){entry.hidden=!terms.every(term=>entry.dataset.searchText.includes(term));if(!entry.hidden)matches++;}
  document.getElementById('tip-count').textContent=terms.length?`${matches} / ${entries.length}개의 팁`:`${entries.length}개의 팁`;
  document.getElementById('tips-empty-search').hidden=!terms.length || !entries.length || matches>0;
}
tipSearch.addEventListener('input',filterTips);
tipSearch.addEventListener('search',filterTips);
function applyPendingTips(){if(pendingTips && tipForm.hidden && !document.querySelector('.tip-manage-form')){const tips=pendingTips;pendingTips=null;renderTips(tips);}}
const tipUser=()=>window.GuildAuth?.expiresAt>Date.now()?window.GuildAuth.user:null;
function tipLogin(){location.hash='login/tips/new';}
function tipPermission(tip){return !!tipUser()&&tip.can_manage===true;}
function showTipForm(show){if(show&&!tipUser()){tipLogin();return;}tipForm.hidden=!show;document.getElementById('new-tip').setAttribute('aria-expanded',String(show));if(show){tipForm.elements.author.value=tipUser().nickname;tipForm.elements.title.focus();}else{clearTipVideo();applyPendingTips();}}
document.getElementById('new-tip').addEventListener('click',()=>showTipForm(tipForm.hidden));
document.getElementById('cancel-tip').addEventListener('click',()=>showTipForm(false));
function openNewTip(){if(location.hash==='#login/tips/new'&&tipUser())location.hash='tips/new';else if(location.hash==='#tips/new')showTipForm(true);}
window.addEventListener('hashchange',openNewTip);
window.addEventListener('hashchange',()=>{const id=sharedTipId();if(id&&![...document.querySelectorAll('#tips-list details')].some(item=>item.dataset.tipId===id))loadTips({force:true});});
window.addEventListener('guild-auth-change',()=>{
  pendingTips=null;document.querySelectorAll('.tip-manage-form,.tip-entry-actions').forEach(node=>node.remove());
  menuTips=menuTips.map(tip=>({...tip,can_manage:false}));
  if(!tipUser()){showTipForm(false);tipForm.reset();tipAttachments.reset();menuTips=menuTips.filter(tip=>!tip.members_only);renderTips(menuTips);}
  else if(!tipForm.hidden)tipForm.elements.author.value=tipUser().nickname;
  loadTips({force:true});openNewTip();
});
function sharedTipId(){try{return /^#tips\/[a-f0-9-]{36}$/.test(location.hash)?decodeURIComponent(location.hash.slice(6)):'';}catch{return '';}}
function openSharedTip(){
  const id=sharedTipId();if(!id)return;
  const item=[...document.querySelectorAll('#tips-list details')].find(entry=>entry.dataset.tipId===id);
  if(!item){document.getElementById('tips-status').textContent='공유된 팁을 찾을 수 없습니다.';return;}
  if(item.hidden){tipSearch.value='';filterTips();}
  item.open=true;requestAnimationFrame(()=>{if(sharedTipId()!==id)return;item.scrollIntoView({block:'start'});item.querySelector('summary').focus({preventScroll:true});});
}
async function copyTipLink(id,button,board='tips'){
  const url=new URL('/share/'+board+'/'+encodeURIComponent(id),noticesApi),record=(board==='notices'?noticeRecords:menuTips).find(record=>record.id===id);
  if(board==='notices'&&Number.isSafeInteger(record?.updated_at))url.searchParams.set('v',String(record.updated_at));
  else if(board==='tips'&&record?.title){
    const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(record.title))),byte=>byte.toString(16).padStart(2,'0')).join('').slice(0,12);
    url.searchParams.set('v',revision);
  }
  const status=document.getElementById(board==='tips'?'tips-status':'notices-status');
  try {
    try{await navigator.clipboard.writeText(url.href);}catch{
      const input=element('textarea');input.value=url.href;input.readOnly=true;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
      let copied=false;try{copied=document.execCommand('copy');}finally{input.remove();button.focus({preventScroll:true});}if(!copied)throw new Error('clipboard');
    }
    status.textContent='링크를 복사했습니다.';button.title='복사 완료';button.setAttribute('aria-label','링크 복사 완료');
    setTimeout(()=>{button.title='링크 복사';button.setAttribute('aria-label',board==='tips'?'팁 링크 복사':'공지 링크 복사');},2000);
  } catch{status.textContent='링크를 직접 복사해주세요.';window.prompt('게시글 공유 링크',url.href);}
}
function createTipVideo(body,tip){
  const figure=element('figure',undefined,'tip-video-attachment'),player=element('video'),status=element('p',undefined,'tip-video-status');player.controls=true;player.preload='none';player.playsInline=true;player.setAttribute('aria-label','팁 영상');status.setAttribute('role','status');figure.append(player,status);const slot=body.querySelector('.guild-video-placeholder');if(slot)slot.replaceChildren(figure);else body.append(figure);let objectUrl='',request=null,generation=0;
  return {load(){if(objectUrl||request)return;const current=++generation;status.textContent='영상을 불러오는 중입니다.';request=fetch(tipVideoUrl(tip.id),{headers:window.GuildAuth?.headers(),cache:'no-store',signal:AbortSignal.timeout(120000)}).then(response=>{if(!response.ok)throw new Error('로그인 상태를 확인하고 영상을 다시 열어주세요.');return response.blob();}).then(blob=>{if(current!==generation)return;if(blob.type!=='video/mp4')throw new Error('영상 형식을 확인하지 못했습니다.');objectUrl=URL.createObjectURL(blob);player.src=objectUrl;player.load();status.textContent='';}).catch(error=>{if(current===generation)status.textContent=error.name==='TimeoutError'?'영상 응답 시간이 초과되었습니다. 다시 열어주세요.':error.message;}).finally(()=>{if(current===generation)request=null;});},stop(){generation++;request=null;player.pause();player.removeAttribute('src');player.load();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';status.textContent='';}};
}
function createTipPrivateImages(body,tip){
  if(!tip.members_only||!tip.images?.length)return null;let urls=[],generation=0;
  return {async load(){if(urls.length)return;const current=++generation;try{const created=[];for(const image of tip.images){const response=await fetch(tipImageUrl(tip.id,image.id),{headers:window.GuildAuth?.headers(),cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('사진을 불러오지 못했습니다.');created.push(URL.createObjectURL(await response.blob()));}if(current!==generation){created.forEach(URL.revokeObjectURL);return;}urls=created;const embedded=body.querySelectorAll('.rich-content img');if(embedded.length)embedded.forEach((image,index)=>{if(urls[index])image.src=urls[index];});else body.querySelectorAll('.notice-photo').forEach((link,index)=>{if(urls[index]){link.href=urls[index];link.querySelector('img').src=urls[index];}});}catch{body.querySelector('.tip-private-image-status')?.remove();const status=element('p','비공개 사진을 불러오지 못했습니다. 로그인 상태를 확인해주세요.','tip-private-image-status');body.prepend(status);}},stop(){generation++;urls.forEach(URL.revokeObjectURL);urls=[];body.querySelectorAll('.rich-content img').forEach(image=>image.src='about:blank');body.querySelectorAll('.notice-photo').forEach(link=>{link.href='about:blank';link.querySelector('img').src='about:blank';});}};
}
function tipUrl(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol) && !url.username && !url.password?url:null;}catch{return null;}}
function tipMedia(url){
  if(url.protocol!=='https:')return null;
  const host=url.hostname.toLowerCase(),parts=url.pathname.split('/').filter(Boolean);
  let videoId='';
  if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host))videoId=url.searchParams.get('v') || (['embed','shorts','live'].includes(parts[0])?parts[1]:'');
  else if(host==='youtu.be')videoId=parts[0];
  if(/^[\w-]{11}$/.test(videoId || '')){
    const src=new URL('https://www.youtube-nocookie.com/embed/'+videoId);src.searchParams.set('playsinline','1');
    const time=url.searchParams.get('t') || url.searchParams.get('start') || '';
    const match=time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    const start=/^\d+$/.test(time)?Number(time):match?Number(match[1] || 0)*3600+Number(match[2] || 0)*60+Number(match[3] || 0):0;
    if(start>0 && start<=86400)src.searchParams.set('start',String(start));
    return {kind:'frame',src:src.href,video:true,title:'YouTube 동영상'};
  }
  if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host) && /^[\w-]{10,100}$/.test(url.searchParams.get('list') || ''))return {kind:'frame',src:'https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(url.searchParams.get('list')),video:true,title:'YouTube 재생목록'};
  if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host)){
    const id=parts.find(part=>/^\d+$/.test(part));if(id)return {kind:'frame',src:'https://player.vimeo.com/video/'+id,video:true,title:'Vimeo 동영상'};
  }
  const path=url.pathname.toLowerCase();
  if(/\.(?:png|jpe?g|gif|webp|avif|svg|bmp)$/.test(path) || /^(?:png|jpe?g|gif|webp|avif)$/i.test(url.searchParams.get('format') || ''))return {kind:'image',src:url.href};
  if(/\.(?:mp4|webm|ogv|mov)$/.test(path))return {kind:'video',src:url.href};
  if(/\.(?:mp3|wav|ogg|m4a|flac)$/.test(path))return {kind:'audio',src:url.href};
  if(url.protocol!=='https:' || url.origin===location.origin)return null;
  if(host==='drive.google.com' && /^\/file\/d\/[\w-]+/.test(url.pathname))return {kind:'frame',src:'https://drive.google.com'+url.pathname.match(/^\/file\/d\/[\w-]+/)[0]+'/preview',title:'Google Drive 파일'};
  return {kind:'frame',src:url.href,title:url.hostname,video:false};
}
function tipLink(url,text){const link=element('a',text || url.href,'inline-link');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';return link;}
function appendTipContent(body,content,urls){
  const paragraph=element('p',undefined,'tip-text');let previous=0;
  for(const match of content.matchAll(/https?:\/\/[^\s<>"']+/g)){
    const value=match[0].replace(/[.,!?;\)\]\}]+$/,'');const url=tipUrl(value);if(!url)continue;
    paragraph.append(document.createTextNode(content.slice(previous,match.index)),tipLink(url,value));previous=match.index+value.length;urls.set(url.href,url);
  }
  paragraph.append(document.createTextNode(content.slice(previous)));body.append(paragraph);
}
function appendTipEmbed(body,url){
  const media=tipMedia(url),figure=element('figure',undefined,'tip-embed');
  const automatic=media?.kind==='frame' && ['www.youtube-nocookie.com','player.vimeo.com'].includes(new URL(media.src).hostname);
  let mounted=null,preview=null;
  const load=()=>{
    if(!media || mounted)return;
    let node;
    if(media.kind==='image'){
      node=element('img');node.alt='팁 첨부 이미지';node.loading='lazy';node.decoding='async';node.referrerPolicy='no-referrer';node.src=media.src;
    } else if(['video','audio'].includes(media.kind)){
      node=element(media.kind);node.controls=true;node.preload='none';node.src=media.src;if(media.kind==='video')node.playsInline=true;
    } else {
      node=element('iframe');node.title=media.title;node.loading='lazy';node.referrerPolicy=new URL(media.src).hostname==='www.youtube-nocookie.com'?'strict-origin-when-cross-origin':'no-referrer';node.setAttribute('sandbox',automatic?'allow-scripts allow-same-origin allow-presentation':'allow-scripts allow-presentation');node.allow='encrypted-media; picture-in-picture; fullscreen';node.allowFullscreen=true;node.dataset.embedSrc=media.src;node.src=media.src;
      figure.classList.add(media.video?'tip-video-embed':'tip-page-embed');
    }
    node.addEventListener('error',()=>{node.hidden=true;figure.prepend(element('p','미디어를 불러오지 못했습니다. 원본 링크를 확인해주세요.','media-error'));},{once:true});mounted=node;figure.prepend(node);if(preview)preview.hidden=true;
  };
  if(media && !automatic){
    preview=element('button',undefined,'secondary-button tip-preview');preview.type='button';preview.title=url.hostname+' 미리보기 열기';
    const icon=element('i');icon.dataset.lucide='eye';preview.append(icon,document.createTextNode('미리보기 열기'));
    preview.addEventListener('click',load);figure.append(preview);
    figure.addEventListener('tip-preview-reset',()=>{if(mounted){if(mounted.tagName==='IFRAME')mounted.src='about:blank';else if(['VIDEO','AUDIO'].includes(mounted.tagName)){mounted.pause();mounted.removeAttribute('src');mounted.load();}mounted.remove();mounted=null;}figure.querySelectorAll('.media-error').forEach(node=>node.remove());preview.hidden=false;});
  }else if(automatic)load();
  const caption=element('figcaption');caption.append(tipLink(url,url.hostname+' · 원본 열기'));figure.append(caption);body.append(figure);
  refreshIcons();
}
function tipManageForm(tip,mode,item,body){
  if(!tipPermission(tip))return;
  body.querySelector('.tip-manage-form')?.remove();
  const form=element('form',undefined,'tip-form tip-manage-form');form.append(element('h3',mode==='edit'?'팁 수정':'팁 삭제'));
  const fields=element('div',undefined,'form-fields');
  if(mode==='edit'){
    for(const [name,label,max] of [['title','제목',100],['url','링크',2000],['content','내용',5000]]){
      const field=element('label',label,'full-field'),input=element(name==='content'?'textarea':'input');input.name=name;input.value=tip[name] || '';input.maxLength=max;input.required=name==='title';if(name==='content')input.rows=5;else input.type=name==='url'?'url':'text';field.append(input);fields.append(field);
    }
    const privacy=element('label',undefined,'full-field notice-visibility-toggle'),toggle=element('input');toggle.type='checkbox';toggle.name='members_only';toggle.setAttribute('role','switch');toggle.checked=!!tip.members_only;privacy.append(toggle,document.createTextNode(' 로그인한 사람만 공개'));fields.append(privacy);
  }
  if(mode==='delete')fields.append(element('p','이 팁을 삭제할까요? 삭제한 글은 복구할 수 없습니다.'));
  form.append(fields);
  const actions=element('div',undefined,'form-actions'),status=element('span');status.setAttribute('role','status');
  const cancel=element('button','취소','secondary-button');cancel.type='button';cancel.addEventListener('click',()=>{form.remove();applyPendingTips();});
  const submit=element('button',mode==='edit'?'저장':'삭제',mode==='edit'?'primary-button':'danger-button');submit.type='submit';actions.append(status,cancel,submit);form.append(actions);
  const attachments=mode==='edit'?GuildRich.editor(form,{status,content:tip.content,images:tip.images || [],url:image=>tipImageUrl(tip.id,image.id),encode:encodeNoticeImage}):null;
  let editVideo=null,videoIndex=0;
  if(attachments){
    const picker=element('input'),attach=element('button',undefined,'secondary-button');picker.type='file';picker.accept='video/mp4,.mp4';picker.hidden=true;
    attach.type='button';attach.title='커서 위치에 영상 첨부';attach.setAttribute('aria-label','영상 첨부');const icon=element('i');icon.dataset.lucide='video';attach.append(icon,document.createTextNode(' 영상 첨부'));
    attach.addEventListener('click',()=>{videoIndex=(attachments.quill.getSelection(true)||{index:attachments.quill.getLength()-1}).index;picker.click();});
    picker.addEventListener('change',()=>{const file=picker.files?.[0];if(!file)return;if(!/\.mp4$/i.test(file.name)||file.type&&file.type!=='video/mp4'||file.size>10000000){status.textContent='10MB 이하의 MP4 영상을 선택해주세요.';picker.value='';return;}editVideo=file;if(!attachments.quill.getContents().ops.some(op=>op.insert?.guildVideo===true)){attachments.quill.insertEmbed(videoIndex,'guildVideo',true,'user');attachments.quill.setSelection(videoIndex+1,0,'silent');}status.textContent=file.name+' · 저장 시 업로드됩니다.';});
    actions.prepend(attach,picker);
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();submit.disabled=true;cancel.disabled=true;status.textContent='처리 중입니다.';
    try{
      const values=Object.fromEntries(new FormData(form));if(mode==='edit')values.members_only=form.elements.members_only.checked;if(attachments)Object.assign(values,await attachments.values());
      if(editVideo){status.textContent='영상을 업로드 중입니다.';const uploaded=await fetch(tipVideoUrl(tip.id),{method:'PUT',headers:{'Content-Type':'video/mp4',...window.GuildAuth?.headers()},body:editVideo,signal:AbortSignal.timeout(180000)});const uploadResult=await uploaded.json();if(!uploaded.ok)throw new Error(uploadResult.error||'영상을 올리지 못했습니다.');editVideo=null;}
      const response=await fetch(tipsApi+'/'+encodeURIComponent(tip.id),{method:mode==='edit'?'PUT':'DELETE',headers:{'Content-Type':'application/json',...window.GuildAuth?.headers()},body:JSON.stringify(values),signal:AbortSignal.timeout(60000)});
      const result=await response.json();if(response.status===401){window.GuildAuth?.invalidate();tipLogin();}if(!response.ok)throw new Error(result.error || '처리하지 못했습니다.');
      const id=tip.id;if(mode==='delete' && sharedTipId()===id)history.replaceState(null,'','#tips');
      form.remove();window.dispatchEvent(new Event('guild-tips-changed'));await loadTips({force:true});if(mode==='edit'){const entry=[...document.querySelectorAll('#tips-list details')].find(node=>node.dataset.tipId===id);if(entry)entry.open=true;}
    }catch(error){status.textContent=error.name==='TimeoutError'?'응답을 확인하지 못했습니다. 새로고침하여 결과를 확인해주세요.':error.message;}
    finally{submit.disabled=false;cancel.disabled=false;attachments?.unlock();}
  });body.append(form);item.open=true;(form.elements.title||cancel).focus({preventScroll:true});form.scrollIntoView({block:'nearest'});
}
function bindTipLikes(item,summary,body,tip){
  const views=summary.querySelector('.entry-views'),engagement=element('span',undefined,'entry-engagement');views.replaceWith(engagement);engagement.append(views);
  const badge=element('span',undefined,'entry-likes'),badgeIcon=element('i'),badgeNumber=element('span');badgeIcon.dataset.lucide='heart';badge.append(badgeIcon,badgeNumber);engagement.append(badge);
  const footer=element('div',undefined,'tip-like-footer'),button=element('button',undefined,'tip-like-button'),icon=element('i'),count=element('span'),status=element('p',undefined,'tip-like-status');
  icon.dataset.lucide='heart';button.type='button';button.append(icon,count);status.setAttribute('role','status');footer.append(button,status);body.append(footer);
  let likes=Math.max(0,Number(tip.likes)||0),liked=false,busy=false,initialized=false;
  function display(){badgeNumber.textContent=likes.toLocaleString('ko-KR');badge.title='좋아요';badge.setAttribute('aria-label',`좋아요 ${likes}`);count.textContent=likes.toLocaleString('ko-KR');button.disabled=busy || liked;button.classList.toggle('is-liked',liked);button.setAttribute('aria-pressed',String(liked));button.setAttribute('aria-label',liked?'좋아요 완료':'좋아요');button.title=liked?'좋아요 완료':'좋아요';button.setAttribute('aria-busy',String(busy));}
  async function request(method){const visitorId=await window.guildVisitorIdentity();const response=await fetch(tipsApi+'/'+encodeURIComponent(tip.id)+'/like'+(method==='GET'?'?visitorId='+encodeURIComponent(visitorId):''),{method,cache:'no-store',signal:AbortSignal.timeout(10000),...(method==='POST'?{headers:{'Content-Type':'application/json'},body:JSON.stringify({visitorId})}:{})});const data=await response.json();if(!response.ok)throw new Error(data.error || '좋아요를 확인하지 못했습니다.');if(!Number.isSafeInteger(data.likes) || data.likes<0 || typeof data.liked!=='boolean')throw new Error('좋아요 응답을 확인하지 못했습니다.');likes=Math.max(likes,data.likes);liked ||= data.liked;initialized=true;}
  async function synchronize(){if(!item.open || initialized || busy)return;busy=true;display();try{await request('GET');status.textContent='';}catch{status.textContent='좋아요 상태를 확인하지 못했습니다. 다시 시도해주세요.';}finally{busy=false;display();}}
  button.addEventListener('click',async()=>{if(busy || liked)return;busy=true;display();status.textContent='';try{await request('POST');}catch(error){status.textContent=['TimeoutError','AbortError'].includes(error.name)?'응답을 확인하지 못했습니다. 다시 눌러 확인해주세요.':error.message;}finally{busy=false;display();}});
  item.addEventListener('toggle',synchronize);display();
}
function renderTips(tips){
  menuTips=tips;refreshMenuNew();
  const opened=new Set([...document.querySelectorAll('#tips-list details[open]')].map(item=>item.dataset.tipId));
  const list=document.getElementById('tips-list');list.replaceChildren();
  for(const tip of tips){
    const item=element('details',undefined,'board-entry');item.dataset.tipId=tip.id;const summary=element('summary');
    item.dataset.searchText=normalizeTipSearch([tip.title,GuildRich.text(tip.content),tip.author,tip.url].join(' '));
    const disclosure=element('i',undefined,'disclosure-icon');disclosure.dataset.lucide='chevron-down';
    const share=element('button',undefined,'icon-button tip-share');share.type='button';share.title='링크 복사';share.setAttribute('aria-label','팁 링크 복사');
    const shareIcon=element('i');shareIcon.dataset.lucide='link';share.append(shareIcon);
    share.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();copyTipLink(tip.id,share);});
    const title=element('span',tip.title,'entry-title'),date=new Date(tip.created_at),time=element('time',date.toLocaleDateString('ko-KR'));
    time.dateTime=date.toISOString();
    if(recentBoardUpdate(tip.created_at)){const badge=element('span','New','notice-new');badge.title='작성 후 24시간 이내';title.append(badge);}
    summary.append(title,element('span',tip.author,'entry-author'),time);bindBoardViews(item,summary,tip,'tips');summary.append(disclosure,share);
    if(tip.members_only)title.append(element('span','로그인 전용','notice-tag'));
    const body=element('div',undefined,'entry-body'),urls=new Map(),rich=GuildRich.render(body,tip.content,tip.images || [],image=>tip.members_only?'about:blank':tipImageUrl(tip.id,image.id));if(!rich)appendTipContent(body,tip.content,urls);else for(const match of GuildRich.text(tip.content).matchAll(/https?:\/\/[^\s]+/g)){const url=tipUrl(match[0]);if(url)urls.set(url.href,url);}
    for(const [index,image] of (rich?[]:tip.images || []).entries()){const link=element('a',undefined,'notice-photo');link.href=tip.members_only?'about:blank':tipImageUrl(tip.id,image.id);link.dataset.imageId=image.id;link.target='_blank';link.rel='noopener noreferrer';const photo=element('img');photo.src=link.href;photo.alt=`팁 첨부 사진 ${index+1}`;photo.loading='lazy';photo.decoding='async';link.append(photo);body.append(link);}
    const url=tipUrl(tip.url);if(url)urls.set(url.href,url);
    let embedded=false;
    const mediaBody=element('div',undefined,'tip-media');body.append(mediaBody);
    const tipVideo=tip.video?createTipVideo(body,tip):null,tipPrivateImages=tip.members_only?createTipPrivateImages(body,tip):null;
    item.addEventListener('toggle',()=>{
      if(item.open){tipVideo?.load();tipPrivateImages?.load();if(!embedded){embedded=true;for(const url of [...urls.values()].slice(0,10))appendTipEmbed(mediaBody,url);}else body.querySelectorAll('iframe').forEach(frame=>{frame.src=frame.dataset.embedSrc;});}
      else {tipVideo?.stop();tipPrivateImages?.stop();body.querySelectorAll('video,audio').forEach(media=>media.pause());body.querySelectorAll('iframe').forEach(frame=>{frame.src='about:blank';});body.querySelectorAll('.tip-embed').forEach(figure=>figure.dispatchEvent(new Event('tip-preview-reset')));}
    });
    bindTipLikes(item,summary,body,tip);
    const actions=element('div',undefined,'tip-entry-actions');
    for(const [mode,title,icon] of (tipPermission(tip)?[['edit','수정','square-pen'],['delete','삭제','trash-2']]:[])){
      const button=element('button',undefined,'secondary-button');button.type='button';const symbol=element('i');symbol.dataset.lucide=icon;button.append(symbol,document.createTextNode(title));button.addEventListener('click',()=>tipManageForm(tip,mode,item,body));actions.append(button);
    }body.append(actions);
    item.append(summary,body);list.append(item);if(opened.has(tip.id))item.open=true;
  }
  document.getElementById('tips-status').textContent=tips.length?'':'아직 등록된 팁이 없습니다.';
  filterTips();
  refreshIcons();
  openSharedTip();
}
function validTips(tips){return Array.isArray(tips) && tips.length<=201 && tips.every(tip=>tip && ['id','title','content','author','url'].every(key=>typeof tip[key]==='string') && Number.isFinite(tip.created_at));}
function loadTips({force=false}={}){
  if(tipsRequest)return force?tipsRequest.then(()=>loadTips({force:true})):tipsRequest;
  const status=document.getElementById('tips-status');if(!tipsLoaded)status.textContent='팁을 불러오는 중입니다.';
  const refresh=document.getElementById('refresh-tips');refresh.disabled=true;
  tipsRequest=(async()=>{
    try{
    const username=tipUser()?.username;
    const selected=sharedTipId();const response=await fetch(tipsApi+(selected?'?id='+encodeURIComponent(selected):''),{headers:window.GuildAuth?.headers(),cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('load');const data=await response.json();if(!validTips(data.tips))throw new Error('format');
    if(username!==tipUser()?.username)return;
      try{const saved=JSON.stringify({savedAt:Date.now(),tips:data.tips.filter(tip=>!tip.members_only).map(({id,title,content,url,author,created_at,views,likes,images})=>({id,title,content,url,author,created_at,views,likes,images,members_only:false}))});if(saved.length<=2000000)localStorage.setItem('guild-tips-cache-v1',saved);}catch{}
      if(!force && (!tipForm.hidden || document.querySelector('.tip-manage-form')))pendingTips=data.tips;
      else {pendingTips=null;renderTips(data.tips);}tipsLoaded=true;
    }catch{status.textContent=tipsLoaded?'최신 팁을 불러오지 못했습니다. 잠시 후 새로고침해주세요.':'팁을 불러오지 못했습니다. 잠시 후 새로고침해주세요.';}
    finally{refresh.disabled=false;tipsRequest=null;}
  })();return tipsRequest;
}
document.getElementById('refresh-tips').addEventListener('click',()=>loadTips());
tipForm.addEventListener('submit',async event=>{
  event.preventDefault();if(!tipUser()){tipLogin();return;}const status=document.getElementById('tip-form-status');const submit=tipForm.querySelector('[type="submit"]');submit.disabled=true;status.textContent='등록 중입니다.';
  let createdTipId='';
  try{const values=Object.fromEntries(new FormData(tipForm)),rich=await tipAttachments.values();if(!tipVideoFile&&!GuildRich.text(rich.content).trim()&&!rich.images.length)throw new Error('내용, 사진 또는 영상을 추가해주세요.');Object.assign(values,rich);values.members_only=tipForm.elements.members_only.checked;const response=await fetch(tipsApi,{method:'POST',headers:{'Content-Type':'application/json',...window.GuildAuth?.headers()},body:JSON.stringify(values),signal:AbortSignal.timeout(60000)});const result=await response.json();if(response.status===401){window.GuildAuth?.invalidate();tipLogin();}if(!response.ok)throw new Error(result.error || '등록하지 못했습니다.');createdTipId=result.tip.id;if(tipVideoFile){status.textContent='영상을 업로드 중입니다.';const uploaded=await fetch(tipVideoUrl(createdTipId),{method:'PUT',headers:{'Content-Type':'video/mp4',...window.GuildAuth?.headers()},body:tipVideoFile,signal:AbortSignal.timeout(180000)});const uploadResult=await uploaded.json();if(uploaded.status===401){window.GuildAuth?.invalidate();tipLogin();}if(!uploaded.ok)throw new Error(uploadResult.error || '영상을 올리지 못했습니다.');}tipForm.reset();tipAttachments.reset();clearTipVideo();status.textContent='';showTipForm(false);if(location.hash==='#tips/new')history.replaceState(null,'','#tips');window.dispatchEvent(new Event('guild-tips-changed'));await loadTips({force:true});}
  catch(error){if(createdTipId)try{await fetch(tipsApi+'/'+encodeURIComponent(createdTipId),{method:'DELETE',headers:{'Content-Type':'application/json',...window.GuildAuth?.headers()},body:'{}',signal:AbortSignal.timeout(15000)});}catch{}status.textContent=error.name==='TimeoutError'?'응답 시간이 초과되었습니다. 팁 목록을 새로고침해 결과를 확인해주세요.':error.message;}
  finally{submit.disabled=false;tipAttachments.unlock();}
});
const classSymbols={
  '버서커':['greatsword','#b94b50'], '나이트':['shield','#577d9a'],
  '레인저':['bow','#30836a'], '어쌔신':['swords','#785b93'],
  '아티산':['warhammer','#9c7738'], '블레':['mace','#c26338'],
  '오라클':['sun','#a68a26'], '엘리':['wand-sparkles','#438d9d']
};
const classWeaponPaths={
  greatsword:['M12 2 8 7v8h8V7z','M6 15h12M10.5 15v6h3v-6M9 22h6','M12 7v8'],
  bow:['M5 2c16 4 16 16 0 20','M5 2l7 10-7 10','M3 12h18m-3-3 3 3-3 3'],
  warhammer:['M5 3h14v7H5z','M10.5 10v11h3V10','M8 3v7m8-7v7'],
  mace:['M2.5 3.5l2.5-1 6 18-2.5 1z','M5 4c2-4 7-3 8 0s-1 5 2 6 4 1 3 3','M18 12l1.5 2 2.5-.5-.5 2.5 2 1.5-2 1.5.5 2.5-2.5-.5-1.5 2-1.5-2-2.5.5.5-2.5-2-1.5 2-1.5-.5-2.5 2.5.5z']
};
function classIcon(name){
  const symbol=classSymbols[name];if(!symbol)return element('span',name);
  const icon=element('span',undefined,'class-icon');icon.setAttribute('role','img');icon.setAttribute('aria-label',name);icon.title=name;
  icon.style.color=symbol[1];
  const paths=classWeaponPaths[symbol[0]];
  if(paths){
    const ns='http://www.w3.org/2000/svg',glyph=document.createElementNS(ns,'svg');
    for(const [attribute,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))glyph.setAttribute(attribute,value);
    for(const d of paths){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);glyph.append(path);}icon.append(glyph);
  }else{const glyph=element('i');glyph.dataset.lucide=symbol[0];icon.append(glyph);}
  return icon;
}
function centerMemberToday(){
  if(memberCentered || !memberData || document.getElementById('members').hidden)return;
  const scroll=document.querySelector('.member-grid .table-scroll');if(!scroll.clientWidth)return;
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const part=type=>parts.find(part=>part.type===type).value,today=`${part('year')}-${part('month')}-${part('day')}`,day=Date.parse(today+'T00:00:00Z');
  const candidates=(memberData.dates || []).flatMap((dates,index)=>{
    if(!dates?.start || document.querySelectorAll('#member-table th')[index]?.hidden)return [];
    const start=Date.parse(dates.start+'T00:00:00Z'),end=Date.parse((dates.end || dates.start)+'T00:00:00Z');if(!Number.isFinite(start) || !Number.isFinite(end))return [];
    return [{index,distance:day<start?start-day:day>end?day-end:0,exact:dates.start===today && !dates.end}];
  }).sort((a,b)=>a.distance-b.distance || Number(b.exact)-Number(a.exact) || a.index-b.index);
  if(!candidates.length)return;
  const target=document.querySelectorAll('#member-table th')[candidates[0].index],box=scroll.getBoundingClientRect();
  const fixed=[...document.querySelectorAll('#member-table col')].filter(col=>!col.classList.contains('content-column')).reduce((sum,col)=>sum+col.getBoundingClientRect().width,0);
  const rect=target.getBoundingClientRect();scroll.scrollLeft+=rect.left+rect.width/2-(box.left+fixed+(scroll.clientWidth-fixed)/2);memberCentered=true;
}
function isContributionColumn(data,index){
  return index>data.headers.indexOf('단톡') && !['성장도 기록','참여율'].includes(data.headers[index]) && (data.headers[index]==='입찰주화' || /공헌|기여/.test(data.headers[index]) || data.members.some(row=>typeof row[index]==='number'));
}
function hiddenMemberColumn(data,index){
  const view=document.getElementById('members').dataset.view;
  if(view&&index>data.headers.indexOf('단톡')&&data.headers[index]!=='참여율'){
    const growth=data.headers[index]==='성장도 기록',contribution=isContributionColumn(data,index);
    if(view==='growth'?!growth:view==='contribution'?!contribution:growth||contribution||data.headers[index]==='입찰주화')return true;
  }
  const season=document.getElementById('member-season-filter')?.value??'all';
  if(season!=='all' && index>data.headers.indexOf('단톡') && data.headers[index]!=='참여율' && String(GuildArcadiaSeasons.columnSeason(data,index)?.number??0)!==season)return true;
  return (!document.getElementById('member-growth-toggle').checked && data.headers[index]==='성장도 기록') || (!document.getElementById('member-contribution-toggle').checked && isContributionColumn(data,index)) || (!document.getElementById('member-extra-toggle').checked && ['직책','단톡','참여율'].includes(data.headers[index]));
}
function syncMemberFilters(data){
  const seasonFilter=document.getElementById('member-season-filter'),classFilter=document.getElementById('member-class-filter');
  const update=(select,choices)=>{
    const key=JSON.stringify(choices);if(select.dataset.choices===key)return;
    const previous=select.value;select.replaceChildren(...choices.map(([value,label])=>{const option=element('option',label);option.value=value;return option;}));
    if(choices.some(([value])=>value===previous))select.value=previous;
    select.dataset.choices=key;
  };
  const seasons=[...new Set(data.headers.flatMap((_,index)=>index>data.headers.indexOf('단톡')?[GuildArcadiaSeasons.columnSeason(data,index)?.number??0]:[]))].sort((a,b)=>a-b);
  update(seasonFilter,[['all','전체'],...seasons.map(number=>[String(number),number?'시즌 '+number:'프리시즌'])]);
  const classes=[...new Set(data.members.map(row=>row[data.headers.indexOf('클래스')]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
  update(classFilter,[['all','전체 클래스'],...classes.map(name=>[name,name])]);
}
function memberWeekGroups(data,identityCount,hiddenColumn){
  const weeks=data.headers.map((header,index)=>{
    if(index<identityCount)return null;
    const eventIndex=window.GuildArcadiaSeasons.festivalEventIndex(data,index);
    const day=data.dates?.[eventIndex>=0?eventIndex:index]?.start;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day||''))return null;
    const date=new Date(day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-date.getUTCDay());
    return date.toISOString().slice(0,10);
  });
  const ordered=[...new Set(weeks.filter(Boolean))].sort();let previous=null;
  return weeks.map((week,index)=>{
    if(!week)return null;
    const start=!hiddenColumn(index)&&week!==previous;
    if(!hiddenColumn(index))previous=week;
    return {week,tone:ordered.indexOf(week)%2?'b':'a',start};
  });
}
function memberDateBadge(period,today){
  if(!period?.start)return null;
  const days=(Date.parse(period.start+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
  if(days<=0&&(period.end||period.start)>=today)return {label:'Today',kind:'today',description:'오늘 일정'};
  if(days>=1&&days<=3)return {label:'D-'+days,kind:'upcoming',description:days+'일 후 일정'};
  return null;
}
function memberFestivalTotal(data,row,index){
  if(data.headers[index]!=='2차 제전 기여'||typeof row[index]!=='number')return '';
  const first=row[window.GuildArcadiaSeasons.firstFestivalContribution(data,index)];
  return ` (${(row[index]+(typeof first==='number'?first:0)).toLocaleString('ko-KR')})`;
}
function renderSeasonBand(table,data,identityCount,isHidden){
  table.parentElement.querySelector('.member-season-band')?.remove();
  if(!window.GuildArcadiaSeasons)return;
  const band=element('div',undefined,'member-season-band');band.dataset.identityCount=identityCount;band.setAttribute('role','group');band.setAttribute('aria-label','아카디아 시즌별 일정');
  band.append(element('span','시즌','member-season-corner'));
  const short=value=>value.slice(5).split('-').map(Number).join('/');
  for(const group of GuildArcadiaSeasons.groups(data,identityCount,isHidden)){
    const cell=element('div',undefined,'member-season-segment');cell.dataset.columns=group.count;cell.style.setProperty('--season-columns',group.count);cell.dataset.tone=group.key?(group.key%2?'a':'b'):'none';
    const label=element('span',undefined,'member-season-label');label.append(element('strong',group.season?'아카디아 시즌 '+group.key:'프리시즌'));
    if(group.season)label.append(element('small',short(group.season.start)+' ~ '+short(group.season.end)));
    cell.append(label);band.append(cell);
  }
  table.before(band);
}
function syncMemberSeasonBand(){
  const table=document.getElementById('member-table'),band=table.parentElement.querySelector('.member-season-band');
  if(!band||!table.getBoundingClientRect().width)return;
  const cells=[...table.querySelectorAll('thead th')],identityCount=Number(band.dataset.identityCount),width=cell=>cell.getBoundingClientRect().width;
  band.style.setProperty('--season-identity',cells.slice(0,identityCount).filter(cell=>!cell.hidden).reduce((sum,cell)=>sum+width(cell),0)+'px');
  band.style.width=table.getBoundingClientRect().width+'px';
  const content=cells.slice(identityCount).filter(cell=>!cell.hidden);let index=0;
  for(const segment of band.querySelectorAll('.member-season-segment')){const count=Number(segment.dataset.columns),size=content.slice(index,index+count).reduce((sum,cell)=>sum+width(cell),0);segment.style.flexBasis=size+'px';segment.style.width=size+'px';index+=count;}
}
new ResizeObserver(syncMemberSeasonBand).observe(document.getElementById('member-table'));
window.addEventListener('resize',syncMemberSeasonBand);
function renderMembers(data, query='') {
  const fullSource=data;
  syncMemberFilters(data);
  const hiddenTemporaryMembers=new Set(data.temporaryMembers??[]);
  const hiddenDormantMembers=new Set(data.dormantMembers??[]);
  const hiddenMembers=new Set([...(document.getElementById('member-temporary-toggle').checked?hiddenTemporaryMembers:[]),...hiddenDormantMembers]);
  const source={...data,members:data.members.filter(row=>!hiddenMembers.has(row[data.headers.indexOf('닉네임')]))};
  const archivedRows=query.trim()?window.GuildMemberArchive.rows(data):[];
  const displayedMembers=[...source.members,...archivedRows];
  const order=[0,data.headers.indexOf('클래스'),1,...data.headers.map((_,index)=>index).filter(index=>index>2)];
  data={...data,headers:order.map(index=>data.headers[index]),dates:order.map(index=>data.dates?.[index]),members:displayedMembers.map(row=>order.map(index=>row[index]))};
  const initialNameIndex=data.headers.indexOf('닉네임');
  data.headers.splice(initialNameIndex+1,0,'직책');data.dates.splice(initialNameIndex+1,0,null);
  data.members.forEach(row=>row.splice(initialNameIndex+1,0,source.guildRoles?.[row[initialNameIndex]]??'길드원'));
  const participationIndex=data.headers.indexOf('단톡')+1;
  const participationRecords=calculateParticipation?.(fullSource)?.rows??[];
  const scores=new Map(participationRecords.map(record=>[record.name,record.score]));
  data.headers.splice(participationIndex,0,'참여율');data.dates.splice(participationIndex,0,null);
  data.members.forEach(row=>row.splice(participationIndex,0,scores.get(row[data.headers.indexOf('닉네임')])??null));
  memberData=data;
  const nameIndex=data.headers.indexOf('닉네임');
  const selectedClass=document.getElementById('member-class-filter').value;
  const rows=data.members.filter(row=>GuildNicknameSearch.matches(row[nameIndex],query) && (selectedClass==='all'||row[data.headers.indexOf('클래스')]===selectedClass));
  if(memberSort){
    const index=memberSort.index,direction=memberSort.direction==='descending'?-1:1;
    const rank=value=>{const text=String(value??'').trim().toUpperCase();return text==='O'||text==='ㅇ'?2:text==='X'?1:0;};
    const isStatus=index===data.headers.indexOf('단톡') || (index>=4 && data.members.every(row=>['O','ㅇ','X','-',''].includes(String(row[index]??'').trim().toUpperCase())));
    const isNumeric=index===0 || (index>=4 && !isStatus);
    rows.sort((a,b)=>{
      let compared;
      if(isStatus)compared=rank(a[index])-rank(b[index]);
      else if(isNumeric){const number=value=>value===null || String(value).trim()==='' || value==='-'?-Infinity:Number(String(value).replaceAll(',',''));const left=number(a[index]),right=number(b[index]);compared=left===right?0:left<right?-1:1;}
      else compared=String(a[index]??'').localeCompare(String(b[index]??''),'ko',{numeric:true});
      return compared*direction || Number(a[0])-Number(b[0]);
    });
  }
  const table=document.getElementById('member-table');table.replaceChildren();
  const hiddenColumn=index=>hiddenMemberColumn(data,index);
  const showExtra=document.getElementById('member-extra-toggle').checked,groupBar=document.querySelector('#members .member-group-bar');
  groupBar.dataset.extraInfoVisible=String(showExtra);
  groupBar.querySelectorAll('[data-member-extra]').forEach(span=>span.hidden=!showExtra);
  const classIndex=data.headers.indexOf('클래스'),chatIndex=data.headers.indexOf('단톡'),identityCount=participationIndex+1;
  renderSeasonBand(table,data,identityCount,hiddenColumn);
  const weekGroups=memberWeekGroups(data,identityCount,hiddenColumn);
  const markWeek=(cell,index)=>{const group=weekGroups[index];if(!group)return;cell.dataset.week=group.week;cell.dataset.weekTone=group.tone;if(group.start)cell.dataset.weekStart='true';};
  const roleIndex=data.headers.indexOf('직책');
  const identityClass=index=>index===0?'member-number':index===nameIndex?'member-name':index===classIndex?'member-class':index===roleIndex?'member-role':index===chatIndex?'member-chat':index===participationIndex?'member-participation':undefined;
  const columns=element('colgroup');data.headers.forEach((_,index)=>{const col=element('col',undefined,index===0?'number-column':index===nameIndex?'name-column':index===classIndex?'class-column':index===roleIndex?'role-column':index===chatIndex?'chat-column':index===participationIndex?'participation-column':'content-column');col.hidden=hiddenColumn(index);columns.append(col);});table.append(columns);
  table.style.setProperty('--content-count',data.headers.filter((_,index)=>index>=identityCount && !hiddenColumn(index)).length);
  const emptyRecords=document.getElementById('member-empty-records');if(emptyRecords){emptyRecords.hidden=data.headers.some((_,index)=>index>=identityCount&&!hiddenColumn(index));emptyRecords.textContent='선택한 시즌에 해당 기록이 없습니다.';}
  const head=element('thead'),titles=element('tr');
  const koreaDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  clearTimeout(memberDateTimer);
  memberDateTimer=setTimeout(()=>renderMembers(fullSource,document.getElementById('search').value),Math.max(1000,Date.parse(koreaDate+'T00:00:00+09:00')+86400000-Date.now()+100));
  const shortDate=value=>{const match=String(value || '').match(/^\d{4}-(\d{2})-(\d{2})$/);return match?Number(match[1])+'/'+Number(match[2]):value;};
  data.headers.forEach((title,index)=>{
    const cell=element('th',undefined,identityClass(index));cell.scope='col';
    markWeek(cell,index);
    const period=data.dates?.[index];
    if(period?.start)cell.dataset.period=period.start>koreaDate?'future':(period.end||period.start)>=koreaDate?'current':'past';
    cell.hidden=hiddenColumn(index);
    const active=memberSort?.index===index,next=active && memberSort.direction==='descending'?'ascending':'descending';
    cell.setAttribute('aria-sort',active?memberSort.direction:'none');
    const button=element('button',undefined,'member-sort');button.type='button';button.dataset.column=title;button.setAttribute('aria-label',`${title}, ${next==='descending'?'내림차순':'오름차순'} 정렬`);button.title=button.getAttribute('aria-label');button.append(element('span',title,'column-title'));
    if(index===participationIndex){cell.title='최근 4주 길드컨텐츠참여율';button.title=cell.title;}
    const indicator=element('i');indicator.dataset.lucide=active?(memberSort.direction==='descending'?'chevron-down':'chevron-up'):'chevrons-up-down';button.append(indicator);
    button.addEventListener('click',()=>{memberSort={index,direction:next};renderMembers(fullSource,query);table.querySelectorAll('.member-sort')[index]?.focus({preventScroll:true});});
    const dates=data.dates?.[index];if(dates?.start || dates?.end){const label=element('small',undefined,'content-date');if(dates.start)label.append(element('span',shortDate(dates.start)));if(dates.end)label.append(element('span','~ '+shortDate(dates.end)));button.append(label);}
    const badge=memberDateBadge(dates,koreaDate);
    if(badge){const marker=element('span',badge.label,'member-date-badge');marker.dataset.kind=badge.kind;marker.setAttribute('aria-label',badge.description);button.append(marker);}
    cell.append(button);
    titles.append(cell);
  });head.append(titles);table.append(head);
  const body=element('tbody');
  for(const [line,row] of rows.entries()) {const tr=element('tr');row.forEach((value,index)=>{const td=element('td',undefined,index===nameIndex?'name member-name':identityClass(index));if(index===0)td.textContent=line+1;else if(index===classIndex)td.append(classIcon(value));else if(index===chatIndex || index>=identityCount){const level=data.headers[index]==='성장도 기록'?data.levels?.[data.dates?.[index]?.start]?.[row[nameIndex]]:null;const text=typeof value==='number'?value.toLocaleString('ko-KR')+(Number.isInteger(level)?` (${level})`:''):value??'-';const status=element('span',text,'status '+(value==='O'||value==='ㅇ'?'yes':value==='X'||value==='x'?'no':value==='-'||value===null?'pending':''));td.append(status);}else if(index===nameIndex){const name=String(value??''),characters=Array.from(name);td.append(element('span',name,'member-name-label'));td.dataset.shortName=characters.slice(0,3).join('')+(characters.length>3?'…':'');td.title=name;td.setAttribute('aria-label',name);}else td.textContent=value;tr.append(td);});body.append(tr);}
  body.querySelectorAll('tr').forEach(row=>[...row.children].forEach((cell,index)=>{cell.hidden=hiddenColumn(index);const total=memberFestivalTotal(data,rows[row.sectionRowIndex],index);if(total){cell.querySelector('.status').append(total);cell.title='2차 제전 기여도 (1·2차 누적)';}if(index===participationIndex){cell.title='최근 4주 길드컨텐츠참여율';cell.textContent=typeof rows[row.sectionRowIndex][index]==='number'?new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2}).format(rows[row.sectionRowIndex][index]):'—';}}));
  body.querySelectorAll('tr').forEach(row=>[...row.children].forEach(markWeek));
  const memberCount=fullSource.members.length;
  table.append(body);document.getElementById('member-count').textContent=`${memberCount} / 60 명`;document.getElementById('member-count').title=`전체 길드원 ${memberCount}명 · 현재 표에 표시되는 길드원 ${source.members.length}명`;
  [...body.rows].forEach((tr,index)=>{
    const name=rows[index][nameIndex],record=participationRecords.find(record=>record.name===name);tr.dataset.memberName=name;tr.classList.toggle('member-is-me',name===window.GuildNickname?.get());
    if(window.GuildMemberArchive.has(source,name)){tr.dataset.departed='true';const cell=tr.querySelector('.member-name');cell.title=name+' · 탈퇴';cell.append(element('small','탈퇴','member-departed-label'));}
    tr.querySelector('.member-participation').dataset.state=record?.score===null||record?.incomplete?'incomplete':record?.score>=75-1e-9?'qualified':'below';
    const label=tr.querySelector('.member-name-label');label.tabIndex=0;label.setAttribute('role','button');label.setAttribute('aria-label',name+' 상세 보기');
    const detail=()=>window.dispatchEvent(new CustomEvent('guild-member-detail',{detail:{name,score:record?.score??null}}));label.addEventListener('dblclick',detail);label.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();detail();}});
  });
  refreshMenuNew();
  document.getElementById('empty-search').hidden=rows.length>0;
  for(const status of body.querySelectorAll('.status.yes,.status.no')){const yes=status.classList.contains('yes');status.textContent=yes?'O':'X';status.setAttribute('aria-label',yes?'참여':'미참여');}
  window.dispatchEvent(new CustomEvent('guild-members-data',{detail:fullSource}));
  refreshIcons();
  requestAnimationFrame(centerMemberToday);
  requestAnimationFrame(syncMemberSeasonBand);
}
window.addEventListener('guild-nickname-change',()=>document.querySelectorAll('#member-table tbody tr').forEach(row=>row.classList.toggle('member-is-me',row.dataset.memberName===window.GuildNickname?.get())));
function renderDistribution(groups) {
  const target=document.getElementById('distribution-content');
  target.replaceChildren();
  if(!distributionSignedIn())return;
  for(const group of groups){const section=element('section',undefined,'distribution-group');const heading=element('div',undefined,'distribution-heading');heading.append(element('h2',group.title),element('span',group.schedule&&!group.records.length?'분배 예정':`${group.records.length}건`,'record-count'));section.append(heading);
    if(group.schedule)section.append(element('p',group.schedule,'distribution-schedule'));
    if(!group.records.length){if(!group.schedule)section.append(element('p','등록된 분배 기록이 없습니다.','empty'));}
    else{const table=element('table');const head=element('thead');const headings=element('tr');['닉네임','아이템','낙찰 금액','입찰방식'].forEach(label=>{const th=element('th',label);th.scope='col';headings.append(th);});head.append(headings);table.append(head);const body=element('tbody');for(const record of group.records){const row=element('tr');[record.name,record.item,record.amount===null?'미정':record.amount.toLocaleString('ko-KR'),record.bidding || '-'].forEach((value,index)=>row.append(element('td',value,record.amount===null&&index===2?'distribution-pending':undefined)));body.append(row);}table.append(body);section.append(table);}target.append(section);
    if(group.title==='길드레이드 10차'){
      const siege=element('section',undefined,'distribution-group distribution-siege siege-page');siege.dataset.siegeRank='third';
      const siegeHeading=element('div',undefined,'distribution-heading');siegeHeading.append(element('h2','공성전 분배'),element('span','11/15 · 3등','record-count'));
      const full=element('a','전체 분배표 보기','distribution-siege-link');full.href='#siege-distribution/third';siegeHeading.append(full);
      const host=element('div');host.dataset.siegeEmbedded='';host.setAttribute('aria-live','polite');siege.append(siegeHeading,host);target.append(siege);
    }
  }
  window.dispatchEvent(new Event('guild-distribution-rendered'));
}
window.addEventListener('guild-section-content-change',event=>{if(!publicMemberSource)return;publicMemberSource={...publicMemberSource,rules:event.detail.rules};joinedMemberArchive=null;renderFeature('Rules',()=>renderRules(publicMemberSource.rules));renderFeature('Members',()=>renderMembers(currentMemberSource(),document.getElementById('search').value));});
window.addEventListener('guild-auth-change',()=>{if(publicMemberSource)renderFeature('Rules',()=>renderRules(publicMemberSource.rules));});
function renderFeature(name,render){try{render();return true;}catch(error){console.error(`${name} feature failed:`,error);return false;}}
function acceptGuildSource(data){
  const sourceRules = window.GuildSchedule?.applyDefaults(data.rules) ?? data.rules;
  try{window.GuildSectionEditor?.setSource(sourceRules);}catch(error){console.error('Rules editor source unavailable:',error);}
  let rules=sourceRules;try{rules=window.GuildSectionEditor?.rules(sourceRules)??sourceRules;}catch(error){console.error('Rules content unavailable:',error);}
  publicMemberSource={...data,rules};memberArchive=null;joinedMemberArchive=null;
  renderFeature('Rules',()=>renderRules(publicMemberSource.rules));
  const memberReady=renderFeature('Members',()=>renderMembers(currentMemberSource()));
  if(!memberReady){const table=document.getElementById('member-table');table.replaceChildren();const body=document.createElement('tbody'),row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=8;cell.textContent='길드원 정보를 표시하지 못했습니다. 다른 메뉴는 계속 이용할 수 있습니다.';row.append(cell);body.append(row);table.append(body);}
  renderFeature('Distribution',()=>renderDistribution(data.distribution));
  renderFeature('Member archive',refreshMemberArchive);
}
window.addEventListener('guild-roster-updated',event=>acceptGuildSource(event.detail));
document.getElementById('search').addEventListener('input',()=>renderFeature('Member search',()=>renderMembers(currentMemberSource(),document.getElementById('search').value)));
for(const id of ['member-growth-toggle','member-contribution-toggle','member-extra-toggle','member-temporary-toggle'])document.getElementById(id).addEventListener('change',()=>renderFeature('Member table',()=>{if(memberSort&&hiddenMemberColumn(memberData,memberSort.index))memberSort=null;memberCentered=false;renderMembers(currentMemberSource(),document.getElementById('search').value);}));
for(const id of ['member-season-filter','member-class-filter'])document.getElementById(id).addEventListener('change',()=>renderFeature('Member filters',()=>{memberSort=null;memberCentered=false;renderMembers(currentMemberSource(),document.getElementById('search').value);}));
window.addEventListener('guild-member-view-change',()=>{memberSort=null;memberCentered=false;if(publicMemberSource)renderMembers(currentMemberSource(),document.getElementById('search').value);});
window.GuildData.load().then(data=>{acceptGuildSource(data);renderFeature('Member administration',syncMemberAdministrator);document.getElementById('loading').hidden=true;switchTab(location.hash.slice(1));}).catch(error=>{console.error('Guild data unavailable:',error);document.getElementById('loading').textContent='길드원 정보를 불러오지 못했습니다. 다른 메뉴는 계속 이용할 수 있습니다.';document.getElementById('loading').hidden=false;switchTab(location.hash.slice(1));});
loadNotices();
try{const cache=JSON.parse(localStorage.getItem('guild-tips-cache-v1'));if(cache && Date.now()-cache.savedAt<86400000 && validTips(cache.tips)){renderTips(cache.tips.filter(tip=>!tip.members_only));tipsLoaded=true;}}catch{}
loadTips();
openNewTip();
