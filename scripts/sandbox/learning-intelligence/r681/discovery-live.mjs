// A2 has its own operation journal and billing receipts. The teaching state is
// changed only by the engine's serialized, synchronous idle reconciliation.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {discoveryStep,visibleDiscovery,applyDiscoveryActions} from './discovery.mjs';
import {sha} from './context.mjs';
import {recordVersion} from './learner-memory.mjs';
const clone=structuredClone;
const initial=()=>({schema:'myway-discovery-v1',question:null,history:[],status:'idle',applied_operations:[]});
const iso=()=>new Date().toISOString();
function write(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(value),{flag:'wx',mode:0o600});fs.renameSync(tmp,file);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}}
function read(file,fallback){if(!fs.existsSync(file))return fallback;const stat=fs.lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>32*1024*1024)throw Error('Invalid discovery journal');return JSON.parse(fs.readFileSync(file,'utf8'));}
// Replay only the observation and discovery history delta, then validate memory
// actions against the *latest* records. Never copy a stale teaching snapshot.
export function reconcileDiscovery(state,op){
 const s=clone(state);s.discovery??=initial();s.discovery.applied_operations??=[];
 if(s.discovery.applied_operations.includes(op.id))return {state:s,already:true};
 const current=op.observation;
 if(current&&!s.observations.some(o=>o.id===current.id))s.observations.push(clone(current));
 const history=op.history??[];s.discovery.history.push(...clone(history));s.discovery.question=clone(op.question??null);if(op.activity_id)s.discovery.activity_id=op.activity_id;s.discovery.status=op.status==='returned'?(op.discovery_status??'concluded'):'failed';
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
export function createLiveDiscovery({directory,load,save,canMerge,transport,embedFn,getActivity=()=>null}){
 const inbox=path.join(directory,'discovery-inbox.json');let running=false;
 const rows=()=>{const v=read(inbox,[]);if(!Array.isArray(v)||v.length>64)throw Error('Invalid discovery inbox');return v;};
 const put=op=>{const r=rows(),i=r.findIndex(x=>x.id===op.id);if(i<0){if(r.length>=64)throw Error('Discovery inbox full');r.push(op);}else r[i]=op;write(inbox,r);};
 const archive=op=>write(path.join(directory,'discovery-operation-'+op.id+'.json'),op);
 function recover(){if(running)return;for(const op of rows()){if(op.status!=='pending')continue;op.status='failed_no_retry';op.finished_at=iso();op.error='Interrupted discovery; not retried';op.question=null;op.discovery_status='failed';if(op.provider_started&&!op.accounting.length)op.accounting.push({role:'A_DISCOVERY',estimated_usd:null,status:'interrupted_unknown'});put(op);archive(op);}}
 function project(){let state=load();for(const op of rows())if(op.status!=='pending')state=reconcileDiscovery(state,op).state;return state;}
 function flush(){recover();if(!canMerge())return false;const r=rows();if(!r.length)return true;let state=load();const remaining=[];for(const op of r){if(op.status==='pending'){remaining.push(op);continue;}const result=reconcileDiscovery(state,op);state=result.state;if(!result.already)archive({...op,reconciliation:result.memory??null});}save(state);write(inbox,remaining);return true;}
 function publicState(){recover();flush();const state=project();const files=fs.existsSync(directory)?fs.readdirSync(directory).filter(n=>/^discovery-operation-[a-f0-9-]{36}\.json$/.test(n)):[];const account=new Map();for(const n of files){const o=read(path.join(directory,n),null);if(o)account.set(o.id,o.accounting??[]);}for(const o of rows())account.set(o.id,o.accounting??[]);const costs=[...account.values()].flat();const activity=getActivity(),stale=!!(activity&&state.discovery?.question&&state.discovery.activity_id!==activity.request_id);return {enabled:true,busy:running,activity_id:activity?.request_id??null,stale_question:stale,question:running||stale?null:visibleDiscovery(state.discovery?.question),status:running?'generating':state.discovery?.status??'idle',deferred:rows().filter(o=>o.status!=='pending').length,spent_usd:costs.reduce((n,o)=>n+(Number.isFinite(o.estimated_usd)?o.estimated_usd:0),0),unknown_costs:costs.filter(o=>o.estimated_usd===null).length};}
 async function step(action){
  if(running)throw Error('Discovery already in progress');if(!action||!['start','answer','dismiss'].includes(action.kind)||typeof action.request_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(action.request_id))throw Error('Invalid discovery action');
  recover();flush();const id=action.request_id;
  if(rows().some(o=>o.id===id)||fs.existsSync(path.join(directory,'discovery-operation-'+id+'.json')))return publicState();
  const base=project(),activity=clone(getActivity()),reconsider=!!(activity&&base.discovery?.activity_id!==activity.request_id);if(action.automatic===true){if(action.kind!=='start'||!activity||action.activity_request_id!==activity.request_id)throw Error('Stale automatic discovery request');if(!reconsider)return publicState();}if(reconsider&&action.kind==='answer')throw Error('Discovery question belongs to an earlier learning request');if(action.kind==='dismiss'&&base.discovery?.question&&(action.question_id!==base.discovery.question.id||action.question_sha256!==base.discovery.question.sha256))throw Error('Stale discovery dismissal');if(rows().length>=64)throw Error('Finish teaching before further discovery');
  const op={schema:'myway-live-discovery-operation-v1',id,created_at:iso(),status:'pending',activity_id:activity?.request_id??null,action:clone(action),accounting:[],provider_started:false,history:[],observation:null,question:null};
  const n=base.discovery?.history.length??0;running=true;
  try{
   const result=await discoveryStep(base,action,{embedFn,activity,reconsider,onAccepted:(s,current)=>{op.observation=current;op.history=s.discovery.history.slice(n);op.question=s.discovery.question;put(op);},onTrace:t=>{op.trace=t;put(op);},call:async req=>{const call=await transport(entry=>{op.accounting.push(entry);put(op);});op.provider_started=true;put(op);return call(req);}});
   op.status=result.trace?.status==='failed_no_retry'?'failed_no_retry':'returned';op.trace=result.trace;op.history=result.state.discovery.history.slice(n);op.question=result.state.discovery.question;op.discovery_status=result.state.discovery.status;op.finished_at=iso();if(op.provider_started&&!op.accounting.length)op.accounting.push({role:'A_DISCOVERY',estimated_usd:null,status:'unconfirmed_provider_receipt'});put(op);archive(op);
  }finally{running=false;}
  flush();return publicState();
 }
 return {step,status:publicState,flush};
}
