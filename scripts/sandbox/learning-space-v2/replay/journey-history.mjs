// Read-only, topic-scoped projection. Exact learner messages and recorded responses,
// not private model interpretations or executable source.
import {createHash} from 'node:crypto';
const arr=v=>Array.isArray(v)?v:[];
const idFor=(s,t)=>'live-'+createHash('sha256').update(JSON.stringify([s.learner,t.id])).digest('hex').slice(0,32);
const text=v=>typeof v==='string'?v:null;
// Generated scene reports may contain arbitrary keys. Expose only recorded interaction
// fields as inert JSON; never expose arbitrary state, source, provider requests or secrets.
const safe=(v,depth=0)=>{if(depth>8)return '[nested detail omitted]';if(v===null||typeof v==='boolean'||typeof v==='number')return v;if(typeof v==='string')return v.slice(0,12000);if(Array.isArray(v))return v.slice(0,100).map(x=>safe(x,depth+1));if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!/(token|secret|password|credential|api[_-]?key|authorization|source_code|html_fragment|raw_response|^code$)/i.test(k)).slice(0,100).map(([k,x])=>[k,safe(x,depth+1)]));return null;};
const fields=(v,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(v??{},k)).map(k=>[k,safe(v[k])]));
export function journeyHistory(state,experienceId,entry){
 if(state?.mode!=='real'||state.learner!=='space-live')throw Error('Not the live learner session');
 const topic=arr(state.topics).find(t=>idFor(state,t)===experienceId);if(!topic)throw Error('Unknown learner topic');
 if(entry&&(entry.id!==experienceId||entry.topicId!==topic.id))throw Error('Mismatched saved experience');
 const chapters=new Map(arr(entry?.chapters).map(c=>[c.id,c]));const observations=new Map(arr(state.observations).map(o=>[o.id,o]));
 const events=arr(state.events),artifacts=state.artifacts??{},turns=arr(state.turns).filter(t=>t.topic_id===topic.id);
 const rows=turns.map(t=>{const root=t.variants?.bx??null,a=artifacts[root],c=chapters.get(root),o=observations.get(t.original_observation_id??t.observation_id);const matches=events.filter(e=>root&&(e.details?.composition_root===root||artifacts[e.artifact_id]?.turn_id===t.id||e.artifact_id===root));
 const interactions=matches.filter(e=>['probe_submit','probe_start','hint','reveal','feedback'].includes(e.type)).map(e=>({...fields(e,['id','at','type','cue_id','artifact_id','artifact_sha256']),details:fields(e.details,['task','response','answer','choice','selection','first_choices','outcome','reason','note','support_history','probe_id','adaptive_point_id','composition_time','composition_revision_ids'])}));
 return {id:t.id,kind:t.trigger?.kind??'unknown',message:o?.kind==='human_learner_utterance'?text(o.text):['human_message','human_followup'].includes(t.trigger?.kind)?text(t.learner):null,source_turn_id:t.trigger?.source_turn_id??null,trigger_event_id:t.trigger?.event_id??null,artifact_id:root,root_sha256:c?.root_sha256??a?.content_sha256??null,title:c?.title??a?.title??'No saved chapter',playable:!!c,created_at:a?.created_at??null,clarification:t.clarification?{prompt:text(t.clarification.question?.prompt),response:fields(t.clarification.response,['selection','value','answered_at'])}:null,transcript:arr(c?.cues).map(n=>({cue_id:n.cue_id,text:n.text,start:n.start,end:n.end})),interactions,scene_actions:matches.filter(e=>e.type==='scene_action').length,revisions:arr(state.revisions).filter(x=>x.turn_id===t.id||x.parent_artifact_id===root).map(x=>({...fields(x,['id','created_at','parent_artifact_id','artifact_id','target_cue_ids']),active:arr(c?.revision_ids).includes(x.id)}))};});
 const history=arr(state.discovery?.history);const questionById=new Map(history.filter(h=>h.question?.id).map(h=>[h.question.id,h.question]));
 const discovery=history.filter(h=>['question','response','dismissed','skipped','superseded'].includes(h.kind)).flatMap(h=>{const q=h.question??questionById.get(h.question_id);if(!arr(q?.focus_topic_ids).includes(topic.id))return [];const obs=observations.get(h.observation_id);return [{...fields(h,['kind','question_id','created_at','selection','value','reason']),question_id:q.id,prompt:text(q.prompt),options:arr(q.options).map(x=>fields(x,['id','label','text'])),response:obs?.conditions?.discovery_receipt?fields(obs.conditions.discovery_receipt,['selection','value','interaction']):null}];});
 return {schema:'myway-journey-history-v1',experience_id:experienceId,topic_id:topic.id,title:topic.title,turns:rows,discovery,unassigned_discovery_count:history.filter(h=>h.kind==='question'&&!arr(h.question?.focus_topic_ids).length).length};
}
