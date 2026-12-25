// Reviewed artistic packages. No upstream execution, provider, or access to learner state.
import {direction} from './myway-direction.mjs';
import path from 'node:path';
import {loadProductionLibrary} from './production-library.mjs';
import {SIGNAL_DESK_SLUG,SIGNAL_DESK_NAME,isSignalDeskPackage} from './signal-desk.mjs';
import {rightsDecision} from './artistic-rights.mjs';
import {environment,receiptFor,readLocal,digest,sourceFor} from './production-environments.mjs';
import {filmArtifact} from './film-agent-render.mjs';
import {productionSeparationGuide} from './artistic-source-separation.mjs';
const brief=(s,n)=>String(s??'').slice(0,n);
export function functionIndex(src){
 const matches=[];const re=/(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+([\w$]+)\s*\(([^\n]{0,180}?)\)|(?:^|\n)\s*(?:export\s+)?class\s+([\w$]+)|(?:^|\n)\s*(?:export\s+)?(?:const|let)\s+([\w$]+)\s*=\s*(?:\([^\n]{0,120}\)\s*=>|[\w$]+\s*=>)/g;
 for(const m of src.matchAll(re)){if(matches.length>=40)break;matches.push(m[1]?m[1]+'('+m[2]+')':m[3]?'class '+m[3]:m[4]);}return matches;
}
export function moduleExports(src){const m=/__(?:mywayReviewedModules|M)\.([\w$]+)\s*=\{([\s\S]{1,16000}?)\};\s*\}\)\(\);/.exec(src);if(!m)return null;const body=m[2];const names=body.includes('get ')?[...body.matchAll(/\bget\s+([\w$]+)\s*\(/g)].map(x=>x[1]):body.split(',').map(x=>x.trim()).filter(x=>/^[\w$]+$/.test(x));return names.length?{namespace:'window.productionMedium.'+m[1],members:names.slice(0,80)}:null;}
export function fileVersion(name,src){return {name,length:src.length,sha256:digest(src),symbols:functionIndex(src).slice(0,16),exports:moduleExports(src)};}
export function createProductionAccess({root,renderer,loader=loadProductionLibrary,resolve=environment,screen=filmArtifact}={}){
 const {data,lib}=loader(),dir=path.join(root,'.myway-patch-backups','artistic-production-v1');const rows=new Map(),identity=JSON.stringify(renderer.identity);
 for(const s of data.styles){const original=s.slug===SIGNAL_DESK_SLUG,rights=rightsDecision(s.slug,original?'local_original_engine_research':'local_historical_engine_research',{privateResearch:true});const candidate=rights.allowed?resolve(s.slug,lib):null;const b=original&&!isSignalDeskPackage(candidate)?null:candidate;let receipt=b&&receiptFor(dir,s.slug,b);if(receipt?.renderer_identity!==identity)receipt=null;
 const available=rights.allowed&&!!b&&!!renderer.available&&!!renderer.identity;rows.set(s.slug,{s,b,receipt,available});}
 const catalog=()=>[...rows.values()].map(({s,b,receipt,available})=>({slug:s.slug,name:s.slug===SIGNAL_DESK_SLUG?SIGNAL_DESK_NAME:s.name,category:s.category,uses:s.slug===SIGNAL_DESK_SLUG?['interactive instruments','causal diagrams','animated processes','screen-based explanation']:s.uses,origin:s.slug===SIGNAL_DESK_SLUG?'myway-original':'historical-reviewed',capability:brief((available&&direction(s.slug)?.cue)||b?.description,220),state:!available?'unavailable':receipt?'qualified':b.demonstrated?'demonstrated / preflight required':'prepared / preflight required'}));
 function select(slug){const r=rows.get(slug);if(!r?.available)throw Error('No reviewed environment for this style');const {s,b,receipt}=r;if(!b.order.includes('original-film.js'))throw Error('Starter has no editable film entry');screen(sourceFor(b),b.duration);const engineNames=b.order.filter(n=>n.endsWith('.js')&&n!=='original-film.js');
 const stage=b.order.filter(n=>n.endsWith('.html'));const guide=direction(slug)?.guide??(slug===SIGNAL_DESK_SLUG?b.guide:productionSeparationGuide(slug,lib.files?.[`styles/${slug}/STYLE.md`]?.text??''));
 let image=null,reference=null;
 if(receipt){image=readLocal(dir,slug+'-'+receipt.sheet_sha256+'.jpg',700000);if(!image||digest(image)!==receipt.sheet_sha256)throw Error('Qualification sheet changed');reference={kind:'locally qualified calibration',times:receipt.render.times,sha256:receipt.sheet_sha256};}
 // No historical landscape/poster overrides: only the exact current package receipt or fresh renderer preflight supplies a production reference.
 return {slug,name:slug===SIGNAL_DESK_SLUG?SIGNAL_DESK_NAME:s.name,b,engineNames,stage,receipt,reference,image,guide:brief(guide,2800),fullGuide:guide,api:engineNames.map(n=>({name:n,symbols:functionIndex(b.files[n]),exports:moduleExports(b.files[n])})),starter:b.files['original-film.js'],stageCode:stage.map(n=>({name:n,html:brief(b.files[n],1000)}))};}
 return {catalog,select,lib,commit:lib.commit};
}
// Exact, in-run caching only; neither persistent receipts nor cached render reports waive final review.
export function createRenderReuse(render){const cache=new Map();let hits=0,misses=0;return {async run(src,duration,times){const key=digest(JSON.stringify([src,duration,times]));if(cache.has(key)){hits++;return {...cache.get(key),reused:true};}misses++;const value=await render(src,duration,times);if(value.report?.passed){if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(key,value);}return {...value,reused:false};},stats:()=>({render_cache_hits:hits,actual_renders:misses})};}
export function requireEngineOrder(files,engines){let prev=-1;for(const n of engines){const i=files.indexOf(n);if(i<=prev)throw Error('Include reviewed engine files in their starter order before original-film.js: '+n);prev=i;}if(files.indexOf('original-film.js')<=prev)throw Error('Include original-film.js after the reviewed engines');}
