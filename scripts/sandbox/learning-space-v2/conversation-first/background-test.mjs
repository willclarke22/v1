import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID as uuid} from 'node:crypto';
import {journeys} from './journeys.mjs';
import {receipt983} from './selection-receipt.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway983-'));
const tick=()=>new Promise(setImmediate);
try{
 const waiting=[],seen=[];
 const j=journeys({dir,voices:{off:'Off'},master:{master:'ref'},pending:()=>false,turns:new Map(),audio:new Map(),
  act:async(k,x)=>k==='talk'?{id:uuid(),kind:'answer',text:'reply',metrics:{usd:.01}}:{experiment:{renderer:x.renderer},source:'example',metrics:{usd:.02}},
  observeA1:(sources,cap)=>new Promise(resolve=>{seen.push([sources.at(-1).text,cap]);waiting.push(()=>resolve({status:'Complete',notes:[],metrics:{usd:.01}}))})});
 const send=text=>{
  const x={mode:'auto',id:uuid(),text,format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true,observe:true};
  x.fingerprint=j.preview(x).fingerprint;j.start(x);return x
 };
 const first=send('one');await tick();assert.equal(j.status().observing,first.id);
 const second=send('two');second.text='mutated';await tick();
 assert.equal(j.status().latest.id,second.id);assert.equal(j.status().queued983,second.id);
 assert.equal(waiting.length,1);assert.throws(()=>send('three'));assert.throws(()=>j.journey(first.id));
 waiting.shift()();await tick();assert.equal(j.status().observing,second.id);
 assert.deepEqual(seen,[['one',.08],['two',.08]]);
 waiting.shift()();await tick();assert.equal(j.status().observing,null);assert.equal(j.status().a1Usage.calls,2);
 const id=uuid(),x={request983:uuid(),version:'version',parent:'original'};
 const a=receipt983(dir,id,x),b=receipt983(dir,id,x);
 a.claim();assert.throws(b.claim);assert.throws(()=>receipt983(dir,id,x));
 assert.throws(()=>receipt983(dir,id,{...x,note:'changed'}));
 for(const edit of [false,true]){
  if(edit){x.request983=uuid();receipt983(dir,id,x).claim()}
  const folder=path.join(dir,edit?'visual-edits-63594':'visual-questions-63596');fs.mkdirSync(folder,{recursive:true});
  const e={id:x.request983,version:x.version,revision:x.parent,answer:'saved',action:edit?'revise':'answer',metrics:{usd:.01},changedPhrases:[0]};
  fs.writeFileSync(path.join(folder,id+'-'+x.request983+'.json'),JSON.stringify(e));
  const {result}=receipt983(dir,id,x);assert.equal(result.action,e.action);
  if(edit)assert.equal(result.first97,0);else assert.equal(result.answer,'saved')
 }
 console.log('PASS 635983 foreground overlap, A1 queue, caps, snapshots, duplicate claim, unknown outcome and saved replay')
}finally{fs.rmSync(dir,{recursive:true,force:true})}

import {dialogue971} from './selection-dialogue.mjs';
import {createHash} from 'node:crypto';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway983-replay-'));
try{
 const id=uuid(),film={source:'ctx.fillStyle="red";',voice:'off',lines:['Red wheel'],experiment:{renderer:'canvas'}};
 let n=0,answer;
 const send=dialogue971({dir:root,payload:(model,messages)=>({model,messages}),select:(id,x)=>({film,area:{filmId:id,revision:x.parent,note:x.note,frame:x.frame,region:x.region,sourceHash:createHash('sha256').update(film.source).digest('hex')}}),
 charge:async()=>{n++;return {text:JSON.stringify(answer),metrics:{usd:.01}}},speak:s=>s});
 async function run(x){
  const {result,claim}=receipt983(root,id,x);
  return result||send(id,x,claim)
 }
 for(const action of ['answer','revise']){
  const x={request983:uuid(),confirm:true,cap:.5,note:'Wheel',parent:'original',version:'v',frame:{i:0,t:2},region:{x:.1},jpeg:'data:image/jpeg;base64,/9j/AAAA'};
  answer={action,message:'Wheel',changes:action==='revise'?[{find:'red',replace:'blue'}]:[],narration:[]};
  const saved=await run(x),replayed=await run(JSON.parse(JSON.stringify(x)));
  assert.deepEqual(replayed,JSON.parse(JSON.stringify(saved)));
 }
 assert.equal(n,2);
 console.log('PASS 635983 saved question and edit replay with one charge each')
}finally{fs.rmSync(root,{recursive:true,force:true})}
