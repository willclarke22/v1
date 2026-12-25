// Local, future-facing rights authority. Imported observations do NOT confer permission.
import crypto from 'node:crypto';
export const scopes=Object.freeze(['private_research','reference_display','model_input','modify','local_generation','commercial_generation','public_preview_stream','raw_browser_asset','public_download_export','commercial_distribution','shared_reuse','training']);
export const SHA=/^[a-f0-9]{64}$/;
export const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
export const canonical=x=>JSON.stringify(sort(x));
function sort(x){if(Array.isArray(x))return x.map(sort);if(x&&typeof x==='object'){const out=Object.create(null);for(const k of Object.keys(x).sort())out[k]=sort(x[k]);return out;}return x}
export const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const str=(x,n=256)=>typeof x==='string'&&x.length>0&&x.length<=n&&!/[\x00-\x1f\x7f]/.test(x);
export const refKey=(id,hash)=>id+'@'+hash;
const safeId=x=>str(x,256)&&/^[a-zA-Z0-9._:/@+-]+$/.test(x)&&!x.includes('..')&&!x.includes('@'); // @ reserved as identity delimiter
const isHash=x=>typeof x==='string'&&SHA.test(x);
export const evidenceKinds=Object.freeze(['content-sha256','metadata-sha256','policy-record-sha256']);
const evidenceRef=x=>object(x)&&isHash(x.sha256)&&str(x.kind,64);
export function validateRecord(r,{importOnly=false}={}){
 if(!object(r)||!safeId(r.asset_id)||!isHash(r.sha256)||!evidenceKinds.includes(r.identity_kind)||!str(r.category,64)||!str(r.label,512)||!str(r.origin,512)||!str(r.provenance,256)||!Array.isArray(r.evidence)||!r.evidence.length||r.evidence.length>100||!r.evidence.every(evidenceRef)||!Array.isArray(r.parents)||r.parents.length>100||typeof r.lineage_complete!=='boolean'||!object(r.decisions)||!Array.isArray(r.review_reasons)||r.review_reasons.length>40||!r.review_reasons.every(x=>str(x,256))||!['observed','reviewed','restricted','suspended','revoked','disputed'].includes(r.status)||!['high','normal'].includes(r.priority))throw Error('Invalid registry record');
 if(r.claims!==undefined){
  if(!object(r.claims)||!['creator','rights_holder','license_id','attribution'].every(k=>r.claims[k]===null||str(r.claims[k],512))||!(r.claims.license_text_sha256===null||isHash(r.claims.license_text_sha256))||typeof r.claims.ownership_verified!=='boolean'||typeof r.claims.license_reviewed!=='boolean'||(importOnly&&(r.claims.ownership_verified||r.claims.license_reviewed)))throw Error('Invalid or unreviewed ownership/license claims');
 }
 const seen=new Set();
 for(const p of r.parents){if(!object(p)||!safeId(p.asset_id)||!isHash(p.sha256)||!str(p.transformation)||seen.has(refKey(p.asset_id,p.sha256)))throw Error('Invalid parent reference');seen.add(refKey(p.asset_id,p.sha256));}
 for(const [scope,d] of Object.entries(r.decisions)){
  if(!scopes.includes(scope)||!object(d)||!['approved','unresolved','restricted','suspended','revoked'].includes(d.status))throw Error('Invalid scope decision');
  if(d.status==='approved'){
   if(importOnly||r.identity_kind!=='content-sha256'||!r.lineage_complete||r.status!=='reviewed'||!str(d.reviewer)||!str(d.basis,512)||!isHash(d.evidence_sha256)||!r.evidence.some(x=>x.sha256===d.evidence_sha256)||!Number.isFinite(Date.parse(d.reviewed_at))||!Number.isFinite(Date.parse(d.expires_at))||Date.parse(d.expires_at)<=Date.parse(d.reviewed_at)||!Array.isArray(d.territories)||!d.territories.length||!d.territories.every(x=>str(x,64))||!Array.isArray(d.purposes)||!d.purposes.length||!d.purposes.every(x=>str(x,128)))throw Error('Unqualified approved decision');
  }
 }
 if(importOnly&&(r.status==='reviewed'||r.lineage_complete||Object.values(r.decisions).some(x=>x.status==='approved')))throw Error('Evidence import cannot adjudicate rights or assert complete lineage');
 return r;
}
export function validateRegistry(reg,{importOnly=true}={}){
 if(!object(reg)||reg.schema!=='myway-unified-rights-registry-v1'||!Array.isArray(reg.records)||reg.records.length>30000||!object(reg.source)||!isHash(reg.source.report_sha256)||!Array.isArray(reg.gaps)||!reg.gaps.every(x=>str(x,512))||reg.public_release_ready!==false)throw Error('Invalid registry header');
 const map=new Map();
 for(const r of reg.records){validateRecord(r,{importOnly});const k=refKey(r.asset_id,r.sha256);if(map.has(k))throw Error('Duplicate asset version');map.set(k,r);}
 return map;
}
export function evaluation(records,request,{now=new Date(),restrictions=[]}={}){
 const deny=reason=>({allowed:false,reason,authority:'staged-registry-only'});
 try{
 if(!object(request)||!safeId(request.asset_id)||!isHash(request.sha256)||!scopes.includes(request.scope)||!str(request.territory,64)||!str(request.purpose,128)||!Number.isFinite(+now)||!Array.isArray(records)||records.length>30000||!Array.isArray(restrictions))return deny('invalid-request');
 const map=new Map();for(const r of records){validateRecord(r);const k=refKey(r.asset_id,r.sha256);if(map.has(k))return deny('duplicate-version');map.set(k,r)}
 const restricted=new Map();for(const ev of restrictions){if(!object(ev)||!safeId(ev.asset_id)||!isHash(ev.sha256)||!['suspend','revoke'].includes(ev.action)||!(ev.scope==='*'||scopes.includes(ev.scope)))return deny('invalid-restriction');restricted.set(refKey(ev.asset_id,ev.sha256)+'|'+ev.scope,ev.action);}
 const active=new Set(),completed=new Set();
 function visit(id,hash,depth=0){
  if(depth>64)return 'lineage-depth-limit';
  const k=refKey(id,hash);
  if(active.has(k))return 'lineage-cycle';if(completed.has(k))return null;
  const r=map.get(k);if(!r)return 'missing-version';
  if(restricted.has(k+'|*')||restricted.has(k+'|'+request.scope))return 'version-suspended-or-revoked';
  if(r.identity_kind!=='content-sha256')return 'metadata-is-not-content';
  if(r.status!=='reviewed'||!r.lineage_complete)return 'unreviewed-or-incomplete-lineage';
  const d=Object.hasOwn(r.decisions,request.scope)?r.decisions[request.scope]:null;
  if(d?.status!=='approved'||Date.parse(d.reviewed_at)>+now||Date.parse(d.expires_at)<=+now)return 'scope-not-approved';
  if(!d.territories.includes(request.territory)||!d.purposes.includes(request.purpose))return 'scope-context-mismatch';
  active.add(k);for(const p of r.parents){const result=visit(p.asset_id,p.sha256,depth+1);if(result)return result}
  active.delete(k);completed.add(k);return null;
 }
 const reason=visit(request.asset_id,request.sha256);return reason?deny(reason):{allowed:true,reason:'reviewed-exact-version-and-lineage',authority:'staged-registry-only'};
 }catch{return deny('invalid-registry')}
}
export function restrictionEvent(record,action,scope,reviewer,reason,now=new Date()){
 if(!['suspend','revoke'].includes(action)||!(scope==='*'||scopes.includes(scope))||!str(reviewer,128)||!str(reason,512)||!Number.isFinite(+now))throw Error('Invalid restriction action');
 validateRecord(record);
 return {action,asset_id:record.asset_id,sha256:record.sha256,scope,reviewer,reason,at:now.toISOString()};
}
export function queue(records,restrictions=[]){
 const q=records.map(r=>({asset_id:r.asset_id,sha256:r.sha256,category:r.category,label:r.label,priority:r.priority,reasons:r.review_reasons,restriction_events:restrictions.filter(e=>e.asset_id===r.asset_id&&e.sha256===r.sha256).map(e=>({action:e.action,scope:e.scope})),decision_state:'review-required'}));
 return q.sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high')||a.category.localeCompare(b.category)||a.asset_id.localeCompare(b.asset_id)||a.sha256.localeCompare(b.sha256));
}
