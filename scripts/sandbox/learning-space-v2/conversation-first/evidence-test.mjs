import {automaticA2} from './automatic-a2.mjs';
import {journeys} from './journeys.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-evidence-'));
try{
 const calls=[],notes=[],answer='I prefer rotating diagrams.';
 const opts={dir,voices:{off:'Off'},master:{master:'ref'},pending:()=>false,turns:new Map(),audio:new Map(),
 observeA1:async(s,c,a,p,d)=>{notes.push(d);return {notes:[],status:'Complete'}},
 act:async(k,x)=>{
 calls.push([k,x]);
 if(k==='talk')return {id:randomUUID(),kind:'answer',text:'Example',topicLabel:'Rotation',metrics:{usd:.01},...(x.hasDiscovery?{discoveryUse:'Rotating wheel'}:{})};
 assert(!x.brief&&!x.hasDiscovery);return {source:'test',experiment:{},metrics:{usd:.01}};
 }};
 let api=automaticA2({dir}),j=journeys({...opts,discoveryFor:api.discoveryFor});
 const input=(topic='',mode='auto')=>({id:randomUUID(),topic,mode,text:'Show the rotation',format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true,observe:true});
 async function send(x){
  x.fingerprint=(await j.review(x)).fingerprint;
  j.start(x);await new Promise(setImmediate);
  const r=j.report(x.id).submission;assert.equal(r.phase,'saved');return r;
 }
 const one=await send(input()),other=await send(input());
 const folder=path.join(dir,'automatic-a2-63572');fs.mkdirSync(folder,{recursive:true});
 const row={id:randomUUID(),at:Date.now(),topic:one.topic,turn:other.id,sourceTurn:one.id,turnId:one.id,evidence:{turns:[{id:one.id}]},state:'open',revision:0,question:'Which diagram helps?',uncertainty:'Motion preference'};
 fs.writeFileSync(path.join(folder,row.id+'.json'),JSON.stringify(row));
 const restart=()=>{api=automaticA2({dir});j=journeys({...opts,discoveryFor:api.discoveryFor})};
 restart();
 const x=input(one.topic);x.fingerprint=(await j.review(x)).fingerprint;
 assert(!j.preview(x).personalization.discovery);
 api.respond({id:row.id,revision:0,action:'answer',answer});
 assert.equal(calls.length,4);assert.equal(notes.length,2);
 assert.throws(()=>j.start(x),/History changed/);
 assert(!api.discoveryFor(one.topic,()=>false));
 restart();
 for(const y of [input(other.topic),input(),input(one.topic,'off')]){
  const r=await send(y);assert(!r.memory.personalization.discovery&&!notes.at(-1));assert(!calls.at(-2)[1].hasDiscovery);
 }
 const r=await send(input(one.topic));
 assert.equal(notes.at(-1).answer,answer);assert.equal(notes.at(-1).id,row.id);
 const teacher=calls.at(-2)[1];
 assert(teacher.hasDiscovery&&teacher.brief.includes(answer)&&!teacher.brief.includes(other.id));
 assert.equal(r.memory.personalization.discovery.uncertainty,row.uncertainty);
 assert.equal(r.answer.discoveryUse,'Rotating wheel');
 assert.equal(calls.length,12);assert.equal(notes.length,6);
 console.log('PASS A2 answer, restart, scope, memory off, stale review, teacher and A1 snapshots, unchanged call counts');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
