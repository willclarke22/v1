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
const file=fileURLToPath(import.meta.url);
if(!process.argv.includes('--child')&&!process.argv.includes('--snapshot')){
 for(const [native,baseline,qualityBaseline] of [['1','0','0'],['0','0','0'],['1','0','1'],['0','0','1'],['1','1','0'],['0','1','0']]){
  const res=spawnSync(process.execPath,[file,'--child'],{stdio:'inherit',env:{...process.env,MYWAY_R68_FREEDOM:'1',MYWAY_R68_NATIVE:native,MYWAY_R694B2_SKETCH:'0',MYWAY_R693A_LIVE:'0',MYWAY_R681_LEGACY_PROMPTS:'0',MYWAY_R694A3_BASELINE_PROMPTS:baseline,MYWAY_R694B1_BASELINE_PROMPTS:qualityBaseline,MYWAY_R65C3_RESOURCE_MODE:'off'},timeout:120000});assert.equal(res.status,0,res.error?.message);
 }console.log('PASS six native/worker × current and two prior prompt profiles');process.exit(0);
}
const snapshot=process.argv.includes('--snapshot');
const baseline=snapshot||roles.baselinePrompts;
const caps=JSON.stringify(renderingCapabilities());const normalized=s=>s.replaceAll(caps,'<CAPABILITIES>');
const digest=s=>createHash('sha256').update(normalized(s)).digest('hex');
const hashes={};function save(label,calls){for(const c of calls){hashes[label+':'+c.role]=digest(c.request.prompt);assert.equal(c.request.prompt_version,PROMPT_VERSION);assert.equal(c.request.maxTokens,budgets[c.role]);}}
const base=await runTurn(emptyState('prompt-check','fixture'),'How does the switch work?',{call:adaptiveFixture,embedFn:fixtureEmbed});
assert.deepEqual(base.turn.call_roles,['ROUTE','A','B_DESIGN','X_IMPLEMENT']);save('turn',base.calls);
assert.equal(base.calls[1].request.prompt,A_PROMPT);assert.equal(base.calls[2].request.prompt,B_PROMPT);assert.equal(base.calls[3].request.prompt,X_PROMPT+'\nActual available resources: '+caps);
assert.deepEqual(base.calls[2].request.schema,LEARNING_B_SCHEMA);assert.deepEqual(base.calls[3].request.schema,X_SCHEMA);assert.deepEqual(base.calls[3].request.input.B_authoritative,base.calls[2].result.output);
const a=base.state.artifacts[base.turn.variants.bx],target=a.narration[1].id;
assert.equal(a.prompt_version,PROMPT_VERSION);
const m=recordEvent(base.state,{artifact_id:a.id,type:'feedback',cue_id:target,time:2,details:{reason:'I got bored',feedback_scope:'both',selection:{kind:'point',artifact_id:a.id,cue_id:target,marked_time:2},target_cue_ids:[target]}});
for(const [route,mode] of [['X_ONLY','segment'],['X_ONLY','integrated'],['B_THEN_X','segment'],['B_THEN_X','integrated'],['B_TEXT','segment'],['RUNTIME','segment'],['NO_CHANGE','segment']]){
 const revision=await runRevision(base.state,m.id,{call:async p=>{if(p.role==='C')return {output:{diagnosis_hypotheses:['Fixture only'],uncertainty:'No exact frame',route,target_cue_ids:[target],implementation_mode:mode,revision_direction:'Improve the teaching',runtime_speed:route==='RUNTIME'?'0.75':'none',reason:'Fixture'}};if(p.role==='B_DESIGN'){const f=(await adaptiveFixture(p)).output;return {output:{...f,delivery:route==='B_TEXT'?'text':'visual',narration:[{id:target,text:'Revised explanation'}],adaptive_points:[]}};}return adaptiveFixture(p);}});
 save(route+':'+mode,revision.calls);assert.equal(revision.calls[0].request.prompt,C_PROMPT);
 const br=revision.calls.find(c=>c.role==='B_DESIGN')?.request,xr=revision.calls.find(c=>c.role==='X_IMPLEMENT')?.request;
 if(['B_THEN_X','B_TEXT'].includes(route)){assert(br.prompt.startsWith(B_PROMPT));assert.deepEqual(br.schema,REVISION_B_SCHEMA);if(!baseline)assert(br.prompt.endsWith(roles.B_REVISION));}else assert(!br);
 if(['B_THEN_X','X_ONLY'].includes(route)){assert(xr.prompt.startsWith(X_PROMPT));if(!baseline){assert(xr.prompt.endsWith(roles.X_REVISION));if(nativeEnabled)assert(!xr.prompt.includes('Revision adaptive contract:'));else assert(xr.prompt.includes('Revision adaptive contract:'));}}else assert(!xr);
 assert.equal(revision.revision.prompt_version,PROMPT_VERSION);
 if(revision.revision.artifact_id)assert.equal(revision.state.artifacts[revision.revision.artifact_id].prompt_version,PROMPT_VERSION);
}
// An adaptive completion uses the same A/B/X prompts without Route, independent of its UI.
const adaptive=await runTurn(emptyState('prompt-adaptive','fixture'),'How does the switch work?',{embedFn:fixtureEmbed,call:async p=>{const r=await adaptiveFixture(p);if(p.role==='B_DESIGN')r.output.adaptive_points=[{id:'move',cue_id:'predict',purpose:'Fixture action'}];return r;}});
const aa=adaptive.state.artifacts[adaptive.turn.variants.bx];const push=(type,details)=>recordEvent(adaptive.state,{artifact_id:aa.id,type,cue_id:'predict',time:8,client_event_id:randomUUID(),details});push('probe_start',{adaptive_point_id:'move',probe_id:'move',pause:false});const e=push('probe_submit',{adaptive_point_id:'move',probe_id:'move',attempt:{dx:5}});
const next=await runContinuation(adaptive.state,e.id,{call:adaptiveFixture,embedFn:fixtureEmbed});save('continuation',next.calls);assert.deepEqual(next.turn.call_roles,['A','B_DESIGN','X_IMPLEMENT']);assert.equal(next.calls[0].request.prompt,A_PROMPT);assert.equal(next.calls[1].request.prompt,B_PROMPT);assert.equal(next.calls[2].request.prompt,X_PROMPT+'\nActual available resources: '+caps);
// Exercise actual A_FOCUSED with a deterministic embedding ranking change.
const hist=structuredClone(base.state);delete hist.semantic_index;const tid=base.turn.topic_id;
for(let i=0;i<30;i++)hist.observations.push({id:'synthetic-history-'+String(i).padStart(2,'0'),topic_id:tid,kind:'human_learner_utterance',text:i===0?'unique earlier history target':'ordinary historical observation '+i,conditions:{fixture:true},not_human_ground_truth:true});
const embed=async texts=>texts.map(t=>Array.from({length:32},(_,i)=>i===(t.includes('unique earlier history target')?1:0)?1:0));
const focused=await runTurn(hist,'New question about the circuit',{embedFn:embed,call:async p=>{const r=await adaptiveFixture(p);if(p.role==='A')r.output.interpretation.more_history_needed='unique earlier history target';return r;}});
assert(focused.turn.focused?.used);assert(focused.turn.focused.new_ids.includes('synthetic-history-00'));assert(focused.calls.some(c=>c.role==='A_FOCUSED'));save('focused',focused.calls);assert.equal(focused.calls.find(c=>c.role==='A_FOCUSED').request.prompt,A_PROMPT);
if(snapshot){console.log(JSON.stringify(hashes));process.exit(0);}
if(baseline){const {BASELINE_HASHES}=await import('./r694a2-prompt-hashes.mjs');assert.deepEqual(hashes,BASELINE_HASHES[nativeEnabled?'native':'worker']);assert.equal(PROMPT_VERSION,'r681-creative-adaptive-viewport-v2');}
else if(roles.experienceQualityBaseline){const {BASELINE_HASHES}=await import('./r694a3-prompt-hashes.mjs');assert.deepEqual(hashes,BASELINE_HASHES[nativeEnabled?'native':'worker']);assert.equal(PROMPT_VERSION,'r694a3-experience-driven-v1');}
else{
 assert.equal(PROMPT_VERSION,'r694b1-experience-quality-v1');assert.equal(A_PROMPT,roles.A_CORE);assert.equal(B_PROMPT,roles.B_CORE+'\n\n'+roles.B_DELIVERY);assert.equal(C_PROMPT,roles.C_CORE+'\n\n'+roles.C_CONTRACT);assert.equal(X_PROMPT,roles.X_CORE+'\n\n'+(nativeEnabled?roles.X_NATIVE_CONTRACT:X_RUNTIME));
 assert(A_PROMPT.includes('existing learner history'));assert(A_PROMPT.includes('direct evidence of a common learner-specific mechanism'));assert(!A_PROMPT.includes('[] is often correct'));assert(B_PROMPT.includes('not a checklist of hypotheses to test'));assert(X_PROMPT.includes('make the concept itself responsive'));assert(X_PROMPT.includes('adaptive_point_id'));assert(C_PROMPT.includes('Respect requested improvements'));assert(C_PROMPT.includes('repair_required'));
 assert(A_PROMPT.includes('without prescribing a teaching sequence'));assert(B_PROMPT.includes('Imagine the learning experience itself before composing the explanation'));assert(B_PROMPT.includes('Do not assume teaching must end with a separate assessment'));assert(X_PROMPT.includes('meaningful developments within each cue'));assert(X_PROMPT.includes('Avoid unnecessary explanatory panels'));assert(C_PROMPT.includes('reconsider that approach instead of only adding elements'));
 const prior=await import('./r694a3-role-prompts.mjs');for(const name of ['B_DELIVERY','B_REVISION','X_NATIVE_CONTRACT','X_REVISION','C_CONTRACT','ROUTE_CORE','X_EVIDENCE'])assert.equal(roles[name],prior[name]);
 if(nativeEnabled){assert(NATIVE_RUNTIME.includes('16 million total canvas pixels'));assert(!NATIVE_RUNTIME.includes('virtual DOM'));}else{assert(X_RUNTIME.includes('two statically declared canvases'));assert(X_RUNTIME.includes('90,000 characters'));}
}
console.log(`PASS ${nativeEnabled?'native':'worker'} ${baseline?'exact A.2 prior':roles.experienceQualityBaseline?'exact A.3 prior':'new B.1'} prompts in initial turn, focused A, continuation, all five C routes, segment/integrated X; schemas, budgets and version provenance intact.`);
