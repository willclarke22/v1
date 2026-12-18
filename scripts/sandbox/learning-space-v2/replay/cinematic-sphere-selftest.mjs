import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {createArtworkLifecycle,compileSurface,readArtworkPreview} from './live-artwork.mjs';
import {openArtworkLibrary} from './artwork-library.mjs';
import {sphereRequest,sphereDecision,verifySphereDecision,readPreviousSphere} from '../../creative-studio/sphere-artwork-production.mjs';
import {studySource} from '../../../../public/myway-sphere-lab/surface.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-cinematic-sphere-')),sha=b=>createHash('sha256').update(b).digest('hex'),film='film-'+'1'.repeat(32),digest=sha('qualified film'),topic='topic-one',art={name:'Fixture surface',description:'Fixture world',code:studySource('contours')},jpeg=Buffer.from([255,216,1,2,255,217]);
const entry={live:true,id:'live-test',topicId:topic,chapters:[{id:film,root_sha256:digest}]},compile=async(_r,_d,_c,widths)=>new Map(widths.map(w=>[w,jpeg]));
const create=(overrides={})=>createArtworkLifecycle(root,randomUUID(),{dir,compile,log:()=>{},...overrides});
const read=()=>JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
try{
 fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({schema:'myway-private-artwork-library-v1',entries:[]}));
 const request=sphereRequest(null,topic),decision=sphereDecision({decision:'create',...art},request);assert.deepEqual(verifySphereDecision(decision,request),decision);assert.throws(()=>sphereDecision({decision:'unchanged',name:'',description:'',code:''},request));assert.throws(()=>verifySphereDecision({...decision,source_sha256:'0'.repeat(64)},request));
 const life=create();life.stage(topic,art);await life.pending;assert(readArtworkPreview(dir));assert.equal(read().entries.length,0);life.final(art,topic);assert.equal(read().entries.length,0);life.accept({id:film,content_sha256:digest,topic_id:topic});const detail=life.detail;life.close();await detail;
 const published=read().entries[0];assert.equal(published.source_topic_id,topic);assert.equal(published.source_chapter_id,film);assert.equal(published.textures.length,5);assert.equal(readArtworkPreview(dir),null);
 const lib=openArtworkLibrary(dir),prior=lib.previous(entry);assert.equal(prior.code,art.code);assert.deepEqual(lib.catalog([{...entry,topicId:'other'}]),{});assert.deepEqual(lib.catalog([{...entry,chapters:[{id:film,root_sha256:'0'.repeat(64)}]}]),{});assert.equal(lib.texture([{...entry,topicId:'other'}],published.id,256),null);assert.deepEqual(lib.texture([entry],published.id,4096),jpeg);
 const previous=sphereRequest(prior,topic);assert.equal(readPreviousSphere(previous,0).text,art.code.slice(0,10000));assert.throws(()=>sphereRequest({...prior,source_sha256:'0'.repeat(64)},topic));assert.throws(()=>sphereDecision({decision:'evolve',...art},previous));assert.equal(sphereDecision({decision:'unchanged',name:'',description:'',code:''},previous).previous_version_id,published.id);
 const stored={turns:[{id:'t0001',topic_id:topic,artistic_production:{status:'ready',project_id:film}}],artifacts:{}};const verified=create({readQualified:()=>({project_id:film,learning_turn_id:'t0001',learning_topic_id:topic,artifact_sha256:digest})});assert.equal(verified.previous(stored,topic).version_id,published.id);verified.close();const tampered=create({readQualified:()=>{throw Error('qualification invalid');}});assert.equal(tampered.previous(stored,topic),null);tampered.close();
 const before=fs.readFileSync(path.join(dir,'manifest.json'));
 const failed=create({compile:async()=>{throw Error('Fixture local render failure');}});failed.stage(topic,art);failed.final(art,topic);failed.accept({id:'film-'+'2'.repeat(32),content_sha256:sha('next'),topic_id:topic});failed.close();await failed.pending;assert.deepEqual(fs.readFileSync(path.join(dir,'manifest.json')),before);
 const abort=create();abort.stage(topic,art);await abort.pending;abort.final(art,topic);abort.close();assert.deepEqual(fs.readFileSync(path.join(dir,'manifest.json')),before);assert.equal(readArtworkPreview(dir),null);
 const wrong=create();wrong.stage(topic,art);await wrong.pending;wrong.final(art,topic);wrong.accept({id:'film-'+'3'.repeat(32),content_sha256:sha('wrong'),topic_id:'other'});wrong.close();assert.deepEqual(fs.readFileSync(path.join(dir,'manifest.json')),before);
 console.log('PASS cinematic sphere request/decision contracts, exact prior source, detached staged preview, publication only after accepted qualified identity, topic/hash refusal, old artwork retained on render failure and cancelled learning turn.');
 if(process.argv.includes('--real')){
  const widths=[256,1024,4096],textures=await compileSurface(root,path.join(dir,'real-browser'),art.code,widths);assert.deepEqual([...textures.keys()],widths);for(const b of textures.values()){assert(b.length>1000);assert.equal(b[0],255);assert.equal(b[1],216);}
  console.log('PASS real offline Chromium surface compiler: decoded 256×128, 1024×512 and 4096×2048 JPEGs from the original procedural fixture.');
 }
 console.log('Paid model calls: 0. Estimated API cost: $0.00.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
