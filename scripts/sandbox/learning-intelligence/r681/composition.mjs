// Cue references only: no assumptions about the generated visual medium.
export function eligibleRevisions(state,root){return (state.revisions??[]).filter(r=>{const a=state.artifacts[r.artifact_id];return r.parent_artifact_id===root.id&&r.parent_sha256===root.content_sha256&&a?.parent_id===root.id&&r.screen?.allowed!==false&&Array.isArray(r.target_cue_ids)&&r.target_cue_ids.length&&a.narration?.length===r.target_cue_ids.length&&a.narration.every((n,i)=>n.id===r.target_cue_ids[i])&&r.target_cue_ids.every((id,i,ids)=>root.narration.findIndex(n=>n.id===id)>=0&&(!i||root.narration.findIndex(n=>n.id===id)===root.narration.findIndex(n=>n.id===ids[i-1])+1));});}
export function selectedRevisions(state,root){const all=eligibleRevisions(state,root),explicit=state.compositions?.[root.id]?.revision_ids;const wanted=Array.isArray(explicit)?explicit:all.map(r=>r.id);let selected=[];for(const id of wanted){const r=all.find(r=>r.id===id);if(!r)continue;selected=selected.filter(x=>!x.target_cue_ids.some(c=>r.target_cue_ids.includes(c)));selected.push(r);}return selected;}
export function compose(state,root){const chosen=selectedRevisions(state,root);return {root_id:root.id,root_sha256:root.content_sha256,revision_ids:chosen.map(r=>r.id),cues:root.narration.map(n=>{const r=chosen.find(r=>r.target_cue_ids.includes(n.id));const a=r?state.artifacts[r.artifact_id]:root;return {cue_id:n.id,artifact_id:a.id,artifact_sha256:a.content_sha256,revision_id:r?.id??null};})};}
export function selectRevision(state,root,id,enabled){const all=eligibleRevisions(state,root),r=all.find(r=>r.id===id);if(!r)throw Error('Revision not eligible for composition');const before=selectedRevisions(state,root).map(r=>r.id);let ids=before.filter(x=>x!==id);if(enabled)ids.push(id);else if(before.includes(id)&&r.implementation_mode==='integrated'&&Array.isArray(r.previous_active_revision_ids)){ids=[...r.previous_active_revision_ids,...ids];}state.compositions??={};state.compositions[root.id]={revision_ids:ids};const plan=compose(state,root);state.compositions[root.id].revision_ids=plan.revision_ids;state.composition_history??=[];state.composition_history.push({root_id:root.id,root_sha256:root.content_sha256,revision_id:id,enabled,previous_revision_ids:before,revision_ids:plan.revision_ids,at:new Date().toISOString()});return plan;}
export function timedPlan(plan,state,resources){let global=0;const timings={};for(const id of new Set(plan.cues.map(c=>c.artifact_id))){let local=0;timings[id]=state.artifacts[id].narration.map(n=>{const duration=resources[id]?.[n.id]?.duration??Math.max(3,n.text.length/14);if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid duration');const x={id:n.id,local,duration};local+=duration;return x;});}const cues=plan.cues.map(c=>{const t=timings[c.artifact_id].find(n=>n.id===c.cue_id);const v={...c,start:global,end:global+t.duration,local_start:t.local,local_end:t.local+t.duration};global=v.end;return v;});return {...plan,cues,total:global};}
export function atTime(plan,t){return plan.cues.find(c=>t<c.end-1e-7)??plan.cues.at(-1);}
export function sourceTime(c,t){return Math.max(c.local_start,Math.min(c.local_end,c.local_start+t-c.start));}


// Shared by the research workbench and the immersive learner player.
// BEGIN SCENE_RENDER_SCHEDULER
export function createSceneRenderScheduler({now,delay,cancel,isActive,send,interval=20}){
 let pending=null,timer=null,lastSent=-Infinity,lastKey=null,lastChannel=null;
 function drain(){timer=null;if(!pending)return;const job=pending;if(!isActive(job)){pending=null;return;}const wait=interval-(now()-lastSent);if(wait>0){timer=delay(drain,Math.ceil(wait));return;}pending=null;const key=JSON.stringify(job.details);if(job.channel===lastChannel&&key===lastKey&&now()-lastSent<200)return;lastSent=now();lastKey=key;lastChannel=job.channel;send(job);}
 function request(job){pending=job;if(timer===null)drain();}
 function clear(){if(timer!==null)cancel(timer);timer=null;pending=null;}
 return {request,clear};
}
// END SCENE_RENDER_SCHEDULER

// R6.9.4B.9A: transport-only exploration lifecycle. No evidence is inferred here.
export function createExplorationController(){
 let epoch=0,held=null,pending=null;const seen=new Set();
 const reset=()=>{epoch++;held=null;pending=null;seen.clear();};
 const dismiss=()=>{held=null;pending=null;};
 const cancelPending=()=>{pending=null;};
 const finishNarration=()=>{if(!pending||held)return false;held=pending;pending=null;return true;};
 function request(m,{cueId,canHold,canRelease,deferHold=false}){
  if(!m||m.epoch!==epoch||m.cueId!==cueId||typeof m.id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(m.id))return null;
  if(m.command==='hold'&&canHold&&!held&&!pending&&!seen.has(m.id)&&seen.size<8){seen.add(m.id);if(deferHold){pending=m.id;return 'queued';}held=m.id;return 'hold';}
  if(m.command==='release'&&canRelease&&held===m.id){held=null;return 'release';}
  return null;
 }
 return {reset,dismiss,request,cancelPending,finishNarration,get epoch(){return epoch;},get held(){return held;},get pending(){return pending;}};
}
