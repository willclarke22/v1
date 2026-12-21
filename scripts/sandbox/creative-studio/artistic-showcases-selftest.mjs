import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import vm from 'node:vm';import sharp from 'sharp';
import {showcaseRecipe,SHOWCASE_PLAN,SHOWCASE_DIR,SHOWCASE_DURATION} from './artistic-showcases.mjs';
import {posterRecipe,slugs,POSTER_DIR,validEntry,fullName} from './original-engine-posters.mjs';
import {sourceFor,digest,readLocal} from './production-environments.mjs';
import {filmArtifact} from './film-agent-render.mjs';import {artisticRightsRegistry,rightsDecision,publicArtisticReleaseCheck} from './artistic-rights.mjs';
import {createOriginalEnginePosterAccess} from '../learning-intelligence/r681/original-engine-poster-display.mjs';
const cat=JSON.parse(fs.readFileSync(new URL('./production-library.json',import.meta.url),'utf8')),lib={commit:cat.commit,license_sha256:cat.license_sha256,files:{}};
assert.deepEqual(Object.keys(SHOWCASE_PLAN).sort(),[...slugs].sort());assert.equal(artisticRightsRegistry().rows().filter(r=>rightsDecision(r.slug,'original_poster_display',{privateResearch:true}).allowed).length,49);
assert.equal(publicArtisticReleaseCheck().ready,false);
const webgl=new Set(['brick-toy','data-physical','desktop-flythrough','glass-product']);
const generated=new Map();
class Path2D{moveTo(){}lineTo(){}closePath(){}arc(){}ellipse(){}quadraticCurveTo(){}bezierCurveTo(){}rect(){}addPath(){}roundRect(){}}
class DOMMatrix{constructor(){}rotate(){return this}scale(){return this}translate(){return this}inverse(){return this}transformPoint(q){return q}}
let calls=0;
function canvas(w=960,h=540){
 const c={width:w,height:h,style:{}},grad={addColorStop(p,v){assert(Number.isFinite(p)&&p>=0&&p<=1&&typeof v==='string');}};
 const g=new Proxy({canvas:c,globalAlpha:1,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0,inverse(){return this},transformPoint(p){return p}}),createPattern:()=>({setTransform(){}}),createLinearGradient:()=>grad,createRadialGradient:()=>grad,measureText:s=>({width:String(s).length*9,actualBoundingBoxAscent:12,actualBoundingBoxDescent:3}),isPointInPath:()=>true},{get:(o,k)=>k in o?o[k]:(...args)=>{for(const a of args)if(typeof a==='number')assert(Number.isFinite(a),String(k)+' nonfinite');calls++;},set:(o,k,v)=>(o[k]=v,true)});
 c.getContext=()=>g;return c;
}
class Node{constructor(name){this.name=name;this.attrs={};this.children=[];}setAttribute(k,v){this.attrs[k]=String(v);}appendChild(n){this.children.push(n);}}
for(const slug of slugs){
 const p=showcaseRecipe(slug,lib),old=posterRecipe(slug,lib);generated.set(slug,p);
 assert.equal(p.b.identity,old.b.identity);assert.equal(sourceFor(p.b),sourceFor(old.b));assert.notEqual(p.source_sha256,old.source_sha256);assert.equal(p.source_sha256,digest(p.source));assert(p.time>0&&p.time<SHOWCASE_DURATION);assert(p.source.length<145000);
 try{filmArtifact(p.source,p.duration);}catch(e){if(e.message!=='installed Three.js core unavailable')throw e;}
 const scripts=[...p.source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);for(const script of scripts)new vm.Script(script);
 if(webgl.has(slug)){console.log('PASS '+slug+' actual reviewed Three bindings/source; browser render separate');continue;}
 const stage=slug==='game-show'?new Node('svg'):canvas(1920,1080);
 const c={document:{createElement:()=>canvas(),getElementById:()=>stage,createElementNS:(_,n)=>new Node(n)},Path2D,DOMMatrix,OffscreenCanvas:class{constructor(w,h){return canvas(w,h)}},console};c.window=c;vm.createContext(c);
 try{for(const s of scripts)vm.runInContext(s,c,{timeout:10000});for(const t of [.2,p.time,6.8,p.time])vm.runInContext('render('+t+')',c,{timeout:15000});}
 catch(e){throw Error(slug+' canvas/svg command execution: '+e.stack);}
 console.log('PASS '+slug+' original timeline command execution at 3 instants and reverse seek (mock, not pixels)');
}
assert(calls>10000);assert.throws(()=>showcaseRecipe('living-screencast',lib));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'myway-showcase-test-'));
try{
 const dir=path.join(temp,SHOWCASE_DIR),oldDir=path.join(temp,POSTER_DIR);fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(oldDir,{recursive:true});
 const jpg=(width,height)=>sharp({create:{width,height,channels:3,background:'#32485a'}}).jpeg().toBuffer(),thumb=await jpg(384,216),full=await jpg(1920,1080);
 const proof={passed:true,width:1920,height:1080,device_pixel_ratio:2,stage_kind:'canvas',reverse_delta:0,motion_delta:2,contrast:20,network_attempts:[],duration:SHOWCASE_DURATION,end_motion_delta:3};
 const entries=slugs.map(slug=>{const p=generated.get(slug);return {slug,identity:p.b.identity,source_sha256:p.source_sha256,frame_time:p.time,duration:p.duration,title:p.title,sheet_sha256:'a'.repeat(64),renderer_identity:'fixture',render:proof,full_sha256:digest(full),thumb_sha256:digest(thumb),thumb:thumb.toString('base64')};});
 assert(validEntry(entries[0],slugs[0],generated.get(slugs[0])));
 assert(!validEntry({...entries[0],duration:2.5},slugs[0],generated.get(slugs[0])));
 const first=entries[0];entries[1].source_sha256='0'.repeat(64);entries[2].render={...proof,end_motion_delta:0};
 fs.writeFileSync(path.join(dir,fullName(first)),full);fs.writeFileSync(path.join(dir,'posters.json'),JSON.stringify({schema:'myway-original-engine-posters-v1',entries}));
 const reads=[];const a=createOriginalEnginePosterAccess(temp,{directory:SHOWCASE_DIR,recipe:showcaseRecipe,loader:()=>({lib}),read:(...args)=>{reads.push(args[1]);return readLocal(...args);}});
 assert.equal((await a.prepare()).count,15);assert.deepEqual(reads,['posters.json']);assert.deepEqual(a.get(first.slug).bytes,full);assert.equal(a.get(entries[1].slug),null);assert.equal(a.get(entries[2].slug),null);assert.equal(a.get('living-screencast'),null);
 fs.writeFileSync(path.join(dir,fullName(first)),thumb);assert.equal(a.get(first.slug),null);
 assert.equal((await createOriginalEnginePosterAccess(temp,{loader:()=>({lib})}).prepare()).count,0);
 const server=fs.readFileSync(new URL('../learning-intelligence/r681/server.mjs',import.meta.url),'utf8');
 assert(server.includes('...calibration.previews,...engine.previews,...showcase.previews,...original.previews'));
 assert(server.includes('calibrationReader:slug=>calibrationAccess.get(slug)'));assert(server.includes("source_kind:'myway-showcase'"));
 assert.equal((server.match(/showcasePosterAccess\./g)||[]).length,3);
 assert(artisticRightsRegistry().rows().every(r=>!rightsDecision(r.slug,'original_poster_model_input',{privateResearch:true}).allowed));
 console.log('PASS 17 private authored showcase recipes, retained exact packages, separate pack, valid render receipts, lazy bounded thumbnails, stale/corrupt fallback, no model or public rights changes. Actual aesthetic/Chromium qualification separate.');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
