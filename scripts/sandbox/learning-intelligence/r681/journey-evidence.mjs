import {snapshotDiscoveryMedia} from './discovery-resources.mjs';
// R698c.0: read-only, bounded snapshot of the existing research stores.
// A project is admitted by saved turn/journal identity, never a caller-supplied path.
import {projectedArtisticTurns,artisticVersions} from './environment-selection.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
import {makeZip} from '../r62b/zip.mjs';
import {usageSummary,discoveryMeasurements} from './turn-performance.mjs';
import {experienceCosts} from './costs.mjs';
import {creativeProcessEntries} from './creative-process-export.mjs';
import {snapshotJourneyArtwork} from './journey-artwork.mjs';
import {prepareJourneyVideos,REPLAY_KIND,REPLAY_LIMITS} from './journey-video.mjs';
const MiB=1024*1024, sha=b=>createHash('sha256').update(b).digest('hex');
const json=x=>Buffer.from(JSON.stringify(x,null,2));
const projectId=/^film-[a-f0-9]{32}$/;
const turnId=/^t[0-9]+$/;
const sessionFile=/^(state|pending|deferred-evidence|discovery-inbox|clarification-[a-f0-9-]{36}|discovery-operation-[a-f0-9-]{36}|accounting|billing-recovery|billing-recovery-original-accounting|creative-evaluation|source-reviews|narration-operation-[a-f0-9-]{36}|finished-operation-[a-f0-9-]{36}|completed-operation-[a-f0-9-]{36}|browser-operation-[a-f0-9-]{36}|env-[a-f0-9-]{36}-trace|t[0-9]+-(?:trace|delivery)|rev-[a-f0-9-]{36}-(?:trace|delivery|failed-trace|recovery))\.json$/;
const extraSession=/^(spatial-layout-v1|artistic-inflight|artistic-billing-reviewed-film-[a-f0-9]{32}|artistic-start-rejected-[a-f0-9-]{36})\.json$/;
const projectFile=/^(?:metadata|learner-context|sphere-artwork-request|sphere-artwork-decision|scene-continuation-request|scene-continuation-decision|teaching-plan|teaching-review|teaching-coverage|accounting|activity|timeline|checkpoint|interaction-receipt|environment-preflight|environment-provenance|foundation-provenance|working-context|notes|treatment|watercolor-reference|watercolor-starter|recovery-\d+|billing-lock-reviewed-[a-f0-9-]{36})\.json$|^LICENSE-LemoLab\.txt$/;
const allowedProjectFolders={source:/^[A-Za-z][A-Za-z0-9_-]{0,48}\.(?:html|js|css)$/,trace:/^(?:request|response|tools|error|argument-repair)-\d+\.json$/,evidence:/^(?:[a-z][a-z0-9-]{0,79})\.(?:jpg|png|json)$/, 'local-speech':/^[a-f0-9]{64}(?:-rejected)?\.(?:wav|json)$/};
const nameOK=n=>/^[A-Za-z0-9_./-]+$/.test(n)&&!n.includes('..')&&!n.startsWith('/')&&!n.split('/').some(x=>!x);
function safeRead(root,rel,max=32*MiB){if(!nameOK(rel))throw Error('Invalid evidence path');const f=path.join(root,rel);if(!assertDirectoryChain(path.parse(root).root,path.dirname(f)))throw Error('Evidence directory missing');const st=fs.lstatSync(f);if(!st.isFile()||st.isSymbolicLink()||st.size>max)throw Error('Unexpected or oversized evidence file');const bytes=fs.readFileSync(f);const after=fs.lstatSync(f);if(bytes.length!==st.size||after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ino!==st.ino)throw Error('Evidence changed during snapshot');return bytes;}
function list(root,rel=''){const dir=path.join(root,rel);if(!assertDirectoryChain(path.parse(root).root,dir))return [];return fs.readdirSync(dir).sort();}
// Same session-resource inventory as the established legacy exporter, with two artistic journal types added for unified mode.
export function sessionExportPaths(d,{unified=false}={}){const paths=list(d).filter(n=>sessionFile.test(n)||unified&&extraSession.test(n));for(const sub of ['speech','local-speech','realtime-speech','validation','speech-failures','deferred-evidence-v2'])for(const n of list(d,sub)){
 if(sub==='deferred-evidence-v2'&&/^\d{12}\.json$/.test(n)||sub==='speech-failures'&&/^[a-f0-9]{64}-[a-f0-9]{16}\.(?:bin|json)$/.test(n)||['speech','local-speech','realtime-speech'].includes(sub)&&/^[a-f0-9]{64}(?:-rejected)?\.(?:wav|json)$/.test(n))paths.push(sub+'/'+n);
 if(sub==='validation'&&/^[a-f0-9]{64}$/.test(n))for(const f of list(d,sub+'/'+n))if(/^(?:report\.json|attempt-[a-f0-9]{16}\.json|cue-[0-9]{2}-(?:20|80)\.png)$/.test(f))paths.push(sub+'/'+n+'/'+f);
 }return paths;}
export function legacySessionEntries(d){const entries=[];let size=0;for(const n of sessionExportPaths(d)){const cap=n.includes('/')?100:50;const b=safeRead(d,n,cap*MiB);size+=b.length;if(size>cap*MiB)throw Error('Export exceeds '+cap+' MiB');entries.push(['session/'+n,b]);}return {entries,size};}
export function buildJourneyEvidence({directory:d,session,mode,selected=null,diagnostics=null,readQualified,limit=120*MiB,replays=null,artworkDir=null,discoveryResources=null,onVideoSummary=()=>{}}){
 if(mode!=='real'||!/^[-A-Za-z0-9_]{1,40}$/.test(session)||!Number.isSafeInteger(limit)||limit<1024||limit>120*MiB)throw Error('Invalid evidence scope');
 const entries=[],names=new Set(),omissions=[],chapters=[],coverage=[];let total=0,mediaTotal=0;const reserve=Math.min(8*MiB,Math.floor(limit/4));
 function add(name,bytes,{required=false,media=false}={}){if(!nameOK(name)||names.has(name))throw Error('Duplicate or invalid ZIP path');const b=Buffer.isBuffer(bytes)?bytes:json(bytes);if(entries.length>=8000||(media?mediaTotal+b.length>REPLAY_LIMITS.bytes:total+b.length>(required?limit:limit-reserve))){if(required)throw Error('Required evidence exceeds snapshot limit');omissions.push({path:name,reason:'snapshot byte or file limit'});return false;}entries.push([name,b]);names.add(name);if(media)mediaTotal+=b.length;else total+=b.length;return true;}
 function readOptional(root,rel,name){try{return safeRead(root,rel);}catch(e){omissions.push({path:name,reason:e.code==='ENOENT'?'missing':'unreadable, linked, changed or oversized'});return null;}}
 function copy(root,rel,name){const b=readOptional(root,rel,name);return b!==null&&add(name,b);}
 const stateBytes=safeRead(d,'state.json',50*MiB),state=JSON.parse(stateBytes);
 if(state.learner!==session||state.mode!==mode||!Array.isArray(state.turns)||!Array.isArray(state.topics))throw Error('Session snapshot identity mismatch');
 if(selected?.topic_id!=null&&!state.topics.some(t=>t.id===selected.topic_id))throw Error('Unknown selected topic');
 if(selected?.root&&!state.turns.some(t=>artisticVersions(t).some(p=>p.project_id===selected.root)||t.variants?.bx===selected.root))throw Error('Unknown selected chapter');
 if(selected?.root&&selected.topic_id&&!state.turns.some(t=>t.topic_id===selected.topic_id&&(artisticVersions(t).some(p=>p.project_id===selected.root)||t.variants?.bx===selected.root)))throw Error('Selected chapter belongs to another topic');
 add('session/state.json',stateBytes,{required:true});
 const paths=sessionExportPaths(d,{unified:true});
 // Prioritize accounting/operation and model JSON over potentially large historical media.
 const records=paths.filter(n=>!n.includes('/')||n.startsWith('deferred-evidence-v2/')).sort((a,b)=>Number(b==='accounting.json')-Number(a==='accounting.json'));
 for(const n of records)if(n!=='state.json')copy(d,n,'session/'+n);
 let ledger=[],ledgerAvailable=false;const ledgerEntry=entries.find(([n])=>n==='session/accounting.json');if(ledgerEntry){ledger=JSON.parse(ledgerEntry[1]);if(!Array.isArray(ledger))throw Error('Invalid session accounting');ledgerAvailable=true;}
 const journalEntry=entries.find(([n])=>n==='session/artistic-inflight.json'),journal=journalEntry?JSON.parse(journalEntry[1]):null;
 const refs=new Map();
 for(const t of projectedArtisticTurns(state)){const p=t.artistic_production;if(!p)continue;if(p.project_id===null&&p.status==='failed'&&p.accounting?.calls===0&&p.accounting?.billing_unknown===false&&p.prestart_rejection?.provider_request_started===false&&/^artistic-start-rejected-[a-f0-9-]{36}\.json$/.test(p.prestart_rejection.receipt??'')&&p.turn_id===t.id&&p.topic_id===t.topic_id){if(!paths.includes(p.prestart_rejection.receipt))omissions.push({turn_id:t.id,reason:'pre-start rejection receipt unavailable'});continue;}if(!projectId.test(p.project_id??'')||!turnId.test(t.id)||p.turn_id!==t.id||p.topic_id!==t.topic_id){omissions.push({turn_id:t.id,reason:'invalid saved artistic association'});continue;}if(refs.has(p.project_id))throw Error('Duplicate saved project association');refs.set(p.project_id,{turn:t,result:p});}
 if(journal&&projectId.test(journal.project_id??'')&&turnId.test(journal.turn_id)&&typeof journal.topic_id==='string'&&!refs.has(journal.project_id))refs.set(journal.project_id,{turn:{id:journal.turn_id,topic_id:journal.topic_id},result:{status:'unresolved',learner_context_sha256:journal.context_sha256}});
 const order=[...refs].sort(([a,x],[b,y])=>Number(b===selected?.root)-Number(a===selected?.root)||Number(y.turn.topic_id===selected?.topic_id)-Number(x.turn.topic_id===selected?.topic_id));
 const projectRoot=path.join(d,'artistic-production-v1','projects');
 for(const [id,{turn,result}] of order){const prefix='chapters/'+id+'/',p=path.join(projectRoot,id);const row={project_id:id,turn_id:turn.id,topic_id:turn.topic_id,saved_status:result.status,qualification:'not_verified',video:{status:'omitted',reason:replays?'Saved chapter is not eligible for automatic replay.':'No canonical replay requested; no actual visit recording is available.'},screenshots:'sampled inspection only',included_files:0};chapters.push(row);
  const start=entries.length;try{
   const mb=safeRead(p,'metadata.json'),m=JSON.parse(mb),cb=safeRead(p,'learner-context.json',48000),ctx=JSON.parse(cb);
   if(m.id!==id||m.learning_turn_id!==turn.id||m.learning_topic_id!==turn.topic_id||ctx.turn_id!==turn.id||ctx.topic_id!==turn.topic_id||m.learner_context_sha256!==result.learner_context_sha256||sha(json(ctx))!==m.learner_context_sha256)throw Error('Project/turn/context identity mismatch');
   let manifest=null;if(result.status==='ready'){try{manifest=readQualified(turn);if(manifest.project_id!==id||manifest.learning_turn_id!==turn.id||manifest.learning_topic_id!==turn.topic_id||manifest.learner_context_sha256!==m.learner_context_sha256)throw Error('Qualified identity mismatch');row.qualification='verified';}catch{manifest=null;row.qualification='failed';omissions.push({project_id:id,reason:'saved qualification could not be reverified; retained as diagnostic draft only'});}}
   if(!add(prefix+'metadata.json',mb)||!add(prefix+'learner-context.json',cb)){row.qualification='not_included';continue;}
   if(manifest)add(prefix+'qualified-manifest.json',manifest);
   const ab=readOptional(p,'accounting.json',prefix+'accounting.json');if(ab){add(prefix+'accounting.json',ab);const projectRows=JSON.parse(ab),imported=ledger.filter(x=>x.artistic_project_id===id),mapped=Array.isArray(projectRows)?projectRows.map(x=>({...x,role:'B_CREATE',artistic_project_id:id,artistic_turn_id:turn.id,artistic_step:x.step,artistic_price_basis:'project gross configured rate'})):null;row.accounting={project_calls:Array.isArray(projectRows)?projectRows.length:null,imported_calls:ledgerAvailable?imported.length:null,exact_import_match:ledgerAvailable&&mapped!==null?JSON.stringify(mapped)===JSON.stringify(imported):null,project_known_usd:m.known_usd??null,billing_unknown:m.billing_unknown??null,pending_call:m.pending_call??null};}
   for(const n of list(p))if(projectFile.test(n)&&!['metadata.json','learner-context.json','accounting.json'].includes(n))copy(p,n,prefix+n);
   if(manifest&&replays){
    const r=replays.get(id),file='media/'+turn.id+'-'+id+'.mp4';
    if(r?.status==='ready'&&r.receipt?.project_id===id&&r.receipt.turn_id===turn.id&&r.receipt.topic_id===turn.topic_id&&r.receipt.artifact_sha256===manifest.artifact_sha256&&r.receipt.qualified_manifest_sha256===sha(JSON.stringify(manifest))&&r.receipt.sha256===sha(r.video)){
     const receipt=json(r.receipt),receiptPath=file.replace(/\.mp4$/,'.json');
     if(entries.length+2<=8000&&mediaTotal+r.video.length+receipt.length<=REPLAY_LIMITS.bytes&&add(file,r.video,{media:true})&&add(receiptPath,receipt,{media:true}))row.video={status:'included',kind:REPLAY_KIND,path:file,receipt:receiptPath,audio:r.receipt.audio,duration:r.receipt.duration,sha256:r.receipt.sha256,actual_visit_recording:false,cache_hit:r.receipt.cache_hit===true};
     else row.video={status:'omitted',reason:'Replay exceeds ZIP snapshot limit'};
    }else row.video={status:r?.status==='failed'?'failed':'omitted',reason:r?.reason??'Replay unavailable or identity changed'};
    if(row.video.status!=='included')omissions.push({project_id:id,reason:row.video.reason});
   }
   // Raw model requests/responses before visual sheets; exact source/audio hashes for qualified files.
   for(const sub of ['trace','source','local-speech','evidence'])for(const n of list(p,sub)){if(!allowedProjectFolders[sub].test(n))continue;const rel=sub+'/'+n,b=readOptional(p,rel,prefix+rel);if(b===null)continue;const expected=sub==='source'?manifest?.source_files?.find(f=>f.name===n)?.sha256:null;if(expected&&sha(b)!==expected){omissions.push({path:prefix+rel,reason:'qualified source hash mismatch'});row.qualification='failed';continue;}add(prefix+rel,b);}
   if(manifest){const included=entries.slice(start);row.qualified_source_complete=manifest.source_files.every(f=>included.some(([n,b])=>n===prefix+'source/'+f.name&&sha(b)===f.sha256));row.qualified_audio_complete=manifest.audio.every(a=>included.some(([n,b])=>n.startsWith(prefix+'local-speech/')&&n.endsWith('.wav')&&sha(b)===a.sha256));if(!row.qualified_source_complete||!row.qualified_audio_complete)omissions.push({project_id:id,reason:'one or more qualified source/audio files not included'});}
  }catch(e){row.qualification='failed';omissions.push({project_id:id,reason:'project snapshot unavailable or invalid: '+String(e.message).slice(0,180)});}finally{
   if(row.video.status==='included'&&row.qualification!=='verified'){
    for(const name of [row.video.path,row.video.receipt]){const i=entries.findIndex(([n])=>n===name);if(i>=0){mediaTotal-=entries[i][1].length;entries.splice(i,1);names.delete(name);}}
    row.video={status:'omitted',reason:'Project qualification failed during snapshot'};
   }
   row.included_files=entries.length-start;
  }
 }
 for(const n of paths.filter(n=>n.includes('/')&&!n.startsWith('deferred-evidence-v2/')))copy(d,n,'session/'+n);
 // Never scan unassociated projects or copy a billing lock for a different project.
 if(journal&&refs.has(journal.project_id)&&fs.existsSync(path.join(d,'artistic-production-v1','billing-lock.json'))){const b=readOptional(d,'artistic-production-v1/billing-lock.json','session/artistic-billing-lock.json');if(b&&JSON.parse(b).id===journal.project_id)add('session/artistic-billing-lock.json',b);}
 for(const [n,b] of creativeProcessEntries(entries,{maxBytes:Math.min(2*MiB,Math.max(0,limit-reserve-total)),maxFiles:100}))add(n,Buffer.isBuffer(b)?b:Buffer.from(b));
 if(diagnostics)add('runtime/browser-diagnostics.json',{...diagnostics,eligible_for_learner_evidence:false});
 const sphereArtwork=snapshotJourneyArtwork({dir:artworkDir,state,selected,readQualified,add,read:safeRead,omissions});
 const chronology=state.turns.map(t=>({turn_id:t.id,topic_id:t.topic_id,learner_message:t.learner??null,trigger:t.trigger??null,created_at:t.created_at??null,artistic_project_id:t.artistic_production?.project_id??null,artistic_status:t.artistic_production?.status??null,legacy_artifact_id:t.variants?.bx??null,performance:t.performance??null,failures:t.failures??null}));
 for(const t of chronology)if(t.legacy_artifact_id)coverage.push({turn_id:t.turn_id,artifact_id:t.legacy_artifact_id,video:'not rendered by read-only unified snapshot; use established legacy replay exporter for an independent linear replay',source:'session/state.json',screenshots:'saved validation samples, if available'});
 const readCaptured=n=>{const b=entries.find(([name])=>name==='session/'+n)?.[1];try{return b?JSON.parse(b):null;}catch{return null;}};
 const turnCosts=experienceCosts(state,d,{read:readCaptured});
 const discoveries=new Map();for(const [name,b] of entries)if(/^session\/discovery-operation-[a-f0-9-]{36}\.json$/.test(name)){try{const o=JSON.parse(b);if(o.id)discoveries.set(o.id,o);}catch{omissions.push({path:name,reason:'discovery record not readable for summary; raw record retained'});}}for(const o of readCaptured('discovery-inbox.json')??[])if(o?.id&&(!discoveries.has(o.id)||o.status==='pending'))discoveries.set(o.id,o);
 const discoveryRows=[...discoveries.values()];snapshotDiscoveryMedia(state,discoveryRows,discoveryResources,add,omissions);const discoveryByActivity=[...new Set(discoveryRows.map(o=>o.activity_id).filter(x=>typeof x==='string'&&x))].map(id=>discoveryMeasurements(discoveryRows,id));
 const known=ledger.reduce((n,r)=>n+(Number.isFinite(r.estimated_usd)&&r.estimated_usd>=0?r.estimated_usd:0),0),unknown=ledger.filter(r=>!Number.isFinite(r.estimated_usd)||r.estimated_usd<0).length;
 add('summary/journey.json',{turns:chronology,chapters,legacy_media:coverage,scope:'whole live session including cross-topic evidence; selected topic/chapter is a priority, not a privacy filter'},{required:true});
 add('summary/accounting.json',{session_ledger_available:ledgerAvailable,turn_costs:ledgerAvailable?turnCosts.turns:null,unattributed_session_rows:ledgerAvailable?turnCosts.unattributed_count:null,session_ledger_rows:ledger.length,known_usd:ledgerAvailable?known:null,unknown_cost_rows:ledgerAvailable?unknown:null,provider_groups:usageSummary(ledger),discovery:{separate_non_additive_activity_groups:discoveryByActivity,operations:discoveryRows.map(o=>({id:o.id,activity_id:o.activity_id??null,status:o.status,created_at:o.created_at??null,finished_at:o.finished_at??null,provider:usageSummary((o.accounting??[]).map(r=>({...r,role:'A_DISCOVERY'})))}))},project_reconciliation:chapters.map(c=>({project_id:c.project_id,...c.accounting})),limitations:['Session ledger counted once; chapter ledgers are supporting evidence, not additional spend.','A2 operation records may include separate/unmerged accounting; do not sum overlapping rows or concurrent timings.','Gross estimates are not invoices.']},{required:true});
 add('README.md',Buffer.from('# MyWay journey evidence (R698c.4.3)\n\nPrivate research snapshot of the whole live learner session, including cross-topic memory. Video has a separate 48 MiB budget so it cannot use the original 120 MiB raw evidence byte budget. Review before sharing. No paid generation is launched by this export. When requested, local MP4s are canonical linear re-renders of saved qualified scenes with their existing narration. These are NOT recordings of actual visits or learner gestures. See media receipts and coverage; export may omit unavailable or oversized videos. Qualified artifacts are checked against saved identity; failed/unverified drafts are not playable claims. Screenshots are sampled render/inspection evidence, not the actual visit. No actual-visit video is captured. Browser diagnostics are unverified and not automatically admitted as evidence. Check MANIFEST.json for coverage and omissions. Session ledger is the accounting source; chapter ledgers must not be added twice.\n'),{required:true});
 const inventory=entries.map(([name,b])=>({path:name,bytes:b.length,sha256:sha(b)}));
 add('MANIFEST.json',{schema:'myway-unified-journey-evidence-v1',release:'R698c.4.4',exported_at:new Date().toISOString(),session,mode,selected,scope:'whole live session',snapshot:'synchronous saved-disk evidence collection after replay; saved learner state checked before and after rendering; background discovery and artwork receipts may advance independently, not a global transactional snapshot',coverage_summary:{included_files:inventory.length,omission_records:omissions.length,raw_evidence_bytes:total,video_bytes:mediaTotal,session_paths_discovered:paths.length,session_paths_included:entries.filter(([n])=>n.startsWith('session/')).length},pending_operation:paths.includes('pending.json'),artistic_inflight:!!journal,discovery_inbox_present:paths.includes('discovery-inbox.json'),actual_visit_video:'not captured',sphere_artwork:sphereArtwork,canonical_video:{requested:replays!==null,kind:REPLAY_KIND,limits:REPLAY_LIMITS,included:chapters.filter(c=>c.video.status==='included').length,eligible:chapters.filter(c=>c.saved_status==='ready').length},paid_model_calls:0,chapters,legacy_media:coverage,omissions,files:inventory,privacy:'Raw private learner data and model requests/responses. No environment files, caches or transport credentials intentionally included. Review before sharing.'},{required:true});
 onVideoSummary({included:chapters.filter(c=>c.video.status==='included').length,eligible:chapters.filter(c=>c.saved_status==='ready').length});
 return makeZip(entries);
}

// Keep the original synchronous snapshot API for fixtures and non-rendering callers.
// This entry is reachable only through the authorized live bridge export.
export async function buildJourneyEvidenceWithVideos(args,{renderer,cache}={}){
 const {directory,session,mode,selected,readQualified}=args;
 const stateBytes=safeRead(directory,'state.json',50*MiB),state=JSON.parse(stateBytes);
 if(mode!=='real'||state.learner!==session||state.mode!==mode||!Array.isArray(state.turns)||!Array.isArray(state.topics))throw Error('Session snapshot identity mismatch');
 if(selected?.topic_id!=null&&!state.topics.some(t=>t.id===selected.topic_id))throw Error('Unknown selected topic');
 if(selected?.root&&!state.turns.some(t=>(!selected.topic_id||t.topic_id===selected.topic_id)&&(artisticVersions(t).some(p=>p.project_id===selected.root)||t.variants?.bx===selected.root)))throw Error('Unknown selected chapter');
 const topicOnly=args.scope==='topic-media';
 if(args.scope!=null&&!['full','topic-media'].includes(args.scope)||topicOnly&&!selected?.topic_id)throw Error('Invalid export scope');
 const replays=await prepareJourneyVideos(state,selected,readQualified,{renderer,cache,topicOnly});
 if(!safeRead(directory,'state.json',50*MiB).equals(stateBytes))throw Error('Saved learner state changed during replay; export again');
 if(topicOnly)return buildTopicMedia({state,selected,readQualified,replays,artworkDir:args.artworkDir});
 let videoSummary;
 const zip=buildJourneyEvidence({...args,replays,onVideoSummary:x=>videoSummary=x,readQualified:t=>readQualified(t,'manifest')});
 return {zip,...videoSummary};
}

// Deliberately separate media-only scope: raw prompts, source code, learner state,
// accounting and cross-topic traces are never copied. Narration itself may reveal context.
function buildTopicMedia({state,selected,readQualified,replays,artworkDir}){
 const entries=[],names=new Set(),omissions=[],chapters=[];let bytes=0;const limit=60*MiB;
 const add=(name,b)=>{if(!nameOK(name)||names.has(name))throw Error('Invalid topic media path');if(!Buffer.isBuffer(b))b=json(b);if(bytes+b.length>limit||entries.length>=2000){omissions.push({path:name,reason:'topic media limit'});return false;}entries.push([name,b]);names.add(name);bytes+=b.length;return true;};
 for(const t of projectedArtisticTurns(state).filter(t=>t.topic_id===selected.topic_id&&t.artistic_production?.status==='ready')){
  const id=t.artistic_production.project_id,r=replays.get(id),row={turn_id:t.id,project_id:id,status:'omitted'};chapters.push(row);try{const m=readQualified(t,'manifest');if(r?.status!=='ready'||!projectId.test(id)||!turnId.test(t.id)||m.project_id!==id||m.learning_turn_id!==t.id||m.learning_topic_id!==t.topic_id||m.artifact_sha256!==t.artistic_production.manifest?.artifact_sha256||r.receipt.qualified_manifest_sha256!==sha(JSON.stringify(m))||r.receipt.project_id!==id||r.receipt.turn_id!==t.id||r.receipt.topic_id!==t.topic_id||sha(r.video)!==r.receipt.sha256)throw Error(r?.reason??'Replay unavailable or identity changed');const p='media/'+t.id+'-'+id+'.mp4',receipt=json(r.receipt);if(bytes+r.video.length+receipt.length>limit||entries.length+2>2000)throw Error('Topic media limit');add(p,r.video);add(p.replace(/\.mp4$/,'.json'),receipt);Object.assign(row,{status:'included',path:p,cache_hit:r.receipt.cache_hit===true});}catch(e){omissions.push({project_id:id,reason:String(e.message).slice(0,300)});}
 }
 const sphereArtwork=snapshotJourneyArtwork({dir:artworkDir,state,selected,readQualified,topicOnly:true,add,read:safeRead,omissions});
 const included=chapters.filter(c=>c.status==='included').length,eligible=chapters.length;
 entries.push(['README.md',Buffer.from('# Selected topic media\n\nCanonical narrated replays and associated published sphere textures only. No raw model traces or learner state. Videos are not actual learner visit recordings; narration or artwork can still contain personal or cross-topic references. Review before sharing.\n')]);
 const inventory=entries.map(([name,b])=>({path:name,bytes:b.length,sha256:sha(b)}));entries.push(['MANIFEST.json',json({schema:'myway-unified-journey-evidence-v1',release:'R698c.4.4',scope:'selected topic media only',selected,actual_visit_video:'not captured',canonical_video:{included,eligible,kind:REPLAY_KIND},chapters,sphere_artwork:sphereArtwork,omissions,files:inventory,paid_model_calls:0})]);return {zip:makeZip(entries),included,eligible};
}
