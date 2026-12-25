// Private original-film production. No publisher source, network/provider, or live runtime hooks.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
export const HERE=path.dirname(fileURLToPath(import.meta.url));
export const FILM_ROOT='.myway-patch-backups/original-film-studio-v1';
export const hash=b=>createHash('sha256').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const stat=p=>{try{return fs.lstatSync(p)}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e}};
const validSlug=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,63}$/.test(x);
const runId=x=>typeof x==='string'&&/^run-[a-z0-9-]{8,150}$/.test(x);
const fileNames=['scene-source.txt','scene-spec.json','film.mp4','poster-frame.png','poster.jpg','thumbnail.jpg','motion-review.jpg','technical-receipt.json'];
const limits={'scene-source.txt':4*1024**2,'scene-spec.json':32*1024,'film.mp4':64*1024**2,'poster-frame.png':12*1024**2,'poster.jpg':2*1024**2,'thumbnail.jpg':32768,'motion-review.jpg':2*1024**2,'technical-receipt.json':512*1024};
export function safe(root,rel){
 if(typeof rel!=='string'||!rel||path.isAbsolute(rel)||rel.includes('\\')||rel.split('/').some(x=>!x||x==='.'||x==='..'||x.includes(':')))throw Error('Unsafe relative path');
 let p=root;for(const part of rel.split('/')){p=path.join(p,part);if(stat(p)?.isSymbolicLink())throw Error('Linked path refused')}return p;
}
function read(p,max=64*1024**2){const s=stat(p);if(!s?.isFile()||s.isSymbolicLink()||s.size>max)throw Error('Missing, unsafe or oversized film file');return fs.readFileSync(p)}
function jread(p,max){return JSON.parse(read(p,max).toString('utf8').replace(/^\uFEFF/,''))}
function dir(root,rel){let p=root;for(const part of rel.split('/')){p=path.join(p,part);const s=stat(p);if(!s)fs.mkdirSync(p,{mode:0o700});else if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unsafe film directory')}return p}
function write(p,b){fs.writeFileSync(p,b,{flag:'wx',mode:0o600})}
function short(x,n){return typeof x==='string'&&x.length>0&&x.length<=n&&!/[\x00-\x1f\x7f]/.test(x)}
export function validateSpec(s){
 if(!s||!validSlug(s.slug)||!short(s.title,160)||!['technical-fixture','original-demo'].includes(s.kind)||s.width!==1920||s.height!==1080||![15,24,30].includes(s.fps)||!Number.isFinite(s.duration_seconds)||!Number.isInteger(s.duration_seconds*s.fps)||!Number.isInteger(s.hero_frame)||s.hero_frame<0||s.hero_frame>=s.duration_seconds*s.fps||!hex(s.source_sha256)||!['canvas-js','pillow-python'].includes(s.backend)||s.source!=='scenes/'+s.slug+(s.backend==='canvas-js'?'.js':'.py')||!short(s.authorship,300)||s.audio!=='none'||s.release_scope!=='private-research-evidence-only'||!Array.isArray(s.asset_inputs)||s.asset_inputs.length!==0)throw Error('Invalid original-film scene specification');
 const range=s.kind==='technical-fixture'?[3,5]:[15,30];
 if(s.duration_seconds<range[0]||s.duration_seconds>range[1])throw Error('Duration outside scene-class bounds');
 return s;
}
export function loadScene(slug,sourceRoot=HERE){
 if(!validSlug(slug))throw Error('Unknown scene slug');
 const b=read(safe(sourceRoot,'scene-catalog.json'),128*1024),d=JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));
 if(d.schema!=='myway-original-film-catalog-v1'||!Array.isArray(d.scenes)||d.scenes.length>67||new Set(d.scenes.map(x=>x.slug)).size!==d.scenes.length)throw Error('Invalid scene catalog');
 const spec=validateSpec(d.scenes.find(x=>x.slug===slug)),source=read(safe(sourceRoot,spec.source),limits['scene-source.txt']),canonical=Buffer.from(source.toString('utf8').replace(/\r\n/g,'\n'));
 if(hash(canonical)!==spec.source_sha256||(spec.backend==='canvas-js'&&/<\/script/i.test(canonical.toString('utf8'))))throw Error('Authored scene source hash/contract mismatch');
 return {spec,source:canonical,source_raw_sha256:hash(source),catalog_sha256:hash(b)};
}
export function assertReceipt(spec,r){
 if(!r||r.schema!=='myway-original-film-technical-receipt-v1'||r.passed!==true||r.backend!==spec.backend||r.authoring_scope!=='private-research-technical-only'||r.paid_api_calls!==0||r.network_attempts!==0||r.width!==1920||r.height!==1080||r.fps!==spec.fps||r.frame_count!==spec.duration_seconds*spec.fps||r.duration_seconds!==spec.duration_seconds||r.audio_streams!==0||r.codec!=='h264'||r.pix_fmt!=='yuv420p'||!Number.isFinite(r.encoded_duration_seconds)||Math.abs(r.encoded_duration_seconds-spec.duration_seconds)>1/spec.fps||r.hero_frame!==spec.hero_frame||r.poster_from_encoded_video!==true||!Number.isFinite(r.encoded_hero_delta)||r.encoded_hero_delta<0||r.encoded_hero_delta>8)throw Error('Invalid encoded film qualification');
 if(!Array.isArray(r.representative_frames)||r.representative_frames.length!==13||!r.representative_frames.every((x,i)=>x.frame===Math.round(i*(r.frame_count-1)/12)&&Math.abs(x.time_seconds-x.frame/r.fps)<1e-6&&hex(x.raw_rgb_sha256)&&Number.isFinite(x.contrast)&&x.contrast>=3)||!Array.isArray(r.motion_deltas)||r.motion_deltas.length!==12||r.motion_deltas.some(x=>!Number.isFinite(x)||x<0)||r.motion_deltas.filter(x=>x>.35).length<10||r.motion_deltas.some((x,i)=>i>0&&x<=.35&&r.motion_deltas[i-1]<=.35))throw Error('Incomplete representative motion qualification');
 const expected=[r.frame_count-1,r.representative_frames[6].frame,0,spec.hero_frame];
 if(!Array.isArray(r.reverse_seek)||r.reverse_seek.length!==4||!r.reverse_seek.every((x,i)=>x.frame===expected[i]&&Number.isFinite(x.mean_pixel_delta)&&x.mean_pixel_delta>=0&&x.mean_pixel_delta<=.1))throw Error('Reverse seek qualification failed');
 const kinds=['ffmpeg','ffprobe','python','Pillow',...(spec.backend==='canvas-js'?['playwright','chromium-executable']:[])];
 if(!Array.isArray(r.runtime)||r.runtime.length!==kinds.length||kinds.some(k=>!r.runtime.some(x=>x.kind===k&&hex(x.sha256)&&x.identity_kind===(['Pillow','playwright'].includes(k)?'metadata-sha256':'content-sha256'))))throw Error('Missing renderer runtime identities');
 return r;
}
function jpegDimensions(b){
 let offset=2;while(offset+4<b.length){if(b[offset++]!==255)throw Error('Invalid JPEG marker');while(b[offset]===255)offset++;const marker=b[offset++];if(marker===0xd9||marker===0xda)break;if(marker>=0xd0&&marker<=0xd7)continue;if(offset+2>b.length)break;const length=b.readUInt16BE(offset);if(length<2||offset+length>b.length)break;
 if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){if(length<8)break;return [b.readUInt16BE(offset+5),b.readUInt16BE(offset+3)]}offset+=length;}
 throw Error('Missing JPEG dimensions');
}
function checkImageHeaders(files){
 for(const name of ['poster.jpg','thumbnail.jpg','motion-review.jpg']){const b=files[name];if(b.length<64||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)throw Error('Invalid JPEG artifact');const dim=jpegDimensions(b),expected=name==='poster.jpg'?[1920,1080]:name==='thumbnail.jpg'?[384,216]:[1536,960];if(dim[0]!==expected[0]||dim[1]!==expected[1])throw Error('Unexpected JPEG dimensions: '+name)}
 const png=files['poster-frame.png'];if(png.length<24||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.readUInt32BE(16)!==1920||png.readUInt32BE(20)!==1080)throw Error('Invalid decoded poster image');
 const mp4=files['film.mp4'];if(mp4.length<4096||mp4.subarray(4,8).toString()!=='ftyp')throw Error('Invalid MP4 header');
}
function descriptor(b){return {sha256:hash(b),bytes:b.length}}
function verifyFiles(p,manifest=null){
 const files={};for(const k of fileNames){files[k]=read(safe(p,k),limits[k]);if(manifest){const d=manifest.artifacts?.[k];if(!d||d.sha256!==hash(files[k])||d.bytes!==files[k].length)throw Error('Artifact hash/size mismatch: '+k)}}
 checkImageHeaders(files);const spec=validateSpec(JSON.parse(files['scene-spec.json'].toString('utf8')));if(hash(files['scene-source.txt'])!==spec.source_sha256)throw Error('Run source mismatch');const receipt=assertReceipt(spec,JSON.parse(files['technical-receipt.json'].toString('utf8')));
 return {files,spec,receipt};
}
function pythonRuntime(root){
 const runtime='.myway-patch-backups/r62b4-browser-runtime';
 const known=safe(root,runtime+'/venv/'+(process.platform==='win32'?'Scripts/python.exe':'bin/python'));
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|USERPROFILE|LOCALAPPDATA|APPDATA|HOME|LANG|LC_ALL|SYSTEMDRIVE)$/i.test(k)));
 if(stat(known)?.isFile()){const browsers=safe(root,runtime+'/browsers');if(stat(browsers)?.isDirectory())env.PLAYWRIGHT_BROWSERS_PATH=browsers;return {python:known,env,selection:'existing-myway-browser-runtime'}}
 if(process.platform==='win32')throw Error('Qualified MyWay browser Python not found. Restore existing browser runtime; no dependency installation attempted.');
 return {python:'python',env,selection:'linux-local-qualification-runtime'};
}
export function runFilm(root,slug){
 const {spec,source,source_raw_sha256,catalog_sha256}=loadScene(slug),runtime=pythonRuntime(root);
 const base=dir(root,FILM_ROOT+'/runs'),id='run-'+slug+'-'+new Date().toISOString().toLowerCase().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8),tmp=path.join(base,'.staging-'+randomUUID()),dest=safe(root,FILM_ROOT+'/runs/'+id);
 fs.mkdirSync(tmp,{mode:0o700});
 try{
  write(path.join(tmp,'scene-source.txt'),source);write(path.join(tmp,'scene-spec.json'),JSON.stringify(spec,null,2)+'\n');
  const worker=read(safe(HERE,'render-original-film.py'),1024*1024);
  // Run the exact, checked-in offline worker and capture only whitelisted output into the private run.
  const r=spawnSync(runtime.python,['-I',safe(HERE,'render-original-film.py'),tmp],{cwd:tmp,env:runtime.env,stdio:'inherit',windowsHide:true,timeout:30*60*1000});
  if(r.error||r.status!==0)throw Error('Local film render/qualification failed. Verify existing FFmpeg, ffprobe and MyWay Chromium/Python runtime.');
  if(hash(read(safe(HERE,'render-original-film.py'),1024*1024))!==hash(worker))throw Error('Renderer source changed during capture');
  const verified=verifyFiles(tmp);
  if(Object.keys(verified.spec).some(k=>JSON.stringify(verified.spec[k])!==JSON.stringify(spec[k])))throw Error('Scene spec changed in render');
  const manifest={schema:'myway-original-film-provenance-v1',run_id:id,created_at:new Date().toISOString(),slug:spec.slug,title:spec.title,kind:spec.kind,source_language:spec.backend,authorship:spec.authorship,rights_state:'unreviewed-evidence-only',technical_qualification:'passed',artistic_approval:'not-reviewed',legal_approval:false,public_release_ready:false,paid_api_calls:0,network_calls:0,audio:'none',asset_inputs:[],source_raw_sha256,catalog_sha256,worker_sha256:hash(worker),worker_identity_kind:'content-sha256',runtime_selection:runtime.selection,artifacts:Object.fromEntries(fileNames.map(k=>[k,descriptor(verified.files[k])])),transformation:'deterministic frame-time capture; local H.264 video encode; decode exact hero and derive JPEG poster/thumbnail; review sample sheet',limits:['Private research run only; does not grant rights.','Source identity and tool fingerprints do not substitute for exact release dependency closure.','Artist review separate from motion/encode checks.']};
  write(path.join(tmp,'provenance-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  if(stat(dest))throw Error('Run destination already exists');fs.renameSync(tmp,dest);
  return verifyRun(root,id);
 }finally{if(stat(tmp))fs.rmSync(tmp,{recursive:true,force:true,maxRetries:4,retryDelay:100})}
}
export function verifyRun(root,id){
 if(!runId(id))throw Error('Invalid run identifier');
 const rel=FILM_ROOT+'/runs/'+id,p=safe(root,rel);
 if(!stat(p)?.isDirectory())throw Error('Unknown private run');
 const mb=read(safe(p,'provenance-manifest.json'),512*1024),m=JSON.parse(mb.toString('utf8'));
 if(m.schema!=='myway-original-film-provenance-v1'||m.run_id!==id||!validSlug(m.slug)||m.technical_qualification!=='passed'||m.artistic_approval!=='not-reviewed'||m.legal_approval!==false||m.public_release_ready!==false||m.rights_state!=='unreviewed-evidence-only'||m.paid_api_calls!==0||m.network_calls!==0||m.audio!=='none'||!Array.isArray(m.asset_inputs)||m.asset_inputs.length||!hex(m.worker_sha256)||!hex(m.source_raw_sha256)||!hex(m.catalog_sha256)||!m.artifacts||Object.keys(m.artifacts).sort().join('|')!==[...fileNames].sort().join('|'))throw Error('Invalid provenance manifest');
 const {spec,receipt}=verifyFiles(p,m);
 if(m.slug!==spec.slug||m.kind!==spec.kind||m.title!==spec.title||m.authorship!==spec.authorship||m.source_language!==spec.backend)throw Error('Manifest/spec mismatch');
 return {run_id:id,relative_directory:rel,manifest_sha256:hash(mb),manifest:m,spec,receipt};
}
export function rollbackRun(root,result){
 // Only a just-created run identified by exact manifest and artifacts; never delete a foreign/changed run.
 try{const r=verifyRun(root,result.run_id);if(r.manifest_sha256!==result.manifest_sha256)return false;
  const p=safe(root,r.relative_directory),expected=[...fileNames,'provenance-manifest.json'].sort();
  if(fs.readdirSync(p).sort().join('|')!==expected.join('|'))return false;
  fs.rmSync(p,{recursive:true,force:false});return true;
 }catch{return false}
}
