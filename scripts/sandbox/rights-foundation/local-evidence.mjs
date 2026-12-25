// Offline evidence collector. No API, network, install, asset promotion, runtime import, or private trace export.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const slash=p=>p.split(path.sep).join('/');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const MAX_FILE=1024*1024*1024,MAX_ITEMS=30000,MAX_BYTES=6*1024**3;
const SAFE_NAME=/^[A-Za-z0-9@._+\-/: ()\[\]]{1,240}$/;
const projectPaths=['package.json','pnpm-lock.yaml','package-lock.json','yarn.lock','scripts/sandbox/creative-studio/artistic-rights-registry.json','scripts/sandbox/creative-studio/production-library.json','scripts/sandbox/creative-studio/artistic-showcases.mjs','scripts/sandbox/creative-studio/artistic-showcase-scenes.mjs','sandbox/probe-lab/assets/library/registry.json','sandbox/probe-lab/assets/library/hdri/registry.json','sandbox/probe-lab/assets/library/materials/registry.json','sandbox/probe-lab/assets/library/bodyparts3d/full-import-last-run.json','sandbox/probe-lab/assets/known-asset-bundles.ts','sandbox/probe-lab/assets/licensing/asset-license-review.ts','sandbox/probe-lab/assets/asset-promotion.server.ts'];
// Never scan entire backups/cache or personal journey folders for contents.
const MEDIA=[
 ['showcase-media','.myway-patch-backups/artistic-showcase-posters-v1'],
 ['engine-preview-media','.myway-patch-backups/original-environment-posters-v1'],
 ['private-artistic-engine-packages','.myway-patch-backups/artistic-production-v1'],
 ['voice-models','.myway-patch-backups/voice-lab-v1'],
 ['local-models','models'],
 ['model-datasets','datasets'],
 ['public-static-assets','public/sandbox-assets/myway'],
 ['sphere-lab-static','public/myway-sphere-lab'],
 ['sphere-artwork-metadata','.myway-patch-backups/sphere-artwork-v1']
];
const PKG_ROOTS=['node_modules','.myway-patch-backups/creative-studio-tools/node_modules'];
const PY_ROOTS=['.myway-patch-backups/voice-lab-v1/venv','.myway-patch-backups/r62b4-browser-runtime/venv','.myway-patch-backups/creative-studio-tools/python-env','.venv','venv','services/embeddings/.venv','services/embeddings/venv','services/topic_labeler_v3/.venv','services/confusion_insight/.venv'];
const PROTECTED=['.myway-patch-backups/r693a-live/real/space-live','.myway-patch-backups/r692a-replay','.myway-patch-backups/r694a7-live-archives','.myway-patch-backups/learning-intelligence-reports','.myway-patch-backups/creative-studio-v1','.myway-patch-backups/sphere-artwork-v1','.myway-patch-backups/artistic-rights-v1','.myway-patch-backups/cinematic-foundation-v1','.myway-patch-backups/artistic-showcase-posters-v1','.myway-patch-backups/original-environment-posters-v1','.myway-patch-backups/artistic-production-v1','.myway-patch-backups/voice-lab-v1'];
const noNames=/\.env|credential|secret|token|private[-_]?key|\.pem$|\.pfx$|\.key$|trace|learner|session|conversation|school|patient|shared-audio|narration-cache|\.git$/i;
const ext=/\.(?:jpg|jpeg|png|webp|gif|svg|mp4|webm|wav|mp3|ogg|flac|glb|gltf|obj|blend|hdr|exr|ttf|otf|woff2?|onnx|safetensors|bin|pt|pth|ckpt|joblib|pkl|csv|xlsx|parquet|jsonl|zip|wasm|js|mjs|css|html|json|md|txt|license)$/i;
const metaValue=(x,max=200)=>typeof x==='string'&&x.length<=max&&SAFE_NAME.test(x)&&!noNames.test(x)&&!/(?:^[A-Za-z]:[\\/]|^[/\\]|https?:\/\/)/i.test(x)?x:null;
function stat(file){try{return fs.lstatSync(file)}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e}}
export function safePath(root,rel){
 if(typeof rel!=='string'||!rel||rel.includes('\\')||path.isAbsolute(rel)||rel.split('/').some(x=>!x||x==='.'||x==='..'||x.includes(':')))throw Error('Unsafe relative path');
 let p=root;
 for(const part of rel.split('/')){p=path.join(p,part);const s=stat(p);if(s?.isSymbolicLink())throw Error('Linked path refused');}
 return p;
}
function fileHash(file,limit=MAX_FILE){
 const s=stat(file);if(!s)return {status:'absent'};
 if(!s.isFile()||s.isSymbolicLink())return {status:'not-regular'};
 if(s.size>limit)return {status:'size-limit',bytes:s.size};
 const hash=crypto.createHash('sha256'),buf=Buffer.allocUnsafe(1024*1024),fd=fs.openSync(file,'r');
 let total=0;
 try{for(;;){const n=fs.readSync(fd,buf,0,buf.length,null);if(!n)break;total+=n;if(total>limit)throw Error('File grew beyond bound');hash.update(buf.subarray(0,n));}
 const a=fs.fstatSync(fd);if(total!==s.size||a.size!==s.size||a.mtimeMs!==s.mtimeMs)return {status:'changed-during-read'};return {status:'observed',bytes:total,sha256:hash.digest('hex')};}finally{fs.closeSync(fd)}
}
function hashRel(root,rel,limit){try{return fileHash(safePath(root,rel),limit)}catch{return {status:'unreadable-or-linked'}}}
function jsonRel(root,rel,limit=8*1024*1024){try{const f=safePath(root,rel),s=stat(f);if(!s?.isFile()||s.size>limit)return null;return JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));}catch{return null}}
function git(root,args,{limit=16*1024*1024}={}){
 const r=spawnSync('git',['--no-optional-locks','-C',root,...args],{encoding:'buffer',maxBuffer:limit,timeout:60000,windowsHide:true,env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_NOSYSTEM:'1'}});
 return !r.error&&r.status===0?r.stdout:null;
}
function dirs(p){try{return fs.readdirSync(p,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))}catch{return null}}
function safeList(root,rel){try{const p=safePath(root,rel);return {p,items:dirs(p)}}catch{return {p:null,items:null}}}
function noticeFiles(root,rel){const {items}=safeList(root,rel);return (items??[]).filter(d=>d.isFile()&&/^(license|licence|copying|notice|copyright)(?:[._ -].*)?$/i.test(d.name)&&!noNames.test(d.name)).slice(0,30).map(d=>({file:d.name,...hashRel(root,rel+'/'+d.name,4*1024*1024)}))}
function npmInventory(root,rel){
 const {items}=safeList(root,rel);if(!items)return {root:rel,status:'absent-or-unreadable',packages:[]};
 const packages=[],seen=new Set();let limited=false,links=0;
 function pkg(p,depth){
  if(seen.has(p)||depth>12)return;if(packages.length>=MAX_ITEMS){limited=true;return}seen.add(p);
  const data=jsonRel(root,p+'/package.json',2*1024*1024);
  if(!data)return;
  const name=metaValue(data.name),version=metaValue(data.version),license=metaValue(typeof data.license==='string'?data.license:data.license?.type);
  const dependencies=Object.keys({...data.dependencies,...data.optionalDependencies,...data.peerDependencies}).map(k=>metaValue(k)).filter(Boolean).slice(0,500);
  packages.push({name,version,declared_license:license,dependency_names:dependencies,package_manifest:hashRel(root,p+'/package.json',2*1024*1024),notices:noticeFiles(root,p),location:metaValue(p,240)??'redacted-location',status:'metadata-only'});
  folders(p+'/node_modules',depth+1);
 }
 function folders(p,depth){if(depth>12){limited=true;return}const {items}=safeList(root,p);if(!items)return;
  for(const d of items){if(limited)break;if(d.isSymbolicLink()){links++;continue}if(!d.isDirectory())continue;
   if(d.name==='.pnpm'){const x=safeList(root,p+'/.pnpm');for(const store of x.items??[]){if(store.isDirectory()&&!store.isSymbolicLink()&&store.name!=='node_modules')folders(p+'/.pnpm/'+store.name+'/node_modules',depth+1);if(limited)break;}continue}
   if(d.name.startsWith('@')){for(const sub of safeList(root,p+'/'+d.name).items??[]){if(sub.isSymbolicLink()){links++;continue}if(sub.isDirectory())pkg(p+'/'+d.name+'/'+sub.name,depth);}continue}
   if(!d.name.startsWith('.'))pkg(p+'/'+d.name,depth);
  }
 }
 folders(rel,0);
 return {root:rel,status:limited?'partial-limit':'observed-physical-package-metadata',ignored_links:links,packages};
}
function pyInventory(root,rel){
 const candidates=[rel+'/Lib/site-packages'];for(const d of safeList(root,rel+'/lib').items??[])if(d.isDirectory()&&/^python\d+\.\d+$/.test(d.name))candidates.push(rel+'/lib/'+d.name+'/site-packages');
 const packages=[];let found=false,limited=false;
 for(const p of candidates){const {items}=safeList(root,p);if(!items)continue;found=true;for(const d of items){if(packages.length>=MAX_ITEMS){limited=true;break}if(!d.isDirectory()||!d.name.endsWith('.dist-info'))continue;
  const base=p+'/'+d.name,file=base+'/METADATA',h=hashRel(root,file,4*1024*1024);if(h.status!=='observed')continue;
  let src='';try{src=fs.readFileSync(safePath(root,file),'utf8').split(/\r?\n\r?\n/,1)[0]}catch{continue}
  const value=k=>metaValue(src.match(new RegExp('^'+k+': (.+)$','m'))?.[1]?.trim());
  const n=[...noticeFiles(root,base),...noticeFiles(root,base+'/licenses')];
  packages.push({name:value('Name'),version:value('Version'),declared_license:value('License-Expression')??value('License'),metadata:h,notices:n,status:'metadata-only'});
 }}
 return {root:rel,status:limited?'partial-limit':found?'observed-dist-info':'absent-or-unreadable',packages};
}
// Names may contain private or user-related data; do not export names in media/dataset walks.
function mediaInventory(root,kind,rel){
 const {p,items}=safeList(root,rel);
 if(!items)return {kind,root:rel,status:'absent-or-unreadable',files:[],skipped:0};
 const files=[];let bytes=0,skipped=0,visited=0,limited=false;
 function walk(dir,children,depth){
  if(depth>12){limited=true;return}
  for(const d of children){if(++visited>MAX_ITEMS||bytes>=MAX_BYTES){limited=true;return}
   if(d.isSymbolicLink()||noNames.test(d.name)||d.name==='node_modules'||d.name==='venv'||d.name==='python-env'){skipped++;continue}
   const f=path.join(dir,d.name);if(d.isDirectory()){
    // Only root-level public/approved caches are walked, never learner state or generated sphere history.
    if(kind==='sphere-artwork-metadata'){skipped++;continue}
    const ds=dirs(f);if(ds)walk(f,ds,depth+1);else skipped++;
   }else if(d.isFile()&&ext.test(d.name)){
    let h;try{h=fileHash(f,Math.min(MAX_FILE,MAX_BYTES-bytes))}catch{h={status:'unreadable'};}
    if(h.status==='observed')bytes+=h.bytes;else skipped++;
    files.push({relative_id_sha256:sha(slash(path.relative(p,f))),extension:path.extname(d.name).toLowerCase(),...h});
   }
  }
 }
 walk(p,items,0);return {kind,root:rel,status:limited?'partial-limit':'observed-selected-extensions',files,skipped,hashed_bytes:bytes};
}
function artist(root){
 const reg=jsonRel(root,projectPaths[4]);if(!reg||!Array.isArray(reg.environments))return {status:'unavailable',entries:[]};
 const catalog=jsonRel(root,projectPaths[5]);const pinnedRel='.myway-patch-backups/cinematic-foundation-v1/historical.git';let pinned=null,repo=null;
 try{repo=safePath(root,pinnedRel);if(reg.historical_commit&&/^[a-f0-9]{40}$/.test(reg.historical_commit)){const b=git(repo,['rev-parse',reg.historical_commit+'^{commit}']);if(b?.toString().trim()===reg.historical_commit)pinned=reg.historical_commit;}}catch{}
 const entries=reg.environments.slice(0,100).map(e=>{
  const guide=e.historical_guide;let observed=null;
  if(pinned&&guide&&/^[a-f0-9]{40}$/.test(guide.oid)&&Number.isInteger(guide.size)&&guide.size>=0&&guide.size<=2*1024*1024){
   const blob=git(repo,['cat-file','blob',guide.oid],{limit:3*1024*1024});
   if(blob){const actual=sha(blob);observed={sha256:actual,bytes:blob.length,expected_sha256:guide.sha256??null,match:blob.length===guide.size&&(!guide.sha256||actual===guide.sha256)};}
  }
  return {slug:metaValue(e.slug),policy:Object.fromEntries(Object.entries(e.policy??{}).filter(([k,v])=>metaValue(k)&&metaValue(v))),historical_guide:observed??{status:'not-observed'}};
 });
 const license=pinned?git(repo,['show',pinned+':LICENSE'],{limit:1024*1024}):null;
 const bundles=(reg.historical_bundles??[]).slice(0,100).filter(x=>typeof x.path==='string'&&/^production-mediums-[\w.-]+\.json$/.test(x.path)).map(x=>{const observed=hashRel(root,'scripts/sandbox/creative-studio/'+x.path,64*1024*1024);return {file:x.path,expected:x.sha256,observed,exact_match:observed.sha256===x.sha256};});
 return {status:'policy-observation-not-approval',historical_commit:pinned,expected_commit:reg.historical_commit,license:license?{sha256:sha(license),expected:reg.historical_license_sha256,match:sha(license)===reg.historical_license_sha256}:{status:'not-observed'},catalog_entries:catalog?.styles?.length??null,bundles,entries};
}
function legacyAssets(root){
 const library='sandbox/probe-lab/assets/library';
 const registries=[['assets','registry.json'],['hdris','hdri/registry.json'],['materials','materials/registry.json']].map(([key,rel])=>{
  const record=jsonRel(root,library+'/'+rel);return {kind:key,local_record_count:Array.isArray(record?.[key])?record[key].length:null,file:hashRel(root,library+'/'+rel),scope:'local mirror only; not cloud inventory'};
 });
 const reviews=safeList(root,library+'/licenses'),states={};let observed=0,unknown=0;
 for(const d of (reviews.items??[]).slice(0,MAX_ITEMS)){
  if(!d.isFile()||!d.name.endsWith('.json')||noNames.test(d.name))continue;
  const r=jsonRel(root,library+'/licenses/'+d.name,1024*1024);const decision=typeof r?.decision==='string'&&['needs_review','approved_public_distribution','private_archive_only','rejected'].includes(r.decision)?r.decision:'unknown';
  if(r)observed++;else unknown++;states[decision]=(states[decision]??0)+1;
 }
 const body=jsonRel(root,library+'/bodyparts3d/full-import-last-run.json');
 return {registries,local_review_files:{status:reviews.items?'local-only':'absent-or-unreadable',observed,unknown,declared_decision_counts:states,partial:!!reviews.items&&reviews.items.length>MAX_ITEMS},bodyparts3d_historical_report:{total:Number.isInteger(body?.total)?body.total:null,available:Number.isInteger(body?.available)?body.available:null,status:'historical-report-not-live-inventory'},cloud:'not queried',approvals_imported:0};
}
function toolsInventory(root,{inspectFfmpeg=false}={}){
 const result={node:{version:process.version},ffmpeg:{status:'not-found-on-path'},browser:[]};
 // Do not execute discovered arbitrary binaries. Hash executable bytes only; version/config is a separate explicitly authorized local check.
 const names=process.platform==='win32'?['ffmpeg.exe']:['ffmpeg'];
 for(const dir of (process.env.PATH??'').split(path.delimiter)){if(!dir||!path.isAbsolute(dir))continue;
  for(const name of names){const f=path.join(dir,name);try{const h=fileHash(f,MAX_FILE);if(h.status==='observed'){result.ffmpeg={status:'binary-hash-only',...h,build_configuration:'manual-offline-version-and-buildconf-review-required'};
    if(inspectFfmpeg){
     // Explicit opt-in only; do not export raw output or full configure paths.
     const x=spawnSync(f,['-version'],{encoding:'utf8',timeout:10000,maxBuffer:256*1024,windowsHide:true,env:{PATH:process.env.PATH??'',SystemRoot:process.env.SystemRoot??'',WINDIR:process.env.WINDIR??''}});
     if(!x.error&&x.status===0){const raw=x.stdout??'',version=raw.match(/^ffmpeg version ([^\s]+)/m)?.[1],flags=[...new Set(raw.match(/--(?:enable|disable)-[a-z0-9-]+/gi)??[])].slice(0,200);
      result.ffmpeg={...result.ffmpeg,status:'binary-hash-and-version-observed',version:metaValue(version),build_configuration:{enable_disable_flags:flags,raw_output_not_exported:true}};}
     else result.ffmpeg.build_configuration='local-command-unavailable';
    }
    break}}catch{}}
  if(result.ffmpeg.status==='binary-hash-only')break;
 }
 for(const rel of ['.myway-patch-backups/r62b4-browser-runtime/browsers','.myway-patch-backups/creative-studio-tools/python-env/Lib/site-packages/imageio_ffmpeg/binaries']){
  const observed=safeList(root,rel);result.browser.push({root:rel,status:observed.items?'directory-observed':'absent-or-unreadable'});
  // Browser binary names are generic, not user data; inspect only known binary names from standard layout.
  const q=safeList(root,rel);
  for(const d of q.items??[]){if(d.isDirectory()&&!d.isSymbolicLink()&&/^chromium(?:_headless_shell)?-\d+$/.test(d.name)){for(const suffix of ['chrome-win/chrome.exe','chrome-win64/chrome.exe','chrome-linux/chrome','chrome-headless-shell-win64/chrome-headless-shell.exe','chrome-headless-shell-linux64/chrome-headless-shell']){const h=hashRel(root,rel+'/'+d.name+'/'+suffix);if(h.status==='observed')result.browser.push({build:d.name,binary:suffix,...h});}}
   if(d.isFile()&&/^ffmpeg[-\w.]+$/.test(d.name))result.browser.push({tool:'imageio-ffmpeg',...hashRel(root,rel+'/'+d.name)});
  }
 }
 return result;
}
function sourceInfo(root){
 const branch=git(root,['branch','--show-current'])?.toString().trim(),head=git(root,['rev-parse','HEAD'])?.toString().trim(),status=git(root,['status','--porcelain=v1','-z','--untracked-files=all']);
 const tracked=git(root,['ls-files','-z'])?.toString().split('\0').filter(Boolean)??[];
 const routes=tracked.filter(p=>/^app\/(?:api\/)?sandbox\/.+\/(?:route|page)\.(?:ts|tsx|js|jsx)$/.test(p)).map(p=>({path:p,status:'reachability-not-tested',...hashRel(root,p,2*1024*1024)}));
 const index=jsonRel(HERE,'baseline-source-index.json',2*1024*1024);
 let counts={baseline_files:index?.files?.length??0,match:0,exact:0,bom_only:0,different:0,missing:0,unreadable:0};const discrepancies=[];
 for(const row of index?.files??[]){try{
  const f=safePath(root,row.path),s=stat(f);if(!s){counts.missing++;discrepancies.push({path:row.path,status:'missing'});continue}if(!s.isFile()||s.size>16*1024*1024){counts.unreadable++;discrepancies.push({path:row.path,status:'not-regular-or-size-limit'});continue}
  const text=fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');const h=sha(text);if(h===row.sha256){counts.match++;counts.exact++;}else if(text.startsWith('\uFEFF')&&sha(text.slice(1))===row.sha256){counts.match++;counts.bom_only++;}else{counts.different++;discrepancies.push({path:row.path,status:'normalized-hash-difference'});}
 }catch{counts.unreadable++;discrepancies.push({path:row.path,status:'unreadable-or-linked'});}}
 return {branch:metaValue(branch),head:/^[a-f0-9]{40,64}$/.test(head??'')?head:null,working_tree:status?status.length?'changes-present':'clean':'unknown',tracked_count:tracked.length,source_baseline:{...counts,discrepancies},route_candidates:routes,release_reachability:'not-tested'};
}
export function protectedFingerprints(root){
 return PROTECTED.map(rel=>{
  const h=crypto.createHash('sha256');let files=0,bytes=0,partial=false;
  let p;try{p=safePath(root,rel)}catch{return {root:rel,status:'linked-or-unreadable'}}
  if(!stat(p))return {root:rel,status:'absent'};
  function visit(f,relative,depth){
   if(depth>32||files>=100000||bytes>10*1024**3){partial=true;return}const s=stat(f);if(!s||s.isSymbolicLink()){partial=true;return}
   if(s.isDirectory()){const ds=dirs(f);if(!ds){partial=true;return}for(const d of ds)visit(path.join(f,d.name),relative+'/'+d.name,depth+1);return}
   if(!s.isFile()){partial=true;return}
   let x;try{x=fileHash(f,Math.min(2*1024**3,10*1024**3-bytes))}catch{partial=true;return}
   if(x.status!=='observed'){partial=true;return}files++;bytes+=x.bytes;h.update(JSON.stringify([relative,x.bytes,x.sha256])+'\n');
  }
  try{visit(p,'',0)}catch{partial=true}
  return {root:rel,status:partial?'partial':'observed',files,bytes,aggregate_sha256:h.digest('hex')};
 });
}
export function collect(root,{protectedBefore=null,inspectFfmpeg=false}={}){
 root=fs.realpathSync(root);
 const source=sourceInfo(root);
 const report={schema:'myway-local-rights-evidence-v1',created_at:new Date().toISOString(),private_research_only:true,legal_clearance:false,public_release_ready:false,paid_api_calls:0,network_calls:0,
  source,project_files:projectPaths.map(p=>({path:p,...hashRel(root,p,64*1024*1024)})),
  npm:PKG_ROOTS.map(p=>npmInventory(root,p)),python:PY_ROOTS.map(p=>pyInventory(root,p)),runtime_tools:toolsInventory(root,{inspectFfmpeg}),artistic:artist(root),legacy_assets:legacyAssets(root),media:MEDIA.map(([k,p])=>mediaInventory(root,k,p)),
  protected_state:protectedBefore??protectedFingerprints(root),
  unverified:['Cloudflare/R2 and other remote stores (no queries authorized)','global Python and external Hugging Face/model caches','FFmpeg exact build/configuration and codec/distribution obligations (optional --inspect-ffmpeg captures version and enable/disable flags if available)','OS-installed font and voice rights','actual shipped dependency closure and deployment reachability','provider terms and agreements, datasets and independent authorship','existing asset-review records are not converted to approvals','personal journeys, private traces and audio caches not inventoried by name or exported'],
  notes:['File hashes and manifest declarations are evidence only, not license verification or approval.','Missing/linked/oversize entries remain unknown. npm physical store enumeration and Python dist-info are not a complete deployed SBOM.','No raw license text, asset bytes, private traces, credentials, absolute local paths or cloud keys are exported. Some media names are replaced with deterministic path hashes.','No production rights decision changed.']};
 return report;
}
export function writeReport(root,report){
 const base='.myway-patch-backups',outBase=base+'/rights-foundation-r698c66';
 for(const rel of [base,outBase]){const p=safePath(root,rel),s=stat(p);if(!s)fs.mkdirSync(p,{mode:0o700});else if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unsafe report directory');}
 const dir=outBase+'/evidence-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8);
 const out=safePath(root,dir);fs.mkdirSync(out,{mode:0o700});
 const write=(name,data)=>fs.writeFileSync(path.join(out,name),data,{flag:'wx',mode:0o600});
 const rows=[['category','name','version','declared_license','status','sha256']];
 const cell=x=>{let s=String(x??'').replace(/[\t\r\n]/g,' ');return /^[=+\-@]/.test(s)?"'"+s:s};
 for(const npm of report.npm)for(const p of npm.packages)rows.push(['npm',p.name,p.version,p.declared_license,p.status,p.package_manifest.sha256]);
 for(const py of report.python)for(const p of py.packages)rows.push(['python',p.name,p.version,p.declared_license,p.status,p.metadata.sha256]);
 for(const p of report.project_files)rows.push(['source',p.path,'','',p.status,p.sha256]);
 for(const r of report.artistic.entries)rows.push(['historical-guide',r.slug,'','',r.historical_guide.sha256?'observed-evidence':'not-observed',r.historical_guide.sha256]);
 write('Rights-Evidence.json',JSON.stringify(report,null,2)+'\n');write('Dependency-and-Source-Evidence.tsv',rows.map(r=>r.map(cell).join('\t')).join('\n')+'\n');
 const summary=['# MyWay R698c.6.6 local rights evidence','', 'Private evidence only. Not legal clearance. Public release remains blocked.','', 'Git HEAD: '+(report.source.head??'unknown'),'Branch: '+(report.source.branch??'unknown'),'Baseline source matches: '+report.source.source_baseline.match+' / '+report.source.source_baseline.baseline_files+' (exact '+report.source.source_baseline.exact+', BOM-only '+report.source.source_baseline.bom_only+')','Artistic policy entries: '+report.artistic.entries.length,'Historical guide evidence observed: '+report.artistic.entries.filter(x=>x.historical_guide.sha256).length,'Legacy local review files observed: '+report.legacy_assets.local_review_files.observed,'NPM package metadata records: '+report.npm.reduce((n,x)=>n+x.packages.length,0),'Python package metadata records: '+report.python.reduce((n,x)=>n+x.packages.length,0),'Sandbox route/page candidates: '+report.source.route_candidates.length,'Selected local media hashes: '+report.media.reduce((n,x)=>n+x.files.filter(f=>f.status==='observed').length,0),'','## Review checklist',...report.unverified.map(x=>'- [ ] '+x),'','## Limits',...report.notes.map(x=>'- '+x),'','Paid API calls: 0; estimated provider cost: $0.00; no cloud access.'];
 write('Rights-Evidence-Summary.md',summary.join('\n')+'\n');return dir;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fs.realpathSync(path.resolve(HERE,'../../..'));
 if(process.argv.length>3||(process.argv.length===3&&process.argv[2]!=='--inspect-ffmpeg'))throw Error('Usage: node scripts/sandbox/rights-foundation/local-evidence.mjs [--inspect-ffmpeg]');
 const r=collect(root,{inspectFfmpeg:process.argv.includes('--inspect-ffmpeg')}),dir=writeReport(root,r);
 console.log('Evidence saved privately: '+dir);console.log('Paid API calls: 0 | Estimated provider cost: $0.00');
}
