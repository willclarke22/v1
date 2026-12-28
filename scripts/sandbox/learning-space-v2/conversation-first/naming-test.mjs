import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {journeys} from './journeys.mjs';
import {validLabel,fallbackLabel,namedSchema} from './topic-name.mjs';
for(const x of [undefined,null,17,'','One two three four five six','What is pi?','Sine and','<script>','a\nb'])assert.equal(validLabel(x),'');
assert.equal(validLabel('  Sine   and Cosine  '),'Sine and Cosine');
assert.equal(validLabel('Behavioral Timescale Synaptic Plasticity'),'Behavioral Timescale Synaptic Plasticity');
assert.equal(fallbackLabel("What's the difference between sine and cos and why"),'sine and cos');
const base={json_schema:{schema:{properties:{},required:['text']}}};
assert.deepEqual(namedSchema(base).json_schema.schema.required,['text','topicLabel']);
assert.deepEqual(base.json_schema.schema.required,['text']);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-name-'));
try{
 const calls=[];let label,kind;
 const config={dir,voices:{off:'Off'},master:{master:'ref'},pending:()=>false,turns:new Map(),audio:new Map(),act:async(k,x)=>{
 calls.push([k,x]);
 if(k==='talk')return {id:randomUUID(),kind,text:'The answer',topicLabel:label};
 assert(!Object.hasOwn(x,'topicLabel'));return {source:'test',experiment:{}};
 }};
 let j=journeys(config);
 async function send(suggestion,extra={},type='answer'){
  label=suggestion;kind=type;
  const x={id:randomUUID(),mode:'auto',text:'What is the relationship between sine and cosine?',format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true,...extra};
  x.fingerprint=j.preview(x).fingerprint;
  const start=calls.length;j.start(x);await new Promise(setImmediate);
  assert.deepEqual(calls.slice(start).map(c=>c[0]),type==='answer'?['talk','paint']:['talk']);
  return j.status().latest;
 }
 const first=await send('Sine and Cosine');
 assert.equal(first.title,'Sine and Cosine');assert(calls[0][1].nameTopic);
 const follow=await send('Unwanted Rename',{topic:first.topic,text:'Why?'});
 assert(!calls.at(-2)[1].nameTopic);assert.equal(follow.title,first.title);assert.equal(follow.topic,first.topic);
 const ask=await send("Other",{topic:first.topic},"clarify");const resolved=await send("Rename",{parent:ask.id,text:"Both"});assert.equal(resolved.title,first.title);
 const q=await send('Wave Motion',{},'clarify');
 const refined=await send('Inverse Trigonometric Functions',{topic:q.topic,parent:q.id,text:'I meant the inverses'});
 assert.equal(refined.topic,q.topic);assert.equal(refined.title,'Inverse Trigonometric Functions');
 assert.equal(j.report(refined.id).submission.naming.source,'teacher');
 const bad=await send('This name is longer than five words');
 assert.equal(bad.phase,'saved');assert.equal(j.report(bad.id).submission.naming.source,'local fallback');
 assert(bad.title.split(' ').length<=5);
 const linked=await send('Do not rename',{topic:'external',linked:'Original title'});
 assert.equal(linked.title,'Original title');
 j=journeys(config);assert.equal(j.status().catalog.find(t=>t.id===refined.topic).title,refined.title);
 console.log('PASS semantic naming, stable IDs, follow-up, clarification, fallback, linked topic, restart and call counts');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
