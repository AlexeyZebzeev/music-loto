const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const {deal,targets,lines,distinctCells,eligible}=Function(html.slice(html.indexOf('function hash('),html.indexOf('const art='))+html.slice(html.indexOf('function completed('),html.indexOf('function showStage('))+';return {deal,targets,lines,distinctCells,eligible}')();
for(const n of [4,6])for(const d of [10,12]){
 const N=n===4?35:40, windows=n===4?[[15,17],[23,25]]:[[17,20],[26,29]];
 let max=0;
 for(let i=0;i<500;i++){
 const start=Date.now(),g=deal({names:Array.from({length:n},(_,j)=>String(j)),songs:Array.from({length:N},(_,j)=>String(j)),id:i+'-999',d,awards:[],out:i%2?[1]:[],picks:i%3?[null,null,0]:[3,2,0]});
 max=Math.max(max,Date.now()-start);
 assert(distinctCells(g.cards));assert.equal(new Set(g.cards.flat()).size,N);
 const rounds=g.cards.map(c=>{
 assert.equal(new Set(c).size,25);assert.equal(c.length,25);
 const finish=lines(5).slice(0,d).map(l=>Math.max(...l.map(k=>c[k]))+1).sort((a,b)=>a-b);
 return [finish[0],finish[1],1+Math.max(...c)]
 });
 const t=targets(g);assert.equal(t[2],N-2);
 t.forEach((v,k)=>{
 if(k<2)assert(v>=windows[k][0]&&v<=windows[k][1]);
 assert.equal(rounds.filter(row=>row[k]<=v).length,1);
 const j=rounds.findIndex(row=>row[k]===v);
 if(g.picks[k]!=null)assert.equal(g.picks[k],j);
 g.pos=v-1;assert(!eligible(g,j));g.pos=v;assert(eligible(g,j));g.awards.push({j,pos:v})
 })
 }
 console.log('PASS',n,d,max)
}
