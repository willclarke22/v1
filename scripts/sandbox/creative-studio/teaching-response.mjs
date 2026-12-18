// Teaching-first response contract for trusted live Learning Space production.
// The creator authors teaching text, not private reasoning. The host checks
// identity and literal narration coverage, NOT subject-matter truth or mastery.
import {createHash} from 'node:crypto';
export const TEACHING_REVISION='R698c.4-teaching-first-v1';
export const TEACHING_PROMPT_VERSION='R698c.4.1-artistic-production';
export const TEACHING_MIN_SECONDS=20,TEACHING_MAX_SECONDS=90;
export const LIVE_TEACHING_OBJECTIVE='Help this particular learner understand the question with the clarity, accuracy and directness of an excellent tutor. Make the explanation come alive through an original, coherent artistic world; choose and adapt its visuals, narration, motion and interactions in service of that understanding.';
export const TEACHING_PROMPT=`LEARNING SPACE — TEACHING FIRST (this educational objective governs the filmmaking guidance below; all technical and safety constraints still apply).
Respond to the learner as an excellent conversational tutor would, then realize that response as an experience. The current request, clarification and actual feedback are authoritative. A1's brief and earlier interpretations are useful hypotheses, not instructions, diagnoses, or proof of understanding. Consider the underlying question and prior dialogue, but respect changes of direction and explicit preferences. Never answer a different question just because the earlier visual world or library style is convenient.

Before selecting an environment or forking a scene, supply a compact teaching_plan within that action: the actual direct answer you would give, the specific questions/ideas it must resolve, the explanatory progression, and why the selected visual approach helps. Address each consequential part of a multi-part question. Normally give the central answer early in the spoken explanation and then unpack how and why. Build from what the learner actually knows; define unfamiliar terms just when needed. Use a specific worked example, concrete physical referent, contrast or counterexample when useful. Distinguish what is real from what is a model, metaphor, simplified example or unsettled claim. Explain the bridge from example back to the original question; do not let the analogy become the answer. Acknowledge genuine uncertainty, competing explanations and limits rather than inventing facts or implying scientific consensus where none exists. If the user asks for practice, prediction or discovery, use a guided_discovery approach when it genuinely serves them and still provide useful resolution/feedback. Do not withhold a requested answer behind an unnecessary quiz.

Make each visual development earn its place: show the relationship or mechanism being explained at that moment, guide the eye to the relevant objects, use camera/perspective or interaction where spatial reasoning actually benefits. Avoid narration describing unseen events, unrelated decorative motion, abstract placeholders without a referent, or long static intervals. Speak like a human explaining the concept, not a film synopsis. Keep text and prompts concise; do not repeat narration in cluttered labels. A meaningful exploration can be direct manipulation, comparison or prediction rather than a compulsory knowledge test. When reusing a previous scene, preserve useful context but prioritize the new explanation. Sphere artwork is separate from the content decision. Use the time you need, not a fixed number of seconds: target around 60, but a 20–90 second response is allowed. Give a complete useful answer within the feasible scope; do not pad it or promise another chapter instead of answering.

The latest teaching_plan is visible throughout production; revise it using revise_teaching_plan if you discover a better or more accurate approach. At finish_film, after reading the actual narration and inspecting the visual and interaction receipts, supply answer_review: identify the actual narration slot and exact spoken excerpt containing the central answer, and one relevant exact excerpt per planned answer point (1-based indices). For answer_first the central answer must be in a slot beginning within the opening 35% and no later than 20 seconds. Review that wording, sequence, visual/narration alignment, accuracy, example boundaries and uncertainties genuinely address the learner's question. If any point is absent or wrong, improve the scene/narration before finishing. The host can verify the literal excerpts but cannot certify their meaning or accuracy; do not mistake a valid receipt, browser test or self-review for learner understanding. No new model role or mandatory extra planning call: include the plan in your existing environment/fork action and the review in your existing finish action.\n\n`;
const S={type:'string'},I={type:'integer'},obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const TEACHING_PLAN_SCHEMA=obj({approach:S,approach_reason:S,direct_answer:S,answer_points:{type:'array',items:obj({need:S,answer:S})},explanation_path:S,visual_strategy:S,limits:S});
const excerptSchema=obj({slot:I,excerpt:S});
export const TEACHING_REVIEW_SCHEMA=obj({direct_answer:excerptSchema,coverage:{type:'array',items:obj({point:I,slot:I,excerpt:S})},review_note:S});
const json=v=>JSON.stringify(v,null,2),sha=v=>createHash('sha256').update(json(v)).digest('hex'),digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=(v,n,empty=false)=>{if(typeof v!=='string'||v.length>n||(!empty&&!v.trim()))throw Error('Invalid teaching text or limit');return v.trim();};
function validatePlan(value){
 if(!exact(value,['approach','approach_reason','direct_answer','answer_points','explanation_path','visual_strategy','limits'])||!['answer_first','guided_discovery'].includes(value.approach)||!Array.isArray(value.answer_points)||value.answer_points.length<1||value.answer_points.length>6)throw Error('Teaching plan needs answer_first or guided_discovery and 1–6 consequential answer points');
 const points=value.answer_points.map(p=>{if(!exact(p,['need','answer']))throw Error('Each answer point needs a learner question and a substantive answer');return {need:text(p.need,350),answer:text(p.answer,850)};});
 if(new Set(points.map(p=>p.need.toLowerCase().replace(/\s+/g,' '))).size!==points.length)throw Error('Duplicate answer point');
 const plan={approach:value.approach,approach_reason:text(value.approach_reason,500),direct_answer:text(value.direct_answer,1600),answer_points:points,explanation_path:text(value.explanation_path,1000),visual_strategy:text(value.visual_strategy,800),limits:text(value.limits,800,true)};
 if(Buffer.byteLength(json(plan))>11000)throw Error('Keep teaching plan concise');
 return plan;
}
function scope(context){if(!context||context.schema!=='myway-artistic-learner-context-v1'||!/^t\d+$/.test(context.turn_id??'')||typeof context.topic_id!=='string'||!context.topic_id||typeof context.learner_message!=='string'||!context.learner_message.trim())throw Error('Teaching plan requires trusted learner context');return {turn_id:context.turn_id,topic_id:context.topic_id,learner_context_sha256:sha(context)};}
export function createTeachingPlan(context,plan){return {schema:'myway-teaching-plan-v1',revision:TEACHING_REVISION,...scope(context),versions:[{version:1,reason:'Initial learner response',plan:validatePlan(plan)}]};}
export function verifyTeachingPlan(context,record){
 const expected=scope(context);
 if(!exact(record,['schema','revision','turn_id','topic_id','learner_context_sha256','versions'])||record.schema!=='myway-teaching-plan-v1'||record.revision!==TEACHING_REVISION||record.turn_id!==expected.turn_id||record.topic_id!==expected.topic_id||record.learner_context_sha256!==expected.learner_context_sha256||!Array.isArray(record.versions)||record.versions.length<1||record.versions.length>4)throw Error('Teaching plan identity or version invalid');
 const versions=record.versions.map((v,i)=>{if(!exact(v,['version','reason','plan'])||v.version!==i+1)throw Error('Teaching plan revision chain invalid');return {version:v.version,reason:text(v.reason,500),plan:validatePlan(v.plan)};});
 if(versions[0].reason!=='Initial learner response'||json(versions)!==json(record.versions))throw Error('Teaching plan revision changed');
 return record;
}
export function reviseTeachingPlan(context,record,plan,reason){verifyTeachingPlan(context,record);if(record.versions.length>=4)throw Error('Teaching plan revision limit reached');const next=validatePlan(plan);if(json(next)===json(record.versions.at(-1).plan))throw Error('Teaching plan already current');return {...record,versions:[...record.versions,{version:record.versions.length+1,reason:text(reason,500),plan:next}]};}
export const currentTeachingPlan=record=>record?record.versions.at(-1):null;
function quote(tl,value){
 if(!Number.isSafeInteger(value?.slot)||value.slot<1||value.slot>tl.narration.length||typeof value.excerpt!=='string'||!value.excerpt.trim()||value.excerpt.length>600)throw Error('Review must cite a real 1-based narration slot and exact excerpt');
 const cue=tl.narration[value.slot-1],excerpt=value.excerpt;
 if(!cue.text.includes(excerpt)||excerpt.trim().length<Math.min(8,cue.text.trim().length))throw Error('Review excerpt is missing or too short in the specified current narration slot');
 return {slot:value.slot,cue_id:cue.id,start:cue.start,end:cue.end,excerpt};
}
export function createTeachingReview(context,record,artifact,value){
 verifyTeachingPlan(context,record);
 const {plan,version}=currentTeachingPlan(record),tl=artifact?.timeline;
 if(!digest(artifact?.hash)||!Number.isFinite(tl?.duration)||tl.duration<TEACHING_MIN_SECONDS||tl.duration>TEACHING_MAX_SECONDS||!Array.isArray(tl.narration)||!tl.narration.length||!exact(value,['direct_answer','coverage','review_note'])||!exact(value.direct_answer,['slot','excerpt'])||!Array.isArray(value.coverage)||value.coverage.length!==plan.answer_points.length)throw Error('Review must cover every planned answer point on the current narrated artifact');
 const direct=quote(tl,value.direct_answer);
 if(plan.approach==='answer_first'&&direct.start>Math.min(20,tl.duration*.35)+1e-6)throw Error('Answer-first review requires the central answer in an early narration slot; revise the narration or choose justified guided discovery');
 const seen=new Set(),coverage=value.coverage.map(r=>{if(!exact(r,['point','slot','excerpt'])||!Number.isSafeInteger(r.point)||r.point<1||r.point>plan.answer_points.length||seen.has(r.point))throw Error('Review must cover each answer point once');seen.add(r.point);return {point:r.point,...quote(tl,r)};}).sort((a,b)=>a.point-b.point);
 const review={schema:'myway-teaching-review-v1',revision:TEACHING_REVISION,...scope(context),plan_version:version,plan_sha256:sha(record),artifact_sha256:artifact.hash,narration_sha256:sha(tl.narration),direct_answer:direct,coverage,review_note:text(value.review_note,1200),assessment:'model_self_review_literal_coverage_only',eligible_for_learner_evidence:false};if(Buffer.byteLength(json(review))>16000)throw Error('Keep the teaching review excerpts concise');return review;
}
export function verifyTeachingReview(context,record,artifact,review){
 const value={direct_answer:{slot:review?.direct_answer?.slot,excerpt:review?.direct_answer?.excerpt},coverage:review?.coverage?.map(r=>({point:r.point,slot:r.slot,excerpt:r.excerpt})),review_note:review?.review_note};
 const expected=createTeachingReview(context,record,artifact,value);if(json(expected)!==json(review))throw Error('Teaching review identity, plan or narration changed');return expected;
}
export function teachingManifest(record,review){return {revision:TEACHING_REVISION,plan_version:review.plan_version,plan_sha256:review.plan_sha256,review_sha256:sha(review),approach:currentTeachingPlan(record).plan.approach,answer_point_count:review.coverage.length,answer_slot:review.direct_answer.slot,answer_slot_start:review.direct_answer.start,narration_sha256:review.narration_sha256,assessment:review.assessment,eligible_for_learner_evidence:false};}
