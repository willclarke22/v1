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
 const {history95}=await import('./revision-history.mjs');
 const folder=path.join(dir,'visual-edits-63594');fs.mkdirSync(folder);
 const session=randomUUID();
 j.observe(first.id,{session,visual});
 const entries=[];
 function add(note,color,parent='original'){
  const key=randomUUID(),e={key,version:index.version,parent,source:'ctx.fillStyle="'+color+'"; /* PRIVATE_CODE */',area:{filmId:first.id,note}};
  fs.writeFileSync(path.join(folder,first.id+'-'+key+'.json'),JSON.stringify(e));entries.push(e);return key
 }
 const a=add('Green rim','#22cc99'),b=add('Gold spokes','#ffcc00',a),c=add('Other branch','#aa2222');
 const select=(from,to)=>history95(dir,first.id,index.version,entries).choose(from,to);
 const stale=input(first.topic);stale.fingerprint=(await j.review(stale)).fingerprint;
 select('original',b);
 assert.throws(()=>j.start(stale),/History changed/);
 const edited=j.preview(input(first.topic)).priorVisual;
 assert.equal(edited.revision,b);assert.deepEqual(edited.paletteHints,['#ffcc00']);assert.equal(edited.shots.length,0);
 const src=j.visualForRoute(first.topic);
 const hash=visualIndex({...first,film:src}).sourceHash;
 j.observe(first.id,{session,revision:b,visual:{...visual,sourceHash:hash}});
 j.observe(first.id,{session,revision:'original',visual});
 j=journeys(opts);
 assert.equal(j.report(first.id).visualMemory.revision,b);
 assert.equal(j.preview(input(first.topic)).priorVisual.shots.length,1);
 select(b,c);assert.equal(j.preview(input(first.topic)).priorVisual.shots.length,0);
 select(c,'original');assert.equal(j.preview(input(first.topic)).priorVisual.shots.length,1);
 select('original',b);
 assert(!j.preview(input(first.topic,'off')).priorVisual);
 assert(!j.preview(input()).priorVisual);
 await send(input(first.topic));
 const teacher=JSON.parse(calls[2]);
 assert.deepEqual(teacher.sceneSummary.savedEditRequests,['Green rim','Gold spokes']);
 assert(!calls[2].includes('PRIVATE_CODE')&&!calls[2].includes('Other branch')&&!calls[2].includes('base64'));
 assert.equal(calls.length,4);
 console.log('PASS active branch, restart, original, stale review, snapshot isolation, memory off, no extra calls');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
