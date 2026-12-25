// Read-only adapters. Exact historical source policy and local legacy review observations are NOT new grants.
import fs from 'node:fs';
import path from 'node:path';
import {digest,canonical,object,str,SHA,validateRegistry,validateRecord} from './registry-core.mjs';
import {safePath} from './local-evidence.mjs';
const REPORT_SCHEMA='myway-local-rights-evidence-v1';
export const REPORT_REL='.myway-patch-backups/rights-foundation-r698c66/evidence-2026-12-21T06-03-33-070Z-924b1c17/Rights-Evidence.json';
export const REPORT_SHA='1697e37134020a4423166367d01ee6a3a4b51b72176e1368d74d245ecba45786';
const REG_REL='scripts/sandbox/creative-studio/artistic-rights-registry.json';
const REG_SHA='1eaf891efb97b224ff9413c4251dbe6c3f936fe7c452a48b981da6e41361a968';
const hash=x=>typeof x==='string'&&SHA.test(x);
function read(root,rel,max=4*1024*1024){const f=safePath(root,rel),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error('Unsafe or oversized evidence file');return fs.readFileSync(f)}
function clean(x,max=256){return str(x,max)&&!/(?:https?:\/\/|[A-Za-z]:[\\/]|^[\\/]|\.env|credential|secret|token|private.?key)/i.test(x)?x:null}
const id=(category,identity)=>category+'/'+digest(canonical(identity));
const evidence=(kind,sha256)=>({kind,sha256});
const observed=(x)=>object(x)&&x.status==='observed'&&hash(x.sha256);
function record({category,identity,label,sha256,identity_kind='metadata-sha256',origin,extra=[],reasons=[],priority='normal',details={},parents=[]}){
 return validateRecord({asset_id:id(category,identity),sha256,identity_kind,category,label:clean(label,512)??category,origin:clean(origin,512)??'local-evidence',provenance:'observed-not-cleared',status:'observed',lineage_complete:false,parents,evidence:[evidence('prior-report',REPORT_SHA),...extra],decisions:{},review_reasons:reasons.length?reasons:['Confirm origin, exact version, and scope-specific rights.'],priority,claims:{creator:null,rights_holder:null,license_id:details.declared_license??null,license_text_sha256:null,attribution:null,ownership_verified:false,license_reviewed:false},details},{importOnly:true});
}
function verifiedReport(root){
 const b=read(root,REPORT_REL);if(digest(b)!==REPORT_SHA)throw Error('R698c.6.6 evidence snapshot hash mismatch. Restore the exact successful report; do not force.');
 const d=JSON.parse(b.toString('utf8'));
 if(d.schema!==REPORT_SCHEMA||d.legal_clearance!==false||d.public_release_ready!==false||d.installation?.release!=='R698c.6.6'||d.installation?.base_head!=='97d93c35893c78a736ee166039eca3cd669f9a54'||d.protected_verification?.same_bounded_fingerprint!==true||d.protected_verification.complete_roots!==12)throw Error('Unexpected evidence report context');
 return d;
}
export function currentArtisticRecords(root,report){
 const bytes=read(root,REG_REL),normalized=bytes.toString('utf8').replace(/\r\n/g,'\n');
 if(digest(normalized)!==REG_SHA)throw Error('Existing artistic policy identity mismatch');
 const reg=JSON.parse(normalized),bySlug=new Map(report.artistic.entries.map(e=>[e.slug,e]));
 if(reg.environments.length!==67||bySlug.size!==67||reg.historical_commit!==report.artistic.historical_commit||reg.historical_license_sha256!==report.artistic.license.sha256||!report.artistic.license.match)throw Error('Artistic report/registry mismatch');
 const records=[];
 for(const e of reg.environments){
  const actual=bySlug.get(e.slug);
  if(!actual||canonical(e.policy)!==canonical(actual.policy)||!actual.historical_guide.match||actual.historical_guide.sha256!==e.historical_guide.sha256)throw Error('Historical policy or guide mismatch: '+e.slug);
  const review=Object.values(e.policy).includes('blocked_exclusion')||Object.values(e.policy).includes('quarantined');
  const rowHash=digest(canonical({slug:e.slug,policy:e.policy,source_registry:REG_SHA}));
  records.push(record({category:'artistic-policy',identity:e.slug,label:e.name??e.slug,sha256:rowHash,identity_kind:'policy-record-sha256',origin:'existing-artistic-rights-v1',extra:[evidence('policy-source',REG_SHA)],priority:review?'high':'normal',reasons:['Existing private-policy behavior retained by legacy runtime.','Commercial generation/distribution and public release remain unresolved.',...(review?['Existing exclusion or quarantine requires review.']:[])],details:{slug:e.slug,legacy_policy:e.policy,legacy_policy_is_not_new_grant:true}}));
  records.push(record({category:'historical-guide',identity:e.slug,label:e.slug+' historical guide',sha256:actual.historical_guide.sha256,identity_kind:'content-sha256',origin:'pinned-historical-git',extra:[evidence('observed-historical-guide',actual.historical_guide.sha256),evidence('historical-license-fingerprint',reg.historical_license_sha256)],reasons:['Exact historical guide matched. Confirm specific use and author independently written capability guide.'],details:{slug:e.slug,historical_commit:reg.historical_commit,bytes:actual.historical_guide.bytes}}));
 }
 return records;
}
export function legacyReviewRecords(root,report){
 const rel='sandbox/probe-lab/assets/library/licenses';const records=[];let entries=[];
 try{const p=safePath(root,rel);entries=fs.readdirSync(p,{withFileTypes:true});}catch(e){if(e.code!=='ENOENT')throw e;}
 if(entries.length>30000)throw Error('Legacy review adapter bounded limit exceeded');
 for(const f of entries.sort((a,b)=>a.name.localeCompare(b.name))){
  if(!f.isFile()||!f.name.endsWith('.json')||!clean(f.name))continue;
  try{
   const b=read(root,rel+'/'+f.name,1024*1024),r=JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));
   const valid=r?.schema_version==='myway_asset_license_review_v1'&&str(r.asset_id)&&str(r.review_id)&&str(r.reviewed_at)&&['needs_review','approved_public_distribution','private_archive_only','rejected'].includes(r.decision);
   const version=digest(b);records.push(record({category:'legacy-review',identity:valid?digest(r.asset_id):digest(f.name),label:'Legacy asset review '+version.slice(0,12),sha256:version,identity_kind:'policy-record-sha256',origin:'local-legacy-asset-review',extra:[evidence('legacy-record',version)],priority:'high',reasons:[valid?'Legacy declared decision requires exact content binding and independent scope review.':'Legacy review could not be validated.'],details:{declared_legacy_decision:valid?r.decision:'invalid',binding_to_asset_bytes:'unknown',legacy_policy_is_not_new_grant:true}}));
  }catch{throw Error('Legacy review unreadable or malformed; investigate before import.')}
 }
 return {records,observation:{prior_local_count:report.legacy_assets.local_review_files.observed,current_review_records:records.length,cloud:'not-queried',bodyparts3d_historical_count:report.legacy_assets.bodyparts3d_historical_report.total,local_registry_counts:report.legacy_assets.registries.map(r=>({kind:r.kind,count:r.local_record_count}))}};
}
export function buildRegistry(root,sourceVerification){
 const report=verifiedReport(root),records=currentArtisticRecords(root,report),legacy=legacyReviewRecords(root,report);
 records.push(...legacy.records);
 for(const b of report.artistic.bundles){if(!b.exact_match||!observed(b.observed)||b.expected!==b.observed.sha256)throw Error('Historical bundle report mismatch');records.push(record({category:'historical-bundle',identity:b.file,label:b.file,sha256:b.observed.sha256,identity_kind:'content-sha256',origin:'historical-engine-bundle',extra:[evidence('observed-bundle-file',b.observed.sha256)],reasons:['Exact bundle matched; verify inherited components, notices, and actual release reachability.']}));}
 for(const [category,groups,field] of [['npm-package',report.npm,'package_manifest'],['python-package',report.python,'metadata']]){
  for(const group of groups){for(const p of group.packages){
   const m=p[field];if(!observed(m))throw Error('Package metadata not observed');
   const name=clean(p.name)??'unnamed-package',version=clean(p.version)??'unknown-version',license=clean(p.declared_license),notices=(p.notices??[]).filter(observed).map(n=>evidence('notice-fingerprint',n.sha256));
   const priority=!license||!notices.length||/GPL|MPL|CC-BY|SEE LICENSE/i.test(license??'')||/^(?:gsap|remotion|@remotion\/player|kokoro-onnx|espeakng-loader|sharp)$/i.test(name)?'high':'normal';
   records.push(record({category,identity:[group.root,p.name?name:(p.location??m.sha256)],label:name+' '+version,sha256:m.sha256,identity_kind:'metadata-sha256',origin:group.root,extra:[evidence('package-metadata',m.sha256),...notices],priority,reasons:['Package metadata does not establish exact distributed dependency closure.',...(!license?['License declaration not captured.']:[]),...(!notices.length?['Notice file not captured.']:[]),...(priority==='high'?['Specific terms/notices/conditional obligations need prioritized review.']:[])],details:{name,version,declared_license:license,notice_count:notices.length,dependency_name_hints:(p.dependency_names??[]).map(x=>clean(x)).filter(Boolean),identity_limit:'manifest-or-dist-info-metadata-only'}}));
  }}
 }
 for(const group of report.media)for(const f of group.files){if(!observed(f))continue;records.push(record({category:'local-media',identity:[group.kind,f.relative_id_sha256],label:group.kind+' '+f.extension+' '+f.relative_id_sha256.slice(0,12),sha256:f.sha256,identity_kind:'content-sha256',origin:group.kind,extra:[evidence('observed-media-fingerprint',f.sha256)],priority:/model|dataset|voice/.test(group.kind)?'high':'normal',reasons:['Observed byte hash only; exact origin, ownership, lineage and permitted scopes remain unreviewed.'],details:{kind:group.kind,relative_id_sha256:f.relative_id_sha256,extension:f.extension,bytes:f.bytes}}));}
 for(const f of report.project_files)if(observed(f))records.push(record({category:'project-file',identity:f.path,label:f.path,sha256:f.sha256,identity_kind:'content-sha256',origin:'observed-project-file',extra:[evidence('observed-project-file',f.sha256)],reasons:['Identity observed; review only if reachable/relevant to release.']}));
 for(const f of report.source.route_candidates)if(observed(f))records.push(record({category:'route-candidate',identity:f.path,label:f.path,sha256:f.sha256,identity_kind:'content-sha256',origin:'source-route-candidate',extra:[evidence('observed-route-file',f.sha256)],priority:'high',reasons:['Sandbox route candidate; actual deployment reachability has not been tested.']}));
 for(const [label,x] of [['FFmpeg',report.runtime_tools.ffmpeg],...report.runtime_tools.browser.filter(observed).map(x=>[x.build??x.tool??'Browser binary',x])])if(observed(x))records.push(record({category:'runtime-binary',identity:[label,x.binary??null],label,sha256:x.sha256,identity_kind:'content-sha256',origin:'observed-runtime-binary',extra:[evidence('observed-binary',x.sha256)],priority:'high',reasons:['Exact executable hash only; build configuration, bundled components, notices and actual distribution scope require review.']}));
 const reg={schema:'myway-unified-rights-registry-v1',source:{report_sha256:REPORT_SHA,prior_head:report.source.head,report_created_at:report.created_at,baseline:sourceVerification,artistic_registry_sha256:REG_SHA},public_release_ready:false,private_runtime_unchanged:true,observations:{legacy:legacy.observation,artistic_policy_count:67,prior_evidence_only:true},gaps:[...report.unverified,'No positive approvals imported or created. Existing private runtime is not redirected to this staged registry.','No actual release dependency closure or cloud assets verified.'],records:records.sort((a,b)=>a.asset_id.localeCompare(b.asset_id)||a.sha256.localeCompare(b.sha256))};
 validateRegistry(reg);return reg;
}
