import {verifyAIsolated as original} from '../s62bfix1r2-core.mjs';
import {expanded} from './freedom.mjs';
import {memoryIssue} from './learner-memory.mjs';
export function verifyAIsolated(raw,packet,state){
 let a;try{a=typeof raw==='string'?JSON.parse(raw):raw;}catch{return original(raw,packet,state);}
 if(!Array.isArray(a?.memory_decisions))return original(a,packet,state);
 const r=original({...a,memory_decisions:[]},packet,state);if(!r.assessment_valid)return r;
 r.proposed_memory_actions=a.memory_decisions.length;const targets=new Set(),indices=[];
 for(const [index,m] of a.memory_decisions.entries()){
  let error=null;
  if(index>=(expanded?12:5))error='Memory-action ceiling';
  else{
   const v=original({...a,memory_decisions:[m]},packet,state);
   if(!v.accepted_memory_actions.length)error=v.rejected_memory_actions[0]?.error??v.error??'Invalid memory action';
   else if(m.action!=='create'&&targets.has(m.target_id))error='Duplicate memory target';
   else error=memoryIssue(m,packet,state,r.accepted_memory_actions);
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
