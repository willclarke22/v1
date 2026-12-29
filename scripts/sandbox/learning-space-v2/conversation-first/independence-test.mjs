import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {journeys} from './journeys.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cf1051-'));
try{
 const folder=path.join(dir,'journeys');fs.mkdirSync(folder);
 const keys=['live-'+'a'.repeat(32),'live-'+'b'.repeat(32),...Array.from({length:5},()=> 'cf-'+randomUUID())];
 const originals=new Map();let calls=0;
 const open=()=>journeys({dir,pending:()=>false,turns:new Map(),audio:new Map(),voices:{off:'Off'},master:{master:'ref'},act:async k=>{calls++;return k==='talk'?{kind:'answer',id:randomUUID(),text:'New reply'}:{source:'example'}}});
 let order=0;
 for(const [i,n] of [3,1,1,5,1,2,2].entries())for(let j=0;j<n;j++){
  const id=randomUUID(),f=path.join(folder,id+'.json');
  const data=JSON.stringify({id,schema:'cf6353',order:++order,at:order,topic:keys[i],title:'Topic '+i,linked:i<2,phase:'saved',input:'Question',question:'Question',answer:{kind:'answer',text:'Reply'},format:'canvas',voice:'off'});
  fs.writeFileSync(f,data);originals.set(f,data)
 }
 const first=open(),catalog=first.status().catalog;
 assert.equal(catalog.length,7);assert(catalog.every(t=>!t.linked));assert.equal(catalog.flatMap(t=>t.chapters).length,15);
 assert.deepEqual(open().status().catalog,catalog);
 for(const topic of keys.slice(0,2)){
  const x={topic,id:randomUUID(),text:'Continue',format:'canvas',mode:'auto',voice:'off',referenceOK:'ref',cap:.5,confirm:true,observe:false};
  assert.throws(()=>first.preview({...x,linked:'Old',context:[{topic,question:'old',answer:'old'}],contextConsent:true}));
  x.fingerprint=first.preview(x).fingerprint;first.start(x);await new Promise(setImmediate);
  assert.equal(first.status().latest.phase,'saved');assert.equal(first.status().latest.topic,topic);assert.equal(first.status().latest.linked,false)
 }
 assert.equal(calls,4);assert.equal(open().status().catalog.length,7);
 for(const [f,data] of originals)assert.equal(fs.readFileSync(f,'utf8'),data);
 console.log('PASS 6351051 restart, 15 unchanged originals, two independent continuations, legacy context refused')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
