import {skillDistribution, skillRates, skillOutcomeDistribution} from './skill-model.js?v=20261212-outcomes';

const form = document.getElementById('skill-settings');
const input = document.getElementById('skill-stock');
const startInput = document.getElementById('skill-start');
const body = document.querySelector('#skill-results tbody');
const error = document.getElementById('skill-error');
const cache = new Map();
const integer = new Intl.NumberFormat('ko-KR');
const decimal = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2, minimumFractionDigits: 2});
const percent = value => value <= 0 ? '0%' : value >= 1 ? '100%' : value < .0001 ? '<0.01%' : value > .9999 ? '>99.99%' : decimal.format(value * 100) + '%';
const outcomeBody = document.querySelector('#skill-outcomes tbody');
const outcomeMode = document.getElementById('skill-outcome-mode');
const comparison = document.getElementById('skill-compare');
const answer = document.getElementById('skill-answer');
const gradeNames = {normal: '일반', advanced: '고급', rare: '희귀·영웅·전설'};
const put = (id, value) => { document.getElementById(id).textContent = value; };

function distribution(grade, start) {
  const key = `${grade}:${start}`;
  if (!cache.has(key)) cache.set(key, skillDistribution(grade, start, start + 1));
  return cache.get(key);
}

function direction(start, end) {
  return end < start ? 'down' : end > start ? 'up' : 'same';
}

function preciseChance(start, end, chance) {
  return `${start}강 시작 → ${end}강 종료: ${chance === 0 ? '0%' : (chance * 100).toPrecision(8) + '%'}`;
}

function renderAnswer(grade, start, count) {
  const result = distribution(grade, start);
  const target = start + 1;
  const stopAt = outcomeMode.value === 'target' ? target : 10;
  const probabilities = skillOutcomeDistribution(grade, start, count, stopAt);
  const lower = probabilities.slice(0, start).reduce((sum, chance) => sum + chance, 0);
  const higher = probabilities.slice(start + 1).reduce((sum, chance) => sum + chance, 0);
  const stopNote = outcomeMode.value === 'target'
    ? `${target}강 도달 또는 주문서 소진 시 종료`
    : '주문서를 모두 사용하되, 10강에 도달하면 종료';

  put('skill-context', `${gradeNames[grade]} · ${start}강 시작 · 주문서 ${integer.format(count)}개`);
  put('skill-goal-heading', `${target}강 도달 확률`);
  put('skill-goal-chance', percent(result.probability(count)));
  put('skill-goal-note', count === 0
    ? '주문서가 없어 현재 강화 단계에서 종료합니다.'
    : outcomeMode.value === 'target' || target === 10
      ? `${target}강에 도달하면 강화를 멈춥니다.`
      : `${target}강에 한 번이라도 도달할 확률입니다. 계속 강화하면 다시 하락할 수 있습니다.`);
  put('skill-mean', decimal.format(result.mean) + '개');
  put('skill-median', integer.format(result.quantiles[1]) + '개');
  put('skill-upper', integer.format(result.quantiles[2]) + '개');
  put('skill-outcome-caption', `${start}강 · ${integer.format(count)}개 기준`);
  put('skill-stop-note', stopNote);
  put('skill-lower', percent(lower));
  put('skill-same', percent(probabilities[start]));
  put('skill-higher', percent(higher));
  put('skill-quarter', integer.format(result.quantiles[0]) + '개');
  put('skill-over-mean', percent(result.overMean));
  put('skill-over-double', percent(result.overDoubleMean));
  put('skill-stat-context', `${gradeNames[grade]} · ${start} → ${target}강 · 하락 후 복구 소모 포함`);
  put('skill-stock-caption', `보유 ${integer.format(count)}개 기준`);
  put('skill-matrix-context', `${gradeNames[grade]} · 주문서 ${integer.format(count)}개 · ${outcomeMode.options[outcomeMode.selectedIndex].text} · 10강 도달 시 종료`);

  const bars = document.getElementById('skill-outcome-bars');
  bars.replaceChildren();
  probabilities.forEach((chance, end) => {
    if (chance === 0) return;
    const row = document.createElement('div');
    row.className = 'skill-outcome-row';
    row.dataset.direction = direction(start, end);
    row.dataset.level = end;
    row.setAttribute('role', 'listitem');
    row.title = preciseChance(start, end, chance);
    const level = document.createElement('span');
    level.textContent = `${end}강`;
    const kind = document.createElement('span');
    kind.className = 'skill-outcome-kind';
    kind.textContent = end < start ? '하락' : end > start ? '상승' : '현재';
    const track = document.createElement('div');
    track.className = 'skill-bar-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('div');
    fill.className = 'skill-bar-fill';
    fill.style.width = `${Math.max(0, Math.min(100, chance * 100))}%`;
    track.append(fill);
    const value = document.createElement('strong');
    value.textContent = percent(chance);
    row.append(level, kind, track, value);
    bars.append(row);
  });
  put('skill-live-result', `${gradeNames[grade]}, ${start}강, 주문서 ${integer.format(count)}개. ${target}강 도달 ${percent(result.probability(count))}. 종료 시 현재보다 하락 ${percent(lower)}, 상승 ${percent(higher)}.`);
}

function renderComparison(grade, count) {
  body.replaceChildren();
  for (let start = 0; start < 10; start++) {
    const result = distribution(grade, start);
    const row = document.createElement('tr');
    row.dataset.selected = String(start === Number(startInput.value));
    const heading = document.createElement('th');
    heading.scope = 'row';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'skill-stage-button';
    button.dataset.start = start;
    button.textContent = `${start} → ${start + 1}강`;
    button.setAttribute('aria-label', `${start}강 출발 결과 보기`);
    button.setAttribute('aria-pressed', row.dataset.selected);
    heading.append(button);
    row.append(heading);
    const values = [percent(result.probability(count)), decimal.format(result.mean) + '개', integer.format(result.quantiles[1]) + '개', integer.format(result.quantiles[2]) + '개'];
    values.forEach(value => {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    });
    body.append(row);
  }
  renderOutcomes(grade, count);
}

function renderOutcomes(grade, count) {
  outcomeBody.replaceChildren();
  for (let start = 0; start < 10; start++) {
    const row = document.createElement('tr'),heading = document.createElement('th');
    heading.scope = 'row';heading.textContent = start + '강';row.append(heading);
    row.dataset.selected = String(start === Number(startInput.value));
    const probabilities = skillOutcomeDistribution(grade, start, count, outcomeMode.value === 'target' ? start + 1 : 10);
    probabilities.forEach((chance, end) => {
      const cell = document.createElement('td');
      cell.className = end < start ? 'skill-outcome-down' : end > start ? 'skill-outcome-up' : 'skill-outcome-same';
      if (chance === 0) cell.className += ' skill-outcome-zero';
      cell.textContent = chance === 0 ? '—' : percent(chance);
      cell.title = preciseChance(start, end, chance);
      cell.setAttribute('aria-label', cell.title);
      row.append(cell);
    });
    outcomeBody.append(row);
  }
}

function renderRates(grade, start) {
  const ratesBody = document.querySelector('#skill-rates tbody');
  put('skill-rate-grade', gradeNames[grade]);
  ratesBody.replaceChildren();
  for (const rate of skillRates(grade)) {
    const row = document.createElement('tr');
    row.dataset.selected = String(rate.target === start + 1);
    [`${rate.target - 1} → ${rate.target}강`, rate.up, rate.stay, rate.down].forEach((value, index) => {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      if (index === 0) cell.scope = 'row';
      cell.textContent = index === 0 ? value : Math.round(value * 100) + '%';
      if (value === 0) cell.className = 'skill-rate-zero';
      row.append(cell);
    });
    ratesBody.append(row);
  }
}

function update() {
  const grade = form.elements.grade.value;
  const start = Number(startInput.value);
  renderRates(grade, start);
  const valid = input.validity.valid;
  input.setAttribute('aria-invalid', String(!valid));
  error.hidden = valid;
  answer.hidden = !valid;
  document.getElementById('skill-stat-details').hidden = !valid;
  comparison.hidden = !valid;
  if (!valid) {
    error.textContent = '주문서 개수는 0~10,000 사이의 정수로 입력해 주세요.';
    body.replaceChildren();outcomeBody.replaceChildren();
    put('skill-live-result', '주문서 개수를 확인해 주세요.');
    return;
  }
  renderAnswer(grade, start, input.valueAsNumber);
  if (comparison.open) renderComparison(grade, input.valueAsNumber);
}
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('change', update);
input.addEventListener('input', update);
comparison.addEventListener('toggle', () => {
  if (comparison.open && input.validity.valid) renderComparison(form.elements.grade.value, input.valueAsNumber);
});
body.addEventListener('click', event => {
  const button = event.target.closest('[data-start]');
  if (!button) return;
  startInput.value = button.dataset.start;
  update();
  body.querySelector(`[data-start="${startInput.value}"]`).focus({preventScroll: true});
});
form.addEventListener('reset', () => requestAnimationFrame(update));
update();

const toolTabs = [...document.querySelectorAll('[data-calculator]')];
const toolTabStorageKey = 'guild-tool-tab-v1';
const shareButton = document.getElementById('calculator-share');
const shareStatus = document.getElementById('calculator-share-status');
let shareTimer;
function linkedCalculator() {
  const parts = location.hash.slice(1).split('/');
  return parts.length >= 2 && parts[0] === 'tools' ? toolTabs.find(tab => tab.dataset.calculator === parts[1]) : null;
}
function selectCalculator(button, persist = true) {
  for (const tab of toolTabs) {
    const active = tab === button;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
  document.getElementById('calculator-heading').textContent = button.querySelector('span').textContent;
  clearTimeout(shareTimer);shareStatus.textContent='';shareButton.title='링크 복사';shareButton.setAttribute('aria-label',button.querySelector('span').textContent+' 링크 복사');
  if (persist) {try {localStorage.setItem(toolTabStorageKey, button.dataset.calculator);} catch {}}
  if (persist && location.hash.split('/')[0] === '#tools' && location.hash.split('/')[1]!==button.dataset.calculator) history.replaceState(null, '', '#tools/' + button.dataset.calculator);
  window.dispatchEvent(new Event('guild-calculator-change'));
}
let savedTab;
try {savedTab = toolTabs.find(tab => tab.dataset.calculator === localStorage.getItem(toolTabStorageKey));} catch {}
const initialTab=linkedCalculator()||savedTab;
if(initialTab)selectCalculator(initialTab);
window.addEventListener('hashchange',()=>{const linked=linkedCalculator();if(linked)selectCalculator(linked);});
shareButton.addEventListener('click',async()=>{
  const selected=toolTabs.find(tab=>tab.getAttribute('aria-selected')==='true');
  const url=selected.dataset.calculator==='midas'?new URL('https://zeusjj.github.io/#tools/midas'):selected.dataset.calculator==='probabilities'?new URL('https://zeusjj.github.io/share/probabilities/'):new URL('/share/tools/'+selected.dataset.calculator,noticesApi);url.searchParams.set('v','1');
  if(selected.dataset.calculator==='probabilities'&&location.hash.split('/')[2])url.searchParams.set('table',location.hash.split('/')[2]);
  try{
    try{await navigator.clipboard.writeText(url.href);}catch{
      const input=document.createElement('textarea');input.value=url.href;input.readOnly=true;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
      let copied=false;try{copied=document.execCommand('copy');}finally{input.remove();shareButton.focus({preventScroll:true});}if(!copied)throw new Error('clipboard');
    }
    if(selected.getAttribute('aria-selected')!=='true')return;
    shareStatus.textContent='링크를 복사했습니다.';shareButton.title='복사 완료';
    shareTimer=setTimeout(()=>{shareStatus.textContent='';shareButton.title='링크 복사';},2500);
  }catch{window.prompt('편의 기능 공유 링크',url.href);}
});
for (const [index, tab] of toolTabs.entries()) {
  tab.addEventListener('click', () => selectCalculator(tab));
  tab.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % toolTabs.length;
    else if (event.key === 'ArrowLeft') next = (index + toolTabs.length - 1) % toolTabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = toolTabs.length - 1;
    else return;
    event.preventDefault();selectCalculator(toolTabs[next]);toolTabs[next].focus();
  });
}
