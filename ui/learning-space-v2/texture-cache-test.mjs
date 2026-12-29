import assert from 'node:assert/strict';
import {evictions101,jpeg101} from './texture-cache.mjs';
import {planContinuity,textureBytes,budgetFor} from './artwork-budget.mjs';
const rows=Array.from({length:200},(_,i)=>({key:String(i),size:2,at:i}));
assert.equal(evictions101(rows,10).length,195);
const items=rows.map(({key})=>({topicId:key,artworkId:key,widths:[256,512,1024,2048,4096],pixels:900,selected:key==='0',visible:key==='1'}));
for(const q of ['battery','balanced','original']){
 const p=planContinuity(items,q,4096);
 assert.equal(p.base.size,26);assert(p.detail.get('0').width>=1024);
 const unique=new Map([...p.base.values(),...p.detail.values()].map(x=>[x.key,textureBytes(x.width)]));
 assert([...unique.values()].reduce((s,n)=>s+n,0)<=budgetFor(q))
}
const c=new AbortController();let calls=0;
assert.equal(await jpeg101(undefined,c.signal,()=>++calls),1);
c.abort();await assert.rejects(jpeg101(undefined,c.signal,()=>++calls));assert.equal(calls,1);
console.log('PASS 635101 GPU budget, viewport priority, disk bounds, cache bypass and cancellation')
