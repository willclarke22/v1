import assert from 'node:assert/strict';
import {B_PROMPT,X_PROMPT,X_CREATIVE,X_RUNTIME,PROMPT_VERSION} from './creative-prompts.mjs';
import {runTurn,emptyState,recordEvent} from './pipeline.mjs';
import {runRevision} from './revision.mjs';
import {fixtureCall,fixtureEmbed} from '../r62b/fixture.mjs';
import {B_SCHEMA,X_SCHEMA,A_PROMPT} from '../r62c/contracts.mjs';
import {renderingCapabilities} from './render-capabilities.mjs';
const r=await runTurn(emptyState('prompt-check','fixture'),'How does this switch work?',{call:fixtureCall,embedFn:fixtureEmbed});
assert.deepEqual(r.turn.call_roles,['ROUTE','A','B_DESIGN','X_IMPLEMENT']);
const b=r.calls[2].request,x=r.calls[3].request;
assert.equal(b.prompt,B_PROMPT);
assert(B_PROMPT.includes('Prefer a visual experience when seeing, manipulating, exploring or observing a concept unfold could meaningfully deepen understanding beyond words alone.'));
assert(B_PROMPT.includes('The learner need not explicitly request a visualization.'));
assert(B_PROMPT.includes('Use a conversational or text response when it genuinely serves the learner better.'));
assert(!B_PROMPT.includes('equally appropriate'));
assert.equal(x.prompt,X_PROMPT+'\nActual available resources: '+JSON.stringify(renderingCapabilities()));
assert.equal(r.calls[1].request.prompt,A_PROMPT);assert.equal(b.maxTokens,4000);assert.equal(x.maxTokens,12000);assert.deepEqual(b.schema,B_SCHEMA);assert.deepEqual(x.schema,X_SCHEMA);
assert.equal(X_PROMPT,X_CREATIVE+'\n\n'+X_RUNTIME);assert.equal(PROMPT_VERSION,'r65b2-experience-first-v1');
for(const p of [b.prompt,x.prompt]){assert(!p.includes('Favor reliable, legible implementation over elaborate unsupported resources'));assert(!p.includes('R6.2B creative direction'));assert(!p.includes('R6.5B executable bridge'));}
assert.equal(b.input.available_resources.external_assets,false);assert.deepEqual(x.input.B_authoritative,r.calls[2].result.output);
const a=r.state.artifacts[r.turn.variants.bx],target=a.narration[1].id;
const mark=recordEvent(r.state,{artifact_id:a.id,type:'feedback',cue_id:target,time:2,details:{reason:'I got bored',feedback_scope:'both',selection:{kind:'point',artifact_id:a.id,cue_id:target,marked_time:2},target_cue_ids:[target]}});
for(const route of ['X_ONLY','B_THEN_X','B_TEXT']){
 const v=await runRevision(r.state,mark.id,{call:async p=>{if(p.role==='C')return {output:{diagnosis_hypotheses:['Possible visual limitation'],uncertainty:'No exact frame',route,target_cue_ids:[target],implementation_mode:'segment',revision_direction:'Make change visible',runtime_speed:'none',reason:'Fixture'}};if(p.role==='B_DESIGN'){const f=(await fixtureCall(p)).output;return {output:{...f,delivery:route==='B_TEXT'?'text':'visual',narration:[{id:target,text:'Revised explanation'}]}};}return fixtureCall(p);}});
 const br=v.calls.find(c=>c.role==='B_DESIGN')?.request,xr=v.calls.find(c=>c.role==='X_IMPLEMENT')?.request;
 if(route!=='X_ONLY'){assert(br.prompt.startsWith(B_PROMPT+'\nActual available resources: '));assert.equal(br.maxTokens,4000);assert(br.prompt.includes('revise the approved cue IDs'));}else assert(!br);
 if(route!=='B_TEXT'){assert(xr.prompt.startsWith(X_PROMPT+'\nActual available resources: '));assert.equal(xr.maxTokens,12000);}else assert(!xr);
}
console.log('PASS exact new creative prompts reach normal and revision calls; schemas, budgets, B authority, A prompt, resource discovery and scoped revisions preserved. No paid calls.');
