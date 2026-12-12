import {separateJourneyBrief,attachJourneyBrief} from './journey-intelligence.mjs';
import {verifyAIsolated as original} from '../s62bfix1r2-core.mjs';
import {expanded} from './freedom.mjs';
import {memoryIssue} from './learner-memory.mjs';
// Person-level interest/teaching-response records use the existing evidence/version machinery.
// Validate without inventing a topic or changing historical validators.
function personActionIssue(m,packet,state){
 const allowed=new Set(packet.allowed_evidence_ids),target=packet.memory_candidates.find(x=>x.id===m.target_id);
 if(!['interest','teaching_response'].includes(m.record_type)||!['create','revise','weaken','retire'].includes(m.action)||typeof m.claim!=='string'||!m.claim.trim()||m.claim.length>1000||typeof m.rationale!=='string'||!m.rationale.trim()||m.rationale.length>5000||!['low','medium','high'].includes(m.uncertainty))return 'Invalid person-level memory action';
 if(!Array.isArray(m.possible_instances)||m.possible_instances.length)return 'Person-level record has no root instances';
 if(!Array.isArray(m.evidence)||!m.evidence.length||m.evidence.length>20||m.evidence.some(e=>!e||!allowed.has(e.id)||!['supports_current','challenges_current','historical_context','context'].includes(e.role))||new Set(m.evidence.map(e=>e.id)).size!==m.evidence.length||!m.evidence.some(e=>e.id===packet.current.id))return 'Invalid person-level evidence';
 if(m.action==='create'?m.target_id!==null:!target||target.type!==m.record_type||!state.records.some(r=>r.id===m.target_id&&r.type===m.record_type))return 'Invalid person-level target';
 return null;
}
function verifyBase(raw,packet,state){
 let a;try{a=typeof raw==='string'?JSON.parse(raw):raw;}catch{return original(raw,packet,state);}
 if(!Array.isArray(a?.memory_decisions))return original(a,packet,state);
 const r=original({...a,memory_decisions:[]},packet,state);if(!r.assessment_valid)return r;
 r.proposed_memory_actions=a.memory_decisions.length;const targets=new Set(),indices=[];
 for(const [index,m] of a.memory_decisions.entries()){
  let error=null;
  if(index>=(expanded?12:5))error='Memory-action ceiling';
  else{
   if(Array.isArray(m?.topics)&&m.topics.length===0)error=personActionIssue(m,packet,state);
   else{const v=original({...a,memory_decisions:[m]},packet,state);if(!v.accepted_memory_actions.length)error=v.rejected_memory_actions[0]?.error??v.error??'Invalid memory action';}
   if(!error&&m.action!=='create'&&targets.has(m.target_id))error='Duplicate memory target';
   if(!error)error=memoryIssue(m,packet,state,r.accepted_memory_actions);
  }
  if(error)r.rejected_memory_actions.push({index,error,raw_action:structuredClone(m)});
  else{r.accepted_memory_actions.push(structuredClone(m));indices.push(index);if(m.action!=='create')targets.add(m.target_id);}
 }
 // A shared-root creation/update must not use an instance being retired in the same assessment.
 const retiring=new Set(r.accepted_memory_actions.filter(m=>m.record_type==='root'&&m.action==='retire').map(m=>m.target_id));
 r.accepted_memory_actions=r.accepted_memory_actions.filter((m,i)=>{
  if(m.record_type==='shared_root'&&['create','revise'].includes(m.action)&&m.possible_instances.some(id=>retiring.has(id))){r.rejected_memory_actions.push({index:indices[i],error:'Shared root references a root retired in the same assessment',raw_action:structuredClone(m)});return false;}return true;
 });
 r.rejected_memory_actions.sort((a,b)=>a.index-b.index);
 r.output.memory_decisions=structuredClone(r.accepted_memory_actions);return r;
}

export function verifyAIsolated(raw,packet,state){
 let parsed;try{parsed=typeof raw==='string'?JSON.parse(raw):raw;}catch{return verifyBase(raw,packet,state);}
 const {base,extra}=separateJourneyBrief(parsed);return attachJourneyBrief(verifyBase(base,packet,state),extra,packet);
}
