// Single local evidence authority: immutable genesis + hash-linked append-only journal.
// Local trust boundary: hashes detect inconsistency, not a malicious operator rewriting all files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {safePath} from './local-evidence.mjs';
import {digest,canonical,validateRegistry,validateRecord,refKey,restrictionEvent,evaluation,queue,object,str,scopes,SHA} from './registry-core.mjs';
export const STORE_REL='.myway-patch-backups/rights-foundation-r698c67/registry';
const BASE='.myway-patch-backups/rights-foundation-r698c67';
const stat=p=>{try{return fs.lstatSync(p)}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e}};
function ensureDir(root,rel){const p=safePath(root,rel),s=stat(p);if(!s)fs.mkdirSync(p,{mode:0o700});else if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unsafe registry directory');return p;}
function read(p,max=32*1024*1024){const s=stat(p);if(!s?.isFile()||s.isSymbolicLink()||s.size>max)throw Error('Unsafe registry file');return fs.readFileSync(p)}
function writeExclusive(p,b){const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function storePath(root){return safePath(root,STORE_REL)}
function inspectDir(root){const p=storePath(root),s=stat(p);if(!s?.isDirectory()||s.isSymbolicLink())throw Error('Registry missing or unsafe');return p}
export function loadRegistry(root){
 const p=inspectDir(root),b=read(safePath(root,STORE_REL+'/registry.json')),marker=read(safePath(root,STORE_REL+'/registry.sha256'),256).toString('utf8').trim(),genesis=digest(b);
 if(marker!==genesis||!SHA.test(marker))throw Error('Registry genesis integrity mismatch');
 const reg=JSON.parse(b.toString('utf8'));const map=validateRegistry(reg);
 const eventDir=safePath(root,STORE_REL+'/events');if(!stat(eventDir)?.isDirectory())throw Error('Missing events directory');
 const events=fs.readdirSync(eventDir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));
 if(events.length>10000)throw Error('Journal limit exceeded');
 let prev=genesis,seq=0;const restrictions=[],history=[];
 for(const f of events){
  if(!f.isFile()||!/^\d{8}-[a-f0-9]{64}\.json$/.test(f.name))throw Error('Unexpected event journal entry');
  const eb=read(safePath(root,STORE_REL+'/events/'+f.name),2*1024*1024),eh=digest(eb),e=JSON.parse(eb.toString('utf8'));seq++;
  if(e.schema!=='myway-rights-event-v1'||e.sequence!==seq||e.previous_sha256!==prev||f.name!==String(seq).padStart(8,'0')+'-'+eh+'.json'||!object(e.payload))throw Error('Event integrity/order mismatch');
  const q=e.payload;
  if(q.action==='register-evidence'){
   validateRecord(q.record,{importOnly:true});const k=refKey(q.record.asset_id,q.record.sha256);
   if(map.has(k)||!str(q.reviewer,128)||!str(q.reason,512)||!Number.isFinite(Date.parse(q.at)))throw Error('Invalid registered evidence event');
   map.set(k,q.record);
  }else{
   const rec=map.get(refKey(q.asset_id,q.sha256));
   if(!rec||canonical(restrictionEvent(rec,q.action,q.scope,q.reviewer,q.reason,new Date(q.at)))!==canonical(q))throw Error('Invalid restriction event');
   restrictions.push(q);
  }
  history.push({sequence:seq,sha256:eh,action:q.action});prev=eh;
 }
 return {registry:reg,records:[...map.values()],genesis_sha256:genesis,head_sha256:prev,sequence:seq,restrictions,history};
}
export function initializeRegistry(root,registry){
 validateRegistry(registry);const requested=Buffer.from(canonical(registry)+'\n');
 const existing=stat(storePath(root));
 if(existing){const state=loadRegistry(root);if(state.genesis_sha256!==digest(requested))throw Error('Existing authoritative registry differs. No automatic overwrite or reset.');return {created:false,state};}
 ensureDir(root,'.myway-patch-backups');ensureDir(root,BASE);
 const temporary=safePath(root,BASE+'/registry-staging-'+crypto.randomUUID());fs.mkdirSync(temporary,{mode:0o700});
 const b=requested;
 try{
  writeExclusive(path.join(temporary,'registry.json'),b);writeExclusive(path.join(temporary,'registry.sha256'),digest(b)+'\n');
  fs.mkdirSync(path.join(temporary,'events'),{mode:0o700});
  if(stat(storePath(root)))throw Error('Registry already initialized concurrently');
  fs.renameSync(temporary,storePath(root));
 }finally{if(stat(temporary))fs.rmSync(temporary,{recursive:true,force:true})}
 return {created:true,state:loadRegistry(root)};
}
// Installer only: rollback an unmodified empty genesis that this installation created.
// Never erase previous journal/history or an independently changed registry.
export function rollbackNewRegistry(root,genesis){
 try{const s=loadRegistry(root);if(s.sequence!==0||s.genesis_sha256!==genesis)return false;
 const p=inspectDir(root),names=fs.readdirSync(p).sort();
 if(canonical(names)!==canonical(['events','registry.json','registry.sha256']))return false;
 fs.rmdirSync(path.join(p,'events'));fs.unlinkSync(path.join(p,'registry.sha256'));fs.unlinkSync(path.join(p,'registry.json'));fs.rmdirSync(p);return true;}catch{return false}
}
function append(root,makePayload){
 const p=inspectDir(root),lock=path.join(p,'writer.lock');let fd;
 try{fd=fs.openSync(lock,'wx',0o600)}catch(e){throw Error('Registry writer lock active or unavailable; inspect safely, do not delete automatically.')}
 try{
  const state=loadRegistry(root),payload=makePayload(state),event={schema:'myway-rights-event-v1',sequence:state.sequence+1,previous_sha256:state.head_sha256,payload};
  const bytes=Buffer.from(canonical(event)+'\n'),hash=digest(bytes),name=String(event.sequence).padStart(8,'0')+'-'+hash+'.json';
  if(event.sequence>10000)throw Error('Journal limit exceeded');
  // A crash may leave an incomplete journal file; subsequent reads fail closed.
  writeExclusive(safePath(root,STORE_REL+'/events/'+name),bytes);
  const after=loadRegistry(root);if(after.head_sha256!==hash)throw Error('Journal post-write integrity mismatch');
  return {sequence:after.sequence,sha256:hash,action:payload.action};
 }finally{fs.closeSync(fd);fs.unlinkSync(lock)}
}
export function applyRestriction(root,request){
 return append(root,state=>{
  const r=state.records.find(x=>x.asset_id===request.asset_id&&x.sha256===request.sha256);if(!r)throw Error('Unknown exact version');
  return restrictionEvent(r,request.action,request.scope,request.reviewer,request.reason);
 });
}
export function registerEvidence(root,record,reviewer,reason){
 validateRecord(record,{importOnly:true});if(!str(reviewer,128)||!str(reason,512))throw Error('Reviewer and reason required');
 if(record.status!=='observed'||Object.values(record.decisions).some(d=>d.status!=='unresolved'))throw Error('Registration records evidence only');
 return append(root,state=>{if(state.records.length>=30000||state.records.some(r=>r.asset_id===record.asset_id&&r.sha256===record.sha256))throw Error('Duplicate exact version or registry size limit');
 return {action:'register-evidence',record,reviewer,reason,at:new Date().toISOString()}});
}
export function summarize(state){
 const category_counts={};for(const r of state.records)category_counts[r.category]=(category_counts[r.category]??0)+1;
 const q=queue(state.records,state.restrictions);
 return {schema:'myway-rights-registry-status-v1',records:state.records.length,category_counts,high_priority:q.filter(x=>x.priority==='high').length,review_required:q.length,scope_approvals:state.records.reduce((n,r)=>n+Object.values(r.decisions).filter(x=>x.status==='approved').length,0),restriction_events:state.restrictions.length,journal_events:state.sequence,genesis_sha256:state.genesis_sha256,head_sha256:state.head_sha256,public_release_ready:false,live_runtime_gate_active:false,legacy:state.registry.observations?.legacy??null,source:state.registry.source,gaps:state.registry.gaps};
}
export function exportReview(root){
 const state=loadRegistry(root),summary=summarize(state),rows=queue(state.records,state.restrictions);
 const folder=BASE+'/review-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8);const dir=safePath(root,folder);fs.mkdirSync(dir,{mode:0o700});
 const safeCell=x=>{const s=String(x??'').replace(/[\t\r\n]/g,' ');return /^[=+\-@]/.test(s)?"'"+s:s;};
 writeExclusive(path.join(dir,'Registry-Summary.json'),JSON.stringify(summary,null,2)+'\n');
 const cols=['priority','category','label','asset_id','sha256','decision_state','reasons'];
 writeExclusive(path.join(dir,'Rights-Review-Queue.tsv'),cols.join('\t')+'\n'+rows.map(r=>cols.map(k=>safeCell(Array.isArray(r[k])?r[k].join('; '):r[k])).join('\t')).join('\n')+'\n');
 return {folder,summary};
}
export function checkRegistryScope(root,request){try{const s=loadRegistry(root);return evaluation(s.records,request,{restrictions:s.restrictions});}catch{return {allowed:false,reason:'registry-unavailable-or-invalid',authority:'staged-registry-only'}}}
