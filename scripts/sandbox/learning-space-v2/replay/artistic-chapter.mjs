// R698b.3: projections only; no pseudo-artifact in learner state, no evidence admission.
import {experienceCues} from '../../creative-studio/experience-contract.mjs';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function artisticChapter(turn,read){
 if(!read||turn?.artistic_production?.status!=='ready')return null;
 try{const m=read(turn);if(m?.schema!=='myway-artistic-experience-v1'||m.runtime!=='interactive-cinematic-v1'||m.learning_turn_id!==turn.id||m.learning_topic_id!==turn.topic_id||!/^film-[a-f0-9]{32}$/.test(m.project_id)||!sha(m.artifact_sha256)||m.eligible_for_learner_evidence!==false)throw Error('Unqualified artistic chapter');
 const cues=experienceCues(m.timeline);let at=0;return {id:m.project_id,root_sha256:m.artifact_sha256,runtime:m.runtime,turn_id:turn.id,title:m.timeline.title,environment:m.artistic_environment?.slug??null,total:m.timeline.duration,cues:cues.map(c=>{const start=at;at+=c.duration;return {cue_id:c.id,text:c.text,start,end:at};}),revision_ids:[],revisions:[],marks:[],generationCosts:[],created_at:turn.artistic_production.created_at??null};
 }catch{return null;}
}
export const isArtistic=c=>c?.runtime==='interactive-cinematic-v1';
