// R698c.4.1: a deterministic pre-production commitment gate, not a semantic judge.
// Historical R698c.4 plans/reviews keep their original schema and identity.
import {createHash} from 'node:crypto';
import {TEACHING_REVISION,TEACHING_MIN_SECONDS,TEACHING_MAX_SECONDS,verifyTeachingPlan,currentTeachingPlan} from './teaching-response.mjs';

export const TEACHING_COVERAGE_REVISION='R698c.4.1-spoken-commitments-v1';
export const COVERAGE_FILE='teaching-coverage.json';
const json=x=>JSON.stringify(x,null,2),sha=x=>createHash('sha256').update(json(x)).digest('hex');
export const TEACHING_COVERAGE_PROMPT=`TEACHING COVERAGE — Identify the important ideas the learner needs to understand within your integrated educational and artistic experience. Express the central answer and consequential explanatory points as meaningful learner-facing spoken commitments. Make teaching_plan.direct_answer and each answer_points[i].answer a short, meaningful learner-facing sentence or clause you intend to speak verbatim (including punctuation and case). Do not write abstract production notes in these fields. Each consequential answer point needs its own distinct spoken commitment; related points may share a slot, and the direct answer may also cover a point. Keep each commitment within one narration slot (at most 600 characters). You may speak additional explanations, examples and transitions naturally. If better wording or content emerges, revise_teaching_plan before setting or refreshing the timeline. Do not weaken or remove a consequential answer just to satisfy the check.

At set_timeline the host maps each actual planned commitment to its exact spoken location, before full-span rendering, interaction inspection or final narration synthesis. For answer_first the entire slot containing the central answer must end by the earlier of 20 seconds and 35% of the timeline, not merely start there. Use a short opening slot that completes the answer, then elaborate. For justified guided_discovery the resolution can come later. Align the visuals and exploratory action with the mapped spoken ideas, not decorative motion. Draft voice measurement remains available to fit the slots; short preliminary look studies remain available. If you revise the plan, set_timeline again even if the timeline text is unchanged. The returned coverage map identifies the current slot for each commitment; cite those actual slots and excerpts containing the complete commitments in finish_film. Final visual, interaction and audio inspection obligations remain. This gate proves literal spoken commitment coverage and slot timing, NOT semantic correctness, completeness against the user's actual question, or actual learner understanding. Judge those yourself as the teacher.\n\n`;

export function validateSpokenCommitments(record){
 const plan=currentTeachingPlan(record)?.plan;
 if(!plan)throw Error('Select an environment with the teaching plan first');
 const values=[plan.direct_answer,...plan.answer_points.map(p=>p.answer)];
 for(const v of values)if(typeof v!=='string'||v.trim().length<8||v.length>600)throw Error('Keep each spoken teaching commitment meaningful and within 8–600 characters (one narration slot)');
 const canonical=x=>x.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]+/gu,' ').trim();
 const points=values.slice(1).map(canonical);
 if(points.some(x=>!x)||new Set(points).size!==points.length)throw Error('Planned answer points need distinct spoken commitments, not repeated wording');
 return record;
}
function locate(tl,phrase,label){
 for(let i=0;i<tl.narration.length;i++){
  const cue=tl.narration[i],offset=cue.text.indexOf(phrase);
  if(offset!==-1)return {slot:i+1,cue_id:cue.id,start:cue.start,end:cue.end,offset,excerpt:phrase};
 }
 throw Error('Teaching coverage missing '+label+': '+JSON.stringify(phrase).slice(0,620)+'. Speak the planned commitment verbatim within one slot, or revise the plan to accurate intended wording.');
}
export function createTeachingCoverage(context,record,tl){
 verifyTeachingPlan(context,record);validateSpokenCommitments(record);
 const {plan,version}=currentTeachingPlan(record);
 if(!Number.isFinite(tl?.duration)||tl.duration<TEACHING_MIN_SECONDS||tl.duration>TEACHING_MAX_SECONDS||!Array.isArray(tl.narration)||!tl.narration.length)throw Error('Teaching coverage requires a current narrated 20–90 second timeline');
 let end=0;
 for(const [i,n] of tl.narration.entries()){
  if(n.id!=='line'+(i+1)||!Number.isFinite(n.start)||!Number.isFinite(n.end)||n.start<end||n.end<=n.start||n.end>tl.duration||typeof n.text!=='string'||!n.text.trim()||n.text.length>600)throw Error('Teaching coverage requires valid ordered narration slots');
  end=n.end;
 }
 const direct=locate(tl,plan.direct_answer,'central answer');
 if(plan.approach==='answer_first'&&direct.end>Math.min(20,tl.duration*.35)+1e-6)throw Error('Answer-first commitment slot must END within the opening 35% and no later than 20 seconds; shorten/split the opening narration slot or adjust the feasible duration.');
 const coverage=plan.answer_points.map((p,i)=>({point:i+1,...locate(tl,p.answer,'answer point '+(i+1))}));
 // Distinct commitments should not all be satisfied by the very same fragment.
 // Sharing a slot or a sentence is allowed; identical/contained spans are not.
 for(let i=0;i<coverage.length;i++)for(let j=i+1;j<coverage.length;j++){
  const a=coverage[i],b=coverage[j];
  if(a.slot===b.slot&&((a.offset<=b.offset&&a.offset+a.excerpt.length>=b.offset+b.excerpt.length)||(b.offset<=a.offset&&b.offset+b.excerpt.length>=a.offset+a.excerpt.length)))throw Error('Answer points '+a.point+' and '+b.point+' reuse the same or contained spoken commitment; give each consequential point its own wording.');
 }
 return {schema:'myway-teaching-coverage-v1',revision:TEACHING_COVERAGE_REVISION,teaching_revision:TEACHING_REVISION,turn_id:record.turn_id,topic_id:record.topic_id,learner_context_sha256:record.learner_context_sha256,plan_version:version,plan_sha256:sha(record),narration_sha256:sha(tl.narration),duration:tl.duration,direct_answer:direct,coverage,assessment:'exact_planned_spoken_commitments_only',eligible_for_learner_evidence:false};
}
export function verifyTeachingCoverage(context,record,tl,receipt){
 const expected=createTeachingCoverage(context,record,tl);
 if(json(receipt)!==json(expected))throw Error('Teaching coverage stale or changed; set_timeline again with the current plan and narration');
 return expected;
}
export function verifyReviewCoverage(review,receipt){
 const check=(row,mapped,label)=>{
  if(!row||row.slot!==mapped.slot||row.cue_id!==mapped.cue_id||row.start!==mapped.start||row.end!==mapped.end||typeof row.excerpt!=='string'||!row.excerpt.includes(mapped.excerpt))throw Error('Final review excerpt for '+label+' must contain the complete mapped spoken commitment in slot '+mapped.slot);
 };
 check(review.direct_answer,receipt.direct_answer,'central answer');
 if(review.coverage.length!==receipt.coverage.length)throw Error('Final review coverage count changed');
 for(const p of receipt.coverage)check(review.coverage.find(r=>r.point===p.point),p,'answer point '+p.point);
 if(review.plan_sha256!==receipt.plan_sha256||review.narration_sha256!==receipt.narration_sha256||review.plan_version!==receipt.plan_version)throw Error('Final review no longer matches pre-production teaching coverage');
}
export function coverageSummary(receipt){
 const slot=r=>({slot:r.slot,cue_id:r.cue_id,start:r.start,end:r.end});
 return {revision:receipt.revision,receipt_sha256:sha(receipt),plan_version:receipt.plan_version,direct_answer:slot(receipt.direct_answer),coverage:receipt.coverage.map(r=>({point:r.point,...slot(r)})),assessment:receipt.assessment,eligible_for_learner_evidence:false};
}
