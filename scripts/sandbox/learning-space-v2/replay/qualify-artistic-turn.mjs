// Explicitly authorized local operator qualification. No automatic paid retries.
import {createInterface} from 'node:readline/promises';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {runtimePaths} from '../../../../lib/myway-runtime/paths.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const dir=runtimePaths(root).liveSession;
const rl=createInterface({input:process.stdin,output:process.stdout});
const base='http://127.0.0.1:8880/live/',origin='http://127.0.0.1:3001';
let id=null,token;
async function request(route,p){const r=await fetch(base+route,{method:p===undefined?'GET':'POST',headers:{origin,...(token?{'x-myway-live-token':token}:{}),...(p===undefined?{}:{'content-type':'application/json'})},...(p===undefined?{}:{body:JSON.stringify(p)}),signal:AbortSignal.timeout(20000)});const j=await r.json();if(!r.ok)throw Error(j.error??'Learning Space request refused');return j;}
try{
 const args=process.argv.slice(2);if(args.length&&!(args.length===2&&['--status','--review'].includes(args[0])))throw Error('Use no arguments, --status <request UUID>, or --review <film ID>.');
 const status=await request('status');token=status.token;if(!status.artisticQualificationEnabled||!status.openLive)throw Error('Launch Learning Space with MYWAY_R698B2_QUALIFY=1 and -Live first.');
 if(args[0]==='--review'){
  if(!/^film-[a-f0-9]{32}$/.test(args[1]))throw Error('Invalid project ID');
  console.log('Review the actual provider usage before acknowledging. Uncertain cost stays in the ledger; interrupted operations require separate reconciliation.');
  const acknowledge=await rl.question('Type REVIEWED UNKNOWN BILLING to acknowledge: ');if(acknowledge!=='REVIEWED UNKNOWN BILLING')throw Error('Review cancelled');
  console.log(await request('artistic-review-billing',{project_id:args[1],acknowledge}));
 }else{
  if(args[0]==='--status'){id=args[1];if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid request ID');}
  else{
   if(status.busy||status.pending||status.billingLock)throw Error('Learning Space is busy or has unresolved accounting. Inspect before starting.');
   console.log('R698b.2: real learner turn, Sol high, automatic medium selection, 60-second target. B has a $2 gross estimated allowance; routing/A1 and existing live learning operations have normal separate charges. This saves a qualified artifact, not a playable sphere.');
   const text=(await rl.question('Your actual learning question: ')).trim();if(!text||text.length>4000)throw Error('Question must be 1–4000 characters');
   if(await rl.question('Type START ARTISTIC TURN to authorize paid generation: ')!=='START ARTISTIC TURN')throw Error('Generation cancelled');
   id=randomUUID();console.log('Request ID (keep for recovery): '+id);
   await request('artistic-turn',{text,request_id:id,confirm:true,target:60,budget_usd:2,voice:'local',detached:true});
  }
  let phase=null,answered=new Set();
  for(;;){
   const {operation:o}=await request('operation-status',{request_id:id});if(!o||o.kind!=='artistic-turn')throw Error('No matching artistic request receipt; do not resubmit automatically');
   if(o.status==='complete'){
    const r=o.result,p=r.artistic_production;console.log(JSON.stringify({turn_id:r.turn_id,topic_title:r.topic_title,delivery_status:r.delivery_status,project_id:p?.project_id,production_status:p?.status,accounting:p?.accounting,error:p?.error,environment:p?.manifest?.artistic_environment?.slug,artifact_sha256:p?.manifest?.artifact_sha256},null,2));
    if(/^film-[a-f0-9]{32}$/.test(p?.project_id??''))console.log('Project directory: '+path.join(dir,'artistic-production-v1','projects',p.project_id));
    if(/^t\d+$/.test(r.turn_id??''))console.log('Learning trace: '+path.join(dir,r.turn_id+'-trace.json'));
    console.log('Saved receipt: '+path.join(dir,'browser-operation-'+id+'.json'));console.log('These files can contain private learner history. Review before sharing. No sphere playback yet.');
    break;
   }
   if(o.status!=='running')throw Error(o.error??'Uncertain operation; inspect retained state before further paid work');
   const progress=(await request('progress',{request_id:id})).progress;if(progress?.phase!==phase){phase=progress?.phase;console.log('Phase: '+(phase??'starting'));}
   const q=(await request('clarification',{kind:'status'})).question;
   if(q&&!answered.has(q.id)){
    console.log('\nA1 clarification: '+q.prompt);for(const opt of q.options)console.log(opt.id+': '+opt.label+(opt.visual?.description?' — '+opt.visual.description:''));
    const selection=(await rl.question('Select an option ID, other, unsure, or skip: ')).trim();if(![...q.options.map(x=>x.id),'other','unsure','skip'].includes(selection)){console.log('Invalid selection; nothing submitted.');continue;}
    const answer=selection==='other'?(await rl.question('Your answer: ')).trim():undefined;if(selection==='other'&&(!answer||answer.length>1000)){console.log('Answer must be 1–1000 characters.');continue;}
    await request('clarification',{kind:'answer',question_id:q.id,question_sha256:q.sha256,selection,...(answer===undefined?{}:{text:answer})});answered.add(q.id);
   }
   await delay(1500);
  }
 }
}catch(e){console.error('STOP: '+e.message);if(id)console.error('Inspect or resume status using --status '+id+'; never automatically resubmit.');process.exitCode=1;}finally{rl.close();}
