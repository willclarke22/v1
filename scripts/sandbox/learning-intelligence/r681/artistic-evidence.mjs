// R698b.4: cinematic observations, not legacy artifacts or automatic continuation triggers.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {experienceCues,validateExperienceAction,validateExperienceSnapshot} from '../../creative-studio/experience-contract.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const keys=(x,allowed)=>obj(x)&&Object.keys(x).every(k=>allowed.includes(k));
const types=['cue_presented','scene_action','probe_start','probe_submit','hint','reveal','feedback'];
export function normalizeArtisticEvidence(m,raw){
 if(m?.schema!=='myway-artistic-experience-v1'||m.runtime!=='interactive-cinematic-v1'||m.eligible_for_learner_evidence!==false||!/^film-[a-f0-9]{32}$/.test(m.project_id)||!/^[a-f0-9]{64}$/.test(m.artifact_sha256)||typeof m.learning_turn_id!=='string'||typeof m.learning_topic_id!=='string')throw Error('Not a qualified learning artifact');
 if(!keys(raw,['schema','artifact_id','artifact_sha256','turn_id','topic_id','visit_id','client_event_id','cue_id','type','time','world_time','epoch','phase','details'])||raw.schema!=='myway-artistic-observation-v1'||raw.artifact_id!==m.project_id||raw.artifact_sha256!==m.artifact_sha256||raw.turn_id!==m.learning_turn_id||raw.topic_id!==m.learning_topic_id||!uuid(raw.visit_id)||!uuid(raw.client_event_id)||!types.includes(raw.type)||!Number.isSafeInteger(raw.epoch)||raw.epoch<1||raw.epoch>100000||!Number.isFinite(raw.time)||!Number.isFinite(raw.world_time)||raw.world_time<0||raw.world_time>86400||!['playing','paused','exploring','ended','ready'].includes(raw.phase))throw Error('Invalid artistic observation identity');
 let start=0,found=null;for(const c of experienceCues(m.timeline)){const end=start+c.duration;if(c.id===raw.cue_id)found={...c,start,end};start=end;}
 if(!found||raw.time<found.start-1e-6||raw.time>found.end+1e-6||raw.time<0||raw.time>m.timeline.duration+1e-6)throw Error('Stale artistic cue or narrative time');
 const d=raw.details;let details,source;
 if(raw.type==='cue_presented'){
  if(!keys(d,['document_visible','possible_exposure_only','presentation_mode'])||d.document_visible!==true||d.possible_exposure_only!==true||d.presentation_mode!=='visual'||!['playing','exploring'].includes(raw.phase))throw Error('Invalid cinematic presentation report');
  source='host';details={document_visible:true,possible_exposure_only:true,presentation_mode:'visual'};
 }else if(raw.type==='feedback'){
  if(!keys(d,['reason','note','feedback_scope'])||!['lost','bored'].includes(d.reason)||typeof d.note!=='string'||d.note.length>1000||!['visuals','explanation','both'].includes(d.feedback_scope))throw Error('Invalid cinematic feedback');
  source='host';details={reason:d.reason,note:d.note,feedback_scope:d.feedback_scope};
 }else{
  if(raw.phase!=='exploring'||Math.abs(raw.time-found.end)>.001||!keys(d,['action','snapshot','frame_seq'])||!keys(d.action,['type','kind','interactionId','value'])||d.action.type!==raw.type||!Number.isSafeInteger(d.frame_seq)||d.frame_seq<1)throw Error('Invalid cinematic exploration');
  const action=validateExperienceAction({type:raw.type,details:{kind:d.action.kind,interactionId:d.action.interactionId,value:d.action.value,epoch:raw.epoch,cueId:raw.cue_id}},{phase:raw.phase,epoch:raw.epoch,cueId:raw.cue_id},found);
  if(!action||raw.type==='probe_submit'&&action.kind!==found.event)throw Error('Undeclared cinematic interaction');
  const snap=d.snapshot===null?null:validateExperienceSnapshot(d.snapshot);if(d.snapshot!==null&&!snap)throw Error('Invalid cinematic snapshot');
  source='generated_unverified';details={action:action.kind,interaction_id:action.interactionId,value:action.value,frame_seq:d.frame_seq,snapshot:snap,snapshot_unverified:true,exploration_prompt:found.prompt,expected_event:found.event};
 }
 if(Buffer.byteLength(JSON.stringify(details))>16000)throw Error('Cinematic details too large');
 // Canonical raw form for durable inbox replay and exact duplicate validation.
 return {schema:raw.schema,artifact_id:m.project_id,artifact_sha256:m.artifact_sha256,turn_id:m.learning_turn_id,topic_id:m.learning_topic_id,visit_id:raw.visit_id,client_event_id:raw.client_event_id,cue_id:found.id,type:raw.type,time:Math.min(found.end,Math.max(found.start,raw.time)),world_time:raw.world_time,epoch:raw.epoch,phase:raw.phase,details:structuredClone(d)};
}
export function artisticExposure(state,turnId){
 const t=state.turns.find(t=>t.id===turnId),m=t?.artistic_production?.manifest;if(!m||t.artistic_production.status!=='ready')return [];
 const reports=(state.artistic_events??[]).filter(e=>e.turn_id===turnId&&e.artifact_id===m.project_id&&e.artifact_sha256===m.artifact_sha256&&e.type==='cue_presented'&&e.source==='host');
 const seen=new Set(reports.map(e=>e.cue_id));return [{artifact_id:m.project_id,artifact_sha256:m.artifact_sha256,variant:'artistic',revision_of:null,chosen:true,presented_cues:experienceCues(m.timeline).filter(c=>seen.has(c.id)).map(c=>({id:c.id,text:c.text,presentation_modes:['visual']})),presentation_is_not_attention:true}];
}
export function recordArtisticEvidence(state,m,raw){
 if(state.mode!=='real'||state.learner!=='space-live')throw Error('Only live human learning may record cinematic evidence');
 const v=normalizeArtisticEvidence(m,raw),t=state.turns.find(t=>t.id===v.turn_id&&t.topic_id===v.topic_id);if(t?.artistic_production?.status!=='ready'||!isDeepStrictEqual(t.artistic_production.manifest,m))throw Error('Cinematic turn mismatch');
 const events=state.artistic_events??[],existing=events.find(e=>e.client_event_id===v.client_event_id);
 if(existing){if(!isDeepStrictEqual(existing.raw,v))throw Error('Conflicting cinematic event identity');return {event:existing,new_event:false};}
 if(state.events.some(e=>e.client_event_id===v.client_event_id))throw Error('Conflicting legacy event identity');
 if(events.length>=50000)throw Error('Cinematic evidence storage limit; export before further recording');
 const id='ev-art-'+hash([state.learner,v.artifact_id,v.visit_id,v.client_event_id]),source=v.type==='feedback'||v.type==='cue_presented'?'host':'generated_unverified',d=v.details;
 const details={...(source==='generated_unverified'?{action:d.action.kind,interaction_id:d.action.interactionId,value:d.action.value,frame_seq:d.frame_seq,snapshot:d.snapshot,snapshot_unverified:true}:d),visit_id:v.visit_id,composition_root:v.artifact_id,composition_time:v.time,world_time:v.world_time,epoch:v.epoch,phase:v.phase,automatic_continuation_eligible:false,not_mastery:true};
 const e={id,at:new Date().toISOString(),client_event_id:v.client_event_id,artifact_id:v.artifact_id,artifact_sha256:v.artifact_sha256,turn_id:v.turn_id,topic_id:v.topic_id,cue_id:v.cue_id,type:v.type,source,time:v.time,details,raw:v};
 const cue=experienceCues(m.timeline).find(c=>c.id===v.cue_id);state.artistic_events=events;events.push(e);
 if(v.type!=='cue_presented'){
  const report=source==='host'?{reason:d.reason==='lost'?'I got lost':'I got bored',note:d.note,feedback_scope:d.feedback_scope,cue_id:v.cue_id,narrative_time:v.time}:{type:v.type,action:d.action.kind,interaction_id:d.action.interactionId,reported_value:d.action.value,reported_snapshot:d.snapshot,unverified:true,exploration_prompt:cue.prompt,declared_event:cue.event};
  const summary=JSON.stringify(report).slice(0,3000);state.observations.push({id,topic_id:v.topic_id,kind:source==='host'?'human_teaching_experience_feedback':'generated_scene_report',text:summary,compact_index_text:JSON.stringify({...report,reported_snapshot:undefined}).slice(0,1000),conditions:{event_id:id,artifact_id:v.artifact_id,artifact_sha256:v.artifact_sha256,turn_id:v.turn_id,cue_id:v.cue_id,visit_id:v.visit_id,narrative_time:v.time,world_time:v.world_time,epoch:v.epoch,runtime:m.runtime,source,unscored:true,not_mastery:true,automatic_continuation_eligible:false,generated_report_not_independent_truth:source!=='host',feedback_about_experience_not_deficit:v.type==='feedback'},teaching_exposure_before_attempt:artisticExposure(state,v.turn_id),preceding_probe_events:events.filter(p=>p.id!==id&&p.artifact_id===v.artifact_id&&p.details.visit_id===v.visit_id&&p.details.epoch===v.epoch&&p.cue_id===v.cue_id&&['probe_start','hint','reveal','probe_submit'].includes(p.type)).slice(-6).map(p=>({id:p.id,type:p.type,details:p.details})),not_human_ground_truth:source!=='host'});
 }
 return {event:e,new_event:true};
}
