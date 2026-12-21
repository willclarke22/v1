// One explicit local operation; never called by generation or Learning Space startup.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {randomUUID,randomBytes} from 'node:crypto';import {spawnSync} from 'node:child_process';
import {loadProductionLibrary} from './production-library.mjs';
import {receiptFor,digest} from './production-environments.mjs';
import {filmRenderer} from './film-agent-render.mjs';import {renderEnvironment} from './render-worker.mjs';import {git} from './cinematic-foundation.mjs';
import {assertDirectoryChain} from '../../../lib/myway-runtime/paths.mjs';
import {MAX_FULL,MAX_THUMB,slugs,validJpeg,validProof,fullName} from './original-engine-posters.mjs';
import {SHOWCASE_DIR,showcaseRecipe,SHOWCASE_DURATION} from './artistic-showcases.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'),out=path.join(root,SHOWCASE_DIR);
function write(p,b){const tmp=p+'.'+randomUUID()+'.tmp';try{if(fs.existsSync(p)&&(!fs.lstatSync(p).isFile()||fs.realpathSync(p)!==p))throw Error('Unsafe output: '+p);fs.writeFileSync(tmp,b,{flag:'wx'});fs.renameSync(tmp,p);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}}
let tmp;
try{
 if(path.basename(root)!=='v1-learning-experiment'||git(root,['branch','--show-current']).stdout.toString().trim()!=='myway/learning-sandbox-v3_7a')throw Error('Protected experiment branch required');
 if(process.argv.length!==2)throw Error('No arguments expected');
 const {lib}=loadProductionLibrary(),receipts=path.join(root,'.myway-patch-backups','artistic-production-v1');
 if(!assertDirectoryChain(root,receipts))throw Error('Qualification directory unavailable');
 const renderer=filmRenderer(path.join(root,'.myway-patch-backups','creative-studio-tools'));if(!renderer.available||!renderer.identity)throw Error('Expanded renderer qualification required: '+renderer.reason);
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'myway-artistic-showcases-'));const jobs=[],entries=[];
 for(const slug of slugs){
  const p=showcaseRecipe(slug,lib),receipt=receiptFor(receipts,slug,p.b);
  if(!receipt)throw Error('Exact qualification missing: '+slug+'. Run -QualifyProductionStyle '+slug+' first.');
  const channel=randomBytes(16).toString('hex');fs.writeFileSync(path.join(tmp,slug+'.html'),renderer.frame(p.source,p.duration,channel).html);
  jobs.push({slug,channel,time:p.time,duration:p.duration,title:p.title});entries.push({slug,identity:p.b.identity,source_sha256:p.source_sha256,frame_time:p.time,duration:p.duration,title:p.title,sheet_sha256:receipt.sheet_sha256,renderer_identity:JSON.stringify(renderer.identity)});
 }
 fs.writeFileSync(path.join(tmp,'jobs.json'),JSON.stringify(jobs));
 const r=spawnSync(process.env.MYWAY_PYTHON||'python',['-I',fileURLToPath(new URL('./render-artistic-showcases.py',import.meta.url)),tmp],{cwd:tmp,env:renderEnvironment(),stdio:'inherit',windowsHide:true,timeout:900000});
 if(r.error||r.status!==0)throw Error('Local artistic showcase render failed: '+(r.error?.message??r.status));
 const reports=JSON.parse(fs.readFileSync(path.join(tmp,'report.json'),'utf8')),images=[];
 for(const e of entries){
  const full=fs.readFileSync(path.join(tmp,e.slug+'.jpg')),thumb=fs.readFileSync(path.join(tmp,e.slug+'-thumb.jpg'));e.render=reports[e.slug];
  if(e.duration!==SHOWCASE_DURATION||e.render?.duration!==SHOWCASE_DURATION||!validProof(e.render)||!Number.isFinite(e.render.end_motion_delta)||e.render.end_motion_delta<=.2||!validJpeg(full,1920,1080,MAX_FULL)||!validJpeg(thumb,384,216,MAX_THUMB))throw Error('Invalid output: '+e.slug);
  Object.assign(e,{full_sha256:digest(full),thumb_sha256:digest(thumb),thumb:thumb.toString('base64')});images.push([fullName(e),full]);
 }
 const review=fs.readFileSync(path.join(tmp,'review.jpg')),story=fs.readFileSync(path.join(tmp,'storyboard.jpg'));if(!validJpeg(review,1536,1220,MAX_FULL)||!validJpeg(story,1152,17*244,4*MAX_FULL))throw Error('Invalid review contact sheet');
 if(!assertDirectoryChain(root,path.dirname(out)))throw Error('Private backup directory unavailable');
 if(!assertDirectoryChain(root,out))fs.mkdirSync(out);
 if(!assertDirectoryChain(root,out)||fs.realpathSync(out)!==out)throw Error('Unsafe poster directory');
 for(const [name,bytes] of images)write(path.join(out,name),bytes);
 write(path.join(out,'Artistic-Showcase-Poster-Review.jpg'),review);
 write(path.join(out,'Artistic-Showcase-Motion-Review.jpg'),story);
 // Publish only after every frame passed. A failed run does not replace the prior manifest.
 write(path.join(out,'posters.json'),JSON.stringify({schema:'myway-original-engine-posters-v1',created_at:new Date().toISOString(),entries},null,2));
 console.log('PASS 17 original animated showcases: native 1920x1080, 384x216 thumbnails, start/hero/end motion and reverse seek verified.');
 console.log('Review sheet: '+path.join(out,'Artistic-Showcase-Poster-Review.jpg'));
 console.log('Motion review: '+path.join(out,'Artistic-Showcase-Motion-Review.jpg'));
 console.log('49 reviewed publisher originals and Signal Desk unchanged. Reopen Learning Space to load the new previews.');
}catch(e){console.error('Artistic showcase preparation stopped: '+e.message);process.exitCode=1;}
finally{if(tmp)fs.rmSync(tmp,{recursive:true,force:true,maxRetries:6,retryDelay:150});console.log('Paid model calls: 0. Estimated paid API cost: $0.00 USD.');}
