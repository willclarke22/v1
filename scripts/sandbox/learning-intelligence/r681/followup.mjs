import {compose} from './composition.mjs';
export function validateFollowup(state,anchor){
 if(!anchor||typeof anchor!=='object'||Array.isArray(anchor))throw Error('Missing follow-up context');
 const root=state.artifacts[anchor.composition_root];
 const topic=state.topics.find(t=>t.id===root?.topic_id);
 const turn=topic&&state.turns.findLast(t=>t.topic_id===topic.id&&state.artifacts[t.variants?.bx]);
 if(!root||root.parent_id||root.variant!=='bx'||!topic||turn?.variants?.bx!==root.id)throw Error('Follow-up must start from the latest chapter of this topic');
 const plan=compose(state,root);
 if(JSON.stringify(plan.revision_ids)!==JSON.stringify(anchor.composition_revision_ids)||!plan.cues.some(c=>c.artifact_id===anchor.artifact_id&&c.artifact_sha256===anchor.artifact_sha256&&c.cue_id===anchor.cue_id))throw Error('Follow-up context changed; reopen the chapter');
 return {topic,turn,root,trigger:{kind:'human_followup',composition_root:root.id,source_turn_id:turn.id,artifact_id:anchor.artifact_id,artifact_sha256:anchor.artifact_sha256,cue_id:anchor.cue_id,composition_revision_ids:plan.revision_ids}};
}
