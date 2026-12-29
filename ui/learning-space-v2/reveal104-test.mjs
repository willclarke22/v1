import assert from 'node:assert/strict';
import {visible104,generation104,route104,reveal104} from './reveal104.mjs';
import {fill102} from './topic-art.mjs';
const id='run',route={topic:'',title:'Provisional'},receipt={id,route},start=route104(id,route);
assert.equal(start.topic,'cf-run');
assert.equal(route104(id,{...route,topic:'linked'}).topic,'linked');
assert.equal(generation104(start,null,null),start);
assert.equal(generation104(null,id,null,receipt).topic,start.topic);
assert.equal(generation104(null,id,{id:'old',topic:'wrong'},receipt).topic,start.topic);
const r={id,topic:start.topic,phase:'painting',title:'Sine and cosine',question:'Why pi?'};
const live=generation104(null,id,r);
assert.equal(live.topic,start.topic);
const design=t=>fill102([{...t,id:t.topic}],{})[t.topic].id;
assert.equal(design(live),design({...r,description:r.question}));
for(const phase of ['failed','clarify','saved']){
 assert.equal(generation104(null,null,{...r,phase},receipt),null);
 assert.equal(generation104(null,id,{...r,phase},receipt),null)
}
assert.equal(reveal104('teacher',10000),0);
let p=0;
for(let i=0;i<600000;i+=300){const n=reveal104('painting',i);assert(n>=p&&n<1);p=n}
assert.equal(reveal104(undefined,0),1);
console.log('PASS 635104 route identity, existing sphere, stale status, saved artwork parity, bounded reveal, failure and clarification')

assert.equal(visible104(start,[]),null);
assert.equal(visible104(generation104(null,id,null,receipt),[]),null);
assert.equal(visible104({...live,phase:'teacher'},[]),null);
assert.equal(visible104({...live,title:'Untitled topic'},[]),null);
assert.equal(visible104({...live,title:''},[]),null);
assert.equal(visible104(live,[]),live);
assert.equal(visible104(start,[{id:start.topic}]),start);
console.log('PASS 6351041 new sphere waits for a label, existing destination immediate')
