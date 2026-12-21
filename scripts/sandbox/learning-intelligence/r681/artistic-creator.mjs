import {environmentSlug,requireEnvironment} from './environment-selection.mjs';
import {TEACHING_COVERAGE_REVISION} from '../../creative-studio/teaching-coverage.mjs';
import {LIVE_TEACHING_OBJECTIVE,TEACHING_REVISION} from '../../creative-studio/teaching-response.mjs';
import {sphereRequest} from '../../creative-studio/sphere-artwork-production.mjs';
import {productionMeasurements} from './turn-performance.mjs';
import {performance} from 'node:perf_hooks';
import {artisticVoiceAllowed,cinematicCapabilities} from '../../../../lib/myway-runtime/generation-capabilities.mjs';
// R698b.2: the live learning engine owns a separate artistic store. It does not
// drive Creative Studio's HTTP interface or create a second B implementation.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createArtisticProductionService,definiteArtisticStartRejection} from '../../creative-studio/artistic-production-service.mjs';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
export const ARTISTIC_CREATOR_REVISION='R698c.4.2';
export const ARTISTIC_STORE='artistic-production-v1';
const markerName='artistic-inflight.json', ledgerName='accounting.json';
const hash=x=>createHash('sha256').update(JSON.stringify(x,null,2)).digest('hex');
const validProject=id=>typeof id==='string'&&/^film-[a-f0-9]{32}$/.test(id);
function read(file){const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink())throw Error('Invalid artistic operation record');return JSON.parse(fs.readFileSync(file,'utf8'));}
function write(file,value,{initial=false}={}){const data=JSON.stringify(value,null,2);if(initial){fs.writeFileSync(file,data,{flag:'wx',mode:0o600});return;}const tmp=file+'.'+randomUUID()+'.tmp';fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600});fs.renameSync(tmp,file);}
export function artisticBillingLock(directory){return fs.existsSync(path.join(directory,markerName))||fs.existsSync(path.join(directory,ARTISTIC_STORE,'billing-lock.json'))?'Artistic production accounting unresolved; inspect retained project and billing before another paid operation.':null;}
export function validateArtisticQualification(p){if(!p||p.confirm!==true||p.budget_usd!==2||!artisticVoiceAllowed(p.voice)||p.target!==60)throw Error('Qualification requires explicit confirmation, $2 B budget, 60-second target and a supported local, Kokoro or captions voice');const environment=environmentSlug(p.environment);return {budget_usd:2,target:60,voice:p.voice,...(environment?{environment}:{})};}
// Import only exact, settled project rows, once. A journal survives an interruption
// between project reservation, provider work, session accounting and turn commit.
// This is gross estimate accounting, not invoice reconciliation.
function importLedger(directory,project,turn,rows){
 const file=path.join(directory,ledgerName),existing=fs.existsSync(file)?read(file):[];
 if(!Array.isArray(existing))throw Error('Learning ledger unreadable');
 const mapped=rows.map(row=>({...row,role:'B_CREATE',artistic_project_id:project,artistic_turn_id:turn,artistic_step:row.step,artistic_price_basis:'project gross configured rate'}));
 const previous=existing.filter(e=>e.artistic_project_id===project);
 if(previous.length){if(hash(previous)!==hash(mapped))throw Error('Artistic accounting was already imported with different rows');return mapped;}
 if(mapped.length)write(file,[...existing,...mapped]);return mapped;
}
export function createLiveArtisticCreator({root,directory,serviceFactory=createArtisticProductionService,serviceOptions={}}){
 assertDirectoryChain(root===directory?root:path.parse(directory).root,directory); // no linked runtime ancestors
 const store=path.join(directory,ARTISTIC_STORE);assertDirectoryChain(directory,store);
 const common=path.join(root,'.myway-patch-backups');
 const service=serviceFactory({root,store,checkout:path.join(common,'lemo-opuscar-research'),pinFile:path.join(common,'cinematic-style-lab-v1','checkout-commit.txt'),motionRoot:path.join(common,'creative-studio-tools'),model:cinematicCapabilities.model,effort:cinematicCapabilities.effort,...serviceOptions});
 const markerFile=path.join(directory,markerName);
 async function preflight(voice,environment=null){requireEnvironment(service.catalog(),environment);if(artisticBillingLock(directory)||service.locked()||service.busy())throw Error('Artistic production unavailable or billing unresolved');const s=service.status();if(!s.available||s.model!==cinematicCapabilities.model||s.effort!==cinematicCapabilities.effort)throw Error('Qualified Sol artistic toolkit required: '+(s.reason??'unavailable'));if(!service.catalog().some(x=>x.state!=='unavailable'))throw Error('No qualified artistic environments');await service.preflightVoice?.(voice);}
 async function create(context,qualification,{onProgress=()=>{},onAccount=()=>{},artworkLifecycle=null,previousArtwork=null,sceneParent=null,browserPreparation=null,reimagination=null}={}){
  const q=validateArtisticQualification({...qualification,confirm:true});await preflight(q.voice,q.environment);
  if(context?.schema!=='myway-artistic-learner-context-v1'||!/^t\d+$/.test(context.turn_id??'')||typeof context.topic_id!=='string'||typeof context.learner_message!=='string'||!context.learner_message.trim()||Buffer.byteLength(JSON.stringify(context,null,2))>48000)throw Error('Invalid or oversized learner context; no B calls started');
  if(sceneParent&&q.environment&&sceneParent.artistic_environment?.slug!==q.environment)sceneParent=null;
  if(sceneParent)try{if(hash(service.getQualifiedArtifact(sceneParent.project_id))!==hash(sceneParent))sceneParent=null;}catch{sceneParent=null;}
  const journal={schema:'myway-artistic-accounting-journal-v1',turn_id:context.turn_id,topic_id:context.topic_id,context_sha256:hash(context),budget_usd:q.budget_usd,stage:'starting',project_id:null,at:new Date().toISOString()};
  write(markerFile,journal,{initial:true});
  let id,timer,sphere=null;if(artworkLifecycle)try{sphere=sphereRequest(previousArtwork,context.topic_id);}catch{artworkLifecycle.cancel();}
  try{
   id=service.start({style_mode:'production',interactive:true,question:context.learner_message,objective:LIVE_TEACHING_OBJECTIVE,target:q.target,voice:q.voice,references:true,budget_usd:q.budget_usd,confirm:true},{learnerContext:context,sceneParent,browserPreparation,requestedEnvironment:q.environment??null,reimagination,sphereArtwork:sphere,onSphereArtwork:decision=>{if(decision.artwork)artworkLifecycle?.stage(context.topic_id,decision.artwork);}}).id;
   if(!validProject(id))throw Error('Invalid artistic project identity');
   journal.project_id=id;journal.stage='running';write(markerFile,journal);
   // Use public progress only, never generated reasoning. Polling cannot create paid work.
   const report=()=>{try{const p=service.getProgress(id);onProgress({project_id:id,phase:p.phase,kind:p.progress?.kind??null,tool:p.progress?.tool??null,calls:p.calls,known_usd:p.known_usd});}catch{}};
   report();timer=setInterval(report,1000);timer.unref?.();
   const settled=await service.waitForSettlement(id);report();
   const account=service.getAccounting(id),rows=account.ledger;
   if(!Array.isArray(rows)||rows.some((row,i)=>row.step!==i+1||!(row.estimated_usd===null||Number.isFinite(row.estimated_usd)&&row.estimated_usd>=0))||account.project_id!==id||account.model!==cinematicCapabilities.model||account.budget_usd!==q.budget_usd||!Number.isSafeInteger(settled.calls)||rows.length>settled.calls||Math.abs(rows.reduce((n,e)=>n+(e.estimated_usd??0),0)-account.known_usd)>1e-9)throw Error('Artistic project accounting integrity mismatch');
   const imported=importLedger(directory,id,context.turn_id,rows);onAccount(imported);
   const uncertain=account.billing_unknown||account.pending_call!==null||rows.length!==settled.calls||rows.some(row=>row.estimated_usd===null)||account.known_usd>q.budget_usd+1e-9||service.locked();
   const accounting={calls:rows.length,known_usd:account.known_usd,budget_usd:q.budget_usd,billing_unknown:!!uncertain};
   const result={performance:productionMeasurements(settled,null),schema:'myway-artistic-production-result-v1',project_id:id,turn_id:context.turn_id,topic_id:context.topic_id,learner_context_sha256:journal.context_sha256,status:'failed',created_at:settled.created_at??journal.at,accounting,eligible_for_learner_evidence:false};
   if(uncertain){journal.stage='billing_unknown';journal.accounting_imported=true;journal.accounting_sha256=hash(imported);journal.pending_call=account.pending_call;write(markerFile,journal);return {...result,error:'Artistic provider billing unresolved; no retry. Retained project and accounted rows.'};}
   if(settled.status==='ready'){
    const qualificationStart=performance.now();const manifest=service.getQualifiedArtifact(id);result.performance=productionMeasurements(settled,performance.now()-qualificationStart);
    if(manifest.schema!=='myway-artistic-experience-v1'||manifest.project_id!==id||manifest.learning_turn_id!==context.turn_id||manifest.learning_topic_id!==context.topic_id||manifest.learner_context_sha256!==journal.context_sha256||manifest.eligible_for_learner_evidence!==false||manifest.accounting.known_usd!==account.known_usd)throw Error('Qualified artistic artifact does not match learning turn');
    if(q.environment&&manifest.artistic_environment?.slug!==q.environment)throw Error('Qualified environment mismatch');
    if(manifest.teaching_response?.revision!==TEACHING_REVISION||manifest.teaching_response.eligible_for_learner_evidence!==false||manifest.teaching_response.coverage_gate?.revision!==TEACHING_COVERAGE_REVISION)throw Error('Qualified teaching review required for new live chapter');result.status='ready';result.manifest=manifest;
    if(sphere)try{const decision=service.getSphereArtwork(id);if(decision){result.sphere_artwork={status:decision.kind==='unchanged'?'retained':'requested',kind:decision.kind,previous_version_id:decision.previous_version_id,source_sha256:decision.source_sha256??null,publication:'independent after durable chapter commit',publication_request_id:artworkLifecycle.requestId??null};artworkLifecycle.final(decision.artwork??null,context.topic_id,{previousVersionId:decision.previous_version_id});}else{result.sphere_artwork={status:'not_requested_by_model',publication_request_id:artworkLifecycle.requestId??null};artworkLifecycle.cancel('not_requested_by_model',context.topic_id);}}catch(e){artworkLifecycle.cancel('unavailable',context.topic_id,String(e.message).slice(0,250));result.sphere_artwork={status:'unavailable',reason:String(e.message).slice(0,250),publication_request_id:artworkLifecycle.requestId??null};}else result.sphere_artwork={status:'unavailable',reason:'Sphere artwork lifecycle unavailable or not enabled'};

   }else result.error=settled.error??settled.phase??'Production stopped; draft retained';
   // Known settlement only. If the state commit subsequently fails, existing
   // pending operation stays intact and no repeat B is automatically launched.
   fs.unlinkSync(markerFile);return result;
  }catch(e){
   const proof=definiteArtisticStartRejection(e);
   // Only the shared producer can attest to its own synchronous pre-launch rejection.
   // A lost acknowledgement, arbitrary thrown error, running project or uncertain charge
   // remains locked. Never retry or delete another operation's journal.
   if(!id&&proof&&journal.stage==='starting'&&journal.project_id===null){
    try{
     if(hash(read(markerFile))!==hash(journal))throw Error('Pre-start journal changed');
     const receiptName='artistic-start-rejected-'+randomUUID()+'.json',receipt={schema:'myway-artistic-prestart-rejection-v1',journal,proof,at:new Date().toISOString(),reason:String(e.message).slice(0,500),model_b_calls:0,known_usd:0,automatic_retry:false};
     write(path.join(directory,receiptName),receipt,{initial:true});fs.unlinkSync(markerFile);
     try{artworkLifecycle?.cancel('production_failed_before_start',context.topic_id);}catch{}
     return {schema:'myway-artistic-production-result-v1',project_id:null,turn_id:context.turn_id,topic_id:context.topic_id,learner_context_sha256:journal.context_sha256,status:'failed',created_at:journal.at,accounting:{calls:0,known_usd:0,budget_usd:q.budget_usd,billing_unknown:false},prestart_rejection:{receipt:receiptName,...proof},error:'Artistic production did not start: '+receipt.reason,eligible_for_learner_evidence:false};
    }catch(recovery){const failure=new Error('Definite pre-start rejection, but journal reconciliation failed: '+String(recovery.message));failure.artisticAccountingFailure=true;throw failure;}
   }
   e.artisticAccountingFailure=true;throw e;
  }finally{if(timer)clearInterval(timer);}
 }
 function review({project_id,acknowledge}){
  if(!validProject(project_id)||acknowledge!=='REVIEWED UNKNOWN BILLING'||service.busy())throw Error('Explicit artistic billing review required');
  const j=read(markerFile);if(j.stage!=='billing_unknown'||j.project_id!==project_id||!j.accounting_imported||j.pending_call!==null)throw Error('Interrupted or unimported operation requires separate reconciliation');
  const a=service.getAccounting(project_id),rows=read(path.join(directory,ledgerName)).filter(x=>x.artistic_project_id===project_id);if(a.pending_call!==null||hash(rows)!==j.accounting_sha256||rows.length!==a.ledger.length)throw Error('Artistic billing review ledger changed');
  const receipt=path.join(directory,'artistic-billing-reviewed-'+project_id+'.json');write(receipt,{schema:'myway-artistic-billing-review-v1',journal:j,acknowledge,at:new Date().toISOString(),unknown_cost_retained:true,no_retry:true},{initial:true});
  service.reviewBilling({id:project_id,acknowledge});fs.unlinkSync(markerFile);return {reviewed:true,project_id,unknown_cost_retained:true};
 }
 function readQualified(turn,kind='manifest',arg=null){
  const saved=turn?.artistic_production,m=saved?.manifest;
  if(saved?.status!=='ready'||!validProject(saved.project_id)||m?.learning_turn_id!==turn.id||m?.learning_topic_id!==turn.topic_id||m?.project_id!==saved.project_id||m?.learner_context_sha256!==saved.learner_context_sha256)throw Error('No qualified artistic chapter for this turn');
  const actual=service.getQualifiedArtifact(saved.project_id);if(hash(actual)!==hash(m))throw Error('Saved artistic manifest no longer matches the qualified project');
  if(kind==='manifest')return actual;
  if(kind==='discovery-sheet')return service.sheet(saved.project_id);
  if(kind==='sphere-artwork')return service.getSphereArtwork(saved.project_id);
  if(kind==='prior-source')return service.priorSource(saved.project_id,arg);
  if(kind==='play')return service.playback(saved.project_id);
  if(kind==='frame')return service.frame(saved.project_id,arg);
  if(kind==='audio')return service.audio(saved.project_id,arg);
  if(kind==='export')return service.exportZip(saved.project_id);
  throw Error('Unknown artistic delivery resource');
 }
 return {catalog:()=>service.catalog(),learnerContext:turn=>{readQualified(turn);return service.getLearnerContext(turn.artistic_production.project_id);},preflight,prepareBrowser:()=>service.prepareBrowser?.(),preflightNarrator:voice=>service.preflightVoice?.(voice),create,review,readQualified,exportZip:id=>{if(!validProject(id))throw Error('Invalid project ID');return service.exportZip(id);}};
}
