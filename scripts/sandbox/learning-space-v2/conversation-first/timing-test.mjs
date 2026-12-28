import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {automaticA2} from './automatic-a2.mjs';
import {journeys} from './journeys.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-early-'));
try{
 let release,calls=0,assessments=0,request;
 const auto=automaticA2({dir,latest:()=>manager.status().latest.id,available:early=>!!early,payload:(model,messages)=>({model,messages}),estimate:()=>.02,run:async b=>{
  request=b;calls++;const turnId=JSON.parse(b.messages[1].content).turns[0].id;
  return {metrics:{usd:.001},text:JSON.stringify({turnId,decision:'ask',question:'Where is the seat after half a turn?',reason:'Test rotation',uncertainty:'Angle and height',medium:'words',experience:''})};
 }});
 const oldId=randomUUID(),oldTopic='cf-'+oldId;
 fs.mkdirSync(path.join(dir,'journeys'));
 fs.writeFileSync(path.join(dir,'journeys',oldId+'.json'),JSON.stringify({schema:'cf6353',id:oldId,order:1,topic:oldTopic,title:'Ferris wheels',input:'How does a wheel turn?',question:'How does a wheel turn?',phase:'saved',memory:{mode:'auto'},at:1}));
 const manager=journeys({dir,voices:{off:'Off'},master:{master:'ref'},pending:()=>false,turns:new Map(),audio:new Map(),afterA1:auto.consider,observeA1:async(s,cap)=>{assessments++;assert(cap<=.061);return {status:'Complete',notes:[],metrics:{usd:.002}}},act:async(k,x)=>{
 if(k==='talk')return {id:randomUUID(),kind:'answer',text:'A turn',metrics:{usd:.02}};
 x.onBudget(.40);await new Promise(ok=>release=ok);
 return {source:'film',metrics:{usd:.40}};
 }});
 const x={mode:'auto',autoA2:true,observe:true,id:randomUUID(),text:'SECRET_NEW_MESSAGE about neurons',format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true};
 x.fingerprint=manager.preview(x).fingerprint;manager.start(x);
 await new Promise(setImmediate);
 assert.equal(manager.status().latest.phase,'painting');assert.equal(assessments,0);
 assert.equal(auto.card().topic,oldTopic);assert.equal(auto.card().sourceTurn,oldId);
 assert(!JSON.stringify(request).includes('SECRET_NEW_MESSAGE'));assert(!JSON.stringify(request).includes('A turn'));
 assert.equal(auto.card().turn,x.id);assert.deepEqual(auto.audit(auto.card().id).request,request);
 release();for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.equal(assessments,1);assert.equal(calls,1);assert.equal(manager.status().latest.phase,'saved');
 console.log('PASS card during film, exact input, A1 spending allowance, one A2 call');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
