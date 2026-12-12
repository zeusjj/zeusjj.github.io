import {skillDistribution, skillRates, skillOutcomeDistribution} from './skill-model.js?v=20261212-outcomes';

const form = document.getElementById('skill-settings');
const input = document.getElementById('skill-stock');
const slider = document.getElementById('skill-stock-slider');
const body = document.querySelector('#skill-results tbody');
const error = document.getElementById('skill-error');
const cache = new Map();
const integer = new Intl.NumberFormat('ko-KR');
const decimal = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2, minimumFractionDigits: 2});
const percent = value => decimal.format(value * 100) + '%';
const outcomeBody = document.querySelector('#skill-outcomes tbody');
const outcomeMode = document.getElementById('skill-outcome-mode');

function renderOutcomes(grade, count) {
  outcomeBody.replaceChildren();
  for (let start = 0; start < 10; start++) {
    const row = document.createElement('tr'),heading = document.createElement('th');
    heading.scope = 'row';heading.textContent = start + '강';row.append(heading);
    const probabilities = skillOutcomeDistribution(grade, start, count, outcomeMode.value === 'target' ? start + 1 : 10);
    probabilities.forEach((chance, end) => {
      const cell = document.createElement('td');
      cell.className = end < start ? 'skill-outcome-down' : end > start ? 'skill-outcome-up' : 'skill-outcome-same';
      if (chance === 0) cell.className += ' skill-outcome-zero';
      cell.textContent = chance === 0 ? '0%' : chance < .0001 ? '<0.01%' : percent(chance);
      cell.title = `${start}강 시작 → ${end}강 종료: ${chance === 0 ? '0%' : (chance * 100).toPrecision(8) + '%'}`;
      row.append(cell);
    });
    outcomeBody.append(row);
  }
  document.getElementById('skill-outcome-caption').textContent = `주문서 ${integer.format(count)}개 기준`;
  document.getElementById('skill-outcome-note').textContent = (outcomeMode.value === 'target' ? '각 출발 단계보다 한 단계 높아지면 종료합니다. 그 목표 단계의 확률은 위 표의 완료 확률과 같습니다.' : '보유 주문서 기준으로 끝나는 단계의 확률입니다. 목표에 한 번이라도 도달할 확률과는 다릅니다.') + ' 각 행의 합은 100%이며, 표시 반올림으로 합계에 차이가 날 수 있습니다.';
}

function update() {
  const valid = input.validity.valid;
  input.setAttribute('aria-invalid', String(!valid));
  error.hidden = valid;
  if (!valid) {error.textContent = '보유 주문서는 0~10,000 사이의 정수로 입력해주세요.';body.replaceChildren();outcomeBody.replaceChildren();document.getElementById('skill-outcome-caption').textContent='';document.getElementById('skill-stock-caption').textContent='';return;}
  const grade = form.elements.grade.value;
  const rates=skillRates(grade);
  if (!cache.has(grade)) cache.set(grade, rates.filter(rate=>rate.down>0&&rate.up<1).map(rate=>({...skillDistribution(grade,rate.target-1,rate.target),successProbability:rate.up})));
  body.replaceChildren();
  for (const result of cache.get(grade)) {
    const row = document.createElement('tr');
    const values = [`${result.start} → ${result.target}강`, integer.format(result.successProbability*100)+'%', decimal.format(result.mean) + '개', ...result.quantiles.map(value => integer.format(value) + '개'), percent(result.probability(input.valueAsNumber)), percent(result.overMean), percent(result.overDoubleMean)];
    values.forEach((value, index) => {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      if (index === 0) cell.scope = 'row';
      if (index === 2) cell.className = 'collection-mean';
      if (index === 6) cell.className = 'skill-budget-chance';
      cell.textContent = value;
      row.append(cell);
    });
    body.append(row);
  }
  document.getElementById('skill-stock-caption').textContent = `보유 ${integer.format(input.valueAsNumber)}개 기준`;
  renderOutcomes(grade, input.valueAsNumber);
  const ratesBody = document.querySelector('#skill-rates tbody');
  ratesBody.replaceChildren();
  for (const rate of rates.filter(rate=>rate.up<1)) {
    const row = document.createElement('tr');
    [rate.target + '강 도전', rate.up, rate.stay, rate.down].forEach((value, index) => {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      if (index === 0) cell.scope = 'row';
      cell.textContent = index === 0 ? value : Math.round(value * 100) + '%';
      row.append(cell);
    });
    ratesBody.append(row);
  }
}
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('change', update);
input.addEventListener('input', () => {if (input.validity.valid) slider.value = Math.min(Number(slider.max), input.valueAsNumber);update();});
slider.addEventListener('input', () => {input.value = slider.value;update();});
outcomeMode.addEventListener('change', update);
form.addEventListener('reset', () => requestAnimationFrame(() => {outcomeMode.value='stock';update();}));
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
