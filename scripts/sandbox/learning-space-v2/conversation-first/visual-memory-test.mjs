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
 assert.equal(index.cues.length,2);assert.deepEqual(index.paletteHints,['#ab12cd']);
 assert.equal(j.film(first.id).visualVersion,index.version);
 assert.equal(j.preview(input(first.topic)).priorVisual.status,'Source only');
 const last={i:1,u:.6,t:3,yaw:.4,pitch:.1},jpeg='data:image/jpeg;base64,/9j/2Q==';
 const visual={version:index.version,sourceHash:index.sourceHash,last,shots:[{...last,jpeg}]};
 assert(!checkpoint({...visual,version:'wrong'},index));assert(!checkpoint({...visual,last:{...last,i:2}},index));
 assert(!checkpoint({...visual,last:{...last,u:1.5}},index));
 assert.equal(checkpoint({...visual,shots:[{...last,jpeg:'invalid'}]},index).shots.length,0);
 j.observe(first.id,{session:randomUUID(),plays:1,seeks:2,drags:3,visual});
 j=journeys(opts);
 const previous=j.preview(input(first.topic)).priorVisual;
 assert.equal(previous.shots[0].jpeg,jpeg);assert.equal(previous.last.cueId,index.cues[1].id);
 assert.equal(j.report(first.id).visualMemory.controls.drags,3);
 assert(!j.preview(input(first.topic,'off')).priorVisual);
 assert(!j.preview(input()).priorVisual);
 const other=await send(input());assert.equal(j.preview(input(first.topic)).priorVisual.id,first.id);
 const next=await send(input(first.topic));assert.equal(next.visualReference.id,first.id);
 assert.equal(next.visualReference.sentToModel,false);assert(!next.visualReference.shots);
 const off=await send(input('','off'));assert(!j.film(off.id).visualVersion);assert(!j.report(off.id).visualMemory);
 assert.equal(calls.length,8);assert(!calls.some(c=>/PRIVATE_VISUAL|ab12cd|base64|visualReference|priorVisual/.test(c)));
 console.log('PASS visual version, cue anchors, frame bounds, restart, same-topic preview, memory off, unchanged call counts and model isolation');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
