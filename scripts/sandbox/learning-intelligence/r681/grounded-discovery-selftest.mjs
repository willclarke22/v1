import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {createLiveDiscovery} from './discovery-live.mjs';
import {emptyState} from './pipeline.mjs';
import {fixtureEmbed} from '../r62b/fixture.mjs';
import {createDiscoveryCall} from './discovery-provider.mjs';
import {DISCOVERY_MAX_TOKENS} from './discovery-contract.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-grounded-'));
let state=emptyState('grounded','fixture'),activity=null,calls=0,reply,requests=[],release,gate,entered;
const q={prompt:'What remains mysterious?',intention:'Distinguish a specific unresolved question',hypotheses:['Uncertain starting point'],focus_topic_ids:[],options:[]};
const result=(next_question=q)=>({output:{interpretation:'Contextual response only',uncertainty:'high',memory_decisions:[],next_question}});
const start=()=>({kind:'start',request_id:randomUUID(),automatic:true,activity_request_id:activity.request_id});
const respond=(q,text='I want to explore the field.')=>({kind:'answer',request_id:randomUUID(),question_id:q.id,question_sha256:q.sha256,selection:'other',text});
const service=createLiveDiscovery({directory:dir,load:()=>structuredClone(state),save:s=>{state=structuredClone(s);},canMerge:()=>true,getActivity:()=>activity,embedFn:fixtureEmbed,transport:async account=>async req=>{calls++;requests.push(req);if(gate){entered();await gate;}account({role:'A_DISCOVERY',estimated_usd:.001});return reply?reply(req):result();}});
try{
 const old=await service.step({kind:'start',request_id:randomUUID()});assert(old.question);assert.equal(calls,1);
 activity={request_id:randomUUID(),text:'How do qubits work?',topic:{id:'quantum-new',title:'Quantum',has_experience:false},kind:'human_message',assessment:{provisional_not_evidence:true}};
 assert.equal(service.status().question,null);assert.equal(service.status().stale_question,true);await assert.rejects(service.step(respond(old.question)),/earlier/);
 const fresh=await service.step(start());assert(fresh.question);assert.notEqual(fresh.question.id,old.question.id);assert.equal(requests.at(-1).input.current_learning_activity.text,activity.text);assert.equal(requests.at(-1).input.superseded_question.not_evidence,true);assert.equal(requests.at(-1).input.current_response,null);assert.equal(state.observations.length,0);assert.equal(state.topics.length,0);assert(state.discovery.history.some(h=>h.kind==='superseded'));assert.equal(fresh.question.options.length,0);assert.equal((await service.step(start())).question.id,fresh.question.id);assert.equal(calls,2);
 await assert.rejects(service.step({...respond(fresh.question),selection:'a',text:undefined}),/Invalid selection/);
 const seen=new Promise(r=>entered=r);gate=new Promise(r=>release=r);const pending=service.step(respond(fresh.question));await seen;activity={request_id:randomUUID(),text:'What is a motor neuron?',topic:null,kind:'human_message'};release();const finished=await pending;gate=null;assert.equal(finished.question,null);assert.equal(finished.stale_question,true);assert.equal(state.observations.length,1);assert.match(state.observations[0].text,/I want to explore the field/);assert.equal(state.observations[0].conditions.not_independently_scored,true);
 reply=req=>{assert.equal(req.input.current_learning_activity.text,'What is a motor neuron?');assert(req.input.superseded_question.not_answered);return result(null);};const end=await service.step(start());assert.equal(end.status,'concluded');const count=calls;await service.step(start());assert.equal(calls,count);assert.equal(state.observations.length,1);
 // Low reasoning reaches the wire; no provider call is performed outside the fixture.
 const call=createDiscoveryCall({key:'fixture',model:'gpt-6-luna',reasoning:'low',fetchFn:async(_u,o)=>{const p=JSON.parse(o.body);assert.equal(p.reasoning_effort,'low');assert.equal(p.max_completion_tokens,DISCOVERY_MAX_TOKENS);return Response.json({model:'gpt-6-luna',usage:{prompt_tokens:100,completion_tokens:100},choices:[{finish_reason:'stop',message:{content:JSON.stringify(result(null).output)}}]});}});await call(requests.at(-1));
 console.log('PASS new-request context, supersession without evidence, written discovery, in-flight stale-result suppression, one automatic start per request, natural conclusion, low reasoning transport');
}finally{release?.();fs.rmSync(dir,{recursive:true,force:true});}
