import {matchRoster} from './guild-name-match.js';
import {isGuildActivity,shiftDay} from './guild-overview-model.js?v=20261219-mon';
const api='https://zeusjj-guild-tips.e049eed7-30f4-430d-991a-7eef07fecebb.chatgpt.site/api/admin/guild-records';
const isAdmin=()=>window.GuildAuth?.user?.isAdmin&&window.GuildAuth.expiresAt>Date.now();
function el(tag,text,cls){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;
}
function btn(text,action,cls=''){
 const node=el('button',text,cls);node.type='button';node.onclick=action;return node;
}
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):n??'—';
const statusOf=value=>['O','ㅇ'].includes(String(value).toUpperCase())?'ㅇ':String(value).toUpperCase()==='X'?'X':'-';
const positive=value=>statusOf(value)==='ㅇ';
async function request(body){
 if(!isAdmin())throw Error('관리자로 로그인하세요.');
 const res=await fetch(api,{method:body?'POST':'GET',body:body&&JSON.stringify(body),headers:{...window.GuildAuth.headers(),'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(25000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'기록을 불러오지 못했습니다.');
 return data;
}
function field(text,input){
 const label=el('label',text);label.append(input);return label;
}
function checked(label){
 const input=el('input');input.type='checkbox';
 const wrap=el('label',null,'rec-check');wrap.append(input,document.createTextNode(label));
 return {input,wrap};
}
function table(headers){
 const wrap=el('div',null,'rec-scroll'),table=el('table'),head=table.createTHead().insertRow(),body=table.createTBody();
 for(const label of headers)head.append(el('th',label));
 wrap.append(table);
 return {wrap,body,add(...columns){
   const tr=body.insertRow();
   for(const c of columns){const td=tr.insertCell();if(c instanceof Node)td.append(c);else td.textContent=String(c);}
   return tr;
 }};
}
export function recordPanel(admin){
 const host=el('section',null,'record-panel');host.id='admin-records';host.hidden=true;
 admin.querySelector('#admin-login').after(host);
 const feedback=el('p',null,'rec-feedback'),tabs=el('div',null,'rec-tabs'),area=el('div',null,'rec-body');
 feedback.setAttribute('role','status');
 const heading=el('div',null,'rec-heading');
 const refresh=btn('최신 기록 불러오기',()=>{if(discard())load()});
 heading.append(el('h2','기록 관리'),refresh);host.append(heading,tabs,feedback,area);
 let state,mode='attendance',epoch=0,dirty=false,reading=false,dialog,active=false;
 const discard=()=>!reading&&(!dirty||confirm('저장하지 않은 입력을 지울까요?'));
 const show=(s,bad=false)=>{feedback.textContent=s;feedback.classList.toggle('bad',bad);};
 for(const [id,label] of [['attendance','참여자 갱신'],['growth','성장도 갱신'],['season','다음 시즌 추가']]){
   const button=btn(label,()=>{if(mode!==id&&state&&discard()){mode=id;draw();}});button.dataset.mode=id;tabs.append(button);
 }
 function clear(){
   epoch++;state=null;dirty=false;reading=false;area.replaceChildren();show('');host.hidden=true;dialog?.close();
 }
 window.addEventListener('guild-auth-change',()=>{if(!isAdmin())clear();else if(active&&!state)load();});
 async function load(message=''){
   clear();if(!isAdmin()||!active)return;
   host.hidden=false;show('기록을 불러오는 중…');const current=epoch;
   try{
     const result=await request();
     if(epoch!==current||!isAdmin())return;
     state=result;draw();show(message);
   }catch(e){if(epoch===current)show(message+' '+e.message,true);}
 }
 async function review(body){
   const current=epoch,version=state.version;
   const payload={...body,kind:mode,version};
   area.inert=true;
   try{
     const plan=await request({...payload,action:'preview'});
     if(current!==epoch||!isAdmin())return;
     dialog=el('dialog',null,'record-dialog');const modal=dialog;
     const title=el('h2',mode==='season'?'시즌 '+plan.number+' 추가':(body.date+' · '+(body.header||'성장도 갱신')));
     title.id='record-review-title';modal.setAttribute('aria-labelledby',title.id);modal.append(title);
     const checks=[];
     if(plan.columns){
       modal.append(el('p',plan.start+' ~ '+plan.end+' · 새 열 '+plan.columns.length+'개'));
       const list=table(['날짜','항목']);
       for(const c of plan.columns)list.add(c.start+(c.end?' ~ '+c.end:''),c.header);
       modal.append(list.wrap);
     }else{
       const names=new Set(plan.changes.map(row=>row.name));
       modal.append(el('p',names.size+'명 · '+plan.changes.length+'건 변경'));
       const list=table(['닉네임','항목','기존','변경']);
       for(const c of plan.changes){
         if(c.value!=null)list.add(c.name,c.header==='주간공헌도'?c.start+' 공헌도':c.header,fmt(c.before),fmt(c.value));
         if(c.level!=null&&c.level!==c.oldLevel)list.add(c.name,'레벨',fmt(c.oldLevel),fmt(c.level));
       }
       modal.append(list.wrap);
       for(const w of plan.warnings){
         const {input,wrap}=checked(w.name+' 성장도 '+fmt(w.previous)+' → '+fmt(w.value)+' 감소 확인');
         wrap.classList.add('bad');modal.append(wrap);checks.push({name:w.name,input});
       }
     }
     const result=el('p',null,'bad'),actions=el('div',null,'rec-actions');
     const cancel=btn('돌아가기',()=>modal.close()),save=btn(mode==='season'?'시즌 추가':'변경 저장',async()=>{
       if(checks.some(c=>!c.input.checked)){result.textContent='감소한 성장도를 확인한 뒤 체크하세요.';return;}
       if(current!==epoch||!isAdmin())return;
       save.disabled=cancel.disabled=true;result.textContent='';
       try{
         const done=await request({...payload,action:'save',confirmDrops:checks.map(c=>c.name)});
         if(current!==epoch)return;
         modal.close();dirty=false;
         const message=plan.columns?'시즌 '+plan.number+' 일정을 추가했습니다.':done.count+'건 저장했습니다.';
         await load(message);
         await window.GuildData?.refresh();
       }catch(e){result.textContent=e.message;save.disabled=cancel.disabled=false;}
     },'rec-primary');
     modal.oncancel=e=>{if(save.disabled)e.preventDefault()};
     modal.onclose=()=>modal.remove();actions.append(cancel,save);modal.append(result,actions);
     document.body.append(modal);modal.showModal();
   }catch(e){show(e.message,true);feedback.scrollIntoView({block:'nearest'});}
   finally{area.inert=false;}
 }
 function draw(){
   const current=++epoch;dirty=false;show('');area.replaceChildren();host.onpaste=null;
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
   const {data:d,since,today,season}=state;
   if(mode==='season'){
     area.append(el('h3','아카디아 시즌 '+season.number),el('p',season.start+' ~ '+season.end+' · 4주'));
     const grid=table(['주차','일요일','콘텐츠','성물 방어전','주간공헌도']);
     for(let i=0;i<4;i++){
       const day=shiftDay(season.start,i*7);
       grid.add((i+1)+'주',day,season.columns.filter(c=>c.start===day).map(c=>c.header).join(' · '),shiftDay(day,1),shiftDay(day,3));
     }
     area.append(grid.wrap,el('p','제전 기여 기간이 함께 추가됩니다. 새 칸은 미기록(–)으로 시작합니다.'),btn('추가 일정 확인',()=>review({number:season.number,start:season.start}),'rec-primary'));return;
   }
   const attendance=mode==='attendance',controls=el('div',null,'rec-controls'),target=el(attendance?'select':'input');
   if(attendance){
     const events=d.headers.map((h,i)=>({h,i,...d.dates[i]})).filter(c=>isGuildActivity(c.h)&&(c.end||c.start)<=today).sort((a,b)=>b.start.localeCompare(a.start));
     for(const c of events)target.add(new Option(c.start+' · '+c.h,c.i));
     if(!events.length){area.append(el('p','진행된 일정이 없습니다.'));return;}
   }else{target.type='date';target.max=today;target.min='2026-09-13';target.value=today;}
   controls.append(field(attendance?'참여 일정':'기록일',target));
   const note=el('p');controls.append(note);area.append(controls);
   const editor=el('div');area.append(editor);
   let selected=target.value;
   target.onchange=()=>{
     if(!target.value||!target.checkValidity()||!discard()){target.value=selected;return;}
     selected=target.value;populate();
   };
   function populate(){
     editor.replaceChildren();dirty=false;show('');
     const index=Number(selected),date=attendance?d.dates[index].start:selected;
     const wed=shiftDay(date,(10-new Date(date).getUTCDay())%7);
     note.textContent=attendance?'표시된 일정을 확인한 뒤 참여자를 선택하세요.':'공헌도 기준일 '+wed+' (수) · 빈칸은 기존 값 유지';
     const lookup=el('input');lookup.type='search';lookup.placeholder='닉네임 검색';lookup.setAttribute('aria-label','닉네임 검색');
     const summary=el('strong'),tools=el('div',null,'rec-tools');tools.append(lookup,summary);
     const grid=table(attendance?['닉네임','인식 결과','일치도','참여 상태']:['닉네임','성장도','레벨','주간공헌도']);
     const roster=new Map(),complete=checked('전체 명단 확인 · 남은 대상자의 미기록을 미참여로 처리');
     const updated=el('p',null,'rec-status');updated.setAttribute('role','status');
     const growth=d.headers.flatMap((h,i)=>h==='성장도 기록'&&d.dates[i].start<=date?[i]:[]).sort((a,b)=>d.dates[b].start.localeCompare(d.dates[a].start));
     const checkpoint=d.headers.findIndex((h,i)=>h==='주간공헌도'&&d.dates[i].start===wed);
     const pending=()=>[...roster.values()].filter(r=>attendance?r.select.value!==r.initial:r.inputs.some(input=>input.value!==''));
     function update(){
       dirty=pending().length>0||complete.input.checked;
       const query=lookup.value.trim().toLowerCase();
       let count=0;
       for(const row of roster.values()){
         row.tr.hidden=!row.name.toLowerCase().includes(query);
         if(attendance){
           row.tr.dataset.status=row.select.value;
           if(positive(row.select.value))count++;
         }
       }
       summary.textContent=(attendance?'참여 '+count+'명 · ':'')+'수정 '+pending().length+'명';
     }
     lookup.oninput=update;complete.input.onchange=update;
     for(const member of d.members){
       const name=member[1],row={name},title=el('strong',name);
       const joined=since[name];
       if(attendance){
         row.initial=statusOf(member[index]);
         row.select=el('select');row.select.setAttribute('aria-label',name+' 참여 상태');
         for(const [v,text] of [['-','미기록'],['ㅇ','참여'],['X','미참여']])row.select.add(new Option(text,v));
         row.select.value=row.initial;
         row.select.disabled=row.initial==='-'&&date<(joined||today);
         row.select.onchange=update;
         row.read=el('span',row.select.disabled?'가입 전':'—');row.match=el('span','—');
         row.tr=grid.add(title,row.read,row.match,row.select);
       }else{
         const last=growth.find(i=>Number.isFinite(member[i])),levelDate=d.dates[last]?.start;
         const current=[member[last],d.levels[levelDate]?.[name],member[checkpoint]];
         row.inputs=['성장도','레벨','공헌도'].map((label,i)=>{
           const input=el('input');input.type='text';input.inputMode='numeric';
           input.setAttribute('aria-label',name+' '+label);
           input.placeholder=fmt(current[i]);
           input.disabled=Boolean(joined&&joined>date)||(i===2&&checkpoint<0);
           input.oninput=update;return input;
         });
         row.tr=grid.add(title,...row.inputs);
       }
       roster.set(name,row);
     }
     if(attendance){
       const upload=el('div',null,'rec-upload'),file=el('input'),text=el('textarea');
       file.type='file';file.multiple=true;file.accept='image/png,image/jpeg,image/webp';
       text.placeholder='스크린샷을 붙여넣거나 닉네임 목록을 입력하세요.';text.setAttribute('aria-label','인식한 닉네임');text.rows=3;
       const threshold=el('select');for(const n of [100,90,80,70,60,50,0])threshold.add(new Option(n?n+'% 이상':'전체',n));threshold.value='0';
       threshold.setAttribute('aria-label','일치도 필터');
       tools.insertBefore(threshold,summary);
       let matches=[];
       const rank=()=>{
         matches=matchRoster(text.value,[...roster.keys()],state.aliases);
         for(const r of roster.values()){r.score=0;r.match.textContent='—';r.read.textContent=r.select.disabled?'가입 전':'—';}
         for(const m of matches){
           const r=roster.get(m.name);r.score=m.score;
           r.read.textContent=m.read;r.match.textContent=m.score+'%';
         }
         for(const r of [...roster.values()].sort((a,b)=>b.score-a.score))grid.body.append(r.tr);
         threshold.value=matches.length?'50':'0';lookup.value='';filter();
         updated.textContent='후보 '+matches.length+'명 · 정확히 일치 '+matches.filter(m=>m.score===100).length+'명';
       };
       const filter=()=>{update();for(const r of roster.values())if((r.score||0)<Number(threshold.value))r.tr.hidden=true;};
       threshold.onchange=filter;
       lookup.oninput=()=>{threshold.value='0';filter();};
       complete.input.onchange=filter;
       for(const r of roster.values())r.select.onchange=filter;
       const exact=btn('100% 일치만 참여에 추가',()=>{
         if(!matches.length){updated.textContent='먼저 명단을 대조하세요.';return;}
         for(const m of matches)if(m.score===100&&!roster.get(m.name).select.disabled)roster.get(m.name).select.value='ㅇ';
         filter();
       });
       text.oninput=()=>{matches=[];exact.disabled=true;updated.textContent='수정한 명단을 다시 대조하세요.';};
       const compare=()=>{rank();exact.disabled=false;};
       const picker=btn('스크린샷 선택',()=>file.click(),'rec-primary');file.hidden=true;
       const korean=checked('한글만 인식');
       async function read(files){
         if(!files.length||reading)return;
         if(files.length>12||files.some(f=>f.size>20*1024*1024)){updated.textContent='한 번에 최대 12장, 한 장당 20MB까지 가능합니다.';return;}
         reading=true;target.disabled=true;picker.disabled=true;text.readOnly=true;
         updated.textContent='문자 인식 준비 중…';
         try{
           const {recognizeGuildImages}=await import('./guild-ocr.js');
           const result=await recognizeGuildImages(files,p=>{updated.textContent='닉네임 읽는 중 '+Math.round(p*100)+'%';},korean.input.checked);
           if(current!==epoch)return;
           text.value=[text.value,result].filter(Boolean).join('\n');
           compare();
           if(!result.trim())updated.textContent='인식된 글자가 없습니다. 이름이 크게 나온 사진이나 명단을 사용하세요.';
         }catch{updated.textContent='사진을 읽지 못했습니다. 다시 시도하거나 닉네임을 입력하세요.';}
         finally{if(current===epoch){reading=false;target.disabled=false;picker.disabled=false;text.readOnly=false;file.value='';}}
       }
       file.onchange=()=>read([...file.files]);
       host.onpaste=e=>{const files=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'));if(files.length){e.preventDefault();read(files);}};
       upload.ondragover=e=>e.preventDefault();
       upload.ondrop=e=>{e.preventDefault();read([...e.dataTransfer.files].filter(f=>f.type.startsWith('image/')));};
       const buttons=el('div',null,'rec-actions');
       buttons.append(file,picker,korean.wrap,btn('명단 대조',compare),exact);
       upload.append(buttons,text,el('small','이미지는 이 기기에서만 읽습니다. 일치도는 글자 유사도이며, 후보를 확인하고 참여 상태를 선택하세요.'),updated);
       editor.append(upload);
     }else{
       host.onpaste=null;
       editor.append(el('p','회색 숫자는 최근 기록입니다. 수정할 값만 입력하세요. 같은 날짜에 저장하면 해당 기록을 수정합니다.'));
     }
     const actions=el('div',null,'rec-actions');
     if(attendance&&!(d.headers[index]==='성물 방어전'&&date<'2026-11-23'))actions.append(complete.wrap);
     const submit=btn('변경 내역 확인',()=>{
       if(reading)return;
       const rows=[];
       for(const r of pending()){
         if(attendance)rows.push({name:r.name,value:r.select.value});
         else{
           const item={name:r.name};
           for(const [i,input] of r.inputs.entries()){
             if(!input.value.trim())continue;
             const raw=input.value.trim();
             if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)){
               lookup.value='';update();input.focus();show('숫자만 입력하세요.',true);return;
             }
             item[['growth','level','contribution'][i]]=Number(raw.replaceAll(',',''));
           }
           rows.push(item);
         }
       }
       review({date,rows,...(attendance?{header:d.headers[index],complete:complete.input.checked}:{})});
     },'rec-primary');
     actions.append(submit);editor.append(tools,grid.wrap,actions);update();
   }
   populate();
 }
 return value=>{
   active=value;
   if(!value){if(!isAdmin())clear();return;}
   if(!state||!dirty)load();
 };
}
