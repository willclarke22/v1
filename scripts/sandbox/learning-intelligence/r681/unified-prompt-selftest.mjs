// Offline prompt assembly regression: actual calls, no provider or database.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runTurn,runContinuation,emptyState,recordEvent} from './pipeline.mjs';
import {runRevision,C_PROMPT} from './revision.mjs';
import {fixtureEmbed} from '../r62b/fixture.mjs';import {adaptiveFixture} from './adaptive-test-fixture.mjs';
import {A_PROMPT,LEARNING_B_SCHEMA,REVISION_B_SCHEMA,X_SCHEMA} from './contracts.mjs';
import {B_PROMPT,X_PROMPT,NATIVE_RUNTIME,X_RUNTIME,PROMPT_VERSION} from './creative-prompts.mjs';
import {renderingCapabilities} from './render-capabilities.mjs';
import {budgets,nativeEnabled} from './freedom.mjs';
import * as roles from './role-prompts.mjs';
import {SKETCH_PROMPT,sketchEnabled,REVISED_SKETCH_PROMPT} from './sketch-profile.mjs';
import {ROUTE_R52_ADDITION,ROUTE_B143_ADDITION} from '../s62bfix1r52-route-policy.mjs';
const file=fileURLToPath(import.meta.url);
if(!process.argv.includes('--child')&&!process.argv.includes('--snapshot')){
 for(const [native,baseline] of [['1','0'],['1','1'],['0','0'],['0','1']]){
  const res=spawnSync(process.execPath,[file,'--child'],{stdio:'inherit',env:{...process.env,MYWAY_R68_FREEDOM:'1',MYWAY_R68_NATIVE:native,MYWAY_R693A_LIVE:'1',MYWAY_R694B2_SKETCH:'1',MYWAY_R694B3_BASELINE_SKETCH:'0',MYWAY_R694B10_BASELINE_PROMPTS:baseline,MYWAY_R681_LEGACY_PROMPTS:'0',MYWAY_R694A3_BASELINE_PROMPTS:'0',MYWAY_R694B1_BASELINE_PROMPTS:'0',MYWAY_R65C3_RESOURCE_MODE:'off'},timeout:120000});assert.equal(res.status,0,res.error?.message);
 }console.log('PASS unified and exact B.9B.1 native/worker profiles');process.exit(0);
}
const snapshot=process.argv.includes('--snapshot');
const baseline=process.env.MYWAY_R694B10_BASELINE_PROMPTS==='1';
assert(sketchEnabled);
const sketch='An imaginary world that reveals how the circuit behaves.';
const fixture=async p=>p.role==='B_SKETCH'?{raw:sketch}:adaptiveFixture(p);
const caps=JSON.stringify(renderingCapabilities());const normalized=s=>s.replaceAll(caps,'<CAPABILITIES>');
const digest=s=>createHash('sha256').update(normalized(s)).digest('hex');
const hashes={};function save(label,calls){for(const c of calls){hashes[label+':'+c.role]=digest(c.request.prompt);assert.equal(c.request.prompt_version,PROMPT_VERSION);assert.equal(c.request.maxTokens,budgets[c.role]);}}
const base=await runTurn(emptyState('prompt-check','fixture'),'How does the switch work?',{call:fixture,embedFn:fixtureEmbed});
assert.deepEqual(base.turn.call_roles,['ROUTE','A','B_SKETCH','B_DESIGN','X_IMPLEMENT']);save('turn',base.calls);
assert.equal(base.calls[1].request.prompt,A_PROMPT);assert.equal(base.calls[2].request.prompt,SKETCH_PROMPT);assert.equal(base.calls[3].request.prompt,B_PROMPT);assert.equal(base.calls[4].request.prompt,X_PROMPT+'\nActual available resources: '+caps);
assert.deepEqual(base.calls[2].request.schema,null);assert.deepEqual(base.calls[3].request.schema,LEARNING_B_SCHEMA);assert.deepEqual(base.calls[4].request.schema,X_SCHEMA);assert.deepEqual(base.calls[4].request.input.B_authoritative,base.calls[3].result.output);
const a=base.state.artifacts[base.turn.variants.bx],target=a.narration[1].id;
assert.equal(a.prompt_version,PROMPT_VERSION);
const m=recordEvent(base.state,{artifact_id:a.id,type:'feedback',cue_id:target,time:2,details:{reason:'I got bored',feedback_scope:'both',selection:{kind:'point',artifact_id:a.id,cue_id:target,marked_time:2},target_cue_ids:[target]}});
for(const [route,mode] of [['X_ONLY','segment'],['X_ONLY','integrated'],['B_THEN_X','segment'],['B_THEN_X','integrated'],['B_TEXT','segment'],['RUNTIME','segment'],['NO_CHANGE','segment']]){
 const revision=await runRevision(base.state,m.id,{call:async p=>{if(p.role==='C')return {output:{diagnosis_hypotheses:['Fixture only'],uncertainty:'No exact frame',route,target_cue_ids:[target],implementation_mode:mode,revision_direction:'Improve the teaching',runtime_speed:route==='RUNTIME'?'0.75':'none',reason:'Fixture'}};if(p.role==='B_DESIGN'){const f=(await fixture(p)).output;return {output:{...f,delivery:route==='B_TEXT'?'text':'visual',narration:[{id:target,text:'Revised explanation'}],adaptive_points:[]}};}return fixture(p);}});
 save(route+':'+mode,revision.calls);assert.equal(revision.calls[0].request.prompt,C_PROMPT);
 const br=revision.calls.find(c=>c.role==='B_DESIGN')?.request,xr=revision.calls.find(c=>c.role==='X_IMPLEMENT')?.request;
 if(['B_THEN_X','B_TEXT'].includes(route)){assert(br.prompt.startsWith(B_PROMPT));assert.deepEqual(br.schema,REVISION_B_SCHEMA);assert(br.prompt.endsWith(roles.B_REVISION));}else assert(!br);
 if(['B_THEN_X','X_ONLY'].includes(route)){assert(xr.prompt.startsWith(X_PROMPT));{assert(xr.prompt.endsWith(roles.X_REVISION));if(nativeEnabled)assert(!xr.prompt.includes('Revision adaptive contract:'));else assert(xr.prompt.includes('Revision adaptive contract:'));}}else assert(!xr);
 assert.equal(revision.revision.prompt_version,PROMPT_VERSION);
 if(revision.revision.artifact_id)assert.equal(revision.state.artifacts[revision.revision.artifact_id].prompt_version,PROMPT_VERSION);
}
// An adaptive completion uses the same A/B/X prompts without Route, independent of its UI.
const adaptive=await runTurn(emptyState('prompt-adaptive','fixture'),'How does the switch work?',{embedFn:fixtureEmbed,call:async p=>{const r=await fixture(p);if(p.role==='B_DESIGN')r.output.adaptive_points=[{id:'move',cue_id:'predict',purpose:'Fixture action'}];return r;}});
const aa=adaptive.state.artifacts[adaptive.turn.variants.bx];const push=(type,details)=>recordEvent(adaptive.state,{artifact_id:aa.id,type,cue_id:'predict',time:8,client_event_id:randomUUID(),details});push('probe_start',{adaptive_point_id:'move',probe_id:'move',pause:false});const e=push('probe_submit',{adaptive_point_id:'move',probe_id:'move',attempt:{dx:5}});
const next=await runContinuation(adaptive.state,e.id,{call:fixture,embedFn:fixtureEmbed});save('continuation',next.calls);assert.deepEqual(next.turn.call_roles,['A','B_SKETCH','B_DESIGN','X_IMPLEMENT']);assert.equal(next.calls[0].request.prompt,A_PROMPT);assert.equal(next.calls[1].request.prompt,SKETCH_PROMPT);assert.equal(next.calls[2].request.prompt,B_PROMPT);assert.equal(next.calls[3].request.prompt,X_PROMPT+'\nActual available resources: '+caps);
// Exercise actual A_FOCUSED with a deterministic embedding ranking change.
const hist=structuredClone(base.state);delete hist.semantic_index;const tid=base.turn.topic_id;
for(let i=0;i<30;i++)hist.observations.push({id:'synthetic-history-'+String(i).padStart(2,'0'),topic_id:tid,kind:'human_learner_utterance',text:i===0?'unique earlier history target':'ordinary historical observation '+i,conditions:{fixture:true},not_human_ground_truth:true});
const embed=async texts=>texts.map(t=>Array.from({length:32},(_,i)=>i===(t.includes('unique earlier history target')?1:0)?1:0));
const focused=await runTurn(hist,'New question about the circuit',{embedFn:embed,call:async p=>{const r=await fixture(p);if(p.role==='A')r.output.interpretation.more_history_needed='unique earlier history target';return r;}});
assert(focused.turn.focused?.used);assert(focused.turn.focused.new_ids.includes('synthetic-history-00'));assert(focused.calls.some(c=>c.role==='A_FOCUSED'));save('focused',focused.calls);assert.equal(focused.calls.find(c=>c.role==='A_FOCUSED').request.prompt,A_PROMPT);
assert.equal(base.calls[0].request.prompt,roles.ROUTE_CORE+(baseline?ROUTE_R52_ADDITION:ROUTE_B143_ADDITION));
assert.equal(base.calls[3].request.input.experiential_sketch.text,sketch);
assert.equal(base.calls[4].request.input.shared.experiential_sketch.text,sketch);
assert.equal(a.experiential_sketch.intention_not_evidence,true);
assert(!base.state.observations.some(o=>JSON.stringify(o).includes(sketch)));
// Contextual human follow-up uses the exact same prompt profile without Route.
const {compose}=await import('./composition.mjs');const plan=compose(base.state,a),cue=plan.cues.at(-1);
const f=await runTurn(base.state,'What happens if I change the circuit?',{call:fixture,embedFn:fixtureEmbed,followupAnchor:{composition_root:a.id,composition_revision_ids:plan.revision_ids,artifact_id:cue.artifact_id,artifact_sha256:cue.artifact_sha256,cue_id:cue.cue_id}});
assert.deepEqual(f.turn.call_roles,['A','B_SKETCH','B_DESIGN','X_IMPLEMENT']);assert.equal(f.turn.topic_id,base.turn.topic_id);assert.equal(f.turn.trigger.kind,'human_followup');save('followup',f.calls);
if(snapshot){console.log(JSON.stringify(hashes));process.exit(0);}
const {BASELINE_HASHES}=await import('./r694b9b1-prompt-hashes.mjs');
if(baseline){assert.equal(PROMPT_VERSION,'r694b3-creative-imagination-v1');assert.deepEqual(hashes,BASELINE_HASHES[nativeEnabled?'native':'worker']);assert.equal(SKETCH_PROMPT,REVISED_SKETCH_PROMPT);}
else{
 assert.equal(PROMPT_VERSION,'r694b10-unified-experience-v1');
 assert(A_PROMPT.startsWith("You are MyWay's investigator of the learner."));
 assert(A_PROMPT.includes('Use create with null target_id'));assert(A_PROMPT.includes('direct evidence of a common learner-specific mechanism'));assert(A_PROMPT.includes('more_history_needed'));
 assert(B_PROMPT.startsWith("You are MyWay's teacher and learning experience designer."));assert(B_PROMPT.includes('1–24 meaningful cues'));assert(B_PROMPT.includes('up to four decision points'));assert(B_PROMPT.includes('Do not reveal the answer before an intended independent attempt'));
 assert(X_PROMPT.startsWith('You are the creative realization of MyWay.'));assert(X_PROMPT.includes('directly manipulate its objects'));assert(X_PROMPT.includes('three-dimensional representation'));assert(X_PROMPT.includes('adaptive_point_id'));assert(X_PROMPT.includes('Never fabricate attempts')||!nativeEnabled);
 assert(C_PROMPT.startsWith("You are MyWay's investigator of the learning experience."));assert(C_PROMPT.includes('repair_required'));assert(C_PROMPT.includes('X_ONLY'));assert(C_PROMPT.includes('exact frame image is currently unavailable'));
 assert.equal(SKETCH_PROMPT,REVISED_SKETCH_PROMPT.replace("Model A's understanding","the supplied understanding of the learner").replace(' Others will develop and realize your creative vision.',''));
 if(nativeEnabled){assert(X_PROMPT.includes('exploration-hold-v1'));assert(X_PROMPT.includes('16 million total canvas pixels'));assert(X_PROMPT.includes('bounded independent animation'));assert(X_PROMPT.includes("window.mywayExplore('hold', id)"));}else{assert(!X_PROMPT.includes('exploration-hold-v1'));assert(X_PROMPT.includes('90,000 characters'));}
 assert.notDeepEqual(hashes,BASELINE_HASHES[nativeEnabled?'native':'worker']);
}
console.log(`PASS ${nativeEnabled?'native':'worker'} ${baseline?'exact B.9B.1 baseline':'B.10 unified'}: all six prompts, focused A, continuation, human follow-up, all five C routes and both revision modes, schemas, budgets, version provenance.`);
