import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {journeys} from './journeys.mjs';
import {visualIndex,checkpoint} from './visual-memory.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-visual-'));
try{
 const calls=[],opts={dir,master:{master:'ref'},pending:()=>false,voices:{off:'Off'},turns:new Map(),audio:new Map(),act:async(k,x)=>{
  calls.push(JSON.stringify(x));
  return k==='talk'?{id:randomUUID(),kind:'answer',text:'Line one. Line two.',metrics:{usd:.01}}:{source:'/* PRIVATE_VISUAL */ ctx.fillStyle="#ab12cd";',lines:['Line one.','Line two.'],experiment:{renderer:'canvas'},metrics:{usd:.01}};
 }};
 let j=journeys(opts);
 const input=(topic='',mode='auto')=>({id:randomUUID(),topic,mode,text:'How does rotation work?',format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true});
 async function send(x){
  x.fingerprint=(await j.review(x)).fingerprint;j.start(x);await new Promise(setImmediate);
  const r=j.report(x.id).submission;assert.equal(r.phase,'saved');return r;
 }
 const first=await send(input()),index=visualIndex(first);
 const v={version:index.version,frame:{t:1,i:0,u:.4,yaw:1,pitch:-.4},region:{x:.1,y:.2,w:.6,h:.25},note:'  Label π  '};
 for(const bad of [{version:'wrong'},{frame:{...v.frame,i:10}},{region:{...v.region,w:1}},{region:{...v.region,x:-.1}},{note:'x'.repeat(361)}])assert.throws(()=>j.selectArea(first.id,{...v,...bad}));
 assert.equal(j.selectArea(first.id,v).count,1);
 j=journeys(opts);
 const [a]=j.report(first.id).selections;
 assert.equal(a.note,'Label π');assert.equal(a.frame.cueId,index.cues[0].id);assert.deepEqual(a.region,v.region);
 assert.equal(j.selectArea(first.id,v).count,2);
 assert.equal(calls.length,2);
 const off=await send(input('','off'));assert.throws(()=>j.selectArea(off.id,v));assert.equal(j.report(off.id).selections.length,0);
 console.log('PASS visual selection bounds, stale version, note, cue, restart, isolation and no extra calls');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
