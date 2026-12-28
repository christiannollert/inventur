// Abgleich über eine JSON-Datei an einem gemeinsamen Ort (siehe orte.js).
// Offene Änderungen werden als "um wie viel" (d) oder "auf wie viel" (set) gemerkt.
// So gehen Entnahmen nicht verloren, wenn zwei Geräte gleichzeitig zählen.
const r3=n=>Math.round(n*1000)/1000;

/** Offene Änderung a um b ergänzen (b ist neuer). */
export function join(a,b){
 if(!a)return{...b};if(b.del)return{del:true};
 if(a.del)return{set:true,fields:true};
 return{...(a.set||b.set?{set:true}:{d:r3((a.d||0)+(b.d||0))}),...(a.fields||b.fields?{fields:true}:{}),...(a.neu?{neu:true}:{})}}

/** Entfernten Stand mit den offenen Änderungen dieses Geräts zusammenführen. */
export function merge(remote,local,pending){
 const out=new Map(remote);
 for(const [id,p] of pending){
  if(p.del){out.delete(id);continue}
  const l=local.get(id);if(!l)continue;
  let rid=id,r=out.get(id);
  // Dasselbe Produkt auf zwei Geräten neu angelegt: zu einem Eintrag vereinen
  if(!r&&p.neu)for(const [k,v] of out)if(v.name.toLowerCase()===l.name.toLowerCase()&&v.unit===l.unit){rid=k;r=v;break}
  if(!r){out.set(id,l);continue}
  const n={...(p.fields&&rid===id?l:r)};
  n.qty=p.set?l.qty:Math.max(0,r3(r.qty+(p.d||0)));n.at=Math.max(l.at||0,r.at||0);
  out.set(rid,n)}
 return out}

export function clean(list){
 const m=new Map();
 for(const v of Array.isArray(list)?list:[]){
  if(!v||typeof v.id!=='string'||typeof v.name!=='string'||!v.name.trim())continue;
  const o={name:v.name.slice(0,120),qty:Math.max(0,+v.qty||0),unit:String(v.unit||'').slice(0,30),place:String(v.place||'').slice(0,60),at:+v.at||0};
  if(v.min===null)o.min=null;else if(typeof v.min==='number'&&v.min>=0)o.min=v.min;
  m.set(v.id,o)}
 return m}
/* Einstellungen, die für alle Geräte gelten: {nachkaufen, at}. null = nie geändert. Die neuere gewinnt. */
export const cleanEin=e=>e&&typeof e.nachkaufen==='number'&&e.nachkaufen>=0&&e.nachkaufen<=99&&e.at>0?{nachkaufen:e.nachkaufen,at:+e.at}:null;
export const neuer=(a,b)=>(b?.at||0)>(a?.at||0)?b:a;
export const readEin=text=>cleanEin(JSON.parse(text)?.einstellungen);
export const pack=(items,ein=null)=>JSON.stringify({app:'inventur',version:1,...(ein?{einstellungen:ein}:{}),items:[...items].map(([id,v])=>({id,...v})).sort((a,b)=>a.id<b.id?-1:1)},null,1);
export function unpack(text){const j=JSON.parse(text);if(j?.app!=='inventur'||!Array.isArray(j.items))throw{code:'format'};return clean(j.items)}

/** Holt den Stand, führt zusammen, schreibt nur bei offenen Änderungen. Liefert den neuen gemeinsamen Stand.
 *  ein: Einstellungen dieses Geräts. Ergebnis: {items, ein}.
 *  ort: {read() -> {rev, text|null}, write(text, rev)}; write wirft {code:'konflikt'}, wenn sich rev geändert hat. */
export async function sync(ort,local,pending,ein=null){
 for(let n=0;;n++){
  const {rev,text}=await ort.read();
  let items=new Map(),fern=null;
  if(text!==null)try{items=unpack(text);fern=readEin(text)}catch{throw{code:'format'}}
  const e=neuer(fern,ein);
  if(!pending.size&&e===fern)return{items,ein:e};
  const next=merge(items,local,pending);
  if(text!==null&&pack(next,e)===pack(items,fern))return{items:next,ein:e};
  try{await ort.write(pack(next,e),rev);return{items:next,ein:e}}
  catch(e){if(e.code!=='konflikt'||n>=3)throw e;await new Promise(r=>setTimeout(r,300+Math.random()*900))}}}
