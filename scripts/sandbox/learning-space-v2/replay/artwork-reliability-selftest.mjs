import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {createArtworkLifecycle,resumeArtworkPublications,readArtworkPreview} from './live-artwork.mjs';
import {artworkQueue,initializeArtworkLibrary,publishTextures,readPublication,writePublication,sha,versionFor} from './artwork-publication.mjs';
import {openArtworkLibrary,artworkManifest} from './artwork-library.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway-sphere-reliable-')),dir=path.join(root,'new','library'),quiet=()=>{},jpeg=w=>Buffer.from([255,216,w%255,2,255,217]),compile=async(_r,_d,_c,ws)=>new Map(ws.map(w=>[w,jpeg(w)]));
const artwork=n=>({name:'World '+n,description:'An original fixture sphere',code:'ctx.fillStyle="'+n+'";ctx.fillRect(0,0,width,height);'});
const chapter=(n,topic='topic-'+n)=>({id:'film-'+String(n).padStart(32,'0'),content_sha256:sha('chapter-'+n),topic_id:topic});
const entry=(a)=>({id:'live-'+a.id,live:true,topicId:a.topic_id,chapters:[{id:a.id,root_sha256:a.content_sha256}]});
const decision=(a,art)=>({topic_id:a.topic_id,kind:'create',source_sha256:sha(art.code),artwork:art});
const create=(where=dir,extra={})=>createArtworkLifecycle(root,randomUUID(),{dir:where,compile,log:quiet,...extra});
async function finish(life,a,art){life.stage(a.topic_id,art);life.final(art,a.topic_id);life.accept(a);life.close();await life.pending;await life.detail;return life.receipt;}
function receipt(a,art,status,widths=[]){
 const id=randomUUID(),r={schema:'myway-sphere-publication-v1',request_id:id,status,topic_id:a?.topic_id??'unaccepted',chapter:a??null,source_sha256:sha(art.code),version_id:widths.length?versionFor(a):null,previous_version_id:null,widths,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),events:[],eligible_for_learner_evidence:false};writePublication(dir,r,{initial:true});return r;
}
try{
 // Genuine missing directory creates a fresh manifest, without requiring the lab.
 const life=create();assert(life);assert.deepEqual(artworkManifest(dir).entries,[]);
 const a1=chapter(1),art1=artwork('red'),r1=await finish(life,a1,art1);
 assert.equal(r1.status,'complete');assert.equal(r1.chapter.id,a1.id);assert.deepEqual(r1.widths,[256,512,1024,2048,4096]);assert.equal(readArtworkPreview(dir),null);assert.deepEqual(readPublication(dir,life.requestId),r1);
 const bad=path.join(root,'bad');fs.mkdirSync(bad);fs.writeFileSync(path.join(bad,'manifest.json'),'{broken');assert.equal(create(bad),null);assert.equal(fs.readFileSync(path.join(bad,'manifest.json'),'utf8'),'{broken');
 const orphan=path.join(root,'orphan');fs.mkdirSync(orphan);fs.writeFileSync(path.join(orphan,'orphan-source.js'),'retained');assert.equal(create(orphan),null);assert(!fs.existsSync(path.join(orphan,'manifest.json')));assert.equal(fs.readFileSync(path.join(orphan,'orphan-source.js'),'utf8'),'retained');
 const a2=chapter(2),art2=artwork('blue');await finish(create(),a2,art2);
 const orig=artworkManifest(dir).entries.find(e=>e.id===versionFor(a1));fs.writeFileSync(path.join(dir,orig.source_path),'tampered!');
 const lib=openArtworkLibrary(dir,{log:quiet});assert.equal(lib.issues.length,1);assert.equal(lib.catalog([entry(a1),entry(a2)])[entry(a2).id].id,versionFor(a2));assert.equal(lib.previous(entry(a1)),null);assert.equal(lib.previous(entry(a2)).code,art2.code);
 // New valid publication preserves the unrelated broken entry and source bytes.
 const a3=chapter(3);assert.equal((await finish(create(),a3,artwork('green'))).status,'complete');assert.deepEqual(artworkManifest(dir).entries.find(e=>e.id===orig.id),orig);assert.equal(fs.readFileSync(path.join(dir,orig.source_path),'utf8'),'tampered!');
 assert.equal((await finish(create(),a1,art1)).status,'publication_failed');assert.equal(fs.readFileSync(path.join(dir,orig.source_path),'utf8'),'tampered!');
 // Scheduler serializes all local sphere compilation and prioritizes new preview
 // jobs over already queued detail batches without interrupting a running child.
 const q=artworkQueue(dir);let active=0,peak=0,release;const order=[],gate=new Promise(r=>release=r);
 const run=(label,wait)=>async()=>{active++;peak=Math.max(active,peak);order.push(label);if(wait)await gate;active--;};
 const first=q.submit('detail',run('running',true)),detail=q.submit('detail',run('detail')),preview=q.submit('preview',run('preview'));await Promise.resolve();release();await Promise.all([first,detail,preview]);assert.equal(peak,1);assert.deepEqual(order,['running','preview','detail']);
 // Receipt with a durable qualified chapter and an existing partial version:
 // resumption reuses the exact 256 JPEG and only renders missing levels.
 const a4=chapter(4),art4=artwork('purple');publishTextures(dir,a4,art4,new Map([[256,jpeg(256)]]),{log:quiet});
 const r4=receipt(a4,art4,'rendering_details',[256]),used=[];const resCompile=async(r,d,c,ws)=>{used.push([...ws]);return compile(r,d,c,ws);};
 const results=resumeArtworkPublications(root,dir,[entry(a4)],()=>decision(a4,art4),{compile:resCompile,log:quiet});assert.equal(results.length,1);assert.equal(resumeArtworkPublications(root,dir,[entry(a4)],()=>decision(a4,art4),{compile:resCompile,log:quiet}).length,0);
 const [completed]=await Promise.all(results);assert.equal(completed.status,'complete');assert.deepEqual(used,[[512,1024],[2048],[4096]]);assert.equal(readPublication(dir,r4.request_id).status,'complete');
 // A durably accepted request interrupted before preview can resume using exact
 // stored qualified decision source, without needing an old draft directory.
 const a5=chapter(5),art5=artwork('yellow');const r5=receipt(a5,art5,'awaiting_preview');used.length=0;
 await Promise.all(resumeArtworkPublications(root,dir,[entry(a5)],()=>decision(a5,art5),{compile:resCompile,log:quiet}));assert.deepEqual(used,[[256],[512,1024],[2048],[4096]]);assert.equal(readPublication(dir,r5.request_id).status,'complete');
 // Wrong chapter/topic/source and never-accepted jobs cannot launch a compile.
 const a6=chapter(6),art6=artwork('black'),r6=receipt(a6,art6,'awaiting_preview'),a7=chapter(7),art7=artwork('white');
 receipt(a7,art7,'preview_failed');receipt(null,art7,'preview_ready');used.length=0;
 assert.equal(resumeArtworkPublications(root,dir,[{...entry(a6),topicId:'wrong'},entry(a7)],()=>{throw Error('Unexpected decision access');},{compile:resCompile,log:quiet}).length,0);
 assert.equal(resumeArtworkPublications(root,dir,[entry(a6)],()=>decision(a6,art7),{compile:resCompile,log:quiet}).length,0);assert.equal(used.length,0);assert.equal(readPublication(dir,r6.request_id).status,'awaiting_preview');
 const a8=chapter(8),art8=artwork('orange'),failed=await finish(create(dir,{compile:async(r,d,c,ws)=>{if(ws.includes(2048))throw Error('Fixture detail error');return compile(r,d,c,ws);}}),a8,art8);
 assert.equal(failed.status,'detail_failed');assert.deepEqual(failed.widths,[256,512,1024]);assert.equal(openArtworkLibrary(dir,{log:quiet}).catalog([entry(a8)])[entry(a8).id].id,versionFor(a8));assert.equal(resumeArtworkPublications(root,dir,[entry(a8)],()=>decision(a8,art8),{compile:resCompile,log:quiet}).length,0);
 const retained=create(),a9=chapter(9);retained.final(null,a9.topic_id,{previousVersionId:versionFor(a8)});retained.accept(a9);retained.close();assert.equal(retained.receipt.status,'retained');assert.equal(retained.receipt.chapter.id,a9.id);assert.equal(retained.receipt.previous_version_id,versionFor(a8));
 console.log('PASS artwork fresh initialization; corrupt/missing nonempty manifest refusal; isolated bad entry and preserved bytes; single-flight preview priority; exact accepted partial/base restart recovery; foreign/tampered/unaccepted/terminal jobs refused; detail failure retains published artwork; explicit retained receipt.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
