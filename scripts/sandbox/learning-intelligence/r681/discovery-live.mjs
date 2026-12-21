import {investigationIdentity} from './discovery-investigation.mjs';
import {discoveryMeasurements} from './turn-performance.mjs';
// A2 has its own operation journal and billing receipts. The teaching state is
// changed only by the engine's serialized, synchronous idle reconciliation.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {discoveryStep,visibleDiscovery,applyDiscoveryActions} from './discovery.mjs';
import {sha} from './context.mjs';
import {recordVersion} from './learner-memory.mjs';
const clone=structuredClone;
const initial=()=>({schema:'myway-discovery-v1',question:null,reply:null,history:[],status:'idle',applied_operations:[]});
const iso=()=>new Date().toISOString();
function write(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(value),{flag:'wx',mode:0o600});renameJournal(tmp,file);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}}
// Windows antivirus/indexers can transiently lock a destination. Never delete it or retry a paid call.
export function renameJournal(from,to,rename=fs.renameSync,sleep=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms)){for(let attempt=0;;attempt++){try{rename(from,to);return;}catch(e){if(!['EPERM','EBUSY','EACCES'].includes(e?.code)||attempt>=4)throw e;sleep(20*2**attempt);}}}
function read(file,fallback){if(!fs.existsSync(file))return fallback;const stat=fs.lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>32*1024*1024)throw Error('Invalid discovery journal');return JSON.parse(fs.readFileSync(file,'utf8'));}
// Read operation identities once, preferring the journal copy if it is still pending.
export function discoveryOperations(directory){
 const operations=new Map();if(!fs.existsSync(directory))return [];
 for(const name of fs.readdirSync(directory).filter(n=>/^discovery-operation-[a-f0-9-]{36}\.json$/.test(n))){const o=read(path.join(directory,name),null);if(o)operations.set(o.id,o);}
 for(const o of read(path.join(directory,'discovery-inbox.json'),[])){if(!operations.has(o.id)||o.status==='pending'||!operations.get(o.id).reconciliation)operations.set(o.id,o);}
 return [...operations.values()].sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
}
export function discoveryAccounting(directory,requestId){const operations=discoveryOperations(directory),costs=operations.flatMap(o=>o.accounting??[]);return {spent_usd:costs.reduce((n,o)=>n+(Number.isFinite(o.estimated_usd)?o.estimated_usd:0),0),unknown_costs:costs.filter(o=>o.estimated_usd===null).length,...(requestId?{activity:discoveryMeasurements(operations,requestId)}:{})};}
const trim=(s,n)=>typeof s==='string'?s.slice(0,n):null;
const arr=x=>Array.isArray(x)?x:[];
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const pick=(x,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(object(x),k)).map(k=>[k,x[k]]));
function auditQuestion(q){if(!q||typeof q!=='object'||Array.isArray(q))return null;return {id:trim(q.id,100),prompt:trim(q.prompt,2000),reply:trim(q.reply,650),hypothesis_targets:arr(q.hypothesis_targets).slice(0,2),intention:trim(q.intention,1000),hypotheses:arr(q.hypotheses).slice(0,5).map(x=>trim(x,500)),focus_topic_ids:arr(q.focus_topic_ids).slice(0,4).map(x=>trim(x,100)),options:arr(q.options).slice(0,2).map(x=>({label:trim(x?.label,100),possible_meaning:trim(x?.possible_meaning,500),visual_kind:trim(x?.visual?.kind,40),media:x?.visual?.media??null})),executable_scene:q.executable_scene?{description:trim(q.executable_scene.description,500),sha256:trim(q.executable_scene.sha256,64)}:null};}
function auditResponse(o){if(!o.observation)return null;const r=object(o.observation.conditions?.discovery_receipt),i=object(r.interaction);return {id:o.observation.id,text:trim(o.observation.text,4000),receipt:{...pick(r,['question_id','question_sha256','selection','value','created_at','presentation']),question:auditQuestion(r.question),interaction:r.interaction?{...pick(i,['scene_sha256','source','generated_state_not_ground_truth','not_independently_scored','presentation_is_not_attention']),runs:arr(i.runs).slice(0,3).map(run=>({...pick(run,['run_id','status','omitted_events','generated_state']),events:arr(run?.events).slice(0,40).map(event=>pick(event,['seq','type','x','y','buttons','pointer_id','key','processed']))}))}:null}};}
function auditOperation(o){const trace=o.trace??{},r=trace.result??{};let output={};try{output=object(typeof r.raw==='string'?JSON.parse(r.raw):r.output);}catch{}return {id:o.id,created_at:o.created_at,finished_at:o.finished_at??null,status:o.status,activity_id:o.activity_id??null,kind:o.action?.kind??null,provider_started:!!o.provider_started,prompt_version:trim(trace.request?.prompt_version,100),error:trim(trace.error??o.error,500),model:trim(r.returned_model??r.requested_model,100),reasoning_effort:trim(r.reasoning_effort,20),latency_ms:Number.isFinite(r.latency_ms)?r.latency_ms:null,estimated_usd:arr(o.accounting).reduce((n,c)=>n+(Number.isFinite(c.estimated_usd)?c.estimated_usd:0),0),unknown_costs:arr(o.accounting).filter(c=>c.estimated_usd===null).length,reply:trim(o.reply?.text??output.reply,650),investigation:trace.investigation??null,inspection:trace.inspection?pick(trace.inspection,['status','requested_ids','media','unavailable']):null,interpretation:trim(output.interpretation,2000),uncertainty:trim(output.uncertainty,20),question:auditQuestion(o.question??output.next_question),accepted_question:o.status==='returned'&&!!o.question,response:auditResponse(o),memory:trace.memory??null,reconciliation:o.reconciliation??null};}
export function discoveryAudit(directory){return discoveryOperations(directory).slice(-40).reverse().map(auditOperation);}
// Replay only the observation and discovery history delta, then validate memory
// actions against the *latest* records. Never copy a stale teaching snapshot.
export function reconcileDiscovery(state,op){
 const s=clone(state);s.discovery??=initial();s.discovery.applied_operations??=[];
 if(s.discovery.applied_operations.includes(op.id))return {state:s,already:true};
 const current=clone(op.observation);
 if(current?.conditions?.discovery_investigation){const inv=current.conditions.discovery_investigation;for(const item of [...(inv.targets??[]),...(inv.assessments??[])]){const actual=s.records.find(r=>r.id===item.record_id);item.target_changed_at_reconciliation=!actual||investigationIdentity(actual)!==item.record_identity;}}
 if(current&&!s.observations.some(o=>o.id===current.id))s.observations.push(clone(current));
 const history=op.history??[];s.discovery.history.push(...clone(history));s.discovery.question=clone(op.question??null);s.discovery.reply=clone(op.reply??null);if(op.activity_id)s.discovery.activity_id=op.activity_id;s.discovery.status=op.status==='returned'?(op.discovery_status??'concluded'):'failed';
 let memory={changes:[],rejected:[]};
 if(op.status==='returned'&&current&&op.trace?.status==='returned'){
  const trace=op.trace,input=trace.request.input,output=typeof trace.result.raw==='string'?JSON.parse(trace.result.raw):trace.result.output;
  // A revision to a record not identical to the version the model inspected is
  // not safe. Preserve the actual response and private trace instead.
  const decisions=output.memory_decisions,accepted=[],indices=[];
  for(const [i,m] of decisions.entries()){
   const candidate=input.memory_candidates.find(c=>c.id===m.target_id),actual=s.records.find(r=>r.id===m.target_id);
   if(m.action!=='create'&&(!candidate||!actual||recordVersion(actual)!==candidate.record_version||actual.claim!==candidate.current_claim||actual.type!==candidate.type||actual.status!==candidate.status||sha(actual.topics)!==sha(candidate.topics))){memory.rejected.push({index:i,error:'Concurrent memory change or remapped target; retained for later assessment'});continue;}
   // Only originally accepted actions may be applied, even if a rejected action
   // happens to become valid after the teaching operation.
   if(trace.memory.rejected.some(r=>r.index===i)) {memory.rejected.push({index:i,error:'Original discovery validation rejected action'});continue;}
   accepted.push(m);indices.push(i);
  }
  const applied=applyDiscoveryActions(s,current,{...output,memory_decisions:accepted},input);
  memory.changes=applied.changes;memory.rejected.push(...applied.rejected.map(x=>({...x,index:indices[x.index]})));
 }
 s.discovery.applied_operations.push(op.id);s.discovery.history.push({kind:'reconciliation',operation_id:op.id,created_at:op.finished_at??op.created_at,memory:clone(memory)});
 return {state:s,memory};
}
export function createLiveDiscovery({directory,load,save,canMerge,transport,embedFn,getActivity=()=>null,resources}){
 const inbox=path.join(directory,'discovery-inbox.json');let running=false;
 const rows=()=>{const v=read(inbox,[]);if(!Array.isArray(v)||v.length>64)throw Error('Invalid discovery inbox');return v;};
 const put=op=>{const r=rows(),i=r.findIndex(x=>x.id===op.id);if(i<0){if(r.length>=64)throw Error('Discovery inbox full');r.push(op);}else r[i]=op;write(inbox,r);};
 const archive=op=>write(path.join(directory,'discovery-operation-'+op.id+'.json'),op);
 function recover(){if(running)return;for(const op of rows()){if(op.status!=='pending')continue;op.status='failed_no_retry';op.finished_at=iso();op.error='Interrupted discovery; not retried';op.question=null;op.discovery_status='failed';if(op.provider_started&&op.accounting.length<(op.provider_attempts??1))op.accounting.push({role:'A_DISCOVERY',estimated_usd:null,status:'interrupted_unknown'});put(op);archive(op);}}
 function project(){let state=load();for(const op of rows())if(op.status!=='pending')state=reconcileDiscovery(state,op).state;return state;}
 function flush(){recover();if(!canMerge())return false;const r=rows();if(!r.length)return true;let state=load();const remaining=[];for(const op of r){if(op.status==='pending'){remaining.push(op);continue;}const result=reconcileDiscovery(state,op);state=result.state;if(!result.already)archive({...op,reconciliation:result.memory??null});}save(state);write(inbox,remaining);return true;}
 function publicState(){recover();flush();const state=project();const accounting=discoveryAccounting(directory);const activity=getActivity(),stale=!!(activity&&(state.discovery?.question||state.discovery?.reply)&&state.discovery.activity_id!==activity.request_id);return {enabled:true,busy:running,activity_id:activity?.request_id??null,activity_handled:!!activity&&state.discovery?.activity_id===activity.request_id,stale_question:stale,question:running||stale?null:visibleDiscovery(state.discovery?.question),reply:running||stale?null:state.discovery?.reply??null,status:running?'generating':state.discovery?.status??'idle',deferred:rows().filter(o=>o.status!=='pending').length,...accounting};}
 async function step(action){
  if(running)throw Error('Discovery already in progress');if(!action||!['start','answer','dismiss'].includes(action.kind)||typeof action.request_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(action.request_id))throw Error('Invalid discovery action');
  recover();flush();const id=action.request_id;
  if(rows().some(o=>o.id===id)||fs.existsSync(path.join(directory,'discovery-operation-'+id+'.json')))return publicState();
  const base=project(),rawActivity=getActivity(),activity=rawActivity?{request_id:rawActivity.request_id}:null,reconsider=!!(activity&&base.discovery?.activity_id!==activity.request_id);if(action.automatic===true){if(action.kind!=='start'||!activity||action.activity_request_id!==activity.request_id)throw Error('Stale automatic discovery request');if(!reconsider)return publicState();}if(reconsider&&action.kind==='answer')throw Error('Discovery question belongs to an earlier learning request');if(action.kind==='dismiss'&&base.discovery?.question&&(action.question_id!==base.discovery.question.id||action.question_sha256!==base.discovery.question.sha256))throw Error('Stale discovery dismissal');if(rows().length>=64)throw Error('Finish teaching before further discovery');
  const op={schema:'myway-live-discovery-operation-v1',id,created_at:iso(),status:'pending',activity_id:activity?.request_id??null,action:clone(action),accounting:[],provider_started:false,history:[],observation:null,question:null};
  const n=base.discovery?.history.length??0;running=true;
  try{
   let providerCall=null;const result=await discoveryStep(base,action,{embedFn,activity,reconsider,resources,onAccepted:(s,current)=>{op.observation=current;op.history=s.discovery.history.slice(n);op.question=s.discovery.question;put(op);},onTrace:t=>{op.trace=t;put(op);},call:async req=>{providerCall??=await transport(entry=>{op.accounting.push(entry);put(op);});op.provider_started=true;op.provider_attempts=(op.provider_attempts??0)+1;put(op);return providerCall(req);}});
   op.status=result.trace?.status==='failed_no_retry'?'failed_no_retry':'returned';op.trace=result.trace;op.history=result.state.discovery.history.slice(n);op.question=result.state.discovery.question;op.reply=result.state.discovery.reply??null;if(op.observation){op.observation=result.state.observations.find(x=>x.id===op.observation.id)??op.observation;}op.discovery_status=result.state.discovery.status;op.finished_at=iso();if(op.provider_started&&!op.accounting.length)op.accounting.push({role:'A_DISCOVERY',estimated_usd:null,status:'unconfirmed_provider_receipt'});put(op);archive(op);
  }finally{running=false;}
  flush();return publicState();
 }
 function media(action){const state=project(),q=state.discovery?.question,activity=getActivity();if(running||!q||activity&&state.discovery.activity_id!==activity.request_id||action.question_id!==q.id||action.question_sha256!==q.sha256)throw Error('Stale discovery media request');const o=q.options.find(o=>o.id===action.option_id);if(!o?.visual.media||!resources)throw Error('Unknown discovery media option');const r=resources.exact(state,o.visual.media);return {media:r.descriptor,data:r.bytes.toString('base64')};}
 return {step,status:publicState,flush,media};
}
