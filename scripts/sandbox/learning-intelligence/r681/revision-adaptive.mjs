// Revision-only adaptive contract. Never retrofit saved evidence or mutate historical artifacts.
import {compose,selectedRevisions} from './composition.mjs';
import {validateB} from './contracts.mjs';
export const ADAPTIVE_REVISION_VERSION='revision-adaptive-v1';
export function activeAdaptivePoints(state,root){
 const points=[];
 for(const ref of compose(state,root).cues){
  const source=state.artifacts[ref.artifact_id];
  const stored=source.adaptive_points??[];
  // Pre-fix revisions discarded every declaration. These are repair candidates, NOT
  // valid declarations for the old artifact or evidence of an attempted probe.
  const repair=source.id!==root.id&&!source.revision?.adaptive_contract&&!stored.length;
  for(const p of (repair?root.adaptive_points??[]:stored).filter(p=>p.cue_id===ref.cue_id))
   points.push({id:p.id,cue_id:p.cue_id,purpose:p.purpose,source_artifact_id:source.id,repair_required:repair});
 }
 return points;
}
const bare=p=>({id:p.id,cue_id:p.cue_id,purpose:p.purpose});
export function revisionAdaptiveDesign(state,root,active,target,b,route,integrated){
 const inherited=active.filter(p=>target.includes(p.cue_id)).map(bare);
 const outside=active.filter(p=>!target.includes(p.cue_id)).map(bare);
 const historic=Object.values(state.artifacts).filter(a=>a.id===root.id||a.parent_id===root.id).flatMap(a=>a.adaptive_points??[]);
 const proposed=route==='X_ONLY'?inherited:(b.adaptive_points??[]);
 if(b.delivery==='text'&&inherited.length)throw Error('A text-only replacement would remove an existing adaptive activity; use a visual B + X revision.');
 validateB({...b,adaptive_points:proposed});
 for(const p of inherited)if(!proposed.some(q=>q.id===p.id&&q.cue_id===p.cue_id))throw Error('Model B must preserve the decision identity and cue of '+p.id+' while redesigning the activity.');
 for(const p of proposed){if(!target.includes(p.cue_id))throw Error('Adaptive point outside approved teaching scope.');if(outside.some(q=>q.id===p.id)||(!inherited.some(q=>q.id===p.id)&&historic.some(q=>q.id===p.id)))throw Error('Adaptive point ID collides with another or historical activity: '+p.id);}
 const combined=[...outside,...proposed];
 if(combined.length>4||new Set(combined.map(p=>p.id)).size!==combined.length)throw Error('Active composition must contain at most four distinct adaptive points.');
 // A segmented overlap restores root cues outside the replacement. Do not silently
 // discard a prior redesigned/new activity (or restore one with different semantics).
 if(!integrated){for(const old of selectedRevisions(state,root).filter(r=>r.target_cue_ids.some(id=>target.includes(id)))){for(const cue of old.target_cue_ids.filter(id=>!target.includes(id))){const existing=active.filter(p=>p.cue_id===cue).map(bare),restored=(root.adaptive_points??[]).filter(p=>p.cue_id===cue).map(bare);if(JSON.stringify(existing)!==JSON.stringify(restored))throw Error('Overlapping segment would change an unaffected adaptive activity; use an integrated revision.');}}}
 return integrated?combined:proposed;
}
// Conservative source preflight, not a proof of behavior. Real start/submit events
// must still pass the host's active composition, artifact and visit checks.
export function adaptiveSourceIssue(html,points){
 if(!points.length)return null;
 const scripts=[...String(html).matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(m=>m[1]).join('\n');
 for(const token of ['mywayRecord','probe_start','probe_submit','adaptive_point_id','probe_id'])if(!scripts.includes(token))return 'Adaptive activity is missing '+token+' in its executable source.';
 for(const p of points)if(!["'",'"','`'].some(q=>scripts.includes(q+p.id+q)))return 'Adaptive activity does not reference declared adaptive point '+p.id+'.';
 return null;
}
