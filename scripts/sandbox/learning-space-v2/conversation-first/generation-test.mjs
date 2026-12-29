import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID as uuid} from 'node:crypto';
import {journeys} from './journeys.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mw104-'));
try{
 const jobs=[];
 const j=journeys({dir,voices:{off:'Off'},master:{master:'ref'},pending:()=>false,turns:new Map(),audio:new Map(),
  act:(stage,x)=>new Promise(resolve=>jobs.push(()=>resolve(stage==='talk'?{id:uuid(),kind:'answer',topicLabel:x.text.endsWith('0')?'Wave Motion':'How does a wave move through water?',text:'reply',metrics:{usd:.01}}:{experiment:{renderer:x.renderer},source:'example',metrics:{ms:31000,usd:.02}})))});
 for(let i=0;i<2;i++){
  const x={mode:'auto',id:uuid(),text:'Explain waves '+i,format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true,observe:false};
  x.fingerprint=j.preview(x).fingerprint;j.start(x);
  assert.equal(j.status().latest.phase,'teacher');assert.equal(j.status().latest.title,'Untitled topic');assert.equal(j.status().latest.topic,'cf-'+x.id);
  jobs.shift()();await new Promise(setImmediate);
  const r=j.status().latest;
  assert.equal(r.phase,'painting');assert.equal(r.title,i?'Untitled topic':'Wave Motion');assert.equal(r.question,x.text);assert.equal(r.expected104,i?31000:75000);
  assert.equal(j.status().catalog.length,i);
  jobs.shift()();await new Promise(setImmediate);
  const s=j.status();assert.equal(s.active,null);assert.equal(s.latest.phase,'saved');
  assert.equal(s.catalog.at(-1).title,r.title);assert.equal(s.latest.expected104,undefined);assert.equal(s.catalog.at(-1).id,r.topic);assert.equal(s.catalog.at(-1).description,r.question)
 }
 assert.equal(jobs.length,0);
 console.log('PASS 635104 staged teacher and film, median duration, saved identity, no provisional catalog entries')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
