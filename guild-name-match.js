const clean=s=>String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu,'');
function distance(a,b){
 let costs=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=0;i<a.length;i++){
   const row=[i+1];
   for(let j=0;j<b.length;j++)row.push(Math.min(row[j]+1,costs[j+1]+1,costs[j]+(a[i]===b[j]?0:1)));
   costs=row;
 }
 return costs[b.length];
}
function score(a,b){
 if(a===b)return 100;
 const jamoA=a.normalize('NFD'),jamoB=b.normalize('NFD');
 const similarity=(x,y)=>1-distance(x,y)/Math.max(x.length,y.length);
 return Math.round(100*(.78*similarity(jamoA,jamoB)+.22*similarity(a,b)));
}
export function matchRoster(text,names,aliases={}){
 const tokens=new Set(),fragments=new Set();
 for(const line of text.normalize('NFKC').split(/\n/)){
   const words=line.toLowerCase().match(/[\p{L}\d]+/gu)||[];
   for(let i=0;i<words.length;i++){
     const word=words[i];
     if(/\p{L}/u.test(word))tokens.add(word);
     let part=word;
     for(let j=i+1;j<Math.min(i+6,words.length);j++){
       part+=words[j];if(part.length>22)break;
       fragments.add(part);
     }
   }
 }
 const candidates=[];
 for(const name of names){
   const forms=[name,...Object.keys(aliases).filter(key=>aliases[key]===name)];
   let best={name,score:0,read:''};
   for(const form of forms){
     const key=clean(form);if(!key)continue;
     if(tokens.has(key)||fragments.has(key)){
       const exact=tokens.has(key)||/\s/.test(form);
       if(best.score<(exact?100:96))best={name,score:exact?100:96,read:form};
       continue;
     }
     for(const token of tokens){
       if(token.length>1&&token.includes(key)&&key.length>=2){
         if(best.score<93)best={name,score:93,read:token};
         continue;
       }
       if(token.length<2||Math.abs(token.length-key.length)>2)continue;
       const similarity=score(token,key);
       if(similarity>best.score)best={name,score:similarity,read:token};
     }
   }
   if(best.score>=50)candidates.push(best);
 }
 return candidates.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'ko'));
}
