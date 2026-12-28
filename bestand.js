// Wendet erkannte Anweisungen auf den Bestand an. Verändert die übergebene Liste nicht.
// sets = Einträge, deren Menge neu gesetzt wurde (statt dazu- oder abgezählt). Wichtig für den Abgleich.
import {DIM,stem,buy,fmt,amount} from './parser.js';
export function apply(items,acts,newId=()=>crypto.randomUUID()){
 const work=new Map([...items].map(([k,v])=>[k,{...v}])),ch=new Set(),out=[],sets=new Set();
 for(const a of acts){
  const s=stem(a.name);let all=[...work].filter(([,v])=>v&&stem(v.name)===s),hit;
  if(!all.length&&a.op!=='set'&&a.op!=='add'){
   const ws=(a.base||a.name).split(/\s+/).map(stem);
   all=[...work].filter(([,v])=>{const vw=v?v.name.split(/\s+/).map(stem):[];return v&&ws.every(x=>vw.includes(x))});
   if(all.length>1){out.push('Welche Sorte? '+all.map(([,v])=>v.name+' ('+amount(v)+')').join(', '));continue}}
  if(!all.length&&(a.op==='set'||a.op==='add')){
   const so=[...work].filter(([,v])=>v&&/ Typ \d+$/.test(v.name)&&stem(v.name.replace(/ Typ \d+$/,''))===s);
   if(so.length){out.push('Welche Sorte '+a.name+'? Nenn bitte die Typnummer dazu.');continue}}
  if(a.op==='min'){
   if(!all.length){out.push(a.name+' steht nicht in der Liste.');continue}
   for(const [id,v] of all){v.min=a.qty;ch.add(id);out.push(v.name+': '+(a.qty===null?'wird nicht mehr zum Nachkaufen gemeldet':'nachkaufen, sobald nur noch '+fmt(a.qty)+' da '+(a.qty===1?'ist':'sind')))}continue}
  if(a.op==='zero'||a.op==='delete'){
   hit=a.unit?all.filter(([,v])=>v.unit===a.unit):all;
   if(!hit.length){
    if(a.op==='delete'){out.push(a.name+' steht nicht in der Liste.');continue}
    const id=newId();work.set(id,{name:a.name,qty:0,unit:a.unit||'',place:a.place,at:Date.now()});ch.add(id);sets.add(id);out.push(a.name+': nichts mehr da');continue}
   for(const [id,v] of hit){ch.add(id);if(a.op==='delete'){work.set(id,null);out.push(v.name+' gelöscht')}else{out.push(v.name+': nichts mehr da'+(v.qty?' (vorher '+amount(v)+')':''));v.qty=0;v.at=Date.now();sets.add(id)}}
   continue}
  if(a.unit!==undefined&&a.unit!==''){
   const d=DIM[a.unit]?.[0];
   hit=all.filter(([,v])=>v.unit===a.unit);if(!hit.length)hit=all.filter(([,v])=>d&&DIM[v.unit]?.[0]===d);
   if(!hit.length)hit=all.filter(([,v])=>!v.unit&&(!v.qty||a.op==='set'));
  }else{hit=all.length>1?all.filter(([,v])=>!v.unit):all;
   if(all.length>1&&!hit.length){out.push(a.name+' gibt es mehrfach ('+all.map(([,v])=>amount(v)).join(', ')+'). Nenn bitte die Einheit dazu.');continue}}
  if(!hit.length){
   if(a.op==='sub'){out.push(a.name+(all.length?' ist in einer anderen Einheit eingetragen ('+all.map(([,v])=>amount(v)).join(', ')+')':' steht nicht in der Liste')+'. Nichts geändert.');continue}
   const id=newId(),v={name:a.name,qty:a.qty,unit:a.unit||'',place:a.place,at:Date.now()};work.set(id,v);ch.add(id);if(a.op==='set')sets.add(id);out.push(v.name+': '+amount(v)+' (neu)');continue}
  const [id,v]=hit[0],old=amount(v);let q=a.qty;
  if(a.op==='set'||!v.unit){if(a.unit)v.unit=a.unit}
  else if(a.unit&&a.unit!==v.unit)q=q*DIM[a.unit][1]/DIM[v.unit][1];
  let note='';
  if(a.op==='set'){v.qty=q;sets.add(id)}else if(a.op==='add')v.qty+=q;else{if(q>v.qty)note=', mehr abgezogen als da war';v.qty=Math.max(0,v.qty-q)}
  v.qty=Math.round(v.qty*1000)/1000;if(a.place)v.place=a.place;v.at=Date.now();ch.add(id);
  out.push(v.name+': '+amount(v)+' (vorher '+old+note+')'+(buy(v)?'. Nachkaufen.':''))}
 return{changes:[...ch].map(id=>[id,work.get(id)]),out,sets}}
