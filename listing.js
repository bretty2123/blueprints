import {gate,loadBlueprint} from './store.js';import {check,decode,shade} from './model.js';
const $=i=>document.getElementById(i),ID=new URLSearchParams(location.search).get('b')||'';
await gate();
try{const D=check(await loadBlueprint(ID)),{at,ymin,ymax}=decode(D),S=D.listing||{};$('back').href='blueprint.html?b='+encodeURIComponent(ID);
document.title=D.name+': for sale';$('name').textContent=D.name;$('tag').textContent=S.tag||'For sale';$('text').textContent=S.text||D.description||'';
function draw(cv,box,ya,yb,turn,cut,W){const[x1,z1,x2,z2]=box,w=x2-x1+1,d=z2-z1+1,[A,B]=turn%2?[d,w]:[w,d],H=yb-ya+1;
const get=(i,y,j)=>{if(i<0||j<0||i>=A||j>=B||y<ya||y>yb)return 0;const[u,v]=[[i,j],[j,d-1-i],[w-1-i,d-1-j],[w-1-j,i]][turn];const m=at(x1+u,y,z1+v);return cut&&y>ya+1&&(i>=A-2||j>=B-2)?0:m};
const s=W/(A+B),k=2,h=(A+B)*s/2+H*s;cv.width=W*k;cv.height=h*k;cv.style.width=W+'px';const g=cv.getContext('2d');g.scale(k,k);
const face=(p,c)=>{g.fillStyle=g.strokeStyle=c;g.beginPath();p.forEach((q,n)=>n?g.lineTo(...q):g.moveTo(...q));g.closePath();g.fill();g.lineWidth=.4;g.stroke()};
for(let y=ya;y<=yb;y++)for(let j=0;j<B;j++)for(let i=0;i<A;i++){const m=get(i,y,j);if(!m)continue;const t=!get(i,y+1,j),l=!get(i,y,j+1),r=!get(i+1,y,j);if(!(t||l||r))continue;
const X=(i-j+B)*s,Y=(i+j)*s/2+(yb-y)*s,c=D.mats[m][1],a=[X,Y],b=[X+s,Y+s/2],e=[X,Y+s],f=[X-s,Y+s/2],dn=p=>[p[0],p[1]+s];
if(t)face([a,b,e,f],shade(c,1));if(l)face([f,e,dn(e),dn(f)],shade(c,.78));if(r)face([e,b,dn(b),dn(e)],shade(c,.62))}}
const width=()=>Math.min(document.querySelector('main').clientWidth-58,940);
let hr=0;const hero=()=>draw($('hero'),[D.x0,D.z0,D.x0+D.nx-1,D.z0+D.nz-1],ymin,ymax,hr,false,width());hero();$('ht').onclick=()=>{hr=(hr+1)%4;hero()};
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);e.target.go()}}),{rootMargin:'300px'}),R=D.rooms||[];
(S.floors||D.floors||[...new Set(R.map(r=>r.f))].map((f,i)=>[f,'Floor '+(i+1)])).forEach(([f,title])=>{const h=document.createElement('h2'),grid=document.createElement('div'),b=document.createElement('button');h.textContent=title;grid.className='g';$('rooms').append(h,grid);b.textContent=title.split(':')[0];b.onclick=()=>h.scrollIntoView({behavior:'smooth'});$('nav').append(b);
R.filter(r=>r.f==f).forEach((r,i)=>{const el=document.createElement('article'),bx=r.box;el.innerHTML=`<canvas></canvas><h3></h3><p class="why"></p><p><small></small><br><span></span></p><button>Turn view</button>`;el.querySelector('small').textContent=`${bx[2]-bx[0]+1} × ${bx[3]-bx[1]+1} blocks`;el.querySelector('h3').textContent=(i+1)+'. '+r.name;el.querySelector('.why').textContent=r.purpose||'';el.querySelector('span').textContent=r.blurb??r.note??'';let t=0;el.go=()=>draw(el.querySelector('canvas'),bx,f,f+6,t,true,Math.min(el.clientWidth-26,600));el.querySelector('button').onclick=()=>{t=(t+1)%4;el.go()};grid.append(el);io.observe(el)})})
}catch(e){console.error(e);$('name').textContent='This listing didn’t load';$('text').textContent=e.message}
