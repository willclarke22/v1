// Explicit recovery of a saved failed X continuation. No learner reassessment,
// no automatic retry, no reusing creative material against a changed composition.
import fs from 'node:fs';import path from 'node:path';
import {sha} from './context.mjs';import {compose} from './composition.mjs';
import {promptVersion} from './role-prompts.mjs';import {expanded,profile,budgets} from './freedom.mjs';
import {renderingCapabilities} from './render-capabilities.mjs';import {X_PROMPT} from './creative-prompts.mjs';
import {validateB,validateX,X_SCHEMA} from './contracts.mjs';import {adaptiveSourceIssue} from './revision-adaptive.mjs';
import {selectManifest} from './resource-bridge.mjs';
import {CREATOR_VERSION,LEGACY_CREATOR_VERSION,CREATOR_ROLE,CREATOR_SCHEMA,CREATOR_BUDGET,creatorPrompt,validateCreation} from './unified-creator.mjs';
import {INSPECTION_VERSION,LEGACY_INSPECTION_VERSION,INSPECTION_PROMPT,INSPECTED_CREATOR_SCHEMA,REVIEW_SCHEMA,createInspected,previewActions} from './creator-inspection.mjs';
import {validateSketch} from './sketch-profile.mjs';
const read=(d,n)=>{const f=path.join(d,n),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink())throw Error('Unexpected recovery file');return JSON.parse(fs.readFileSync(f,'utf8'));};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), raw=c=>typeof c.result?.raw==='string'?JSON.parse(c.result.raw):c.result?.output;
const fail=()=>{throw Error('Saved continuation cannot be resumed safely; its context, trace, or rendering capabilities changed. Ask a new question or revise the existing experience.');};
export function continuationRetryPlan(state,d,eventId){
 const t=state.turns.findLast(t=>t.trigger?.event_id===eventId&&!t.variants?.bx&&t.delivery_complete===false);if(!t||!/^t\d+$/.test(t.id)||![promptVersion,CREATOR_VERSION,INSPECTION_VERSION,LEGACY_CREATOR_VERSION,LEGACY_INSPECTION_VERSION].includes(t.prompt_version)||state.turns.findLast(v=>v.topic_id===t.topic_id)!==t)fail();
 const trigger=t.trigger,e=state.events.find(v=>v.id===eventId),a=state.artifacts[trigger.artifact_id],source=state.turns.find(v=>v.id===trigger.source_turn_id),root=state.artifacts[source?.variants?.bx];if(!e||e.type!=='probe_submit'||!a||!root||a.content_sha256!==trigger.artifact_sha256||e.artifact_sha256!==a.content_sha256||a.turn_id!==source.id||a.topic_id!==t.topic_id||!state.observations.some(o=>o.id===eventId&&o.topic_id===t.topic_id))fail();
 const plan=compose(state,root);if(!plan.cues.some(c=>c.artifact_id===a.id&&c.cue_id===e.cue_id)||e.details?.composition_root!==root.id||!same(e.details?.composition_revision_ids??[],plan.revision_ids))fail();
 const trace=read(d,t.id+'-trace.json'),ledger=read(d,'accounting.json'),calls=trace.calls;if(t.architecture==='unified_creator')return unifiedRetryPlan({state,t,root,e,plan,trace,ledger,calls});if(trace.continuation_event_id!==eventId||trace.prompt_version!==promptVersion||!Array.isArray(calls)||!Array.isArray(ledger)||calls.length<3)fail();
 const x=calls.at(-1),bc=calls.at(-2),sc=calls.find(c=>c.role==='B_SKETCH');if(x.role!=='X_IMPLEMENT'||x.status!=='failed_no_retry'||bc.role!=='B_DESIGN'||bc.status!=='returned'||calls.slice(0,-1).some(c=>c.status!=='returned')||calls.some(c=>c.request?.role!==c.role||c.request?.prompt_version!==promptVersion||sha(c.request)!==c.request_sha256||(c.result&&sha(c.result)!==c.response_sha256)))fail();
 const i=ledger.findIndex((row,i)=>row.request_sha256===x.request_sha256&&row.role==='X_IMPLEMENT'&&i>=calls.length-1&&calls.slice(0,-1).every((c,j)=>{const l=ledger[i-calls.length+1+j];return l?.role===c.role&&l.request_sha256===c.request_sha256&&l.raw_response===c.result?.raw_response&&Number.isFinite(l.estimated_usd);}));if(i<0)fail();
 // The exact original request must be reproducible in this renderer profile.
 const b=validateB(raw(bc)),input=x.request.input,resources=renderingCapabilities();if(b.delivery!=='visual'||!same(input?.B_authoritative,b)||!same(input?.shared?.trigger,trigger)||!same(input?.shared?.previous_experience?.active_composition?.revision_ids,plan.revision_ids)||input?.shared?.available_resources?.external_assets||x.request.prompt!==X_PROMPT+'\nActual available resources: '+JSON.stringify({...resources,external_assets:false})||!same(x.request.schema,X_SCHEMA)||x.request.maxTokens!==budgets.X_IMPLEMENT)fail();
 for(const [k,v] of Object.entries(resources))if(!same(input.shared.available_resources[k],v))fail();
 for(const ref of [input.continuity_source,...(input.active_continuity_sources??[])].filter(Boolean)){if(state.artifacts[ref.artifact_id??ref.id]?.content_sha256!==ref.artifact_sha256||!plan.cues.some(c=>c.artifact_id===(ref.artifact_id??ref.id)))fail();}
 const sketch=input.shared.experiential_sketch??null;if(sketch&&(!sc||validateSketch(sc.result.raw??sc.result.output)!==sketch.text||sha(sketch.text)!==sketch.sha256))fail();
 return {t,root,e,x,bc,sc,b,sketch};
}
export function retryableContinuations(state,d){const out=[];for(const t of state.turns){if(!t.trigger?.event_id||t.variants?.bx)continue;try{const p=continuationRetryPlan(state,d,t.trigger.event_id);out.push({event_id:p.e.id,root:p.root.id,topic_id:p.t.topic_id,turn_id:p.t.id,...(p.unified?{recovery_kind:'unified_creator',reuse_draft:!!p.saved}:{recovery_kind:'legacy_x'})});}catch{}}return out;}
export async function resumeContinuation(old,plan,{call,onTrace=()=>{},creatorInspector=null,onCreatorPhase=()=>{}}){
 if(plan.unified)return resumeUnified(old,plan,{call,onTrace,creatorInspector,onCreatorPhase});
 const state=structuredClone(old),id='t'+String(state.turns.length+1).padStart(4,'0');const {t,b,sketch,x,bc,sc}=plan;const calls=[sc,bc].filter(Boolean).map(c=>({...c,status:'reused',reused_from:t.id}));const record={role:'X_IMPLEMENT',request:x.request,request_sha256:x.request_sha256,status:'started'};calls.push(record);onTrace(calls);let impl;try{const result=await call(record.request);record.result=result;record.response_sha256=sha(result);record.status='returned';onTrace(calls);impl=validateX(typeof result.raw==='string'?JSON.parse(result.raw):result.output,b);const issue=adaptiveSourceIssue(impl.html_fragment,b.adaptive_points??[]);if(issue)throw Error(issue);selectManifest(impl.html_fragment,[]);}catch(e){record.status='failed_no_retry';record.error=String(e.message);onTrace(calls);throw e;}
 const aid=id+'-bx',a={id:aid,version:1,parent_id:null,prior_experience_id:t.continuity?.previous_artifact_id??plan.root.id,variant:'bx',topic_id:t.topic_id,turn_id:id,title:b.title,delivery:b.delivery,adaptive_points:b.adaptive_points??[],adaptive_contract:'initial-adaptive-v1',prompt_version:promptVersion,narration:b.narration,teaching_intent:b.teaching_intent,evidence_opportunity:b.evidence_opportunity,continuation_intent:b.continuation_intent,html_fragment:impl.html_fragment,visual_summary:impl.visual_summary,continuation_notes:impl.continuation_notes,limitations:impl.limitations,quality:'unverified',source_context_sha256:t.shared_context_sha256,created_at:new Date().toISOString()};if(sketch)a.experiential_sketch=sketch;if(expanded)a.runtime_profile=profile;a.content_sha256=sha(a);state.artifacts[aid]=a;
 const turn={id,topic_id:t.topic_id,learner:null,trigger:t.trigger,prompt_version:promptVersion,observation_id:t.observation_id,variants:{bx:aid},failures:{},architecture:'bx_only',delivery_complete:true,comparison_complete:false,continuity:t.continuity,selected:null,assessment:null,changes:[],assessment_reused_from:t.id,retry_of:t.id,call_roles:['X_IMPLEMENT'],shared_context_sha256:t.shared_context_sha256,...(sketch?{creative_process:'sketch_then_design',sketch_sha256:sketch.sha256}:{})};state.turns.push(turn);return {state,turn,calls};
}


// An explicit retry of a failed unified continuation uses the saved assessment and
// exact first creator context. Reuse a valid returned draft even if its preview failed.
function unifiedRetryPlan({state,t,root,e,plan,trace,ledger,calls}){
 const version=t.prompt_version,legacy=[LEGACY_CREATOR_VERSION,LEGACY_INSPECTION_VERSION].includes(version),inspected=[INSPECTION_VERSION,LEGACY_INSPECTION_VERSION].includes(version);
 if(t.prompt_version!==version||trace.continuation_event_id!==e.id||![version,legacy?LEGACY_CREATOR_VERSION:CREATOR_VERSION].includes(trace.prompt_version)||!Array.isArray(calls)||!Array.isArray(ledger))fail();
 const start=calls.findIndex(c=>c.role===CREATOR_ROLE),first=calls[start],before=calls.slice(0,start),creative=calls.slice(start);
 if(start<1||before.some(c=>!['A','A_FOCUSED'].includes(c.role)||c.status!=='returned')||creative.some(c=>c.role!==CREATOR_ROLE)||creative.length>(inspected?3:1))fail();
 if(calls.some(c=>!['returned','failed_no_retry'].includes(c.status)||c.request?.role!==c.role||sha(c.request)!==c.request_sha256||(c.result&&sha(c.result)!==c.response_sha256)||(!c.result&&c.status==='returned')))fail();
 const i=trace.ledger_start;if(!Number.isInteger(i)||i<0||sha(ledger.slice(0,i))!==trace.ledger_prefix_sha256||calls.some((c,j)=>{const row=ledger[i+j];return !row||row.role!==c.role||row.request_sha256!==c.request_sha256||(c.result&&row.raw_response!==c.result.raw_response)||!(row.estimated_usd===null||Number.isFinite(row.estimated_usd));}))fail();
 const input=first.request.input,resources=renderingCapabilities(),prompt=creatorPrompt({journeyIntent:!legacy});if(first.request.prompt_version!==version||first.request.prompt!==prompt+(inspected?INSPECTION_PROMPT:'')||!same(first.request.schema,inspected?INSPECTED_CREATOR_SCHEMA:CREATOR_SCHEMA)||first.request.maxTokens!==CREATOR_BUDGET||!same(input?.shared?.trigger,t.trigger)||!same(input?.shared?.previous_experience?.active_composition?.revision_ids,plan.revision_ids)||input?.shared?.available_resources?.external_assets!==false)fail();
 for(const [k,v] of Object.entries(resources))if(!same(input.shared.available_resources[k],v))fail();
 for(const ref of [input.continuity_source,...(input.active_continuity_sources??[])].filter(Boolean)){const a=state.artifacts[ref.artifact_id];if(!a||a.content_sha256!==ref.artifact_sha256||sha(a.html_fragment??'')!==ref.implementation_hash||!plan.cues.some(c=>c.artifact_id===a.id)||(ref.html_fragment!==null&&ref.html_fragment!==a.html_fragment))fail();}
 let saved=null;for(const [j,c] of creative.entries()){
  if(c.request.prompt_version!==version||c.request.maxTokens!==CREATOR_BUDGET||!same(c.request.input,input)||(j>0&&(!inspected||!same(c.request.schema,REVIEW_SCHEMA))))fail();
  if(c.status!=='returned')continue;
  try{const o=raw(c),draft=j===0?o:o?.decision==='revise'?o.experience:null;if(!draft)continue;validateCreation(draft);if(inspected)previewActions(draft);selectManifest(draft.html_fragment,[]);saved={draft,record:c};}catch{}
 }
 return {unified:true,inspected,t,root,e,first,input,prompt,saved};
}
async function resumeUnified(old,plan,{call,onTrace,creatorInspector,onCreatorPhase}){
 const state=structuredClone(old),{t,root,inspected,first,input,prompt,saved}=plan,id='t'+String(state.turns.length+1).padStart(4,'0'),calls=[];
 if(inspected&&typeof creatorInspector!=='function')throw Error('Original inspected creator requires the visual preview runtime; no paid retry started.');
 const version=t.prompt_version,trace=()=>onTrace(calls);
 if(saved){const {preview_inspection,creator_checkpoint,...prior}=saved.record;calls.push({...prior,status:'reused',reused_from:t.id,reused_draft_sha256:sha(saved.draft)});trace();}
 const invoke=async(role,nextInput,nextPrompt,schema,maxTokens,extra={})=>{
  const request={role,input:nextInput,prompt:nextPrompt,schema,maxTokens,prompt_version:version,...extra};if(!extra.inspection&&!same(request,first.request))fail();
  const previous=calls.at(-1)?.preview_inspection;if(extra.inspection&&previous){previous.images=previous.images.map(({data,...meta})=>meta);previous.images_in_next_request=true;}
  const record={role,request,request_sha256:sha(request),status:'started'};calls.push(record);trace();try{const result=await call(request);record.result=result;record.response_sha256=sha(result);record.status='returned';trace();return raw(record);}catch(e){record.status='failed_no_retry';record.error=String(e.message);trace();throw e;}
 };
 const accept=o=>selectManifest(o.html_fragment,[]);const result=inspected?await createInspected({invoke,input,prompt,initialDraft:saved?.draft??null,inspect:creatorInspector,onPhase:onCreatorPhase,accept,onInspection:r=>{calls.at(-1).preview_inspection=r;trace();},onCheckpoint:c=>{calls.at(-1).creator_checkpoint=c;trace();}}):validateCreation(saved?.draft??await invoke(CREATOR_ROLE,input,prompt,CREATOR_SCHEMA,CREATOR_BUDGET));
 const {b,x,inspection}=result;accept(x);const aid=id+'-bx',a={id:aid,version:1,parent_id:null,prior_experience_id:t.continuity?.previous_artifact_id??root.id,variant:'bx',topic_id:t.topic_id,turn_id:id,title:b.title,delivery:b.delivery,adaptive_points:b.adaptive_points??[],adaptive_contract:'initial-adaptive-v1',prompt_version:version,creative_process:'unified_creator',...(inspection?{creator_inspection:inspection}:{}),narration:b.narration,teaching_intent:b.teaching_intent,evidence_opportunity:b.evidence_opportunity,continuation_intent:b.continuation_intent,html_fragment:x.html_fragment,visual_summary:x.visual_summary,continuation_notes:x.continuation_notes,limitations:x.limitations,quality:'unverified',source_context_sha256:t.shared_context_sha256,created_at:new Date().toISOString()};if(expanded)a.runtime_profile=profile;a.content_sha256=sha(a);state.artifacts[aid]=a;
 const turn={id,topic_id:t.topic_id,learner:null,trigger:t.trigger,prompt_version:version,observation_id:t.observation_id,variants:{bx:aid},failures:{},architecture:'unified_creator',creative_process:'unified_creator',delivery_complete:true,comparison_complete:false,continuity:t.continuity,selected:null,assessment:null,changes:[],assessment_reused_from:t.id,retry_of:t.id,call_roles:calls.map(c=>c.role),shared_context_sha256:t.shared_context_sha256};state.turns.push(turn);return {state,turn,calls};
}
