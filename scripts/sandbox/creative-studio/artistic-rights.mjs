// Version-bound research policy. Technical qualification is not legal clearance.
import {verifySignalDeskRegistration} from './signal-desk.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const digest=b=>createHash('sha256').update(b).digest('hex');
const EXPECTED='1eaf891efb97b224ff9413c4251dbe6c3f936fe7c452a48b981da6e41361a968';
const uses=['published_link','local_historical_engine_research','local_original_engine_research','local_calibration_review','original_poster_display','original_poster_model_input','demo_streaming','demo_rehosting','commercial_generation','commercial_distribution','public_release'];
let cache;
export function artisticRightsRegistry(){
 if(cache)return cache;
 const raw=fs.readFileSync(new URL('./artistic-rights-registry.json',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 if(digest(raw)!==EXPECTED)throw Error('Artistic rights registry integrity failed');
 const registry=JSON.parse(raw),cat=fs.readFileSync(new URL('./production-library.json',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 if(registry.schema!=='myway-artistic-rights-v1'||digest(cat)!==registry.historical_catalog_sha256)throw Error('Rights registry catalog mismatch');
 const source=JSON.parse(cat),map=new Map();
 if(source.commit!==registry.historical_commit||source.license_sha256!==registry.historical_license_sha256||source.styles.length!==67||registry.environments.length!==67)throw Error('Rights registry historical identity mismatch');
 for(const entry of registry.environments){const row=source.styles.find(s=>s.slug===entry.slug);if(!row||map.has(entry.slug)||entry.historical_commit!==source.commit||entry.historical_license_sha256!==source.license_sha256||uses.some(u=>!Object.hasOwn(entry.policy,u)))throw Error('Rights entry mismatch');for(const data of [entry.historical_poster,entry.historical_guide,entry.historical_credits]){const orig=row.files.find(f=>f.path===data.path);if(!orig||orig.oid!==data.oid||(orig.sha256??null)!==data.sha256||orig.size!==data.size)throw Error('Rights asset identity mismatch');}if(entry.slug==='living-screencast'&&!verifySignalDeskRegistration(entry))throw Error('Original Signal Desk registration mismatch');map.set(entry.slug,Object.freeze({...entry,policy:Object.freeze(entry.policy)}));}
 return cache={registry:Object.freeze(registry),get:slug=>map.get(slug)??null,rows:()=>[...map.values()]};
}
export function rightsDecision(slug,use,{privateResearch=false}={}){
 if(!uses.includes(use))return {allowed:false,status:'unknown-use'};
 try{const row=artisticRightsRegistry().get(slug);if(!row)return {allowed:false,status:'unknown-style'};const status=row.policy[use];return {allowed:status==='allow'||(privateResearch&&status==='conditional_research_only'&&['local_historical_engine_research','local_original_engine_research','local_calibration_review'].includes(use)||(privateResearch&&use==='original_poster_display'&&status==='conditional_research_only'&&row.poster_visual_review?.status==='local-display-eligible')),status,credit:row.credit};}catch{return {allowed:false,status:'registry-unavailable'};}
}
export function publicArtisticReleaseCheck(){const rows=artisticRightsRegistry().rows();return {ready:rows.every(r=>['commercial_generation','commercial_distribution','public_release'].every(use=>rightsDecision(r.slug,use).allowed)),unresolved:rows.filter(r=>!rightsDecision(r.slug,'public_release').allowed).map(r=>r.slug)};}
export function assertPublicArtisticRelease(){const result=publicArtisticReleaseCheck();if(!result.ready)throw Error('Public artistic release blocked: '+result.unresolved.length+' environments not cleared.');return result;}
