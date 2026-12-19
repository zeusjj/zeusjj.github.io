const dayMs=86400000;
export const koreaDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const shiftDay=(day,offset)=>new Date(Date.parse(day+'T00:00:00Z')+offset*dayMs).toISOString().slice(0,10);
export function weekStart(day){return shiftDay(day,-((new Date(day+'T00:00:00Z').getUTCDay()+6)%7));}
// Raid scoring retains its original Sunday cycle, independent of the report calendar.
function raidWeekStart(day){const date=new Date(day+'T00:00:00Z');return shiftDay(day,-date.getUTCDay());}
const numeric=value=>typeof value==='number'&&Number.isFinite(value);
const status=value=>{const text=String(value??'').toUpperCase();return ['O','ㅇ'].includes(text)?'yes':text==='X'?'no':null;};
export const isGuildActivity=header=>/레이드|제전$|점령전|공성전|성물 방어전/.test(header)&&!/기여/.test(header);
export const isRelicDefense=header=>/성물 방어전/.test(header);
export function columns(data,match,through=koreaDay()){
  return data.headers.flatMap((header,index)=>{const date=data.dates?.[index]?.start;return match(header)&&/^\d{4}-\d{2}-\d{2}$/.test(date||'')&&date<=through&&data.members.some(row=>numeric(row[index]))?[{header,index,date,end:data.dates[index].end}]:[];}).sort((a,b)=>a.date.localeCompare(b.date)||a.index-b.index);
}
export function ranked(entries){
  const sorted=entries.filter(entry=>numeric(entry.value)).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'ko'));
  let rank=0;
  return sorted.map((entry,index)=>{if(index===0||Math.abs(sorted[index-1].value-entry.value)>1e-9)rank=index+1;const joint=(index>0&&Math.abs(sorted[index-1].value-entry.value)<=1e-9)||(index+1<sorted.length&&Math.abs(sorted[index+1].value-entry.value)<=1e-9);return {...entry,rank,joint,total:sorted.length};});
}
export function events(data,through=koreaDay()){
  return data.headers.flatMap((header,index)=>{
    const period=data.dates?.[index],date=isRelicDefense(header)?period?.end||period?.start:period?.start;
    if(!isGuildActivity(header)||!date||date>through)return [];
    const eligible=data.members.flatMap(row=>{const value=status(row[index]);return value?[{name:row[data.headers.indexOf('닉네임')],status:value}]:[];});
    return eligible.length?[{header,index,date,eligible,attended:eligible.filter(row=>row.status==='yes').length}]:[];
  }).sort((a,b)=>b.date.localeCompare(a.date)||b.index-a.index);
}
export function crossesRejoin(data,name,from,to){
  return (data.memberRejoins?.[name]??[]).some(day=>from<day&&day<=to);
}
export function growthSeries(data,row,through=koreaDay()){
  return columns(data,h=>h==='성장도 기록',through).filter(c=>numeric(row[c.index])).map(c=>({date:c.date,value:row[c.index]}));
}
export function guildGrowthSeries(data,through=koreaDay()){
  return columns(data,h=>h==='성장도 기록',through).map(column=>{
    const values=data.members.map(row=>row[column.index]).filter(numeric);
    return {date:column.date,value:values.reduce((sum,value)=>sum+value,0)/values.length,count:values.length};
  });
}
export function participationPeriods(data,through=koreaDay(),activities=events(data,through)){
  if(!activities.length)return [];
  const from=shiftDay(through,-27),anchor=raidWeekStart(from),count=Math.round((Date.parse(raidWeekStart(through))-Date.parse(anchor))/dayMs/7)+1;
  return Array.from({length:count},(_,i)=>{
    const week=shiftDay(anchor,i*7),weekEnd=shiftDay(week,6),start=week<from?from:week,end=weekEnd>through?through:weekEnd;
    const held=activities.filter(event=>event.date>=start&&event.date<=end);
    const scheduled=data.headers.flatMap((header,index)=>{const period=data.dates?.[index],date=isRelicDefense(header)?period?.end||period?.start:period?.start;return isGuildActivity(header)&&date>=week&&date<=weekEnd?[{header,index,date}]:[];});
    const hasDefense=scheduled.some(event=>isRelicDefense(event.header));
    const main=held.filter(event=>!isRelicDefense(event.header));
    // Use the complete week's split, but never count future/out-of-window events.
    const mainCount=scheduled.filter(event=>!isRelicDefense(event.header)).length,defenseCount=scheduled.filter(event=>isRelicDefense(event.header)).length;
    const weightedEvents=scheduled.filter(event=>event.date>=start&&event.date<=end).map(event=>({...event,weight:isRelicDefense(event.header)?5/defenseCount:(hasDefense?20:25)/mainCount}));
    return {start,end,events:weightedEvents,capacity:weightedEvents.reduce((sum,event)=>sum+event.weight,0),hasDefense,ambiguous:new Set(main.map(event=>event.date)).size>1};
  }).filter(period=>period.events.length);
}
export function weightedParticipation(data,through=koreaDay(),activities=events(data,through)){
  const nameIndex=data.headers.indexOf('닉네임'),periods=participationPeriods(data,through,activities);
  if(!activities.length)return {lastDate:null,periods:[],rows:[]};
  const capacity=periods.reduce((sum,period)=>sum+period.capacity,0);
  const rows=data.members.map(row=>{
    const breakdown=periods.map(period=>{
      const values=period.events.map(event=>event.pending?null:status(row[event.index])),attended=values.filter(value=>value==='yes').length,missing=values.filter(value=>value===null).length;
      return {...period,attended,missing,total:values.length,points:period.ambiguous?null:period.events.reduce((sum,event,i)=>sum+(values[i]==='yes'?event.weight:0),0)};
    });
    const needsReview=breakdown.some(period=>period.ambiguous);
    return {name:row[nameIndex],score:needsReview||!capacity?null:breakdown.reduce((sum,period)=>sum+period.points,0)/capacity*100,breakdown,incomplete:breakdown.some(period=>period.missing),needsReview};
  });
  return {lastDate:activities[0].date,start:shiftDay(through,-27),end:through,capacity,periods,rows};
}
export const growthTopPercent=record=>record&&record.total>0?record.rank/record.total*100:null;
export function target(data){
  const block=data.rules?.match(/\[성장 목표\]([\s\S]*?)(?:\n\[|$)/)?.[1]||'';
  return {growth:Number(block.match(/성장도\s*([\d,]+)/)?.[1]?.replaceAll(',',''))||null,level:Number(block.match(/Lv\.\s*(\d+)/)?.[1])||null,deadline:block.match(/\(~\s*([^)]*)\)/)?.[1]||''};
}
export function overview(data,through=koreaDay()){
  const nameIndex=data.headers.indexOf('닉네임'),classIndex=data.headers.indexOf('클래스');
  const latest=columns(data,h=>h==='성장도 기록',through).at(-1);
  const baseline=latest?columns(data,h=>h==='성장도 기록',shiftDay(latest.date,-7)).at(-1):null;
  const contribution=columns(data,h=>/공헌/.test(h),through).at(-1);
  const contributions=columns(data,h=>/^\d+차 제전 기여$/.test(h),through);
  const festival=contributions.at(-1);
  const season=column=>{const title=column.header.replace(/ 기여$/,''),event=data.headers.findIndex((h,c)=>c>column.index&&h===title),date=data.dates?.[event]?.start||column.date;return Math.floor((Date.parse(date)-Date.parse('2026-10-04'))/(28*dayMs));};
  const festivalColumns=festival?contributions.filter(column=>season(column)===season(festival)):[];
  const festivalRanks=ranked(data.members.flatMap(row=>{const values=festivalColumns.map(column=>row[column.index]).filter(numeric);return values.length?[{name:row[nameIndex],value:values.reduce((sum,value)=>sum+value,0)}]:[];}));
  const metric=column=>column?ranked(data.members.flatMap(row=>{const value=column.header==='성장도 기록'?growthSeries(data,row,through).at(-1)?.value:row[column.index];return numeric(value)?[{name:row[nameIndex],value}]:[];})):[];
  const matched=latest&&baseline?data.members.filter(row=>numeric(row[latest.index])&&numeric(row[baseline.index])&&row[baseline.index]>0&&!crossesRejoin(data,row[nameIndex],baseline.date,latest.date)):[];
  const changes=matched.map(row=>({name:row[nameIndex],value:row[latest.index]-row[baseline.index],previous:row[baseline.index],current:row[latest.index]}));
  const activities=events(data,through);
  const weighted=weightedParticipation(data,through);
  const participation=ranked(data.members.flatMap(row=>{const eligible=activities.flatMap(event=>{const value=status(row[event.index]);return value?[value]:[];});const attended=eligible.filter(s=>s==='yes').length;return eligible.length?[{name:row[nameIndex],value:attended/eligible.length*100,attended,eligible:eligible.length}]:[];}));
  return {nameIndex,classIndex,latest,baseline,contribution,festival,festivalColumns,activities,weighted,target:target(data),rankings:{growth:metric(latest),contribution:metric(contribution),festival:festivalRanks,increase:ranked(changes),rate:ranked(changes.map(row=>({...row,value:row.value/row.previous*100}))),participation,weighted:ranked(weighted.rows.map(row=>({name:row.name,value:row.score})))}};
}
export function weeklyOverview(data,start,through=koreaDay()){
  const end=shiftDay(start,6),until=end<through?end:through,base=shiftDay(start,-1);
  const report=overview(data,until),nameIndex=report.nameIndex;
  const last=columns(data,h=>h==='성장도 기록',until).at(-1);
  const previous=columns(data,h=>h==='성장도 기록',base).at(-1);
  const growth=last&&last.date>=start?ranked(data.members.flatMap(row=>{
    const series=growthSeries(data,row,until),current=series.at(-1);
    const prior=series.filter(entry=>entry.date<start).at(-1)||series.find(entry=>entry.date>=start),previous=prior&&current&&crossesRejoin(data,row[nameIndex],prior.date,current.date)?series.find(entry=>entry.date>=start&&!crossesRejoin(data,row[nameIndex],entry.date,current.date)):prior;
    return current&&previous&&current.date!==previous.date?[{name:row[nameIndex],value:current.value-previous.value,previous:previous.value}]:[];
  })):[];
  const growthRates=ranked(growth.filter(row=>row.previous>0).map(row=>({name:row.name,value:row.value/row.previous*100})));
  const contribution=columns(data,h=>/공헌/.test(h),until).filter(c=>c.date>=start).at(-1);
  const contributionRanks=contribution?ranked(data.members.filter(row=>numeric(row[contribution.index])).map(row=>({name:row[nameIndex],value:row[contribution.index]}))):[];
  const activities=report.activities.filter(event=>event.date>=start&&event.date<=until);
  const eligible=activities.reduce((n,event)=>n+event.eligible.length,0),attended=activities.reduce((n,event)=>n+event.attended,0);
  const current=row=>growthSeries(data,row,until).at(-1);
  const goal=report.target,goalRows=data.members.filter(row=>current(row)&&Number.isInteger(data.levels?.[current(row).date]?.[row[nameIndex]]));
  const achieved=goalRows.filter(row=>(!goal.growth||current(row).value>=goal.growth)&&(!goal.level||data.levels[current(row).date][row[nameIndex]]>=goal.level)).length;
  const goalAttendanceWeeks=Array.from({length:3},(_,i)=>{
    const from=shiftDay(start,-i*7),to=shiftDay(from,6);
    return report.activities.filter(event=>event.date>=from&&event.date<=to);
  });
  const goalAchievers=data.members.flatMap(row=>{
    if(!goal.growth&&!goal.level)return [];
    const absentThreeWeeks=goalAttendanceWeeks.every(held=>held.length>0&&held.every(event=>status(row[event.index])==='no'));
    if(absentThreeWeeks)return [];
    const name=row[nameIndex],series=growthSeries(data,row,until),baseline=series.filter(entry=>entry.date<=base).at(-1),current=series.at(-1);
    if(baseline&&current&&crossesRejoin(data,name,baseline.date,current.date))return [];
    const levelAt=entry=>entry?data.levels?.[entry.date]?.[name]:null;
    const meets=entry=>{
      if(!entry)return null;
      const level=levelAt(entry);
      if((goal.growth&&entry.value<goal.growth)||(goal.level&&Number.isInteger(level)&&level<goal.level))return false;
      if(goal.level&&!Number.isInteger(level))return null;
      return true;
    };
    if(meets(baseline)!==false||meets(current)!==true)return [];
    const first=series.find(entry=>entry.date>=start&&meets(entry)===true);
    return first?[{name,date:first.date,previousDate:baseline.date,previousGrowth:baseline.value,growth:first.value,previousLevel:levelAt(baseline)??null,level:levelAt(first)??null}]:[];
  }).sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name,'ko'));
  const participationRows=data.members.flatMap(row=>{
    const values=activities.map(event=>status(row[event.index])).filter(Boolean);
    if(!values.length)return [];
    const name=row[nameIndex],value=values.filter(value=>value==='yes').length/values.length*100;
    const latest=current(row),level=latest?data.levels?.[latest.date]?.[name]:null;
    const goalKnown=!!(goal.growth||goal.level)&&(!goal.growth||numeric(latest?.value))&&(!goal.level||Number.isInteger(level));
    const goalAchieved=goalKnown?(!goal.growth||latest.value>=goal.growth)&&(!goal.level||level>=goal.level):null;
    return [{name,value,goalAchieved}];
  }).sort((a,b)=>a.value-b.value||a.name.localeCompare(b.name,'ko'));
  const allEvents=data.headers.flatMap((header,index)=>{const period=data.dates?.[index],date=isRelicDefense(header)?period?.end||period?.start:period?.start;return isGuildActivity(header)&&date>=start&&date<=end&&date>through?[{header,date}]:[];});
  const distributions=(data.distribution||[]).filter(group=>{const number=group.title.match(/(\d+)차/)?.[1],index=data.headers.indexOf(number+'차 레이드'),date=data.dates?.[index]?.start;return date>=start&&date<=end;});
  return {start,end,until,last,previous,growth,growthRates,contribution,contributionRanks,activities,eligible,attended,goal,goalRows:goalRows.length,achieved,goalAchievers,participationRows,upcoming:allEvents,distributions,report};
}
export function weeks(data,through=koreaDay()){
  const dates=data.headers.flatMap((h,i)=>{const date=data.dates?.[i]?.start;return date&&date<=through&&data.members.some(row=>numeric(row[i])||status(row[i]))?[weekStart(date)]:[];});
  return [...new Set([weekStart(through),...dates])].sort().reverse();
}
