// Host-owned evidence/provenance. A2 proposes tests; A1 alone adjudicates conceptual records.
import {createHash} from 'node:crypto';
import {recordVersion} from './learner-memory.mjs';
// A raw version may be null on legacy records; a stable claim/status/topic hash also protects them.
export const investigationIdentity=r=>r?createHash('sha256').update(JSON.stringify([r.id,r.type,r.claim,r.status,r.topics,r.possible_instances??[],recordVersion(r)])).digest('hex'):null;
const validCandidate=(id,input,state)=>{
 const c=input.memory_candidates.find(x=>x.id===id),r=state.records.find(x=>x.id===id);
 return c&&r&&r.status!=='historical'&&recordVersion(r)===c.record_version&&investigationIdentity(r)===c.investigation_identity?{c,r}:null;
};
export function bindTargets(targets,input,state){
 if(targets.length>2||new Set(targets.map(t=>t.record_id)).size!==targets.length)throw Error('Discovery accepts at most two distinct hypothesis targets');
 return targets.map(t=>{
  const found=validCandidate(t.record_id,input,state);
  if(!found||t.support_if.length>500||t.challenge_if.length>500||t.support_if.trim()===t.challenge_if.trim())throw Error('Invalid discovery hypothesis target');
  return {...t,record_version:found.c.record_version,record_identity:found.c.investigation_identity,claim:found.c.current_claim,record_type:found.c.type,prediction_not_observation:true};
 });
}
export function assessHypotheses(rows,current,input,state){
 const accepted=[],rejected=[],seen=new Set();
 for(const [index,a] of rows.entries()){
  const f=validCandidate(a.record_id,input,state),target=current?.conditions?.discovery_investigation?.targets?.find(t=>t.record_id===a.record_id);
  if(!current||index>=2||seen.has(a.record_id)||!f||a.rationale.length>650||!a.evidence_ids.includes(current.id)||new Set(a.evidence_ids).size!==a.evidence_ids.length||a.evidence_ids.some(id=>!input.allowed_evidence_ids.includes(id))||target&&(target.record_version!==f.c.record_version||target.record_identity!==f.c.investigation_identity)){
   rejected.push({index,error:'Missing current evidence, invalid or changed hypothesis target, duplicate or out of scope'});continue;
  }
  seen.add(a.record_id);
  accepted.push({...a,record_version:f.c.record_version,record_identity:f.c.investigation_identity,claim:f.c.current_claim,record_type:f.c.type,planned:!!target,provisional:true,interpretation_not_evidence:true});
 }
 if(current&&accepted.length){
  const p=current.conditions.discovery_investigation??={targets:[],predictions_not_evidence:true,interpretations_not_evidence:true};
  p.assessments=accepted;
 }
 return {accepted,rejected};
}
export function knownImage(input,id){const inv=input.visual_resources;return !!inv&&[...inv.styles.filter(s=>s.poster_candidate),...inv.references,...inv.chapters].some(r=>r.id===id);}
export function inspectionPacket(ids,input,state,resources){
 if(ids.length>2||new Set(ids).size!==ids.length||ids.some(id=>!knownImage(input,id)))throw Error('Unknown or excessive discovery inspection IDs');
 const images=[],unavailable=[];for(const id of ids){try{
  const r=resources.resolve(state,id);
  if(r.descriptor.id!==id||r.descriptor.mime!=='image/jpeg'||r.bytes.length>2*1024*1024)throw Error('Invalid discovery media');
  images.push({media:r.descriptor,data:r.bytes.toString('base64')});
 }catch(e){unavailable.push({id,reason:String(e.message).slice(0,200)});}}
 return {images,unavailable};
}
