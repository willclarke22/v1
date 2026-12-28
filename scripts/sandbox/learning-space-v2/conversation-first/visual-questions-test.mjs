import {questions96} from './visual-questions.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-ask-'));
try{
 const calls=[],film={source:'PRIVATE_SOURCE',lines:['unrelated','one','two','three','unrelated']};
 const setup=()=>questions96({dir,payload:(model,messages)=>({model,messages}),select:(id,x)=>{
  assert.equal(x.parent,'v2');return {film,area:{filmId:id,frame:{t:1,i:2},note:x.note,region:{x:.1,y:.2,w:.3,h:.2}}}
 },charge:async body=>{
  calls.push(body);
  if(calls.length>1)throw Object.assign(Error('test failure'),{metrics:{usd:.01}});
  return {metrics:{usd:.03,ms:500},text:'Test explanation'}
 }});
 const x={confirm:true,cap:.5,parent:'v2',note:'Why here?',version:'ver',jpeg:'data:image/jpeg;base64,/9j/AAAA'};
 const q=setup();
 for(const bad of [{confirm:false},{cap:5},{parent:'wrong'},{note:' '},{jpeg:'invalid'}])await assert.rejects(q.ask('a',{...x,...bad}));
 assert.equal(calls.length,0);
 const result=await q.ask('a',x);
 assert.equal(result.answer,'Test explanation');
 assert.equal(result.revision,'v2');
 assert.equal(calls.length,1);
 const content=calls[0].messages[1].content;
 assert.equal(content[1].image_url.url,x.jpeg);
 assert.equal(JSON.parse(content[0].text).current,'two');
 assert(!/PRIVATE_SOURCE|unrelated/.test(JSON.stringify(calls)));
 assert(!JSON.stringify(setup().list('a','ver')).includes('base64'));
 assert.equal(setup().list('a','ver')[0].metrics.usd,.03);
 assert.equal(q.list('b','ver').length+q.list('a','old').length,0);
 await assert.rejects(q.ask('a',x),/test failure/);
 assert.equal(calls.length,2);assert.equal(q.list('a','ver').length,2);
 assert.equal(film.source,'PRIVATE_SOURCE');
 console.log('PASS region question, cost, no retry, context limits, stale revision, isolation and local history');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
