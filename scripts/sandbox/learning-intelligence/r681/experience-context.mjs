// Shared view of saved experiences. No generated code is executed or interpreted here.
import {compose} from './composition.mjs';
import {sha} from './context.mjs';
import {expanded,sourceInputLimit,providerBytes} from './freedom.mjs';
export const CONTEXT_VERSION='r694a6-experience-context-v1';
export const contextBytes=x=>Buffer.byteLength(JSON.stringify(x));
// The provider serializes the JSON input again inside a message string. Leave room for schema/prompt/envelope.
export const fitsInput=(x,limit)=>contextBytes(x)<=limit&&contextBytes(JSON.stringify(x))<=providerBytes-16000;
const clip=(v,n)=>typeof v==='string'?v.slice(0,n):'';
export function sourceDescriptor(a){return {artifact_id:a.id,artifact_sha256:a.content_sha256,implementation_hash:sha(a.html_fragment??''),source_bytes:Buffer.byteLength(a.html_fragment??''),html_fragment:null,omitted_reason:'Source not included in this view',source_coverage:'omitted'};}
export function experienceView(state,root){
 const plan=compose(state,root),artifacts=[...new Set(plan.cues.map(c=>c.artifact_id))].map(id=>state.artifacts[id]);
 const narration=plan.cues.map(c=>({...state.artifacts[c.artifact_id].narration.find(n=>n.id===c.cue_id),artifact_id:c.artifact_id}));
 return {version:CONTEXT_VERSION,plan,artifacts,narration,manifest:artifacts.map(a=>({...sourceDescriptor(a),html_fragment:undefined,omitted_reason:undefined,source_coverage:undefined,active_cue_ids:plan.cues.filter(c=>c.artifact_id===a.id).map(c=>c.cue_id),delivery:a.delivery,visual_summary:clip(a.visual_summary,700),continuation_notes:clip(a.continuation_notes,700)}))};
}
export function matchesExperience(e,a,plan,visit=null){
 return e.artifact_id===a.id&&e.artifact_sha256===a.content_sha256&&plan.cues.some(c=>c.artifact_id===a.id&&c.cue_id===e.cue_id)&&(!visit||e.details?.visit_id===visit)&&(!e.details?.composition_root||e.details.composition_root===plan.root_id)&&(!e.details?.composition_revision_ids||JSON.stringify(e.details.composition_revision_ids)===JSON.stringify(plan.revision_ids));
}
export function checkpointFor(events,a,plan,anchor=null){
 const candidates=events.filter(e=>matchesExperience(e,a,plan,anchor?.details?.visit_id??null));
 const latest=candidates.findLast(e=>e.type==='scene_checkpoint'&&e.source==='host'&&e.details?.snapshot_unverified===true&&e.details?.acknowledged===true&&(!anchor||e.cue_id===anchor.cue_id)&&(!anchor?.details?.visit_id||e.details?.completed_client_event_id===anchor.client_event_id&&e.details?.composition_root===plan.root_id&&JSON.stringify(e.details?.composition_revision_ids)===JSON.stringify(plan.revision_ids)&&events.indexOf(e)<events.indexOf(anchor)));
 if(!latest)return null;
 // Only an exact completion-linked checkpoint is associated with a trigger. Older workbench reports are historical, never assumed current.
 return {event_id:latest.id,at:latest.at,cue_id:latest.cue_id,time:latest.time,details:latest.details,unverified:true,completion_linked:!!anchor?.details?.visit_id,historical_only:!anchor?.details?.visit_id,state_at_current_cursor_not_guaranteed:true};
}
export function sourceCoverage(sources){return sources.map(s=>({artifact_id:s.artifact_id,artifact_sha256:s.artifact_sha256,implementation_hash:s.implementation_hash,source_bytes:s.source_bytes,supplied_bytes:Buffer.byteLength(s.html_fragment??((s.source_excerpt?.prefix??'')+(s.source_excerpt?.suffix??''))),coverage:s.html_fragment!==null?'complete':s.source_excerpt?'partial':'omitted',reason:s.omitted_reason??null}));}
// Allocate source once, in priority order, with the actual serialized byte cost (including escaping).
export function fitSource(input,slot,a,limit,{excerpt=false}={}){
 const source=a.html_fragment??'';slot.html_fragment=source;slot.omitted_reason=null;slot.source_coverage='complete';
 if(fitsInput(input,limit))return;
 slot.html_fragment=null;slot.omitted_reason='Full source exceeds bounded context';slot.source_coverage='omitted';
 if(!excerpt||!source)return;
 // Exact contiguous prefix/suffix only, with explicit offsets and no claim of completeness.
 let lo=0,hi=Math.min(source.length,48000);while(lo<hi){const n=Math.ceil((lo+hi)/2),head=Math.ceil(n/2),tail=Math.floor(n/2);slot.source_excerpt={prefix:source.slice(0,head),suffix:tail?source.slice(-tail):'',prefix_end:head,suffix_start:source.length-tail,total_characters:source.length};if(fitsInput(input,limit))lo=n;else hi=n-1;}
 delete slot.source_excerpt;if(lo>=512){const head=Math.ceil(lo/2),tail=Math.floor(lo/2);slot.source_excerpt={prefix:source.slice(0,head),suffix:tail?source.slice(-tail):'',prefix_end:head,suffix_start:source.length-tail,total_characters:source.length};slot.source_coverage='partial';slot.omitted_reason='Full source exceeds budget; exact prefix/suffix excerpts only';if(!fitsInput(input,limit)){delete slot.source_excerpt;slot.source_coverage='omitted';slot.omitted_reason='Full source exceeds bounded context';}}
}
export function investigationContext(context,state,root,marked){
 const view=experienceView(state,root),limit=expanded?Math.min(100000,sourceInputLimit):42000;
 // Authoritative active narration once. Historical marked narration is retained only if it differs.
 context.context_version=CONTEXT_VERSION;context.active_composition=view.plan;context.active_narration=view.narration;context.active_sources=view.manifest;
 context.active_revision_summaries=context.active_revision_summaries.map(({narration,...rest})=>({...rest,visual_summary:clip(rest.visual_summary,700)}));
 context.exposure=context.exposure.map(x=>({...x,presented_cues:x.presented_cues.map(({text,...n})=>n)}));
 context.original.narration=context.original.narration.map(n=>view.narration.some(v=>v.id===n.id&&v.text===n.text)?{id:n.id,see_active_narration:true}:n);
 if(context.marked_source)context.marked_source.narration=context.marked_source.narration.map(n=>view.narration.some(v=>v.id===n.id&&v.text===n.text)?{id:n.id,see_active_narration:true}:n);
 const primary=context.marked_source??context.original;Object.assign(context.original,sourceDescriptor(root));if(context.marked_source)Object.assign(context.marked_source,sourceDescriptor(marked));
 const activeOthers=view.artifacts.filter(a=>a.id!==root.id&&a.id!==marked.id);context.active_context_sources=activeOthers.map(sourceDescriptor);
 context.revision_source_budget={limit_bytes:sourceInputLimit,required_active_sources:view.manifest.map(({artifact_id,source_bytes})=>({artifact_id,source_bytes})),marked_source_bytes:Buffer.byteLength(marked.html_fragment??''),unique_required_source_bytes:[...new Map([...view.artifacts,marked].map(a=>[a.id,a])).values()].reduce((n,a)=>n+contextBytes(a.html_fragment??''),0),note:'Source-only lower bound; final integrated input also includes narration, context and B output. No guarantee of fit.'};
 const markIndex=state.events.findIndex(e=>e.id===context.feedback.event_id),mark=state.events[markIndex],visit=mark?.details?.visit_id;const events=state.events.slice(0,markIndex<0?0:markIndex).filter(e=>e.artifact_id===marked.id&&e.artifact_sha256===marked.content_sha256);
 context.marked_interactions=events.filter(e=>['scene_action','probe_start','probe_submit','hint','reveal','scene_checkpoint'].includes(e.type)&&(!visit||e.details?.visit_id===visit)&&(!mark?.details?.composition_revision_ids||JSON.stringify(e.details?.composition_revision_ids)===JSON.stringify(mark.details.composition_revision_ids))).slice(-10).map(e=>({id:e.id,type:e.type,cue_id:e.cue_id,time:e.time,details_excerpt:clip(JSON.stringify(e.details),700),unverified:true}));
 if(contextBytes(context)>limit-16000){context.recent_observations=context.recent_observations.map(o=>({id:o.id,kind:o.kind,text:clip(o.text,300)}));context.active_revision_summaries=context.active_revision_summaries.map(({visual_summary,...r})=>r);}
 if(contextBytes(context)>limit-8000){context.marked_interactions=context.marked_interactions.slice(-3);context.exposure=context.exposure.filter(x=>x.artifact_id===marked.id||view.artifacts.some(a=>a.id===x.artifact_id));}
 if(!fitsInput(context,limit))throw Error('Essential revision context exceeds bounded investigation budget');
 fitSource(context,primary,marked,limit-512,{excerpt:true});
 if(context.marked_source&&primary.html_fragment!==null&&view.artifacts.some(a=>a.id===root.id))fitSource(context,context.original,root,limit-512);
 if(primary.html_fragment!==null)for(let i=activeOthers.length-1;i>=0;i--)fitSource(context,context.active_context_sources[i],activeOthers[i],limit-512);
 context.source_budget_bytes=limit;return context;
}
export function contextReport(request){const i=request.input??{},p=i.previous_experience??i.shared?.previous_experience;const slots=request.role==='C'?[i.original,i.marked_source,...(i.active_context_sources??[])].filter(Boolean):[i.continuity_source,...(i.neighbor_sources??[]),...(i.active_continuity_sources??[])].filter(Boolean);return {role:request.role,context_version:i.context_version??p?.context_version??null,input_bytes:contextBytes(i),active_composition:i.active_composition??p?.active_composition??null,sources:sourceCoverage(slots.map(s=>({...s,artifact_id:s.artifact_id??s.id,artifact_sha256:s.artifact_sha256??s.sha256,html_fragment:s.html_fragment??null}))),checkpoint_event_id:p?.checkpoint?.event_id??null,marked_state_available:i.feedback?.scene_state_report!=null,exact_frame_available:false};}
