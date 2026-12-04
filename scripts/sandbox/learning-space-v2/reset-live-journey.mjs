// Explicit offline reset: move the entire live session out of every discovery path.
// Never remove a paid-operation lock or rewrite accounting; unresolved sessions are refused.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {budgetAccounting} from '../learning-intelligence/r681/billing-recovery.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const exists=p=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
function directory(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unexpected directory or link: '+p);}
function regular(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink())throw Error('Unexpected file or link: '+p);}
function validateTree(p){directory(p);for(const name of fs.readdirSync(p)){const f=path.join(p,name),s=fs.lstatSync(f);if(s.isSymbolicLink())throw Error('Session contains a link: '+f);if(s.isDirectory())validateTree(f);else if(!s.isFile())throw Error('Unexpected session entry: '+f);}}
export function archiveLiveSession(backup){
 directory(backup);
 const output=path.join(backup,'r693a-live'),real=path.join(output,'real'),session=path.join(real,'space-live');
 for(const p of [output,real,session]){if(!exists(p))return {status:'already_empty',archive:null};directory(p);}
 validateTree(session);
 if(exists(path.join(session,'pending.json')))throw Error('Unresolved paid operation; recover it before resetting. Nothing moved.');
 const stateFile=path.join(session,'state.json'),ledgerFile=path.join(session,'accounting.json');
 if(exists(stateFile)){regular(stateFile);const state=JSON.parse(fs.readFileSync(stateFile,'utf8'));if(state.learner!=='space-live'||state.mode!=='real'||!Array.isArray(state.turns))throw Error('Unexpected live state; nothing moved.');if(state.turns.length&&!exists(ledgerFile))throw Error('Missing accounting for saved turns; nothing moved.');}
 if(exists(ledgerFile)){regular(ledgerFile);budgetAccounting(session,JSON.parse(fs.readFileSync(ledgerFile,'utf8')));}
 const archives=path.join(backup,'r694a7-live-archives');if(!exists(archives))fs.mkdirSync(archives,{mode:0o700});directory(archives);
 const dest=path.join(archives,new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID());fs.mkdirSync(dest,{mode:0o700});
 // Same-volume directory rename retains all bytes, including traces, audio and billing.
 // The archive is never registered as a replay or read by the live engine.
 const archived=path.join(dest,'space-live');try{fs.renameSync(session,archived);}catch(e){fs.rmdirSync(dest);throw e;}
 return {status:'archived',archive:archived};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.argv.length!==3||process.argv[2]!=='--confirm-reset')throw Error('Explicit --confirm-reset required. Stop all MyWay servers first; use the PowerShell reset command.');
  if(path.basename(root)!=='v1-learning-experiment'||path.resolve(execFileSync('git',['-C',root,'rev-parse','--show-toplevel'],{encoding:'utf8'}).trim()).toLowerCase()!==root.toLowerCase()||execFileSync('git',['-C',root,'branch','--show-current'],{encoding:'utf8'}).trim()!=='myway/learning-sandbox-v3_7a')throw Error('Protected research branch required');
  execFileSync('git',['-C',root,'check-ignore','-q','--','.myway-patch-backups/r694a7-live-archives/probe']);
  const backup=path.join(root,'.myway-patch-backups');if(!exists(backup)){console.log('Live journey already empty.');}else{const result=archiveLiveSession(backup);console.log(result.archive?'Old live journey archived at: '+result.archive:'Live journey already empty.');}
  console.log('CLEAN START PASS. No paid calls, database writes, or Git commits. Fresh authorization required.');
 }catch(e){console.error('RESET REFUSED: '+e.message);process.exitCode=1;}
}
