import assert from 'node:assert/strict';
import {fill102} from './topic-art.mjs';
import {surface102} from '../../public/myway-sphere-lab/topic-surface-635102.mjs';
import {local102} from './texture-cache.mjs';
const items=['Magnetic field','BTSP','Black hole','Sine and cosine','Larynx','Pistons','Probability','Spanish','Cash flow','Plate tectonics','Induction circuit','Spanish','Calculus','Random events'].map((title,i)=>({id:'cf-'+i,title,description:'private question'}));
const prior=Object.fromEntries(items.slice(0,10).map(t=>[t.id,{id:'published-'+t.id}]));
const art=fill102(items,prior);
assert.equal(Object.keys(art).length,14);
assert.equal(Object.values(art).filter(x=>x.kind==='local102').length,4);
for(const t of items.slice(0,10))assert.equal(art[t.id],prior[t.id]);
assert.equal(Object.keys(prior).length,10);
assert.deepEqual(fill102([...items].reverse(),prior),art);
const generated=Object.values(fill102(items,{}));
assert.equal(new Set(generated.map(x=>x.name)).size,10);
assert.equal(new Set(generated.map(x=>x.id)).size,14);
assert(!JSON.stringify(generated).includes('private question'));
for(const {id} of generated.slice(0,10)){
 const data=surface102(id,256);assert.equal(data.length,256*128*4);
 assert(new Set(data).size>80);
 assert.deepEqual(data,surface102(id,256))
}
assert.throws(()=>surface102('unknown',256));assert.throws(()=>surface102(generated[0].id,8192));
const ctrl=new AbortController();ctrl.abort();
await assert.rejects(local102('cancel',ctrl.signal,()=>assert.fail('unexpected render')));
console.log('PASS 635102 10 original designs preserved, 4 missing filled, 10 surface families, stable identity, privacy, cancellation')
