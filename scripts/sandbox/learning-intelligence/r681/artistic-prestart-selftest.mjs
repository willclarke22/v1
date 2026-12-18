import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createLiveArtisticCreator,artisticBillingLock} from './artistic-creator.mjs';
import {createArtisticProductionService,definiteArtisticStartRejection} from '../../creative-studio/artistic-production-service.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway-prestart-')),context={schema:'myway-artistic-learner-context-v1',turn_id:'t0001',topic_id:'topic',learner_message:'Fixture question'},qualification={budget_usd:2,target:60,voice:'captions'},renderer={available:true,identity:{fixture:true}};
let providerCalls=0;
function fixture(name,{canStart=()=>false,serviceFactory,options={}}={}){
 const directory=path.join(root,name);fs.mkdirSync(directory);
 const creator=createLiveArtisticCreator({root,directory,serviceFactory:serviceFactory??(x=>createArtisticProductionService({...x,renderer,canStart,provider:async()=>{providerCalls++;throw Error('Unexpected provider call');},productionAccessFactory:()=>({catalog:()=>[{slug:'fixture',state:'qualified'}]}),...options}))});
 return {directory,creator,marker:path.join(directory,'artistic-inflight.json')};
}
const verify=(f,result,phase)=>{
 assert.equal(result.status,'failed');assert.equal(result.project_id,null);assert.deepEqual(result.accounting,{calls:0,known_usd:0,budget_usd:2,billing_unknown:false});assert.equal(result.prestart_rejection.phase,phase);assert.equal(result.prestart_rejection.provider_request_started,false);
 const receipt=JSON.parse(fs.readFileSync(path.join(f.directory,result.prestart_rejection.receipt),'utf8'));assert.equal(receipt.automatic_retry,false);assert.equal(receipt.model_b_calls,0);assert.equal(receipt.journal.turn_id,context.turn_id);assert.equal(receipt.journal.project_id,null);assert(!fs.existsSync(f.marker));assert.equal(artisticBillingLock(f.directory),null);
};
try{
 const valid=fixture('validation');verify(valid,await valid.creator.create(context,qualification),'validation');await valid.creator.preflight('captions');
 // A synchronous exception during actual project directory reservation is known
 // pre-launch; storage remains separately unavailable until repaired/restarted.
 const storage=fixture('storage',{canStart:()=>true});const mkdir=fs.mkdirSync;
 try{fs.mkdirSync=(p,...a)=>{if(typeof p==='string'&&p.includes(path.sep+'projects'+path.sep+'film-'))throw Error('Fixture disk fault before launch');return mkdir(p,...a);};verify(storage,await storage.creator.create(context,qualification),'local_reservation');}finally{fs.mkdirSync=mkdir;}
 await assert.rejects(storage.creator.preflight('captions'),/storage|reservation|toolkit/i);
 // Marker must stay if the service did not attest to the error, even if the
 // thrown error makes an untrusted claim about its phase.
 const fake=Error('Unclassified rejection');fake.provider_request_started=false;fake.phase='validation';assert.equal(definiteArtisticStartRejection(fake),null);
 const unknown=fixture('unclassified',{serviceFactory:({model,effort})=>({locked:()=>false,busy:()=>false,status:()=>({available:true,model,effort}),catalog:()=>[{state:'qualified'}],start:()=>{throw fake;}})});
 await assert.rejects(unknown.creator.create(context,qualification),e=>e.artisticAccountingFailure===true);assert(artisticBillingLock(unknown.directory));assert.equal(JSON.parse(fs.readFileSync(unknown.marker)).stage,'starting');await assert.rejects(unknown.creator.preflight('captions'),/billing unresolved/);
 const tampered=fixture('tampered',{canStart:()=>{const f=path.join(root,'tampered','artistic-inflight.json'),j=JSON.parse(fs.readFileSync(f));j.turn_id='t9999';fs.writeFileSync(f,JSON.stringify(j));return false;}});
 await assert.rejects(tampered.creator.create(context,qualification),/journal reconciliation failed/);assert(artisticBillingLock(tampered.directory));assert.equal(JSON.parse(fs.readFileSync(tampered.marker)).turn_id,'t9999');
 const disk=fixture('write-failure');const write=fs.writeFileSync;
 try{fs.writeFileSync=(p,...a)=>{if(typeof p==='string'&&path.basename(p).startsWith('artistic-start-rejected-'))throw Error('Fixture cannot write receipt');return write(p,...a);};await assert.rejects(disk.creator.create(context,qualification),/journal reconciliation failed/);}finally{fs.writeFileSync=write;}
 assert(artisticBillingLock(disk.directory));assert.equal(providerCalls,0);
 console.log('PASS actual pre-start validation and local reservation faults, durable zero-B-call receipts, restart-required storage fault, unclassified/forged errors locked, journal mismatch and receipt write failure locked, no provider requests.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
