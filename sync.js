// Optional remote for the host. A local file never loads this module.
(async function(){
 const config={
  apiKey:"AIzaSyBQC8EDHMMBA9nRH5jiVRzOEKOBDvXNVCo",
  databaseURL:"https://muzloto-45b9f-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:"muzloto-45b9f",appId:"1:12173150954:web:5aa3fc2395a165e869a593"
 };
 const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
 const status=$(remoteView?'remoteInfo':'pairStatus');
 const say=message=>status.textContent=message;
 let api;
 function connect(){
  if(!api)api=(async()=>{
   const [app,A,D]=await Promise.all(['app','auth','database'].map(name=>import('https://www.gstatic.com/firebasejs/13.5.1/firebase-'+name+'.js')));
   const instance=app.initializeApp(config);
   const auth=A.initializeAuth(instance,{persistence:A.browserSessionPersistence});
   await auth.authStateReady();
   const user=auth.currentUser || (await A.signInAnonymously(auth)).user;
   return {D,db:D.getDatabase(instance),uid:user.uid};
  })();
  return api;
 }
 if(!remoteView){
  const cards=document.createElement('script');cards.src='./digital.js';
  cards.onload=()=>window.installCards({connect,hex});
  cards.onerror=()=>{if(guestView)$('linkState').textContent='Карточка не загрузилась. Обновите страницу.'};
  document.head.append(cards);
  if(guestView)return;
 }
 const fail=e=>{console.warn('Синхронизация',e.code||e.name);say('Нет доступа к сессии. Проверь интернет и создай новое подключение на компьютере.')};
 if(remoteView){
  const button=$('mark');
  button.disabled=true;
  $('remotePlay').disabled=$('remoteCards').disabled=true;
  let connected=false,ready=false,turn='',busy=false,cardsOpen=false,delay=0;
  const refresh=()=>{
   button.disabled=!connected||!ready||busy||Date.now()<delay;
   if(ready)say('Партия № '+game.id.slice(-5)+' · '+game.pos+' из '+game.order.length+' · '+(!connected?'Нет связи':busy?'Жду подтверждения…':'На связи'));
  };
  $('remotePlay').onclick=()=>{cardsOpen=false;go(4);refresh()};
  $('remoteCards').onclick=()=>{cardsOpen=true;go(3)};
  try{
   const {D,db,uid}=await connect(),room=D.ref(db,'rooms/'+location.hash.slice(8));
   const lost=e=>{
    ready=false;refresh();$('remotePlay').onclick=$('remoteCards').onclick=null;$('play').hidden=$('cards').hidden=true;
    $('remotePlay').disabled=$('remoteCards').disabled=true;
    fail(e);
   };
   await D.set(D.child(room,'phone'),uid);
   D.onValue(D.ref(db,'.info/connected'),s=>{connected=s.val()===true;refresh()});
   D.onValue(room,s=>{
    const v=s.val();
    if(!v || v.phone!==uid)return lost(new Error('Closed'));
    if(v.turn===turn)return;
    try{
     const next=JSON.parse(v.payload),changed=next.id!==game?.id;
     game=next;turn=v.turn;ready=true;busy=false;
     if(changed){cardsOpen=false;$('paper').replaceChildren();$('preview').replaceChildren()}
     if(!cardsOpen)go(4);
     else if($('preview').childElementCount===0)go(3);
     $('remotePlay').disabled=$('remoteCards').disabled=false;
     refresh();
    }catch(e){lost(e)}
   },lost);
   button.onclick=async()=>{
    if(button.disabled||!game||game.pos>=game.order.length)return;
    busy=true;delay=Date.now()+1300;refresh();setTimeout(refresh,1350);
    const sent=turn;
    const timeout=setTimeout(()=>{if(sent===turn&&busy)say('Нет подтверждения. Сверь раунд на компьютере и обнови страницу.')},8000);
    try{await D.set(D.child(room,'mark'),sent)}
    catch(e){clearTimeout(timeout);if(sent===turn&&ready){busy=false;refresh();say('Отметка не подтверждена. Сверь раунд на компьютере.')}}
   };
  }catch(e){fail(e)}
  return;
 }
 $('pairing').hidden=false;
 const qr=$('pairQR'),url=$('pairURL'),start=$('pairStart'),stop=$('pairEnd');
 let session=null;
 function close(message){
  const current=session;session=null;
  if(current){
   current.off.forEach(fn=>fn());
   clearTimeout(current.timer);
   current.D.remove(current.room).catch(()=>{});
  }
  qr.hidden=url.hidden=stop.hidden=true;url.value='';qr.width=0;
  start.hidden=start.disabled=false;say(message);
 }
 function packet(s){
  s.turn=hex(16);
  const {picks,out,audio,...view}=game;
  return {payload:JSON.stringify({...view,audio:[]}),turn:s.turn,mark:null};
 }
 window.pushRound=()=>{
  const s=session;
  if(!s)return;
  s.D.update(s.room,packet(s)).catch(e=>{if(session===s){close('');fail(e)}});
 };
 stop.onclick=()=>close('Пульт отключён. Для повторного подключения создай новый QR-код.');
 url.onclick=()=>url.select();
 start.onclick=async()=>{
  if(start.disabled||!game)return;
  start.disabled=true;say('Создаю закрытую сессию…');
  try{
   if(!window.drawLocalQR)await new Promise((ok,no)=>{
    const script=document.createElement('script');script.onload=ok;script.onerror=no;
    script.src='./qr.js';document.head.append(script);
   });
   const {D,db,uid}=await connect(),id=hex(24),room=D.ref(db,'rooms/'+id);

   const s={room,D,off:[]};
   await D.set(room,{host:uid,expires:Date.now()+11*3600000,...packet(s)});
   session=s;
   await D.onDisconnect(room).remove();
   if(session!==s)return;
   window.pushRound();
   s.timer=setTimeout(()=>{if(session===s)close('Время сессии истекло. Подключи телефон заново.')},11*3600000);
   url.value=location.href.split('#')[0]+'#remote='+id;
   window.drawLocalQR(qr,url.value);
   start.hidden=true;stop.hidden=url.hidden=qr.hidden=false;
   say('Отсканируй код своим телефоном. Не показывай ссылку гостям.');
   s.off.push(D.onValue(room,snapshot=>{
    if(session!==s)return;
    const v=snapshot.val();
    if(!v){close('Сессия закрыта. Подключи телефон заново.');return}
    if(v.phone){
     qr.hidden=url.hidden=true;
     say('Телефон привязан · Партия № '+game.id.slice(-5)+' · Сыграно '+game.pos+' из '+game.order.length);
    }
    if(v.mark && v.mark===s.turn){
     if(window.hasClaims?.()||$('play').hidden||$('private').open||game.pos>=game.order.length)window.pushRound();
     else advance(1);
    }
   },e=>{if(session===s){close('');fail(e)}}));
   s.off.push(D.onValue(D.ref(db,'.info/connected'),snap=>{
    if(session===s&&!snap.val())close('Связь прервана. Подключи телефон заново.');
   }));
  }catch(e){close('');fail(e)}
 };
})();
