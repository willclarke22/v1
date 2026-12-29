import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
import {journeys} from './journeys.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mw99-')),folder=path.join(dir,'journeys'),index=path.join(dir,'journey-index-6359.jsonl');
const open=()=>journeys({dir,voices:{off:'Off'},master:{master:'ref'},pending:()=>false,turns:new Map(),audio:new Map()});
try{
 fs.mkdirSync(folder);
 const ids=Array.from({length:12},()=>uuid());
 const file=i=>path.join(folder,ids[i]+'.json');
 const metrics={model:'model',usd:.012,ms:110};
 for(const [i,id] of ids.entries()){
  const r={id,schema:'cf6353',order:i,at:100+i,topic:'topic'+i%2,title:'Topic',input:'message '+i,question:'ask',phase:'saved',format:'canvas',voice:'off',memory:{mode:'auto'},requests:{teacher:'REQUEST_MARKER'},outputs:{visual:'OUTPUT_MARKER'},answer:{text:'answer '+i,kind:'answer',metrics},film:{experiment:{renderer:'canvas'},metrics,source:'DRAW_MARKER'+i+' '.repeat(8192),lines:['cue '+i]}};
  fs.writeFileSync(file(i),JSON.stringify(r))
 }
 const original=ids.map((_,i)=>fs.readFileSync(file(i),'utf8'));
 const cold=open();assert.equal(cold.storageStats99().rebuilds,12);
 assert.doesNotMatch(fs.readFileSync(index,'utf8'),/DRAW_MARKER|REQUEST_MARKER|OUTPUT_MARKER/);
 const warm=open();assert.equal(warm.storageStats99().hits,12);
 assert.deepEqual(warm.status(),cold.status());assert.equal(warm.timeline('topic0').length,6);
 warm.observations();assert.equal(warm.status().latest.id,ids.at(-1));
 assert.equal(warm.storageStats99().loads,0);
 assert.equal(warm.film(ids[0]).source,JSON.parse(original[0]).film.source);
 warm.film(ids[0]);assert.equal(warm.storageStats99().loads,1);
 const reports=warm.journey(ids[0]);assert.equal(reports.length,6);
 reports.forEach((r,i)=>{assert.deepEqual(r.submission,JSON.parse(original[i*2]));assert.equal(r.baseline.visualMs.n,12)});
 assert.deepEqual(ids.map((_,i)=>fs.readFileSync(file(i),'utf8')),original);
 fs.appendFileSync(index,'broken');
 assert.equal(open().status().latest.id,ids.at(-1));
 fs.writeFileSync(index,'broken');assert.equal(open().storageStats99().rebuilds,12);
 fs.writeFileSync(file(0),original[0].replace('message 0','message changed'));
 assert.throws(()=>warm.film(ids[0]));
 const changed=open();assert.equal(changed.storageStats99().rebuilds,1);assert.equal(changed.timeline('topic0')[0].question,'message changed');
 fs.unlinkSync(file(0));assert.equal(open().timeline('topic0').length,5);
 fs.unlinkSync(index);assert.equal(open().storageStats99().rebuilds,11);
 fs.writeFileSync(file(1),'broken');assert.throws(open);
 console.log('PASS 63599 cold and warm startup, lazy film, full export, catalog, repair, missing and damaged files')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
