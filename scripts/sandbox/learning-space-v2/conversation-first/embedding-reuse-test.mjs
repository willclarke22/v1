import assert from 'node:assert/strict';
import {reuse981} from './embedding-reuse.mjs';
import {vectorPlan65,rank65} from './journeys.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
let now=0;
const calls=[],opts={transport:()=>{}};
const raw=async (texts,o)=>{
 calls.push(texts);
 if(texts.includes('timeout'))throw Error('Timeout');
 return texts.map(t=>t==='bad'?[1]:Array.from({length:384},(_,i)=>i===t.length%384?1:0))
};
const embed=reuse981(raw,'MiniLM',{limit:3,ttl:10,clock:()=>now});
const stats={};
const a=await embed(['a','bb','a'],opts,stats);
a[0][1]=42;
assert.equal(a[2][1],1);
const b=await embed(['bb','ccc','a'],opts,stats);
assert.equal(b[2][1],1);assert.equal(b[0][2],1);
assert.deepEqual(calls,[['a','bb'],['ccc']]);
assert.equal(stats.reused,2);assert.equal(stats.duplicates,1);
await embed(['A']);await embed(['bb']);assert.deepEqual(calls.at(-1),['bb']);
now=11;await embed(['A']);assert.deepEqual(calls.at(-1),['A']);
await assert.rejects(embed(['good','bad']));await embed(['good']);assert.deepEqual(calls.at(-1),['good']);
await assert.rejects(embed(['timeout']));await assert.rejects(embed(['timeout']));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway981-'));
try{
 const input={required:new Set(),mode:'auto',text:'rolling wheels',items:[{id:'saved',question:'rolling wheels',answer:'circles'}],topic:'one',title:'Wheels',active:[]};
 await embed([input.text]);calls.length=0;
 const warm=await vectorPlan65(input,dir,embed,'model');
 assert(warm.vectors.has('query'));assert(!calls.flat().includes(input.text));
 assert(warm.stats.reuse981.reused>0);
 const cold=await vectorPlan65(input,path.join(dir,'cold'),raw,'model');
 assert.deepEqual(warm.vectors,cold.vectors);
 const selected=plan=>{const {rows,picks}=rank65(input,plan);return {rows,picks}};assert.deepEqual(selected(warm),selected(cold));
 const n=calls.length;
 await vectorPlan65({...input,mode:'off'},dir,embed,'model');
 assert.equal(calls.length,n)
}finally{fs.rmSync(dir,{recursive:true,force:true})}
console.log('PASS 635981 exact reuse, order, expiry, eviction, invalid batches, retry, memory parity and disabled retrieval')
