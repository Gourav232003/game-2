// Rules, players, auction and match engine. No drawing or page code here.
const R=Math.random,rnd=(a,b)=>a+R()*(b-a),ri=(a,b)=>Math.floor(rnd(a,b+1)),pick=a=>a[Math.floor(R()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=ri(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const gauss=()=>(R()+R()+R()+R()-2)*1.73;
const TEAMS=[ // n name, s short, c shirt, d trim, k text colour on the shirt colour, st home ground
 {n:'Chennai Super Kings',s:'CSK',c:'#f5c400',d:'#1c4fa1',k:'#1d1600'},{n:'Mumbai Indians',s:'MI',c:'#0b4ea2',d:'#e0b75e',k:'#fff'},
 {n:'Royal Challengers Bengaluru',s:'RCB',c:'#c4122f',d:'#e8c069',k:'#fff'},{n:'Kolkata Knight Riders',s:'KKR',c:'#43276e',d:'#e8bd4f',k:'#fff'},
 {n:'Sunrisers Hyderabad',s:'SRH',c:'#e85a13',d:'#1b1b1b',k:'#1d0800'},{n:'Rajasthan Royals',s:'RR',c:'#d92f80',d:'#1c2a6b',k:'#fff'},
 {n:'Delhi Capitals',s:'DC',c:'#1f55c4',d:'#e0363c',k:'#fff'},{n:'Punjab Kings',s:'PBKS',c:'#d3202f',d:'#d9dde2',k:'#fff',t:'#c3c9d1'},
 {n:'Gujarat Titans',s:'GT',c:'#1c2747',d:'#d8b76a',k:'#fff'},{n:'Lucknow Super Giants',s:'LSG',c:'#0f7fae',d:'#f58a35',k:'#fff'}].map((t,i)=>({...t,st:i}));
// Pitch behaviour, light and boundary sizes are game settings.
const STADIA=[
 {n:'M. A. Chidambaram Stadium, Chennai',note:'Dry pitch, big turn for spinners',sky:'day',turf:'#4d8a35',seat:'#d9b21c',roof:'#f3f1ea',pace:-3,spin:8,R:66},
 {n:'Wankhede Stadium, Mumbai',note:'Night match, true bounce for batters',sky:'night',turf:'#3f8a3a',seat:'#2b64b5',roof:'#e9edf2',pace:3,spin:-3,R:64},
 {n:'M. Chinnaswamy Stadium, Bengaluru',note:'Short boundaries, flat pitch',sky:'night',turf:'#47913d',seat:'#a8323c',roof:'#dcdfe4',pace:-3,spin:-3,R:60},
 {n:'Eden Gardens, Kolkata',note:'Quick outfield, a little for everyone',sky:'dusk',turf:'#3f8a3f',seat:'#6b4a9a',roof:'#ece6dc',pace:2,spin:2,R:66},
 {n:'Rajiv Gandhi Stadium, Hyderabad',note:'Flat pitch, high scores likely',sky:'night',turf:'#4a8c38',seat:'#d9692c',roof:'#e4e6ea',pace:-3,spin:-2,R:67},
 {n:'Sawai Mansingh Stadium, Jaipur',note:'Large ground, spin grips later on',sky:'dusk',turf:'#5a8f38',seat:'#d25e92',roof:'#f1dfd3',pace:0,spin:4,R:71},
 {n:'Arun Jaitley Stadium, Delhi',note:'Small ground, slow pitch',sky:'day',turf:'#558c3a',seat:'#3d6cc0',roof:'#e6e9ee',pace:-2,spin:4,R:61},
 {n:'New PCA Stadium, New Chandigarh',note:'Hard pitch, pace and bounce',sky:'day',turf:'#468d3b',seat:'#bb3c44',roof:'#eceff2',pace:7,spin:-3,R:68},
 {n:'Narendra Modi Stadium, Ahmedabad',note:'The biggest ground, long boundaries',sky:'night',turf:'#3c873c',seat:'#e08a3a',roof:'#f2f3f5',pace:3,spin:1,R:73},
 {n:'Ekana Stadium, Lucknow',note:'Cloud cover, ball moves about',sky:'cloud',turf:'#4a8640',seat:'#2f8fb8',roof:'#dfe4e6',pace:5,spin:3,R:69}];
const ROLE={BAT:'Batter',WK:'Wicketkeeper-batter',AR:'All-rounder',BOWL:'Bowler'},SKIN=['#a8754f'];
// The auction runs in the same sections as the supplied list.
const SECS=[{k:'BAT',n:'Batters',one:'Batter',min:5,max:9,ai:7},{k:'WK',n:'Wicketkeeper-batters',one:'Keeper',min:2,max:4,ai:3},{k:'AR',n:'All-rounders',one:'All-rounder',min:3,max:8,ai:5},{k:'PACE',n:'Fast bowlers',one:'Pacer',min:5,max:9,ai:7},{k:'SPIN',n:'Spin bowlers',one:'Spinner',min:2,max:4,ai:3}];
const secOf=p=>p.role=='BAT'?0:p.role=='WK'?1:p.role=='AR'?2:p.type=='pace'?3:4;
const ovrOf=(role,bat,bowl)=>role=='AR'?Math.max(bat-2,Math.round((bat+bowl)/2+8)):role=='BOWL'?bowl:bat;
// The 200 listed players, then academy players, offered only when a team cannot field a legal eleven and the list has nobody left who fits.
function makePlayers(){const ps=LIST.map(([n,ctry,role,base,est,bat,pow,bowl,type,h,spd],id)=>({id,n,ctry,role,base,est,bat,pow,bowl,type,h,spd,os:ctry!='India',skin:SKIN[0],ovr:ovrOf(role,bat,bowl)}));
 for(let k=0;k<30;k++)SECS.forEach((s,c)=>{const v=(k*7)%9,role=c>2?'BOWL':s.k,bat=[56,55,54,18,18][c]+v,bowl=[15,15,53,58,58][c]+v,type=c==3||c==2&&k%2?'pace':'spin';ps.push({id:ps.length,n:`Academy ${s.one}-${k+1}`,ctry:'India',role,base:FLOOR,est:0,bat,pow:bat,bowl,type,h:k%4==3?-1:1,spd:type=='pace'?132:86,os:false,aca:true,skin:SKIN[0],ovr:ovrOf(role,bat,bowl)})});return ps}
const XIOS=4,NT=TEAMS.length,PURSE=120,FLOOR=.3,SQUAD=25,SQOS=8,KEEP=18,HOLD=21;
// Difficulty. win: timing window in ms, slow: how far play is slowed down, bat and bowl: help for the computer's timing and accuracy,
// acc: how truly your own bowling goes where you aim, bid: how hard the computer bids
const LEVELS={Easy:{win:205,slow:1500,bat:-.03,bowl:.03,acc:1,bid:1},Club:{win:160,slow:1380,bat:.03,bowl:.1,acc:.92,bid:1.06},Pro:{win:128,slow:1240,bat:.07,bowl:.17,acc:.84,bid:1.12},Legend:{win:102,slow:1100,bat:.11,bowl:.24,acc:.76,bid:1.2}};
const LV=G=>LEVELS[G.diff]||LEVELS.Club;
// the ball's quality eats into the batter's window, and a good batter widens it
const winOf=(G,p,d)=>Math.max(60,LV(G).win+(p.bat-70)*1.4-Math.max(0,d.eff-72)*.9);
/* ---- auction ---- */
const canBowl=p=>p.role=='AR'||p.role=='BOWL',cr=v=>v<.995?`₹${Math.round(v*100)} L`:`₹${+v.toFixed(2)} Cr`;
function shape(G,t){const s=G.teams[t].sq.map(i=>G.players[i]),c=[0,0,0,0,0];for(const p of s)c[secOf(p)]++;return{n:s.length,c,os:s.filter(p=>p.os).length}}
const need=c=>SECS.reduce((a,s,i)=>a+Math.max(0,s.min-c[i]),0);
// money a team must hold back: the lowest price for each place up to 18 players
const reserve=n=>Math.max(0,KEEP-1-n)*FLOOR;
function canBuy(G,t,p,price){const s=shape(G,t),left=SQUAD-s.n,k=secOf(p);if(left<1||G.teams[t].purse-price<reserve(s.n)-1e-9||s.c[k]>=SECS[k].max||s.os+p.os>SQOS)return false;s.c[k]++;return left-1>=need(s.c)}
const nextBid=a=>a.by<0?a.bid:a.bid+(a.bid<1?.1:a.bid<2?.2:a.bid<6?.5:a.bid<12?1:2);
// opt: act = the teams taking part, hum = the teams run by people, best = matches in a two-team series
function newGame(me,overs,diff,opt={}){const act=opt.act||TEAMS.map((_,i)=>i),G={v:4,phase:'auction',me,two:act.length==2,best:opt.best||1,act,hum:opt.hum||[me],bot:[],skip:{},overs,diff,players:makePlayers(),teams:TEAMS.map(()=>({purse:PURSE,sq:[],xi:[]})),names:opt.names||{},stats:{},fx:[],match:null,ack:{}};
 G.auc={order:lots(G.players),i:-1,log:[],round:1};nextLot(G);return G}
// Every listed player goes up for sale, section by section. In each section the better players tend to come first.
function lots(ps){const out=[];SECS.forEach((_,c)=>{const l=ps.filter(p=>!p.aca&&secOf(p)==c).sort((a,b)=>b.ovr-a.ovr),h=Math.ceil(l.length/3);for(let i=0;i<l.length;i+=h)out.push(...shuf(l.slice(i,i+h)))});return out.map(p=>p.id)}
const owned=G=>new Set(G.teams.flatMap(t=>t.sq)),allFull=G=>G.act.every(t=>G.teams[t].sq.length>=SQUAD);
// Next lot. After the last section comes one accelerated round with every unsold player. False when the auction is over.
function stepLot(G){const a=G.auc;if(allFull(G))return false;if(a.i+1<a.order.length)return nextLot(G);if(a.round==2)return false;const s=owned(G),left=a.order.filter(i=>!s.has(i));if(!left.length)return false;a.first=a.order;a.order=left;a.round=2;a.i=-1;G.skip={};return nextLot(G)}
const lotSec=G=>secOf(G.players[G.auc.order[G.auc.i]]),isAI=(G,t)=>!G.hum.includes(t)||G.bot.includes(t);
const BUD=[.36,.48,.68,.93,1]; // share of the purse the computer lets itself spend by the end of each section
function nextLot(G){const a=G.auc;a.i++;if(a.i>=a.order.length)return false;const p=G.players[a.order[a.i]],c=secOf(p);
 a.bid=p.base;a.by=-1;a.quiet=0;a.done=false;a.pass=G.hum.filter(t=>G.skip[t]===c);
 a.max=G.teams.map((t,i)=>{if(!G.act.includes(i))return 0;const s=shape(G,i),v=(.3+Math.pow(Math.max(0,p.ovr-62)/30,2.4)*17)*LV(G).bid*rnd(.7,1.35)*(s.c[c]>=SECS[c].ai?.45:s.c[c]<SECS[c].min?1.25:1);
  const cash=t.purse-reserve(s.n),n2=[...s.c];n2[c]++;if(a.round!=2&&s.n+1+need(n2)>HOLD)return 0; // the computer keeps four places for the accelerated round
  if(a.round==2)return+Math.min(Math.max(v,s.n<KEEP||s.c[c]<SECS[c].min||R()<.6?p.base*rnd(1,1.6):0),cash).toFixed(2);
  return+Math.min(v,cash*.5,Math.max(p.base,t.purse-PURSE*(1-BUD[c]))).toFixed(2)});return true}
function aiBid(G){const a=G.auc,p=G.players[a.order[a.i]],b=nextBid(a),c=G.teams.map((_,i)=>i).filter(i=>isAI(G,i)&&G.act.includes(i)&&i!=a.by&&a.max[i]>=b&&canBuy(G,i,p,b));
 if(!c.length)return false;a.bid=b;a.by=pick(c);a.quiet=0;return true}
function hammer(G){const a=G.auc;if(a.done)return;a.done=true;const id=a.order[a.i];if(a.by>=0){const t=G.teams[a.by];t.purse=+(t.purse-a.bid).toFixed(2);t.sq.push(id);G.players[id].price=a.bid}
 a.log.unshift({id,by:a.by,bid:a.bid})}
// Nobody is handed out at random. A team that cannot field a legal eleven chooses more players from the unsold list.
const canField=(G,t)=>!xiWhy(G,t,bestXI(G,t));
const helps=(G,t,p)=>{const s=shape(G,t),wk=s.c[1],bo=s.c[2]+s.c[3]+s.c[4],home=s.n-s.os,need=(wk?0:1)+Math.max(0,XIBOWL-bo),n=Math.max(0,11-s.n,7-home);if(!need&&!n)return!p.os&&(p.role=='WK'||canBowl(p)); // enough players, but too many of the keepers or bowlers are overseas
 return p.role=='WK'&&!wk||canBowl(p)&&bo<XIBOWL||!p.os&&home<7&&n>=need||s.n<11&&n>need};
function shopList(G,t){const s=owned(G),ok=p=>!s.has(p.id)&&shape(G,t).n<SQUAD&&!(p.os&&shape(G,t).os>=SQOS)&&shape(G,t).c[secOf(p)]<SECS[secOf(p)].max&&helps(G,t,p),l=G.players.filter(p=>!p.aca&&ok(p)).sort((a,b)=>b.ovr-a.ovr);if(l.some(p=>!p.os)||l.length&&shape(G,t).n-shape(G,t).os>=7)return l;return[...l,...G.players.filter(p=>p.aca&&ok(p)).slice(0,10)]}
function shopBuy(G,t,id){const p=shopList(G,t).find(p=>p.id===id),T=G.teams[t];if(!p)return false;p.price=+Math.min(p.base,T.purse).toFixed(2);T.sq.push(id);T.purse=+(T.purse-p.price).toFixed(2);G.auc.log.unshift({id,by:t,bid:p.price});return true}
function endAuction(G){G.phase='pick';for(const t of G.act)while(!canField(G,t)&&isAI(G,t)){const p=shopList(G,t)[0];if(!p||!shopBuy(G,t,p.id))break}
 G.short=G.act.filter(t=>!canField(G,t));if(G.short.length)return;for(const t of G.act)G.teams[t].xi=bestXI(G,t);startLeague(G)}
function finishAuction(G){for(;;){if(!G.auc.done){while(aiBid(G));hammer(G)}if(!stepLot(G))break}endAuction(G)}
/* ---- playing eleven ---- */
const XIBOWL=5;
function xiWhy(G,t,xi){const s=xi.map(i=>G.players[i]);if(new Set(xi).size!=xi.length||xi.some(i=>!G.teams[t].sq.includes(i)))return'Choose players from your own squad.';if(s.filter(p=>p.os).length>XIOS)return'Only four overseas players can play.';if(s.length!=11)return s.length<11?`Choose ${11-s.length} more.`:`Remove ${s.length-11}.`;
 if(!s.some(p=>p.role=='WK'))return'You need a wicketkeeper.';if(s.filter(canBowl).length<XIBOWL)return'You need at least five bowling options.';return''}
function xiVal(s){const top=(k,n)=>s.map(k).sort((a,b)=>b-a).slice(0,n).reduce((a,b)=>a+b,0);return top(p=>p.bat+p.pow*.25,7)+top(p=>canBowl(p)?p.bowl*1.3:0,5)-1e3*(Math.max(0,s.filter(p=>p.os).length-XIOS)+(s.some(p=>p.role=='WK')?0:1)+Math.max(0,XIBOWL-s.filter(canBowl).length))+s.reduce((a,p)=>a+p.ovr,0)*.05}
function bestXI(G,t){let xi=G.teams[t].sq.map(i=>G.players[i]).sort((a,b)=>b.ovr-a.ovr),out=xi.splice(11),v=xiVal(xi);for(let go=true;go;){go=false;for(let i=0;i<11;i++)for(let j=0;j<out.length;j++){const y=[...xi];y[i]=out[j];const w=xiVal(y);if(w>v+1e-6){out[j]=xi[i];xi=y;v=w;go=true}}}return xi.map(p=>p.id)}
const XI=(G,t)=>{const T=G.teams[t];return T.xi?.length==11&&!xiWhy(G,t,T.xi)?T.xi:T.xi=bestXI(G,t)};
/* ---- tournament ---- */
function duelMatch(G){const n=G.fx.length,[x,y]=G.act,f=n%2;G.fx.push({r:n,a:f?y:x,b:f?x:y,st:TEAMS[f?y:x].st,stage:'Match '+(n+1)})}
// Everyone plays everyone: twice with three or four teams, once with more. With an odd number one team rests each round.
function startLeague(G){G.phase='hub';G.fx=[];if(G.two)return duelMatch(G);let a=shuf(G.act);if(a.length%2)a.push(-1);const n=a.length,legs=G.act.length<5?2:1;G.rounds=(n-1)*legs;
 for(let r=0;r<G.rounds;r++){for(let i=0;i<n/2;i++){const h=a[i],w=a[n-1-i],f=(r+i+(r>=n-1&&(n-1)%2==0?1:0))%2;if(h>=0&&w>=0)G.fx.push({r,a:f?w:h,b:f?h:w,st:TEAMS[f?w:h].st,stage:'League'})}a=[a[0],a[n-1],...a.slice(1,n-1)]}}
function table(G){const all=TEAMS.map((_,i)=>({t:i,p:0,w:0,l:0,d:0,pt:0,rf:0,bf:0,ra:0,ba:0})),t=all;
 for(const f of G.fx)if(f.res&&f.stage=='League'){const A=t[f.a],B=t[f.b];A.p++;B.p++;
  for(const [x,y,i] of[[A,B,0],[B,A,1]]){x.rf+=f.res.r[i];x.bf+=f.res.nb[i];y.ra+=f.res.r[i];y.ba+=f.res.nb[i]}
  if(f.res.win<0){A.d++;B.d++;A.pt++;B.pt++}else{const W=t[f.res.win],L=W==A?B:A;W.w++;L.l++;W.pt+=2}}
 t.forEach(x=>x.nrr=x.bf&&x.ba?x.rf/x.bf*6-x.ra/x.ba*6:0);return t.filter(x=>G.act.includes(x.t)).sort((a,b)=>b.pt-a.pt||b.nrr-a.nrr)}
function advance(G){ // up to four teams: the top two play the final. Five or more: IPL-style play-offs, where the top two get two chances
 if(G.fx.some(f=>!f.res))return;if(G.two){for(const t of G.act)if(G.fx.filter(f=>f.res.win==t).length>G.best/2)G.champ=t;if(G.champ==null)duelMatch(G);return}const last=G.fx.at(-1),g=k=>G.fx.find(f=>f.stage==k),lose=f=>f.res.win==f.a?f.b:f.a,add=(r,a,b,stage)=>G.fx.push({r,a,b,st:TEAMS[a].st,stage});
 if(last.stage=='League'){const t=table(G).map(x=>x.t),R0=G.rounds;if(t.length<5)return add(R0,t[0],t[1],'Final');add(R0,t[0],t[1],'Qualifier 1');add(R0,t[2],t[3],'Eliminator')}
 else if(last.stage=='Eliminator')add(G.rounds+1,lose(g('Qualifier 1')),last.res.win,'Qualifier 2');
 else if(last.stage=='Qualifier 2')add(G.rounds+2,g('Qualifier 1').res.win,last.res.win,'Final');
 else G.champ=last.res.win}
/* ---- innings ---- */
function mkInn(G,bt,bw,ov,target,sup){const P=G.players,ord=[...XI(G,bt)].sort((a,b)=>P[b].bat-P[a].bat);
 return{bt,bw,fs:[...XI(G,bw)],ov,target:target||0,sup:!!sup,maxW:sup?2:10,ord:sup?ord.slice(0,3):ord,s:0,ns:1,nx:2,r:0,w:0,balls:0,ex:{wd:0,nb:0,b:0,lb:0},bat:{},bowl:{},bowler:-1,last:-1,free:false,over:[],log:[],kinds:[]}}
const P0=(G,i,k)=>G.players[i.ord[i[k]]],ovs=b=>Math.floor(b/6)+'.'+b%6;
const innDone=i=>i.balls>=i.ov*6||i.w>=i.maxW||(i.target>0&&i.r>=i.target);
const cap=i=>i.sup?1:Math.ceil(i.ov/5);
function bowlers(G,i){const sq=i.fs.map(x=>G.players[x]),b=p=>(i.bowl[p.id]?.b||0),ok=p=>p.id!=i.last&&b(p)<cap(i)*6;
 let e=sq.filter(p=>canBowl(p)&&ok(p));if(!e.length)e=sq.filter(p=>p.role!='WK'&&ok(p));if(!e.length)e=sq.filter(p=>p.id!=i.last);return e.sort((x,y)=>y.bowl-x.bowl)}
function setBowler(i,id){const o=i.bowl[i.bowler];if(o&&i.bowler!=id&&!o.b&&!o.r&&!o.wd&&!o.nb)delete i.bowl[i.bowler];i.bowler=id;i.bowl[id]??={b:0,r:0,w:0,wd:0,nb:0};i.over=[]}
const KINDS={pace:['Quick','Outswinger','Inswinger','Slower ball'],spin:['Off break','Leg break','Googly','Arm ball']};
const LEN={Yorker:1.9,Full:4,Good:7,Short:10.5},LINES={Off:.42,Stumps:0,Leg:-.42};
const moveOf=(type,kind)=>type=='pace'?({Outswinger:.7,Inswinger:-.7}[kind]||0):({'Off break':-.6,'Leg break':.6,Googly:-.65}[kind]||.05);
const isWide=(x,h)=>x*h>1.05||x*h<-.75;
// where a perfectly bowled ball would go, for the bowling controller
function aimAt(G,i,kind,x,y){const b=G.players[i.bowler],h=P0(G,i,'s').h,d=track({spd:b.spd*(kind=='Slower ball'?.78:kind=='Arm ball'?1.12:1),type:b.type,move:moveOf(b.type,kind)*h,bounce:y},x,STADIA[G.match.st].pace),o=d.x*h;return{x:d.x,xs:d.xs,len:y<3?'Yorker':y<5.3?'Full':y<9?'Good length':'Short',to:isWide(d.x,h)?'likely wide':Math.abs(d.xs)<.17?(d.zs<.75?'hitting the stumps':'over the stumps'):o>0?'outside off':'towards the legs'}}
function delivery(G,i,o={}){ // o: kind, landing point x and y in metres, acc 0-1, over = overstepped; empty for the computer
 const b=G.players[i.bowler],st=STADIA[G.match?.st??0],bh=P0(G,i,'s').h,hum=o.acc!=null;
 const acc=hum?o.acc:clamp(.58+(b.bowl-75)*.008+(o.sk||0)+gauss()*.2,0,1),kind=o.kind||pick(KINDS[b.type]);
 const bounce=o.y!=null?clamp(o.y+gauss()*(1-acc)*1.6,1.3,12):0,len=o.y!=null?(bounce<3?'Yorker':bounce<5.3?'Full':bounce<9?'Good':'Short'):pick(['Yorker','Full','Good','Good','Good','Short']);
 const line=o.x!=null?(o.x*bh>.24?'Off':o.x*bh<-.24?'Leg':'Stumps'):pick(['Off','Off','Stumps','Stumps','Leg']);
 const no=hum?!!o.over:R()<.012,high=no&&!hum&&R()<.25;
 let x=LINES[line]+gauss()*(1-acc)*.3,wide=false;if(!hum){wide=!no&&(R()<(line=='Stumps'?.02:.045)+(1-acc)*(1-acc)*.28);if(wide)x=(line=='Leg'?-1:1)*rnd(1.25,1.5)}
 const rep=i.kinds.slice(-3).filter(k=>k==kind+len).length;i.kinds.push(kind+len);if(i.kinds.length>6)i.kinds.shift();
 const move=moveOf(b.type,kind);
 const spd=Math.round(b.spd*(kind=='Slower ball'?.78:kind=='Arm ball'?1.12:1)+gauss()*2);
 const d={kind,len,line,no,high,wide,x:x*bh,move:move*bh,spd,type:b.type,bounce:high?-1:bounce||LEN[len]+gauss()*(1-acc),
  eff:b.bowl+(acc-.6)*26+st[b.type]-rep*5+(len=='Yorker'?(acc-.55)*22:0)};
 track(d,hum?o.x+gauss()*(1-acc)*.3:null,st.pace);if(hum)d.wide=!no&&isWide(d.x,bh);d.hits=Math.abs(d.xs)<.17&&d.zs<.75;return d}
function aiShot(G,i){const p=P0(G,i,'s'),left=i.ov*6-i.balls,wk=i.maxW-i.w,st=STADIA[G.match?.st??0];let ag=clamp(.25+wk*5/Math.max(left,6)*.35,.2,.85);
 if(i.target){const rr=(i.target-i.r)/left*6;ag=clamp(rr/17,.12,1)}
 const x=R(),intent=x<ag*.5?'loft':x<ag*.5+(1-ag)*.22?'def':'ground';return{intent,dir:pick([-1,0,1])}}
const aiQ=(p,d)=>clamp(.63+(p.bat-72)*.0052-(d.eff-75)*.005+gauss()*.23,0,1);
function resolve(G,i,d,sh){ // sh:{intent,dir,q,left}
 const p=P0(G,i,'s'),st=STADIA[G.match?.st??0],f=G.hum.includes(i.bw)&&G.match?.field||'Balanced',o={no:d.no,runs:0,ex:0,exT:'',wk:'',dir:sh.dir,ang:sh.ang,intent:sh.intent,lo:false,contact:false,free:i.free};
 const safe=d.no||i.free,x=R(),C=(...a)=>{let v=R()*a.reduce((s,q)=>s+q[1],0);for(const[k,w]of a){if((v-=w)<=0)return k}return a[0][0]};
 let q=sh.q;if(!sh.left){if(d.len=='Yorker'&&sh.intent=='loft')q-=.14;if(d.len=='Short'&&sh.intent=='loft')q+=.04;if(d.x>.25&&sh.dir>0||d.x<-.25&&sh.dir<0)q+=.05;if(sh.intent=='def')q+=.12}
 q=clamp(q,0,1);const miss=sh.left||Math.abs(d.x)>1.45||q<(sh.intent=='loft'?.17:sh.intent=='def'?.07:.12);
 if(d.wide&&(miss||R()<.75)){o.wide=true;o.exT='wd';o.ex=R()<.06?5:R()<.06?2:1;if(d.type=='spin'&&!sh.left&&!safe&&R()<.06){o.wk='stumped';o.ex=1}return o}
 if(miss){const e=d.eff>80?1.1:1;
  if(d.hits&&sh.left){o.wk='bowled'}
  else if(d.hits)o.wk=C(['bowled',52*e],['lbw',26*e],['',14],['lb',12],['b',4]);
  else if(sh.left)o.wk=C(['',95],['b',5]);
  else o.wk=C(['',58],['caught behind',17*e],[d.type=='spin'?'stumped':'',11],['b',6],['lb',7],['hit wicket',.8]);
  if(o.wk=='b'||o.wk=='lb'){o.exT=o.wk;o.wk='';o.ex=C([1,7],[2,2],[4,1.6])}}
 else{o.contact=true;const pw=1+(p.pow-70)/90+(64-st.R)/40,atk=f=='Attacking'?1.3:f=='Defensive'?.7:1,cat=f=='Attacking'?1.25:f=='Defensive'?.9:1,sg=f=='Defensive'?1.3:f=='Attacking'?.85:1;let k;
  if(sh.intent=='def')k=C([0,q>.8?58:78],[1,q>.8?40:20],['c',q<.3?3:0]);
  else if(sh.intent=='ground')k=q>.82?C([4,40*atk],[2,18],[1,34*sg],[3,3],[0,6]):q>.5?C([4,11*atk],[2,12],[1,48*sg],[0,28],['c',1.5*cat]):C([0,48],[1,40*sg],[4,4*atk],['c',6*cat],['play on',2.5]);
  else k=q>.8?C([6,54*pw],[4,28*atk],[2,8],[1,6],['c',3*cat]):q>.52?C([6,16*pw],[4,22*atk],[2,16],[1,26*sg],['c',12*cat],[0,4]):C([6,3*pw],[4,9*atk],[2,14],[1,26],['c',30*cat],[0,9]);
  o.lo=sh.intent=='loft'||k=='c'||k==6;
  if(k=='c')o.wk=R()<.09?'caught and bowled':'caught';else if(k=='play on'){o.wk='bowled';o.contact=false}else o.runs=k;
  if((k==1||k==2||k==3)&&R()<.022){o.wk='run out';o.runs=k-1}}
 if(o.wk&&safe&&o.wk!='run out'){o.saved=o.wk;o.wk='';if(o.saved=='caught'){o.runs=1}}
 return o}
const fielder=(G,i)=>pick(i.fs.filter(x=>x!=i.bowler&&G.players[x].role!='WK'));
const keeper=(G,i)=>i.fs.find(x=>G.players[x].role=='WK')??i.fs[0];
const SAY={0:['Straight to the fielder. No run.','Good ball, well kept out.','Pushed into the ring, no run there.'],1:['Worked away for a single.','Quick call and they take one.','Tucked into space for one.'],2:['Placed in the gap, they come back for two.','Good running brings two.'],3:['Chased down near the rope. Three taken.'],
 4:['Four! That raced away to the rope.','Four! Pierced the field perfectly.','Four! No need to run for those.'],6:['Six! Clean over the rope and into the crowd.','Six! That is a huge hit.','Six! Picked up and sent into the stand.']};
function apply(G,i,d,o){ // updates the innings, returns {text,over}
 const id=i.ord[i.s],p=G.players[id],b=G.players[i.bowler],L=n=>n.split(' ').at(-1),bs=i.bat[id]??={r:0,b:0,f:0,x:0,how:''},bw=i.bowl[i.bowler];
 i.bat[i.ord[i.ns]]??={r:0,b:0,f:0,x:0,how:''};
 const legal=!o.wide&&!o.no;let t='',tag='',tot=o.runs+o.ex+(o.no?1:0);const was=i.free;
 i.r+=tot;if(o.no){i.ex.nb++;bw.nb++}if(o.exT)i.ex[o.exT]+=o.ex;if(o.wide)bw.wd++;
 if(!o.wide){bs.b++;bs.r+=o.runs;if(o.runs==4&&!o.wk)bs.f++;if(o.runs==6)bs.x++}
 bw.r+=o.runs+(o.no?1:0)+(o.wide?o.ex:0);if(legal){i.balls++;bw.b++}
 if(o.no)t+=(d.high?'No-ball, full toss above the waist. ':'No-ball, the front foot is over the line. ')+'Free hit next. ';
 if(o.wide)t+=o.ex==5?'Wide, and it runs away for four more.':o.ex==2?'Wide, and they steal a run as well.':'Wide called.';
 else if(o.exT=='b')t+=`Beats everyone. ${o.ex} bye${o.ex>1?'s':''}.`;else if(o.exT=='lb')t+=`Off the pads. ${o.ex} leg bye${o.ex>1?'s':''}.`;
 else if(o.saved)t+=(was&&!o.no?'Free hit':'No-ball')+` saves ${L(p.n)}: that would have been ${o.saved}. ${o.runs?'They take one.':''}`;
 else if(!o.wk)t+=!o.contact&&!o.runs?(o.lft?'Left alone.':'Played and missed!'):pick(SAY[o.runs]);
 if(o.wk){i.w++;const c=G.players[o.wk=='caught behind'||o.wk=='stumped'?keeper(G,i):fielder(G,i)];
  bs.how={bowled:`b ${L(b.n)}`,lbw:`lbw b ${L(b.n)}`,'caught behind':`c ${L(c.n)} b ${L(b.n)}`,caught:`c ${L(c.n)} b ${L(b.n)}`,'caught and bowled':`c & b ${L(b.n)}`,stumped:`st ${L(c.n)} b ${L(b.n)}`,'run out':`run out (${L(c.n)})`,'hit wicket':`hit wicket b ${L(b.n)}`}[o.wk];
  if(o.wk!='run out')bw.w++;t+=` Out! ${p.n}, ${o.wk}, for ${bs.r} off ${bs.b}.`;tag='W'}
 tag=(o.no?'nb':'')+(o.wide?'wd':'')+(o.exT=='b'||o.exT=='lb'?o.exT:'')+(tag&&o.runs?o.runs:'')+tag||String(o.runs);if(o.no&&o.runs)tag+=o.runs;if(!o.no&&!tag.includes('W')&&o.ex>1)tag=o.ex+tag;
 const ran=o.runs+(o.wide?o.ex-1:o.ex);
 if(o.wk&&i.w<i.maxW&&i.nx<i.ord.length)i.s=i.nx++;
 if(ran%2&&ran<5)[i.s,i.ns]=[i.ns,i.s];
 i.del=(i.del||0)+1;i.free=o.no||(was&&!legal);i.over.push(tag);t=t.trim();
 const at=ovs(i.balls),over=legal&&i.balls%6==0;i.log.unshift(`${at}  ${t}`);if(i.log.length>40)i.log.pop();
 if(over){[i.s,i.ns]=[i.ns,i.s];i.last=i.bowler;i.bowler=-1}
 return{text:t,over}}
function autoBall(G,i){if(i.bowler<0){const b=bowlers(G,i);setBowler(i,(b[ri(0,Math.min(2,b.length-1))]).id)}const d=delivery(G,i),s=aiShot(G,i);s.q=aiQ(P0(G,i,'s'),d);const o=resolve(G,i,d,s);return apply(G,i,d,o)}
/* ---- match ---- */
function mkMatch(G,fi,first){const f=G.fx[fi],sec=first==f.a?f.b:f.a;return{fi,st:f.st,field:'Balanced',cur:0,inn:[mkInn(G,first,sec,G.overs)]}}
function nextInn(G,m){ // returns false when the match is decided
 const n=m.inn.length,i=m.inn[n-1];
 if(n%2){m.inn.push(mkInn(G,i.bw,i.bt,i.ov,i.r+1,i.sup));m.cur=n;return true}
 if(i.r==i.target-1&&G.fx[m.fi].stage!='League'){m.inn.push(mkInn(G,i.bt,i.bw,1,0,true));m.cur=n;return true}
 return false}
function endMatch(G,m){const f=G.fx[m.fi],i=m.inn.at(-1),win=i.r>=i.target?i.bt:i.r==i.target-1?-1:i.bw,A=m.inn.find(x=>x.bt==f.a),B=m.inn.find(x=>x.bt==f.b),nb=x=>x.w>=10?x.ov*6:x.balls;
 const T=t=>TEAMS[t].n,txt=win<0?'Match tied':i.sup?`${T(win)} won the super over`:win==i.bt?`${T(win)} won by ${10-i.w} wicket${10-i.w==1?'':'s'}`:`${T(win)} won by ${i.target-1-i.r} run${i.target-1-i.r==1?'':'s'}`;
 f.res={win,txt,r:[A.r,B.r],w:[A.w,B.w],b:[A.balls,B.balls],nb:[nb(A),nb(B)]};
 let best=-1,mv=0;const pts={};
 for(const x of m.inn.slice(0,2)){for(const k in x.bat){const s=G.stats[k]??={r:0,b:0,w:0,x:0};s.r+=x.bat[k].r;s.b+=x.bat[k].b;s.x+=x.bat[k].x;pts[k]=(pts[k]||0)+x.bat[k].r+x.bat[k].x*2}for(const k in x.bowl){const s=G.stats[k]??={r:0,b:0,w:0,x:0};s.w+=x.bowl[k].w;pts[k]=(pts[k]||0)+x.bowl[k].w*22-x.bowl[k].r*.4}}
 for(const k in pts)if(pts[k]>mv){mv=pts[k];best=+k}f.res.mom=best;return f.res}
function simRest(G,m){do{while(!innDone(m.inn[m.cur]))autoBall(G,m.inn[m.cur])}while(nextInn(G,m));return endMatch(G,m)}
function simFixture(G,fi){const keep=G.match,f=G.fx[fi];G.match=mkMatch(G,fi,R()<.5?f.a:f.b);simRest(G,G.match);const m=G.match;G.match=keep;return m}
