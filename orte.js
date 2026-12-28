// Speicherorte für den Abgleich. Jeder Ort kann nur lesen und schreiben, zusammengeführt wird in sync.js.
import {DROPBOX_KEY} from './config.js';
const FILE='inventur.json';
const web=async(u,o)=>{try{return await fetch(u,{...o,cache:'no-store'})}catch{throw{code:'offline'}}};

/* ---------- GitHub ---------- */
const enc=s=>{let b='';for(const x of new TextEncoder().encode(s))b+=String.fromCharCode(x);return btoa(b)};
const dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
export function github(cfg){
 const call=async(path,opt={})=>{
  const r=await web('https://api.github.com/repos/'+cfg.repo+path,{...opt,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+cfg.token}});
  if(r.ok)return r.json();
  throw{code:r.status===401?'token':r.status===404?'fehlt':r.status===409||r.status===422?'konflikt':r.status===403||r.status===429?'rechte':'server'}};
 return{
  privat:async()=>(await call('')).private===true,
  async read(){
   try{const j=await call('/contents/'+FILE);
    // Dateien über 1 MB liefert GitHub hier ohne Inhalt: dann nie überschreiben
    if(j.encoding!=='base64'||!j.content)throw{code:'format'};
    return{rev:j.sha,text:dec(j.content)}}
   catch(e){if(e.code!=='fehlt')throw e;await call('');return{rev:null,text:null}}},
  write:(text,rev)=>call('/contents/'+FILE,{method:'PUT',body:JSON.stringify({message:'Inventur aktualisiert',content:enc(text),...(rev?{sha:rev}:{})})})}}

/* ---------- Dropbox (OAuth mit PKCE, ohne Geheimnis und ohne eigenen Server) ---------- */
export const hasDropbox=!!DROPBOX_KEY;
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const dbxVerifier=()=>b64u(crypto.getRandomValues(new Uint8Array(48)));
export const dbxUrl=async v=>'https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:DROPBOX_KEY,response_type:'code',token_access_type:'offline',code_challenge_method:'S256',code_challenge:b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))});
const dbxToken=async p=>{const r=await web('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:DROPBOX_KEY,...p})});
 if(r.ok)return r.json();throw{code:r.status===400||r.status===401?'anmeldung':r.status===429?'rechte':'server'}};
export async function dbxLogin(code,verifier){const j=await dbxToken({grant_type:'authorization_code',code,code_verifier:verifier});if(!j.refresh_token)throw{code:'anmeldung'};return j.refresh_token}
let access=null; // kurzlebiger Schlüssel, nur im Arbeitsspeicher
export function dropbox(cfg){
 const auth=async neu=>{if(neu||!access||access.fuer!==cfg.refresh||Date.now()>access.bis){const j=await dbxToken({grant_type:'refresh_token',refresh_token:cfg.refresh});access={fuer:cfg.refresh,t:j.access_token,bis:Date.now()+(j.expires_in-120)*1000}}return access.t};
 const call=async(path,arg,body)=>{
  for(let n=0;;n++){
   const r=await web('https://content.dropboxapi.com/2/files/'+path,{method:'POST',body,headers:{Authorization:'Bearer '+await auth(n>0),'Dropbox-API-Arg':JSON.stringify(arg),...(body!==undefined?{'Content-Type':'application/octet-stream'}:{})}});
   if(r.ok)return r;if(r.status===401&&!n)continue;
   if(r.status===409){const t=await r.text();throw{code:/not_found/.test(t)?'leer':/conflict/.test(t)?'konflikt':/insufficient_space/.test(t)?'voll':'server'}}
   throw{code:r.status===401?'anmeldung':r.status===403?'anmeldung':r.status===429?'konflikt':'server'}}};
 return{
  async read(){
   try{const r=await call('download',{path:'/'+FILE}),rev=JSON.parse(r.headers.get('dropbox-api-result')||'null')?.rev;
    if(!rev)throw{code:'server'};return{rev,text:await r.text()}}
   catch(e){if(e.code==='leer')return{rev:null,text:null};throw e}},
  write:(text,rev)=>call('upload',{path:'/'+FILE,mode:rev?{'.tag':'update',update:rev}:'add',autorename:false,mute:true},text),
  async abmelden(){try{await web('https://api.dropboxapi.com/2/auth/token/revoke',{method:'POST',headers:{Authorization:'Bearer '+await auth()}})}catch{}access=null}}}

/* ---------- Datei nach Wahl, z. B. im Ordner von OneDrive, Dropbox oder Nextcloud ---------- */
export const hasFile='showSaveFilePicker'in globalThis&&'showOpenFilePicker'in globalThis;
const idb=(mode,f)=>new Promise((ok,no)=>{const o=indexedDB.open('inventur',1);o.onupgradeneeded=()=>o.result.createObjectStore('h');o.onerror=()=>no(o.error);
 o.onsuccess=()=>{const t=o.result.transaction('h',mode),q=f(t.objectStore('h'));t.oncomplete=()=>{o.result.close();ok(q.result)};t.onerror=()=>no(t.error)}});
export const merkeDatei=h=>idb('readwrite',s=>s.put(h,'datei'));
const geholt=()=>idb('readonly',s=>s.get('datei'));
const TYP=[{description:'Inventur-Liste',accept:{'application/json':['.json']}}];
export const waehle=neu=>neu?showSaveFilePicker({suggestedName:FILE,types:TYP}):showOpenFilePicker({types:TYP}).then(a=>a[0]);
/** Nur aus einem Tipp heraus aufrufen: fragt den Browser nach der Erlaubnis für die Datei. */
export async function erlaube(h){h??=await geholt();return!!h&&await h.requestPermission({mode:'readwrite'})==='granted'}
export function datei(cfg,h){
 const get=async()=>{h??=await geholt();if(!h)throw{code:'weg'};if(await h.queryPermission({mode:'readwrite'})!=='granted')throw{code:'erlaubnis'};return h};
 const lies=async()=>{const x=await get();try{return await x.getFile()}catch(e){throw{code:e?.name==='NotAllowedError'?'erlaubnis':'weg'}}};
 return{
  async read(){const f=await lies(),text=await f.text().catch(()=>{throw{code:'weg'}});return{rev:f.lastModified+':'+f.size,text:text.trim()?text:null}},
  async write(text,rev){const f=await lies();if(f.lastModified+':'+f.size!==rev)throw{code:'konflikt'};
   try{const w=await h.createWritable();await w.write(text);await w.close()}catch(e){throw{code:e?.name==='NotAllowedError'?'erlaubnis':'weg'}}}}}

export const ort=cfg=>({github,dropbox,datei})[cfg.mode](cfg);
