(() => {
  const $=selector=>document.querySelector(selector);
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  const editor=window.GuildSectionEditor;
  const canEdit=()=>window.GuildAuth?.user?.isAdmin&&window.GuildAuth.expiresAt>Date.now();
  const days='월화수목금토일';
  // Stable keys from site-sections retain their editor even when a title changes.
  const roleByKey=new Map([['운영 추가 섹션 3','schedule'],['운영 추가 섹션 4','allocation'],['성장 목표','goals']]);
  const host=$('#rule-content'),manager=el('dialog',null,'policy-manager');
  manager.setAttribute('aria-label','운영 정책 관리');
  document.body.append(manager);
  const manage=el('button','정책 관리','secondary-button');
  manage.type='button';manage.hidden=true;
  $('#admin .notice-actions').prepend(manage);
  manage.onclick=()=>{if(canEdit())manager.showModal()};
  manager.onclick=e=>{if(e.target===manager)manager.close()};
  let selected='intro',entries=[];
  function compact(text){
    return text.trim().replace(/^[-▶]\s*/,'').replace(/\s*(?:->|→)\s*/g,' → ').replace(/\s+/g,' ');
  }
  function scheduleRows(text){
    const rows=[];
    let extra=false;
    for(const raw of text.split(/\r?\n/)){
      const value=compact(raw);if(!value)continue;
      const m=value.match(/^([월화수목금토일])요일\s+(\d{1,2}:\d{2})\s+(.+)$/);
      if(!m){
        if(/부계정|추가 일정/.test(value))extra=true;
        rows.push({note:value,extra});continue;
      }
      rows.push({day:m[1],time:m[2],name:m[3],extra});
    }
    return rows.filter(r=>!r.extra&&!r.note).sort((a,b)=>days.indexOf(a.day)-days.indexOf(b.day)).concat(rows.filter(r=>!r.extra&&r.note),rows.filter(r=>r.extra));
  }
  function weeklySchedule(){
    const saved=editor?.getBody('운영 추가 섹션 3','');
    return scheduleRows(saved).filter(r=>!r.note&&!r.extra);
  }
  function drawSchedule(text,parent){
    for(const row of scheduleRows(text)){
      if(row.note){parent.append(el('p',row.note,'policy-note-line'));continue}
      const line=el('div',null,'policy-day'+(row.extra?' secondary-day':''));
      line.append(el('b',row.day+'요일'),el('time',row.time),el('span',row.name));
      parent.append(line);
    }
  }
  function linkedLine(node,value){
    const link=value.match(/https:\/\/open\.kakao\.com\/o\/[a-zA-Z0-9]+/);
    if(!link){node.textContent=value;return}
    const a=el('a',value.slice(0,link.index).replace(/[:：]\s*$/,'').trim()||'카카오톡 열기','policy-contact');
    a.href=link[0];a.target='_blank';a.rel='noopener noreferrer';
    node.append(a,value.slice(link.index+link[0].length));
  }
  function drawBody(key,text,parent){
    const role=roleByKey.get(key);
    if(role==='schedule'){drawSchedule(text,parent);return}
    const lines=text.trim().split(/\r?\n/).filter(l=>l.trim());
    for(const line of lines){
      const part=compact(line);
      const pair=role==='allocation'&&part.match(/^([^:：]+?)\s*[:：]\s*(.+)$/);
      if(pair){
        const row=el('div',null,'policy-pair');
        row.append(el('b',pair[1]),el('span',pair[2]));parent.append(row);continue;
      }
      const p=el('p',null,line.trim().startsWith('-')&&!part.includes('https://')?'bullet':'');
      linkedLine(p,part);parent.append(p);
    }
  }
  function preview(key,text,parent){
    if(!entries.some(r=>r.key===key))return false;
    const pane=el('div',null,'policy-text');drawBody(key,text,pane);parent.append(pane);return true;
  }
  // Keep the original text format so old versions still restore without migration.
  function editFields(key,body){
    const label=body.parentElement;
    label.parentElement.querySelector('.policy-fields')?.remove();
    label.hidden=false;
    const role=roleByKey.get(key),schedule=role==='schedule',goal=role==='goals';
    if(!schedule&&!goal&&role!=='allocation')return;
    const box=el('fieldset',null,'policy-fields'),rows=el('div');
    const add=el('button',goal?'목표 추가':schedule?'일정 추가':'조건 추가','secondary-button');
    const raw=el('button','원문 편집','secondary-button');
    const actions=el('div',null,'policy-fields-actions');
    add.type=raw.type='button';actions.append(add,raw);
    box.append(el('legend',goal?'레벨 · 성장도 · 마감일':schedule?'요일별 일정':'분배 조건'),rows,actions);
    label.before(box);label.hidden=true;
    let note;
    const sync=()=>{
      body.value=Array.from(rows.children,node=>node.serialize()).join('\n\n');
      if(note?.value.trim())body.value+='\n\n'+(/부계정|추가 일정/.test(note.value)?'':'부계정 길드 일정\n')+note.value;
      body.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const field=(type,name,value)=>{
      const input=el(type==='textarea'?'textarea':'input');
      if(type!=='textarea')input.type=type;
      input.setAttribute('aria-label',name);input.placeholder=name;input.value=value||'';
      return input;
    };
    function append(item={}){
      const row=el('div',null,'policy-field-row'),remove=el('button','×','secondary-button');
      remove.type='button';remove.setAttribute('aria-label','행 삭제');
      remove.onclick=()=>{row.remove();sync()};
      if(item.note){
        const input=field('text','안내',item.note);row.append(input);row.serialize=()=>input.value;
      }else if(goal){
        const level=field('number','레벨',item.level),value=field('number','성장도',item.value);
        const deadline=field('text','마감일',item.deadline);
        level.min=value.min='1';level.required=value.required=true;deadline.placeholder='월/일';
        deadline.pattern='(?:[0-9]{4}/)?(?:0?[1-9]|1[0-2])/(?:0?[1-9]|[12][0-9]|3[01])';
        deadline.title='월/일 또는 연도/월/일';
        row.classList.add('goal-row');row.append(level,value,deadline);
        row.serialize=()=>'Lv.'+level.value+' · 성장도 '+(value.value?Number(value.value).toLocaleString('ko-KR'):'')+(deadline.value?' (~'+deadline.value+')':'');
      }else if(schedule){
        const day=el('select'),time=field('time','시간',item.time||'21:00'),name=field('text','콘텐츠',item.name);
        day.setAttribute('aria-label','요일');
        for(const d of days)day.add(new Option(d+'요일',d));
        day.value=item.day||'월';time.required=name.required=true;
        row.classList.add('schedule-row');row.append(day,time,name);
        row.serialize=()=>day.value+'요일 '+time.value+' '+name.value;
      }else{
        const name=field('text','항목',item.label),value=field('textarea','조건',item.value);
        name.required=value.required=true;value.rows=2;
        row.classList.add('allocation-row');row.append(name,value);
        row.serialize=()=>name.value+' : '+value.value.replace(/\r?\n/g,' ');
      }
      row.append(remove);rows.append(row);return row;
    }
    if(goal){
      for(const line of body.value.split(/\r?\n/).filter(line=>line.trim())){
        const match=line.trim().match(/^Lv\.\s*(\d+)\s*·\s*성장도\s*([\d,]+)\s*(?:\(\s*~\s*([\d/.-]+)\s*\))?$/);
        append(match?{level:match[1],value:match[2].replaceAll(',',''),deadline:match[3]?.replace(/[.-]/g,'/')}:{note:line});
      }
    }else if(schedule){
      const lines=body.value.split(/\r?\n/),start=lines.findIndex(v=>/부계정|추가 일정/.test(v));
      for(const item of scheduleRows(body.value).filter(r=>!r.extra))append(item);
      note=field('textarea','부계정 길드 일정',start<0?'':lines.slice(start).join('\n'));
      const extra=el('label','부계정 길드 일정');extra.append(note);box.append(extra);
      if(!note.value)note.placeholder='부계정 길드 일정은 여기에 입력하세요.';
      note.rows=3;
    }else{
      for(const line of body.value.split(/\r?\n/).filter(line=>line.trim())){
        const pair=line.match(/^([^:：]+?)\s*[:：]\s*(.+)$/);
        append(pair?{label:pair[1],value:pair[2]}:{note:line});
      }
    }
    box.addEventListener('input',sync);
    raw.onclick=()=>{box.remove();label.hidden=false;body.focus()};
    add.onclick=()=>{
      const row=append();
      if(goal)rows.prepend(row);
      row.querySelector('input,select').focus();
    };
  }
  function section(item){
    const block=el('section',null,'policy-block'),heading=el('h2',item.title),body=el('div',null,'policy-text');
    if(item.role==='schedule'||item.key==='시간')block.classList.add('policy-schedule');
    block.append(heading,body);
    editor?.decorate(block,item.key);
    if(item.role==='allocation'&&heading.firstChild?.textContent.trim()==='분배 룰')heading.firstChild.textContent='통합 분배 룰';
    if(item.role==='goals'){
      const parts=item.body.trim().split(/\n(?=\s*Lv\.)/);
      drawBody(item.key,parts.shift(),body);
      if(parts.length){
        const history=el('details');history.append(el('summary','이전 성장 목표'));
        drawBody(item.key,parts.join('\n'),history);body.append(history);
      }
    }else drawBody(item.key,item.body,body);
    item.label=heading.textContent.trim();
    return block;
  }
  function adminList(){
    manage.hidden=!canEdit();
    manager.replaceChildren();
    if(!canEdit()){if(manager.open)manager.close();return}
    const box=el('div'),heading=el('h2','운영 정책 관리'),close=el('button','닫기','secondary-button');
    close.onclick=()=>manager.close();heading.append(close);box.append(heading);
    for(const item of entries){
      const link=el('button',item.label||item.title,'policy-edit-row');
      const action=item.add?'추가':!item.body.trim()?'비공개 · 편집':'편집';
      link.append(el('span',action+' ↗'));link.onclick=()=>editor.open(item.key);box.append(link);
    }
    box.append(el('p','편집 창에서 미리보기와 변경 이력을 확인할 수 있습니다. 추가한 항목은 본문을 비워 저장하면 공개 화면에서 사라집니다.'));
    manager.append(box);
  }
  function render(text){
    const base=new Map();
    for(const part of text.split(/\r?\n(?=\[)/)){
      const match=part.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);if(match)base.set(match[1],match[2].trim());
    }
    const extra=editor?.getAdditionalSections()??{all:[],nextIndex:1};
    entries=[];
    const push=(key,tab,title=key,body=base.get(key))=>{
      if(body!==undefined)entries.push({key,title,body,tab,role:roleByKey.get(key)});
    };
    const added=extra.all??[];
    const addSlot=(item,tab)=>{
      if(!item)return;
      editor.registerPolicy(item.key,'추가 안내','');
      push(item.key,tab,item.title,item.body);
    };
    const slot=n=>added.find(r=>r.index===n);
    push('길드 운영 방향성','intro');
    if(slot(3))addSlot(slot(3),'intro');
    else push('시간','intro','콘텐츠 시간');
    addSlot(slot(1),'intro');
    push('단톡방','intro');
    push('성장 목표','activity');
    push('길드원 활동 기준','activity');
    push('인터','activity');
    addSlot(slot(2),'activity');
    addSlot(slot(4),'allocation');
    for(const item of added.filter(r=>r.index>4))addSlot(item,'activity');
    if(extra.nextIndex<=50&&canEdit()){
      const key='운영 추가 섹션 '+extra.nextIndex;
      editor.registerPolicy(key,'새 안내','');entries.push({key,title:'새 항목',add:true,body:''});
    }
    const nav=el('div',null,'policy-tabs');
    nav.setAttribute('role','group');nav.setAttribute('aria-label','운영 정책 항목');
    const pages=[];
    function select(id){
      selected=id;
      for(const part of pages){
        part.button.setAttribute('aria-pressed',String(part.id===id));
        part.page.hidden=part.id!==id;
      }
    }
    for(const [id,title] of [['intro','가입 안내'],['activity','활동 기준'],['allocation','통합 분배 룰']]){
      const items=entries.filter(item=>item.tab===id&&item.body.trim());
      if(!items.length)continue;
      const page=el('div',null,'policy-page policy-'+id),button=el('button',title);
      page.id='policy-panel-'+id;button.setAttribute('aria-controls',page.id);
      for(const item of items)page.append(section(item));
      button.onclick=()=>select(id);nav.append(button);pages.push({id,page,button});
    }
    host.replaceChildren(nav,...pages.map(p=>p.page));
    select(pages.some(p=>p.id===selected)?selected:'intro');adminList();
  }
  window.addEventListener('guild-auth-change',adminList);
  window.GuildPolicy={render,weeklySchedule,preview,editFields,editLabel:key=>{
    const item=entries.find(e=>e.key===key);
    return item?.add?'새 항목 추가':item?(item.label||item.title)+' 편집':'';
  }};
})();
