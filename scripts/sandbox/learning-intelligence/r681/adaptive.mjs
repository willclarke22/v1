import {compose} from './composition.mjs';
export function continuationCandidate(state,eventId,automatic=false){
 const e=state.events.find(e=>e.id===eventId),a=state.artifacts[e?.artifact_id],turn=state.turns.findLast(t=>t.topic_id===a?.topic_id&&state.artifacts[t.variants?.bx]),root=state.artifacts[turn?.variants?.bx];
 const later=turn?state.turns.slice(state.turns.indexOf(turn)+1).filter(t=>t.topic_id===a?.topic_id):[];
 if(later.some(t=>t.trigger?.source_turn_id!==turn.id||t.variants?.bx))throw Error('Select a saved completion from the latest active experience.');
 if(!e||e.type!=='probe_submit'||!a||!root||a.turn_id!==turn.id||e.artifact_sha256!==a.content_sha256||!compose(state,root).cues.some(c=>c.artifact_id===a.id&&c.cue_id===e.cue_id))throw Error('Select a saved completion from the latest active experience.');
 const current=state.observations.find(o=>o.id===e.id&&o.topic_id===a.topic_id);if(!current||!state.topics.some(t=>t.id===a.topic_id))throw Error('Saved observation missing');
 const point=(a.adaptive_points??[]).find(p=>p.id===e.details?.adaptive_point_id&&p.cue_id===e.cue_id);
 const key=turn.id+':'+(point?.id??String(e.details?.probe_id??e.details?.probe??e.cue_id));
 if(state.turns.some(t=>t.trigger?.event_id===e.id||t.trigger?.decision_key===key))throw Error('This decision point has already been continued.');
 const plan=compose(state,root),sameComposition=d=>d?.composition_root===e.details?.composition_root&&JSON.stringify(d?.composition_revision_ids??null)===JSON.stringify(e.details?.composition_revision_ids??null);
 const start=point&&state.events.slice(0,state.events.indexOf(e)).findLast(v=>v.artifact_id===a.id&&v.artifact_sha256===a.content_sha256&&v.cue_id===e.cue_id&&['probe_start','probe_submit'].includes(v.type)&&v.details?.adaptive_point_id===point.id&&v.details?.visit_id===e.details?.visit_id&&sameComposition(v.details));
 if(automatic&&(e.details?.composition_root!==undefined||e.details?.composition_revision_ids!==undefined)&&(e.details?.composition_root!==root.id||JSON.stringify(e.details?.composition_revision_ids)!==JSON.stringify(plan.revision_ids)))throw Error('Automatic continuation requires the currently active composition.');
 if(automatic&&(!point||start?.type!=='probe_start'||((a.adaptive_contract||a.revision?.adaptive_contract)&&(!e.details?.probe_id||start.details?.probe_id!==e.details.probe_id))))throw Error('Automatic continuation requires a declared decision point and matching saved activity start on the active composition.');
 return {event:e,artifact:a,topic:state.topics.find(t=>t.id===a.topic_id),current,point:point??null,decision_key:key,source_turn_id:turn.id};
}
export function availableContinuation(state){for(const e of [...state.events].reverse()){if(e.type!=='probe_submit')continue;try{const c=continuationCandidate(state,e.id);return {event_id:e.id,artifact_id:e.artifact_id,adaptive:(()=>{try{continuationCandidate(state,e.id,true);return true;}catch{return false;}})(),source_turn_id:c.source_turn_id};}catch{}}return null;}
