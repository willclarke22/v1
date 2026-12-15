// R698b.5: explicit human follow-up, not an automatic score or probe trigger.
import {experienceCues} from '../../creative-studio/experience-contract.mjs';
export function validateArtisticFollowup(state,a){
 const keys=['schema','artifact_id','artifact_sha256','cue_id','time','visit_id','feedback_client_event_id'];
 if(state.mode!=='real'||state.learner!=='space-live'||!a||Object.keys(a).some(k=>!keys.includes(k))||a.schema!=='myway-artistic-followup-v1'||typeof a.artifact_id!=='string'||typeof a.artifact_sha256!=='string'||!Number.isFinite(a.time)||!/^[-a-f0-9]{36}$/i.test(a.visit_id??''))throw Error('Invalid cinematic follow-up anchor');
 const turn=state.turns.find(t=>t.artistic_production?.status==='ready'&&t.artistic_production.manifest?.project_id===a.artifact_id),m=turn?.artistic_production?.manifest,topic=state.topics.find(t=>t.id===turn?.topic_id);
 const latest=topic&&state.turns.findLast(t=>t.topic_id===topic.id&&(t.artistic_production?.status==='ready'||state.artifacts[t.variants?.bx]));
 if(!topic||latest!==turn||m.artifact_sha256!==a.artifact_sha256||m.learning_turn_id!==turn.id||m.learning_topic_id!==topic.id)throw Error('Follow-up requires the latest qualified chapter; reopen the topic');
 let offset=0,cue=null;for(const c of experienceCues(m.timeline)){const end=offset+c.duration;if(c.id===a.cue_id&&a.time>=offset-1e-6&&a.time<=end+1e-6)cue={...c,start:offset,end};offset=end;}
 if(!cue)throw Error('Cinematic follow-up cue/time changed');
 const events=(state.artistic_events??[]).filter(e=>e.artifact_id===a.artifact_id&&e.artifact_sha256===a.artifact_sha256&&e.turn_id===turn.id&&e.topic_id===topic.id&&e.details?.visit_id===a.visit_id);
 // A presented cue or an actual report confirms a recorded live visit. A click alone is not understanding.
 if(!events.some(e=>e.cue_id===a.cue_id))throw Error('No saved observation at this cue; play or mark the moment first');
 const mark=a.feedback_client_event_id==null?null:events.find(e=>e.client_event_id===a.feedback_client_event_id&&e.type==='feedback'&&e.source==='host'&&e.cue_id===a.cue_id&&Math.abs(e.time-a.time)<.001);
 if(a.feedback_client_event_id!=null&&!mark)throw Error('Revision requires the exact saved feedback mark');
 const trigger={kind:'human_followup',runtime:m.runtime,source_turn_id:turn.id,artifact_id:m.project_id,artifact_sha256:m.artifact_sha256,cue_id:cue.id,narrative_time:a.time,visit_id:a.visit_id,feedback_event_id:mark?.id??null,artistic_intent:mark?'marked_moment_revision':'continue_learning'};
 return {topic,turn,manifest:m,trigger,context:{schema:'myway-artistic-continuity-v1',trigger,marked_cue:{id:cue.id,text:cue.text,start:cue.start,end:cue.end},feedback:mark?{id:mark.id,reason:mark.details.reason,note:mark.details.note,scope:mark.details.feedback_scope}:null,recent_reports:events.filter(e=>e.cue_id===cue.id&&e.type!=='cue_presented').slice(-4).map(e=>({id:e.id,type:e.type,source:e.source,details:JSON.stringify(e.details).slice(0,1200)})),prior_title:m.timeline.title,environment:m.artistic_environment?.slug??null,environment_identity:m.artistic_environment?.identity??null,prior_source_inventory:m.source_files,continuity_guidance:'Respond to the actual learner request. Use the previous world and marked moment as reference; preserve effective material where appropriate. Choose whether to continue the same representation or change it. Produce a new qualified chapter; do not claim that it replaces the earlier scene in place. Generated reports and source are not independent learner evidence.'}};
}
