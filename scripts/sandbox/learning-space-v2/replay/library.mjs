import {artisticChapter} from './artistic-chapter.mjs';
import {cueAudio,savedVoice} from '../../learning-intelligence/r681/speech-delivery.mjs';
// R692B read-only adapters for explicitly registered local R681 sessions.
// The existing R681 composition, execution policies and verified narration readers remain authoritative.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {experienceCosts} from '../../learning-intelligence/r681/costs.mjs';
import {compose,timedPlan} from '../../learning-intelligence/r681/composition.mjs';
import {nativeScreen,nativeFrame} from '../../learning-intelligence/r681/native-scene.mjs';
import {automaticPolicy,workerFrame} from '../../learning-intelligence/r681/automatic.mjs';
import {paidAudio,isPaid} from '../../learning-intelligence/r681/narration.mjs';
import {localAudio} from '../../learning-intelligence/r62c/local-speech.mjs';
import {readReport} from '../../learning-intelligence/r62b3/render-review.mjs';
export const LEGACY='learning01-saved-replay';
export const sessionName=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(s)&&!s.startsWith('xtest-');
const sha=b=>createHash('sha256').update(b).digest('hex');
const text=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim():fallback;
export function checkedPath(root,...parts){let p=path.resolve(root);for(const s of parts){if(typeof s!=='string'||!s||s==='.'||s==='..'||/[\\/]/.test(s))throw Error('Invalid path segment');p=path.join(p,s);if(fs.lstatSync(p).isSymbolicLink())throw Error('Symlink/junction refused');}return p;}
function json(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>64*1024*1024)throw Error('Invalid or oversized local JSON');return JSON.parse(fs.readFileSync(p,'utf8'));}
export function registeredSessions(file){if(!fs.existsSync(file))return [];const j=json(file);if(!Array.isArray(j.sessions)||j.sessions.length>24||j.sessions.some(x=>!sessionName(x))||new Set(j.sessions).size!==j.sessions.length)throw Error('Invalid replay registry');return j.sessions;}
export function execution(a,dir){if(a.delivery==='text')return {kind:'text',allowed:true};if(a.delivery!=='visual')return {kind:'text',allowed:false,reason:'Unknown delivery type'};
 // Same opt-in native profile as R681, without tying playback to a process-global launch flag.
 // The local replay launcher is explicitly a native-browser environment; do not downgrade native code to worker.
 if(a.runtime_profile==='native-browser-pilot'&&!a.resource_manifest?.length){const s=nativeScreen(a);return {kind:'native',allowed:s.screen_pass,reason:s.issues.join(', ')};}
 return automaticPolicy({...a,runtime_profile:'worker'},readReport(dir,a),false,true);
}
export function frameFor(a,kind,channel){if(kind==='native')return nativeFrame(a,channel);if(kind==='worker')return workerFrame(a,channel);throw Error('Scene execution not available');}
function cached(dir,a){const chosen=savedVoice(dir,a,null);if(chosen)return cueAudio(dir,a,chosen);let pref;try{const filename=(a.revision?.id??a.turn_id)+'-delivery.json';pref=json(checkedPath(dir,filename)).effective_voice;}catch{}if(pref==='captions')return {};const choices=[...new Set([pref,'realtime-mini','realtime-full','local'].filter(v=>v==='local'||isPaid(v)))];let best={};for(const v of choices){const rows=v==='local'?localAudio(dir,a):paidAudio(dir,a,v);if(Object.keys(rows).length>Object.keys(best).length)best=rows;if(Object.keys(rows).length===a.narration.length)break;}return best;}
export function buildSession(dir,sid,{audioReader=cached,artisticReader=null}={}){if(!sessionName(sid))throw Error('Invalid session ID');const state=json(checkedPath(dir,'state.json'));if(state.mode!=='real'||state.learner!==sid||!Array.isArray(state.turns)||!Array.isArray(state.topics)||!state.artifacts)throw Error('Not a matching real R681 journey');
 const costs=experienceCosts(state,dir).turns;
 const entries=[];for(const topic of state.topics){const turns=state.turns.filter(t=>t.topic_id===topic.id),roots=turns.map(t=>state.artifacts[t.variants?.bx]).filter(a=>a&&a.variant==='bx'&&!a.parent_id&&Array.isArray(a.narration)&&a.narration.length),artistic=turns.map(t=>artisticChapter(t,artisticReader)).filter(Boolean);if(!roots.length&&!artistic.length)continue;
  const id='replay-'+sha(JSON.stringify([sid,topic.id])).slice(0,32),audio=new Map(),scenes=new Map(),resources={},chapters=[];
  for(const root of roots){const plan=compose(state,root);for(const aid of new Set(plan.cues.map(c=>c.artifact_id))){if(resources[aid])continue;const a=state.artifacts[aid];if(!a||a.variant!=='bx'||!Array.isArray(a.narration)||!a.narration.length)throw Error('Invalid composition source');const policy=execution(a,dir);scenes.set(aid,{artifact:a,policy});const rows=audioReader(dir,a);resources[aid]={};for(const n of a.narration){const r=rows[n.id];if(!r)continue;const rel=path.relative(dir,r.file).split(path.sep);let b;try{const p=checkedPath(dir,...rel);if(!fs.lstatSync(p).isFile())continue;b=fs.readFileSync(p);}catch{continue;}const hash=sha(b);if(hash!==r.audio_sha256||b.subarray(0,4).toString()!=='RIFF'||!Number.isFinite(r.duration)||r.duration<=0)continue;const file=hash+'.wav';audio.set(file,b);resources[aid][n.id]={duration:r.duration,file};}}
   const timing=timedPlan(plan,state,resources);const cues=timing.cues.map(c=>{const {artifact:a,policy}=scenes.get(c.artifact_id),n=a.narration.find(n=>n.id===c.cue_id),r=resources[a.id][n.id];return {...c,text:n.text,delivery:policy.allowed&&policy.kind!=='text'?'visual':'text',fallback:policy.allowed?null:policy.reason,audio:r?'/audio/'+r.file:null};});
   const revisions=(state.revisions??[]).filter(r=>r.parent_artifact_id===root.id).map(r=>({id:r.id,active:timing.revision_ids.includes(r.id),available:!!r.artifact_id&&r.screen?.allowed!==false,mode:r.implementation_mode??'segment',targets:r.teaching_target_cue_ids??r.target_cue_ids,route:r.decision?.route,reason:r.adaptive_validation?.status==='rejected'?r.adaptive_validation.reason:r.decision?.reason,speed:r.decision?.runtime_speed}));const marks=(state.events??[]).filter(e=>e.type==='feedback'&&(e.artifact_id===root.id||state.artifacts[e.artifact_id]?.parent_id===root.id)&&Array.isArray(e.details?.target_cue_ids)&&!(state.revisions??[]).some(r=>r.feedback_event_id===e.id)).slice(-12).map(e=>({id:e.id,reason:e.details.reason,targets:e.details.target_cue_ids}));
   const operations=costs[root.turn_id]?.operations??[];const generationCosts=operations.map(o=>({id:o.id,kind:o.id===root.turn_id?'generation':'revision',known_usd:o.known_usd,incomplete:o.incomplete}));
   chapters.push({id:root.id,root_sha256:root.content_sha256,generationCosts,title:text(root.title,'Learning experience'),total:timing.total,cues,revision_ids:timing.revision_ids,revisions,marks});}
  for(const c of artistic){c.generationCosts=(costs[c.turn_id]?.operations??[]).filter(o=>!o.id.startsWith('env-')).map(o=>({id:o.id,kind:o.id===c.turn_id?'generation':'revision',known_usd:o.known_usd,incomplete:o.incomplete}));chapters.push(c);}
  const order=new Map(turns.map((t,i)=>[t.id,i]));chapters.sort((a,b)=>(order.get(a.turn_id??state.artifacts[a.id]?.turn_id)??0)-(order.get(b.turn_id??state.artifacts[b.id]?.turn_id)??0));
  const alternatives=turns.flatMap(t=>(t.artistic_alternatives??[]).map(p=>{const c=artisticChapter({...t,artistic_production:p},artisticReader);return c?{...c,alternative_of:t.artistic_production?.project_id,source_project_id:p.reimagination?.source_project_id,generationCosts:[{id:'env-'+p.reimagination?.request_id,kind:'environment reimagining',known_usd:p.accounting?.known_usd??0,incomplete:p.accounting?.billing_unknown??false}]}:null;}).filter(Boolean));
  entries.push({id,alternatives,topicId:topic.id,sessionId:sid,title:text(topic.title,'Learning topic'),description:text(topic.semantic_description??topic.description??roots[0]?.teaching_intent,'Saved learning experience'),chapters,scenes,audio,legacyFit:false});}
 return entries;
}
export function catalogEntry(e){return {id:e.id,title:e.title,description:e.description,chapterTitle:e.chapters[0]?.title??'',chapterCount:e.chapters.length};}
