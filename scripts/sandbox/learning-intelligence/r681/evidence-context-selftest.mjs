import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {runTurn,emptyState,recordEvent} from './pipeline.mjs';
import {contextFor,exposure} from './context.mjs';
import {evidenceView} from './evidence-context.mjs';
import {continuationCandidate} from './adaptive.mjs';
import {fixtureCall,fixtureEmbed} from '../r62b/fixture.mjs';
import {adaptiveFixture} from './adaptive-test-fixture.mjs';
import {normalizeObservation} from '../../learning-space-v2/replay/evidence.mjs';
const call=async p=>{const r=await adaptiveFixture(p);if(p.role==='B_DESIGN')r.output.adaptive_points=[{id:'build',cue_id:'predict',purpose:'Observe a meaningful attempt'}];return r;};
const {state:s,turn}=await runTurn(emptyState('evidence-context','fixture'),'Why does the circuit work?',{call,embedFn:fixtureEmbed});
const a=s.artifacts[turn.variants.bx],visit_id=randomUUID(),meta={visit_id,composition_root:a.id,composition_revision_ids:[]};
const cue={artifact_id:a.id,artifact_sha256:a.content_sha256,cue_id:'predict',delivery:'visual',start:0,end:10,local_start:0,local_end:10,audio:'/audio/test.wav'};
const entry={id:'live-test',live:true,chapters:[{id:a.id,total:10,revision_ids:[],cues:[cue]}]};
const input={type:'cue_presented',visit_id,client_event_id:randomUUID(),composition_root:a.id,composition_time:1,artifact_id:a.id,artifact_sha256:a.content_sha256,cue_id:'predict',details:{presentation_mode:'visual',possible_exposure_only:true,document_visible:true}};
const normalized=normalizeObservation(entry,input);assert.equal(normalized.source_time,1);assert.equal(normalized.type,'cue_presented');
for(const bad of [{...input,artifact_sha256:'stale'},{...input,details:{...input.details,document_visible:false}},{...input,details:{...input.details,mastery:true}}])assert.throws(()=>normalizeObservation(entry,bad));assert.throws(()=>normalizeObservation({...entry,live:false},input));
const save=(type,details)=>recordEvent(s,{artifact_id:a.id,cue_id:'predict',type,time:1,details:{...meta,...details}});
const presented=save('cue_presented',normalized.details);assert.equal(presented.source,'host');assert(!s.observations.some(o=>o.id===presented.id));assert(exposure(s,turn.id)[0].presented_cues.some(n=>n.id==='predict'&&n.presentation_modes.includes('visual')));
save('probe_start',{probe_id:'build',adaptive_point_id:'build'});
// Build synthetic long telemetry history without expensive full session writes.
const exemplar=save('scene_action',{action:'orbit',angle:0});const obs=s.observations.at(-1);const n=10000;
for(let i=0;i<n;i++){const id='ev-'+randomUUID();s.events.push({...exemplar,id,details:{...exemplar.details,angle:i}});s.observations.push({...obs,id,text:JSON.stringify({action:'orbit',angle:i}),compact_index_text:'orbit angle '+i,conditions:{...obs.conditions,event_id:id}});}
const completion=save('probe_submit',{probe_id:'build',adaptive_point_id:'build',attempt:{placed:true}});const current=s.observations.at(-1);assert.equal(continuationCandidate(s,completion.id,true).event.id,completion.id);const snapshot=JSON.stringify({events:s.events,observations:s.observations});const view=evidenceView(s,current);assert.equal(view.episodes[0].report_count,n+1);assert(view.observations.length<20);let p=await contextFor(s,current,{embedFn:fixtureEmbed});assert.equal(p.input.coverage.omitted_count,s.observations.length-p.packet.allowed_evidence_ids.length);assert(p.input.coverage.omitted_sample_ids.length<=8);assert(p.input.attempt_context.omitted_sample_ids.length<=8);assert(p.input.coverage.grouped_scene_reports>9900);assert(p.input.coverage.interaction_episodes.some(e=>e.report_count===n+1));assert(p.input.current.teaching_exposure_before_attempt.some(e=>e.presented_cues.some(n=>n.id==='predict')));assert.equal(JSON.stringify({events:s.events,observations:s.observations}),snapshot);assert(Buffer.byteLength(JSON.stringify(p.input))<=56000);assert(p.packet.allowed_evidence_ids.includes(completion.id));
const bad=structuredClone(s);bad.events.at(-1).details.probe_id='mismatched';assert.throws(()=>continuationCandidate(bad,completion.id,true));
const invalid=await runTurn(emptyState('bad-adaptive','fixture'),'Why does this circuit work?',{embedFn:fixtureEmbed,call:async p=>{const r=await fixtureCall(p);if(p.role==='B_DESIGN')r.output.adaptive_points=[{id:'build',cue_id:'predict',purpose:'Attempt'}];return r;}});assert(!invalid.turn.variants.bx);assert.match(invalid.turn.failures.bx,/adaptive/i);
console.log('PASS 10,000-report bounded context, preserved raw history, presentation provenance, initial source preflight and strict start/submit identity');
