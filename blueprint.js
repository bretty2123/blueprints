import {gate,me,esc,ls,when,whoWhen,onUsers,loadBlueprint,openProgress,watchSpots,saveSpot,useSpot,deleteSpot} from './store.js';
import {check,decode,measure,frontView} from './model.js';
const $=i=>document.getElementById(i),fmt=n=>n.toLocaleString('en-US'),L=i=>i<26?String.fromCharCode(65+i):L((i/26|0)-1)+L(i%26);
await gate();
const ID=new URLSearchParams(location.search).get('b')||'';
try{start(check(await loadBlueprint(ID)))}catch(e){console.error(e);$('name').textContent='This blueprint didn’t load';$('pt').textContent=e.message}

function start(D){
const {x0,y0,z0,nx,nz,mats}=D,{lay,at,ymin,ymax}=decode(D),M=measure(D);
// Where the build sits in the world. H is the map's left-to-right axis and V its top-to-bottom axis. Turning the build can swap X and Z.
const TURN={south:['X',1,'Z',1],north:['X',-1,'Z',-1],east:['Z',-1,'X',1],west:['Z',1,'X',-1]},ORIG={x:0,y:0,z:0,...D.origin};
let SPOTS={},SPOT=null,H,V,gy,FRONT;
function place(p){let t;if(p){t=TURN[p.front];FRONT=p.front}else{p=ORIG;t=['X',p.flipX?-1:1,'Z',p.flipZ?-1:1];FRONT=p.flipZ?'north':'south'}
  const ax=(a,k)=>({ax:a,k,o:a=='X'?p.x:p.z,f:n=>(a=='X'?p.x:p.z)+k*n});H=ax(t[0],t[1]);V=ax(t[2],t[3]);gy=y=>p.y+y}
place();
const w3=(x,y,z)=>H.ax=='X'?[H.f(x),gy(y),V.f(z)]:[V.f(z),gy(y),H.f(x)],spot=(x,y,z)=>{const p=w3(x,y,z);return`X ${p[0]}, Y ${p[1]}, Z ${p[2]}`};
const span=(A,a,b)=>{const p=[A.f(a),A.f(b)].sort((p,q)=>p-q);return A.ax+' '+(p[0]==p[1]?p[0]:p.join(' to '))},spanXZ=(x1,x2,z1,z2)=>[span(H,x1,x2),span(V,z1,z2)].sort().join(', ');
const RING=['north','east','south','west'],side=n=>RING[(RING.indexOf(FRONT)+n)%4];
// Blueprint text can hold positions like {h:24}, {y:10} or {front}, which follow the build when it moves.
const fill=t=>String(t??'').replace(/\{(h|v|y|yn):(-?\d+)\}/g,(_,k,n)=>k=='h'?H.ax+' '+H.f(+n):k=='v'?V.ax+' '+V.f(+n):k=='y'?'Y '+gy(+n):gy(+n)).replace(/\{(front|back|left|right|axes)\}/g,(_,k)=>k=='front'?FRONT:k=='back'?side(2):k=='left'?side(1):k=='right'?side(3):`${H.ax} numbers go ${H.k>0?'up':'down'} as you move right, and ${V.ax} numbers go ${V.k>0?'up':'down'} as you move toward the front.`);
const dark=c=>{if(c.length==4)c='#'+[...c.slice(1)].map(q=>q+q).join('');const n=parseInt(c.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11<130};
const bed=(v,n)=>/\bbed$/i.test(mats[v][0])?n/2:n;
const li=(m,n,t='')=>`<li><span class="sw" style="background:${m[1]};color:${dark(m[1])?'#fff':'#111'}">${t}</span>${esc(m[0])}${n==null?'':`<b>${fmt(n)}</b>`}</li>`;
function fit(c,w,h){const W=Math.floor(c.clientWidth)||320,s=W/w,d=Math.min(3,devicePixelRatio||1,Math.sqrt(16e6/(W*s*h)));c.style.height=s*h+'px';c.width=W*d;c.height=s*h*d;const g=c.getContext('2d');g.scale(d,d);return[g,s]}
const LN=new Set(mats.flatMap((m,i)=>/lantern$/i.test(m[0])&&!/jack|sea/i.test(m[0])?[i]:[]));

/* ---- page text ---- */
document.title=D.name+' blueprint';$('name').textContent=D.name;$('nw').textContent=(D.size?.wide||M.wide)+' blocks';$('nh').textContent=(D.size?.tall||M.tall)+' blocks';$('nt').textContent=fmt(M.total);
const ROOMS=D.rooms||[];$('nrw').hidden=!ROOMS.length;$('nr').textContent=ROOMS.length;
const pic=(src,alt)=>{const i=new Image;i.src=src;i.alt=alt||'';return i},okSrc=s=>typeof s=='string'&&(/^data:image\/(png|jpeg|webp);/.test(s)||/^[\w-]+\.(png|jpe?g|webp)$/.test(s));
if(okSrc(D.image))$('hero').append(pic(D.image,D.imageAlt));else{const c=document.createElement('canvas');frontView(D,c);$('hero').append(c)}
const FLOORS=D.floors?.length?D.floors:[...new Set(ROOMS.map(r=>r.f))].sort((a,b)=>a-b).map((f,i)=>[f,'Floor '+(i+1)]);
const JUMPS=D.jumps?.length?D.jumps:FLOORS.length?FLOORS:[[Math.max(0,ymin),'Bottom']];
const AREAS=D.areas?.length?D.areas:[['Whole site',[x0,z0,x0+nx-1,z0+nz-1]]];

/* ---- layer map ---- */
const K_='bp:view:'+ID,saved=ls.get(K_,{}),clampY=y=>Math.max(ymin,Math.min(ymax,y));
// Settings are remembered on this device for each person: display choices for every blueprint, and hidden blocks for each blueprint.
const PK='bp:prefs:'+me.pid,HK='bp:hide:'+ID+':'+me.pid,pref={bw:saved.bw,num:saved.num,pad:saved.pad,feet:saved.feet,...ls.get(PK,{})};
let Y=clampY(saved.y??D.startLayer??Math.max(0,ymin)),A=AREAS[saved.a]?saved.a:AREAS[D.startArea]?D.startArea:0,sel=null,BW=pref.bw??1,MULTI=!!pref.multi,STACK=!!pref.stack,BOXD=null;const SEL=new Map();const HIDE=new Set(ls.get(HK,[]).map(n=>mats.findIndex((m,i)=>i&&m[0]==n)).filter(v=>v>0));
const prog=openProgress(ID,D.name,{cells:()=>queueMicrotask(sync),steps:s=>queueMicrotask(()=>steps(s)),status,auto:true});
const isDone=(x,y,z)=>!!prog.done.get(y)?.has(x+','+z);
const eye=on=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${on?'':'<path d="M4 20 20 4"/>'}</svg>`;
const nameY=y=>y<0?'below ground':JUMPS.find(j=>j[0]==y)?.[1].toLowerCase()||'';
const run=(x,y,z,v)=>{let n=1;while(at(x,y+n,z)==v)n++;return n};
/* The map shows one flat slice. From above that is a layer, and SIDE is ''. For a wall, SIDE is the side you stand on and S is the row you're looking at.
   Map squares are [u,v]: to3() gives the block at a square, and uv() gives the square of a block. Marks are always saved by block, so every view shares them. */
const SIDES=['front','back','left','right'],flat=()=>SIDE=='front'||SIDE=='back',areaBox=()=>AREAS[A][1],cap=t=>t[0].toUpperCase()+t.slice(1);
let SIDE=SIDES.includes(saved.sd)?saved.sd:'',S=Number.isInteger(saved.s)?saved.s:0;
const to3=(u,v)=>!SIDE?[u,Y,v]:SIDE=='front'?[u,-v,S]:SIDE=='back'?[-u,-v,S]:SIDE=='left'?[S,-v,u]:[S,-v,-u];
const uv=(x,y,z)=>!SIDE?[x,z]:[SIDE=='front'?x:SIDE=='back'?-x:SIDE=='left'?z:-z,-y],dep=(x,y,z)=>!SIDE?y:flat()?z:x;
const IN=()=>SIDE=='back'||SIDE=='left'?1:-1,cur=()=>SIDE?S:Y; // IN: the way deeper into the build, or down a layer
const val=(u,v)=>at(...to3(u,v)),under3=(u,v)=>{const p=to3(u,v);p[!SIDE?1:flat()?2:0]+=IN();return at(...p)};
const axes=()=>!SIDE?[H,V]:[flat()?{ax:H.ax,f:u=>H.f(SIDE=='back'?-u:u)}:{ax:V.ax,f:u=>V.f(SIDE=='right'?-u:u)},{ax:'Y',f:v=>gy(-v)}];
const slice=n=>!SIDE?'Y '+gy(n):flat()?V.ax+' '+V.f(n):H.ax+' '+H.f(n);
// First and last slice in reach. Walls start at the row closest to you.
const ends=()=>{if(!SIDE)return[ymin,ymax];const b=areaBox(),r=flat()?[Math.max(b[1],z0),Math.min(b[3],z0+nz-1)]:[Math.max(b[0],x0),Math.min(b[2],x0+nx-1)];return IN()>0?r:r.reverse()};
// The rows that hold real walls: many blocks standing on top of each other. Floors don't count.
const wallMemo={};const walls=()=>wallMemo[SIDE+A]||(wallMemo[SIDE+A]=(()=>{const[a,z]=ends(),d=IN(),b=areaBox(),c=[],keepS=S;
for(S=a;d>0?S<=z:S>=z;S+=d){let n=0;const lo=flat()?b[0]:b[1],hi=flat()?b[2]:b[3];for(let q=lo;q<=hi;q++)for(let y=Math.max(1,ymin);y<ymax;y++){const p=flat()?[q,y,S]:[S,y,q];if(at(...p)&&at(p[0],y+1,p[2]))n++}c.push([S,n])}S=keepS;
const top=Math.max(...c.map(q=>q[1])),out=[];for(const i of c.map((_,i)=>i).sort((p,q)=>c[q][1]-c[p][1])){if(c[i][1]<top*.3||!c[i][1]||out.length>7)break;let j=i;while(j&&c[j-1][1]>c[i][1]*.55&&i-j<3)j--;if(out.every(k=>Math.abs(k-j)>2))out.push(j)}
return out.sort((p,q)=>p-q).map(i=>c[i][0])})());
// VX, VY and K work as if the map were straight. ROT turns that picture around the middle of the screen, and um() maps a screen point back onto it.
const TAU=Math.PI*2,norm=a=>{a=((a%TAU)+TAU)%TAU;return a>Math.PI?a-TAU:a};let RTOP=norm(+saved.r||0),ROT=SIDE?0:RTOP;
const turn=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)],um=([x,y])=>{if(!ROT)return[x,y];const c=cv.clientWidth/2,e=cv.clientHeight/2,q=turn(x-c,y-e,-ROT);return[q[0]+c,q[1]+e]};
const keep=()=>{ls.set(K_,{y:Y,a:A,r:SIDE?RTOP:ROT,sd:SIDE,s:S});ls.set(PK,{bw:BW,num:NUM,pad:PAD,feet:FEET,multi:MULTI,stack:STACK,sort:SORT,dir:DIR});ls.set(HK,[...HIDE].map(v=>mats[v][0]))};
// Turning keeps the spot under the fingers in place.
function setRot(a,p=[cv.clientWidth/2,cv.clientHeight/2]){let u=um(p);const x=VX+u[0]/K,y=VY+u[1]/K;ROT=norm(a);if(Math.abs(ROT)<1e-4)ROT=0;u=um(p);VX=x-u[0]/K;VY=y-u[1]/K;compass();render()}
let spin=0;function glide(to){cancelAnimationFrame(spin);const from=ROT,by=norm(to-from),t0=performance.now(),still=matchMedia('(prefers-reduced-motion: reduce)').matches,go=t=>{const q=still?1:Math.max(0,Math.min(1,(t-t0)/220));setRot(q<1?from+by*q*(2-q):to);if(q<1)spin=requestAnimationFrame(go);else keep()};go(t0)}
// Settle onto the nearest quarter turn when the fingers stop close to it.
const settle=()=>{const q=Math.round(ROT/(Math.PI/2))*Math.PI/2;Math.abs(norm(ROT-q))<.14?glide(q):keep()};
const compass=()=>{$('needle').style.transform=`rotate(${{south:0,east:90,north:180,west:-90}[FRONT]+ROT*180/Math.PI}deg)`;$('comp').setAttribute('aria-label',ROT?'Straighten the map':'Compass. The map is straight')};
let NUM=pref.num??true,PAD=pref.pad??innerWidth>700,FEET=pref.feet??true,PIN=null;
let K=0,VX=0,VY=0,SORT=['n','a','h','c'].includes(pref.sort)?pref.sort:'n',DIR=pref.dir==1?1:-1,FULL=false,raf=0;
const cv=$('cv'),box=()=>{const b=areaBox();return!SIDE?b:[...(SIDE=='front'?[b[0],b[2]]:SIDE=='back'?[-b[2],-b[0]]:SIDE=='left'?[b[1],b[3]]:[-b[3],-b[1]])].flatMap((q,i)=>i?[q,-ymin]:[q,-ymax])},dim=()=>{const b=box();return[b[2]-b[0]+1,b[3]-b[1]+1]};
const fitK=()=>{const[a,b]=dim(),c=Math.abs(Math.cos(ROT)),n=Math.abs(Math.sin(ROT)),w=a*c+b*n,h=a*n+b*c;return Math.min(cv.clientWidth/w,cv.clientHeight/h)};
// A wall is framed by its own blocks, without the empty sky. One that doesn't fit starts at the ground.
function reset(k){const[w,h]=dim(),W=cv.clientWidth,Q=cv.clientHeight;if(SIDE){const b=box(),e=[1e9,1e9,-1e9,-1e9];for(let v=b[1];v<=b[3];v++)for(let u=b[0];u<=b[2];u++)if(val(u,v))e[0]=Math.min(e[0],u-b[0]),e[1]=Math.min(e[1],v-b[1]),e[2]=Math.max(e[2],u-b[0]+1),e[3]=Math.max(e[3],v-b[1]+1);
if(e[2]>0){const p=Math.min(28,W/(e[2]-e[0]+4),Q/(e[3]-e[1]+4));K=k?p:Math.max(p,9);VX=(e[0]+e[2]-W/K)/2;VY=e[3]-e[1]+4>Q/K?e[3]+2-Q/K:(e[1]+e[3]-Q/K)/2;return render()}}
K=k||Math.max(fitK(),12);VX=(w-W/K)/2;VY=(h-Q/K)/2;render()}
function clamp(){const[w,h]=dim(),hw=cv.clientWidth/K/2,hh=cv.clientHeight/K/2;VX=Math.max(-hw,Math.min(w-hw,VX));VY=Math.max(-hh,Math.min(h-hh,VY))}
function zoom(f,px=cv.clientWidth/2,py=cv.clientHeight/2){[px,py]=um([px,py]);const k=Math.max(fitK()*.8,Math.min(60,K*f));VX+=px/K-px/k;VY+=py/K-py/k;K=k;render()}
const render=()=>{raf=raf||requestAnimationFrame(paint)};
const mod=(a,b)=>((a%b)+b)%b;
function paint(){raf=0;const W=cv.clientWidth,CH=cv.clientHeight;if(!W)return;clamp();const d=Math.min(3,devicePixelRatio||1);if(cv.width!=Math.round(W*d)||cv.height!=Math.round(CH*d)){cv.width=Math.round(W*d);cv.height=Math.round(CH*d)}
const g=cv.getContext('2d'),s=K,b=box(),[w,h]=dim(),[AU,AV]=axes();g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,CH);const co=Math.cos(ROT),si=Math.sin(ROT),cx=W/2,cy=CH/2,view=[[0,0],[W,0],[0,CH],[W,CH]].map(um),ux=view.map(q=>q[0]),uy=view.map(q=>q[1]);
if(ROT){g.translate(cx,cy);g.rotate(ROT);g.translate(-cx,-cy)}
const i0=Math.max(0,Math.floor(VX+Math.min(...ux)/s)),i1=Math.min(w,Math.ceil(VX+Math.max(...ux)/s)),j0=Math.max(0,Math.floor(VY+Math.min(...uy)/s)),j1=Math.min(h,Math.ceil(VY+Math.max(...uy)/s)),pad=s*.75;
for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){const x=b[0]+i,z=b[1]+j;const v=val(x,z),q=v?0:under3(x,z);if(!v&&!q)continue;const X=(i-VX)*s,Z=(j-VY)*s,off=HIDE.has(v),qx=X+s/2-cx,qy=Z+s/2-cy,sx=cx+qx*co-qy*si,sy=cy+qx*si+qy*co;if(ROT&&(sx<-pad||sy<-pad||sx>W+pad||sy>CH+pad))continue;
if(v){g.fillStyle=mats[v][1];if(off)g.globalAlpha=.12}else if(q&&!HIDE.has(q)){g.fillStyle=mats[q][1];g.globalAlpha=.22}else continue;g.fillRect(X,Z,s+.4,s+.4);g.globalAlpha=1;
if(v&&!off&&s>=5&&BW>0){const c=parseInt(mats[v][1].slice(1),16),pale=.3*(c>>16)+.59*(c>>8&255)+.11*(c&255)>195,t=Math.min(s*.35,BW*(pale?Math.max(1.5,Math.min(3,s*.12)):.6));g.strokeStyle=pale?'#333':'#0005';g.lineWidth=t;g.strokeRect(X+t/2,Z+t/2,s-t,s-t)}
if(NUM&&v&&!off&&s>=8){const p=to3(x,z),r=run(...p,v);g.fillStyle=dark(mats[v][1])?'#fff':'#111';g.font=`600 ${Math.min(18,s*.75)}px sans-serif`;g.textAlign='center';if(ROT){g.save();g.setTransform(d,0,0,d,sx*d,sy*d);g.fillText(r,0,s*.28,s);g.restore()}else g.fillText(r,X+s/2,Z+s*.78,s);g.textAlign='left'}if(v&&isDone(...to3(x,z))){g.fillStyle='rgba(75,75,75,.78)';g.fillRect(X,Z,s,s)}}
const line=(m,p,vert)=>{if(s<5&&!m)return;g.fillStyle=m?'#1d4fa888':'#0002';vert?g.fillRect(p,(j0-VY)*s,m?1:.5,(j1-j0)*s):g.fillRect((i0-VX)*s,p,(i1-i0)*s,m?1:.5)};
for(let i=i0;i<=i1;i++)line(AU.f(b[0]+i)%10==0,(i-VX)*s,1);for(let j=j0;j<=j1;j++)line(AV.f(b[1]+j)%10==0,(j-VY)*s,0);
// Edge labels stay upright. Each sits where its row or column meets the top or left edge of the screen.
const labels=()=>{g.setTransform(d,0,0,d,0,0);g.font='600 11px sans-serif';const st=s*10<44?20:10,flat=Math.abs(co)>=Math.abs(si),tag=(t,x,y)=>{const w=g.measureText(t).width+4;g.fillStyle='#ffffffe0';g.fillRect(x,y,w,13);g.fillStyle='#1d4fa8';g.fillText(t,x+2,y+10)};
const top=(t,x)=>{if(x>30&&x<W-20)tag(t,ROT?x-14:x+1,0)},left=(t,y)=>{if(y>14&&y<CH-10)tag(t,0,ROT?y-6:y+1)},m=ROT?.5:0;
for(let i=i0;i<i1;i++)if(AU.f(b[0]+i)%st==0){const p=(i+m-VX)*s-cx,t=AU.ax+' '+AU.f(b[0]+i);flat?top(t,cx+p*co-si*((-cy-p*si)/co)):left(t,cy+p*si+co*((cx+p*co)/si))}
for(let j=j0;j<j1;j++)if(AV.f(b[1]+j)%st==0){const p=(j+m-VY)*s-cy,t=AV.ax+' '+AV.f(b[1]+j);flat?left(t,cy+p*co+si*((p*si-cx)/co)):top(t,cx-p*si+co*((-cy-p*co)/si))}};
const ring=(x,z,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.strokeRect((x-b[0]-VX)*s+w/2,(z-b[1]-VY)*s+w/2,s-w,s-w)};
if(MULTI){g.fillStyle='#00b7ff66';SEL.forEach(([x,z])=>g.fillRect((x-b[0]-VX)*s,(z-b[1]-VY)*s,s,s));const t=Math.max(1,Math.min(2,s*.15));SEL.forEach(([x,z])=>ring(x,z,'#0077c8',t));const f=SEL.values().next().value;if(f){const w=Math.max(3,s*.18);ring(f[0],f[1],'#fff',w+2);ring(f[0],f[1],'#e0115f',w)}
if(BOXD){const[a,c,d,e]=boxOf(BOXD);g.fillStyle='#00b7ff33';g.strokeStyle='#0077c8';g.lineWidth=2;g.setLineDash([6,4]);const q=[(a-b[0]-VX)*s,(c-b[1]-VY)*s,(d-a+1)*s,(e-c+1)*s];g.fillRect(...q);g.strokeRect(...q);g.setLineDash([])}}
else if(sel)ring(sel[0],sel[1],'#e0115f',2.5);
// A block that was just looked up pulses for a moment, then keeps a plain ring until the next tap.
if(pinned()){const t=(performance.now()-PIN.t)/2400,[pu,pv]=uv(PIN.x,PIN.y,PIN.z);ring(pu,pv,'#fff',Math.max(3,s*.18)+2);ring(pu,pv,'#e0115f',Math.max(3,s*.18));
if(t<1&&!calm()){const q=t*3%1,r=s*(.5+q*1.6);g.globalAlpha=1-q;g.strokeStyle='#e0115f';g.lineWidth=5;g.strokeRect((pu-b[0]-VX+.5)*s-r,(pv-b[1]-VY+.5)*s-r,r*2,r*2);g.globalAlpha=1;render()}}
labels()}
const pinned=()=>PIN&&dep(PIN.x,PIN.y,PIN.z)==cur();
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const boxOf=q=>{const b=box(),c=(v,a,z)=>Math.max(a,Math.min(z,v)),x=[c(q[0],b[0],b[2]),c(q[2],b[0],b[2])],z=[c(q[1],b[1],b[3]),c(q[3],b[1],b[3])];return[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]};

// Every block of each kind on this layer, inside the chosen area.
function here(){const b=box(),m={};for(let v=b[1];v<=b[3];v++)for(let u=b[0];u<=b[2];u++){const p=to3(u,v),k=at(...p);if(k){const e=m[k]||(m[k]={n:0,d:0,c:[]});e.n++;e.c.push(p);if(isDone(...p))e.d++}}return m}
function draw(){SEL.forEach(([x,z],k)=>{if(HIDE.has(val(x,z)))SEL.delete(k)}); // hiding a block also drops it from the selection
const L_=here();K?render():reset();
info();
jumpsUI();const[e0,e1]=ends(),c0=cur(),mk=[...$('jumps').children].findIndex(q=>+q.dataset.y==c0);$('sa').value=A;$('sf').value=mk<0?'':mk;$('fy').textContent=slice(c0);
$('ln').textContent=SIDE?`${cap(SIDE)} side, ${slice(S)}`:'Y '+gy(Y)+(nameY(Y)?', '+nameY(Y):'');$('lay').min=SIDE?0:ymin;$('lay').max=SIDE?Math.abs(e1-e0):ymax;$('lay').value=SIDE?Math.abs(S-e0):Y;$('dn').disabled=$('fdn').disabled=c0==e0;$('up').disabled=$('fup').disabled=c0==e1;
const all=Object.entries(L_).map(([k,e])=>({v:+k,...e,on:!HIDE.has(+k),ok:e.d==e.n})),tn=all.reduce((q,e)=>q+e.n,0),td=all.reduce((q,e)=>q+e.d,0);
$('lp').textContent=tn?`${fmt(td)} of ${fmt(tn)} blocks done ${SIDE?'in this row':'on this layer'} in ${AREAS[A][0]}`:`Nothing to place here ${SIDE?'in this row':'on this layer'}.`;
const nm=e=>mats[e.v][0];all.sort((p,q)=>DIR*(SORT=='n'?p.n-q.n:SORT=='h'?q.on-p.on:SORT=='c'?p.ok-q.ok:nm(p).localeCompare(nm(q)))||nm(p).localeCompare(nm(q)));$('all').disabled=!HIDE.size;$('fn').textContent=HIDE.size?`Filter (${HIDE.size})`:'Filter';
const grp=e=>SORT=='h'?(e.on?'Visible':'Hidden'):SORT=='c'?(e.ok?'Checked off':'Not checked off'):'';
const focus=document.activeElement?.closest?.('#lk')&&document.activeElement.dataset;
$('lk').innerHTML=all.length?all.map((e,i)=>{const G=grp(e),m=mats[e.v];return(G&&(!i||grp(all[i-1])!=G)?`<li class="grp">${G} (${all.filter(q=>grp(q)==G).length})</li>`:'')+`<li><label class="ck"><small>${e.ok?'Done':e.d?'Partly':'To do'}</small><input type="checkbox" data-d="${e.v}" ${e.ok?'checked':''} aria-label="${esc(m[0])} done on this layer"></label><span class="sw" style="background:${m[1]}"></span><span class="nm">${esc(m[0])}</span><b>${e.d&&!e.ok?fmt(bed(e.v,e.d))+' / ':''}${fmt(bed(e.v,e.n))}</b><span class="ck"><small>${e.on?'Shown':'Hidden'}</small><button data-v="${e.v}" aria-pressed="${e.on}" aria-label="${e.on?'Hide':'Show'} ${esc(m[0])}">${eye(e.on)}</button></span></li>`}).join(''):`<li>Nothing in this area ${SIDE?'in this row':'on this layer'}.</li>`;
$('lk').querySelectorAll('input').forEach(q=>{const e=L_[q.dataset.d];q.indeterminate=e.d>0&&e.d<e.n});
if(focus){const q=focus.d?`[data-d="${focus.d}"]`:`[data-v="${focus.v}"]`;$('lk').querySelector(q)?.focus({preventScroll:true})}
[...$('areas').children].forEach((q,i)=>q.setAttribute('aria-pressed',i==A));[...$('jumps').children].forEach(q=>q.setAttribute('aria-pressed',+q.dataset.y==cur()));keep()}

/* ---- what's selected ---- */
const up3=([x,y,z],all)=>{const v=at(x,y,z);return Array.from({length:v?all?run(x,y,z,v):1:0},(_,i)=>[x,y+i,z])},colOf=(u,v)=>up3(to3(u,v),STACK&&!SIDE),picked=()=>[...SEL.values()].flatMap(([x,z])=>colOf(x,z));
const ext=c=>c.reduce((e,[x,y,z])=>[Math.min(e[0],x),Math.max(e[1],x),Math.min(e[2],y),Math.max(e[3],y),Math.min(e[4],z),Math.max(e[5],z)],[1e9,-1e9,1e9,-1e9,1e9,-1e9]);
const kinds=c=>{const m=new Map;c.forEach(p=>{const n=mats[at(...p)][0];m.set(n,(m.get(n)||0)+1)});return[...m].sort((a,b)=>b[1]-a[1])};
const spanY=e=>'Y '+gy(e[2])+(e[3]>e[2]?' to '+gy(e[3]):'');
// One line for the activity log, in world coordinates.
const describe=c=>{if(c.length==1)return`${mats[at(...c[0])][0]} at ${spot(...c[0])}`;const k=kinds(c),e=ext(c);return`${k.slice(0,3).map(([n,q])=>`${n} ${fmt(q)}`).join(', ')}${k.length>3?`, ${k.length-3} more types`:''}. ${spanXZ(e[0],e[1],e[4],e[5])}, ${spanY(e)}`};
let MORE=false;const UNDO=[];
function info(){const I=$('info'),B=$('mark');$('stackb').hidden=!MULTI||!!SIDE||!SEL.size;$('undo').disabled=!UNDO.length;$('mx').hidden=!MULTI||!SEL.size;$('mx').textContent=`Deselect ${fmt(SEL.size)}`;$('mm').hidden=MULTI?!SEL.size:!sel;
if(!MULTI){const p=sel&&to3(...sel),v=p?at(...p):0,d=v&&prog.done.get(p[1])?.get(p[0]+','+p[2]),w=d&&whoWhen(d);B.hidden=!v;B.textContent=d?'Reset':'Complete';
I.innerHTML=!sel?'<span class="sz">Tap a block to see its details.</span>':`<b>${spot(...p)}</b> · ${v?esc(mats[v][0]):'Empty'}${v?`<br>Stack height ${run(...p,v)} · ${d?'Completed'+(w?` by <b>${esc(w.name)}</b>, ${when(w.at)}`:''):'Not completed'}`:''}`;return}
const c=picked(),dn=c.filter(p=>isDone(...p)).length;B.hidden=!c.length;B.textContent=c.length&&dn==c.length?'Reset':'Complete';
if(!c.length&&pinned()){const v=at(PIN.x,PIN.y,PIN.z);I.innerHTML=`<b>${spot(PIN.x,PIN.y,PIN.z)}</b> · ${v?esc(mats[v][0]):'Empty'}<br><span class="sz">Tap it to select it.</span>`;return}
if(!c.length){I.innerHTML='<span class="sz">Tap blocks or drag a box to select. To move the map, drag with two fingers, or hold Control, Command or the space bar while you drag.</span>';return}
const e=ext(c),k=kinds(c),f=SEL.values().next().value,m=MORE?k:k.slice(0,3);
I.innerHTML=`<b>${fmt(c.length)} block${c.length>1?'s':''}</b> · ${SIDE?`${Math.max(e[1]-e[0],e[5]-e[4])+1} wide × ${e[3]-e[2]+1} high`:`${e[1]-e[0]+1} × ${e[5]-e[4]+1}${STACK?` × ${e[3]-e[2]+1} high`:''}`} · ${fmt(dn)} done<br>${m.map(([n,q])=>`${esc(n)} <b>${fmt(q)}</b>`).join(' · ')}${k.length>3?` <button id="more" class="link">${MORE?'less':`+${k.length-3} more`}</button>`:''}<br><span class="first" aria-hidden="true"></span>First: ${spot(...to3(...f))}${c.length>1?` · Covers ${spanXZ(e[0],e[1],e[4],e[5])}${STACK||SIDE?', '+spanY(e):''}`:''}`;
const b=$('more');if(b)b.onclick=()=>{MORE=!MORE;info()}}
function change(sets){const n=sets.reduce((a,[c])=>a+c.length,0);if(n>1000&&!confirm(`Change ${fmt(n)} blocks at once?`))return draw();
const did=sets.map(([c,on])=>[prog.mark(c,on,describe),on]).filter(([c])=>c.length);if(did.length){UNDO.push(did);if(UNDO.length>20)UNDO.shift()}sync()}
const mark=(c,on)=>change([[c,on]]);
const unpick=()=>{SEL.clear();MORE=false;BOXD=null};

/* ---- progress ---- */
let queued=0,sum='',timer;
function sync(){if(queued)return;queued=requestAnimationFrame(()=>{queued=0;draw();total()})}
function total(){if(!prog.ready())return;let d=0,last=0;prog.done.forEach((s,y)=>s.forEach((v,k)=>{if(typeof v=='string'){const t=parseInt(v.split('.')[1],36);if(t>last)last=t}const i=k.indexOf(',');if(at(+k.slice(0,i),y,+k.slice(i+1)))d++}));
status.last=last*1000;stamp();
const p=!M.total?0:d>=M.total?100:Math.min(99.9,Math.floor(d/M.total*1000)/10);$('pb').firstElementChild.style.width=p+'%';$('pb').setAttribute('aria-valuenow',p);$('pt').textContent=`${d&&!p?'Under 0.1':p}% built: ${fmt(d)} of ${fmt(M.total)} blocks`;
if(sum!==d&&(sum!==''||d)){clearTimeout(timer);timer=setTimeout(()=>{sum=d;prog.summary(d,M.total)},1500)}}
// A small note in the corner of the map. It only stands out when something needs attention.
function status(s,x){if(s=='saved'&&status.s=='saving')status.t=Date.now();status.s=s;status.x=x;stamp()}
function stamp(){const s=status.s,x=status.x,t=Math.max(status.t||0,status.last||0),e=$('saved');e.className=s=='error'||s=='offline'?'warn':'';
e.textContent=s=='error'?x:s=='offline'?'Offline.'+(x?` ${fmt(x)} change${x>1?'s':''} will save when you’re back online.`:''):s=='saving'?'Saving…':t?'Saved '+new Date(t).toLocaleString('en-US',new Date(t).toDateString()==new Date().toDateString()?{hour:'numeric',minute:'2-digit'}:{month:'short',day:'numeric'}):''}
onUsers(()=>info());

/* ---- controls ---- */
$('areas').innerHTML=AREAS.map((a,i)=>`<button data-i="${i}">${esc(a[0])}</button>`).join('');
// Shortcuts: floors when you look from above, and the main walls when you look from a side.
let JK='';function jumpsUI(){const k=SIDE+A+slice(0);if(k==JK)return;JK=k;const o=SIDE?walls().map((w,i)=>[w,`Wall ${i+1}: ${slice(w)}`]):JUMPS;$('jumps').innerHTML=o.map(j=>`<button data-y="${+j[0]}">${esc(j[1])}</button>`).join('');$('sf').innerHTML=`<option value="" hidden>${SIDE?'Other row':'Single layer'}</option>`+o.map((j,i)=>`<option value="${i}">${esc(j[1])}</option>`).join('')}
$('lk').onclick=e=>{const q=e.target.closest('button');if(!q)return;const v=+q.dataset.v;HIDE.has(v)?HIDE.delete(v):HIDE.add(v);draw()};
$('all').onclick=()=>{HIDE.clear();draw()};$('none').onclick=()=>{$('lk').querySelectorAll('button').forEach(q=>HIDE.add(+q.dataset.v));draw()};
$('lk').onchange=e=>{const v=e.target.dataset.d;if(v)mark(here()[v].c,e.target.checked)};
const upBtn=()=>{$('totop').hidden=$('layers').getBoundingClientRect().top>0};addEventListener('scroll',upBtn,{passive:true});upBtn();$('totop').onclick=()=>scrollTo({top:0,behavior:'smooth'});
$('areas').onclick=e=>{const i=e.target.dataset.i;if(i){A=+i;sel=PIN=null;unpick();K=0;draw()}};$('jumps').onclick=e=>{const y=e.target.dataset.y;if(y)go(+y)};
const goY=y=>{y=clampY(y);if(y!=Y){unpick();PIN=null}Y=y;draw()};
const goS=n=>{const[a,z]=ends();n=Math.max(Math.min(a,z),Math.min(Math.max(a,z),n));if(n!=S){unpick();PIN=null}S=n;draw()},go=n=>SIDE?goS(n):goY(n);
$('lay').oninput=e=>go(SIDE?ends()[0]+IN()*e.target.value:+e.target.value);$('dn').onclick=$('fdn').onclick=()=>go(SIDE?S-IN():Y-1);$('up').onclick=$('fup').onclick=()=>go(SIDE?S+IN():Y+1);
/* ---- looking from above or from a side ---- */
function viewUI(){const w=!!SIDE,set=(i,t,l)=>{$(i).textContent=t;$(i).setAttribute('aria-label',l)};$('view').value=SIDE;$('cb').hidden=w;$('face').textContent=w?`Facing ${side({front:2,back:0,left:3,right:1}[SIDE])}`:'';$('slg').textContent=w?'Row':'Layer';$('sfg').textContent=w?'Area and wall':'Area and floor';
set('dn',w?'Closer':'Down',w?'Row closer to you':'Layer down');set('up',w?'Deeper':'Up',w?'Row farther in':'Layer up');set('fdn',w?'◀':'▼',w?'Row closer to you':'Layer down');set('fup',w?'▶':'▲',w?'Row farther in':'Layer up');$('fph').textContent=w?'Blocks in this row':'Blocks on this layer';$('fp2').setAttribute('aria-label',$('fph').textContent);$('fpn').textContent=`Ticking a box completes every one of that block ${w?'in this row':'on this layer'} only, in the area you’re viewing. It ticks itself once they’re all done.`}
function setView(v,p,n){if(!SIDE)RTOP=ROT;cancelAnimationFrame(spin);SIDE=v;ROT=v?0:RTOP;sel=PIN=null;unpick();K=0;if(v)S=n??(p?dep(...p):walls()[0]??ends()[0]);viewUI();compass();if(p)show(...p);else v?goS(S):draw()}
// The side to look at a block from: along the wall it's part of, from the emptier side.
function facing(x,y,z){let a=0,b=0;const n=[0,0,0,0];for(let h=-3;h<9;h++){if(y+h<1)continue;for(let d=-8;d<9;d++){a+=!!at(x+d,y+h,z);b+=!!at(x,y+h,z+d)}for(let d=1;d<nz;d++){n[0]+=!!at(x,y+h,z+d);n[1]+=!!at(x,y+h,z-d)}for(let d=1;d<nx;d++){n[2]+=!!at(x-d,y+h,z);n[3]+=!!at(x+d,y+h,z)}}return a>=b?n[0]<=n[1]?'front':'back':n[2]<=n[3]?'left':'right'}
$('view').onchange=e=>{const v=e.target.value,f=SEL.values().next().value||sel,p=f&&to3(...f);setView(v,p&&at(...p)&&(!v||!SIDE&&facing(...p)==v)?p:null)};
$('mark').onclick=()=>{const c=target().cells;mark(c,!c.every(p=>isDone(...p)))};
$('mode').onclick=e=>{const m=e.target.dataset.m;if(!m)return;MULTI=m=='multi';const f=SEL.values().next().value;PIN=null;if(!MULTI){if(f)sel=f;unpick()}modeUI();info();render();keep()};
$('stackb').onclick=e=>{const m=e.target.dataset.s;if(!m)return;STACK=m=='1';modeUI();info();keep()};
const modeUI=()=>{[...$('mode').children].forEach(q=>q.setAttribute('aria-pressed',(q.dataset.m=='multi')==MULTI));[...$('stackb').children].forEach(q=>q.setAttribute('aria-pressed',(q.dataset.s=='1')==STACK));cv.style.cursor=MULTI?'crosshair':''};modeUI();
$('mx').onclick=()=>{unpick();info();render()};
$('undo').onclick=()=>{const u=UNDO.pop();if(u)u.forEach(([c,on])=>prog.mark(c,!on,q=>'Undo. '+describe(q)));sync()};
const column=()=>up3(to3(...sel),true);
const P=new Map();let moved=0,gs=1,last={};
const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const cell=p=>{const[x,y]=um(p),b=box();return[b[0]+Math.floor(VX+x/K),b[1]+Math.floor(VY+y/K)]};let boxing=false,twist=0,turning=false;
// btn: which mouse button is down. ctx: the computer asked for a right-click menu, which on a Mac also means Control-click.
let btn=0,ctx=false,held=false,holdT=0,from=[0,0],SPACE=false,HOVER=false;
cv.oncontextmenu=e=>{e.preventDefault();if(P.size==1)ctx=true};
const inMap=([x,z])=>{const b=box();return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]};
// Stops iOS from zooming the page, selecting text or showing its magnifier on quick taps and long presses. The map's own taps and gestures use pointer events, so they still work.
cv.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);if(!P.size){moved=0;btn=e.button;ctx=held=false;from=pos(e);clearTimeout(holdT);if(e.pointerType!='mouse'&&btn==0){const at_=[e.clientX,e.clientY];holdT=setTimeout(()=>{if(P.size!=1)return;held=true;boxing=false;BOXD=null;openMenu(cell(from),...at_)},500)}boxing=MULTI&&btn==0&&!e.ctrlKey&&!e.metaKey&&!SPACE;BOXD=boxing?[...cell(pos(e)),...cell(pos(e))]:null}P.set(e.pointerId,pos(e));if(P.size>1){clearTimeout(holdT);moved=99;boxing=false;BOXD=null;twist=0;turning=false;cancelAnimationFrame(spin)}};
cv.onpointermove=e=>{const p=P.get(e.pointerId);if(!p)return;const n=pos(e),q=[...P].find(r=>r[0]!=e.pointerId);moved+=Math.hypot(n[0]-p[0],n[1]-p[1]);P.set(e.pointerId,n);if(Math.hypot(n[0]-from[0],n[1]-from[1])>10)clearTimeout(holdT);if(held)return;
if(q){const t=q[1],d0=Math.hypot(p[0]-t[0],p[1]-t[1]),d1=Math.hypot(n[0]-t[0],n[1]-t[1]);const v=turn((n[0]-p[0])/2,(n[1]-p[1])/2,-ROT),mid=[(n[0]+t[0])/2,(n[1]+t[1])/2];VX-=v[0]/K;VY-=v[1]/K;if(d0)zoom(d1/d0,...mid);
// A pinch always wobbles a little, so turning starts only after a clear twist.
if(SIDE)return;const by=norm(Math.atan2(n[1]-t[1],n[0]-t[0])-Math.atan2(p[1]-t[1],p[0]-t[0]));if(d0>20){twist+=by;if(turning)setRot(ROT+by,mid);else if(Math.abs(twist)>.17)turning=true}}else if(boxing){const c=cell(n);BOXD[2]=c[0];BOXD[3]=c[1];if(moved>=8)render()}else{const v=turn(n[0]-p[0],n[1]-p[1],-ROT);VX-=v[0]/K;VY-=v[1]/K;render()}};
const lift=()=>{if(turning&&P.size==2){turning=false;settle()}};
cv.onpointerup=e=>{lift();clearTimeout(holdT);
if(held){if(P.size==1)held=false;P.delete(e.pointerId);return}
if(P.size==1&&moved<8&&(btn==2||ctx)){P.delete(e.pointerId);boxing=false;BOXD=null;openMenu(cell(pos(e)),e.clientX,e.clientY);return}
if(P.size==1&&moved<8&&btn==0){PIN=null;if(MULTI&&!boxing)boxing=true}
if(MULTI&&P.size==1&&boxing){const ok=(x,z)=>{const v=val(x,z);return v&&!HIDE.has(v)},b=box();if(moved<8){const[x,z]=cell(pos(e)),k=x+','+z;if(SEL.has(k))SEL.delete(k);else if(x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&ok(x,z))SEL.set(k,[x,z])}
else{const[a,c,d,q]=boxOf(BOXD),r=BOXD[2]<BOXD[0],t=BOXD[3]<BOXD[1];for(let j=0;j<=q-c;j++)for(let i=0;i<=d-a;i++){const x=r?d-i:a+i,z=t?q-j:c+j;if(ok(x,z))SEL.set(x+','+z,[x,z])}}boxing=false;BOXD=null;info();render()}
else if(P.size==1&&moved<8&&!MULTI&&btn==0){sel=cell(pos(e));const c3=to3(...sel),k=c3.join(),t=Date.now(),v=at(...c3);
if(last.k==k&&t-last.t<450)last.n++;else last={k,n:1,all:!!v&&column().every(c=>isDone(...c))};last.t=t;
if(v&&last.n==2)mark([c3],!isDone(...c3));if(v&&last.n==3){mark(column(),!last.all);last={}}draw()}P.delete(e.pointerId)};cv.onpointercancel=e=>{lift();clearTimeout(holdT);held=false;P.delete(e.pointerId);boxing=false;BOXD=null;render()};
const lock=on=>{on=on||FULL;document.documentElement.style.overflow=document.body.style.overflow=on?'hidden':''};
$('map').addEventListener('pointerenter',e=>{if(e.pointerType=='mouse'){HOVER=true;lock(true)}});$('map').addEventListener('pointerleave',e=>{if(e.pointerType=='mouse'){HOVER=false;lock(false)}});
$('map').addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();zoom(Math.exp(-e.deltaY*(e.deltaMode?30:1)*(e.ctrlKey?.01:.002)),...pos(e))},{passive:false});
let gr=0,gt=false;cv.addEventListener('gesturestart',e=>{e.preventDefault();gs=1;gr=0;gt=false});cv.addEventListener('gestureend',e=>{e.preventDefault();if(gt&&!P.size)settle();gt=false});cv.addEventListener('gesturechange',e=>{e.preventDefault();if(!P.size){zoom(e.scale/gs,...pos(e));gs=e.scale;if(SIDE)return;if(gt)setRot(ROT+(e.rotation-gr)*Math.PI/180,pos(e));else if(Math.abs(e.rotation)>10)gt=true;gr=e.rotation}});
$('comp').onclick=()=>glide(0);$('rot').onclick=()=>glide(Math.round(ROT/(Math.PI/2))*Math.PI/2+Math.PI/2);
$('zin').onclick=()=>zoom(1.4);$('zout').onclick=()=>zoom(1/1.4);$('zfit').onclick=()=>reset(fitK());
$('bw').value=BW;$('bw').oninput=e=>{BW=+e.target.value;keep();render()};
$('nums').checked=NUM;$('nums').onchange=e=>{NUM=e.target.checked;keep();render()};
$('pads').checked=PAD;$('pad').hidden=!PAD;$('pads').onchange=e=>{PAD=e.target.checked;$('pad').hidden=!PAD;keep()};

/* ---- moving the map with the arrows or the keyboard ---- */
const slide=(x,y)=>{const v=turn(x,y,-ROT);VX+=v[0]/K;VY+=v[1]/K;render()};
let glideT=0;const stopPad=()=>{cancelAnimationFrame(glideT);glideT=0},runPad=(x,y)=>{stopPad();let t=performance.now(),n=0;const go=u=>{const d=Math.max(0,Math.min(50,u-t));t=u;n+=d;slide(x*d*.5,y*d*.5);glideT=requestAnimationFrame(go)};glideT=requestAnimationFrame(go)};
const PADS=$('pad');PADS.onpointerdown=e=>{const q=e.target.closest('button');if(!q||e.button)return;PADS.setPointerCapture(e.pointerId);const x=+q.dataset.x,y=+q.dataset.y;slide(x*30,y*30);runPad(x,y)};PADS.onpointerup=PADS.onpointercancel=PADS.onlostpointercapture=stopPad;addEventListener('blur',()=>{stopPad();space(false)});
PADS.onclick=e=>{const q=e.target.closest('button');if(q&&!e.detail)slide(q.dataset.x*120,q.dataset.y*120)}; // keyboard and VoiceOver
const typing=e=>e.target.closest?.('input,select,textarea,.pop'),space=q=>{SPACE=q;cv.style.cursor=q?'grab':MULTI?'crosshair':''};
addEventListener('keydown',e=>{if(typing(e)||!(HOVER||FULL))return;if(e.key==' '&&HOVER){e.preventDefault();space(true);return}
const v={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(v&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();slide(v[0]*60,v[1]*60)}});
addEventListener('keyup',e=>{if(e.key==' '&&SPACE){e.preventDefault();space(false)}});
let sayT;const tip=t=>{$('toast').textContent=t;clearTimeout(sayT);sayT=setTimeout(()=>$('toast').textContent='',3500)};

/* ---- pop-ups ---- */
const under=(p,b)=>{const r=b.getBoundingClientRect(),w=p.offsetWidth;p.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';p.style.top=Math.max(8,Math.min(r.bottom+8,innerHeight-p.offsetHeight-8))+'px'};
const panel=q=>{$('fp2').hidden=!q;$('fbtn').setAttribute('aria-expanded',q)},borders=q=>{$('bpop').hidden=!q;$('bbtn').setAttribute('aria-expanded',q);if(q)under($('bpop'),$('bbtn'))};
const GF=$('gpop'),goTo=q=>{GF.hidden=!q;$('gbtn').setAttribute('aria-expanded',q);if(q){$('gsay').textContent='';GF.feet.checked=FEET;under(GF,$('gbtn'));GF.style.top=Math.min(parseFloat(GF.style.top),innerHeight*.3)+'px';GF.x.focus({preventScroll:true});GF.x.select()}else if(GF.contains(document.activeElement))document.activeElement.blur()};
$('fbtn').onclick=()=>panel($('fp2').hidden);$('cl').onclick=()=>panel(false);$('bbtn').onclick=()=>borders($('bpop').hidden);$('gbtn').onclick=()=>goTo(GF.hidden);
const POPS=[['menu','mm',q=>closeMenu()],['gpop','gbtn',goTo],['bpop','bbtn',borders],['fp2','fbtn',panel]];
// Touching anywhere outside an open pop-up closes it. On the map that first touch only closes, so it can't select or complete a block by accident.
addEventListener('pointerdown',e=>{let shut=false;for(const[p,b,f]of POPS)if(!$(p).hidden&&!$(p).contains(e.target)&&!$(b).contains(e.target)){f(false);shut=true}if(shut&&e.target==cv)e.stopPropagation()},true);
addEventListener('scroll',()=>{borders(false);closeMenu()},{passive:true});
addEventListener('keydown',e=>{if(e.key!='Escape')return;const o=POPS.find(p=>!$(p[0]).hidden);if(o)o[2](false);else if(FULL)full(false)});

/* ---- go to a block ---- */
// Opens the block's layer, and a wider area if the current one doesn't reach it, then centers it and makes it pulse.
function show(x,y,z){const n=dep(x,y,z),has=b=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];if(n!=cur()){unpick();SIDE?S=n:Y=n}if(!has(areaBox())){const size=b=>(b[2]-b[0])*(b[3]-b[1]),i=AREAS.map((a,i)=>[a[1],i]).filter(([b])=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]).sort((p,q)=>size(q[0])-size(p[0]))[0]?.[1];if(i==null)return false;A=i;unpick();K=0;draw()}
K=Math.max(K,Math.min(28,Math.max(18,cv.clientWidth/30)));const b=box(),q=uv(x,y,z);VX=q[0]-b[0]+.5-cv.clientWidth/2/K;VY=q[1]-b[1]+.5-cv.clientHeight/2/K;if(!MULTI)sel=q;PIN={x,y,z,t:performance.now()};draw();return true}
const num=s=>{const n=parseFloat(String(s).replace(/[−–—]/g,'-').replace(/[^\d.-]/g,''));return Number.isFinite(n)?Math.floor(n):NaN};
// Pasting or typing all three numbers into one box fills in the rest.
GF.oninput=e=>{if(e.target.type=='checkbox'){FEET=e.target.checked;keep();return}const m=e.target.value.replace(/[−–—]/g,'-').match(/-?\d+(\.\d+)?/g);if(m?.length==3){[GF.x.value,GF.y.value,GF.z.value]=m}};
GF.onsubmit=e=>{e.preventDefault();const p={X:num(GF.x.value),Z:num(GF.z.value)},wy=num(GF.y.value);if([p.X,p.Z,wy].some(Number.isNaN)){$('gsay').textContent='Enter a number for X, Y and Z.';return}
const x=(p[H.ax]-H.f(0))*H.k,z=(p[V.ax]-V.f(0))*V.k,y=wy-gy(0)-(GF.feet.checked?1:0),b=AREAS.map(a=>a[1]),lo=i=>Math.min(...b.map(q=>q[i])),hi=i=>Math.max(...b.map(q=>q[i]));
if(x<lo(0)||x>hi(2)||z<lo(1)||z>hi(3)){$('gsay').textContent=`That’s outside this blueprint. It covers ${spanXZ(lo(0),hi(2),lo(1),hi(3))}.`;return}
if(y<ymin||y>ymax){$('gsay').textContent=`That height is outside this blueprint. Its blocks go from Y ${gy(ymin)} to ${gy(ymax)}.`;return}
if(show(x,y,z))goTo(false);else $('gsay').textContent='That spot isn’t in any area of this blueprint.'};
// Next to do: the closest unfinished block on this layer. Pressing again moves on to another one. When the layer is done it goes to the next layer up that isn't.
let SEEN=new Set(),seenY=null;
$('next').onclick=()=>{if(!prog.ready())return tip('Progress is still loading.');const b=box(),was=cur(),[e0,e1]=ends(),d=e1<e0?-1:1,N=Math.abs(e1-e0)+1,put=n=>{SIDE?S=n:Y=n};
const todo=()=>{const r=[];for(let v=b[1];v<=b[3];v++)for(let u=b[0];u<=b[2];u++){const p=to3(u,v),k=at(...p);if(k&&!HIDE.has(k)&&!isDone(...p))r.push([u,v])}return r};
let r=todo(),n=was;for(let i=1;i<N&&!r.length;i++){n=e0+d*((Math.abs(was-e0)+i)%N);put(n);r=todo()}put(was);
if(!r.length)return tip(HIDE.size?'Everything you’re showing here is done.':`Everything in ${AREAS[A][0]} is done.`);if(n!=was)tip(`${SIDE?'Row':'Layer'} ${slice(was)} is done here. This is ${slice(n)}.`);
const key=SIDE+n+':'+A;if(seenY!=key){SEEN=new Set;seenY=key}let left=r.filter(c=>!SEEN.has(c.join()));if(!left.length){SEEN.clear();left=r}
const c=PIN&&pinned()?uv(PIN.x,PIN.y,PIN.z):!MULTI&&sel?sel:cell([cv.clientWidth/2,cv.clientHeight/2]),m=left.reduce((m,p)=>{const d=(p[0]-c[0])**2+(p[1]-c[1])**2;return d<m[0]?[d,p]:m},[1/0])[1];SEEN.add(m.join());put(n);const p=to3(...m);put(was);show(...p)};

/* ---- block actions ---- */
let ONE=null; // the single block a menu was opened on, when it isn't part of the selection
const target=()=>{const f=ONE?[ONE]:MULTI?[...SEL.values()]:sel?[sel]:[],spots=f.map(q=>to3(...q));return{spots,cells:!ONE&&MULTI?picked():spots.filter(p=>at(...p)),many:!ONE&&MULTI}};
const stackOf=t=>t.spots.flatMap(p=>up3(p,true));
const closeMenu=()=>{$('menu').hidden=true;ONE=null};
const ACTS={done:t=>mark(t.cells,true),reset:t=>mark(t.cells,false),flip:({cells:c})=>change([[c.filter(p=>!isDone(...p)),true],[c.filter(p=>isDone(...p)),false]]),
stack:t=>mark(stackOf(t),true),unstack:t=>mark(stackOf(t),false),off:()=>{unpick();info();render()},wall:t=>setView(facing(...t.spots[0]),t.spots[0]),layer:t=>setView('',t.spots[0]),
copy:t=>{const c=t.cells.length?t.cells:t.spots,e=ext(c),a=w3(e[0],e[2],e[4]),b=w3(e[1],e[3],e[5]),lo=a.map((n,i)=>Math.min(n,b[i])),hi=a.map((n,i)=>Math.max(n,b[i])),s=(c.length>1?[...lo,...hi]:lo).join(' ');
const no=()=>tip(s);navigator.clipboard?navigator.clipboard.writeText(s).then(()=>tip('Copied '+s),no):no()}};
function fillMenu(){const t=target(),c=t.cells,dn=c.filter(p=>isDone(...p)).length,st=stackOf(t),sd=st.filter(p=>isDone(...p)).length,o=[],s=t.spots[0],v=at(...s);
if(dn<c.length)o.push(['done','Complete']);if(dn)o.push(['reset','Reset']);if(dn&&dn<c.length)o.push(['flip','Flip done and not done']);
if(st.length>c.length){const n=t.spots.length>1?'full stacks':`full stack, ${st.length} high`;o.push(sd<st.length?['stack','Complete '+n]:['unstack','Reset '+n])}
if(SIDE)o.push(['layer','View this layer']);else if(v)o.push(['wall','View this wall']);
o.push(['copy',c.length>1?'Copy corner coordinates':'Copy coordinates']);if(t.many)o.push(['off',`Deselect ${fmt(SEL.size)}`]);
$('menu').innerHTML=`<p><b>${t.many?`${fmt(c.length)} block${c.length>1?'s':''} selected`:v?esc(mats[v][0]):'Empty'}</b>${t.many?'':`<br>${spot(...s)}`}</p>`+o.map(([k,n])=>`<button data-k="${k}">${n}</button>`).join('')}
function openMenu(c,px,py){if(!inMap(c))return;const k=c[0]+','+c[1];if(!MULTI){sel=c;last={};PIN=null;draw()}else if(!SEL.has(k)){ONE=c;const p=to3(...c);PIN={x:p[0],y:p[1],z:p[2],t:-1e9};render()}popMenu(px,py)}
function popMenu(px,py){fillMenu();const m=$('menu');m.hidden=false;const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,px+14+w<innerWidth-8?px+14:px-w-14)+'px';m.style.top=Math.max(8,Math.min(innerHeight-h-8,py-20))+'px';m.focus({preventScroll:true})}
$('menu').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;const t=target();closeMenu();ACTS[k](t)};
$('mm').onclick=()=>{if(!$('menu').hidden)return closeMenu();const r=$('mm').getBoundingClientRect();ONE=null;popMenu(r.left,r.top);const m=$('menu');m.style.left=Math.max(8,r.right-m.offsetWidth)+'px';m.style.top=Math.max(8,r.top-m.offsetHeight-8)+'px'};
const dirText=()=>{$('dir').textContent=SORT=='h'?(DIR>0?'Visible first':'Hidden first'):SORT=='c'?(DIR>0?'Unchecked first':'Checked first'):DIR>0?'Ascending ↑':'Descending ↓'};
$('sort').value=SORT;dirText();$('sort').onchange=e=>{SORT=e.target.value;DIR=SORT=='n'?-1:1;dirText();draw()};$('dir').onclick=()=>{DIR=-DIR;dirText();draw()};
$('sa').innerHTML=AREAS.map((a,i)=>`<option value="${i}">${esc(a[0])}</option>`).join('');viewUI();
$('sa').onchange=e=>$('areas').children[e.target.value].click();$('sf').onchange=e=>$('jumps').children[e.target.value].click();
const full=q=>{FULL=q;$('stage').classList.toggle('full',q);if(q)draw();lock(q);$('full').setAttribute('aria-label',q?'Exit full screen':'Full screen');$('full').textContent=q?'✕':'⛶';render()};$('full').onclick=()=>full(!FULL);

/* ---- rooms ---- */
let F=FLOORS[0]?.[0];const on=r=>r.f==F;
const PB=()=>D.planBox||ROOMS.filter(on).reduce((b,r)=>[Math.min(b[0],r.box[0]-2),Math.min(b[1],r.box[1]-2),Math.max(b[2],r.box[2]+2),Math.max(b[3],r.box[3]+2)],[1e9,1e9,-1e9,-1e9]);
const high=r=>r.height||10,lamp=(r,x,z)=>r.lamps?r.lamps.some(y=>LN.has(at(x,y,z))):Array.from({length:high(r)-4},(_,i)=>r.f+5+i).some(y=>LN.has(at(x,y,z)));
function grid(g,s,b){const[a,c,d,e]=b;for(let x=a;x<=d+1;x++){const m=H.f(x)%10==0;if(s<5&&!m)continue;g.fillStyle=m?'#1d4fa888':'#0002';g.fillRect((x-a)*s,0,m?1:.5,(e-c+1)*s)}for(let z=c;z<=e+1;z++){const m=V.f(z)%10==0;if(s<5&&!m)continue;g.fillStyle=m?'#1d4fa888':'#0002';g.fillRect(0,(z-c)*s,(d-a+1)*s,m?1:.5)}
g.font='600 11px sans-serif';const st=s*10<34?20:10,tag=(t,x,y)=>{const w=g.measureText(t).width+4;g.fillStyle='#ffffffd9';g.fillRect(x,y,w,13);g.fillStyle='#1d4fa8';g.fillText(t,x+2,y+10)};
for(let x=a;x<=d;x++)if(H.f(x)%st==0&&(x-a)*s>30&&(d+1-x)*s>24)tag(H.ax+' '+H.f(x),(x-a)*s+1,0);for(let z=c;z<=e;z++)if(V.f(z)%st==0&&(z-c)*s>12)tag(V.ax+' '+V.f(z),0,(z-c)*s+1)}
const topAt=(x,f,z)=>{for(let y=f+4;y>f;y--){const v=at(x,y,z);if(v&&!LN.has(v))return[v,1]}return[at(x,f,z),0]};
function plan(c,b,f,key,room){const w=b[2]-b[0]+1,h=b[3]-b[1]+1,[g,s]=fit(c,w,h);
for(let z=b[1];z<=b[3];z++)for(let x=b[0];x<=b[2];x++){const[v,q]=topAt(x,f,z);if(!v)continue;const X=(x-b[0])*s,Z=(z-b[1])*s;g.globalAlpha=q?1:.45;g.fillStyle=mats[v][1];g.fillRect(X,Z,s+.4,s+.4);g.globalAlpha=1;if(q&&s>=5){g.strokeStyle='#0006';g.lineWidth=.6;g.strokeRect(X,Z,s,s)}
if(key&&q&&key[v]&&s>=7){g.fillStyle=dark(mats[v][1])?'#fff':'#111';g.font=`600 ${Math.min(13,s*.85)}px sans-serif`;g.textAlign='center';g.fillText(key[v],X+s/2,Z+s*.8);g.textAlign='left'}
if(room&&lamp(room,x,z)){g.fillStyle='#ff8c00';g.beginPath();g.arc(X+s*.86,Z+s*.14,Math.max(1.8,s*.17),0,7);g.fill()}}
if(key)grid(g,s,b);return[g,s]}
function lab(g,s,b){g.textAlign='center';const fs=Math.max(9,Math.min(15,s*2.6));g.font=`600 ${fs}px "Work Sans",sans-serif`;ROOMS.filter(on).forEach((r,i)=>{const X=((r.box[0]+r.box[2]+1)/2-b[0])*s,Z=((r.box[1]+r.box[3]+1)/2-b[1])*s,R=fs*.95;const o=r==OPEN;g.fillStyle=o?'#ffd166':'#1d4fa8';g.beginPath();g.arc(X,Z,o?R*1.25:R,0,7);g.fill();if(o){g.strokeStyle='#14264a';g.lineWidth=2;g.stroke()}g.fillStyle=o?'#14264a':'#fff';g.fillText(i+1,X,Z+fs*.36)});g.textAlign='left'}
let OPEN=null;const inside=(r,i)=>plan($('r'+i),[r.box[0]-2,r.box[1]-2,r.box[2]+2,r.box[3]+2],F,r.key,r),overview=()=>{const b=PB(),[g,s]=plan($('fp'),b,F);lab(g,s,b)};
// One room is open at a time. Its plan is drawn only then, because a closed row has no width to draw into.
function openRoom(r,go){if(r&&r.f!=F){F=r.f;OPEN=null;rooms(1)}OPEN=r;const rs=ROOMS.filter(on);[...$('rl').children].forEach((d,i)=>{const o=rs[i]==r;d.classList.toggle('open',o);d.firstElementChild.firstElementChild.setAttribute('aria-expanded',o);d.lastElementChild.hidden=!o;if(o){inside(r,i);const t=d.getBoundingClientRect().top;if(go||t<0||t>innerHeight*.7)d.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}});$('rj').value=r?ROOMS.indexOf(r):'';overview()}
function rooms(html){const rs=ROOMS.filter(on);
if(html){const tall=(r,v)=>{let m=0;for(let x=r.box[0];x<=r.box[2];x++)for(let z=r.box[1];z<=r.box[3];z++){let n=0;for(let y=r.f+1;y<r.f+high(r);y++){n=at(x,y,z)==v?n+1:0;if(n>m)m=n}}return m};
$('rl').innerHTML=rs.map((r,i)=>{r.key={};let n=0;(r.items||[]).forEach(([v])=>{if(!LN.has(v))r.key[v]=L(n++)});const w=r.box[2]-r.box[0]+1,h=r.box[3]-r.box[1]+1;
return`<article${r==OPEN?' class="open"':''}><h3><button data-i="${i}" aria-expanded="${r==OPEN}" aria-controls="rb${i}"><span class="num">${i+1}</span><span class="rt">${esc(r.name)}${r.purpose?`<small>${esc(r.purpose)}</small>`:''}</span><span class="dim">${w}×${h}</span><svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></h3><div class="body" id="rb${i}" ${r==OPEN?'':'hidden'}><div><canvas id="r${i}"></canvas></div><div>${r.purpose?`<p class="why"><b>${esc(r.purpose)}</b></p>`:''}<p><span class="sz">${w}×${h} at its widest${r.area?`, ${fmt(+r.area)} floor blocks`:''}. ${spanXZ(r.box[0],r.box[2],r.box[1],r.box[3])}.</span> ${esc(fill(r.note))}</p><ul class="key">${(r.items||[]).map(([v,n])=>li([mats[v][0]+(!LN.has(v)&&tall(r,v)>1?` (up to ${tall(r,v)} high)`:''),mats[v][1]],n,LN.has(v)?'●':r.key[v])).join('')}${(r.floor||[]).map(([v,n])=>li([mats[v][0]+' (floor)',mats[v][1]],n)).join('')}</ul></div></div></article>`}).join('');
[...$('floors').children].forEach(q=>q.setAttribute('aria-pressed',+q.dataset.f==F))}
overview();const i=rs.indexOf(OPEN);if(i>=0)inside(OPEN,i)}
if(ROOMS.length){$('rooms').hidden=false;$('rn').textContent=D.roomsNote||'Numbers on the plan match the list below it. Orange dots are lanterns hanging from the ceiling.';
$('floors').innerHTML=FLOORS.map(f=>`<button data-f="${+f[0]}">${esc(f[1])}</button>`).join('');$('floors').onclick=e=>{const f=e.target.dataset.f;if(f){F=+f;OPEN=null;$('rj').value='';rooms(1)}};
$('rj').innerHTML='<option value="">Find a room…</option>'+FLOORS.map(f=>`<optgroup label="${esc(f[1])}">${ROOMS.map((r,i)=>r.f==f[0]?`<option value="${i}">${esc(r.name)}</option>`:'').join('')}</optgroup>`).join('');$('rj').onchange=e=>openRoom(ROOMS[e.target.value]||null,true);
$('rl').onclick=e=>{const q=e.target.closest('h3 button');if(q){const r=ROOMS.filter(on)[+q.dataset.i];openRoom(r==OPEN?null:r)}};
$('fp').onclick=e=>{const r=$('fp').getBoundingClientRect(),b=PB(),s=r.width/(b[2]-b[0]+1),x=b[0]+(e.clientX-r.left)/s,z=b[1]+(e.clientY-r.top)/s,i=ROOMS.filter(on).findIndex(q=>x>=q.box[0]&&x<=q.box[2]+1&&z>=q.box[1]&&z<=q.box[3]+1);if(i>=0)openRoom(ROOMS.filter(on)[i],true)}}

/* ---- patterns, build order, block list ---- */
const W_=D.patterns,okC=c=>/^#[0-9a-f]{3,6}$/i.test(c)?c:'#888';
function wins(){W_.items.forEach((p,i)=>{const r=p[1],[g,s]=fit($('w'+i),r[0].length,r.length);r.forEach((q,y)=>[...q].forEach((c,x)=>{const k=W_.key[c];if(!k)return;const st=k[2];g.fillStyle=st?'#f0d9a4':okC(k[1]);g.fillRect(x*s,y*s,s,s);if(st){g.fillStyle=okC(k[1]);g.fillRect(x*s,y*s,s,s/2);g.fillRect(st=='stairL'?x*s:(x+.5)*s,y*s,s/2,s)}g.strokeStyle='#0004';g.strokeRect(x*s,y*s,s,s)}))})}
if(W_?.items?.length){$('windows').hidden=false;$('wt').textContent=W_.title||'Patterns';$('wi').textContent=W_.intro||'';$('wo').textContent=W_.outro||'';$('wl').innerHTML=W_.items.map((p,i)=>`<figure><canvas id="w${i}"></canvas><figcaption>${esc(p[0])}</figcaption></figure>`).join('');
$('wk').innerHTML=[...new Map(Object.values(W_.key).map(k=>[k[0],k])).values()].map(k=>li([k[0],okC(k[1])])).join('');wins()}
const STEPS=D.steps?.length?D.steps:(D.parts||[]).map(p=>[p[0],'']);
// Where each step's “Show me” button goes: [area, side or '', layer or row]. A blueprint can bring its own as the third part of a step.
const SHOW={chateau:{Floors:['Keep','',0],'Keep walls and windows':['Keep','front',33],'Main towers':['Northeast tower','',1],Wings:['East wing and tower','front',32],'End towers':['East wing and tower','',1],'Double staircase':['Staircase','',1],Roofs:['Keep','',35],'Chimneys and lanterns':['Keep','',35],Lighting:['Keep','',9],Furniture:['Keep','',1],'Moat, bridge and path':['Whole site','',0]}}[D.id.replace(/-\d+$/,'')]||{};
const words=t=>t.toLowerCase().match(/[a-z]{4,}/g)?.map(w=>w.replace(/s$/,''))||[],aim=([n,t,g])=>{g=Array.isArray(g)?g:SHOW[n];if(g)return g;const w=words(n),a=AREAS.find(a=>words(a[0]).some(q=>w.includes(q)));return[a?a[0]:null,/\bwalls?\b|window|facade/i.test(n)?'front':'',+(/\{yn?:(-?\d+)\}/.exec(t||'')?.[1]??Math.max(1,ymin))]};
const showStep=i=>{const[a,v,n]=aim(STEPS[i]),k=AREAS.findIndex(q=>q[0]==a);A=k<0?AREAS[D.startArea]?D.startArea:0:k;const w=SIDES.includes(v)?v:'';if(!w&&Number.isInteger(n)){const b=areaBox(),any=y=>{for(let z=b[1];z<=b[3];z++)for(let x=b[0];x<=b[2];x++)if(at(x,y,z))return true};Y=clampY(n);for(let y=Y;y<=ymax;y++)if(any(y)){Y=y;break}}setView(w,null,w&&Number.isInteger(n)?n:undefined);$('stage').scrollIntoView()};
if(STEPS.length){$('order').hidden=false;if(D.cutaway&&okSrc(D.cutaway.image)){$('ct').textContent=D.cutaway.text||'';$('sec').append(pic(D.cutaway.image,D.cutaway.alt))}
$('ol').innerHTML=STEPS.map(([n,t],i)=>{const p=(D.parts||[]).find(q=>q[0]==n)?.[1]||[],big=p.slice(0,p.length>14?8:14);return`<li class="s"><input type="checkbox" id="s${i}"><div><label for="s${i}">${esc(n)}</label> ${p.length?`<span class="sz">${fmt(p.reduce((a,q)=>a+q[1],0))} blocks</span>`:''} <button class="show" data-i="${i}" aria-label="Show ${esc(n)} on the map">Show me</button><p class="stx">${esc(fill(t))}</p><ul class="key">${big.map(([v,c])=>li(mats[v],c)).join('')}</ul></div></li>`}).join('');
$('ol').onclick=e=>{const i=e.target.dataset?.i;if(e.target.className=='show')showStep(+i)};$('ol').onchange=e=>prog.step(STEPS[+e.target.id.slice(1)][0],e.target.checked)}
function steps(s){STEPS.forEach(([n],i)=>{const q=$('s'+i);if(q){q.checked=s.has(n)}})}
$('bl').innerHTML=M.counts.map((n,v)=>[v,n]).filter(Boolean).sort((a,b)=>b[1]-a[1]).map(([v,n])=>li(mats[v],bed(v,n))).join('');
$('nav').innerHTML=[['layers','Layers'],['rooms','Rooms'],['windows','Patterns'],['order','Build order'],['blocks','Block list']].filter(q=>!$(q[0]).hidden).map(q=>`<a href="#${q[0]}">${q[1]}</a>`).join('')+(D.listing?`<a href="listing.html?b=${encodeURIComponent(ID)}">Sale listing</a>`:'');

/* ---- location in the world ---- */
const EX=()=>{let e=[1e9,-1e9,1e9,-1e9];for(let y=ymin;y<=ymax;y++){const a=lay(y);for(let i=0;i<a.length;i++)if(a[i]){const x=x0+i%nx,z=z0+(i/nx|0);if(x<e[0])e[0]=x;if(x>e[1])e[1]=x;if(z<e[2])e[2]=z;if(z>e[3])e[3]=z}}return e},BX=EX();
const covers=()=>`${spanXZ(BX[0],BX[1],BX[2],BX[3])}, Y ${gy(ymin)} to ${gy(ymax)}`,canMove=me.owner||D.by==me.pid;
function world(){$('introt').innerHTML=(D.intro||[]).map(t=>`<p>${esc(fill(t))}</p>`).join('');compass();viewUI();$('here').innerHTML=`<b>${esc(SPOT?SPOT.name:'Original spot')}</b>: covers ${covers()}. The front faces ${FRONT}.`;
$('spots').innerHTML=`<option value="">Original spot</option>`+Object.entries(SPOTS.list||{}).map(([k,q])=>`<option value="${esc(k)}">${esc(q.name)}</option>`).join('');$('spots').value=SPOT?SPOTS.active:'';$('spots').disabled=!canMove;$('cal').hidden=!canMove;$('delspot').hidden=!canMove||!SPOT;
$('ol').querySelectorAll('.stx').forEach((q,i)=>q.textContent=fill(STEPS[i][1]));if(ROOMS.length)rooms(1);draw()}
watchSpots(ID,s=>{SPOTS=s;SPOT=s.list?.[s.active]||null;place(SPOT);queueMicrotask(world)});
const say=t=>$('wsay').textContent=t,told=p=>p.then(()=>say('Saved. Everyone’s coordinates are updated.'),e=>say(/permission/i.test(e.message)?'Only the owner or the person who added this blueprint can move it.':e.message));
$('spots').onchange=e=>{const k=e.target.value;told(useSpot(ID,D.name,k,`Now using “${k?SPOTS.list[k].name:'Original spot'}”`))};
$('delspot').onclick=()=>{if(confirm(`Delete the spot “${SPOT.name}”? The blueprint goes back to its original spot.`))told(deleteSpot(ID,D.name,SPOTS.active,true,`Deleted the spot “${SPOT.name}”`))};
const cf=$('calf');let ref=[0,Math.max(0,ymin),0];
const corner=()=>{const c=Math.max(0,ymin),b=[[BX[0],BX[3]],[BX[1],BX[3]],[BX[0],BX[2]],[BX[1],BX[2]]][+cf.at.value];return cf.at.value=='sel'?ref:[b[0],c,b[1]]};
const plan2=()=>{const n=['x','y','z'].map(k=>cf[k].value.trim()===''?NaN:Math.floor(+cf[k].value));if(n.some(q=>!Number.isFinite(q)||Math.abs(q)>3e7))return null;if(cf.feet.checked)n[1]--;const t=TURN[cf.front.value],[x,y,z]=corner(),d=t[0]=='X'?[t[1]*x,t[3]*z]:[t[3]*z,t[1]*x];return{name:cf.sname.value.trim(),x:n[0]-d[0],y:n[1]-y,z:n[2]-d[1],front:cf.front.value}};
const preview=()=>{const p=plan2();if(!p)return $('calp').textContent='Fill in X, Y and Z to see where the build will land.';const keep=SPOT;place(p);$('calp').textContent=`The build will cover ${covers()}.`;place(keep)};
$('cal').onclick=()=>{const m=MULTI?SEL.values().next().value:sel,m3=m&&to3(...m),has=m3&&at(...m3);ref=has?m3:null;cf.at.querySelector('[value=sel]').disabled=!has;cf.at.querySelector('[value=sel]').textContent=has?`The block I selected (${mats[at(...ref)][0]})`:'A block I select on the map first';cf.at.value=has?'sel':'0';cf.feet.checked=true;cf.front.value=FRONT;
cf.key.innerHTML='<option value="">A new spot</option>'+Object.entries(SPOTS.list||{}).map(([k,q])=>`<option value="${esc(k)}">Replace “${esc(q.name)}”</option>`).join('');cf.key.value=SPOT?SPOTS.active:'';cf.sname.value=SPOT?.name||'My world';now3();$('cald').showModal()};
const now3=()=>{const p=w3(...corner());cf.x.value=p[0];cf.y.value=p[1]+(cf.feet.checked?1:0);cf.z.value=p[2];preview()};
cf.at.onchange=now3;cf.key.onchange=()=>{cf.sname.value=SPOTS.list?.[cf.key.value]?.name||'New spot'};cf.oninput=preview;$('calx').onclick=()=>$('cald').close();
cf.onsubmit=e=>{e.preventDefault();const p=plan2();if(!p||!p.name)return;$('cald').close();told(saveSpot(ID,D.name,cf.key.value,p,`“${p.name}”: center at X ${p.x}, Y ${p.y}, Z ${p.z}, front facing ${p.front}`))};
world();let W=innerWidth;addEventListener('resize',()=>{render();if(innerWidth!=W){W=innerWidth;draw();if(ROOMS.length)rooms();if(W_?.items?.length)wins()}});
}
