import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {environment,receiptFor,qualificationFile,sourceFor,sampleTimes,digest} from './production-environments.mjs';
import {mediumRecipe} from './production-mediums.mjs';
import {SIGNAL_DESK_IDENTITY,SIGNAL_DESK_NAME,isSignalDeskPackage,isSignalDeskEnvironment,sourceReuseAllowed} from './signal-desk.mjs';
import {artisticRightsRegistry,rightsDecision,publicArtisticReleaseCheck} from './artistic-rights.mjs';
import {createProductionAccess} from './film-production.mjs';
import {filmArtifact} from './film-agent-render.mjs';
import {nativeFrame} from '../learning-intelligence/r681/native-scene.mjs';
import {createRightsCalibrationAccess} from '../learning-intelligence/r681/rights-calibration-previews.mjs';
import {sceneRequest} from './scene-continuation.mjs';
const slug='living-screencast',cat=JSON.parse(fs.readFileSync(new URL('./production-library.json',import.meta.url),'utf8'));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway-signal-')),dir=path.join(root,'.myway-patch-backups','artistic-production-v1');
const lib={commit:cat.commit,license_sha256:cat.license_sha256,files:new Proxy({},{get(){throw Error('Historical source must never be read');}})};
const b=environment(slug,lib);assert(isSignalDeskPackage(b));assert.equal(b.identity,SIGNAL_DESK_IDENTITY);assert.equal(b.provenance.kind,'myway-original');assert(!b.guide.includes('Lemo-Opuscar'));assert(!sourceFor(b).includes('clawd'));assert.deepEqual(b.order,['stage.html','signal-desk-engine.js','original-film.js']);
for(const n of b.order.filter(n=>n.endsWith('.js')))new vm.Script(b.files[n]);
assert.equal(mediumRecipe(slug,lib),null);assert(!isSignalDeskPackage({...b,files:{...b.files,'signal-desk-engine.js':'tampered'}}));
const reg=artisticRightsRegistry().get(slug);assert.equal(reg.replacement.identity,b.identity);assert(!rightsDecision(slug,'local_historical_engine_research',{privateResearch:true}).allowed);assert(rightsDecision(slug,'local_original_engine_research',{privateResearch:true}).allowed);assert(!publicArtisticReleaseCheck().ready);
const e={slug,identity:b.identity,provenance:b.provenance,engine_files:['signal-desk-engine.js']};assert(isSignalDeskEnvironment(e));assert(sourceReuseAllowed({artistic_environment:e}));assert(!sourceReuseAllowed({artistic_environment:{...e,identity:'old'}}));assert(!sourceReuseAllowed({production:{environment:{slug}}}));assert(sourceReuseAllowed({artistic_environment:{slug:'watercolor'}}));
const context={topic_id:'topic',turn_id:'t0002'},parent={schema:'myway-artistic-experience-v1',runtime:'interactive-cinematic-v1',project_id:'film-'+'a'.repeat(32),artifact_sha256:'a'.repeat(64),learning_topic_id:'topic',learning_turn_id:'t0001',artistic_environment:e,source_files:b.order.map(n=>({name:n,sha256:digest(b.files[n])})),timeline:{title:'Signal',files:b.order}};
assert.equal(sceneRequest(parent,context).environment.identity,b.identity);assert(!sourceReuseAllowed({...parent,source_files:[{name:'signal-desk-engine.js',sha256:'old'}]}));assert.throws(()=>sceneRequest({...parent,artistic_environment:{...e,identity:'old'}},context),/Rights quarantine/);
const renderer={available:true,identity:{test:'signal'}},data={styles:cat.styles.filter(s=>s.slug===slug)},loader=()=>({data,lib});
const access=createProductionAccess({root,renderer,loader});assert.equal(access.catalog()[0].name,SIGNAL_DESK_NAME);assert.equal(access.catalog()[0].state,'prepared / preflight required');assert.equal(access.select(slug).guide,b.guide);
const forged=createProductionAccess({root,renderer,loader,resolve:()=>({...b,identity:'historical'})});assert.equal(forged.catalog()[0].state,'unavailable');assert.throws(()=>forged.select(slug));
const bytes=Buffer.from([255,216,12,42,255,217]),sheet=digest(bytes);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,slug+'-'+sheet+'.jpg'),bytes);
const receipt={schema:'myway-production-qualification-v1',slug,identity:'historical',renderer_identity:JSON.stringify(renderer.identity),created_at:new Date().toISOString(),render:{passed:true,times:sampleTimes,reverse_delta:0,adjacent_deltas:Array(12).fill(1),network_attempts:[]},sheet_sha256:sheet},receiptPath=path.join(dir,slug+'-qualification.json');fs.writeFileSync(receiptPath,JSON.stringify(receipt));
assert.equal(receiptFor(dir,slug,b),null);
const preview=()=>createRightsCalibrationAccess(root,{loader,transform:async()=>({full:bytes,thumb:bytes})});
assert.equal((await preview().prepare()).calibration_count,0);fs.writeFileSync(path.join(dir,qualificationFile(slug,b)),JSON.stringify({...receipt,identity:b.identity}));assert.equal(JSON.parse(fs.readFileSync(receiptPath)).identity,'historical');assert(receiptFor(dir,slug,b));assert.equal(createProductionAccess({root,renderer,loader}).catalog()[0].state,'qualified');
const p=preview();assert.equal((await p.prepare()).calibration_count,1);assert.equal(p.get(slug).name,SIGNAL_DESK_NAME);assert.equal(p.get(slug).source_commit,b.provenance.commit);assert(p.get(slug).credit.includes('original Signal Desk'));
fs.rmSync(root,{recursive:true,force:true});
console.log('PASS Signal Desk original recipe/guide and registry hashes, quarantined historical medium/fork, tamper and stale receipt refusal, 67th catalog routing, fresh qualification and calibration provenance.');
// Produce a native isolated Chromium fixture with the actual film adapter; no paid calls.
if(process.argv[2]==='--browser-fixture'){
 const dest=process.argv[3];const interaction=`<script>
 (()=>{const D=window.SignalDesk,cv=document.getElementById('stage');let value=.2,ctx=null,epoch=null,drag=false;
 function point(e){const r=cv.getBoundingClientRect();return D.screenToWorld((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,{});}
 window.renderExperience=c=>{ctx=c;if(epoch!==c.exploration.epoch){epoch=c.exploration.epoch;value=.2;drag=false;}window.drawSignalDeskCalibration(c.time,c.exploration.holding?value:null,c.exploration.holding);};
 window.mywaySnapshot=()=>({value});
 function update(e){if(!e.isTrusted||!ctx?.exploration.holding||!drag)return;value=D.sliderValue(point(e),76,181);window.mywayRecord('scene_action',{kind:'frequency',interactionId:'frequency',cueId:ctx.cueId,epoch:ctx.exploration.epoch,value});}
 cv.addEventListener('pointerdown',e=>{if(!e.isTrusted||!ctx?.exploration.holding||!D.contains(point(e),65,359,204,40))return;drag=true;cv.setPointerCapture(e.pointerId);update(e);});
 cv.addEventListener('pointermove',update);cv.addEventListener('pointerup',()=>{drag=false;});
 })();</script>`;
 const f=nativeFrame(filmArtifact(sourceFor(b)+interaction,2.5,true),'signal-fixture');fs.writeFileSync(path.join(dest,'frame.html'),f.html);
 const plain=nativeFrame(filmArtifact(sourceFor(b),2.5),'signal-visual');fs.writeFileSync(path.join(dest,'visual.html'),plain.html);
}
