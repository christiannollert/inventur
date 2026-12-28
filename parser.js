// Versteht deutsche Sätze wie "noch 3 Packungen Kichererbsen". Läuft komplett auf dem Gerät.
/* ---------- Sprache verstehen ---------- */
export const UNITS={Packung:['Packungen','packung','packungen','pack','packen','packs','paket','pakete','päckchen','pck','pkg'],Dose:['Dosen','dose','dosen','büchse','büchsen'],Glas:['Gläser','glas','gläser'],Flasche:['Flaschen','flasche','flaschen'],Beutel:['Beutel','beutel'],'Tüte':['Tüten','tüte','tüten'],Kiste:['Kisten','kiste','kisten'],Kasten:['Kästen','kasten','kästen'],Karton:['Kartons','karton','kartons'],Becher:['Becher','becher'],Tube:['Tuben','tube','tuben'],Rolle:['Rollen','rolle','rollen'],Tafel:['Tafeln','tafel','tafeln'],Bund:['Bund','bund'],Netz:['Netze','netz','netze'],Sack:['Säcke','sack','säcke'],Eimer:['Eimer','eimer'],Scheibe:['Scheiben','scheibe','scheiben'],Riegel:['Riegel','riegel'],Kanister:['Kanister','kanister'],g:['g','g','gramm'],kg:['kg','kg','kilo','kilos','kilogramm'],ml:['ml','ml','milliliter'],l:['l','l','liter'],'':['','stück','stücke','stk','mal']};
const U={};for(const k in UNITS)for(const w of UNITS[k].slice(1))U[w]=k;
export const unitOf=s=>{s=String(s||'').trim();const k=s.toLowerCase().replace(/\.$/,'');return k in U?U[k]:s};
export const DIM={g:['m',1],kg:['m',1000],ml:['v',1],l:['v',1000]};
const NUM={ein:1,eine:1,einen:1,einer:1,eins:1,zwei:2,zwo:2,drei:3,vier:4,fünf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,elf:11,zwölf:12,dreizehn:13,vierzehn:14,fünfzehn:15,sechzehn:16,siebzehn:17,achtzehn:18,neunzehn:19,zwanzig:20,dreißig:30,vierzig:40,fünfzig:50,hundert:100,halbe:.5,halber:.5,halbes:.5,halben:.5,anderthalb:1.5,eineinhalb:1.5,zweieinhalb:2.5,dreieinhalb:3.5};
const ADD=/^(gekauft|eingekauft|nachgekauft|geholt|besorgt|dazu|dazugekommen|hinzu|hinzugekommen|bekommen|mitgebracht|plus)$/,SUB=/^(verbraucht|aufgebraucht|gegessen|aufgegessen|getrunken|ausgetrunken|benutzt|weggeworfen|entnommen|rausgenommen|genommen|verkocht|verschenkt|weniger|minus|weg|mitgenommen|hochgenommen|hochgeholt|herausgenommen|raufgeholt|raufgenommen|nehme|entnehme)$/;
const FILL=new Set('ich habe hab haben hat wir jetzt noch nur aktuell gerade da hier sind ist es gibt also ja bitte zuhause hause zu übrig vorrätig von vom den die das der dem mehr mir heute davon insgesamt wieder auch hätte ok okay so dann und raus hoch rauf mit gleich'.split(' '));
const DOUBT=/^(oder|außer|ausser|glaube|paar|fast|pro|je|à|dass|nicht|einige|viele|etwas|ist|sind|habe|hab|aber|statt|wenn|bis|noch|mehr|jeweils|angebrochen|angebrochene)$/;
const num=t=>/^\d+([.,]\d+)?$/.test(t)?+t.replace(',','.'):t==='½'?.5:NUM[t];
const trim=a=>{a=a.slice();while(a.length&&FILL.has(a[0].toLowerCase()))a.shift();while(a.length&&FILL.has(a[a.length-1].toLowerCase()))a.pop();return a};
export const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
export const stem=s=>{s=s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9]/g,'');return /^eiern?$/.test(s)?'ei':s.replace(/^(.{3,}?)(en|er|e|n|s)$/,'$1')};
const PLACE=/(?:^|\s)(?:im|in der|in dem|auf dem|in den|in die|unter der|unter dem)\s+((?:\S*(?:keller|küche|schrank|regal|kammer|garage|truhe|fach|speicher|dachboden|bad|badezimmer|flur|schublade|garten|laube|balkon|büro|kühler))(?=\s|$))/i;

const OUT=new RegExp(PLACE.source.replace('im|in der|in dem|auf dem|in den|in die|unter der|unter dem','aus dem|aus der|vom|von der'),'i');
/* Nachkaufen ab: eigener Wert (null = nie), sonst der Standard aus den Einstellungen.
   Gramm und Milliliter erst bei 0, denn "ab 2" meint Packungen. Klopapier eins früher. */
export const STANDARD=1;
let standard=STANDARD;
export const setStandard=n=>{standard=n};
export const stdOf=v=>v.unit==='g'||v.unit==='ml'?0:/^(klopapi|toilettenpapi)/.test(stem(v.name))?standard+1:standard;
export const minOf=v=>v.min===undefined?stdOf(v):v.min;
export const buy=v=>{const m=minOf(v);return m!==null&&v.qty<=m};

/* Mehl: "550er Mehl", "Weizenmehl 550", "Typ 550" werden zu "Weizenmehl Typ#550", damit die Nummer nicht als Menge zählt */
const flour=(art,n)=>{art=(art||'').toLowerCase();return(art?cap(art)+'mehl':/^(405|550|812|1600)$/.test(n)?'Weizenmehl':'Mehl')+' Typ#'+n};
const TYPES='(405|550|630|812|997|1050|1150|1370|1600|1740)';
const mehl=t=>t.replace(new RegExp('(?:(?:type?)\\s+)?'+TYPES+'(?:er|-er)?[\\s-]+(weizen|dinkel|roggen)?mehl(?![a-zäöü])','gi'),(m,n,a)=>flour(a,n))
 .replace(new RegExp('(weizen|dinkel|roggen)?mehl,?\\s+(?:type?\\s+)?'+TYPES+'(?:er)?(?!\\d)','gi'),(m,a,n)=>flour(a,n))
 .replace(new RegExp('(^|\\s)(?:type?\\s+)?'+TYPES+'er(?=[\\s,.?]|$)','gi'),(m,b,n)=>b+flour('',n));

/* liefert {acts}, {ask:[Wörter]} oder null, wenn die Regeln nicht reichen */
export function parse(text){
 let t=mehl(text.trim()).replace(/(\d)\s*(kg|g|ml|l)(?=[\s,.;]|$)/gi,'$1 $2').replace(/[!„“"]/g,'');
 if(/^was\s.*(nachkaufen|einkaufen|kaufen|fehlt|besorgen|alle|leer)/i.test(t)||/^einkaufs(liste|zettel)\W*$/i.test(t))return{buy:1};
 const isQ=/\?\s*$/.test(t);t=t.replace(/[?.\s]+$/,'');if(!t)return null;
 const m=t.match(/^(?:habe? ich|haben wir|gibt es|ist|sind|wie ?viele?|wo ist|wo sind)\s+(.*)$/i);
 if(isQ||(m&&!/\d/.test(t)&&!t.toLowerCase().split(/\s+/).some(w=>w in NUM))){
  if(!m)return null;
  const w=trim(m[1].split(/\s+/)).filter(x=>!(x.toLowerCase() in U)&&!FILL.has(x.toLowerCase()));
  return w.length&&w.length<3?{ask:w.join(' ').replace(/#/g,' ').split(' ')}:null}
 const mn=t.match(/^(?:bitte\s+)?(?:bei\s+)?(.+?)\s+(?:erst\s+)?(?:(nie|nicht)\s+(?:mehr\s+)?nachkaufen|(?:nachkaufen\s+)?(?:ab|bei|wenn nur noch)\s+(\S+)(?:\s+\S+)?(?:\s+nachkaufen)?)$/i);
 if(mn&&/nachkaufen/i.test(t)){const q=mn[2]?null:num(mn[3].toLowerCase()),w=trim(mn[1].split(/\s+/));return q===undefined||!w.length||w.length>4?null:{acts:[{op:'min',name:cap(w.join(' ')).replace(/#/g,' '),qty:q}]}}
 const segs=t.split(/;|\n|,(?!\d)|\.\s+|\s+und\s+|\s+aber\s+/i).map(s=>s.trim()).filter(Boolean),P=[];
 for(let s of segs){
  const a={place:''},om=s.match(OUT);if(om){s=s.replace(om[0],' ').replace(/(^|\s)\S*(geholt|genommen)(?=\s|$)/i,' ');a.verb='sub'}const pm=s.match(PLACE);if(pm){a.place=cap(pm[1]);s=s.replace(pm[0],' ')}
  let w=s.replace(/:/g,' ').split(/\s+/).filter(Boolean);
  const low=()=>w.map(x=>x.toLowerCase());
  if(/^(lösche|lösch|entferne|streiche)$/.test(low()[0])||/^(löschen|entfernen|streichen)$/.test(low().at(-1))){a.op='delete';w=w.filter(x=>!/^(lösch|entfern|streich)/i.test(x))}
  else{
   w=w.filter(x=>{const l=x.toLowerCase();if(ADD.test(l)){a.verb='add';return false}if(SUB.test(l)){a.verb='sub';return false}if(l==='noch')a.noch=1;return true});
   if(!a.verb&&a.noch)a.verb='set';
   const k=w.findIndex(x=>/^kein(e|en|er|es)?$/i.test(x));
   if(k>=0){a.op='zero';w.splice(k,1)}
   else if(/^(leer|alle|aus|ausgegangen)$/.test(low().at(-1))||/^alle$/.test(trim(w)[0]?.toLowerCase())){a.op='zero';w=w.filter(x=>!/^(leer|alle|aus|ausgegangen)$/i.test(x))}
  }
  w=trim(w);
  const ix=w.map((x,i)=>num(x.toLowerCase())!==undefined?i:-1).filter(i=>i>=0);
  if(ix.length){
   let i=ix[0],q=num(w[i].toLowerCase()),n=1;
   if(ix.length===2&&ix[1]===i+1&&num(w[i+1].toLowerCase())===.5){q=q===1?.5:q*.5;n=2}else if(ix.length>1)return null;
   if(/^dutzend$/i.test(w[i+n]||'')){q*=12;n++}
   const pre=trim(w.slice(0,i));let post=w.slice(i+n);
   if(/^(kleine|große|kleiner|großer|kleines|großes|kleinen|großen)$/i.test(post[0]||'')&&(post[1]||'').toLowerCase() in U){a.size=post[0].toLowerCase()+' '+post[1];post.shift()}
   if(post[0]&&post[0].toLowerCase() in U){a.unit=U[post[0].toLowerCase()];post.shift()}
   post=trim(post);if(pre.length&&post.length)return null;
   a.qty=q;w=pre.length?pre:post;
   if(a.op==='zero')return null;
  }else if(w.length>1&&w[0].toLowerCase() in U&&a.op==='zero'){a.unit=U[w[0].toLowerCase()];w=trim(w.slice(1))}
  if(!w.length){if(a.op||a.qty!==undefined||segs.length===1)return null;continue}
  if(w.length>4||w.some(x=>DOUBT.test(x.toLowerCase())))return null;
  a.base=cap(w.join(' ')).replace(/#/g,' ');a.name=a.base;
  if(a.size){const [z,u]=a.size.split(' '),k=U[u.toLowerCase()];a.name+=' ('+(/^kl/.test(z)?'klein':'groß')+(k?', '+k:'')+')'}P.push(a)}
 for(let i=0;i<P.length;i++){const a=P[i];if(a.op)continue;
  if(a.qty===undefined){if(a.verb==='sub'&&/(aufgebraucht|weg|aufgegessen|ausgetrunken)/i.test(t))a.op='zero';else if(i&&P[i-1].op==='zero'&&!a.verb)a.op='zero';else return null;continue}
  a.op=a.verb||P.slice(i+1).find(x=>x.verb)?.verb||P.slice(0,i).reverse().find(x=>x.verb)?.verb||'set'}
 return P.length?{acts:P}:null}

export const fmt=n=>String(Math.round(n*100)/100).replace('.',',');
export const uname=(u,q)=>u in UNITS&&q>1?UNITS[u][0]:u;
export const amount=o=>o.qty?(fmt(o.qty)+' '+uname(o.unit,o.qty)).trim():'nichts mehr da';
