import {parse,unitOf,cap,stem,minOf,stdOf,setStandard,STANDARD,buy,fmt,uname,amount} from './parser.js';
import {apply} from './bestand.js';
import * as S from './sync.js';
import * as O from './orte.js';
const $=i=>document.getElementById(i),KEY='inventur:v1';
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};

/* ---------- Speicher ---------- */
let items=new Map(),pending=new Map(),cfg=null; // cfg: null = noch nicht gewählt, {mode:'local'}, {mode:'github',repo,token}, {mode:'dropbox',refresh} oder {mode:'datei',name}
let last=null,place='';
let ein=null; // gemeinsame Einstellungen, siehe sync.js
const nimmEin=e=>{ein=S.neuer(ein,e);setStandard(ein?.nachkaufen??STANDARD)};
const linked=()=>!!cfg&&cfg.mode!=='local';
function load(){
 let j=null;try{j=JSON.parse(localStorage.getItem(KEY))}catch{}
 items=S.clean(j?.items);pending=new Map(Array.isArray(j?.pending)?j.pending:[]);cfg=j?.cfg||null;nimmEin(S.cleanEin(j?.ein))}
function save(){
 try{localStorage.setItem(KEY,JSON.stringify({cfg,ein,pending:[...pending],items:[...items].map(([id,v])=>({id,...v}))}));return true}
 catch{say('Nicht gespeichert: Der Browser lässt hier keinen Speicher zu.');return false}}
addEventListener('storage',e=>{if(e.key===KEY){load();view()}});

const say=(t,undo)=>{$('msg').textContent=t;$('undo').hidden=!undo};
const same=(a,b)=>['name','unit','place','min'].every(k=>a[k]===b[k]);
/* changes: [id, Eintrag oder null]; sets: Einträge, deren Menge gesetzt statt gezählt wurde */
function commit(changes,sets=new Set(),remember=true){
 if(remember)last=changes.map(([id])=>[id,items.get(id)||null]);
 for(const [id,v] of changes){const o=items.get(id);
  if(linked()){
   const p=!v?{del:true}:!o?{neu:true,fields:true,...(sets.has(id)?{set:true}:{d:v.qty})}:{...(sets.has(id)?{set:true}:{d:v.qty-o.qty}),...(same(o,v)?{}:{fields:true})};
   pending.set(id,S.join(pending.get(id),p))}
  v?items.set(id,v):items.delete(id)}
 save();draw();later()}

/* ---------- Abgleich ---------- */
let running=false,timer=0,state='';
const ERR={anmeldung:'Dropbox verlangt eine neue Anmeldung. Verknüpfe sie in den Einstellungen neu.',voll:'Deine Dropbox ist voll. Die Änderungen bleiben auf diesem Gerät.',erlaubnis:'Der Browser braucht deine Erlaubnis für die Datei.',weg:'Die Datei ist nicht erreichbar. Wurde sie verschoben oder gelöscht? Wähle sie in den Einstellungen neu.',offline:'Kein Netz. Änderungen werden später abgeglichen.',token:'GitHub lehnt den Zugangsschlüssel ab. Er ist falsch oder abgelaufen. Trag in den Einstellungen einen neuen ein.',fehlt:'Repository nicht gefunden, oder der Schlüssel hat keinen Zugriff darauf.',rechte:'GitHub verweigert den Zugriff. Prüfe, ob der Schlüssel bei Contents „Read and write“ hat. Bei zu vielen Anfragen warte etwas.',konflikt:'Ein anderes Gerät schreibt gerade. Es wird weiter versucht.',format:'Die gemeinsame Datei ist keine lesbare Inventur-Liste. Es wurde nichts überschrieben.',server:'Der Speicherort antwortet gerade nicht. Es wird weiter versucht.'};
const line=(t,ask)=>{state=t;$('syncbox').hidden=!linked();$('syncline').textContent=t;$('allow').hidden=!ask};
$('allow').onclick=async()=>{if(await O.erlaube().catch(()=>false))run()};
const later=()=>{if(!linked())return;line(pending.size?'Änderungen warten auf den Abgleich.':state);clearTimeout(timer);timer=setTimeout(run,3000)};
async function run(){
 if(!linked()||running)return;
 running=true;clearTimeout(timer);const c=cfg,snap=new Map(items),sent=new Map(pending);
 try{
  const {items:shared,ein:e}=await S.sync(O.ort(c),snap,sent,ein);
  if(cfg!==c)return;
  // Was während der Übertragung dazukam, bleibt offen und wird obenauf gelegt
  const rest=new Map();
  for(const [id,p] of pending){const s=sent.get(id);if(s===p)continue;
   rest.set(id,s&&!p.del&&!p.set&&!s.del?{...p,d:(p.d||0)-(s.d||0),neu:undefined}:p)}
  items=S.merge(shared,items,rest);pending=rest;nimmEin(e);save();draw();
  line('Abgeglichen um '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr.');
  if(rest.size||(ein?.at||0)>(e?.at||0))timer=setTimeout(run,1000);
 }catch(e){if(cfg===c)line(ERR[e?.code]||ERR.server,e?.code==='erlaubnis')}
 finally{running=false}}
setInterval(()=>{if(!document.hidden)run()},60000);
addEventListener('online',run);
document.addEventListener('visibilitychange',()=>{run()});

/* ---------- Eingabe ---------- */
function submit(){
 const text=$('say').value.trim();if(!text)return;
 const r=parse(text);
 if(!r)return say('Nicht verstanden. Nenn Menge und Sache, zum Beispiel: 2 Dosen Tomaten.');
 if(r.buy){const b=[...items.values()].filter(buy).sort((a,b)=>a.name.localeCompare(b.name,'de'));say(b.length?'Nachkaufen: '+b.map(v=>v.name+(v.qty?' (noch '+fmt(v.qty)+')':'')).join(', '):'Nichts nachzukaufen.');$('say').value='';return}
 if(r.ask){const k=r.ask.map(stem),h=[...items.values()].filter(v=>{const n=stem(v.name),ws=v.name.split(/\s+/).map(stem);return k.every(x=>x.length<4?ws.includes(x)||n===x:n.includes(x))});
  say(h.length?h.map(v=>v.name+': '+amount(v)+(v.place?', '+v.place:'')).join('\n'):cap(r.ask.join(' '))+' steht nicht in der Liste.');$('say').value='';return}
 const {changes,out,sets}=apply(items,r.acts);
 if(changes.length){commit(changes,sets);$('say').value=''}
 say(out.join('\n'),changes.length>0)}
$('f').onsubmit=e=>{e.preventDefault();submit()};
$('undo').onclick=()=>{if(!last)return;const l=last;last=null;commit(l,new Set(),false);say('Zurückgenommen.')};

/* ---------- Anzeige ---------- */
const day=ms=>{if(!ms)return'';const d=new Date(ms),n=new Date();return d.toDateString()===n.toDateString()?'heute':d.toLocaleDateString('de-DE',{day:'numeric',month:'numeric',year:d.getFullYear()===n.getFullYear()?undefined:'2-digit'})};
function draw(){
 const fo=document.activeElement?.dataset?.k,all=[...items].sort((a,b)=>a[1].name.localeCompare(b[1].name,'de'));
 $('empty').hidden=all.length>0;$('list').hidden=!all.length;
 const ps=[...new Set(all.map(([,v])=>v.place).filter(Boolean))].sort();if(!ps.includes(place))place='';
 $('places').replaceChildren(...(ps.length?['',...ps]:[]).map(p=>{const b=el('button',{type:'button',textContent:p||'Alle Orte',onclick(){place=p;draw()}});b.setAttribute('aria-pressed',p===place);b.dataset.k='p'+p;return b}));
 const q=$('q').value.toLowerCase().trim(),vis=all.filter(([,v])=>(!place||v.place===place)&&(!q||v.name.toLowerCase().includes(q)||stem(v.name).includes(stem(q)||'~')));
 const row=([id,v])=>{
  const b=(t,l,f,k)=>{const x=el('button',{type:'button',className:'st',textContent:t,onclick:f});x.setAttribute('aria-label',l);x.dataset.k=k+id;return x};
  const nm=el('button',{type:'button',className:'nm',onclick(){edit(id)}},el('b',{textContent:v.name}),el('span',{textContent:[v.place,v.at?'Stand '+day(v.at):''].filter(Boolean).join(', ')}));nm.dataset.k='n'+id;nm.setAttribute('aria-label',v.name+' ändern');
  const step=v.unit==='g'||v.unit==='ml'?100:v.unit==='kg'||v.unit==='l'?.5:1;
  const go=d=>()=>{const o=items.get(id);if(o)commit([[id,{...o,qty:Math.max(0,Math.round((o.qty+d)*1000)/1000),at:Date.now()}]],new Set(),false);$('undo').hidden=true};
  const mi=b('−','Weniger '+v.name,go(-step),'m');mi.disabled=!v.qty;
  return el('li',{},nm,el('div',{className:'amt'},v.qty?fmt(v.qty):'leer',el('span',{textContent:v.qty?uname(v.unit,v.qty):''})),mi,b('+','Mehr '+v.name,go(step),'a'))};
 const h=vis.filter(([,v])=>!buy(v)),z=vis.filter(([,v])=>buy(v));
 $('have').replaceChildren(...(h.length?h.map(row):[el('li',{textContent:q||place?'Kein Treffer.':'Alles steht zum Nachkaufen an.'})]));$('none').replaceChildren(...z.map(row));
 $('n1').textContent='('+h.length+')';$('n0').textContent='('+z.length+')';$('nonebox').hidden=!z.length;
 if(fo)[...document.querySelectorAll('[data-k]')].find(e=>e.dataset.k===fo)?.focus({preventScroll:true})}
$('q').oninput=draw;
$('copy').onclick=async()=>{const t=[...items.values()].filter(buy).map(v=>v.name).sort((a,b)=>a.localeCompare(b,'de')).join('\n');
 try{await navigator.clipboard.writeText(t);say('Einkaufsliste kopiert.')}catch{say('Kopieren ging nicht:\n'+t)}};
$('ex').append(...['Ich habe noch 3 Packungen Kichererbsen','2 Dosen Tomaten im Keller und kein Reis mehr','Eine Packung Kichererbsen aus dem Keller geholt','6 Eier gekauft','Klopapier ab 3 Rollen nachkaufen','Was muss ich nachkaufen?'].map(t=>el('button',{type:'button',textContent:t,onclick(){$('say').value=t;$('say').focus()}})));

let eid=null,was=null;
function edit(id){const v=was=items.get(id);eid=id;$('eName').value=v.name;$('eQty').value=fmt(v.qty);$('eUnit').value=v.unit;$('ePlace').value=v.place||'';
 $('eArt').options[0].textContent='Standard ('+fmt(stdOf(v))+')';$('eArt').value=v.min===undefined?'std':v.min===null?'nie':'eigen';
 $('eMin').value=fmt(minOf(v)??stdOf(v));art();$('dlg').showModal()}
const art=()=>{$('eMinBox').hidden=$('eArt').value!=='eigen'};
$('eArt').onchange=art;
const schritt=d=>()=>{const n=+$('eMin').value.trim().replace(',','.')||0,u=unitOf($('eUnit').value),s=u==='g'||u==='ml'?100:1;$('eMin').value=fmt(Math.max(0,n+d*s))};
$('eMinus').onclick=schritt(-1);$('ePlus').onclick=schritt(1);
$('ed').onsubmit=e=>{e.preventDefault();const q=+$('eQty').value.trim().replace(',','.'),n=$('eName').value.trim();
 if(!n)return $('eName').focus();if(!(q>=0)||!$('eQty').value.trim())return $('eQty').select();
 const mt=$('eMin').value.trim(),m=mt?+mt.replace(',','.'):NaN,a=$('eArt').value;if(a==='eigen'&&!(m>=0))return $('eMin').select();
 // Menge nicht angefasst: aktuellen Stand behalten, falls ein anderes Gerät inzwischen gezählt hat
 const keep=fmt(was.qty)===$('eQty').value.trim(),cur=items.get(eid)||was;
 const w={name:n,qty:keep?cur.qty:q,unit:unitOf($('eUnit').value),place:cap($('ePlace').value.trim()),at:Date.now()};
 if(a!=='std')w.min=a==='nie'?null:m;
 commit([[eid,w]],new Set(keep?[]:[eid]));say(n+' geändert',true);$('dlg').close()};
$('cancel').onclick=()=>$('dlg').close();
$('del').onclick=()=>{const n=was.name;commit([[eid,null]]);say(n+' gelöscht',true);$('dlg').close()};

/* ---------- Einrichtung ---------- */
const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let setup=false;
function view(){
 const s=!cfg||setup;$('setup').hidden=!s;$('hello').hidden=!!cfg;$('entry').hidden=s;document.querySelector('main').hidden=s;$('gear').hidden=s;
 $('ios').hidden=!(iOS&&!installed());$('zu').hidden=!cfg;$('syncbox').hidden=!linked();
 offer();if(!s)draw()}
const form=id=>{for(const x of['choose','gh','dx','fi'])$(x).hidden=x!==id;for(const x of document.querySelectorAll('#setup .err'))x.textContent=''};
$('pDx').hidden=!O.hasDropbox;$('pFi').hidden=!O.hasFile;
$('pLocal').onclick=()=>{if(linked())return loesen();cfg={mode:'local'};if(!save()){cfg=null;return}navigator.storage?.persist?.().catch(()=>{});setup=false;view()};
$('pGit').onclick=()=>{form('gh');$('repo').value=cfg?.repo||'';$('repo').focus()};
$('pFi').onclick=()=>form('fi');
for(const b of document.querySelectorAll('.back'))b.onclick=()=>form('choose');
$('zu').onclick=()=>{setup=false;view()};

/* Vorhandene Liste dieses Geräts mitnehmen; gleiche Einträge am gemeinsamen Ort behalten Vorrang */
async function verknuepfe(next,o,gleich,text){
 const old=cfg,{items:shared,ein:e}=await S.sync(o,items,gleich?pending:new Map([...items].map(([id])=>[id,{neu:true,d:0}])),ein);
 if(old!==cfg)return;
 cfg=next;items=shared;pending=new Map();nimmEin(e);save();navigator.storage?.persist?.().catch(()=>{});
 setup=false;form('choose');view();line(text)}
const versuch=async(btn,err,f)=>{btn.disabled=true;$(err).textContent='';try{await f()}catch(x){if(x?.name!=='AbortError')$(err).textContent=ERR[x?.code]||ERR.server}finally{btn.disabled=false}};

let publicOk='';
$('gh').onsubmit=e=>{e.preventDefault();versuch($('link'),'gherr',async()=>{
 const repo=$('repo').value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i,'').replace(/(\.git)?\/*$/,''),token=$('tok').value.trim();
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo)){$('gherr').textContent='Schreib das Repository als name/repository.';return}
 const next={mode:'github',repo,token},o=O.github(next);
 if(!await o.privat()&&publicOk!==repo){publicOk=repo;$('gherr').textContent='Dieses Repository ist öffentlich: Jeder kann deine Liste lesen. Stell es auf Private um. Willst du es trotzdem so, tippe noch einmal auf Verknüpfen.';return}
 await verknuepfe(next,o,cfg?.mode==='github'&&cfg.repo===repo,'Verknüpft mit '+repo+'.');$('tok').value=''})};

/* Der Prüfwert muss einen Neustart der App überstehen, während du bei Dropbox bist */
const VK='inventur:dropbox';
$('pDx').onclick=async()=>{form('dx');let v=null;try{v=localStorage.getItem(VK);if(!v)localStorage.setItem(VK,v=O.dbxVerifier())}catch{}
 if(v)$('dxgo').href=await O.dbxUrl(v);else $('dxerr').textContent='Der Browser lässt hier keinen Speicher zu.'};
$('dx').onsubmit=e=>{e.preventDefault();versuch($('dxlink'),'dxerr',async()=>{
 let refresh;try{refresh=await O.dbxLogin($('code').value.trim(),localStorage.getItem(VK)||'')}
 catch(x){if(x.code==='anmeldung'){$('dxerr').textContent='Dropbox nimmt den Code nicht an. Er gilt nur einmal und kurze Zeit. Hol dir über Schritt 1 einen neuen.';return}throw x}
 localStorage.removeItem(VK);$('code').value='';
 const next={mode:'dropbox',refresh};await verknuepfe(next,O.dropbox(next),cfg?.mode==='dropbox','Verknüpft mit Dropbox.')})};

const nimm=neu=>e=>versuch(e.currentTarget,'fierr',async()=>{
 const h=await O.waehle(neu);if(!await O.erlaube(h)){$('fierr').textContent='Ohne Erlaubnis kann die App die Datei nicht benutzen.';return}
 const next={mode:'datei',name:h.name};await verknuepfe(next,{...O.datei(next,h)},false,'Verknüpft mit '+h.name+'.');await O.merkeDatei(h)});
$('fNeu').onclick=nimm(true);$('fAuf').onclick=nimm(false);

const wo=()=>({local:'Die Liste liegt nur auf diesem Gerät.',github:'Abgleich über GitHub: '+cfg.repo+'. ',dropbox:'Abgleich über Dropbox: Apps, Inventur-Ordner, inventur.json. ',datei:'Abgleich über die Datei '+cfg.name+'. '})[cfg.mode];
$('gear').onclick=()=>{$('smode').textContent=wo()+(linked()?state:'');zeigStd();$('sNow').hidden=$('sOff').hidden=!linked();$('iosTip').hidden=!(iOS&&!installed());$('sd').showModal()};
/* Standard fürs Nachkaufen: wirkt sofort und gilt nach dem Abgleich auf allen Geräten */
const std=()=>ein?.nachkaufen??STANDARD;
const zeigStd=()=>{const n=std();$('stdN').textContent=n;$('stdM').disabled=n<=0;$('stdP').disabled=n>=99;
 $('stdT').textContent=(n===0?'Meldet Artikel erst, wenn nichts mehr da ist.':'Meldet Artikel, sobald nur noch '+n+' da '+(n===1?'ist':'sind')+'.')+' Zurzeit auf der Liste: '+[...items.values()].filter(buy).length+'.'};
const stelle=d=>()=>{nimmEin({nachkaufen:Math.min(99,Math.max(0,std()+d)),at:Math.max(Date.now(),(ein?.at||0)+1)});save();draw();zeigStd();later()};
$('stdM').onclick=stelle(-1);$('stdP').onclick=stelle(1);
$('sLink').onclick=()=>{$('sd').close();setup=true;form('choose');view()};
$('sNow').onclick=async()=>{$('sd').close();if(cfg.mode==='datei')await O.erlaube().catch(()=>{});line('Wird abgeglichen.');run()};
function loesen(){const c=cfg;if(c.mode==='dropbox')O.dropbox(c).abmelden();
 cfg={mode:'local'};pending=new Map();save();setup=false;view();say('Verknüpfung gelöst. Die Liste bleibt auf diesem Gerät und am bisherigen Ort.'+(c.mode==='github'?' Den Schlüssel kannst du bei GitHub löschen.':''))}
$('sOff').onclick=()=>{$('sd').close();loesen()};
$('sClose').onclick=()=>$('sd').close();
$('sExp').onclick=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0'),u=URL.createObjectURL(new Blob([S.pack(items,ein)],{type:'application/json'}));
 el('a',{href:u,download:d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_Inventur.json'}).click();setTimeout(()=>URL.revokeObjectURL(u),10000)};
$('sImp').onclick=()=>$('file').click();
$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;$('sd').close();
 try{const t=await f.text(),m=S.unpack(t);nimmEin(S.readEin(t));commit([...m],new Set(m.keys()));say(m.size+' Einträge eingelesen.',true)}catch{say('Diese Datei ist keine Inventur-Sicherung.')}};

/* ---------- Installation ---------- */
let prompt=null,no=false;
/* Mit Knopf, sobald der Browser es erlaubt. Sonst beim ersten Start eine Anleitung; fürs iPhone gibt es eine eigene. */
const mobil=/Android/.test(navigator.userAgent);
const offer=()=>{
 $('inst').hidden=no||installed()||!(prompt||(!cfg&&!iOS));$('install').hidden=!prompt;
 $('insttext').textContent=prompt?'Dann hast du ein eigenes Symbol, und die App läuft auch ohne Netz.'
  :mobil?'Tippe im Menü des Browsers (drei Punkte) auf „App installieren“ oder „Zum Startbildschirm hinzufügen“. Fehlt beides, wähle dort zuerst „In Chrome öffnen“.'
  :'Klicke in Chrome oder Edge auf das Installieren-Symbol rechts in der Adressleiste. In anderen Browsern fehlt es oft, dann öffne diese Seite in Chrome oder Edge.'};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;offer()});
addEventListener('appinstalled',()=>{prompt=null;no=true;offer()});
$('install').onclick=async()=>{const p=prompt;prompt=null;offer();await p?.prompt()};
$('later').onclick=()=>{no=true;offer()};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

/* ---------- Mikrofon ---------- */
const HINT='Nimm zum Sprechen das Mikrofon auf der Handy-Tastatur.',SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SR){let r=null,on=false;const setOn=b=>{on=b;$('mic').classList.toggle('on',b);$('mict').textContent=b?'Fertig':'Sprechen'};
 $('mic').hidden=false;
 $('mic').onclick=()=>{if(on)return r.stop();r=new SR();r.lang='de-DE';r.interimResults=true;$('say').value='';let ok=false,err='';
  r.onresult=e=>{$('say').value=[...e.results].map(x=>x[0].transcript).join(' ').replace(/\s+/g,' ').trim();ok=true};
  r.onerror=e=>{err=e.error;if(/not-allowed/.test(err))say('Das Mikrofon ist nicht freigegeben. '+HINT);else if(err==='network')say('Die Spracherkennung braucht hier Netz. Tippen geht auch ohne.');else if(err!=='aborted')say('Nichts gehört. Tippe noch einmal auf Sprechen.')};
  r.onend=()=>{setOn(false);if(ok&&!err)submit()};
  try{r.start();setOn(true);say('Ich höre zu.')}catch{say(HINT)}}}

load();view();if(linked()){line('Wird abgeglichen.');run()}
