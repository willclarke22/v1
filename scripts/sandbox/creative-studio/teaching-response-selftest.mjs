import assert from 'node:assert/strict';
import {TEACHING_COVERAGE_REVISION,COVERAGE_FILE} from './teaching-coverage.mjs';
import {TEACHING_REVISION,TEACHING_PROMPT_VERSION,LIVE_TEACHING_OBJECTIVE,TEACHING_MIN_SECONDS,TEACHING_MAX_SECONDS,createTeachingPlan,verifyTeachingPlan,reviseTeachingPlan,createTeachingReview,verifyTeachingReview,teachingManifest} from './teaching-response.mjs';
import {INTERACTIVE_PROMPT_REVISION} from './experience-contract.mjs';
import {toolsFor,system,OBJECTIVE} from './artistic-production-contract.mjs';
import {decodeActions} from './film-agent-provider.mjs';
import {timeline} from './artistic-project-files.mjs';
const context={schema:'myway-artistic-learner-context-v1',turn_id:'t0002',topic_id:'topic-code',learner_message:'What information is a bit recording, and how does comparing two random readings let me recover it?'};
const plan={approach:'answer_first',approach_reason:'The learner explicitly asks for the answer and a tangible example.',direct_answer:'A bit records a choice between two possibilities; the relationship between two readings can encode that choice even when neither reading tells you it alone.',answer_points:[{need:'What actual fact is represented?',answer:'A hatch is open or shut. Choose open as 1, shut as 0.'},{need:'What does comparison mean?',answer:'Check whether the two readings have equal values. They match for shut; differ for open.'},{need:'Why can random readings preserve information?',answer:'Choose the first randomly. The second is identical for shut and opposite for open; either reading alone is random, but the pair distinguishes the two cases.'}],explanation_path:'Answer directly, define the real fact, demonstrate the two possible pairs and clarify why the individual readings do not identify the fact.',visual_strategy:'Show an actual hatch, two readable markers and animate their comparison. Let the learner alter the hatch and compare again.',limits:'This is an illustrative encoding rule, not a claim about every physical system.'};
const narration=[{id:'line1',start:0,end:12,text:'A bit records a choice between two possibilities. The relationship between two readings can encode that choice. Here the hatch is open or shut.'},{id:'line2',start:12,end:23,text:'Matching readings mean shut; different readings mean open. Compare the two values side by side.'},{id:'line3',start:23,end:35,text:'The first reading is random. The second is identical for shut and opposite for open. Neither alone tells you the hatch state; together they do.'}];
const artifact={hash:'a'.repeat(64),timeline:{title:'A real fact in two readings',duration:35,narration}};
const args={direct_answer:{slot:1,excerpt:'A bit records a choice between two possibilities.'},coverage:[{point:1,slot:1,excerpt:'Here the hatch is open or shut.'},{point:2,slot:2,excerpt:'Matching readings mean shut; different readings mean open.'},{point:3,slot:3,excerpt:'Neither alone tells you the hatch state; together they do.'}],review_note:'Answer the actual question, show both readings, explain the distinction between a specific fact and the encoding rule.'};
const record=createTeachingPlan(context,plan);assert.deepEqual(verifyTeachingPlan(context,record),record);
const review=createTeachingReview(context,record,artifact,args);assert.deepEqual(verifyTeachingReview(context,record,artifact,review),review);
assert.equal(teachingManifest(record,review).answer_point_count,3);assert.equal(teachingManifest(record,review).eligible_for_learner_evidence,false);assert.equal(teachingManifest(record,review).assessment,'model_self_review_literal_coverage_only');
assert.throws(()=>createTeachingPlan(context,{...plan,answer_points:[]}),/answer points/);
assert.throws(()=>createTeachingPlan(context,{...plan,answer_points:[plan.answer_points[0],plan.answer_points[0]]}),/Duplicate/);
assert.throws(()=>verifyTeachingPlan({...context,topic_id:'other'},record),/identity/);
assert.throws(()=>verifyTeachingPlan({...context,learner_message:'Different question'},record),/identity/);
assert.throws(()=>createTeachingReview(context,record,artifact,{...args,coverage:args.coverage.slice(0,2)}),/every planned/);
assert.throws(()=>createTeachingReview(context,record,artifact,{...args,coverage:[args.coverage[0],args.coverage[0],args.coverage[2]]}),/once/);
assert.throws(()=>createTeachingReview(context,record,artifact,{...args,direct_answer:{slot:1,excerpt:'Unspoken central answer'}}),/excerpt/);
assert.throws(()=>createTeachingReview(context,record,artifact,{...args,direct_answer:{slot:3,excerpt:narration[2].text}}),/early narration/);
const discovery=reviseTeachingPlan(context,record,{...plan,approach:'guided_discovery',approach_reason:'The learner requests practice before the resolution.'},'Learner requests prediction practice');
assert.equal(createTeachingReview(context,discovery,artifact,{...args,direct_answer:{slot:3,excerpt:narration[2].text}}).plan_version,2);
assert.throws(()=>verifyTeachingReview(context,discovery,artifact,review),/changed/);
assert.throws(()=>verifyTeachingReview(context,record,{...artifact,hash:'b'.repeat(64)},review),/changed/);
const changed={...artifact,timeline:{...artifact.timeline,narration:narration.map((n,i)=>i===0?{...n,text:n.text.replace('A bit records','A binary digit records')}:n)}};
assert.throws(()=>verifyTeachingReview(context,record,changed,review),/excerpt/);
const old={style_mode:'production',interactive:true,objective:OBJECTIVE,target:60,voice:'captions'},live={...old,teaching_response_revision:TEACHING_REVISION,scene_continuation_enabled:true,sphere_artwork_enabled:true};
const ordinary=toolsFor(old,true,false),liveTools=toolsFor(live,true,false);
assert(!ordinary.find(t=>t.function.name==='select_environment').function.parameters.required.includes('teaching_plan'));
assert(!ordinary.some(t=>t.function.name==='revise_teaching_plan'));
for(const n of ['select_environment','fork_previous_scene'])assert(liveTools.find(t=>t.function.name===n).function.parameters.required.includes('teaching_plan'));
assert(liveTools.find(t=>t.function.name==='finish_film').function.parameters.required.includes('answer_review'));
const integrated={...live,prompt_revision:INTERACTIVE_PROMPT_REVISION,teaching_coverage_revision:TEACHING_COVERAGE_REVISION,objective:LIVE_TEACHING_OBJECTIVE};
const composed=system(integrated),standalone=system({...old,prompt_revision:INTERACTIVE_PROMPT_REVISION});
assert.equal(TEACHING_PROMPT_VERSION,'R698c.4.5-artistic-production');
assert(composed.startsWith('LEARNING SPACE — INTEGRATED TEACHING AND ARTISTIC EXPERIENCE'));
for(const phrase of ['Conceive the educational explanation and its artistic realization together','creative vision in visual_strategy','cinematography','No particular style, shot, number of movements','TEACHING COVERAGE — Identify the important ideas','entire slot containing the central answer must end','review_note',"You are MyWay's creator of learning experiences.",'mywayMotion/mywayCinema/mywayTools','window.renderExperience(ctx)'])assert(composed.includes(phrase),phrase);
for(const phrase of ['TEACHING FIRST','governs the filmmaking guidance','then realize that response as an experience','Plan the excellent conversational response first'])assert(!composed.includes(phrase),phrase);
assert(!standalone.includes('LEARNING SPACE — INTEGRATED'));assert(!standalone.includes('TEACHING COVERAGE'));assert(standalone.includes("You are MyWay's creator of learning experiences."));
assert.deepEqual(toolsFor(integrated,true,false).find(t=>t.function.name==='select_environment').function.parameters,liveTools.find(t=>t.function.name==='select_environment').function.parameters);
assert.deepEqual(toolsFor(integrated,true,false).find(t=>t.function.name==='finish_film').function.parameters,liveTools.find(t=>t.function.name==='finish_film').function.parameters);
const response=(name,a)=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({note:'fixture',actions:[{name,arguments_json:JSON.stringify(a)}]})}}]});
assert.throws(()=>decodeActions(response('select_environment',{slug:'test',reason:'r',adaptation:'a'}),liveTools),/schema/);
assert.equal(decodeActions(response('select_environment',{slug:'test',reason:'r',adaptation:'a',teaching_plan:plan}),liveTools).actions.length,1);
assert.throws(()=>decodeActions(response('finish_film',{reason:'r'}),liveTools),/schema/);
assert.equal(decodeActions(response('finish_film',{reason:'r',answer_review:args}),liveTools).actions.length,1);
const draft={title:'A response',files:['original-film.js'],narration:[{start:0,end:10,text:'An answer'}]};
for(const duration of [TEACHING_MIN_SECONDS,TEACHING_MAX_SECONDS])assert.equal(timeline({...draft,duration},live,['original-film.js']).duration,duration);
assert.throws(()=>timeline({...draft,duration:TEACHING_MAX_SECONDS+1},live,['original-film.js']),/timeline/);
assert.throws(()=>timeline({...draft,duration:71},old,['original-film.js']),/timeline/);
assert.throws(()=>createTeachingReview(context,record,{...artifact,timeline:{...artifact.timeline,duration:19}},args),/current narrated/);
console.log('PASS teaching-first contracts: direct answer and multi-part coverage, exact current narration, early answer or guided discovery, omitted/duplicate/stale/tampered receipt refusal, plan revision and scope, duration bounds, live-only tool schema and independent Studio compatibility. No educational accuracy or mastery claim. Paid calls: 0.');

// Exercise the real production service's refusal and recovery path, not just validators.
const [{default:fs},{default:os},{default:path},{createArtisticProductionService},{filmArtifact},{nativeFrame}]=await Promise.all([import('node:fs'),import('node:os'),import('node:path'),import('./artistic-production-service.mjs'),import('./film-agent-render.mjs'),import('../learning-intelligence/r681/native-scene.mjs')]);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'myway-teaching-review-')),image=Buffer.from([255,216,255,217]),identity={test:'teaching'},engine='const palette=["#294c60","#efb565"];',stage='<div id="world"><div id="thing">Hatch</div></div>',starter='window.render=t=>{};',src=`let ready=0,ctx=null;const el=document.getElementById('thing');window.renderExperience=c=>{ctx=c;el.style.transform='translateX('+(ready+c.time)+'px)';};window.mywaySnapshot=()=>({ready});el.addEventListener('pointerup',()=>{if(ctx.exploration.holding){ready++;window.mywayRecord('scene_action',{kind:'moved',interactionId:'move',cueId:ctx.cueId,epoch:ctx.exploration.epoch,value:{ready}});}});`,files=['stage.html','engine.js','original-film.js'];
const renderer={available:true,identity,frame:(source,duration,channel,interactive)=>nativeFrame(filmArtifact(source,duration,interactive),channel)},pkg={slug:'test',name:'Fixture',b:{duration:2,identity:'fixture',order:files,files:{'stage.html':stage,'engine.js':engine,'original-film.js':starter},provenance:{files:[]}},engineNames:['engine.js'],starter,stageCode:[{name:'stage.html',html:stage}],guide:'Fixture',api:[],reference:{kind:'fixture',sha256:'test'},image,receipt:{passed:true}};
const factory=()=>({catalog:()=>[{slug:'test',name:'Fixture',state:'qualified'}],select:()=>pkg,commit:'fixture',lib:{files:{LICENSE:{text:'fixture'}}}}),capture=async o=>({report:{passed:true,times:o.times,reverse_delta:0,adjacent_deltas:o.times.slice(1).map(()=>1),network_attempts:[]},image});
const sol='gpt-6.2-sol',result=(...actions)=>({id:'fixture',model:sol,usage:{prompt_tokens:1000,completion_tokens:100},choices:[{finish_reason:'stop',message:{content:JSON.stringify({note:'',actions:actions.map(([name,args])=>({name,arguments_json:JSON.stringify(args)}))})}}]});
let calls=0,projectId,service,interactionCount=0;
const point={id:'move',cue:1,prompt:'Move the object',event:'moved',gesture:'drag',x:.3,y:.5,to_x:.6,to_y:.5,key:''};
const spokenPlan={...plan,direct_answer:args.direct_answer.excerpt,answer_points:plan.answer_points.map((p,i)=>({...p,answer:args.coverage[i].excerpt}))};
const validTimeline={...artifact.timeline,files,narration:narration.map(({id,...n})=>n)};
const revisedPlan={...spokenPlan,limits:'A toy code distinguishes two possible hatch states only.'};
const projectDir=()=>path.join(tmp,'store','projects',projectId);
const hasError=(state,tool,pattern)=>state.last_results.some(x=>x.tool===tool&&pattern.test(x.result?.error??''));
const provider=async payload=>{
 calls++;const current=JSON.parse(payload.messages.at(-1).content[0].text);
 if(calls===1){
  assert(payload.messages[0].content.startsWith('LEARNING SPACE — INTEGRATED TEACHING AND ARTISTIC EXPERIENCE'));assert(payload.messages[0].content.includes('TEACHING COVERAGE'));assert(payload.messages[0].content.includes('inspect the delivered experience as its director'));
  return result(['select_environment',{slug:'test',reason:'Show a concrete fact',adaptation:'Use hatch comparison',teaching_plan:spokenPlan}]);
 }
 if(calls===2){
  assert.equal(current.teaching_response.plan.version,1);
  return result(['write_file',{name:'original-film.js',content:src}],['set_timeline',{...validTimeline,narration:[{start:0,end:12,text:'Look at the glowing sphere.'}]}],['inspect_delivery',{}]);
 }
 if(calls===3){
  assert(hasError(current,'set_timeline',/Teaching coverage missing central answer/));
  assert(hasError(current,'inspect_delivery',/timeline|ENOENT/));
  assert.equal(current.teaching_response.preproduction_coverage,null);
  for(const n of ['timeline.json',COVERAGE_FILE,'checkpoint.json','interaction-receipt.json'])assert(!fs.existsSync(path.join(projectDir(),n)),n);
  assert.equal(interactionCount,0);
  return result(['set_timeline',validTimeline],['set_explorations',{points:[point]}],['inspect_delivery',{}]);
 }
 if(calls===4){
  assert.equal(current.teaching_response.preproduction_coverage.revision,TEACHING_COVERAGE_REVISION);
  assert.equal(interactionCount,1);
  return result(['revise_teaching_plan',{teaching_plan:revisedPlan,reason:'Clarify the example boundary'}],['inspect_delivery',{}],['finish_film',{reason:'stale map',answer_review:args}]);
 }
 if(calls===5){
  assert.equal(current.teaching_response.plan.version,2);
  assert.equal(current.teaching_response.preproduction_coverage,null);
  assert(hasError(current,'inspect_delivery',/coverage timeline/));
  assert(hasError(current,'finish_film',/coverage timeline/));
  assert.equal(interactionCount,1);
  assert(!fs.existsSync(path.join(projectDir(),'teaching-review.json')));
  return result(['set_timeline',validTimeline],['inspect_delivery',{}]);
 }
 if(calls===6){
  assert.equal(current.teaching_response.preproduction_coverage.plan_version,2);
  return result(['finish_film',{reason:'fixture unrelated but literal excerpt',answer_review:{...args,direct_answer:{slot:1,excerpt:args.coverage[0].excerpt}}}]);
 }
 if(calls===7){
  assert(hasError(current,'finish_film',/complete mapped spoken commitment/));
  assert(!fs.existsSync(path.join(projectDir(),'teaching-review.json')));
  assert.throws(()=>service.getQualifiedArtifact(projectId),/Settled qualified/);
  return result(['finish_film',{reason:'fixture corrected review',answer_review:args}]);
 }
 throw Error('Unexpected provider call');
};
const options={root:tmp,store:path.join(tmp,'store'),checkout:tmp,pinFile:'unused',motionRoot:tmp,model:sol,effort:'high',renderer,capture,provider,productionAccessFactory:factory,interactionInspector:async()=>{interactionCount++;return {report:{passed:true,tests:[{id:'move',eligible_for_learner_evidence:false}]},image};}};
try{
 service=createArtisticProductionService(options);projectId=service.start({style_mode:'production',interactive:true,question:context.learner_message,objective:OBJECTIVE,target:60,budget_usd:2,voice:'captions',references:true,confirm:true},{learnerContext:context}).id;
 const settled=await service.waitForSettlement(projectId);assert.equal(settled.status,'ready',settled.error);assert.equal(calls,7);
 const m=service.getQualifiedArtifact(projectId);assert.equal(m.teaching_response.plan_version,2);assert.equal(m.teaching_response.answer_point_count,3);assert.equal(m.teaching_response.coverage_gate.revision,TEACHING_COVERAGE_REVISION);
 const restarted=createArtisticProductionService(options);assert.deepEqual(restarted.getQualifiedArtifact(projectId),m);
 const mapFile=path.join(projectDir(),COVERAGE_FILE),saved=fs.readFileSync(mapFile);
 try{const changed=JSON.parse(saved);changed.coverage[0].excerpt='Wrong';fs.writeFileSync(mapFile,JSON.stringify(changed,null,2));assert.throws(()=>restarted.getQualifiedArtifact(projectId),/coverage integrity/);}finally{fs.writeFileSync(mapFile,saved);}
 assert.deepEqual(restarted.getQualifiedArtifact(projectId),m);
 // Historical qualification parity: simulate the historical metadata shape for
 // this otherwise identical qualified fixture, without rewriting its plan/review.
 const mf=path.join(projectDir(),'metadata.json'),old=fs.readFileSync(mf);
 try{
  const historical=JSON.parse(old);delete historical.teaching_coverage_revision;delete historical.teaching_coverage_sha256;fs.writeFileSync(mf,JSON.stringify(historical,null,2));fs.rmSync(mapFile);
  const expected=structuredClone(m);delete expected.teaching_response.coverage_gate;
  assert.deepEqual(createArtisticProductionService(options).getQualifiedArtifact(projectId),expected);
 }finally{fs.writeFileSync(mf,old);fs.writeFileSync(mapFile,saved);}
 assert.equal(calls,7);console.log('PASS actual service: rejected unrelated timeline before inspection, plan revision invalidated coverage, stale render and finish refused, unrelated literal review refused, repaired map qualified, tamper and historical manifest parity; fixture calls only.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
