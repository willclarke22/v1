// Model-facing selection only. Never alter stored events or evidence identities.
export function evidenceView(state,current){
 const protectedIds=new Set([current.id,...state.records.flatMap(r=>[...(r.evidence?.supports_current??[]),...(r.evidence?.challenges_current??[])])]);
 const events=new Map([...state.events,...(state.artistic_events??[])].map(e=>[e.id,e])), keep=new Set(),episodes=[];let run=[];
 const key=o=>{const e=events.get(o.id),d=e?.details;if(e?.type!=='scene_action'||!d||typeof d.action!=='string'||!d.action.trim()||!d.visit_id)return null;return JSON.stringify([o.topic_id,e.artifact_id,e.artifact_sha256,e.cue_id,d.visit_id,d.composition_root,d.composition_revision_ids,d.action]);};
 function flush(){if(!run.length)return;const n=run.length;const indices=new Set([0,n-1,Math.floor((n-1)/2)]);for(const [i,o] of run.entries())if(indices.has(i)||protectedIds.has(o.id))keep.add(o.id);if(n>3)episodes.push({first_id:run[0].id,last_id:run.at(-1).id,topic_id:run[0].topic_id,artifact_id:events.get(run[0].id).artifact_id,cue_id:events.get(run[0].id).cue_id,action:events.get(run[0].id).details.action.slice(0,100),report_count:n,sampled_ids:run.filter(o=>keep.has(o.id)).map(o=>o.id).slice(0,12),raw_reports_retained:true,not_mastery:true});run=[];}
 for(const o of state.observations){const k=key(o);if(!k){flush();keep.add(o.id);continue;}if(run.length&&key(run[0])!==k)flush();run.push(o);}flush();
 return {observations:state.observations.filter(o=>keep.has(o.id)),episodes};
}
export function omittedSummary(ids){return {omitted_count:ids.length,omitted_sample_ids:ids.slice(0,8),full_history_retained_locally:true};}
