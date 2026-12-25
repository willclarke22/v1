// Registry adapter. Registration requires explicit operator action and adds observations ONLY.
// Each artifact is immutable; repeated registration of an identical version is resumable/idempotent.
import {verifyRun,hash} from './film-pipeline.mjs';
import {validateRecord} from '../rights-foundation/registry-core.mjs';
import {loadRegistry,registerEvidence} from '../rights-foundation/registry-store.mjs';
const id=(slug,role)=>'original-film/'+slug+'/'+role;
const ref=(r,transformation)=>({asset_id:r.asset_id,sha256:r.sha256,transformation});
export function buildFilmRecords(run){
 const {manifest:m,manifest_sha256:manifestSha,receipt:r,spec}=run;
 const make=({role,sha256,label,identity_kind='content-sha256',parents=[],category='original-film-artifact',detail={}})=>validateRecord({asset_id:category==='original-film-tool'?'original-film-tool/'+role:id(spec.slug,role),sha256,identity_kind,category,label,origin:'original-film-studio-private',provenance:'observed-original-film-production-evidence',status:'observed',lineage_complete:false,parents,evidence:[{kind:'original-film-provenance-manifest',sha256:manifestSha},{kind:'observed-identity',sha256}],claims:{creator:null,rights_holder:null,license_id:null,license_text_sha256:null,attribution:null,ownership_verified:false,license_reviewed:false},decisions:{},priority:'normal',review_reasons:['Original-film production observation; independently review authorship, complete dependency closure and scoped rights.'],details:{scene_slug:spec.slug,scene_kind:spec.kind,...detail}},{importOnly:true});
 const records=[];
 const source=make({role:'source',sha256:m.artifacts['scene-source.txt'].sha256,label:spec.slug+' authored source'}),specRec=make({role:'scene-spec',sha256:m.artifacts['scene-spec.json'].sha256,label:spec.slug+' scene spec'}),worker=make({role:'capture-worker',sha256:m.worker_sha256,label:'Original film capture worker',category:'original-film-tool'});
 records.push(source,specRec,worker);
 const tools=r.runtime.map((x,i)=>make({role:'runtime-'+String(x.kind).toLowerCase(),sha256:x.sha256,identity_kind:x.identity_kind,label:'Original film '+x.kind+' observation',category:'original-film-tool',detail:{runtime_kind:x.kind,identity_limit:x.identity_kind==='metadata-sha256'?'metadata-only':'executable-only'}}));
 records.push(...tools);
 const ancestry=[ref(source,'authored scene'),ref(specRec,'timeline contract'),ref(worker,'offline capture worker'),...tools.map(x=>ref(x,'local tool observation'))];
 const video=make({role:'video',sha256:m.artifacts['film.mp4'].sha256,label:spec.slug+' silent MP4',parents:ancestry});
 const frame=make({role:'decoded-hero',sha256:m.artifacts['poster-frame.png'].sha256,label:spec.slug+' decoded hero frame',parents:[ref(video,'decoded exact frame'),...tools.filter(x=>x.asset_id.endsWith('/runtime-ffmpeg')).map(x=>ref(x,'decoder'))]});
 const poster=make({role:'poster',sha256:m.artifacts['poster.jpg'].sha256,label:spec.slug+' HD poster',parents:[ref(frame,'JPEG derivation')]});
 const thumb=make({role:'thumbnail',sha256:m.artifacts['thumbnail.jpg'].sha256,label:spec.slug+' thumbnail',parents:[ref(frame,'resized JPEG derivation')]});
 const sheet=make({role:'motion-review',sha256:m.artifacts['motion-review.jpg'].sha256,label:spec.slug+' sampled motion review',parents:ancestry});
 const proof=make({role:'technical-receipt',sha256:m.artifacts['technical-receipt.json'].sha256,label:spec.slug+' technical receipt',parents:[ref(video,'encoded output inspected'),ref(frame,'decoded frame inspected'),ref(sheet,'sample statistics')]});
 records.push(video,frame,poster,thumb,sheet,proof);
 records.push(make({role:'provenance-manifest',sha256:manifestSha,label:spec.slug+' provenance manifest',parents:records.map(x=>ref(x,'manifest evidence closure'))}));
 return records;
}
export function registerFilm(root,id,reviewer){
 const run=verifyRun(root,id),records=buildFilmRecords(run),state=loadRegistry(root);let added=0,existing=0;
 const map=new Map(state.records.map(x=>[x.asset_id+'@'+x.sha256,x]));
 for(const r of records){const key=r.asset_id+'@'+r.sha256,prior=map.get(key);if(prior){if(prior.identity_kind!==r.identity_kind||prior.category!==r.category)throw Error('Existing registry record identity conflict');existing++;continue}
  registerEvidence(root,r,reviewer,'Explicit original-film evidence registration; no approval.');map.set(key,r);added++;
 }
 return {run_id:id,added,existing,records:records.length,scope_approvals_created:0,manifest_sha256:run.manifest_sha256};
}
