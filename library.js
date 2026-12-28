import {gate,me,esc,when,watchList,watchSummary,loadBlueprint,addBlueprint,exportMarks,openProgress,watchRequests,sendRequest,denyRequest,removeBlueprint,planReplace,watchTrash,restoreBlueprint,purgeBlueprint,watchBackups,planRestore,onUsers,nameOf} from './store.js';
import {check,card,frontView,decode} from './model.js';
const $=i=>document.getElementById(i),fmt=n=>(+n||0).toLocaleString('en-US');
await gate();
const say=t=>{$('say').textContent=t;if(t)$('say').scrollIntoView({block:'nearest'})},fail=e=>say(/permission/i.test(e.message)?'Firebase refused that. Refresh the page, and check that the newest rules are published.':e.message);
const btn=(t,f,main)=>{const b=document.createElement('button');b.textContent=t;if(main)b.className='main';b.onclick=async()=>{b.disabled=true;try{await f()}catch(e){fail(e)}finally{b.disabled=false}};return b};
let list=[],reqs=[],offs=[];const pct=(d,t)=>!t?0:d>=t?100:Math.min(99.9,Math.floor(d/t*1000)/10),bp=id=>list.find(b=>b.id==id);
// One small dialog for reasons. Resolves with the text, or null if cancelled.
const ask=(title,text,label,go,{need=false,value=''}={})=>new Promise(r=>{const d=$('ask');$('askt').textContent=title;$('askp').textContent=text;$('askl').textContent=label;$('askb').textContent=go;$('why').value=value;$('why').required=need;d.returnValue='';d.onclose=()=>r(d.returnValue=='send'?$('why').value.trim():null);d.showModal()});

function show(){offs.forEach(f=>f());offs=[];$('list').innerHTML=list.length?'':'<p>No blueprints yet.</p>';
  list.forEach(b=>{const id=encodeURIComponent(b.id),el=document.createElement('article');
    el.innerHTML=`<div class="pic"></div><div class="b"><h3>${esc(b.name)}</h3><p>${esc(b.description)}</p><p class="sz">${fmt(b.wide)} wide, ${fmt(b.tall)} tall, ${fmt(b.total)} blocks. Added by ${esc(nameOf(b.by))}</p><div class="bar"><i></i></div><p class="st">Nothing marked yet</p><div class="row"><a class="btn main" href="blueprint.html?b=${id}">Open blueprint</a>${b.listing?`<a class="btn" href="listing.html?b=${id}">Sale listing</a>`:''}</div></div>`;
    if(/^data:image\/png;base64,[\w+/=]+$/.test(b.pic||'')){const i=new Image;i.src=b.pic;i.alt='';el.querySelector('.pic').append(i)}
    const open=reqs.find(r=>r.b==b.id&&r.s=='open'),row=el.querySelector('.row');
    if(open)row.insertAdjacentHTML('beforebegin',`<p><span class="pill open">${open.type=='replace'?'Replacement':'Removal'} requested</span> by ${esc(open.n)}</p>`);
    if(me.owner)row.append(btn('Remove',async()=>{if(confirm(`Remove “${b.name}”? It moves to Recently removed, and you can bring it back.`)){await removeBlueprint(b,open);say(`Removed “${b.name}”.`)}}));
    else if(!open)row.append(btn('Ask to remove',async()=>{const w=await ask(`Ask to remove “${b.name}”`,'The owner decides. You’ll see the answer under Requests.','Reason','Send request',{need:true});if(w){await sendRequest(b,w);say('Request sent.')}}));
    offs.push(watchSummary(b.id,s=>{const d=s?.done||0,p=pct(d,b.total);el.querySelector('.bar i').style.width=p+'%';el.querySelector('.st').textContent=d?`${p||'Under 0.1'}% built: ${fmt(d)} of ${fmt(b.total)} blocks`:'Nothing marked yet'}));$('list').append(el)});
  const v=$('into').value;$('into').innerHTML=list.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');if(v&&bp(v))$('into').value=v;if(me.owner)backups()}

const rows=(el,items,empty)=>el.replaceChildren(...(items.length?items:[Object.assign(document.createElement('li'),{textContent:empty})]));
const row=(html,...bs)=>{const li=document.createElement('li');li.innerHTML=`<div class="t">${html}</div>`;if(bs.length){const d=document.createElement('div');d.className='row';d.append(...bs);li.append(d)}return li};
async function replace(b,nb,r){const p=await planReplace(b,nb);if(!confirm(`Replace “${b.name}” with “${nb.name}”?\n\n${p.total?`${fmt(p.n)} of ${fmt(p.total)} finished blocks match and carry over. `:''}The old version moves to Recently removed.`))return;say('Replacing…');await p.apply(r);say(`“${b.name}” now uses the new version.`)}
function requests(){const open=reqs.filter(r=>r.s=='open'),rest=reqs.filter(r=>r.s!='open').slice(0,8);$('reqs').hidden=!reqs.length;$('reqn').textContent=open.length?`${open.length} waiting for ${me.owner?'your decision':'the owner'}.`:'Nothing waiting.';
  rows($('rq'),[...open,...rest].map(r=>{const b=bp(r.b),nb=r.nb&&bp(r.nb),html=`<span class="pill ${esc(r.s)}">${r.s=='open'?'Waiting':r.s=='approved'?'Approved':'Denied'}</span> <code>${esc(r.id)}</code> <b>${esc(r.n)}</b> asked to ${r.type=='replace'?`replace <b>${esc(r.bn)}</b> with <b>${esc(r.nbn)}</b>`:`remove <b>${esc(r.bn)}</b>`}<p class="sz">${when(r.t)}${r.why?`. “${esc(r.why)}”`:''}</p>${r.s!='open'?`<p class="sz">${r.s=='approved'?'Approved':'Denied'} ${when(r.dt)}${r.note?`. “${esc(r.note)}”`:''}</p>`:''}`;
    if(!me.owner||r.s!='open')return row(html);const can=b&&(r.type!='replace'||nb);
    return row(html+(can?'':'<p class="sz">One of these blueprints is already gone, so this can only be denied.</p>'),...(can?[btn('Approve',async()=>{if(r.type=='replace')return replace(b,nb,r);if(confirm(`Approve ${r.id} and remove “${b.name}”?`)){await removeBlueprint(b,r);say(`Approved ${r.id}. “${b.name}” was removed.`)}},true)]:[]),btn('Deny',async()=>{const w=await ask(`Deny ${r.id}`,`“${r.bn}” stays as it is.`,'Reason (optional)','Deny request');if(w!=null){await denyRequest(r,w);say(`Denied ${r.id}.`)}}))}),'')}

let offB=()=>{},shown;function backups(){const id=$('into').value;if(id===shown)return;shown=id;offB();if(!id)return rows($('bk'),[],'');
  offB=watchBackups(id,a=>rows($('bk'),a.map(b=>row(`${when(b.at)}<p class="sz">${fmt(b.count)} blocks marked${b.slot=='undo'?'. Saved just before the last restore':''}</p>`,btn('Restore',async()=>{const p=await planRestore(id,b.slot);if(p.same)return say('That backup matches what’s there now.');
    if(!confirm(`Restore “${bp(id).name}” to this backup? This completes ${fmt(p.add)} blocks and resets ${fmt(p.drop)}. What’s there now is saved first, so you can undo it.`))return;say('Restoring…');await p.apply(bp(id),b.at);say('Restored.')}))),'No backups yet. The first is saved when someone opens this blueprint after blocks have been marked.'))}

watchList(l=>{list=l;show();requests()},()=>{$('list').innerHTML='<p>Couldn’t load the blueprints. Refresh the page to try again.</p>'});
watchRequests(r=>{reqs=r;show();requests()});onUsers(()=>show());
if(me.owner){$('own').hidden=false;$('into').onchange=backups;
  watchTrash(t=>rows($('tr'),t.map(b=>row(`<b>${esc(b.name)}</b><p class="sz">Removed ${when(b.deleted)}</p>`,btn('Bring back',async()=>{await restoreBlueprint(b,list.some(x=>x.name==b.name));say(`“${b.name}” is back.`)}),btn('Delete for good',async()=>{if(confirm(`Permanently delete “${b.name}”, its marks and its backups? This can’t be undone.`)){await purgeBlueprint(b);say(`Deleted “${b.name}”.`)}}))),'Nothing here.'));
  $('save').onclick=async()=>{try{const id=$('into').value,a=await exportMarks(id);if(!a.length)return say('Nothing is marked on that blueprint yet.');const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(a)],{type:'application/json'}));l.download=`marks-${id}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),10000);say(`Saved a copy of ${fmt(a.length)} marks.`)}catch(e){fail(e)}}}
$('copy').onclick=async()=>{try{const t=await(await fetch('BLUEPRINT-FORMAT.txt')).text();await navigator.clipboard.writeText(t);say('Copied. Paste it to your AI, then describe the build you want.')}catch(e){location.href='BLUEPRINT-FORMAT.txt'}};
const read=async i=>{const t=await i.files[0].text();i.value='';try{return JSON.parse(t)}catch(e){throw Error('That file isn’t valid JSON.')}};
$('file').onchange=async e=>{try{const D=check(await read(e.target)),c=card(D);say('Adding…');const a=await addBlueprint(D,c),nb={id:a.id,name:a.name};
  if(!a.old)return say(`Added “${a.name}”. Open it and use “Set location” to match it to your world.`);say(`Added as “${a.name}”. The original wasn’t changed.`);
  if(me.owner)return await replace(a.old,nb);const w=await ask(`Ask for this to replace “${a.old.name}”?`,`Yours was added as “${a.name}”. The owner can approve swapping it in.`,'What changed?','Send request',{need:true});if(w){await sendRequest(a.old,w,nb);say('Request sent.')}}catch(x){fail(x)}};
// Accepts ["x,y,z", …] in the file's own numbers, or {"marks":[…]}.
$('marks').onchange=async e=>{try{const j=await read(e.target),a=Array.isArray(j)?j:j?.marks,id=$('into').value;if(!Array.isArray(a))throw Error('That file doesn’t hold a list of marks.');
  const{at}=decode(await loadBlueprint(id)),ok=a.map(k=>String(k).split(',').map(Number)).filter(k=>k.length==3&&k.every(Number.isInteger)&&at(...k));if(!ok.length)throw Error('None of those marks land on a block in this blueprint.');
  if(!confirm(`Complete ${fmt(ok.length)} blocks?`+(ok.length<a.length?` ${fmt(a.length-ok.length)} others don’t match a block and will be skipped.`:'')))return;let go=false;
  let p;p=openProgress(id,bp(id).name,{cells(){if(!go&&p?.ready()){go=true;if(!p.mark(ok,true,()=>'Added from a file').length)say('Those blocks were already complete.')}},steps(){},status(s,m){if(go)say(s=='saved'?`Completed ${fmt(ok.length)} blocks. Open the blueprint to update its percentage.`:s=='error'?m:'Saving…')}})}catch(x){fail(x)}};
