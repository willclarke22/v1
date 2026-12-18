// Private staged artwork: only model source and texture job data enter the isolated browser.
import fs from 'node:fs';import path from 'node:path';import {createHash,randomUUID} from 'node:crypto';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';import {openArtworkLibrary,artworkRead,ARTWORK_WIDTHS} from './artwork-library.mjs';
import {sha,requestIdOk,chapterOk,versionFor,validJpeg,ensureArtworkDir,atomicArtwork,initializeArtworkLibrary,readPublication,writePublication,listPublications,artworkQueue,publishTextures} from './artwork-publication.mjs';
import {validateArtwork} from '../../learning-intelligence/r681/creator-artwork.mjs';
const uuid=requestIdOk,atomic=atomicArtwork,read=artworkRead,ensure=ensureArtworkDir;
export async function compileSurface(root,dir,code,widths){fs.mkdirSync(dir,{recursive:true});const job=path.join(dir,'job.json');fs.writeFileSync(job,JSON.stringify({code,widths}),{flag:'wx'});const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|USERPROFILE|LOCALAPPDATA|APPDATA|HOME|LANG|LC_ALL|PLAYWRIGHT_BROWSERS_PATH|SYSTEMDRIVE)$/i.test(k)));const runtime=path.join(root,'.myway-patch-backups','r62b4-browser-runtime'),py=path.join(runtime,'venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');const python=fs.existsSync(py)?py:process.env.MYWAY_PYTHON||'python';if(fs.existsSync(py))env.PLAYWRIGHT_BROWSERS_PATH=path.join(runtime,'browsers');await promisify(execFile)(python,['-I',path.join(root,'scripts/sandbox/sphere-design/surface-browser.py'),job],{env,timeout:240000,windowsHide:true,maxBuffer:512*1024});const report=JSON.parse(read(dir,'render.json'));if(report.status!=='rendered'||report.textures.length!==widths.length)throw Error('Incomplete surface result');return new Map(widths.map((w,i)=>{const t=report.textures[i],b=read(dir,`texture-${w}.jpg`);if(t.width!==w||t.height!==w/2||t.file!==`texture-${w}.jpg`||t.bytes!==b.length||!validJpeg(b))throw Error('Invalid surface result');return [w,b];}));}
// A preview is private, request-scoped and never a saved version. Refuse expired or dead-process markers.
export function readArtworkPreview(dir){try{const m=JSON.parse(read(dir,'live-preview.json'));if(!uuid(m.request_id)||!Number.isInteger(m.pid)||m.pid<=0||!Number.isFinite(m.at)||Date.now()-m.at>900000||m.at>Date.now()+10000||!/^live-[a-f0-9]{32}$/.test(m.experience_id)||typeof m.name!=='string'||m.name.length>100||!/^draft-[a-f0-9-]{36}$/.test(m.id)||m.id!=='draft-'+m.request_id)return null;process.kill(m.pid,0);const b=read(dir,`live-drafts/${m.request_id}/preview.jpg`);if(!validJpeg(b)||sha(b)!==m.sha256)return null;return {experience_id:m.experience_id,descriptor:{id:m.id,name:m.name,kind:'model-b',widths:[256]},bytes:b};}catch{return null;}}
const attemptedResumes=new Map();
function markAttempted(dir,id){const key=path.resolve(dir),set=attemptedResumes.get(key)??new Set();set.add(id);attemptedResumes.set(key,set);}
const RESUMABLE=new Set(['awaiting_preview','preview_ready','publishing','details_queued','rendering_details','published']);
export function createArtworkLifecycle(root,requestId,{compile=compileSurface,dir=path.join(root,'.myway-patch-backups','sphere-artwork-v1'),log=console.warn,readQualified=null,resumeReceipt=null}={}){
 if(!uuid(requestId))return null;
 const queue=artworkQueue(dir);
 if(queue.requests.has(requestId))return null;
 const start=Date.now(),rel='live-drafts/'+requestId,marker=path.join(dir,'live-preview.json');
 let record;
 try{
  initializeArtworkLibrary(dir,{log});
  if(resumeReceipt){
   const saved=readPublication(dir,requestId);
   if(JSON.stringify(saved)!==JSON.stringify(resumeReceipt)||!saved.chapter||!saved.source_sha256||!RESUMABLE.has(saved.status))throw Error('Artwork resume receipt changed or not eligible');
   record=saved;
  }else{
   record={schema:'myway-sphere-publication-v1',request_id:requestId,status:'awaiting_decision',topic_id:null,chapter:null,source_sha256:null,version_id:null,previous_version_id:null,widths:[],created_at:new Date().toISOString(),updated_at:new Date().toISOString(),events:[],eligible_for_learner_evidence:false};
   writePublication(dir,record,{initial:true});
  }
 }catch(e){log('MyWay sphere artwork unavailable: '+String(e.message).slice(0,250));return null;}
 queue.requests.add(requestId);markAttempted(dir,requestId);
 let candidate=null,topicId=record.topic_id,job=null,accepted=record.chapter,finished=false,cancelled=false,committed=null,preview=null,closed=false,detailJob=null,baseSettled=false,baseFailed=false,startedDetails=false;
 const runId=randomUUID();
 const snapshot=()=>structuredClone(record);
 const report=(event,extra={},status=event)=>{
  const row={request_id:requestId,event,elapsed_ms:Date.now()-start,...extra};
  record={...record,...(topicId?{topic_id:topicId}:{}),chapter:accepted,status,updated_at:new Date().toISOString(),events:[...record.events.slice(-31),row]};
  try{writePublication(dir,record);}catch(e){log('Sphere publication receipt write failed: '+String(e.message).slice(0,180));}
  try{log('MyWay artwork '+JSON.stringify(row));const f=path.join(dir,'live-artwork-events.jsonl');if(fs.existsSync(f)){const st=fs.lstatSync(f);if(!st.isFile()||st.isSymbolicLink()||st.size>4*1024*1024)return;}fs.appendFileSync(f,JSON.stringify(row)+'\n',{mode:0o600});}catch{}
 };
 const removeMarker=()=>{try{const m=JSON.parse(read(dir,'live-preview.json'));if(m.request_id===requestId)fs.unlinkSync(marker);}catch{}};
 const clean=()=>{if(!closed)return;removeMarker();if((!job||baseSettled)&&!detailJob){queue.requests.delete(requestId);if(job)try{const d=path.join(dir,rel);if(assertDirectoryChain(dir,d))fs.rmSync(d,{recursive:true,force:true});}catch{}}};
 const fail=(status,e,extra={})=>report(status,{...extra,error:String(e?.message??e).slice(0,250)},status);
 const publish=textures=>{
  if(!accepted||cancelled||!candidate)throw Error('Artwork publication is no longer eligible');
  if(accepted.topic_id!==topicId)throw Error('Artwork chapter topic mismatch');
  const published=publishTextures(dir,accepted,candidate,textures,{log});committed=published.id;record.version_id=published.id;record.widths=published.widths;
  report('published',{version_id:published.id,widths:published.widths},published.widths.length===ARTWORK_WIDTHS.length?'complete':'published');
 };
 const compileBatch=(priority,widths)=>queue.submit(priority,async()=>{
  if(cancelled)return null;
  const base=ensure(dir,rel+'/'+runId),folder=path.join(base,'job-'+widths.join('-'));
  const out=await compile(root,folder,candidate.code,widths);
  if(!(out instanceof Map)||out.size!==widths.length||widths.some(w=>!validJpeg(out.get(w))))throw Error('Incomplete artwork render batch');
  return out;
 });
 const maybeCommit=()=>{
  if(!finished||!accepted||!preview||cancelled||startedDetails)return;
  startedDetails=true;
  try{
   report('publishing');publish(preview);
   const remaining=ARTWORK_WIDTHS.filter(w=>!record.widths.includes(w));
   if(!remaining.length){clean();return;}
   report('details_queued',{remaining});
   detailJob=(async()=>{
    // Medium-resolution textures share one Chromium process. Large levels are
    // separately queued so fresh previews can take priority between batches.
    const batches=[[512,1024],[2048],[4096]].map(ws=>ws.filter(w=>remaining.includes(w))).filter(ws=>ws.length);
    for(const widths of batches){
     if(cancelled)break;
     try{
      report('rendering_details',{widths});const t=await compileBatch('detail',widths);if(!t||cancelled)break;publish(t);
     }catch(e){fail('detail_failed',e,{widths});break;}
    }
   })().finally(()=>{detailJob=null;clean();});
  }catch(e){fail('publication_failed',e);clean();}
 };
 function stage(id,art){
  if(cancelled||job)return;
  try{
   if(typeof id!=='string'||!id||id.length>240)throw Error('Invalid artwork topic');
   candidate=validateArtwork(art,null);topicId=id;
   const source=sha(Buffer.from(candidate.code));
   if(resumeReceipt&&(record.source_sha256!==source||accepted?.topic_id!==id))throw Error('Artwork resume source changed');
   record.source_sha256=source;
   report(resumeReceipt?'resuming':'source_received',{characters:candidate.code.length},accepted?'awaiting_preview':'staged');
   // On restart reuse the exact already-published base JPEG, not a new rendering.
   let existing=null;
   if(resumeReceipt&&accepted){
    const lib=openArtworkLibrary(dir,{log}),v=lib?.version(versionFor(accepted));
    if(v){if(v.source_sha256!==source||v.source_topic_id!==id)throw Error('Artwork resume version mismatch');
     const e={id:'resume',live:true,topicId:id,chapters:[{id:accepted.id,root_sha256:accepted.content_sha256}]};
     existing=lib.texture([e],v.id,256);if(!existing)throw Error('Published base texture missing');record.widths=v.widths;record.version_id=v.id;}
   }
   job=(existing?Promise.resolve(new Map([[256,existing]])):compileBatch('preview',[256])).then(t=>{
    if(cancelled||!t)return;preview=t;const b=t.get(256);if(!validJpeg(b))throw Error('Invalid base');
    if(!closed&&!resumeReceipt){const base=ensure(dir,rel);atomic(path.join(base,'preview.jpg'),b);atomic(marker,JSON.stringify({request_id:requestId,pid:process.pid,at:Date.now(),experience_id:'live-'+sha(JSON.stringify(['space-live',id])).slice(0,32),id:'draft-'+requestId,name:candidate.name,sha256:sha(b)}));}
    report('preview_compiled',{},'preview_ready');maybeCommit();
   }).catch(e=>{baseFailed=true;fail('preview_failed',e);}).finally(()=>{baseSettled=true;clean();});
  }catch(e){baseFailed=true;fail('preview_failed',e);}
 }
 function cancel(reason='cancelled',id=null,error=null){
  if(id&&typeof id==='string'&&id.length<=240&&!topicId)topicId=id;
  cancelled=true;removeMarker();report(reason,error?{error:String(error).slice(0,250)}:{},reason);clean();
 }
 return {
  requestId, get receipt(){return snapshot();},
  previous(state,id){const e={live:true,topicId:id,chapters:state.turns.filter(t=>t.topic_id===id).flatMap(t=>{const a=state.artifacts[t.variants?.bx];const chapters=a?[{id:a.id,root_sha256:a.content_sha256}]:[];if(t.artistic_production?.status==='ready'&&readQualified)try{const m=readQualified(t);if(m.project_id===t.artistic_production.project_id&&m.learning_turn_id===t.id&&m.learning_topic_id===id&&/^[a-f0-9]{64}$/.test(m.artifact_sha256))chapters.push({id:m.project_id,root_sha256:m.artifact_sha256});}catch{}return chapters;})};return openArtworkLibrary(dir,{log})?.previous(e)??null;},
  stage,
  final(art,id,{previousVersionId=null}={}){
   if(!art){record.previous_version_id=previousVersionId;cancel(previousVersionId?'retained':'unchanged_or_not_requested',id);return;}
   if(candidate&&(topicId!==id||sha(JSON.stringify(art))!==sha(JSON.stringify(candidate)))){cancel('stream_mismatch',id);return;}
   if(!job&&!baseFailed)stage(id,art);
   finished=true;maybeCommit();
  },
  accept(a){
   if(!a){if(!cancelled)cancel('chapter_not_accepted');return;}
   if(!chapterOk(a)||topicId&&a.topic_id!==topicId||accepted&&JSON.stringify(accepted)!==JSON.stringify(a)){cancel('chapter_identity_mismatch');return;}
   accepted={id:a.id,content_sha256:a.content_sha256,topic_id:a.topic_id};topicId=a.topic_id;
   if(cancelled||baseFailed){report('chapter_settled',{},record.status);return;}
   if(!candidate){report('not_requested_by_model');cancelled=true;return;}
   report('chapter_accepted',{},preview?'preview_ready':'awaiting_preview');maybeCommit();
  },
  cancel,close(){closed=true;removeMarker();if(!accepted&&!cancelled)cancel('chapter_not_accepted');clean();},
  get pending(){return job;},get detail(){return detailJob;}
 };
}
// Called only with host-projected live entries and a host reader that re-verifies
// the actual qualified cinematic project and its stored sphere decision.
// Never retry a terminal renderer failure; never execute unaccepted/stale drafts.
export function resumeArtworkPublications(root,dir,entries,readDecision,{compile=compileSurface,log=console.warn,max=4}={}){
 if(typeof readDecision!=='function')return [];
 const queue=artworkQueue(dir),key=path.resolve(dir),attempted=attemptedResumes.get(key)??new Set();attemptedResumes.set(key,attempted);
 const active=[];
 for(const r of listPublications(dir).filter(r=>RESUMABLE.has(r.status)&&r.chapter&&r.source_sha256).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)))){
  if(active.length>=max)break;
  if(queue.requests.has(r.request_id)||attempted.has(r.request_id)||!r.chapter.id.startsWith('film-'))continue;
  const entry=entries.find(e=>e.live&&e.topicId===r.chapter.topic_id&&e.chapters.some(c=>c.id===r.chapter.id&&c.root_sha256===r.chapter.content_sha256));if(!entry)continue;
  const ch=entry.chapters.find(c=>c.id===r.chapter.id&&c.root_sha256===r.chapter.content_sha256);
  attempted.add(r.request_id);
  try{
   const decision=readDecision(entry,ch);
   if(!decision||decision.topic_id!==r.topic_id||!['create','evolve'].includes(decision.kind)||!decision.artwork||decision.source_sha256!==r.source_sha256||sha(decision.artwork.code)!==r.source_sha256)throw Error('Saved qualified sphere decision no longer matches publication receipt');
   const life=createArtworkLifecycle(root,r.request_id,{dir,compile,log,resumeReceipt:r});if(!life)continue;
   life.stage(r.topic_id,decision.artwork);life.final(decision.artwork,r.topic_id);life.close();
   active.push(Promise.resolve(life.pending).then(()=>life.detail).then(()=>life.receipt));
  }catch(e){log('MyWay artwork resume refused: '+String(e.message).slice(0,250));}
 }
 return active;
}
