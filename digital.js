// The guest QR never contains the host remote token or the track order.
window.installCards=async function({connect,hex}){
 const button=(label,action)=>{const b=el('button',label);b.onclick=action;return b};
 const goals=['1 линия','2 линии','Вся карточка','Игра завершена'];
 const palette={court:['#106345','#dceee0'],math:['#195894','#e1efff'],salon:['#774095','#f5e6fa'],garden:['#a94411','#fff0d6']};
 const empty='0'.repeat(25);
 if(guestView){
  const root=$('player'),info=t=>$('linkState').textContent=t;
  let live=false,ended=false,refresh=()=>{},seat=null;
  function end(){
   ended=true;root.replaceChildren();info('Сессия закрыта или место освобождено. Попросите ведущего показать QR и подключитесь снова.')
  }
  try{
   const {D,db,uid}=await connect(),room=D.ref(db,'tables/'+location.hash.slice(7));
   const at=p=>D.child(room,p);
   D.onValue(D.ref(db,'.info/connected'),s=>{live=!!s.val();refresh()});
   const lobby=(await D.get(at('lobby'))).val();
   if(!lobby)return end();
   const seats=el('div','');seats.id='seats';
   root.append(el('h2','Кинолото · 5×5'),el('p','Выберите своё имя. Место закрепится за этим браузером.'),seats);
   const key='ticket:'+location.hash;
   async function take(j){
    if(ended||seat!==null)return;
    seat=j;info('Открываю карточку…');
    try{await D.set(at('seats/'+j+'/uid'),uid)}
    catch{seat=null;info('Место занято или сессия закрыта. Уточните у ведущего.');return}
    save(key,j);
    D.onValue(at('seats/'+j+'/card'),s=>{
     if(!s.exists())return end();
     if(!ended&&seats.isConnected)display(j,s.val());
    },end)
   }
   lobby.names.forEach((name,j)=>seats.append(button(name,()=>take(j))));
   info('Нужен интернет для передачи «Бинго!».');
   const previous=read(key);
   if(Number.isInteger(previous)&&lobby.names[previous])take(previous);
   function display(j,card){
    const cache='tiles:'+lobby.id+':'+j;
    let mask=read(cache),state=null,pending=false,waiting=false,message='';
    if(!/^[01]{25}$/.test(mask))mask=empty;
    const crest=el('div',''),title=el('div',''),score=el('div',''),goal=el('span',''),total=el('span',''),tiles=el('div','');
    crest.className='crest';score.className='score';tiles.id='tiles';
    const theme=styles.find(t=>t[0]===card.theme)||styles[0];
    const colors=palette[theme[0]]||theme.slice(2,4);
    decorate($('ticket'),[null,null,...colors]);
    title.append(el('small','✦ КИНОЛОТО   /   2027'),el('strong',lobby.names[j]),el('span','Новогодний холодец'));
    crest.append(title);crest.insertAdjacentHTML('beforeend',picture(theme[0]));
    score.append(goal,total);
    const call=button('Бинго!',async()=>{
     if(call.disabled)return;
     pending=true;message='';refresh();
     try{
      await D.set(at('seats/'+j+'/claim'),{mask,turn:state.turn,time:D.serverTimestamp()});
     }catch{message='Заявка не принята. Сверьте раунд и повторите.'}
     finally{pending=false;refresh()}
    });
    call.className='call';
    const wish=el('p',card.wish);wish.className='wish';
    root.replaceChildren(crest,score,tiles,el('p','Нажмите на фильм, чтобы отметить. Ещё раз — снять.'),call,wish);
    card.labels.forEach((name,i)=>{
     const tile=button(name,()=>{
      mask=mask.slice(0,i)+(mask[i]==='1'?'0':'1')+mask.slice(i+1);
      save(cache,mask);tile.setAttribute('aria-pressed',mask[i]==='1');navigator.vibrate?.(16);refresh()
     });
     tile.setAttribute('aria-pressed',mask[i]==='1');tiles.append(tile)
    });
    refresh=()=>{
     if(ended)return;
     const won=state?.winners?.includes(j);
     goal.textContent=state?goals[state.stage]+' · '+state.pos+'/35':'Кинолото';
     total.textContent=mask.split('1').length-1+' из 25';
     call.disabled=!live||!state||pending||waiting||won||state.stage===3;
     call.textContent=won?'Приз получен!':waiting||pending?'Ведущий проверяет…':state?.stage===3?'Игра завершена':'Бинго!';
     info(!live?'Нет связи. Отметки остаются на телефоне.':message||'На связи · Отметки видны ведущему при нажатии «Бинго!»')
    };
    refresh();
    D.onValue(at('stage'),s=>{state=s.val();if(!state)return end();refresh()},end);
    D.onValue(at('seats/'+j+'/claim'),s=>{
     if(waiting&&!s.exists())message='Проверка завершена. Следите за объявлением ведущего.';
     waiting=s.exists();refresh()
    },end)
   }
  }catch{info('Не удалось открыть карточки. Проверьте ссылку и подключение.')}
  return
 }

 const start=$('shareCards'),status=t=>$('shareStatus').textContent=t;
 let session=null;
 const supported=()=>game?.fullGold&&game.films&&game.names.length===4&&game.order.length===35;
 window.refreshGuests=()=>{$('guests').hidden=page!==4||!supported()};
 window.refreshGuests();
 function close(msg){
  const s=session;session=null;window.digitalActive=false;
  if(s){s.off.forEach(fn=>fn());clearTimeout(s.timer);s.D.remove(s.room).catch(()=>{})}
  $('shared').hidden=true;$('guestURL').value='';$('guestQR').width=0;
  $('requests').replaceChildren();$('connectedSeats').replaceChildren();
  start.hidden=start.disabled=false;status(msg);if(page===4&&game)showGame()
 }
 $('paperMode').onclick=()=>{
  if(!session||confirm('Закрыть подключение всех игроков?'))close('Бумажные карточки · проверка у ведущего.')
 };
 $('guestURL').onclick=()=>$('guestURL').select();
 function stage(s){
  s.turn=hex(16);
  return {turn:s.turn,pos:game.pos,stage:game.awards.length,winners:game.awards.map(a=>a.j)}
 }
 window.syncCards=()=>{
  const s=session;if(!s)return;
  if(game!==s.game)return close('Партия изменилась. Создайте новый QR.');
  const changes={stage:stage(s)};
  game.names.forEach((_,j)=>changes['seats/'+j+'/claim']=null);
  s.D.update(s.room,changes).catch(()=>{if(s===session)close('Ошибка синхронизации. Подключите игроков снова.')})
 };
 function render(s,v){
  const list=$('connectedSeats'),requests=$('requests');
  list.replaceChildren();requests.replaceChildren();
  const players=game.names.map((name,j)=>({...v.seats[j],name,j}));
  const count=players.filter(p=>p.uid).length;
  status('Занято мест · '+count+'/4. Перед следующим раундом проверьте заявки.');
  if(count===4)$('invite').open=false;
  for(const p of players){
   const b=button(p.name+(p.uid?' ✓':' · ждём'),()=>{
    if(!confirm('Освободить место для повторного входа?'))return;
    s.D.update(s.D.child(s.room,'seats/'+p.j),{uid:null,claim:null}).catch(()=>error('Нет связи'))
   });
   b.disabled=!p.uid;b.className='secondary';list.append(b)
  }
  for(const {j,name,claim} of players.filter(p=>p.claim?.turn===s.turn).sort((a,b)=>a.claim.time-b.claim.time)){
   const k=game.awards.length,card=game.cards[j],hit=i=>claim.mask[i]==='1'&&card[i]<game.pos;
   const bad=card.filter((t,i)=>claim.mask[i]==='1'&&t>=game.pos).map(t=>answerFor(game,game.order[t]));
   const n=lines(5).slice(0,game.d).filter(l=>l.every(hit)).length;
   const valid=eligible(game,j)&&(k===2?card.every((_,i)=>hit(i)):n>k);
   const box=el('div','');
   box.append(el('strong',name+' · Бинго!'),el('p','Верных клеток — '+card.filter((_,i)=>hit(i)).length+'/25 · Линий — '+n));
   if(bad.length)box.append(el('p','Ещё не звучали — '+bad.join(', ')));
   if(valid)box.append(button('Подтвердить приз',()=>{
    if(s!==session||claim.turn!==s.turn||!eligible(game,j)||!confirm(medals[k]+' — '+name+'?'))return;
    game.awards.push({j,pos:game.pos});persist();showGame()
   }));
   else box.append(el('p',game.out?.includes(j)?'Вне зачёта':'Условия приза не выполнены'));
   box.append(button('Отклонить',()=>s.D.remove(s.D.child(s.room,'seats/'+j+'/claim')).catch(()=>error('Нет связи'))));
   requests.append(box)
  }
 }
 window.hasClaims=()=>!!session&&!!$('requests').childElementCount;
 start.onclick=async()=>{
  if(!supported()||start.disabled||session)return;
  const g=game;start.disabled=true;status('Подключение…');
  try{
   if(!window.drawLocalQR)await new Promise((ok,no)=>{
    const lib=el('script','');lib.src='./qr.js';lib.onload=ok;lib.onerror=no;document.head.append(lib)
   });
   const {D,db,uid}=await connect(),id=hex(24),room=D.ref(db,'tables/'+id);
   if(g!==game)return close('Откройте новую партию.');
   const s={D,room,game:g,off:[]};session=s;
   const seats=g.cards.map((c,j)=>({card:{...designFor(g.designs?.[j],j),labels:c.map(t=>answerFor(g,g.order[t]))}}));
   await D.set(room,{host:uid,expires:Date.now()+11*3600000,lobby:{names:g.names,id:g.id},seats,stage:stage(s)});
   if(session!==s)return;
   await D.onDisconnect(room).remove();
   if(session!==s)return;
   window.digitalActive=true;showGame();
   $('pairing').open=false;
   $('guestURL').value=location.href.split('#')[0]+'#guest='+id;
   window.drawLocalQR($('guestQR'),$('guestURL').value);
   $('shared').hidden=false;start.hidden=true;$('invite').open=true;
   s.timer=setTimeout(()=>{if(session===s)close('Сессия истекла.')},11*3600000);
   const lost=()=>{if(session===s)close('Связь прервана. Создайте новый QR.')};
   s.off.push(D.onValue(room,snap=>{
    if(s!==session)return;
    if(!snap.exists())return lost();
    render(s,snap.val())
   },lost));
   s.off.push(D.onValue(D.ref(db,'.info/connected'),snap=>{if(!snap.val())lost()}))
  }catch{close('Нет доступа. Проверьте интернет и публикацию правил Firebase для tables.')}
 }
}
