import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {validateShape} from './discovery-contract.mjs';
export const CLARIFICATION_VERSION='r694b132-selective-investigation-v1';
const str={type:'string'},nul={type:['string','null']},arr=items=>({type:'array',items}),obj=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const visual=obj({kind:{type:'string',enum:['icon','concept','scene']},description:str,icon:nul,artifact_id:nul,cue_id:nul});
const questionSchema=obj({prompt:str,intention:str,hypotheses:arr(str),evidence_ids:arr(str),record_ids:arr(str),focus_topic_ids:arr(str),options:arr(obj({label:str,possible_meaning:str,visual}))});
export const clarificationSchema=s=>({...s,properties:{...s.properties,clarification:{anyOf:[questionSchema,{type:'null'}]}},required:[...s.required,'clarification']});
export const CLARIFICATION_ADDITION=`Consider the learner's current curiosity in relation to what you have come to understand about them throughout their Learning Space.

Consider their existing understanding, unresolved difficulties, previous experiences and potential underlying relationships across topics. Remain open to discovering that your previous interpretations are incomplete or mistaken.

When resolving an uncertainty could meaningfully change the experience that would best serve the learner, consider asking them a question. Be purposeful about what their response could reveal. You may investigate their intention, starting point, understanding, reasoning or a possible underlying difficulty. Consider how they could distinguish competing explanations, demonstrate understanding in another context or challenge an existing hypothesis.

Think creatively about what the learner could see, compare or recall. Draw upon their existing experiences where meaningful. Distinguish uncertainties worth resolving before an experience begins from those that could be investigated more naturally through the experience itself. Avoid unnecessary interruption. When you can meaningfully meet the learner where they are without asking, proceed.

Preserve what their response actually reveals, including its context, limitations and remaining uncertainty.`;
export const clarificationPrompt=base=>base+'\n\n'+CLARIFICATION_ADDITION+'\n\nTechnical contract: Return clarification:null unless a single pre-creation question is worth the interruption. Ask one short question (max 600 characters), with zero choices for a written response or 2–3 distinct choices (max 180 characters each). The host offers a written alternative, uncertainty and Just begin. Give a private intention and competing hypotheses, referencing only the supplied evidence and record IDs. Zero to two focus topic IDs from clarification_context; a new current topic may not yet have a sphere. Use icon or concept description only, or exact saved artifact and cue from clarification_context. No executable content or invented topics/relationships. Do not imply mastery from a self-report, an unscored choice, or presentation. The learner may not see the visual as intended. Do not reveal answers in question wording. Private intentions are not evidence. Larger diagnostic activities belong in the learning experience. The original assessment is required regardless of whether you ask.';
const clip=(s,n)=>String(s??'').slice(0,n);
export function clarificationContext(state,topic,packet){
 const relevant=new Set([topic.id,...packet.memory_candidates.flatMap(r=>r.topics??[])]);
 const topics=state.topics.filter(t=>relevant.has(t.id)).slice(-24).map(t=>({id:t.id,title:clip(t.title,160),has_experience:state.turns.some(x=>x.topic_id===t.id&&x.variants?.bx)}));
 if(!topics.some(t=>t.id===topic.id))topics.unshift({id:topic.id,title:clip(topic.title,160),has_experience:false});
 const experiences=Object.values(state.artifacts).filter(a=>topics.some(t=>t.id===a.topic_id)&&a.delivery==='visual'&&a.content_sha256&&a.narration?.length).slice(-12).reverse().map(a=>({id:a.id,topic_id:a.topic_id,title:clip(a.title,160),sha256:a.content_sha256,cues:a.narration.slice(0,24).map(c=>({id:c.id,text:clip(c.text,100)}))}));
 const context={version:CLARIFICATION_VERSION,current_topic:{id:topic.id,title:topic.title,has_experience:topics.find(t=>t.id===topic.id).has_experience},topics,experiences,allowed_evidence_ids:[...packet.allowed_evidence_ids],record_ids:packet.memory_candidates.map(r=>r.id),visual_references_not_exposure:true};
 while(Buffer.byteLength(JSON.stringify(context))>10000&&experiences.length)experiences.pop();return context;
}
const distinct=a=>new Set(a).size===a.length;
export function validateClarification(raw,context){
 if(raw==null)return null;validateShape(raw,questionSchema,'clarification');
 if(raw.prompt.length>600||raw.intention.length>1000||raw.hypotheses.length>6||raw.options.length===1||raw.options.length>3||raw.focus_topic_ids.length>2)throw Error('Invalid clarification bounds');
 for(const [ids,allowed] of [[raw.evidence_ids,context.allowed_evidence_ids],[raw.record_ids,context.record_ids],[raw.focus_topic_ids,context.topics.map(t=>t.id)]])if(!distinct(ids)||ids.some(id=>!allowed.includes(id)))throw Error('Unknown clarification reference');
 if(!distinct(raw.options.map(o=>o.label.trim().toLowerCase())))throw Error('Duplicate clarification choices');
 const options=raw.options.map((o,i)=>{const v=o.visual;if(o.label.length>180||v.description.length>300)throw Error('Clarification choice too long');let a=null;if(v.kind==='scene'){a=context.experiences.find(a=>a.id===v.artifact_id&&a.cues.some(c=>c.id===v.cue_id));if(!a||v.icon!==null)throw Error('Invalid saved scene reference');}else if(v.artifact_id!==null||v.cue_id!==null||(v.kind==='icon'?!/^[a-z][a-z0-9-]{0,39}$/.test(v.icon??''):v.icon!==null))throw Error('Invalid visual reference');return {...o,id:['a','b','c'][i],visual:{...v,artifact_sha256:a?.sha256??null}};});
 const q={...raw,id:randomUUID(),topic:context.current_topic,options,version:CLARIFICATION_VERSION};q.sha256=createHash('sha256').update(JSON.stringify(q)).digest('hex');return q;
}
export function publicClarification(q){return {id:q.id,sha256:q.sha256,prompt:q.prompt,topic:q.topic,focus_topic_ids:q.focus_topic_ids,options:q.options.map(({id,label,visual})=>({id,label,visual}))};}
export function clarificationResponse(q,p){if(p.question_id!==q.id||p.question_sha256!==q.sha256)throw Error('Clarification question changed');const selection=p.selection,option=q.options.find(o=>o.id===selection);if(!option&&!['other','unsure','skip'].includes(selection))throw Error('Invalid clarification response');if(selection==='other'&&(typeof p.text!=='string'||!p.text.trim()||p.text.length>1000))throw Error('Written answer must be 1–1000 characters');if(selection!=='other'&&p.text!==undefined)throw Error('Unexpected clarification text');return {selection,value:option?.label??(selection==='other'?p.text.trim():selection==='unsure'?"I'm not sure":null),answered_at:new Date().toISOString()};}
export function clarificationObservation(state,topic,original,q,response,id){if(response.selection==='skip')throw Error('Skip is not evidence');const text=JSON.stringify({question:q.prompt,options:q.options.map(o=>({id:o.id,label:o.label})),response:response.value});return {id,topic_id:topic.id,kind:'human_clarification_response',text,compact_index_text:clip(original.text+' '+text,3000),conditions:{source:'human_clarification',original_observation_id:original.id,question_id:q.id,question_sha256:q.sha256,selection:response.selection,focus_topic_ids:q.focus_topic_ids,visual_references:q.options.map(o=>o.visual),visual_presentation_unverified:true,not_independently_scored:true,fixture:state.mode==='fixture'},teaching_exposure_before_attempt:original.teaching_exposure_before_attempt??[],not_human_ground_truth:state.mode==='fixture'};}
// Gate only exists during an accepted human turn. Persist question/response before resuming.
// An abandoned request expires without automatically generating paid content.
export function createClarificationGate(q,requestId,directory,{timeoutMs=15*60*1000}={}){
 if(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId))throw Error('Invalid clarification request ID');
 const file=path.join(directory,'clarification-'+q.id+'.json');let resolve,reject,settled=false;
 const record={schema:CLARIFICATION_VERSION,request_id:requestId,question:q,status:'waiting',created_at:new Date().toISOString()};
 function save(){const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify(record,null,2),{mode:0o600});fs.renameSync(temp,file);}
 save();const wait=new Promise((a,b)=>{resolve=a;reject=b;});
 const timer=setTimeout(()=>{if(settled)return;settled=true;record.status='expired_no_retry';try{save();}catch{}reject(Error('Clarification expired; no further paid creation was started.'));},timeoutMs);timer.unref?.();
 return {publicQuestion:publicClarification(q),wait,answer(p){if(settled)throw Error('Clarification already resolved');const response=clarificationResponse(q,p);record.response=response;record.status=response.selection==='skip'?'skipped':'answered';save();settled=true;clearTimeout(timer);resolve(response);return {accepted:true,question:null};}};
}
