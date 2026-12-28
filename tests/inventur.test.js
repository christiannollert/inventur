import test from 'node:test';import assert from 'node:assert/strict';
import {parse,buy,setStandard} from '../parser.js';import {apply} from '../bestand.js';import {merge,join,pack,unpack,sync,readEin,cleanEin} from '../sync.js';
const run=(...ss)=>{let m=new Map(),n=0;for(const s of ss){const r=apply(m,parse(s).acts,()=>'i'+n++);for(const [k,v] of r.changes)v?m.set(k,v):m.delete(k)}return m};
const get=(m,n)=>[...m.values()].find(v=>v.name===n);
test('setzen, zählen, abziehen',()=>{const m=run('Ich habe jetzt noch 3 Packungen Kichererbsen.','eine Packung Kichererbsen aus dem Keller geholt','2 Pakete Kichererbsen gekauft');assert.equal(get(m,'Kichererbsen').qty,4)});
test('mehrere Sachen und Ort',()=>{const m=run('2 Dosen Tomaten im Keller und kein Reis mehr');assert.equal(get(m,'Tomaten').place,'Keller');assert.equal(get(m,'Reis').qty,0)});
test('Kilo und Gramm',()=>assert.equal(get(run('1,5 kg Mehl','500g Mehl verbraucht'),'Mehl').qty,1));
test('Mehltypen bleiben getrennt',()=>{const m=run('5 Kilo Weizenmehl Typ 405','2 Kilo 550er Mehl gekauft','ein Kilo 405er Mehl verbraucht');assert.equal(get(m,'Weizenmehl Typ 405').qty,4);assert.equal(get(m,'Weizenmehl Typ 550').qty,2)});
test('Nachkaufen ab letzter Packung, Klopapier ab zwei',()=>{assert.ok(buy({name:'Nudeln',qty:1,unit:'Packung'}));assert.ok(!buy({name:'Nudeln',qty:2,unit:'Packung'}));assert.ok(buy({name:'Klopapier',qty:2,unit:'Rolle'}));assert.ok(!buy({name:'Marmelade',qty:0,unit:'Glas',min:null}))});
test('Unklares wird nicht geraten',()=>{for(const s of ['ein paar Nudeln','3 Packungen Nudeln und Reis','hallo'])assert.equal(parse(s),null)});
const it=(q,x={})=>({name:'Reis',qty:q,unit:'Packung',place:'',at:1,...x});
test('zwei Geräte nehmen je eins: beide zählen',()=>assert.equal(merge(new Map([['a',it(2)]]),new Map([['a',it(2)]]),new Map([['a',{d:-1}]])).get('a').qty,1));
test('gesetzte Menge gilt',()=>assert.equal(merge(new Map([['a',it(2)]]),new Map([['a',it(7)]]),new Map([['a',{set:true}]])).get('a').qty,7));
test('Zählen hier, Umbenennen dort: beides bleibt',()=>{const r=merge(new Map([['a',it(3,{name:'Basmati'})]]),new Map([['a',it(2)]]),new Map([['a',{d:-1}]])).get('a');assert.equal(r.name,'Basmati');assert.equal(r.qty,2)});
test('doppelt neu angelegt wird vereint',()=>{const r=merge(new Map([['x',it(2)]]),new Map([['y',it(3)]]),new Map([['y',{neu:true,d:3,fields:true}]]));assert.equal(r.size,1);assert.equal(r.get('x').qty,5)});
test('Änderungen verketten',()=>{assert.deepEqual(join({d:-1},{d:-1}),{d:-2});assert.deepEqual(join({set:true},{d:-1}),{set:true});assert.deepEqual(join({d:1},{del:true}),{del:true})});
test('Sicherung hin und zurück, nie = null',()=>{const m=new Map([['a',it(1,{min:null})]]);assert.deepEqual(unpack(pack(m)),m);assert.throws(()=>unpack('{}'))});

test('Standard gilt für alle ohne eigenen Wert',()=>{try{
 setStandard(3);assert.ok(buy(it(3)));assert.ok(!buy(it(4)));assert.ok(buy(it(3,{unit:''})));
 assert.ok(!buy(it(3,{min:1})));assert.ok(!buy(it(0,{min:null})));assert.ok(!buy(it(3,{unit:'g'})));
 setStandard(0);assert.ok(!buy(it(1)));assert.ok(buy(it(0)))}finally{setStandard(1)}});
const ablage=text=>({text,n:0,async read(){return{rev:this.n,text:this.text}},async write(t,r){if(r!==this.n)throw{code:'konflikt'};this.text=t;this.n++}});
const leer=new Map(),liste=new Map([['a',it(2)]]);
test('Standard: neuere Einstellung gewinnt, auch ohne geänderte Artikel',async()=>{
 const o=ablage(pack(liste,{nachkaufen:1,at:10}));
 assert.equal((await sync(o,liste,leer,{nachkaufen:3,at:20})).ein.nachkaufen,3);assert.equal(readEin(o.text).nachkaufen,3);assert.equal(unpack(o.text).size,1);
 assert.equal((await sync(o,liste,leer,{nachkaufen:0,at:5})).ein.nachkaufen,3);assert.equal(o.n,1)});
test('Standard: Artikel ändern lässt ihn stehen, alte Dateien bleiben lesbar',async()=>{
 const o=ablage(pack(liste,{nachkaufen:2,at:10}));await sync(o,new Map([['a',it(1)]]),new Map([['a',{d:-1}]]));
 assert.equal(readEin(o.text).nachkaufen,2);assert.equal(unpack(o.text).get('a').qty,1);
 const alt=ablage(pack(liste)),r=await sync(alt,liste,leer);assert.equal(r.ein,null);assert.equal(alt.n,0);
 assert.equal(cleanEin({nachkaufen:-1,at:1}),null)});
