// Run with node tests/digital.cjs. In-memory transport, not a Firebase rules test.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),code=fs.readFileSync('digital.js','utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const shared=slice('const norm=', 'const art=')+slice('const styles=', 'function entries(')+slice('function decorate(','function people(')+slice('function completed','function showStage')+slice('function answerFor','function hostLabel');
const {deal,targets,eligible}=Function(shared+';return {deal,targets,eligible}')();
const game=deal({names:['A','B','C','D'],songs:Array.from({length:35},(_,i)=>'track'+i),
 films:Array.from({length:35},(_,i)=>'film'+i),out:[0],awards:[],d:12,id:'123-456'});
const db={'.info':{connected:true}},listeners=[];
const path=k=>k.split('/'),get=k=>path(k).reduce((a,p)=>a?.[p],db);
const snap=k=>({val:()=>structuredClone(get(k)),exists:()=>get(k)!=null});
function put(k,v){
 const parts=path(k),last=parts.pop();
 parts.reduce((a,p)=>a[p]??={},db)[last]=structuredClone(v)
}
function notify(){for(const [k,f] of listeners)f(snap(k))}
const D={ref:(_,k)=>k,child:(k,c)=>k+'/'+c,serverTimestamp:()=>Date.now(),
 get:async k=>snap(k),onValue(k,f){listeners.push([k,f]);f(snap(k));return ()=>{}},
 onDisconnect:()=>({remove:async()=>{}}),async set(k,v){put(k,v);notify()},
 async remove(k){put(k,null);notify()},async update(k,v){for(const [p,a] of Object.entries(v))put(k+'/'+p,a);notify()}};
function el(tag,textContent){return {tag,textContent,children:[],style:{setProperty(){}},
 get childElementCount(){return this.children.length},setAttribute(k,v){this[k]=String(v)},
 append(...nodes){this.children.push(...nodes);nodes.forEach(n=>n.isConnected=true)},
 replaceChildren(...nodes){this.children.forEach(n=>n.isConnected=false);this.children=[];this.append(...nodes)},insertAdjacentHTML(){}}}
let count=0;
async function client(uid,hash='',cache={}){
 const nodes={},$=id=>nodes[id]??=el('div','');
 const ctx={page:4,el,$,guestView:!!hash,location:{hash,href:'https://example.test/'},game:hash?null:game,
 navigator:{},save:(k,v)=>cache[k]=v,read:k=>cache[k],confirm:()=>true,showGame(){},drawLocalQR(){},
 setTimeout:()=>0,clearTimeout(){},persist:()=>ctx.syncCards()};
 ctx.window=ctx;
 vm.runInNewContext(shared+code,ctx);
 await ctx.installCards({connect:async()=>({D,uid,db}),hex:()=>String(++count).padStart(48,'0')});
 return ctx
}
(async()=>{
 const host=await client('host'),$=host.$;
 await $('shareCards').onclick();
 const hash=new URL($('guestURL').value).hash;
 const phones=[],cache=[];
 for(let i=0;i<4;i++){
  const c=await client(i,hash,cache[i]={});
  await c.$('player').children[2].children[i].onclick();phones.push(c)
 }
 const tiles=i=>phones[i].$('player').children[2].children;
 const call=i=>phones[i].$('player').children[4].onclick();
 const request=()=>$('requests').children[0];
 for(let i=0;i<4;i++)assert.deepEqual(tiles(i).map(t=>t.textContent),game.cards[i].map(t=>game.films[game.songs.indexOf(game.order[t])]));
 tiles(1)[0].onclick();assert.equal(tiles(1)[0]['aria-pressed'],'true');
 phones[1]=await client(1,hash,cache[1]);await new Promise(r=>setImmediate(r));
 assert.equal(tiles(1)[0]['aria-pressed'],'true');tiles(1)[0].onclick();assert.equal(tiles(1)[0]['aria-pressed'],'false');
 tiles(0).forEach(t=>t.onclick());await call(0);
 assert.match(request().children[2].textContent,/Ещё не звучали/);
 assert.equal(request().children.at(-2).textContent,'Вне зачёта');await request().children.at(-1).onclick();
 for(const pos of targets(game)){
  game.pos=pos;host.syncCards();
  const i=game.cards.findIndex((_,j)=>eligible(game,j));
  await call(i);assert.equal(request().children.at(-2).textContent,'Условия приза не выполнены');
  await request().children.at(-1).onclick();
  tiles(i).forEach((t,k)=>{if(game.cards[i][k]<pos)t.onclick()});
  await call(i);assert(host.hasClaims());
  assert.equal(request().children.at(-2).textContent,'Подтвердить приз');
  request().children.at(-2).onclick();assert(!host.hasClaims())
 }
 assert.equal(game.awards.length,3);console.log('PASS digital')
})()
