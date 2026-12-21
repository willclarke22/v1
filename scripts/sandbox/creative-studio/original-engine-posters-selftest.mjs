import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import vm from 'node:vm';import sharp from 'sharp';
import {artisticRightsRegistry,rightsDecision,publicArtisticReleaseCheck} from './artistic-rights.mjs';
import {posterRecipe,eligible,slugs,POSTER_DIR,validProof,validJpeg,fullName} from './original-engine-posters.mjs';
import {environment,digest,sourceFor,readLocal} from './production-environments.mjs';
import {filmArtifact} from './film-agent-render.mjs';
import {createOriginalEnginePosterAccess} from '../learning-intelligence/r681/original-engine-poster-display.mjs';
const cat=JSON.parse(fs.readFileSync(new URL('./production-library.json',import.meta.url),'utf8')),lib={commit:cat.commit,license_sha256:cat.license_sha256,files:{}};
const rows=artisticRightsRegistry().rows();
assert.deepEqual([...slugs].sort(),rows.filter(r=>r.poster_visual_review?.status==='visual-hold').map(r=>r.slug).sort());
assert.equal(slugs.length,17);assert.equal(rows.filter(r=>rightsDecision(r.slug,'original_poster_display',{privateResearch:true}).allowed).length,49);
assert.equal(eligible('living-screencast'),false);assert.equal(eligible('blueprint'),false);assert.equal(publicArtisticReleaseCheck().ready,false);assert(rows.every(r=>!rightsDecision(r.slug,'original_poster_model_input',{privateResearch:true}).allowed));
for(const slug of slugs){
 const p=posterRecipe(slug,lib),b=environment(slug,lib);assert.equal(p.b.identity,b.identity);assert.equal(sourceFor(p.b),sourceFor(b));assert(p.time>0&&p.time<b.duration);assert.equal(p.source_sha256,digest(p.source));
 try{filmArtifact(p.source,b.duration);}catch(e){if(e.message!=='installed Three.js core unavailable')throw e;console.log('NOTE '+slug+' actual Three.js screening deferred to the installed local renderer.');}
 for(const [,script] of p.source.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script);
 assert(p.source.includes('width="1920" height="1080"')||p.source.includes('r.setPixelRatio(2)')||p.source.includes('viewBox="0 0 1920 1080"'),slug);
}
const adapter=posterRecipe('microscope',lib).source.match(/<script>(\(\(\)=>\{const c=document.getElementById\('stage'\),g=c.getContext\('2d'\);[\s\S]*?)<\/script>/)[1];
const calls=[],g={setTransform(...args){calls.push(args);}};vm.runInNewContext(adapter,{document:{getElementById:()=>({getContext:()=>g})}});g.setTransform(1,2,3,4,5,6);g.resetTransform();assert.deepEqual(calls,[[2,0,0,2,0,0],[2,4,6,8,10,12],[2,0,0,2,0,0]]);
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway-engine-poster-test-')),dir=path.join(root,POSTER_DIR);
try{
 fs.mkdirSync(dir,{recursive:true});
 const img=(width,height)=>sharp({create:{width,height,channels:3,background:'#245567'}}).jpeg().toBuffer();
 const thumb=await img(384,216),full=await img(1920,1080),proof={passed:true,width:1920,height:1080,device_pixel_ratio:2,stage_kind:'canvas',reverse_delta:0,motion_delta:3,contrast:20,network_attempts:[]};
 assert(validProof(proof));assert(!validProof({...proof,width:960}));assert(!validProof({...proof,network_attempts:['https://example.invalid']}));assert(validJpeg(full,1920,1080,2*1024*1024));assert(!validJpeg(thumb,1920,1080,2*1024*1024));
 const entries=slugs.map(slug=>{const p=posterRecipe(slug,lib);return {slug,identity:p.b.identity,source_sha256:p.source_sha256,frame_time:p.time,sheet_sha256:'a'.repeat(64),renderer_identity:'fixture',render:proof,full_sha256:digest(full),thumb_sha256:digest(thumb),thumb:thumb.toString('base64')};});
 const first=entries[0],bad=entries[1],stale=entries[2];bad.thumb_sha256='b'.repeat(64);stale.identity='c'.repeat(64);
 fs.writeFileSync(path.join(dir,fullName(first)),full);
 fs.writeFileSync(path.join(dir,'posters.json'),JSON.stringify({schema:'myway-original-engine-posters-v1',entries}));
 const reads=[];const access=createOriginalEnginePosterAccess(root,{loader:()=>({lib}),read:(...args)=>{reads.push(args[1]);return readLocal(...args);}});
 assert.equal((await access.prepare()).count,15);assert.deepEqual(reads,['posters.json']);assert.equal(access.get(stale.slug),null);assert.equal(access.get(bad.slug),null);assert.deepEqual(access.get(first.slug).bytes,full);assert.equal(reads.at(-1),fullName(first));
 fs.writeFileSync(path.join(dir,fullName(first)),thumb);assert.equal(access.get(first.slug),null);
 assert.equal(access.get('blueprint'),null);assert.equal(access.get('living-screencast'),null);
 assert.equal((await createOriginalEnginePosterAccess(path.join(root,'nonexistent')).prepare()).count,0);
 const server=fs.readFileSync(new URL('../learning-intelligence/r681/server.mjs',import.meta.url),'utf8');
 assert(server.includes('calibrationReader:slug=>calibrationAccess.get(slug)'));assert(server.includes('...calibration.previews,...engine.previews,...showcase.previews,...original.previews'));assert(server.includes("source_kind:'myway-engine-poster'"));
 assert.equal((server.match(/enginePosterAccess\./g)||[]).length,3);
 console.log('PASS 17 exact poster-only HD recipes, native source screening and JS syntax, unchanged 49 originals/Signal Desk/public/model policies, transform contract, bounded precomputed thumbnails, lazy full JPEG, stale and corrupt fallback; no browser or paid calls in fixture.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
