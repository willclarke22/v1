// Rights evidence collector, not a permission grant. No poster bytes are sent to any model or network service.
// Explicit collection reads public metadata/text from the fixed publisher repository and local pinned Git blobs.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {git,PIN} from './cinematic-foundation.mjs';
import {gitBatch,checkRepo} from './production-inventory.mjs';
import {artisticRightsRegistry,rightsDecision} from './artistic-rights.mjs';
import {assertDirectoryChain} from '../../../lib/myway-runtime/paths.mjs';
const repoName='lemomo-ai/lemo-opuscar',api='https://api.github.com/repos/'+repoName,raw='https://raw.githubusercontent.com/'+repoName;
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const oid=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const hash40=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s),MAX_TEXT=256*1024,MAX_TREE=12*1024*1024,MAX_REPORT=5*1024*1024;
const fail=s=>{throw Error(s);};
function regularEntry(row,p){if(!row||row.path!==p||row.type!=='blob'||!['100644','100755'].includes(row.mode)||!hash40(row.sha)||!Number.isSafeInteger(row.size)||row.size<1)fail('Invalid regular Git blob: '+p);return row;}
function textDoc(row,bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length!==row.size||bytes.length>MAX_TEXT||oid(bytes)!==row.sha)fail('Text evidence blob mismatch: '+row.path);
 const text=bytes.toString('utf8');if(text.includes('\0')||!Buffer.from(text).equals(bytes))fail('Non-UTF8 text evidence: '+row.path);
 return {path:row.path,oid:row.sha,size:row.size,sha256:sha(bytes),text};
}
// Read JPEG frame metadata without decoding or transforming pixels. This does not establish subject matter/rights.
export function jpegDimensions(b){
 if(!Buffer.isBuffer(b)||b.length<12||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)fail('Not a bounded JPEG');
 const frames=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
 let i=2;while(i<b.length-2){
  if(b[i++]!==255)fail('Invalid JPEG marker');
  while(b[i]===255)i++;
  const marker=b[i++];if(marker===0xda||marker===0xd9)break;
  if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
  if(i+2>b.length)fail('JPEG segment bounds');
  const len=b.readUInt16BE(i);if(len<2||i+len>b.length)fail('JPEG segment bounds');
  if(frames.has(marker)){if(len<8)fail('Malformed JPEG frame');const height=b.readUInt16BE(i+3),width=b.readUInt16BE(i+5);if(!width||!height||width*height>64_000_000)fail('JPEG dimensions outside audit bounds');return {width,height};}
  i+=len;
 }fail('JPEG frame metadata missing');
}
export function historicalEvidence(root,rows=artisticRightsRegistry().rows()){
 const repo=path.join(root,'.myway-patch-backups','cinematic-foundation-v1','historical.git');
 if(!assertDirectoryChain(root,repo)||fs.realpathSync(repo)!==repo)fail('Pinned historical Git checkout unavailable');
 checkRepo(repo);
 const listing=git(repo,['ls-tree','-r','-l',PIN,'--','styles'],{cap:16*1024*1024}).stdout.toString('utf8'),tree=new Map();
 for(const line of listing.split('\n')){const m=/^(100644|100755) blob ([a-f0-9]{40}) +([0-9]+)\t(.+)$/.exec(line);if(m)tree.set(m[4],{mode:m[1],sha:m[2],size:Number(m[3]),path:m[4],type:'blob'});}
 const requested=rows.flatMap(r=>[r.historical_poster,r.historical_credits]);for(const f of requested){const x=regularEntry(tree.get(f.path),f.path);if(x.sha!==f.oid||x.size!==f.size)fail('Pinned historical tree mismatch: '+f.path);}
 const verified=new Map();
 for(let i=0;i<requested.length;i+=12){const batch=requested.slice(i,i+12),bytes=gitBatch(repo,batch);batch.forEach((f,j)=>{const b=bytes[j];if(b.length!==f.size||oid(b)!==f.oid||(f.sha256&&sha(b)!==f.sha256))fail('Historical evidence byte mismatch: '+f.path);verified.set(f.path,f.path.endsWith('/poster.jpg')?{path:f.path,oid:f.oid,sha256:sha(b),size:b.length,...jpegDimensions(b)}:textDoc(tree.get(f.path),b));});}
 const lic=git(repo,['cat-file','blob',PIN+':LICENSE'],{cap:MAX_TEXT}).stdout;
 if(sha(lic)!==artisticRightsRegistry().registry.historical_license_sha256)fail('Pinned historical licence mismatch');
 return {commit:PIN,license:{path:'LICENSE',oid:oid(lic),sha256:sha(lic),size:lic.length,text:lic.toString('utf8')},rows:rows.map(r=>({slug:r.slug,poster:verified.get(r.historical_poster.path),credits:verified.get(r.historical_credits.path)}))};
}
async function boundedGet(url,cap,fetcher=fetch){
 if(!url.startsWith(api+'/git/')&&!url.startsWith(raw+'/'))fail('Public publisher URL allowlist refused');
 const response=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',headers:{'User-Agent':'MyWay-Public-Poster-Rights-Evidence','Accept':url.startsWith(api)?'application/vnd.github+json':'text/plain'},signal:AbortSignal.timeout(45_000)});
 if(!response.ok)fail('Publisher HTTP '+response.status+' for '+url);
 const n=Number(response.headers.get('content-length'));if(Number.isFinite(n)&&n>cap)fail('Publisher response too large');
 if(!response.body)fail('Empty public response');let length=0;const chunks=[];const reader=response.body.getReader();
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>cap){await reader.cancel();fail('Publisher response exceeds audit cap');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return Buffer.concat(chunks,length);
}
function treeIdentity(x){if(!hash40(x))fail('Invalid publisher Git object identity');return x;}
export async function currentPublisherEvidence(rows=artisticRightsRegistry().rows(),{get=boundedGet}={}){
 const object=async url=>JSON.parse((await get(url,MAX_TREE)).toString('utf8'));
 const ref=await object(api+'/git/ref/heads/main');if(ref.ref!=='refs/heads/main'||ref.object?.type!=='commit')fail('Unexpected publisher main reference');
 const commit=treeIdentity(ref.object.sha),c=await object(api+'/git/commits/'+commit);
 if(c.sha!==commit)fail('Publisher commit identity changed');
 const treeSha=treeIdentity(c.tree?.sha),tree=await object(api+'/git/trees/'+treeSha+'?recursive=1');
 if(tree.sha!==treeSha||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)fail('Publisher tree incomplete or mismatched');
 const map=new Map();for(const x of tree.tree){if(typeof x.path!=='string'||map.has(x.path))fail('Duplicate or invalid publisher tree path');map.set(x.path,x);}
 const readText=async(p,required=false)=>{const row=map.get(p);if(!row){if(required)fail('Required publisher evidence missing: '+p);return null;}regularEntry(row,p);if(row.size>MAX_TEXT)fail('Publisher text evidence exceeds cap: '+p);const b=await get(raw+'/'+commit+'/'+p,MAX_TEXT);return textDoc(row,b);};
 const docs=await Promise.all(['LICENSE','REUSE.toml','LICENSES/CC-BY-4.0.txt'].map(p=>readText(p,true)));
 const current=[];for(let i=0;i<rows.length;i+=4){const subset=rows.slice(i,i+4);const results=await Promise.all(subset.map(async r=>{
  const p=r.historical_poster.path,entry=map.get(p),poster=entry?regularEntry(entry,p):null;
  return {slug:r.slug,poster:poster?{path:p,oid:poster.sha,size:poster.size,mode:poster.mode}:null,credits:await readText(r.historical_credits.path)};
 }));current.push(...results);}
 return {source:'https://github.com/'+repoName,commit,tree_sha:treeSha,documents:docs,rows:current};
}
export function reconcilePosters(rows,historical,current=null){
 if(historical.rows.length!==rows.length||historical.commit!==PIN||new Set(historical.rows.map(x=>x.slug)).size!==rows.length||current&&(current.rows.length!==rows.length||new Set(current.rows.map(x=>x.slug)).size!==rows.length))fail('Incomplete poster evidence inventory');
 const local=new Map(historical.rows.map(x=>[x.slug,x])),remote=new Map((current?.rows??[]).map(x=>[x.slug,x]));
 return rows.map(r=>{
  const h=local.get(r.slug),c=remote.get(r.slug);
  if(!h||h.poster?.path!==r.historical_poster.path||h.poster.oid!==r.historical_poster.oid||h.poster.size!==r.historical_poster.size||h.credits?.oid!==r.historical_credits.oid||!h.poster.sha256||!h.poster.width||!h.poster.height)fail('Historical poster reconciliation mismatch: '+r.slug);
  if(current&&!c)fail('Current poster reconciliation incomplete: '+r.slug);
  if(c?.poster&&(c.poster.path!==h.poster.path||!hash40(c.poster.oid)))fail('Current poster path/identity mismatch');
  if(c?.credits&&c.credits.path!==h.credits.path)fail('Current credit path mismatch');
  const comparison=!current?'not-requested':!c.poster?'current-poster-missing':c.poster.oid===h.poster.oid&&c.poster.size===h.poster.size?'same-git-blob':'changed-git-blob';
  return {slug:r.slug,name:r.name,screen:r.poster_screen,comparison,historical_poster:h.poster,historical_credits:h.credits,current_poster:c?.poster??null,current_credits:c?.credits??null,credit_comparison:!current?'not-requested':!c.credits?'missing':c.credits.oid===h.credits.oid?'same-git-blob':'changed-git-blob',display_policy:rightsDecision(r.slug,'original_poster_display').status,model_input_policy:rightsDecision(r.slug,'original_poster_model_input').status,display_enabled:false,model_input_enabled:false};
 });
}
export async function collectPosterEvidence(root,{online=false,local=historicalEvidence,remote=currentPublisherEvidence}={}){
 const reg=artisticRightsRegistry(),rows=reg.rows();const historical=await local(root,rows),current=online?await remote(rows):null,records=reconcilePosters(rows,historical,current);
 const count=key=>Object.fromEntries([...new Set(records.map(r=>r[key]))].map(k=>[k,records.filter(r=>r[key]===k).length]));
 return {schema:'myway-poster-rights-evidence-v1',collected_at:new Date().toISOString(),historical_commit:historical.commit,historical_license:historical.license,publisher:current?{source:current.source,commit:current.commit,tree_sha:current.tree_sha,documents:current.documents}:null,screen_counts:reg.registry.poster_screen_counts,comparison_counts:count('comparison'),credit_comparison_counts:count('credit_comparison'),records,notice:'Public metadata/licensing text and local historical poster hashes only. No poster pixels in this report, no learner data, no credentials, no model calls. Candidate/same-blob is not clearance; current changed images are not downloaded.'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.argv.length!==3||!['--collect','--local-only'].includes(process.argv[2]))fail('Use --collect (public GitHub metadata/text + local poster identity) or --local-only (no internet)');
  const root=fs.realpathSync(process.cwd());if(path.basename(root)!=='v1-learning-experiment'||git(root,['branch','--show-current'],{cap:4096}).stdout.toString().trim()!=='myway/learning-sandbox-v3_7a')fail('Run from the protected MyWay experiment branch');
  const online=process.argv[2]==='--collect';
  console.log('Checking 67 exact historical poster and credit identities'+(online?' and collecting public publisher metadata/licensing text from one resolved Git commit.':'. No network.'));
  const report=await collectPosterEvidence(root,{online});
  const parent=path.join(root,'.myway-patch-backups'),dest=path.join(parent,'artistic-rights-v1');
  if(!assertDirectoryChain(root,parent))fail('Private backup directory missing');
  if(!fs.existsSync(dest))fs.mkdirSync(dest,{mode:0o700});if(!assertDirectoryChain(root,dest))fail('Unsafe evidence destination');
  const name='poster-rights-evidence-'+report.collected_at.replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8)+'.json',p=path.join(dest,name),bytes=Buffer.from(JSON.stringify(report,null,2)+'\n');if(bytes.length>MAX_REPORT)fail('Evidence report exceeds 5 MiB');
  fs.writeFileSync(p,bytes,{flag:'wx',mode:0o600});
  console.log(JSON.stringify({historical_poster_identities:report.records.length,current_commit:report.publisher?.commit??null,screen_counts:report.screen_counts,comparison_counts:report.comparison_counts,credit_comparison_counts:report.credit_comparison_counts,enabled_original_display:0,enabled_original_model_input:0,report_sha256:sha(bytes),report_file:p,paid_model_calls:0},null,2));
 }catch(e){console.error('Poster evidence collection stopped: '+String(e.message).slice(0,500));console.error('No clearance changed; no paid model calls. --local-only is available if the public repository cannot be reached.');process.exitCode=1;}
}
