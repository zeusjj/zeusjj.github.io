(() => {
  const badge=document.getElementById('history-menu-new');
  const api='https://zeusjj-guild-tips.e049eed7-30f4-430d-991a-7eef07fecebb.chatgpt.site/api/guild-history';
  const day=86400000;
  let dates=[],expiryTimer,generation=0,inflight='';
  const identity=()=>window.GuildAuth?.expiresAt>Date.now()?window.GuildAuth.user?.username:null;
  function render(){
    clearTimeout(expiryTimer);const now=Date.now();
    const recent=identity()?dates.filter(time=>Number.isFinite(time)&&time<=now&&time>now-day):[];
    badge.hidden=!recent.length;
    if(recent.length)expiryTimer=setTimeout(render,Math.min(...recent)+day-now+20);
  }
  function accept(entries){dates=entries.flatMap(entry=>[entry.created_at,entry.updated_at]).map(value=>new Date(value).getTime());render();}
  async function refresh(){
    const user=identity();if(!user){generation++;inflight='';dates=[];render();return;}
    if(inflight===user)return;
    const current=++generation;inflight=user;
    try{
      const response=await fetch(api,{headers:window.GuildAuth.headers(),cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw new Error('History unavailable');const data=await response.json();
      if(current===generation&&identity()===user&&Array.isArray(data.entries))accept(data.entries);
    }catch{if(current===generation)render();}finally{if(current===generation)inflight='';}
  }
  window.addEventListener('guild-auth-change',()=>{dates=[];render();refresh();});
  window.addEventListener('guild-history-loaded',event=>{if(identity()){generation++;inflight='';accept(event.detail.entries);}});
  document.addEventListener('visibilitychange',()=>{render();if(!document.hidden)refresh();});
  setInterval(()=>{render();if(!document.hidden)refresh();},300000);
  refresh();
})();
