import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
if(!process.argv.includes('--child')){
 for(const sketch of ['0','1']){
  const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child'],{stdio:'inherit',env:{...process.env,MYWAY_R68_FREEDOM:'1',MYWAY_R68_NATIVE:'1',MYWAY_R693A_LIVE:'1',MYWAY_R694B2_SKETCH:sketch,MYWAY_R694B10_BASELINE_PROMPTS:'1',MYWAY_R65C3_RESOURCE_MODE:'off'},timeout:120000});assert.equal(result.status,0,result.error?.message);
 }process.exit(0);
}
const {runTurn,runContinuation,emptyState,recordEvent}=await import('./pipeline.mjs');
const {runRevision,LIVE_C_PROMPT}=await import('./revision.mjs');
const {contextFor}=await import('./context.mjs');
const {verifyAIsolated}=await import('./assessment.mjs');
const {LIVE_A_PROMPT,LIVE_A_SCHEMA,INTELLIGENCE_VERSION,validInsight}=await import('./journey-intelligence.mjs');
const {A_SCHEMA}=await import('../s62bfix1r2-core.mjs');
const {fixtureCall,fixtureEmbed}=await import('../r62b/fixture.mjs');
const {CREATOR_VERSION,creatorPrompt}=await import('./unified-creator.mjs');
const {DISCOVERY_PROMPT}=await import('./discovery-contract.mjs');
const {randomUUID}=await import('node:crypto');
const base=emptyState('journey-intelligence','fixture'),firstText='I want to recognize mathematical relationships in everyday phenomena.';
let stage='first';const call=async p=>{
 if(p.role==='B_CREATE'){
  const j=p.input.shared.journey_context;assert(j);assert(p.prompt.includes('without losing sight of the broader purpose'));assert.equal(p.prompt_version,CREATOR_VERSION);
  assert.equal(j.original_request.text,stage==='new'?'How does a star form?':firstText);
  assert.equal(p.input.shared.learner_brief.learner_intention.interpretation,stage==='new'?'New subject':stage==='change'?'Changed aim':'Tentative broader aim');
  const result=(await fixtureCall({role:'B_ONLY'})).output;result.adaptive_points=[{id:'try_move',cue_id:'predict',purpose:'Observe an attempt'}];result.html_fragment+=`<script>document.addEventListener('click',()=>{window.mywayRecord('probe_start',{probe_id:'try_move',adaptive_point_id:'try_move'});window.mywayRecord('probe_submit',{probe_id:'try_move',adaptive_point_id:'try_move',attempt:'fixture'});});</script>`;return {output:result};
 }
 if(p.role==='C'){assert.equal(p.prompt,LIVE_C_PROMPT);assert.equal(p.prompt_version,INTELLIGENCE_VERSION);return {output:{route:'NO_CHANGE',implementation_mode:'segment',target_cue_ids:['predict'],diagnosis_hypotheses:['Fixture only'],uncertainty:'No exact frame',revision_direction:'No change',runtime_speed:'none',reason:'Fixture only'}};}
 const f=await fixtureCall(p);
 if(p.role==='ROUTE'&&stage==='new')f.output={decision:'new',existing_topic_id:null,new_topic_title:'Stars',rationale:'New topic'};
 if(['A','A_FOCUSED'].includes(p.role)){
  assert.equal(p.request_version??p.prompt_version,INTELLIGENCE_VERSION);assert(p.prompt.startsWith(LIVE_A_PROMPT));assert.deepEqual(p.schema.properties.learner_brief_for_B,LIVE_A_SCHEMA.properties.learner_brief_for_B);assert(p.input.journey_context);
  const origin=p.input.journey_context.original_request_id;assert(p.input.allowed_evidence_ids.includes(origin));
  const j=p.input.journey_context;
  if(stage==='continue'||stage==='change'){assert(j.previous_intention);assert(j.previous_intention.provisional_not_evidence);assert.equal(j.previous_intention.interpretation,'Tentative broader aim');}
  if(stage==='new')assert.equal(j.previous_intention,null);
  f.output.learner_brief_for_B.learner_intention={interpretation:stage==='new'?'New subject':stage==='change'?'Changed aim':'Tentative broader aim',uncertainty:'medium',evidence_ids:[stage==='change'?p.input.current.id:origin]};
  f.output.learner_brief_for_B.meaningful_insights=[{interpretation:'Tentative reasoning strategy',uncertainty:'high',evidence_ids:[p.input.current.id]},{interpretation:'Unsupported claim',uncertainty:'low',evidence_ids:['invented']}];
 }
 return f;
};
const opts={call,embedFn:fixtureEmbed,unifiedCreator:true};
const first=await runTurn(base,firstText,opts);assert(first.turn.delivery_complete,JSON.stringify(first.turn.failures));assert.equal(first.turn.assessment.learner_brief_for_B.meaningful_insights.length,1);assert.equal(first.turn.assessment_validation.journey_intelligence_validation.rejected.length,1);assert.equal(first.state.records.length,0);assert.equal(base.observations.length,0);
assert(!A_SCHEMA.properties.learner_brief_for_B.properties.learner_intention);assert(LIVE_A_SCHEMA.properties.learner_brief_for_B.required.includes('meaningful_insights'));
assert(!validInsight({interpretation:'Invented',uncertainty:'low',evidence_ids:['fake']},new Set(['real'])));
const a=first.state.artifacts[first.turn.variants.bx],visit_id=randomUUID();const event=(type)=>recordEvent(first.state,{artifact_id:a.id,type,cue_id:'predict',time:2,client_event_id:randomUUID(),details:{probe_id:'try_move',adaptive_point_id:'try_move',composition_root:a.id,composition_revision_ids:[],visit_id}});event('probe_start');const e=event('probe_submit');stage='continue';const continued=await runContinuation(first.state,e.id,opts);assert(continued.turn.delivery_complete,JSON.stringify(continued.turn.failures));assert.equal(continued.turn.assessment.learner_brief_for_B.learner_intention.interpretation,'Tentative broader aim');assert.equal(continued.calls.find(c=>c.role==='B_CREATE').request.input.shared.journey_context.original_request.id,first.turn.observation_id);
// A new explicit request can change the aim, even in the same topic.
stage='change';const changed=await runTurn(continued.state,'Actually, I only need to review basic graphs for my exam.',opts);assert(changed.turn.delivery_complete);assert.equal(changed.turn.assessment.learner_brief_for_B.learner_intention.interpretation,'Changed aim');
stage='new';const fresh=await runTurn(changed.state,'How does a star form?',opts);assert(fresh.turn.delivery_complete);assert.notEqual(fresh.turn.topic_id,changed.turn.topic_id);
// Existing assessments without the new fields still work and are not rewritten.
const old=structuredClone(first.state);delete old.turns[0].assessment.learner_brief_for_B.learner_intention;delete old.turns[0].assessment.learner_brief_for_B.meaningful_insights;const snapshot=JSON.stringify([old.observations,old.records,old.turns,old.artifacts]);const packet=await contextFor(old,old.observations[0],{embedFn:fixtureEmbed,journeyIntelligence:true});assert.equal(packet.input.journey_context.previous_intention,null);assert.equal(JSON.stringify([old.observations,old.records,old.turns,old.artifacts]),snapshot);const legacy=(await fixtureCall({role:'A',input:packet.input})).output;assert(verifyAIsolated(legacy,packet.packet,old).assessment_valid);
const feedback=recordEvent(changed.state,{artifact_id:changed.turn.variants.bx,type:'feedback',cue_id:'predict',time:2,details:{reason:'I got lost',feedback_scope:'both',selection:{kind:'point',artifact_id:changed.turn.variants.bx,cue_id:'predict',marked_time:2},target_cue_ids:['predict']}});await runRevision(changed.state,feedback.id,{call,unifiedCreator:true});
assert(DISCOVERY_PROMPT.includes('cannot see'));assert(!creatorPrompt({journeyIntent:false}).includes('without losing sight of the broader purpose'));
console.log('PASS unified active prompt selection with historical sketch flag '+process.env.MYWAY_R694B2_SKETCH+'; grounded optional brief and rejection; original request through continuation; changed intention; topic isolation; old assessments untouched; unified C and legacy creator prompt');
