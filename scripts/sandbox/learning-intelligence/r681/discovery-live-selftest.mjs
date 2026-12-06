import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {createLiveDiscovery,reconcileDiscovery} from './discovery-live.mjs';
import {emptyState} from './pipeline.mjs';
import {fixtureEmbed} from '../r62b/fixture.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-a2-live-'));
const icon=(label,icon)=>({label,possible_meaning:'Contextual interest',visual:{kind:'icon',description:label,icon,artifact_id:null,cue_id:null}});
const q={prompt:'Which would you explore?',intention:'Private comparison',hypotheses:['Interest in oceans','Interest in planets'],focus_topic_ids:[],options:[icon('Ocean','waves'),icon('Planets','orbit')]};
const result=(next_question=q,memory_decisions=[])=>({output:{interpretation:'Contextual choice',uncertainty:'high',memory_decisions,next_question}});
const action=(q,selection='a')=>({kind:'answer',request_id:randomUUID(),question_id:q.id,question_sha256:q.sha256,selection});
const memory=(id,extra={})=>({action:'create',record_type:'interest',target_id:null,claim:'Expressed curiosity about oceans.',topics:[],possible_instances:[],evidence:[{id,role:'supports_current'}],rationale:'Self-report only.',uncertainty:'high',...extra});
let state=emptyState('fixture-discovery-live','fixture'),busy=false,calls=0,answer=null,callGate=null,started=null;
const options={directory:dir,load:()=>structuredClone(state),save:s=>{state=structuredClone(s);},canMerge:()=>!busy,embedFn:fixtureEmbed,transport:async account=>async req=>{calls++;if(callGate){started?.();await callGate;}account({role:'A_DISCOVERY',estimated_usd:.001});return answer?answer(req):result();}};
try{
 const svc=createLiveDiscovery(options);assert.equal(svc.status().status,'idle');assert.equal(calls,0);assert(!fs.existsSync(path.join(dir,'discovery-inbox.json')));
 busy=true;const first=await svc.step({kind:'start',request_id:randomUUID()});assert(first.question);assert.equal(first.deferred,1);assert(!state.discovery);assert(!JSON.stringify(first).includes('Private comparison'));
 answer=req=>result(q,[memory(req.input.current_response.id)]);const response=action(first.question);const second=await svc.step(response);assert(second.question);assert.equal(calls,2);assert.equal(second.deferred,2);assert.equal(state.records.length,0);
 const dup=await svc.step(response);assert.equal(calls,2);assert.equal(dup.question.id,second.question.id);
 // Simulate a newer teaching state with unrelated observations and records.
 state.turns.push({id:'teaching-later'});state.events.push({id:'new-event'});state.version=10;
 busy=false;assert(svc.flush());assert.equal(state.turns[0].id,'teaching-later');assert.equal(state.events[0].id,'new-event');assert.equal(state.observations.length,1);assert.equal(state.records.length,1);assert.equal(state.records[0].revisions[0].version,11);assert.equal(state.discovery.question.id,second.question.id);assert.equal(state.discovery.applied_operations.length,2);
 assert.equal(svc.status().spent_usd,.002);svc.flush();assert.equal(state.observations.length,1);
 // A2 observes an old version while teaching changes the target. Response is
 // retained but the conflicting edit cannot overwrite the newer record.
 const old=state.records[0];busy=true;answer=req=>result(null,[memory(req.input.current_response.id,{action:'revise',target_id:old.id,claim:'A2 proposed update'})]);const third=await svc.step(action(second.question));assert.equal(third.deferred,1);state.records[0].claim='Newer teaching interpretation';state.records[0].revisions.push({version:12});state.version=12;busy=false;svc.flush();assert.equal(state.records[0].claim,'Newer teaching interpretation');assert.equal(state.observations.length,2);assert(state.discovery.history.at(-1).memory.rejected.some(x=>/Concurrent/.test(x.error)));
 // Simulate an in-flight provider call; the accepted response is already on disk.
 answer=null;const fourth=await svc.step({kind:'start',request_id:randomUUID()});const ready=new Promise(r=>started=r);let release;callGate=new Promise(r=>release=r);busy=true;const pending=svc.step(action(fourth.question,'both'));await ready;const inbox=JSON.parse(fs.readFileSync(path.join(dir,'discovery-inbox.json')));assert.equal(inbox[0].status,'pending');assert.equal(inbox[0].observation.conditions.discovery_receipt.selection,'both');assert.equal(inbox[0].provider_started,true);assert((await svc.status()).busy);await assert.rejects(svc.step({kind:'start',request_id:randomUUID()}),/already in progress/);release();await pending;callGate=null;busy=false;svc.flush();assert.equal(state.observations.length,3);
 // A fresh service recovers an interrupted journal entry without calling a model.
 const interruptedId=randomUUID(),obs={...state.observations.at(-1),id:'do-interrupted'};fs.writeFileSync(path.join(dir,'discovery-inbox.json'),JSON.stringify([{id:interruptedId,status:'pending',provider_started:true,accounting:[],observation:obs,history:[{kind:'response',observation_id:obs.id}],created_at:new Date().toISOString()}]));const count=calls;const restarted=createLiveDiscovery(options);const after=restarted.status();assert.equal(after.status,'failed');assert.equal(after.unknown_costs,1);assert.equal(calls,count);assert(state.observations.some(o=>o.id===obs.id));assert(state.discovery.applied_operations.includes(interruptedId));restarted.flush();assert.equal(state.observations.filter(o=>o.id===obs.id).length,1);
 console.log('PASS durable concurrent A2 journal, private projection, idempotency, safe memory version reconciliation, preserved teaching state, in-flight response persistence and interrupted charge recovery; no paid calls');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
