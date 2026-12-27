// Rooms for 2 to 10 people. Each person writes only their own document, rooms/<code>/side/t<team>.
// The host's document carries the shared game (auction, squads, fixtures, results). Others send numbered requests in acts.
// Matches in a round run side by side. When two people meet, their two pages share that match between them:
// the state carries a version, and only one page may write the next one (the batting side's; at the toss, its winner's).
let DB=null,USER=null,ROOM=null,UID=null,net=null,rooms=[],roomErr='',netReady=false;
const sideDoc=t=>DB.doc(`rooms/${net.code}/side/t${t}`),isHost=()=>net?.seat=='host',live=()=>!!net&&net.vs!=null;
const esc=s=>String(s).replace(/[&<>"'`]/g,c=>'&#'+c.charCodeAt(0)+';');
// Everything from other people is untrusted: no string in it may carry markup.
const clean=o=>JSON.parse(JSON.stringify(o),(k,v)=>typeof v=='string'?v.replace(/&/g,'and').replace(/[<>"'`]/g,''):v);
const okTeam=t=>Number.isInteger(t)&&t>=0&&t<NT;
function pack(g){const{players,me,match,toss,...r}=g;return{...r,phase:['auction','pick'].includes(g.phase)?g.phase:'hub',price:Object.fromEntries(players.filter(p=>p.price).map(p=>[p.id,p.price]))}}
// Takes in the host's shared game without disturbing a match being played on this page
function merge(d){const{price,...g}=clean(d),fresh=!G;if(fresh)G={players:makePlayers(),me:net.t,match:null};const local=['match','toss'].includes(G.phase)?G.phase:'';delete g.match;delete g.toss;delete g.me;delete g.players;delete G.champ;const pend=net.out.xi;Object.assign(G,g);if(local)G.phase=local;for(const k in price)if(G.players[k])G.players[k].price=+price[k];
 for(const k in net.out.done)if(G.fx[k])G.fx[k].res??=net.out.done[k];if(pend&&G.teams[G.me]&&!(net.out.acts||[]).every(a=>a.n<=(G.ack[G.me]||0)))G.teams[G.me].xi=pend}
const ballKey=()=>G?.match?[G.match.fi,G.match.cur,G.match.inn[G.match.cur].del||0].join('-'):'';
async function initNet(){try{const c=window.claude;if(!c?.use)throw 0;const lim=new Promise(r=>setTimeout(()=>r(null),20000)),use=n=>Promise.race([c.use(n).catch(()=>null),lim]);[DB,USER,ROOM]=await Promise.all(['db','user','room'].map(use));UID=await USER?.id()||null}catch{DB=null}
 netReady=true;if(DB){DB.collection('rooms').orderBy('at','desc').limit(30).onSnapshot(s=>{rooms=s.docs.map(d=>({code:d.id,...clean(d.data())})).filter(r=>r.v==2&&okTeam(r.team));if(!G&&!net)drawRooms()},e=>{roomErr='The room list is not available right now.';if(!G&&!net)drawRooms()});
  let k=null;try{k=JSON.parse(sessionStorage.getItem('gg-room'))}catch{}if(k?.code&&okTeam(k.t)&&!G&&!net)resume(k.code,k.seat,k.t)}if(!G&&!net)start()}
// one write at a time, always the newest content
async function write(){const n=net;if(!n)return;n.dirty=true;if(n.writing)return;n.writing=true;let fail=0;while(n.dirty&&net==n){n.dirty=false;try{await DB.doc(`rooms/${n.code}/side/t${n.t}`).set(JSON.parse(JSON.stringify(n.out)));if(n.trouble){n.trouble='';netBar()}fail=0}catch(e){n.dirty=true;n.trouble=e?.code=='invalid_argument'?'You can view this page but not save to it. Ask the owner for Contributor access.':'Connection trouble. Trying again.';netBar();if(++fail>40)break;await new Promise(r=>setTimeout(r,800+Math.random()*900))}}n.writing=false}
// the host shares the game
function push(){if(!isHost()||!G)return;net.v++;net.out.v=net.v;net.out.g=pack(G);net.out.tl=G.phase=='auction'&&tm.k==lotKey(G.auc)?Math.max(0,Math.round(tm.left)):BIDT;write()}
// a match in progress on this page: shared with the opponent, or kept so that a reload can pick it up
function pushM(last){if(!net||!G)return;const o=net.out;o.mv=(o.mv||0)+1;o.m=G.match;o.toss=G.toss||null;o.mfi=net.mfi;o.vs=net.vs;if(last!==undefined)o.last=last;write()}
function sendAct(a){if(isHost()){hostAct(a,G.me);return}const o=net.out;o.acts=[...(o.acts||[]).filter(x=>x.n>(G.ack[G.me]||0)),{n:++net.an,...a}].slice(-30);write()}
const newCode=()=>Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[ri(0,30)]).join('');
function enter(code,seat,room,t){net={code,seat,room,t,v:0,an:0,out:{acts:[],done:{}},writing:false,trouble:'',here:null,seats:{},subs:{},inb:{},vs:null,mfi:null,offs:[]};try{sessionStorage.setItem('gg-room',JSON.stringify({code,seat,t}))}catch{}}
async function createRoom(){if(!DB||net)return;roomErr='';const code=newCode(),room={v:2,host:UID,nm:cfg.name,team:cfg.t,n:cfg.n,p:cfg.p,overs:cfg.ov,diff:cfg.d,best:cfg.best,open:true,at:Date.now()};
 try{await DB.doc('rooms/'+code).set(room)}catch(e){roomErr=e?.code=='invalid_argument'?'You need Contributor access to this page to create a room.':'The room could not be created. Try again.';return drawRooms()}
 for(const r of rooms)if(r.host==UID&&Date.now()-r.at>2592e5){for(let t=0;t<NT;t++)for(const p of['side','seat'])DB.doc(`rooms/${r.code}/${p}/t${t}`).delete().catch(()=>{});DB.doc('rooms/'+r.code).delete().catch(()=>{})}
 enter(code,'host',room,cfg.t);connect();show()}
async function joinRoom(code){code=code.trim().toUpperCase();roomErr='';if(!DB||net)return;if(!/^[A-Z0-9]{5}$/.test(code)){roomErr='A room code has five letters or numbers.';return drawRooms()}
 try{const s=await DB.doc('rooms/'+code).get();if(!s.exists||s.data().v!=2)throw{m:'No room has that code. Check it with the person who made it.'};const room=clean(s.data()),t=cfg.t,taken=`${TEAMS[t].n} is taken in that room. Choose another team above, then join.`;
  if(!room.open&&UID&&room.who?.[t]==UID)return resume(code,t==room.team?'host':'guest',t);if(!room.open)throw{m:'That auction has already started.'};if(room.team==t)throw{m:taken};
  const seats=(await DB.collection(`rooms/${code}/seat`).get()).docs,seat=DB.doc(`rooms/${code}/seat/t${t}`);if(seats.length>=room.p-1)throw{m:'That room is full.'};
  const l=await seat.acquire({holder:(UID||'anon')+Math.random().toString(36).slice(2),ttlMs:5000});if(!l.acquired)throw{m:'Someone else is taking that team. Try again in a moment.'};
  const cur=await seat.get();if(cur.data()?.at)throw{m:taken};await seat.set({id:UID,nm:cfg.name,at:Date.now()});enter(code,'guest',room,t);connect();show()}
 catch(e){roomErr=e.m||(e?.code=='invalid_argument'?'You need Contributor access to this page to join a room.':'The room could not be joined. Try again.');drawRooms()}}
async function resume(code,seat,t){if(net)return;try{const s=await DB.doc('rooms/'+code).get();if(!s.exists)throw 0;const room=clean(s.data());enter(code,seat,room,t);const n=net,[a,b]=await Promise.all([sideDoc(t).get(),sideDoc(room.team).get()]),mine=a.data(),hd=b.data();if(net!=n)return;
  if(mine){n.out=JSON.parse(JSON.stringify(mine));n.out.done??={};delete n.out.left;n.an=Math.max(0,...(mine.acts||[]).map(x=>x.n))}
  if(hd?.g){n.v=hd.v;merge(hd.g);n.an=Math.max(n.an,G.ack[t]||0);if(seat=='host'&&!G.hum.includes(t))G.hum.push(t);await restore()}
  if(net!=n)return;connect();if(mine?.left)write();show();if(live()&&G.phase=='match'&&n.out.ball?.key==ballKey()&&inn().bw==G.me){busy='sent';S.tip='Waiting for the batter';lock()}else if(G?.phase=='match'&&innDone(inn())&&!live())after()}
 catch{try{sessionStorage.removeItem('gg-room')}catch{}net=null;G=null;show()}}
// back into a match that was in progress when this page closed
async function restore(){const o=net.out,f=G.fx[o.mfi];if(!f||f.res||!(o.m||o.toss)&&o.vs==null)return;net.mfi=o.mfi;net.vs=o.vs??null;let src=o;if(net.vs!=null){const d=(await sideDoc(net.vs).get()).data();if(d?.mfi==o.mfi&&(d.mv||0)>(o.mv||0))src=d}
 const c=clean({m:src.m||null,toss:src.toss||null});o.mv=src.mv;if(c.m){G.match=c.m;G.phase='match'}else if(c.toss){G.toss=c.toss;G.phase='toss'}else{net.vs=null;net.mfi=null}}
function watch(t){const n=net;if(n.subs[t]||t==n.t)return;n.subs[t]=DB.doc(`rooms/${n.code}/side/t${t}`).onSnapshot(s=>{if(net==n&&s.exists){n.inb[t]=s.data();pump()}},netErr(n));n.offs.push(n.subs[t])}
const netErr=n=>()=>{n.trouble='The connection to this room has ended. Reload the page to rejoin.';if(net==n)netBar()};
function connect(){const n=net;
 if(n.seat=='guest')watch(n.room.team);else if(G)[...new Set(G.hum.concat(Object.keys(n.room.who||{}).map(Number)))].filter(okTeam).forEach(watch);
 if(!G){n.offs.push(DB.collection(`rooms/${n.code}/seat`).onSnapshot(s=>{if(net!=n||G)return;n.seats={};for(const d of s.docs){const t=+d.id.slice(1);if(okTeam(t)&&t!=n.room.team&&d.data()?.at)n.seats[t]={id:d.data().id,nm:tidy(d.data().nm),at:+d.data().at}}if(isHost()&&Object.keys(n.seats).length>=n.room.p-1)beginRoom();else show()},netErr(n)));
  if(n.seat=='guest')n.offs.push(DB.doc('rooms/'+n.code).onSnapshot(s=>{if(net==n&&!G&&!s.exists&&!s.metadata?.fromCache){dropNet();roomErr='The host closed that room.';show()}},()=>{}))}
 ROOM?.join('g-'+n.code.toLowerCase()).then(r=>{if(net!=n)return r.leave();n.live=r;r.presence({t:n.t});n.offs.push(r.onPeers(c=>{n.here=new Set(c.peers.map(p=>p.presence.t));netBar()},()=>{}))}).catch(()=>{});
 n.iv=setInterval(pump,250)}
function beginRoom(){if(G||!isHost())return;const r=net.room,seats=Object.entries(net.seats).sort((a,b)=>a[1].at-b[1].at).slice(0,r.p-1),hum=[r.team,...seats.map(([t])=>+t)],act=[...hum,...shuf(TEAMS.map((_,i)=>i).filter(i=>!hum.includes(i))).slice(0,Math.max(0,r.n-hum.length))];
 G=newGame(r.team,r.overs,r.diff,{act,hum,best:r.best,names:Object.fromEntries([[r.team,tidy(r.nm)],...seats.map(([t,s])=>[t,s.nm])])});hum.forEach(watch);net.room={...r,open:false,who:Object.fromEntries([[r.team,r.host],...seats.map(([t,s])=>[t,s.id])].filter(([,id])=>id))};DB.doc('rooms/'+net.code).set(net.room).catch(()=>{});push();show();scrollTo(0,0)}
function dropNet(){const n=net;if(!n)return;net=null;clearInterval(n.iv);n.offs.forEach(f=>f());n.live?.leave().catch(()=>{});try{sessionStorage.removeItem('gg-room')}catch{}netBar()}
async function leaveRoom(){const n=net;if(!n)return;const d=DB.doc(`rooms/${n.code}/side/t${n.t}`),o=JSON.parse(JSON.stringify({...n.out,left:true})),empty=!G;dropNet();try{if(empty)await DB.doc(n.seat=='host'?'rooms/'+n.code:`rooms/${n.code}/seat/t${n.t}`).delete();else await d.set(o)}catch{}}
// carry on alone from the last shared state
function takeOver(){dropNet();G.hum=[G.me];G.bot=[];if(busy=='sent')busy=false;speed=1;if(G.phase=='toss'){const w=G.toss.win;if(w!=G.me)startToss(R()<.5)}if(G.phase=='pick')endAuction(G);if(G.phase=='hub'&&G.champ==null&&!curFx())closeRound(roundNow());save();show()}
// play the rest of this one match against the computer
function goSolo(){if(!live())return;net.vs=null;net.out.solo=net.mfi;if(busy=='sent')busy=false;if(G.phase=='toss'&&G.toss.win!=G.me)return startToss(R()<.5);pushM(null);netBar();show()}
let pumping=false;
function pump(){const n=net;if(!n)return;
 if(isHost()&&G)for(const t in n.inb){const s=n.inb[t],k=+t;for(const a of s.acts||[])if(a.n>(G.ack[k]||0)){G.ack[k]=a.n;hostAct(clean(a),k)}
  if(!!s.left==G.hum.includes(k)){if(s.left){G.hum=G.hum.filter(x=>x!=k);delete G.skip[k]}else G.hum.push(k);if(G.phase=='pick')closeAuction();else{push();show();tryRound()}}}
 if(!isHost()){const s=n.inb[n.room.team];if(s?.g&&s.v>n.v){n.v=s.v;n.tl=clamp(+s.tl||0,0,BIDT);const was=G?.phase;merge(s.g);n.sent=null;if(!was&&!G.act.includes(G.me)||!was&&!G.hum.includes(G.me)&&!n.out.v){dropNet();G=null;roomErr='That room filled up before you joined.';return show()}
   if(['match','toss'].includes(G.phase))netBar();else{const f=document.activeElement?.id;show();if(!was)scrollTo(0,0);if(f&&$(f)&&!$(f).disabled)$(f).focus();if(['auction','pick'].includes(was)&&G.phase=='hub')squadsSet()}}
  if(s?.left&&!n.askedLeft&&$('dlg').hidden&&G&&G.champ==null&&(!busy||busy=='sent')&&!live()){n.askedLeft=true;dialog('<h2>The host has left</h2><p>The host keeps the shared fixtures. You can carry on from here against the computer, or wait for them to come back.</p>',['Play the computer','Wait']).then(c=>{if(net==n&&c==0)takeOver()})}if(s&&!s.left)n.askedLeft=false}
 if(!pumping&&G&&!['auction','pick'].includes(G.phase)){pumping=true;pumpMatch(n).finally(()=>pumping=false)}}
async function pumpMatch(n){
 if(G.phase=='hub'){const f=curFx(),fi=G.fx.indexOf(f);if(!f)return;const o=f.a==G.me?f.b:f.a;if(!G.hum.includes(o)||n.out.solo==fi)return;watch(o);const s=n.inb[o];if(s?.mfi!==fi||s.solo===fi||!(s.toss||s.m)||busy)return;n.mfi=fi;n.vs=o;n.out.mv=0;n.out.ball=null}
 if(n.vs==null)return;watch(n.vs);const s=n.inb[n.vs];if(!s||s.mfi!==n.mfi)return;
 if(s.solo===n.mfi){if(busy&&busy!='sent')return;n.vs=null;n.mfi=null;G.match=G.toss=null;G.phase='hub';busy=false;Object.assign(n.out,{m:null,toss:null,mfi:null,vs:null});write();show();await dialog('<h2>The other player carried on alone</h2><p>You were away, so they are finishing this match against the computer. The result will appear here.</p>',['OK']);return}
 if(s.left&&!n.askedOpp&&$('dlg').hidden&&(!busy||busy=='sent')){n.askedOpp=true;if(await dialog('<h2>Your opponent has left</h2><p>You can finish this match against the computer, or wait for them to come back.</p>',['Play the computer','Wait'])==0&&net==n)return goSolo()}if(!s.left)n.askedOpp=false;
 if((s.mv||0)>(n.out.mv||0)&&(!busy||busy=='sent')){const k=ballKey(),was=G.phase,l=s.last?clean(s.last):null,m=s.m?clean(s.m):null,ts=s.toss?clean(s.toss):null,mf=G.match?.field;Object.assign(n.out,{mv:s.mv,mfi:n.mfi,vs:n.vs,m,toss:ts});
  if(was=='match'&&l?.key&&l.key==k){busy='run';lock();speed=1;S.tip='';await ballPlay(inn(),l.d,false,l);if(net!=n||G?.phase!='match')return}busy=false;
  if(l?.ev?.k=='end'&&G.fx[n.mfi]){const fi=n.mfi;G.fx[fi].res??=l.ev.res;n.out.done[fi]=G.fx[fi].res;closeMatch();$('say').textContent=l.text||'';show();return showEvent({k:'end',fi})}
  if(m){G.match=m;G.toss=null;G.phase='match';if(mf&&inn().bw==G.me)G.match.field=mf}else if(ts){G.toss=ts;G.match=null;G.phase='toss'}
  if(l?.text)$('say').textContent=l.text;show();if(l?.ev&&l.key==k)await showEvent(l.ev);else if(G.phase=='match'&&was!='match'){scrollTo(0,0);await walkOut()}}
 if(G?.phase=='match'&&!busy&&inn().bt==G.me&&!innDone(inn())){const b=s.ball;if(b&&b.key==ballKey()&&n.ready!=b.key){n.ready=b.key;const c=clean(b),i=inn(),l=i.over.length?null:bowlers(G,i).find(p=>p.id==c.bowler);if(l)setBowler(i,l.id);if(FIELDS[c.field])G.match.field=c.field;n.ball=c;pose();S.tip='Ball ready. Tap to face it';controls()}}}
// this page is done with its match
function closeMatch(){G.match=G.toss=null;G.phase='hub';if(net){net.vs=null;net.mfi=null;Object.assign(net.out,{m:null,vs:null,ball:null});write()}}
/* requests, checked by the host */
function hostAct(a,t){const u=G.auc,open=G.phase=='auction'&&!u.done&&a.i==u.i&&a.r==u.round&&u.by!=t&&!u.pass.includes(t);
 if(a.t=='bid'){if(open&&a.bid==nextBid(u)&&canBuy(G,t,G.players[u.order[u.i]],a.bid)){u.bid=a.bid;u.by=t;resetTimer()}}
 else if(a.t=='pass'){if(open)u.pass.push(t)}
 else if(a.t=='skip'){if(G.phase=='auction'&&a.sec==lotSec(G)){G.skip[t]=a.on?a.sec:-1;u.pass=u.pass.filter(x=>x!=t);if(a.on&&u.by!=t)u.pass.push(t)}}
 else if(a.t=='bot'){if(G.phase=='auction'){G.bot=G.bot.filter(x=>x!=t);if(a.on)G.bot.push(t)}}
 else if(a.t=='buy'){if(G.phase!='pick'||!G.short.includes(t)||!shopBuy(G,t,a.id))return push();return closeAuction()}
 else if(a.t=='topup'){if(G.phase=='pick'&&t==G.me){const b=G.bot;G.bot=G.short.filter(x=>x!=G.me);endAuction(G);G.bot=b;return closeAuction()}}
 else if(a.t=='xi'){if(!['auction','pick'].includes(G.phase)&&Array.isArray(a.xi)&&!xiWhy(G,t,a.xi))G.teams[t].xi=a.xi}
 else if(a.t=='res'){const f=G.fx[a.fi],m=a.m;if(f&&!f.res&&(f.a==t||f.b==t))try{if(m.inn.length<2||m.inn.some(i=>!((i.bt==f.a&&i.bw==f.b)||(i.bt==f.b&&i.bw==f.a))||!(i.r>=0&&i.r<900&&i.balls>=0)))throw 0;endMatch(G,{...m,fi:a.fi})}catch{delete f.res;simFixture(G,a.fi)}push();if(G.phase!='match')show();return tryRound()}
 push();if(G.phase=='auction')auction();else if(G.phase=='hub')hub()}
const roundNow=()=>Math.min(...G.fx.filter(f=>!f.res).map(f=>f.r)),humFx=()=>{const r=roundNow();return G.fx.filter(f=>!f.res&&f.r==r&&(G.hum.includes(f.a)||G.hum.includes(f.b)))};
// this page's match in the current round, if it is still to be played
function curFx(){if(G.champ!=null||!G.fx.length)return;const r=roundNow();return G.fx.find(f=>!f.res&&(f.a==G.me||f.b==G.me)&&(!net||f.r==r))}
// host: once everyone's match in the round is in, play the computer's matches and open the next round
function tryRound(all){if(!isHost()||!G||['auction','pick'].includes(G.phase))return;let moved=false;while(G.champ==null&&G.fx.some(f=>!f.res)&&(all||!humFx().length)){all=false;closeRound(roundNow());moved=true}if(moved){push();if(G.phase=='hub')show()}}
function netBar(){const b=$('net');b.hidden=!net;if(!net)return;$('solo').hidden=!(live()&&net.here&&!net.here.has(net.vs)&&G?.phase=='match');const ppl=G?G.hum.filter(t=>t!=net.t):[],lb=t=>nm(t)||TEAMS[t].s,on=net.here?ppl.filter(t=>net.here.has(t)):[],off=net.here?ppl.filter(t=>!net.here.has(t)):[];
 $('nett').textContent=`Room ${net.code}. `+(net.trouble||(!G?'Waiting for players.':live()?`Playing ${who(net.vs)}${net.here&&!net.here.has(net.vs)?', who are away':''}.`:!ppl.length?'Everyone else is run by the computer.':net.here?`${on.length?'Here: '+on.map(lb).join(', ')+'. ':''}${off.length?'Away: '+off.map(lb).join(', ')+'.':''}`:`With ${ppl.map(lb).join(', ')}.`))}
function drawRooms(){const e=$('rooms');if(!e||cfg.p<2)return;const mine=UID?rooms.filter(r=>!r.open).flatMap(r=>Object.keys(r.who||{}).map(Number).filter(t=>okTeam(t)&&r.who[t]==UID).map(t=>({...r,as:t}))).slice(0,6):[],open=rooms.filter(r=>r.open&&Date.now()-r.at<864e5).slice(0,6);
 e.innerHTML=!netReady?'<p>Connecting to rooms…</p>':!DB?'<p>Rooms need the published page and a signed-in account in the same organisation. You can still play the computer: set people playing to 1.</p>':`${roomErr?`<p class="err" role="alert">${esc(roomErr)}</p>`:''}${open.length?`<ul>${open.map(r=>`<li><span><b>${esc(r.code)}</b> ${TEAMS[r.team].n}${tidy(r.nm)?`, ${esc(tidy(r.nm))}`:''}<br><small class="soft">${+r.n} teams, up to ${+r.p} people, ${+r.overs} overs, ${esc(r.diff)}</small></span><button data-join="${esc(r.code)}">Join</button></li>`).join('')}</ul>`:'<p class="soft">No open rooms. Create one, or enter a code.</p>'}${mine.length?`<h3 style="margin-top:14px">Your games</h3><ul>${mine.map(r=>`<li><span><b>${esc(r.code)}</b> ${TEAMS[r.as].n}<br><small class="soft">${+r.n} teams, ${+r.overs} overs</small></span><button data-back="${esc(r.code)}" data-seat="${r.as==r.team?'host':'guest'}" data-as="${r.as}">Rejoin</button></li>`).join('')}</ul>`:''}`}
