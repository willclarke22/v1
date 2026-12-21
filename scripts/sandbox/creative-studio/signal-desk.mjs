// Independent original recipe; historical slug is retained only as a stable inventory key.
import {separatedReuseAllowed} from './artistic-source-separation.mjs';
import fs from 'node:fs';import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const SIGNAL_DESK_SLUG='living-screencast',SIGNAL_DESK_NAME='Signal Desk (MyWay)',SIGNAL_DESK_IDENTITY='89959da643298a13a609f8c2875a35a6d12f1fa2df07fa7dff8c1c647842b416';
const stage="<canvas id=\"stage\" width=\"960\" height=\"540\" style=\"display:block;width:100%;height:100vh\"></canvas>",version='myway:signal-desk-v1',provenance={"kind":"myway-original","original_version":"myway:signal-desk-v1","commit":"myway:signal-desk-v1","files":[{"path":"scripts/sandbox/creative-studio/signal-desk-engine.js","sha256":"898e01fe608b8c7ede5158a6d4bd21ed558bae34f1a3cdbf88f11a54616c05ba"},{"path":"scripts/sandbox/creative-studio/signal-desk-calibration.js","sha256":"d883a5ef26b6307147128f1ba4d8756aa59983051b213db8d84e72a61d861cbc"},{"path":"scripts/sandbox/creative-studio/signal-desk-guide.md","sha256":"8ae811a9cb7b28c66fc4c1c79cfcf24d8e88618bfba0cd6725a227dc607b2299"},{"path":"stage.html (authored inline)","sha256":"508d76bf9ca314576cc679972a48126e1de4274739a55b18f0db839623d4b740"}],"reference":"MyWay original procedural engine, guide and calibration; no upstream screencast source, graphics, voices, fonts or external media. System fonts only.","asset_dependencies":[]};
const order=['stage.html','signal-desk-engine.js','original-film.js'];
const source=(name,hash)=>{const s=fs.readFileSync(new URL('./'+name,import.meta.url),'utf8').replace(/\r\n/g,'\n');if(sha(s)!==hash)throw Error('Original Signal Desk file identity mismatch: '+name);return s;};
export function signalDeskRecipe(){
 const engine=source('signal-desk-engine.js',provenance.files[0].sha256),film=source('signal-desk-calibration.js',provenance.files[1].sha256),guide=source('signal-desk-guide.md',provenance.files[2].sha256);
 if(sha(stage)!==provenance.files[3].sha256)throw Error('Signal Desk stage identity mismatch');
 return {description:'Original cinematic instrument desk: camera focus, animated traces, causal diagrams, input controls, gauges and direct manipulation. No historical screencast code.',duration:2.5,demonstrated:false,build:()=>({files:{'stage.html':stage,'signal-desk-engine.js':engine,'original-film.js':film},order:[...order],guide,provenance:structuredClone(provenance)})};
}
export function isSignalDeskPackage(b){
 if(!b||b.identity!==SIGNAL_DESK_IDENTITY||b.provenance?.kind!=='myway-original'||b.provenance?.original_version!==version||JSON.stringify(b.provenance)!==JSON.stringify(provenance)||JSON.stringify(b.order)!==JSON.stringify(order))return false;
 try{const r=signalDeskRecipe().build();return Object.keys(b.files).length===3&&order.every(n=>b.files[n]===r.files[n])&&b.guide===r.guide;}catch{return false;}
}
export function isSignalDeskEnvironment(e){
 return e?.slug===SIGNAL_DESK_SLUG&&e.identity===SIGNAL_DESK_IDENTITY&&e.provenance?.kind==='myway-original'&&e.provenance?.original_version===version&&JSON.stringify(e.provenance)===JSON.stringify(provenance)&&JSON.stringify(e.engine_files)===JSON.stringify(['signal-desk-engine.js']);
}
export function sourceReuseAllowed(m){
 const e=m?.artistic_environment??m?.production?.environment;
 if(e?.slug!==SIGNAL_DESK_SLUG)return separatedReuseAllowed(e);if(!isSignalDeskEnvironment(e))return false;return !m.source_files||m.source_files.some(f=>f.name==='signal-desk-engine.js'&&f.sha256===provenance.files[0].sha256);
}
export function verifySignalDeskRegistration(entry){
 const r=signalDeskRecipe().build();
 return entry?.replacement?.identity===SIGNAL_DESK_IDENTITY&&entry.replacement.name===SIGNAL_DESK_NAME&&JSON.stringify(entry.replacement.provenance)===JSON.stringify(provenance)&&entry.replacement.original_guide_sha256===sha(r.guide)&&entry.policy.local_historical_engine_research==='quarantined';
}
