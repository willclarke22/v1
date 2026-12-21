// Local, read-only cinematic replay for the explicit private journey export.
// The renderer works from the qualified frame and existing WAVs, not the learner's desktop.
import {projectedArtisticTurns} from './environment-selection.mjs';
import {createHash,randomBytes} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const MiB=1024*1024;
export const REPLAY_LIMITS=Object.freeze({chapters:3,bytes:48*MiB,chapterBytes:24*MiB,fps:15,timeoutMs:240000});
export const REPLAY_KIND='canonical_narrated_replay';
// Per-server bounded cache; never stores a learner visit or writes to disk.
export function createJourneyVideoCache({maxBytes=96*MiB,maxEntries=6}={}){
 const rows=new Map();let bytes=0;
 const remove=key=>{const row=rows.get(key);if(row){bytes-=row.video.length;rows.delete(key);}};
 return {get(key){const row=rows.get(key);if(!row)return null;if(sha(row.video)!==row.receipt.sha256){remove(key);return null;}rows.delete(key);rows.set(key,row);return {video:Buffer.from(row.video),receipt:{...structuredClone(row.receipt),cache_hit:true}};},put(key,row){if(row.video.length>maxBytes||maxEntries<1)return;remove(key);while(rows.size&&(rows.size>=maxEntries||bytes+row.video.length>maxBytes))remove(rows.keys().next().value);rows.set(key,{video:Buffer.from(row.video),receipt:structuredClone(row.receipt)});bytes+=row.video.length;},stats:()=>({entries:rows.size,bytes})};
}
export async function renderQualifiedJourneyVideo(turn,readQualified,{renderer,cache}={}){
 const m=readQualified(turn,'manifest'),tl=m.timeline,p=turn.artistic_production;
 if(m.project_id!==p.project_id||m.artifact_sha256!==p.manifest?.artifact_sha256||m.learning_turn_id!==turn.id||m.learning_topic_id!==turn.topic_id||!tl||!Number.isFinite(tl.duration)||tl.duration<1||tl.duration>120||!Array.isArray(tl.narration)||!Array.isArray(m.audio))throw Error('Qualified replay identity or timeline unavailable');
 const channel=randomBytes(16).toString('hex'),frame=readQualified(turn,'frame',channel);
 if(typeof frame?.html!=='string')throw Error('Qualified frame unavailable');
 const audio=tl.narration.flatMap(n=>{
  if(m.voice==='captions')return [];
  const row=m.audio.find(a=>a.id===n.id);
  if(!row||!Number.isFinite(row.duration)||row.duration<=0||row.duration>n.end-n.start+.02)throw Error('Verified narration missing or out of bounds');
  const bytes=readQualified(turn,'audio',n.id);
  if(!Buffer.isBuffer(bytes)||bytes.length>10*MiB||sha(bytes)!==row.sha256)throw Error('Verified narration hash mismatch');
  return [{start:n.start,end:n.end,bytes}];
 });
 if(m.voice!=='captions'&&(!audio.length||audio.length!==m.audio.length))throw Error('Narration inventory mismatch');
 // Native frame has an ephemeral CSP nonce and channel. Normalize only these
 // host-generated values; all authored source and embedded runtime bytes remain in the key.
 const nonce=frame.csp?.match(/script-src 'nonce-([^']+)'/)?.[1];
 const normalized=frame.html.split(channel).join('__MYWAY_REPLAY_CHANNEL__');
 const frameHash=sha(nonce?normalized.split(nonce).join('__MYWAY_REPLAY_NONCE__'):normalized);
 const key=sha(JSON.stringify([REPLAY_KIND,m,frameHash,REPLAY_LIMITS]));
 const cached=cache?.get(key);if(cached){if(JSON.stringify(readQualified(turn,'manifest'))!==JSON.stringify(m))throw Error('Qualification changed during cache lookup');return cached;}
 const render=renderer??(await import('../../creative-studio/film-agent-render.mjs')).renderFilmVideo;
 const {report,video}=await render({frame:frame.html,channel,duration:tl.duration,audio,narration:tl.narration,fps:REPLAY_LIMITS.fps,timeoutMs:REPLAY_LIMITS.timeoutMs});
 if(!Buffer.isBuffer(video)||video.length<12||video.length>REPLAY_LIMITS.chapterBytes||video.subarray(4,8).toString()!=='ftyp'||report?.passed!==true||report.fps!==REPLAY_LIMITS.fps||report.frames!==Math.ceil(tl.duration*REPLAY_LIMITS.fps)||report.audio!==!!audio.length||report.timeline_duration!==tl.duration||report.duration!==report.frames/report.fps||report.width!==960||report.height!==540||!Array.isArray(report.network_attempts)||report.network_attempts.length)throw Error('Invalid or oversized local MP4 replay');
 if(JSON.stringify(readQualified(turn,'manifest'))!==JSON.stringify(m))throw Error('Qualification changed during render');
 const result={video,receipt:{cache_hit:false,schema:'myway-journey-canonical-replay-v1',kind:REPLAY_KIND,project_id:m.project_id,turn_id:turn.id,topic_id:turn.topic_id,artifact_sha256:m.artifact_sha256,qualified_manifest_sha256:sha(JSON.stringify(m)),sha256:sha(video),bytes:video.length,frames:report.frames,fps:report.fps,duration:report.duration,timeline_duration:tl.duration,width:report.width,height:report.height,audio:report.audio,narration_sha256:audio.map(a=>sha(a.bytes)),generated_at:new Date().toISOString(),actual_visit_recording:false,eligible_for_learner_evidence:false,paid_model_calls:0,limitation:'Canonical linear replay. Exploration holds, learner gestures, live world state, pauses and feedback are not reconstructed; consult interaction traces separately.'}};
 cache?.put(key,result);return result;
}
// Order current chapter first, then same-topic chapters, newest first, then other saved chapters.
// Only ready saved turns get rendered. Bounded serial work; optional process-local cache, no session writes.
export async function prepareJourneyVideos(state,selected,readQualified,{renderer,cache,topicOnly=false}={}){
 const rows=projectedArtisticTurns(state).filter(t=>(!topicOnly||t.topic_id===selected?.topic_id)&&t.artistic_production?.status==='ready'&&/^film-[a-f0-9]{32}$/.test(t.artistic_production.project_id??'')).reverse();
 rows.sort((a,b)=>Number(b.artistic_production.project_id===selected?.root)-Number(a.artistic_production.project_id===selected?.root)||Number(b.topic_id===selected?.topic_id)-Number(a.topic_id===selected?.topic_id));
 const results=new Map();let attempted=0,bytes=0;
 for(const turn of rows){
  const id=turn.artistic_production.project_id;
  if(results.has(id))throw Error('Duplicate saved project association');
  if(attempted>=REPLAY_LIMITS.chapters||bytes>=REPLAY_LIMITS.bytes){results.set(id,{status:'omitted',reason:'Automatic video chapter/byte limit; saved evidence retained'});continue;}
  attempted++;
  try{const r=await renderQualifiedJourneyVideo(turn,readQualified,{renderer,cache});if(bytes+r.video.length>REPLAY_LIMITS.bytes){results.set(id,{status:'omitted',reason:'Automatic video byte limit'});continue;}bytes+=r.video.length;results.set(id,{status:'ready',...r});}
  catch(e){results.set(id,{status:'failed',reason:String(e.message).slice(0,500)});}
 }
 return results;
}
