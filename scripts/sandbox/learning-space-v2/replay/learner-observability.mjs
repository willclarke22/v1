import {dependencyState} from '../../learning-intelligence/r681/learner-memory.mjs';
// Read-only projection of the authoritative saved R681 state, never a learner model.
import {createHash} from 'node:crypto';
import fs from 'node:fs';import path from 'node:path';
import {checkedPath} from './library.mjs';
const arr=v=>Array.isArray(v)?v:[];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
// Only named fields cross the bridge; never send provider requests, raw responses,
// executable source, credentials, embedding vectors, or internal bridge tokens.
const privateKey=/^(?:.*(?:token|secret|password|credential|api[_-]?key|authorization).*|raw_response|raw|html_fragment|source_code|vector|vectors|request|response|prompt|schema)$/i;
function clean(v){if(Array.isArray(v))return v.map(clean);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!privateKey.test(k)).map(([k,x])=>[k,k==='embedding'?pick(x,['provider','dimension','requested','cache_hits','embedded_now','real_local_service','lexical_fallback']):clean(x)]));return v??null;}
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj(v),k)).map(k=>[k,clean(v[k])]));
const count=(items,key)=>{const m=new Map();for(const item of items){const k=String(key(item)??'unknown');m.set(k,(m.get(k)??0)+1);}return Array.from(m,([kind,count])=>({kind,count})).sort((a,b)=>b.count-a.count||a.kind.localeCompare(b.kind));};
export function failedRevisionSummaries(output,sid){
 const dir=path.join(output,'real',sid);if(!fs.existsSync(dir))return [];const safe=checkedPath(output,'real',sid);
 const read=name=>{try{const file=checkedPath(safe,name),st=fs.lstatSync(file);if(!st.isFile()||st.size>32*1024*1024)return null;return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return null;}};
 const ledger=arr(read('accounting.json')),legacy=read('billing-recovery.json');
 return fs.readdirSync(safe).filter(n=>/^rev-[a-f0-9-]{36}-failed-trace\.json$/.test(n)).sort().map(n=>{
  const id=n.replace('-failed-trace.json',''),t=read(n);if(!t||t.revision_id!==id)return {id,unavailable:true};
  const receipt=read(id+'-recovery.json')??(legacy?.revision_id===id?legacy:null),matched=receipt?.revision_id===id&&Number.isSafeInteger(receipt.ledger_index)?ledger[receipt.ledger_index]:null;
  return {id,feedback_event_id:t.feedback_event_id??null,recovery:receipt?.revision_id===id?pick(receipt,['at','reserve_usd','actual_cost','model','ledger_index']):null,calls:arr(t.calls).filter(Boolean).map(c=>({role:c.role??null,status:c.status??null,http_status:c.result?.http_status??(c.status==='failed_no_retry'&&matched?.role===c.role?matched.http_status:null)??(typeof c.error==='string'?Number(c.error.match(/HTTP\s+(\d{3})/i)?.[1])||null:null)}))};
 });
}
export function learnerSnapshot(j,{failedRevisions=[]}={}){
 const s=j?.state;if(!s||s.mode!=='real'||s.learner!=='space-live')throw Error('Not the live learner session');
 const events=arr(s.events),observations=arr(s.observations),byEvent=new Map(events.filter(e=>e?.id).map(e=>[e.id,e])),byObs=new Map(observations.filter(o=>o?.id).map(o=>[o.id,o]));
 const topics=arr(s.topics).filter(t=>typeof t?.id==='string').map(t=>({id:t.id,title:t.title??t.label??t.id,experienceId:'live-'+createHash('sha256').update(JSON.stringify([s.learner,t.id])).digest('hex').slice(0,32)}));
 const records=arr(s.records).filter(r=>r&&typeof r.id==='string').map(r=>({...pick(r,['id','type','claim','topics','possible_instances','status','uncertainty','evidence','revisions','not_ground_truth','evidence_version','root_dependencies']),legacy_evidence_roles_unverified:!r.evidence_version,dependency:clean(dependencyState(r,arr(s.records)))}));
 const ids=new Set();const add=id=>{if(typeof id==='string')ids.add(id);};
 for(const r of records){for(const group of Object.values(obj(r.evidence)))arr(group).forEach(add);for(const change of arr(r.revisions)){add(change?.source_id);for(const e of arr(change?.evidence))add(e?.id);}}
 const turns=arr(s.turns).filter(t=>t&&typeof t.id==='string').map(t=>{
  const a=obj(t.assessment),v=obj(t.assessment_validation),c=obj(t.learner_context),artifact=obj(s.artifacts?.[t.variants?.bx]);
  add(t.observation_id);add(t.trigger?.event_id);arr(a.observed?.evidence_ids).forEach(add);arr(c.allowed_evidence_ids).forEach(add);arr(c.ranked).forEach(x=>add(x?.id));arr(t.focused?.new_ids).forEach(add);for(const change of arr(t.changes)){add(change?.source_id);for(const e of arr(change?.evidence))add(e?.id);}for(const m of arr(a.memory_decisions)){for(const e of arr(m?.evidence))add(e?.id);}
  return {...pick(t,['id','topic_id','learner','trigger','prompt_version','observation_id','variants','failures','delivery_complete','continuity','focused','call_roles','shared_context_sha256','changes']),assessment:t.assessment?pick(a,['observed','interpretation','memory_decisions','learner_brief_for_B']):null,validation:t.assessment_validation?pick(v,['assessment_valid','error','accepted_memory_actions','rejected_memory_actions','proposed_memory_actions']):null,retrieval:t.learner_context?pick(c,['allowed_evidence_ids','coverage','previous_assessments','attempt_context','ranked','memory_candidates']):null,teaching:artifact.id?pick(artifact,['id','title','delivery','teaching_intent','evidence_opportunity','continuation_intent','adaptive_points','visual_summary','limitations','content_sha256','created_at']):null};
 });
 const revisions=arr(s.revisions).filter(r=>r&&typeof r.id==='string').map(r=>{add(r.feedback_event_id);return {...pick(r,['id','turn_id','parent_artifact_id','artifact_id','feedback_event_id','created_at','implementation_mode','decision','screen','target_cue_ids','marked_artifact_id','marked_artifact_sha256']),composition:clean(s.compositions?.[r.parent_artifact_id]??null)};});
 const failed=arr(failedRevisions).filter(Boolean).map(r=>{add(r.feedback_event_id);const e=byEvent.get(r.feedback_event_id);return {...pick(r,['id','feedback_event_id','calls','recovery','unavailable']),topic_id:s.artifacts?.[e?.artifact_id]?.topic_id??null};});
 // Preserve every selected/ranked evidence reference. Group high-frequency scene reports;
 // include recent samples and every explicit feedback/attempt/hint/reveal for inspection.
 const groups=[];for(const topic of topics){const obs=observations.filter(o=>o?.topic_id===topic.id);const es=events.filter(e=>s.artifacts?.[e?.artifact_id]?.topic_id===topic.id);for(const o of obs.slice(-12))add(o.id);for(const o of obs){const e=byEvent.get(o?.id);if(o?.kind!=='generated_scene_report'||['probe_submit','hint','reveal','probe_start'].includes(e?.type))add(o?.id);}
  groups.push({topic_id:topic.id,observations:obs.length,events:es.length,observation_kinds:count(obs,o=>o?.kind),event_types:count(es,e=>e?.type),scene_actions:count(es.filter(e=>e?.type==='scene_action'),e=>e.details?.action??'unspecified')});}
 const evidence=Array.from(ids,id=>{const o=byObs.get(id),e=byEvent.get(id);return {id,observation:o?pick(o,['id','topic_id','kind','text','conditions','teaching_exposure_before_attempt','preceding_probe_events','not_human_ground_truth']):null,event:e?pick(e,['id','at','artifact_id','artifact_sha256','version','source','type','cue_id','time','details']):null};});
 return {schema:'myway-live-learner-observability-v1',session:'space-live',version:s.version??null,topics,turns,records,revisions,failed_revisions:failed,evidence,groups,counts:{observations:observations.length,events:events.length,records:records.length,assessments:turns.filter(t=>t.assessment).length},operation:{pending:!!j.pending,billing_locked:!!j.billingLock,unknown_billing:!!j.costs?.session_unknown,unattributed_count:j.costs?.unattributed_count??null},limits:['Saved state only; in-flight assessments are not shown.','Generated scene reports are unverified, not independent proof of mastery. Presentation is not attention.','Current records are not historical snapshots. Before/after fields are shown only when saved.','Evidence includes referenced observations, explicit feedback/attempts, and recent samples; telemetry counts cover the saved state. Raw source and provider traces remain in the existing research export.']};
}
