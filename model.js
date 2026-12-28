// Reads and checks blueprint files. BLUEPRINT-FORMAT.md describes the format.
export function decode(D){
  const{x0,y0,z0,nx,nz}=D,N=nx*nz,cache=[];
  const lay=y=>{const i=y-y0;if(i<0||i>=D.layers.length)return cache.empty||(cache.empty=new Uint8Array(N));if(cache[i])return cache[i];
    const a=new Uint8Array(N);let p=0,n=0;for(const ch of D.layers[i]){const c=ch.charCodeAt(0);if(c>=48&&c<58){n=n*10+c-48;continue}const v=c>=192?c-192+52:c>=97?c-97+26:c-65;n=n||1;a.fill(v,p,p+n);p+=n;n=0}return cache[i]=a};
  const at=(x,y,z)=>x<x0||z<z0||x>=x0+nx||z>=z0+nz?0:lay(y)[(z-z0)*nx+x-x0];
  return{lay,at,ymin:y0,ymax:y0+D.layers.length-1}}
export function check(D){
  const bad=m=>{throw Error(m)},int=Number.isInteger;
  if(!D||typeof D!='object')bad('That isn’t a blueprint file.');
  if(!/^[a-z0-9-]{1,60}$/.test(D.id||''))bad('“id” must be lowercase letters, numbers and dashes.');
  if(typeof D.name!='string'||!D.name.trim())bad('The file needs a “name”.');
  for(const k of['x0','y0','z0','nx','nz'])if(!int(D[k]))bad(`“${k}” must be a whole number.`);
  if(D.nx<1||D.nz<1||D.nx*D.nz>4e6)bad('The size in “nx” and “nz” is out of range.');
  if(!Array.isArray(D.mats)||D.mats.length<2||D.mats.length>200)bad('“mats” needs between 2 and 200 entries.');
  D.mats.forEach((m,i)=>{if(typeof m?.[0]!='string'||!/^#([0-9a-f]{3}){1,2}$/i.test(m?.[1]))bad(`Block ${i} in “mats” needs a name and a color like #a1b2c3.`)});
  if(!Array.isArray(D.layers)||!D.layers.length||D.layers.length>400)bad('“layers” needs between 1 and 400 layers.');
  const N=D.nx*D.nz;
  D.layers.forEach((s,i)=>{if(typeof s!='string')bad(`Layer ${i} isn’t text.`);let n=0,p=0;for(const ch of s){const c=ch.charCodeAt(0);if(c>=48&&c<58){n=n*10+c-48;continue}
    const v=c>=192?c-140:c>=97&&c<123?c-71:c>=65&&c<91?c-65:-1;if(v<0||v>=D.mats.length)bad(`Layer ${i} uses a block that isn’t in “mats”.`);p+=n||1;n=0}
    if(p!=N)bad(`Layer ${i} has ${p} squares. It should have ${N}.`)});
  const box=b=>Array.isArray(b)&&b.length==4&&b.every(int);
  for(const r of D.rooms||[])if(!r.name||!int(r.f)||!box(r.box))bad('Every room needs a “name”, a floor “f” and a “box” of 4 numbers.');
  for(const a of D.areas||[])if(!a[0]||!box(a[1]))bad('Every area needs a name and a box of 4 numbers.');
  return D}
export function measure(D){const{lay,ymin,ymax}=decode(D),{nx}=D,cnt=[];let x1=1e9,x2=-1,z1=1e9,z2=-1,y2=ymin,total=0;
  for(let y=ymin;y<=ymax;y++){const a=lay(y);for(let i=0;i<a.length;i++)if(a[i]){total++;cnt[a[i]]=(cnt[a[i]]||0)+1;const x=i%nx,z=i/nx|0;if(x<x1)x1=x;if(x>x2)x2=x;if(z<z1)z1=z;if(z>z2)z2=z;y2=y}}
  return{total,wide:x2-x1+1,deep:z2-z1+1,tall:y2-Math.min(0,ymin)+1,counts:cnt}}
export const card=D=>{const m=measure(D);return{name:D.name,description:D.description||'',total:m.total,wide:D.size?.wide||m.wide,tall:D.size?.tall||m.tall,listing:!!D.listing,pic:thumb(D)}};
// Small front picture stored with the card, so the home page doesn't have to load whole blueprints.
const thumb=D=>{const c=document.createElement('canvas');frontView(D,c);const u=c.toDataURL('image/png');return u.length<110000?u:''};
const shade=(h,f)=>{if(h.length==4)h='#'+[...h.slice(1)].map(c=>c+c).join('');const c=parseInt(h.slice(1),16);return`rgb(${(c>>16)*f|0},${(c>>8&255)*f|0},${(c&255)*f|0})`};
export {shade};
// A straight-on picture of the front, for blueprints that don't bring their own image.
export function frontView(D,cv){const{at,ymin,ymax}=decode(D),b=Math.max(ymin,0);cv.width=D.nx;cv.height=ymax-b+1;const g=cv.getContext('2d');
  for(let y=b;y<=ymax;y++)for(let i=0;i<D.nx;i++)for(let j=D.nz-1;j>=0;j--){const v=at(D.x0+i,y,D.z0+j);if(v){g.fillStyle=shade(D.mats[v][1],.55+.45*(j+1)/D.nz);g.fillRect(i,ymax-y,1,1);break}}}
