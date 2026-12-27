// Ball physics in SI units: metres, seconds. x across, y down the pitch away from the batter, z up.
// A 160 g ball with quadratic air drag, swing, bounce and turn off the pitch; bounce, slide and roll on grass.
const GRAV=9.81,DRAG=.0071,BALLR=.036,REL={x:.55,y:18.6,z:2.1};
const slide=(v,t)=>Math.log(1+DRAG*v*t)/DRAG,slideT=(v,s)=>(Math.exp(DRAG*s)-1)/(DRAG*v);
// Works out a delivery. With px it must land at (px, d.bounce); otherwise it must pass the bat at d.x.
function track(d,px,lively=0){const v=d.spd/3.6,pace=d.type=='pace',fr=pace?.86:.8,e=(pace?.55:.62)+lively*.006,ft=d.bounce<0;let tb,vz;
 if(ft){const t=slideT(v,REL.y-1);vz=(1.2-REL.z+GRAV*t*t/2)/t;tb=(vz+Math.sqrt(vz*vz+2*GRAV*(REL.z-BALLR)))/GRAV}else{tb=slideT(v,REL.y-d.bounce);vz=(BALLR-REL.z+GRAV*tb*tb/2)/tb}
 const a=pace?1.25*d.move/(tb*tb):.25*d.move/(tb*tb),vyb=v/(1+DRAG*v*tb),vy2=vyb*fr,yb=REL.y-slide(v,tb),turn=pace?d.move*.012*vy2:d.move*.15*vy2;let vx,tBat;
 if(ft){tBat=slideT(v,REL.y-1);vx=(d.x-REL.x-a*tBat*tBat/2)/tBat}else{const tp=(yb-1)/vy2;tBat=tb+tp;if(px!=null){vx=(px-REL.x-a*tb*tb/2)/tb;d.x=px+(fr*(vx+a*tb)+turn)*tp}else vx=(d.x-turn*tp-REL.x-a*tb*tb/2-fr*a*tb*tp)/(tb+fr*tp)}
 d.tr={v,tb,vz,vx,a,yb,vy2,xb:REL.x+vx*tb+a*tb*tb/2,vx2:fr*(vx+a*tb)+turn,up:e*(GRAV*tb-vz),tBat};const s=ballAt(d,tBat+1/(ft?vyb:vy2));d.xs=s.x;d.zs=s.z;return d}
function ballAt(d,t){const q=d.tr;if(t<=q.tb)return{x:REL.x+q.vx*t+q.a*t*t/2,y:REL.y-slide(q.v,t),z:REL.z+q.vz*t-GRAV*t*t/2};
 let u=t-q.tb,up=q.up,w=2*up/GRAV;const x=q.xb+q.vx2*u,y=q.yb-q.vy2*u;for(let n=0;n<6&&u>w;n++){u-=w;up*=.45;w=2*up/GRAV}return{x,y,z:BALLR+Math.max(0,up*u-GRAV*u*u/2)}}
// Flight off the bat: a is the compass angle in degrees (0 straight, + right), el the launch angle, v the speed.
const DT=1/60;
function fly(s0,a,el,v,R0,tmax=9){const r=Math.PI/180,p=[],h=v*Math.cos(el*r);let x=s0.x,y=s0.y,z=Math.max(BALLR,s0.z),vx=h*Math.sin(a*r),vy=h*Math.cos(a*r),vz=v*Math.sin(el*r),b=0,out=-1,dead=false;
 for(let t=0;t<tmax;t+=DT){p.push({x,y,z,b,t});if(dead)break;for(let k=0;k<2;k++){const dt=DT/2,sp=Math.hypot(vx,vy,vz),rolling=z<=BALLR+.002&&Math.abs(vz)<.6;
   if(rolling){z=BALLR;vz=0;const g=Math.hypot(vx,vy),n=Math.max(0,g-(2.6+DRAG*g*g)*dt);if(n<.15){dead=true;break}vx*=n/g;vy*=n/g}else{vx-=DRAG*sp*vx*dt;vy-=DRAG*sp*vy*dt;vz-=(GRAV+DRAG*sp*vz)*dt}
   x+=vx*dt;y+=vy*dt;z+=vz*dt;if(z<BALLR){z=BALLR;b++;if(vz<-.6){const st=Math.min(1,-vz/(Math.hypot(vx,vy)+.1));vz*=-.46;vx*=.9-.22*st;vy*=.9-.22*st}else vz=0}
   const rr=Math.hypot(x,y-10);if(rr>R0){if(out<0)out=p.length;if(z<.5&&rr<R0+6){vx*=.9;vy*=.9}const seat=rr>R0+7.4?1.3+(rr-R0-7.4)*.38:0;if(seat&&z<seat){z=seat;dead=true}else if(rr>R0+6.6&&z<1.2){vx*=-.25;vy*=-.25}}}}
 p.out=out;return p}
const RUN=2.75,REACH=.8,CHASE=6.8,runNeed=n=>.5+n*RUN; // seconds for n runs; fielder's reach and speed
// first moment that any fielder can be where the ball is
function gather(p,fs){for(let k=6;k<p.length;k+=2){const q=p[k];if(q.z>2.1)continue;if(p.out>=0&&k>=p.out)return null;for(let i=0;i<fs.length;i++)if(.4+Math.max(0,Math.hypot(fs[i].x-q.x,fs[i].y-q.y)-REACH)/CHASE<=q.t)return{fi:i,k,t:q.t,air:q.b==0}}return null}
const throwIn=q=>.45+Math.hypot(q.x,q.y)/27;
// Finds a physically possible shot that gives the result the rules engine produced.
function planShot(o,s0,fs,R0,h){const rn=(a,b)=>a+Math.random()*(b-a);
 if(o.exT){const a=o.exT=='lb'?-140*h:172,v=[0,13,17,20,30,32][o.ex]||16;return{a,el:2,v,s0,g:null,kind:'bye',ok:true}}
 if(o.wk=='caught and bowled')return{a:Math.atan2(.35-s0.x,16)*57.3,el:6,v:23,s0,g:{fi:-1,k:Math.round(.72/DT),t:.72},kind:'cb',ok:true};
 const n=o.runs+(o.wk=='run out'?1:0),kt=o.wk=='caught'||o.saved=='caught',w=o.ang??o.dir*62;
 if(n==0&&!kt&&o.intent=='def')return{a:w+rn(-35,35),el:-8,v:rn(4,7.5),s0,g:null,kind:'block',ok:true};
 let best=null,bc=1e9;for(let j=0;j<260&&bc>.35;j++){const spread=14+j*.45,a=clamp(w+rn(-spread,spread),-150,150);let el,v,c=Math.abs(a-w)/90;
  if(o.runs==6&&!o.wk){el=rn(27,46);v=rn(29,43)}else if(kt){el=rn(14,58);v=rn(13,34)}else if(n==4){const l=o.lo;el=l?rn(12,30):rn(0,7);v=l?rn(22,34):rn(23,40)}else if(o.lo){el=rn(9,42);v=rn(9,30)}else{el=rn(-3,6);v=n==0?rn(9,34):rn(9,33)}
  const p=fly(s0,a,el,v,R0,n==4||o.runs==6?7:9),g=gather(p,fs),e=p.out>=0?p[Math.min(p.out,p.length-1)]:null;
  if(o.runs==6&&!o.wk)c+=e&&e.b==0&&e.z>1.6&&!(g&&g.k<p.out)?0:50;else if(kt)c+=g&&g.air&&p[g.k].z>.3&&g.t>.55?0:50;else if(n==4)c+=!g&&e&&e.b>0?0:50;
  else if(!g||g.air&&g.t>.35)c+=50;else{const q=g.t+throwIn(p[g.k]);if(o.wk=='run out')c+=Math.max(0,q-runNeed(n)+.1)+Math.max(0,runNeed(n)-1-q);else c+=n?Math.max(0,runNeed(n)-.1-q)+Math.max(0,q-runNeed(n+1)-.5):Math.max(0,q-3.3)}
  if(c<bc){bc=c;best={a,el,v,s0,g,kind:o.runs==6?'six':n==4?'four':kt?'catch':'field',ok:c<20}}}
 return best}
