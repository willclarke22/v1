// Staged prototype only. Not imported by live production code and cannot approve an asset.
export const scopes=Object.freeze(['private_research','reference_display','model_input','modify','local_generation','commercial_generation','public_preview_stream','raw_browser_asset','public_download_export','commercial_distribution','shared_reuse','training']);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0&&x.length<=256;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const key=r=>r.asset_id+'@'+r.sha256;
export function checkScope(registry,request,{now=new Date()}={}){
 const deny=reason=>({allowed:false,reason,prototype_only:true});
 try{
 if(!Array.isArray(registry)||registry.length>10000||!object(request)||!nonempty(request.asset_id)||!hex(request.sha256)||!scopes.includes(request.scope)||!nonempty(request.territory)||!nonempty(request.purpose)||!Number.isFinite(+now))return deny('invalid-request');
 const map=new Map();
 for(const r of registry){
  if(!object(r)||!nonempty(r.asset_id)||!hex(r.sha256)||!Array.isArray(r.parents)||r.parents.length>100||map.has(key(r)))return deny('invalid-registry');
  map.set(key(r),r);
 }
 const active=new Set(),done=new Set();
 function visit(id,sha,depth=0){
  if(depth>64||!nonempty(id)||!hex(sha))return 'invalid-lineage';
  const k=id+'@'+sha;
  if(active.has(k))return 'lineage-cycle';
  if(done.has(k))return null;
  const r=map.get(k);
  if(!r)return 'missing-version';
  if(r.status!=='reviewed')return 'record-not-reviewed';
  if(!nonempty(r.provenance)||!nonempty(r.origin)||!nonempty(r.license_id)||!hex(r.license_evidence_sha256))return 'missing-provenance';
  const d=object(r.decisions)&&Object.hasOwn(r.decisions,request.scope)?r.decisions[request.scope]:null;
  const reviewed=Date.parse(d?.reviewed_at),expiry=Date.parse(d?.expires_at);
  if(!object(d)||d.status!=='approved'||!nonempty(d.reviewer)||!nonempty(d.basis)||!hex(d.evidence_sha256)||!Number.isFinite(reviewed)||reviewed>+now||!Number.isFinite(expiry)||expiry<=+now||expiry<=reviewed)return 'scope-not-approved';
  if(!Array.isArray(d.territories)||!d.territories.includes(request.territory)||!Array.isArray(d.purposes)||!d.purposes.includes(request.purpose))return 'scope-context-mismatch';
  active.add(k);
  for(const p of r.parents){if(!object(p)||!nonempty(p.transformation))return 'invalid-lineage';const bad=visit(p.asset_id,p.sha256,depth+1);if(bad)return bad;}
  active.delete(k);done.add(k);return null;
 }
 const reason=visit(request.asset_id,request.sha256);
 return reason?deny(reason):{allowed:true,reason:'mock-evidence-and-scope-match',prototype_only:true};
 }catch{return deny('invalid-registry');}
}
