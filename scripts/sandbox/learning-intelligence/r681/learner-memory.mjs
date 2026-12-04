// Active learner memory only. Do not mutate historical research implementations.
import {applyA as historicalApply} from '../s62b-core.mjs';
const clone=structuredClone;
const roles=['supports_current','challenges_current','historical_context','context'];
const empty=()=>Object.fromEntries(roles.map(k=>[k,[]]));
const sameSet=(a,b)=>JSON.stringify([...new Set(a??[])].sort())===JSON.stringify([...new Set(b??[])].sort());
export const recordVersion=r=>r?.revisions?.at(-1)?.version??null;
const active=r=>r&&r.status!=='historical';
export function dependencyState(r,records){
 if(r.type!=='shared_root')return null;
 const byId=new Map(records.map(x=>[x.id,x]));
 const instances=(r.possible_instances??[]).map(id=>({id,record_version:recordVersion(byId.get(id)),status:byId.get(id)?.status??'missing'}));
 const prior=r.root_dependencies;
 const changed=instances.filter(x=>!prior?.some(p=>p.id===x.id&&p.record_version===x.record_version&&p.status===x.status)||x.status==='historical'||x.status==='missing');
 return {reconsideration_needed:r.status!=='historical'&&(changed.length>0||!prior||!sameSet(prior.map(x=>x.id),instances.map(x=>x.id))),legacy_dependencies_unverified:!prior,recorded:prior??null,current:instances,changed_ids:changed.map(x=>x.id)};
}
export function memoryIssue(m,packet,state,accepted=[]){
 const records=state.records,byId=new Map(records.map(r=>[r.id,r])),obs=new Map(state.observations.map(o=>[o.id,o]));
 const target=byId.get(m.target_id),closing=['retire','weaken'].includes(m.action);
 if(m.action!=='create'&&(!active(target)))return 'Memory target is historical or missing';
 if(m.topics.length>20||m.possible_instances.length>20)return 'Too many topic or instance references';
 if(new Set(m.topics).size!==m.topics.length||new Set(m.possible_instances).size!==m.possible_instances.length)return 'Duplicate topic or instance ID';
 if(m.evidence.some(e=>!obs.has(e.id)))return 'Evidence does not exist in saved observations';
 if(m.record_type==='root'&&m.topics.length!==1&&!(closing&&sameSet(m.topics,target?.topics)))return 'A topic-specific root requires exactly one topic';
 if(m.record_type!=='shared_root')return null;
 // Permit reconsideration/closure of a legacy invalid relationship without forcing new supporting evidence.
 if(closing&&target&&sameSet(m.possible_instances,target.possible_instances)&&sameSet(m.topics,target.topics)&&(m.action==='retire'||m.claim===target.claim))return null;
 const roots=m.possible_instances.map(id=>byId.get(id));
 if(roots.some(r=>!active(r)||r.type!=='root'||r.topics.length!==1))return 'Shared root requires active topic-specific roots';
 const rootTopics=roots.map(r=>r.topics[0]);
 if(new Set(rootTopics).size<2||!sameSet(rootTopics,m.topics))return 'Referenced roots must cover the claimed distinct topics';
 for(const root of roots){
  if(!(root.evidence?.supports_current??[]).some(id=>obs.get(id)?.topic_id===root.topics[0]))return 'Referenced root lacks supporting observation in its own topic';
 }
 const supportingTopics=new Set(m.evidence.filter(e=>e.role==='supports_current').map(e=>obs.get(e.id)?.topic_id));
 if(m.topics.some(t=>!supportingTopics.has(t)))return 'Shared root needs direct supporting evidence in every claimed topic';
 if(records.some(r=>r.id!==m.target_id&&active(r)&&r.type==='shared_root'&&sameSet(r.possible_instances,m.possible_instances)))return 'Duplicate existing shared relationship';
 if(accepted.some(x=>x.record_type==='shared_root'&&x.action!=='retire'&&sameSet(x.possible_instances,m.possible_instances)))return 'Duplicate shared relationship in this assessment';
 return null;
}
// The existing schema already expresses explicit evidence roles. On any claim change,
// only explicitly re-cited support/challenge applies to the new claim. Do not infer equivalence.
export function applyLearnerMemory(state,assessment,currentId){
 const original=state.records,working={...state,records:clone(original)},oldById=new Map(original.map(r=>[r.id,r]));
 const changes=historicalApply(working,assessment,currentId);
 for(const [i,c] of changes.entries()){
  const m=assessment.memory_decisions[i],r=working.records.find(x=>x.id===c.id),old=oldById.get(c.id);
  const before=clone(old?.evidence??empty()),priorVersion=old?.evidence_version??null;
  const sameClaim=!!old&&old.claim===m.claim&&sameSet(old.topics,m.topics)&&sameSet(old.possible_instances,m.possible_instances);
  // Legacy evidence is preserved as historical on first update; its role-to-claim association was not versioned.
  const next=sameClaim&&priorVersion?clone(before):empty();
  if(!sameClaim||!priorVersion)next.historical_context=[...new Set(Object.values(before).flat())];
  for(const k of roles)next[k]??=[];
  for(const e of m.evidence){for(const k of roles)next[k]=next[k].filter(id=>id!==e.id);next[e.role].push(e.id);}
  r.evidence=next;r.evidence_version=c.version;
  const saved=r.revisions.at(-1);saved.before_evidence=before;saved.after_evidence=clone(next);saved.prior_evidence_version=priorVersion;saved.legacy_before_roles_unverified=!!old&&!priorVersion;
  Object.assign(c,{before_evidence:before,after_evidence:clone(next),prior_evidence_version:priorVersion,legacy_before_roles_unverified:!!old&&!priorVersion});
  if(r.type==='shared_root'){
   // Pin versions that A actually saw, not same-turn changes it could not yet inspect.
   r.root_dependencies=r.possible_instances.map(id=>({id,record_version:recordVersion(oldById.get(id)),status:oldById.get(id)?.status??'missing'}));
   saved.root_dependencies=clone(r.root_dependencies);c.root_dependencies=clone(r.root_dependencies);
  }
 }
 state.records=working.records;state.version=working.version;return changes;
}
