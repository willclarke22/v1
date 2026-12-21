import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {emptyState} from './pipeline.mjs';
import {discoveryStep,visibleDiscovery} from './discovery.mjs';
import {createDiscoveryCall} from './discovery-provider.mjs';
import {createDiscoveryResources,snapshotDiscoveryMedia} from './discovery-resources.mjs';
import {createLiveDiscovery,discoveryOperations,reconcileDiscovery} from './discovery-live.mjs';
import {contextFor} from './context.mjs';
import {fixtureEmbed} from '../r62b/fixture.mjs';
const resources=createDiscoveryResources();
const o={id:'old-response',topic_id:'motion',kind:'human_learner_utterance',text:'I understand circular motion best when I can compare paths.',compact_index_text:'compare circular motion paths',conditions:{fixture:true},teaching_exposure_before_attempt:[],not_human_ground_truth:true};
let state=emptyState('discovery-intelligence-fixture','fixture');state.topics=[{id:'motion',title:'Circular motion'},{id:'engine',title:'Engines'}];state.observations=[o];
state.records=[{id:'root-motion',type:'root',claim:'Learner may need to relate instantaneous motion to the whole path.',topics:['motion'],status:'provisional',uncertainty:'high',possible_instances:[],evidence:{supports_current:[o.id],challenges_current:[],historical_context:[],context:[]},revisions:[{version:1}]}];
const initialRecords=structuredClone(state.records);
const target={record_id:'root-motion',support_if:'Learner cannot connect a moving point with its complete path.',challenge_if:'Learner describes the relationship clearly.'};
const q={prompt:'When a crank turns, what is the difference between the path of the pin and its motion at just one instant?',intention:'Explore reasoning across motion and engines.',hypotheses:['May connect motion to paths'],hypothesis_targets:[target],focus_topic_ids:['motion','engine'],options:[],executable_scene:null};
const reply=(fields={})=>({interpretation:'Provisional fixture only.',uncertainty:'high',reply:null,inspection_ids:[],hypothesis_assessments:[],memory_decisions:[],next_question:null,...fields});
const wrap=fields=>({output:reply(fields)});
const answer=(q,text)=>({kind:'answer',question_id:q.id,question_sha256:q.sha256,request_id:randomUUID(),selection:'other',text});
const a=(id,extra={})=>({record_id:'root-motion',direction:'weaken',rationale:'Correctly distinguishes the path and tangent in this response; not independent scoring.',evidence_ids:[id],...extra});
const ref='ref:watercolor-starter',ref2='ref:pictogram-engine';
const visual=(label,id)=>({label,possible_meaning:'Contextual interest',visual:{kind:'image',description:label,artifact_id:id,cue_id:null,icon:null}});
const pictureQuestion={...q,prompt:'Which of these visual worlds makes you more curious?',hypothesis_targets:[],options:[visual('Watercolor',ref),visual('Pictogram',ref2)]};
let calls=0,accounting=[],wire=[];
const call=createDiscoveryCall({key:'fixture-key',model:'gpt-6.1-terra',onAccounting:r=>accounting.push(r),fetchFn:async(url,opts)=>{
 calls++;const body=JSON.parse(opts.body);wire.push(body);
 const output=calls===1?reply({inspection_ids:[ref,ref2]}):reply({reply:'Let’s look at two visual treatments.',next_question:pictureQuestion});
 return new Response(JSON.stringify({model:'gpt-6.1-terra',usage:{prompt_tokens:100,completion_tokens:50},choices:[{finish_reason:'stop',message:{content:JSON.stringify(output)}}]}),{status:200});
}});
let r=await discoveryStep(state,{kind:'start'},{call,resources,embedFn:fixtureEmbed});
assert.equal(r.trace.status,'returned',r.trace.error);assert.equal(calls,2);assert.equal(accounting.length,2);assert.equal(wire[0].messages.length,2);
const parts=wire[1].messages.at(-1).content.filter(x=>x.type==='image_url');
assert.equal(parts.length,2);for(let i=0;i<2;i++){const actual=Buffer.from(parts[i].image_url.url.split(',')[1],'base64');assert.equal(createHash('sha256').update(actual).digest('hex'),resources.resolve(state,[ref,ref2][i]).descriptor.sha256);}
assert.equal(r.trace.inspection.status,'returned');assert(!JSON.stringify(r.trace).includes('data:image/jpeg'));assert.equal(r.state.observations.length,1);assert.equal(r.state.discovery.question.reply,'Let’s look at two visual treatments.');
const mediaFiles=new Map();const rows=snapshotDiscoveryMedia(r.state,[{id:'operation-fixture',trace:r.trace}],resources,(n,b)=>{mediaFiles.set(n,b);return true;},[]);
assert.equal(rows.filter(x=>x.source==='model_inspection_request').length,2);assert(rows.every(x=>!x.attention_or_learning_verified));assert(rows.filter(x=>x.source==='model_inspection_request').every(x=>x.learner_presentation===false&&x.status==='included'));
calls=0;r=await discoveryStep(state,{kind:'start'},{resources,embedFn:fixtureEmbed,call:async()=>{calls++;return wrap({inspection_ids:[ref]});}});assert.equal(calls,2);assert.equal(r.trace.status,'failed_no_retry');assert.match(r.trace.error,/one round/);
calls=0;r=await discoveryStep(state,{kind:'start'},{resources,embedFn:fixtureEmbed,call:async()=>{calls++;return wrap({inspection_ids:['https://example.invalid']});}});assert.equal(calls,1);assert.equal(r.trace.status,'failed_no_retry');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'myway-a2-intelligence-'));
try{
 let stage=0,transports=0;
 const svc=createLiveDiscovery({directory:tmp,load:()=>structuredClone(state),save:s=>{state=structuredClone(s);},canMerge:()=>true,resources,embedFn:fixtureEmbed,transport:async account=>{transports++;return async req=>{stage++;account({estimated_usd:0,role:'A_DISCOVERY'});if(stage===1){assert(req.input.memory_candidates.some(x=>x.id===target.record_id));return wrap({next_question:q});}
 if(stage===2){const o=req.input.current_response;assert.equal(req.input.prior_question_intention.hypothesis_targets[0].record_version,1);assert.equal(o.conditions.discovery_investigation.targets[0].challenge_if,target.challenge_if);return wrap({inspection_ids:[ref]});}
 const id=req.input.current_response.id;assert.equal(req.discoveryInspection.length,1);return wrap({reply:'That helps me understand how you connect the two ideas.',hypothesis_assessments:[a(id),a('invented',{record_id:'imagined'})]});};}});
 const first=await svc.step({kind:'start',request_id:randomUUID()});assert(first.question);assert(!JSON.stringify(first.question).includes('challenge_if'));assert(!('hypothesis_targets' in visibleDiscovery(state.discovery.question)));assert.equal(state.observations.length,1);
 const result=await svc.step(answer(first.question,'The path is circular, but at each instant the pin moves along the tangent.'));assert.equal(result.question,null);assert.equal(result.reply.text,'That helps me understand how you connect the two ideas.');assert.equal(svc.status().reply.id,result.reply.id);assert.equal(stage,3);assert.equal(transports,2);assert.deepEqual(state.records,initialRecords);
 const observation=state.observations.at(-1),inv=observation.conditions.discovery_investigation;assert.equal(inv.assessments.length,1);assert.equal(inv.assessments[0].direction,'weaken');assert(inv.assessments[0].interpretation_not_evidence);assert(inv.assessments[0].planned);assert.equal(inv.assessments[0].target_changed_at_reconciliation,false);assert.equal(state.observations.length,2);
 const op=discoveryOperations(tmp).at(-1);assert.equal(op.accounting.length,2);assert.equal(op.trace.investigation.rejected.length,1);
 const next={...o,id:'later-learning-request',text:'Explain circular motion in more detail.'};
 const pack=await contextFor(state,next,{embedFn:fixtureEmbed});const retrieved=pack.input.observations.find(x=>x.id===observation.id);assert(retrieved);assert.equal(retrieved.conditions.discovery_investigation.assessments[0].target_version_still_current,true);assert(pack.input.discovery_evidence_note.includes('provisional interpretations'));
 const concurrent=structuredClone(state);concurrent.observations=[o];concurrent.discovery.applied_operations=[];concurrent.records[0].claim='Changed claim';const merged=reconcileDiscovery(concurrent,op).state;assert.equal(merged.observations.at(-1).conditions.discovery_investigation.assessments[0].target_changed_at_reconciliation,true);assert.equal(merged.records[0].claim,'Changed claim');
 await svc.step({kind:'dismiss',request_id:randomUUID()});assert.equal(svc.status().reply,null);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
r=await discoveryStep(state,{kind:'start'},{resources,embedFn:fixtureEmbed,call:async()=>wrap({next_question:q})});assert.equal(r.trace.status,'returned',r.trace.error);
const pending=r.state;pending.records[0].claim='Hypothesis changed while the question was open';
r=await discoveryStep(pending,answer(pending.discovery.question,'An answer.'),{resources,embedFn:fixtureEmbed,call:async req=>wrap({hypothesis_assessments:[a(req.input.current_response.id)]})});assert.equal(r.trace.status,'returned',r.trace.error);assert.equal(r.trace.investigation.accepted.length,0);assert.equal(r.trace.investigation.rejected.length,1);
// A stream/transport failure on the optional round must retain the human answer without retrying.
let failedCalls=0;const failure=await discoveryStep(pending,answer(pending.discovery.question,'The path is circular.'),{resources,embedFn:fixtureEmbed,call:async()=>{failedCalls++;if(failedCalls===1)return wrap({inspection_ids:[ref]});throw Error('Mock interrupted inspection');}});
assert.equal(failedCalls,2);assert.equal(failure.trace.status,'failed_no_retry');assert.equal(failure.state.observations.length,pending.observations.length+1);assert.equal(failure.state.observations.at(-1).conditions.discovery_investigation.assessments.length,0);assert.equal(failure.state.discovery.question,null);assert.equal(failure.state.discovery.reply,null);
const before=pending.observations.length;r=await discoveryStep(pending,{...answer(pending.discovery.question,'unused'),selection:'skip',text:undefined},{call:async()=>{throw Error('skip must not call');}});assert.equal(r.state.observations.length,before);
console.log('PASS discovery actual local image wire bytes, bounded inspection, trace/export provenance, conversational reply, fair probe, current learner evidence, stale target guard, A1 retrieval and unchanged conceptual memory; zero paid calls.');
