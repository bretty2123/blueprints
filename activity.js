import {gate,me,esc,onUsers,watchLog,watchVisits,watchPrivate,pruneLog,serverNow} from './store.js';
const $=i=>document.getElementById(i),fmt=n=>(+n||0).toLocaleString('en-US');await gate();if(!me.owner){location.replace('./');await new Promise(()=>{})}pruneLog().catch(()=>{});
let log=null,vis=null,priv={},users={},N=200,offs=[],kind='all',who='';
const real=p=>[priv[p]?.first,priv[p]?.last].filter(Boolean).join(' '),person=(p,n)=>`<b>${esc(n)}</b>${real(p)?` <span class="sz">(${esc(real(p))})</span>`:''}`,b=s=>`<b>${esc(s)}</b>`,id=r=>r?` <code>${esc(r)}</code>`:'';
const blocks=e=>`${fmt(e.c)} block${e.c>1?'s':''}`,on=e=>` on ${b(e.bn)}`;
// kind: [filter group, dot color, sentence]
const SAY={login:['visit','visit',()=>'logged in'],logout:['visit','visit',()=>'logged out'],
 done:['block','block',e=>`completed ${blocks(e)}${on(e)}`],reset:['block','reset',e=>`reset ${blocks(e)}${on(e)}`],step:['block',e=>e.c?'block':'reset',e=>`${e.c?'ticked':'unticked'} a build step${on(e)}`],
 upload:['bp','bp',e=>`added the blueprint ${b(e.bn)}`],moved:['bp','bp',e=>`changed the location of ${b(e.bn)}`],restored:['bp','reset',e=>`restored a backup of ${b(e.bn)}, changing ${blocks(e)}`],removed:['bp','no',e=>`removed the blueprint ${b(e.bn)}`],replaced:['bp','bp',e=>`replaced ${b(e.bn)} with ${b(e.nbn)}`],undeleted:['bp','yes',e=>`brought back the blueprint ${b(e.bn)}`],purged:['bp','no',e=>`permanently deleted ${b(e.bn)}`],
 request:['req','req',e=>`asked to ${e.nbn?`replace the blueprint ${b(e.bn)} with ${b(e.nbn)}`:`remove the blueprint ${b(e.bn)}`}${id(e.r)}`],
 approved:['req','yes',e=>`approved ${person(e.tp,e.tu)}’s request to ${e.nbn?`replace ${b(e.bn)} with ${b(e.nbn)}`:`remove ${b(e.bn)}`}${id(e.r)}`],denied:['req','no',e=>`denied ${person(e.tp,e.tu)}’s request to ${e.nbn?`replace ${b(e.bn)} with ${b(e.nbn)}`:`remove ${b(e.bn)}`}${id(e.r)}`],
 created:['acct','acct',e=>`created the account ${person(e.tp,e.tu)}`],deleted:['acct','no',e=>`deleted the account ${person(e.tp,e.tu)}`],renamed:['acct','acct',e=>`renamed ${b(e.d)} to ${person(e.tp,e.tu)}`],password:['acct','acct',e=>e.tp==e.u?'changed their own password':`reset the password for ${person(e.tp,e.tu)}`]};
const time=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}),dayOf=t=>new Date(t).toDateString(),len=ms=>{const m=Math.round(ms/6e4);return m<1?'under a minute':m<60?`${m} min`:`${Math.floor(m/60)} hr${m%60?` ${m%60} min`:''}`};
const GROUPS=[['all','Everything'],['block','Blocks'],['visit','Logins and visits'],['req','Requests'],['bp','Blueprints'],['acct','Accounts']];
$('chips').innerHTML=GROUPS.map(([k,t])=>`<button data-k="${k}" aria-pressed="${k=='all'}">${t}</button>`).join('');$('chips').onclick=e=>{const k=e.target.dataset.k;if(!k)return;kind=k;[...$('chips').children].forEach(q=>q.setAttribute('aria-pressed',q.dataset.k==k));show()};$('who').onchange=e=>{who=e.target.value;show()};
function show(){if(!log||!vis)return;const now=serverNow(),live=v=>now-v.e<15e4&&!log.some(e=>e.t>=v.e&&(e.k=='logout'&&e.u==v.u||e.k=='deleted'&&e.tp==v.u));
  const here=[...new Map(vis.filter(live).map(v=>[v.u,v])).values()];$('on').innerHTML=here.length?`<span class="pill approved">On now</span> ${here.map(v=>person(v.u,v.n)).join(', ')}`:'Nobody is on right now.';
  // Both lists are cut to the newest N, so show nothing older than what both of them cover.
  const cut=Math.max(...[log,vis].map(a=>a.length>=N?Math.min(...a.map(e=>e.t)):0));
  const all=[...log.map(e=>({...e,s:SAY[e.k]})),...vis.map(v=>({...v,s:['visit','visit',v=>live(v)?'is on the site':`was on the site for ${len(v.e-v.t)}`],d:live(v)?`Since ${time(v.t)}`:`${time(v.t)} to ${time(v.e)}`}))].filter(e=>e.s&&e.t>=cut&&(kind=='all'||e.s[0]==kind)&&(!who||e.u==who||e.tp==who)).sort((a,c)=>c.t-a.t);
  const today=dayOf(now),yest=dayOf(now-864e5);let day='',h='';all.forEach(e=>{const d=dayOf(e.t);if(d!=day){h+=`${day?'</ol>':''}<h3>${d==today?'Today':d==yest?'Yesterday':new Date(e.t).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</h3><ol>`;day=d}
    const c=typeof e.s[1]=='function'?e.s[1](e):e.s[1],dt=e.k=='renamed'?'':e.d;h+=`<li class="c-${c}"><time datetime="${new Date(e.t).toISOString()}">${time(e.t)}</time><i></i><div><p>${person(e.u,e.n)} ${e.s[2](e)}</p>${dt?`<p class="d">${esc(['request','denied'].includes(e.k)?`“${dt}”`:dt)}</p>`:''}</div></li>`});
  $('log').innerHTML=h?h+'</ol>':'<p>Nothing to show.</p>';$('more').hidden=log.length<N&&vis.length<N}
function load(){offs.forEach(f=>f());const err=()=>$('log').innerHTML='<p>Couldn’t load the log. Refresh the page to try again.</p>';offs=[watchLog(N,l=>{log=l;show()},err),watchVisits(N,v=>{vis=v;show()},err)]}
$('more').onclick=()=>{N+=200;load()};watchPrivate(p=>{priv=p;show()});
onUsers(u=>{users=u;const v=$('who').value;$('who').innerHTML='<option value="">Everyone</option>'+Object.entries(u).sort((a,c)=>a[1].username.localeCompare(c[1].username)).map(([p,x])=>`<option value="${esc(p)}">${esc(x.username)}${x.active?'':' (deleted)'}</option>`).join('');$('who').value=v});load();setInterval(show,3e4);
