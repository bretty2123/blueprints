// Accounts, saving, syncing, and the activity log. Everything goes through Firebase.
import {firebaseConfig} from './config.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
export const when=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
// Home Screen app on iPhone and iPad: the system blurs the top of the page unless a solid, full-width fixed strip sits at the top edge.
if(navigator.standalone||matchMedia('(display-mode: standalone)').matches){document.documentElement.classList.add('app');const b=document.createElement('div');b.id='topband';b.setAttribute('aria-hidden','true');document.body.append(b)}
export const me={uid:'',pid:'',username:'',owner:false};
const DOMAIN='@blueprints.example.com'; // Firebase wants something shaped like an email. Nothing is ever sent to it.
const CONFIG=!firebaseConfig.apiKey?'This site isn’t connected to Firebase yet. Follow SETUP.md, step 5.':!firebaseConfig.databaseURL?'config.js has no databaseURL line. Create the Realtime Database first, then copy the config again (SETUP.md, step 5).':'';
let F,db,auth,off=0;
const R=p=>F.ref(db,p),NOW=()=>F.serverTimestamp(),newKey=()=>F.push(R('log')).key;
export const once=p=>new Promise((ok,no)=>F.onValue(R(p),s=>ok(s.val()),no,{onlyOnce:true}));
const write=u=>F.update(R('/'),u);
const rand=(n,a='abcdefghijkmnpqrstuvwxyz23456789')=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>a[b%a.length]).join('');
export const serverNow=()=>Date.now()+off;
const clean=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined&&v!==null&&v!==''));

/* ---- activity log ---- one permanent entry per action, written together with the action itself */
const entry=(k,o={})=>({['log/'+newKey()]:clean({t:NOW(),u:me.pid,n:me.username,k,...o,d:o.d?String(o.d).slice(0,300):undefined})});
export const watchLog=(n,f,err)=>F.onValue(F.query(R('log'),F.orderByChild('t'),F.limitToLast(n)),s=>f(Object.entries(s.val()||{}).map(([id,e])=>({id,...e}))),err);
export const watchVisits=(n,f,err)=>F.onValue(F.query(R('visits'),F.orderByChild('t'),F.limitToLast(n)),s=>f(Object.entries(s.val()||{}).map(([id,e])=>({id,...e}))),err);
export async function pruneLog(){const old=serverNow()-90*864e5;for(const p of['log','visits']){const s=await new Promise((ok,no)=>F.onValue(F.query(R(p),F.orderByChild('t'),F.endAt(old),F.limitToFirst(500)),ok,no,{onlyOnce:true}));const u={};for(const k in s.val()||{})u[`${p}/${k}`]=null;if(Object.keys(u).length)await write(u)}}

/* ---- signing in ---- */
const PW='Passwords need at least 6 characters.',badName='Usernames are 2 to 20 letters, numbers, dashes or underscores.';
export const okName=s=>/^[a-z0-9_-]{2,20}$/.test(s);
const authMsg=e=>/invalid-credential|wrong-password|user-not-found|invalid-login/.test(e.code)?'That username or password isn’t right.':/too-many/.test(e.code)?'Too many tries. Wait a few minutes, then try again.':/network/.test(e.code)?'No connection. Check your internet and try again.':/weak-password/.test(e.code)?PW:/operation-not-allowed|configuration-not-found/.test(e.code)?'Email/Password sign-in isn’t turned on in Firebase yet (SETUP.md, step 4).':/permission/i.test(e.message)?'Firebase refused that. Check that the newest rules are published (SETUP.md, step 3).':e.message;
let users={},userSubs=new Set();
export const nameOf=p=>users[p]?.username||'someone';
export const onUsers=f=>{userSubs.add(f);f(users)};

export function gate(){ // Resolves once someone with an account is in. Until then the page shows only the sign-in screen.
  document.body.classList.add('locked');const g=document.createElement('div');g.id='gate';document.body.append(g);
  const box=h=>{g.innerHTML=`<div class="card"><h1>Minecraft blueprints</h1>${h}</div>`};
  if(CONFIG){box(`<p>${esc(CONFIG)}</p>`);return new Promise(()=>{})}
  box('<p role="status">Connecting…</p>');
  return new Promise(done=>{(async()=>{
    try{F=await import('./firebase.js')}catch(e){return box('<p>The page didn’t load fully. Refresh to try again.</p>')}
    const app=F.initializeApp(firebaseConfig);db=F.getDatabase(app);auth=F.openAuth(app);F.onValue(R('.info/serverTimeOffset'),s=>off=s.val()||0);
    let busy=false,fresh=false,note='',inside=false;try{note=sessionStorage.getItem('bp:note')||'';sessionStorage.removeItem('bp:note')}catch(e){}
    const form=(setup)=>{box(`<p>${setup?'First visit: create the owner account. You’ll use it to add everyone else.':'Log in to see the builds.'}</p><form><label>Username<input name="u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required maxlength="20"></label><label>Password<input name="p" type="password" autocomplete="${setup?'new-password':'current-password'}" required></label>${setup?'<label>Password again<input name="q" type="password" autocomplete="new-password" required></label>':''}<button class="main">${setup?'Create owner account':'Log in'}</button><p class="err" role="alert"></p>${setup?'':'<p class="sz">No account, or forgot your password? Ask the site’s owner.</p>'}</form>`);
      const f=g.querySelector('form'),err=g.querySelector('.err');err.textContent=note;note='';
      f.onsubmit=async e=>{e.preventDefault();const u=f.u.value.trim().toLowerCase(),p=f.p.value,b=f.querySelector('button');err.textContent='';
        if(!okName(u))return err.textContent=setup?badName:'That username or password isn’t right.';if(setup&&p.length<6)return err.textContent=PW;if(setup&&p!==f.q.value)return err.textContent='The two passwords don’t match.';
        b.disabled=true;busy=true;
        try{if(setup){const a='o'+rand(11),c=await F.createUserWithEmailAndPassword(auth,a+DOMAIN,p),pid=rand(5);await F.set(R('owner'),c.user.uid);me.pid=pid;me.username=u;
            await write({['logins/'+c.user.uid]:pid,['users/'+pid]:{username:u,active:true,created:NOW()},['private/'+pid]:{uid:c.user.uid,address:a},['names/'+u]:a,...entry('created',{tu:u,d:'Owner account'})});
            try{if(await once('blueprints'))throw 0;const M=await import('./model.js'),D=M.check(await(await fetch('chateau.json')).json());await addBlueprint(D,M.card(D))}catch(x){if(x)console.error(x)}
            await enter(c.user)}
          else{const a=await once('names/'+u);if(!a)throw{code:'invalid-credential'};fresh=true;const c=await F.signInWithEmailAndPassword(auth,a+DOMAIN,p);await enter(c.user)}
        }catch(x){fresh=false;err.textContent=authMsg(x)}finally{busy=false;b.disabled=false}}};
    const first=async()=>{try{form(!(await once('owner')))}catch(e){box(`<p>${esc(authMsg(e))}</p>`)}};
    async function enter(u){if(inside)return;const[pid,owner]=await Promise.all([once('logins/'+u.uid),once('owner')]);
      if(!pid){note='That login no longer works. Ask the site’s owner.';await F.signOut(auth);return first()}
      Object.assign(me,{uid:u.uid,pid,owner:owner===u.uid});users=await once('users')||{};me.username=nameOf(pid);if(inside)return;inside=true;
      F.onValue(R('users'),s=>{users=s.val()||{};if(users[pid]&&users[pid].username!=me.username){me.username=users[pid].username;nav()}userSubs.forEach(f=>f(users))},()=>{});
      const out=()=>{try{sessionStorage.setItem('bp:note','You’ve been logged out. If your password was reset, use the new one.')}catch(e){}F.signOut(auth).finally(()=>location.reload())};
      F.onValue(R('logins/'+u.uid),s=>{if(!s.val())out()},out);
      if(fresh)write(entry('login')).catch(()=>{});visit();g.remove();document.body.classList.remove('locked');nav();done(me)}
    F.onAuthStateChanged(auth,u=>{if(busy)return;if(u)enter(u).catch(e=>box(`<p>${esc(authMsg(e))}</p>`));else if(inside)location.reload();else first()});
  })()})}
export async function logOut(){try{await Promise.race([write({...entry('logout'),...endVisit()}),new Promise(r=>setTimeout(r,2500))])}catch(e){}try{sessionStorage.removeItem('bp:visit')}catch(e){}await F.signOut(auth)}
function nav(){const el=document.getElementById('acct');if(!el)return;const here=location.pathname.split('/').pop();
  el.innerHTML=`<b>${esc(me.username)}</b>${[['./','Blueprints'],...(me.owner?[['accounts.html','Accounts'],['activity.html','Activity']]:[])].map(([h,t])=>`<a href="${h}"${here==h||(h=='./'&&/^(index\.html)?$/.test(here))?' aria-current="page"':''}>${t}</a>`).join('')}<button>Log out</button>`;el.hidden=false;el.querySelector('button').onclick=()=>logOut()}

/* ---- visits ---- one row per visit. "e" moves forward once a minute while the page is open and visible */
let vk='',vt=0;const endVisit=()=>vk?{[`visits/${vk}/e`]:NOW()}:{};
async function visit(){let s=null;try{s=JSON.parse(sessionStorage.getItem('bp:visit'))}catch(e){}
  const keep=()=>{vt=Date.now();try{sessionStorage.setItem('bp:visit',JSON.stringify({k:vk,p:me.pid,at:vt}))}catch(e){}};
  const start=()=>{vk=newKey();keep();write({['visits/'+vk]:{u:me.pid,n:me.username,t:NOW(),e:NOW()}}).catch(()=>{})};
  const beat=()=>{if(document.visibilityState!='visible')return;if(Date.now()-vt>15*6e4)return start();keep();write(endVisit()).catch(()=>{})};
  if(s?.p==me.pid&&Date.now()-s.at<15*6e4){vk=s.k;vt=s.at;beat()}else start();
  setInterval(beat,6e4);document.addEventListener('visibilitychange',beat)}

/* ---- managing accounts (owner only) ---- */
// A password can't be changed for someone else on the free plan, so a reset makes a new hidden login for the same person and retires the old one.
async function hiddenLogin(pw){if(pw.length<6)throw Error(PW);const a='u'+rand(11),x=F.secondAuth(firebaseConfig);try{const c=await F.createUserWithEmailAndPassword(x.auth,a+DOMAIN,pw);return{address:a,uid:c.user.uid}}catch(e){throw Error(authMsg(e))}finally{x.close()}}
const free=async u=>{if(!okName(u))throw Error(badName);if(await once('names/'+u))throw Error('That username is taken.')};
export const watchPrivate=f=>F.onValue(R('private'),s=>f(s.val()||{}),()=>f({}));
export async function createUser({username,first,last,password}){await free(username);const h=await hiddenLogin(password),pid=rand(5);
  await write({['logins/'+h.uid]:pid,['users/'+pid]:{username,active:true,created:NOW()},['private/'+pid]:clean({...h,first,last}),['names/'+username]:h.address,...entry('created',{tu:username,tp:pid})})}
export async function editUser(pid,{username,first,last}){const old=nameOf(pid),p=await once('private/'+pid);if(username!=old)await free(username);
  await write({['private/'+pid]:clean({...p,first,last}),...(username!=old?{['users/'+pid+'/username']:username,['names/'+old]:null,['names/'+username]:p.address,...entry('renamed',{tu:username,tp:pid,d:old})}:{})})}
export async function resetPassword(pid,pw){const p=await once('private/'+pid),h=await hiddenLogin(pw),u=nameOf(pid);
  await write({['logins/'+p.uid]:null,['logins/'+h.uid]:pid,['private/'+pid]:{...p,...h},['names/'+u]:h.address,...entry('password',{tu:u,tp:pid})})}
export async function deleteUser(pid){const p=await once('private/'+pid),u=nameOf(pid);await write({['logins/'+p.uid]:null,['names/'+u]:null,['users/'+pid+'/active']:false,...entry('deleted',{tu:u,tp:pid})})}
export async function changeMyPassword(cur,pw){if(pw.length<6)throw Error(PW);try{const p=await once('private/'+me.pid);await F.signInWithEmailAndPassword(auth,p.address+DOMAIN,cur);await F.updatePassword(auth.currentUser,pw)}catch(e){throw Error(authMsg(e))}await write(entry('password',{tu:me.username,tp:me.pid}))}

/* ---- blueprints ---- */
const ID=/^[a-z0-9-]{1,60}$/;
export const watchList=(f,err)=>F.onValue(R('blueprints'),s=>f(Object.entries(s.val()||{}).map(([id,b])=>({...b,id})).sort((a,b)=>(a.added||0)-(b.added||0))),err);
export const watchSummary=(id,f)=>F.onValue(R(`progress/${id}/summary`),s=>f(s.val()),()=>{});
export async function loadBlueprint(id){if(!ID.test(id))throw Error('That blueprint link isn’t valid.');const[c,t]=await Promise.all([once('blueprints/'+id),once('models/'+id)]);if(!c||!t)throw Error('There’s no blueprint at this link.');return{...JSON.parse(t),id,name:c.name,by:c.by}}
// Never overwrites. If the id is in use, the file is added as a new version.
export async function addBlueprint(D,card){const[live,trash]=await Promise.all([once('blueprints'),once('trash')]),used=i=>live?.[i]||trash?.[i],old=live?.[D.id]?{...live[D.id],id:D.id}:null;
  if(used(D.id)){let n=2;const base=D.id.slice(0,54);while(used(`${base}-${n}`))n++;D={...D,id:`${base}-${n}`,name:`${D.name} (version ${n})`}}
  await write({['models/'+D.id]:JSON.stringify(D),['blueprints/'+D.id]:{...card,name:D.name,by:me.pid,added:NOW()},...entry('upload',{b:D.id,bn:D.name})});return{id:D.id,name:D.name,old}}

/* ---- requests to remove or replace ---- */
export const watchRequests=f=>F.onValue(R('requests'),s=>f(Object.entries(s.val()||{}).map(([id,r])=>({id,...r})).sort((a,b)=>b.t-a.t)),()=>f([]));
export async function sendRequest(b,why,by){const id='R-'+rand(5,'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');await write({['requests/'+id]:clean({b:b.id,bn:b.name,type:by?'replace':'remove',nb:by?.id,nbn:by?.name,why,u:me.pid,n:me.username,t:NOW(),s:'open'}),...entry('request',{r:id,b:b.id,bn:b.name,nb:by?.id,nbn:by?.name,d:why})});return id}
const settle=(r,s,note)=>({[`requests/${r.id}/s`]:s,[`requests/${r.id}/dt`]:NOW(),[`requests/${r.id}/note`]:note||null});
export const denyRequest=(r,note)=>write({...settle(r,'denied',note),...entry('denied',{r:r.id,b:r.b,bn:r.bn,nb:r.nb,nbn:r.nbn,tu:r.n,tp:r.u,d:note})});
const bin=(b)=>{const{id,...c}=b;return{['blueprints/'+id]:null,['trash/'+id]:{...c,deleted:NOW()}}};
export const removeBlueprint=(b,r)=>write({...bin(b),...(r?settle(r,'approved'):{}),...entry(r?'approved':'removed',{r:r?.id,b:b.id,bn:b.name,tu:r?.n,tp:r?.u})});
// Replacing keeps the old name and carries over finished blocks that are the same block in the same spot.
export async function planReplace(b,nb){const M=await import('./model.js'),[A,B,p]=await Promise.all([loadBlueprint(b.id),loadBlueprint(nb.id),once('progress/'+b.id)]),a=M.decode(A),c=M.decode(B),have=await once(`progress/${nb.id}/cells`)||{},u={};let n=0,total=0;
  for(const y in p?.cells||{})for(const k in p.cells[y]){total++;const[x,z]=k.split(',').map(Number),v=a.at(x,+y.slice(1),z),w=c.at(x,+y.slice(1),z);if(v&&w&&A.mats[v][0]==B.mats[w][0]&&!have[y]?.[k]){u[`progress/${nb.id}/cells/${y}/${k}`]=p.cells[y][k];n++}}
  return{n,total,async apply(r){const ks=Object.keys(u);while(ks.length)await write(Object.fromEntries(ks.splice(0,4000).map(k=>[k,u[k]])));
    await write({...bin(b),[`blueprints/${nb.id}/name`]:b.name,[`progress/${nb.id}/summary`]:{done:n+count(have),total:M.measure(B).total,at:NOW()},...(r?settle(r,'approved'):{}),...entry(r?'approved':'replaced',{r:r?.id,b:b.id,bn:b.name,nb:nb.id,nbn:nb.name,tu:r?.n,tp:r?.u})})}}}
export const watchTrash=f=>F.onValue(R('trash'),s=>f(Object.entries(s.val()||{}).map(([id,b])=>({...b,id}))),()=>f([]));
export const restoreBlueprint=(b,taken)=>{const{id,deleted,...c}=b;if(taken)c.name=b.name=c.name+' (older)';return write({['blueprints/'+id]:c,['trash/'+id]:null,...entry('undeleted',{b:id,bn:b.name})})};
export const purgeBlueprint=b=>write({...Object.fromEntries(['trash','models','progress','backups','spots'].map(k=>[`${k}/${b.id}`,null])),...entry('purged',{b:b.id,bn:b.name})});

/* ---- where the build sits in your world ---- */
export const watchSpots=(id,f)=>F.onValue(R('spots/'+id),s=>f(s.val()||{}),()=>f({}));
export const saveSpot=(id,bn,key,s,d)=>{const k=key||rand(5);return write({[`spots/${id}/list/${k}`]:s,[`spots/${id}/active`]:k,...entry('moved',{b:id,bn,d})})};
export const useSpot=(id,bn,key,d)=>write({[`spots/${id}/active`]:key||null,...entry('moved',{b:id,bn,d})});
export const deleteSpot=(id,bn,key,active,d)=>write({[`spots/${id}/list/${key}`]:null,...(active?{[`spots/${id}/active`]:null}:{}),...entry('moved',{b:id,bn,d})});

/* ---- backups ----
   The first visit at least 24 hours after the last backup saves the marks and checklist as they were on arrival.
   Nothing is saved if nothing changed. The 7 newest are kept, plus one taken just before any restore. */
const DAY=864e5,SLOTS=7;
const pack=(cells,st)=>JSON.stringify({cells:Object.fromEntries(Object.keys(cells).sort().map(y=>[y,Object.keys(cells[y]).sort().map(k=>cells[y][k]===true?k:k+':'+cells[y][k]).join(' ')])),steps:Object.keys(st).sort()});
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h+':'+s.length};
const count=cells=>Object.values(cells).reduce((a,c)=>a+Object.keys(c).length,0);
const current=async id=>{const s=await once('progress/'+id)||{};return{cells:s.cells||{},steps:s.steps||{}}};
const putBackup=(id,slot,p,daily)=>{const t=pack(p.cells,p.steps),b=`backups/${id}/`;return write({[b+'index/'+slot]:{at:NOW(),count:count(p.cells),hash:hash(t)},[b+'data/'+slot]:t,...(daily?{[b+'last']:NOW()}:{})})};
export async function autoBackup(id){const[last,index]=await Promise.all([once(`backups/${id}/last`),once(`backups/${id}/index`)]);if(last&&serverNow()-last<DAY)return;
  const p=await current(id),ix=index||{},days=Object.keys(ix).filter(k=>k!='undo').sort((a,b)=>ix[b].at-ix[a].at);
  if(!days.length&&!count(p.cells)&&!Object.keys(p.steps).length)return;if(days.length&&ix[days[0]].hash===hash(pack(p.cells,p.steps)))return;
  let slot=days.at(-1);for(let i=0;i<SLOTS;i++)if(!ix['d'+i]){slot='d'+i;break}
  await putBackup(id,slot,p,true).catch(()=>{})} // Two devices can arrive together. The rules accept only the first.
export const watchBackups=(id,f)=>F.onValue(R(`backups/${id}/index`),s=>f(Object.entries(s.val()||{}).map(([slot,b])=>({slot,...b})).sort((a,b)=>b.at-a.at)),()=>f([]));
export async function planRestore(id,slot){const t=await once(`backups/${id}/data/${slot}`);if(!t)throw Error('That backup is no longer there.');
  const b=JSON.parse(t),cur=await current(id),u={},want={};let add=0,drop=0,total=0;
  for(const y in b.cells){want[y]=new Map(b.cells[y].split(' ').filter(Boolean).map(s=>{const[k,v]=s.split(':');return[k,v||true]}));total+=want[y].size;want[y].forEach((v,k)=>{if(!cur.cells[y]?.[k]){u[`cells/${y}/${k}`]=v;add++}})}
  for(const y in cur.cells)for(const k in cur.cells[y])if(!want[y]?.has(k)){u[`cells/${y}/${k}`]=null;drop++}
  b.steps.forEach(k=>{if(!cur.steps[k])u['steps/'+k]=true});for(const k in cur.steps)if(!b.steps.includes(k))u['steps/'+k]=null;
  return{add,drop,same:!Object.keys(u).length,async apply(bp,at){await putBackup(id,'undo',cur);const ks=Object.keys(u);while(ks.length)await write(Object.fromEntries(ks.splice(0,4000).map(k=>[`progress/${id}/${k}`,u[k]])));
    await write({[`progress/${id}/summary`]:{done:total,total:bp.total,at:NOW()},...entry('restored',{b:id,bn:bp.name,c:add+drop,d:when(at)})})}}}
// Finishes a whole blueprint: every block, every build step. What was marked before is backed up first, so it can be undone under Backups.
export async function planComplete(b){const M=await import('./model.js'),[D,cur]=await Promise.all([loadBlueprint(b.id),current(b.id)]),{lay,ymin,ymax}=M.decode(D),u=[];let total=0;
  for(let y=ymin;y<=ymax;y++){const a=lay(y);for(let i=0;i<a.length;i++)if(a[i]){total++;const k=`${D.x0+i%D.nx},${D.z0+(i/D.nx|0)}`;if(!cur.cells['y'+y]?.[k])u.push(`cells/y${y}/${k}`)}}
  const steps=(D.steps?.length?D.steps:D.parts||[]).map(q=>stepKey(q[0])).filter(k=>!cur.steps[k]);
  return{n:u.length,total,async apply(say){if(count(cur.cells)||Object.keys(cur.steps).length)await putBackup(b.id,'undo',cur);const v=me.pid+'.'+Math.floor(serverNow()/1000).toString(36);
    for(let i=0;i<u.length;i+=4000){say?.(i/u.length);await write(Object.fromEntries(u.slice(i,i+4000).map(k=>[`progress/${b.id}/${k}`,v])))}
    await write({...Object.fromEntries(steps.map(k=>[`progress/${b.id}/steps/${k}`,true])),[`progress/${b.id}/summary`]:{done:total,total,at:NOW()},...entry('done',{b:b.id,bn:b.name,c:u.length,d:'Marked the whole blueprint complete'})})}}}
export async function exportMarks(id){const o=await once(`progress/${id}/cells`)||{};return Object.entries(o).flatMap(([y,c])=>Object.keys(c).map(k=>k.replace(',',`,${y.slice(1)},`)))}

/* ---- progress ----
   progress/<id>/cells/y<layer>/<x>,<z> = "<person>.<time>"   (layer, x and z are the file's own numbers)
   One key per block, so two people marking at once never overwrite each other. */
const stepKey=n=>encodeURIComponent(n).replace(/\./g,'%2E');
export const whoWhen=v=>{if(typeof v!='string')return null;const[p,t]=v.split('.');return{name:nameOf(p),at:parseInt(t,36)*1000}};
export function openProgress(id,bn,{cells,steps,status,auto}){
  const done=new Map(),pk=`bp:wait:${me.pid}:${id}`,root=`progress/${id}/`;let wait=ls.get(pk,[]),ready=false,online=true,failed='',n=0;
  const size=()=>wait.reduce((a,b)=>a+Object.keys(b.u).filter(k=>!k.startsWith('log/')).length,0);
  const show=()=>status(failed?'error':wait.length?(online?'saving':'offline'):online?'saved':'offline',failed||size());
  const layer=s=>{done.set(+s.key.slice(1),new Map(Object.entries(s.val()||{})));cells()},c=R(root+'cells');
  F.onChildAdded(c,layer,()=>{failed='Couldn’t read the shared progress. Refresh the page.';show()});F.onChildChanged(c,layer);F.onChildRemoved(c,s=>{done.delete(+s.key.slice(1));cells()});
  once(root+'cells').then(()=>{ready=true;cells();show()},()=>{});if(auto){const b=()=>autoBackup(id).catch(()=>{});b();setInterval(b,18e5)}
  F.onValue(R(root+'steps'),s=>steps(new Set(Object.keys(s.val()||{}).map(decodeURIComponent))),()=>{});
  let was=false,timer;F.onValue(R('.info/connected'),s=>{clearTimeout(timer);if(s.val()){was=online=true;show()}else timer=setTimeout(()=>{online=false;show()},was?1500:6000)});
  // Each change waits on this device until Firebase confirms it, so closing the page offline loses nothing.
  const send=b=>write(b.u).catch(e=>{failed=/permission/i.test(e.code+e.message)?'Firebase refused that change, so it wasn’t saved. Refresh the page and try again.':'That wasn’t saved: '+e.message}).finally(()=>{wait=wait.filter(x=>x!==b);ls.set(pk,wait);show()});
  const put=u=>{const b={n:++n,u};failed='';wait.push(b);ls.set(pk,wait);show();send(b)};
  if(wait.length)setTimeout(()=>wait.slice().forEach(send));
  return{done,ready:()=>ready,
    // Only blocks that really change are sent, so finishing a layer doesn't take credit for someone else's work.
    mark(list,on,describe){const ch=list.filter(([x,y,z])=>!!done.get(y)?.has(x+','+z)!=on);if(!ch.length)return ch;const v=on?me.pid+'.'+Math.floor(serverNow()/1000).toString(36):null;let first=true;
      for(let i=0;i<ch.length;i+=4000){const u={};ch.slice(i,i+4000).forEach(([x,y,z])=>u[`${root}cells/y${y}/${x},${z}`]=v);if(first)Object.assign(u,entry(on?'done':'reset',{b:id,bn,c:ch.length,d:describe?.(ch)}));first=false;put(u)}return ch},
    step(s,on){put({[root+'steps/'+stepKey(s)]:on||null,...entry('step',{b:id,bn,c:on?1:0,d:s})})},
    summary(d,t){F.set(R(root+'summary'),{done:d,total:t,at:NOW()}).catch(()=>{})}}
}
