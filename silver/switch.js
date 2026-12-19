(() => {
  const key = 'guild-layout-v1';
  const bar = document.querySelector('.workspace-bar');
  const control = document.createElement('div');
  control.id = 'layout-switch';
  control.setAttribute('role','group');
  control.setAttribute('aria-label','홈페이지 디자인');
  control.innerHTML = '<button type="button" aria-pressed="true">OLD</button><button type="button" aria-pressed="false">NEW</button>';
  bar.append(control);

  let module, desired = false;
  async function switchTo(useNew, save) {
    desired = useNew;
    if (useNew) {
      control.setAttribute('aria-busy','true');
      try {
        module ??= await import('./report-layout.js?v=20261219-groups');
        await module.ready;
        if (!desired) return;
        module.show(control);
      } catch (error) {
        console.error('새 화면을 열 수 없습니다.', error);
        module?.hide();
        bar.append(control);
        control.title='새 화면을 불러오지 못했습니다. 다시 시도해 주세요.';
        return;
      } finally {
        control.removeAttribute('aria-busy');
      }
    } else {
      module?.hide();
      bar.append(control);
    }
    document.documentElement.classList.toggle('silver-on', useNew);
    control.removeAttribute('title');
    control.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed', String(i===Number(useNew))));
    if (save) {
      try { localStorage.setItem(key,useNew?'new':'old'); } catch {}
    }
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('guild-theme-change'));
    if(save)requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'}));
  }
  control.addEventListener('click', event=>{
    if (event.target.tagName !== 'BUTTON') return;
    const next = event.target.textContent==='NEW';
    if (next !== desired || control.title) switchTo(next,true);
  });
  try { if (localStorage.getItem(key)==='new') switchTo(true,false); } catch {}
})();
