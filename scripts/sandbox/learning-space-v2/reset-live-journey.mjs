// Explicit offline reset: move the entire live session out of every discovery path.
// Never remove a paid-operation lock or rewrite accounting; unresolved sessions are refused.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {budgetAccounting} from '../learning-intelligence/r681/billing-recovery.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const exists=p=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
function directory(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unexpected directory or link: '+p);}
function regular(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink())throw Error('Unexpected file or link: '+p);}
function validateTree(p){directory(p);for(const name of fs.readdirSync(p)){const f=path.join(p,name),s=fs.lstatSync(f);if(s.isSymbolicLink())throw Error('Session contains a link: '+f);if(s.isDirectory())validateTree(f);else if(!s.isFile())throw Error('Unexpected session entry: '+f);}}
const sha=b=>createHash('sha256').update(b).digest('hex');
export function inspectedTerminalFailure(session,state,ledgerBytes){
 const traceFile=path.join(session,'t0003-trace.json');regular(traceFile);const traceBytes=fs.readFileSync(traceFile);
 if(sha(ledgerBytes)!=='52c95e9bd99b74ac5f4d63423980ae55aa1429f49e3fadcb97dea39b3b9afeeb'||sha(traceBytes)!=='5a238ca5f121406a42230201f2129f422402464846b338e97ec8bcf1d657d0d3')throw Error('Inspected failed continuation changed; export new evidence before archiving unknown billing.');
 const ledger=JSON.parse(ledgerBytes),entry=ledger.at(-1),trace=JSON.parse(traceBytes),call=trace.calls.at(-1),turn=state?.turns?.at(-1);
 if(ledger.length!==32||ledger.filter(x=>x.estimated_usd===null).length!==1||entry.role!=='X_IMPLEMENT'||entry.http_status!==504||entry.usage!==null||entry.estimated_usd!==null||call.status!=='failed_no_retry'||call.role!=='X_IMPLEMENT'||call.request_sha256!==entry.request_sha256||turn?.id!=='t0003'||turn.delivery_complete!==false||!turn.failures?.bx?.includes('HTTP 504')||turn.variants?.bx)throw Error('Not the inspected terminal failure.');
 return {schema:'myway-archived-unknown-billing-v1',turn_id:turn.id,ledger_index:31,accounting_sha256:sha(ledgerBytes),trace_sha256:sha(traceBytes),request_sha256:entry.request_sha256,actual_cost:null,reserved_upper_estimate_usd:0.31,note:'Explicitly retired a terminal failed continuation into an offline archive. No retry or inferred charge. Fresh independent authorization required; verify actual usage with provider.'};
}
export function archiveLiveSession(backup,{confirmInspectedUnknownBilling=false,confirmArchiveUnknownBilling=false}={}){
 directory(backup);
 const output=path.join(backup,'r693a-live'),real=path.join(output,'real'),session=path.join(real,'space-live');
 for(const p of [output,real,session]){if(!exists(p))return {status:'already_empty',archive:null};directory(p);}
 validateTree(session);
 if(exists(path.join(session,'pending.json')))throw Error('Unresolved paid operation; recover it before resetting. Nothing moved.');
 let state=null,unknownReceipt=null;const stateFile=path.join(session,'state.json'),ledgerFile=path.join(session,'accounting.json');
 if(exists(stateFile)){regular(stateFile);state=JSON.parse(fs.readFileSync(stateFile,'utf8'));if(state.learner!=='space-live'||state.mode!=='real'||!Array.isArray(state.turns))throw Error('Unexpected live state; nothing moved.');if(state.turns.length&&!exists(ledgerFile))throw Error('Missing accounting for saved turns; nothing moved.');}
 if(exists(ledgerFile)){regular(ledgerFile);const ledgerBytes=fs.readFileSync(ledgerFile);const rows=JSON.parse(ledgerBytes);if(confirmArchiveUnknownBilling){if(!Array.isArray(rows)||rows.some(e=>!e||typeof e.role!=='string'||!(e.estimated_usd===null||Number.isFinite(e.estimated_usd)&&e.estimated_usd>=0)))throw Error('Unreadable accounting; nothing moved.');const unknown=rows.flatMap((e,i)=>e.estimated_usd===null?[{ledger_index:i,role:e.role,request_sha256:e.request_sha256??null,http_status:e.http_status??null,actual_cost:null}]:[]);if(unknown.length)unknownReceipt={schema:'myway-open-live-archive-v1',accounting_sha256:sha(ledgerBytes),unknown,actual_cost:null,note:'Operator explicitly archived the stopped session with unknown historical charges. Original accounting preserved. No retry or inferred charge.'};}else try{budgetAccounting(session,rows);}catch(e){if(!confirmInspectedUnknownBilling||!String(e.message).includes('billing outcome unknown'))throw e;unknownReceipt=inspectedTerminalFailure(session,state,ledgerBytes);}}
 const archives=path.join(backup,'r694a7-live-archives');if(!exists(archives))fs.mkdirSync(archives,{mode:0o700});directory(archives);
 const dest=path.join(archives,new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID());fs.mkdirSync(dest,{mode:0o700});
 // Same-volume directory rename retains all bytes, including traces, audio and billing.
 // The archive is never registered as a replay or read by the live engine.
 const archived=path.join(dest,'space-live'),receipt=path.join(dest,'archive-unknown-billing.json');try{if(unknownReceipt)fs.writeFileSync(receipt,JSON.stringify({...unknownReceipt,at:new Date().toISOString()},null,2)+'\n',{flag:'wx',mode:0o600});fs.renameSync(session,archived);}catch(e){if(exists(receipt))fs.unlinkSync(receipt);fs.rmdirSync(dest);throw e;}
 return {status:'archived',archive:archived,unknownReceipt};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(![3,4].includes(process.argv.length)||process.argv[2]!=='--confirm-reset'||(process.argv.length===4&&!['--confirm-inspected-unknown-billing','--confirm-archive-unknown-billing'].includes(process.argv[3])))throw Error('Explicit --confirm-reset required. Stop all MyWay servers first; use the PowerShell reset command.');
  if(path.basename(root)!=='v1-learning-experiment'||path.resolve(execFileSync('git',['-C',root,'rev-parse','--show-toplevel'],{encoding:'utf8'}).trim()).toLowerCase()!==root.toLowerCase()||execFileSync('git',['-C',root,'branch','--show-current'],{encoding:'utf8'}).trim()!=='myway/learning-sandbox-v3_7a')throw Error('Protected research branch required');
  execFileSync('git',['-C',root,'check-ignore','-q','--','.myway-patch-backups/r694a7-live-archives/probe']);
  const backup=path.join(root,'.myway-patch-backups');if(!exists(backup)){console.log('Live journey already empty.');}else{const result=archiveLiveSession(backup,{confirmInspectedUnknownBilling:process.argv[3]==='--confirm-inspected-unknown-billing',confirmArchiveUnknownBilling:process.argv[3]==='--confirm-archive-unknown-billing'});if(result.unknownReceipt)console.log('Archived historical unknown billing. Original accounting preserved; no retry or inferred charge. Review provider usage separately.');console.log(result.archive?'Old live journey archived at: '+result.archive:'Live journey already empty.');}
  console.log('CLEAN START PASS. No paid calls, database writes, or Git commits. Fresh live journey; no paid calls during reset.');
 }catch(e){console.error('RESET REFUSED: '+e.message);process.exitCode=1;}
}
