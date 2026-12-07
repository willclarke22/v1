import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
process.env.MYWAY_R68_FREEDOM='1';process.env.MYWAY_R68_NATIVE='1';process.env.MYWAY_R694B2_SKETCH='1';delete process.env.MYWAY_R694B13_LEGACY_CREATOR;
const {createLiveBridge}=await import('../../learning-space-v2/replay/live.mjs');
const {MODELS,configModels,configEfforts,createCall,reservation,revisionReservation}=await import('./provider.mjs');
const {createDiscoveryCall}=await import('./discovery-provider.mjs');
const {DISCOVERY_VERSION,DISCOVERY_MAX_TOKENS}=await import('./discovery-contract.mjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-sol-defaults-'));let bridge;
try{
 bridge=await createLiveBridge({output:dir,enabled:true,unmetered:true,automaticRecovery:false});
 const s=await bridge.status();assert(s.unifiedCreator);assert(s.models.includes('gpt-6.2-sol'));assert.equal(s.defaults.A,'gpt-6.2-sol');assert.equal(s.defaults.B_CREATE,'gpt-6.2-sol');assert.equal(s.defaults.ROUTE,'gpt-6-luna');assert.equal(s.defaults.B_DESIGN,'gpt-6.1-terra');
 const models=configModels(s.defaults,true),efforts=configEfforts(models,'medium');assert.equal(models.A_FOCUSED,'gpt-6.2-sol');assert.equal(models.C,'gpt-6.1-terra');assert.equal(efforts.A,'medium');assert.equal(efforts.A_FOCUSED,'medium');assert.equal(efforts.B_CREATE,'high');assert.equal(configEfforts(models,'none').A,'low');assert.equal(configEfforts(models,'none').ROUTE,'none');assert.equal(s.minimumReserve,reservation(models));assert(revisionReservation(models)>0);assert.equal(MODELS['gpt-6.2-sol'].input,2);assert.equal(MODELS['gpt-6.2-sol'].output,10);
 const ledger=[],wire=[];const fetchFn=async(_url,opts)=>{const b=JSON.parse(opts.body);wire.push(b);return Response.json({model:b.model,choices:[{message:{content:'{}'},finish_reason:'stop'}],usage:{prompt_tokens:1000,completion_tokens:500}});};
 const call=createCall({key:'mock',models,efforts,fetchFn,onAccounting:x=>ledger.push(x)});
 const req=role=>({role,input:{},prompt:'Fixture',schema:{type:'object',properties:{},additionalProperties:false},maxTokens:1000});
 for(const role of ['A','A_FOCUSED','B_CREATE'])await call(req(role));
 const a2=createDiscoveryCall({key:'mock',model:models.A,reasoning:'low',fetchFn,onAccounting:x=>ledger.push(x)});await a2({...req('A_DISCOVERY'),prompt_version:DISCOVERY_VERSION,maxTokens:DISCOVERY_MAX_TOKENS});
 const legacy=createCall({key:'mock',models,efforts:{A:'none'},fetchFn,onAccounting:x=>ledger.push(x)});await legacy(req('A'));
 assert.deepEqual(wire.map(w=>w.model),Array(5).fill('gpt-6.2-sol'));assert.deepEqual(wire.map(w=>w.reasoning_effort),['medium','medium','high','low','low']);assert(wire[2].stream);assert.deepEqual(ledger.map(x=>x.reasoning_effort),['medium','medium','high','low','low']);assert(ledger.every(x=>x.input_rate===2&&x.output_rate===10&&Math.abs(x.estimated_usd-.007)<1e-12));assert.equal(ledger[3].role,'A_DISCOVERY');
 assert.equal(s.authorization.models.A,'gpt-6.2-sol');assert.equal(s.authorization.models.B_CREATE,'gpt-6.2-sol');assert.equal(s.authorization.efforts.A,'medium');
 const highLedger=[];const highCall=createCall({key:'mock',models,efforts,onAccounting:x=>highLedger.push(x),fetchFn:async()=>Response.json({model:'gpt-6.2-sol',choices:[{message:{content:'{}'},finish_reason:'stop'}],usage:{prompt_tokens:300000,completion_tokens:1000}})});await highCall({...req('B_CREATE'),inspection:{round:1,draft:{},report:{},images:[]}});assert.equal(highLedger[0].input_rate,4);assert.equal(highLedger[0].output_rate,15);assert.equal(highLedger[0].estimated_usd,1.215);
 console.log('PASS live Sol defaults, A/A-focused/A2/B transport and reasoning, exact accounting, legacy effort normalization, unchanged Route/C; no paid calls');
}finally{bridge?.close();fs.rmSync(dir,{recursive:true,force:true});}
