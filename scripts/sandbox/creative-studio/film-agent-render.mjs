import {runBrowserJob} from './render-worker.mjs';
// Only trusted local browser runner is spawned; no model-generated shell or Python.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {randomBytes,createHash} from 'node:crypto';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {renderDiagnostic} from './film-working-context.mjs';
import {nativeScreen,nativeFrame} from '../learning-intelligence/r681/native-scene.mjs';import {expandedFrame,expandedIdentity,expandedStatus,loadExpanded} from './expanded.mjs';import {loadMotion} from './motion.mjs';
export const sha=b=>createHash('sha256').update(b).digest('hex');
export function filmArtifact(source,duration,interactive=false){if(typeof source!=='string'||source.length>145000||!Number.isFinite(duration)||duration<1||duration>120)throw Error('Invalid film source or duration');const html_fragment=displayStage(source)+(interactive?`\n<script>window.mywayRender=(ctx)=>{const {time,playing}=ctx;if(${interactive}&&typeof window.renderExperience==='function'){window.renderExperience({...ctx,worldTime:ctx.worldTime??time,exploration:ctx.exploration??{allowed:false,holding:false,epoch:0}});return;}const render=typeof window.renderFilm==='function'?window.renderFilm:window.render;if(typeof render!=='function')throw Error('Define window.renderFilm(t) or window.render(t)');render(Math.max(0,Math.min(${duration},time)),playing);};</script>`:`\n<script>window.mywayRender=({time,playing})=>{const render=typeof window.renderFilm==='function'?window.renderFilm:window.render;if(typeof render!=='function')throw Error('Define window.renderFilm(t) or window.render(t)');render(Math.max(0,Math.min(${duration},time)),playing);};</script>`);const a={id:'film-research',delivery:'visual',html_fragment,narration:[{id:'film',text:'Film timeline'}],preview_actions:[]};const screen=nativeScreen(a);if(!screen.screen_pass)throw Error(screen.issues.join('; '));return a;}
export function filmRenderer(root){const motion=loadMotion(root),expanded=loadExpanded(root),status=expandedStatus(root,expanded,motion);const identity=status.passed?expandedIdentity(expanded,motion):null;return {available:status.passed,reason:status.reason,identity,frame(source,duration,channel,interactive=false){const a=filmArtifact(source,duration,interactive);return identity?expandedFrame(a,channel,motion,expanded):nativeFrame(a,channel);}};}
export async function captureFilm({frame,channel,times,duration}){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-film-agent-'));try{fs.writeFileSync(path.join(dir,'frame.html'),frame);fs.writeFileSync(path.join(dir,'job.json'),JSON.stringify({channel,times,duration}));await runBrowserJob('visual',dir);const report=JSON.parse(fs.readFileSync(path.join(dir,'report.json'),'utf8'));const image=fs.readFileSync(path.join(dir,'sheet.jpg'));if(report.passed!==true||image.length>700000||image[0]!==255||image[1]!==216)throw Error('Invalid render result');return {report,image};}catch(e){throw Error('Local browser render failed: '+renderDiagnostic(e));}finally{fs.rmSync(dir,{recursive:true,force:true});}}
export async function renderSource(renderer,source,duration,times,capture=captureFilm,interactive=false){const channel=randomBytes(16).toString('hex');const frame=renderer.frame(source,duration,channel,interactive);return capture({frame:frame.html,channel,times,duration});}
export const fixture='<canvas id="stage" width="960" height="540" style="width:100%;height:100vh"></canvas><script>const c=document.getElementById("stage").getContext("2d");window.renderFilm=t=>{c.fillStyle="#142b39";c.fillRect(0,0,960,540);c.fillStyle="#ffcf75";c.beginPath();c.arc(100+t*150,270,70,0,Math.PI*2);c.fill();};</script>';
// Continuous export is a local, deterministic capture of the saved checkpoint, not a model action.
export async function renderFilmVideo({frame,channel,duration,audio=[],narration=[],onProgress=()=>{},fps=24,timeoutMs=30*60*1000}){if(![15,24].includes(fps)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>30*60*1000)throw Error('Invalid video render settings');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-film-video-'));let timer;try{fs.writeFileSync(path.join(dir,'frame.html'),frame);const tracks=audio.map((a,i)=>{const name=`voice-${i}.wav`;fs.writeFileSync(path.join(dir,name),a.bytes);return {file:name,start:a.start,end:a.end};});fs.writeFileSync(path.join(dir,'job.json'),JSON.stringify({channel,duration,video:true,fps,tracks,narration}));const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|USERPROFILE|LOCALAPPDATA|APPDATA|HOME|LANG|LC_ALL|PLAYWRIGHT_BROWSERS_PATH|SYSTEMDRIVE)$/i.test(k)));timer=setInterval(()=>{try{const p=JSON.parse(fs.readFileSync(path.join(dir,'progress.json'),'utf8'));onProgress(p.frames,p.total);}catch{}},1000);try{await promisify(execFile)(process.env.MYWAY_PYTHON||'python',['-I','-c',"import shutil; assert shutil.which('ffmpeg'), 'FFmpeg missing on PATH'"],{env,cwd:dir,timeout:10000,windowsHide:true,maxBuffer:65536});}catch(e){throw Error('FFmpeg dependency check failed in MyWay renderer: '+renderDiagnostic(e)+'. Verify ffmpeg -version in the launch terminal and restart Studio.');}await promisify(execFile)(process.env.MYWAY_PYTHON||'python',['-I',fileURLToPath(new URL('./film-agent-render.py',import.meta.url)),dir],{env,cwd:dir,timeout:timeoutMs,windowsHide:true,maxBuffer:1024*1024});const report=JSON.parse(fs.readFileSync(path.join(dir,'report.json'),'utf8'));const file=path.join(dir,'film.mp4');if(fs.statSync(file).size>45*1024*1024)throw Error('Video exceeds 45 MiB');return {report,video:fs.readFileSync(file)};}catch(e){let diagnostic='';try{diagnostic=fs.readFileSync(path.join(dir,'ffmpeg.log'),'utf8').slice(-800);}catch{}throw Error('Local video render failed: '+(diagnostic||String(e.stderr||e.message).slice(-850)));}finally{clearInterval(timer);
 try{await fs.promises.rm(dir,{recursive:true,force:true,maxRetries:6,retryDelay:150});}
 catch(err){console.warn('Video temp cleanup incomplete',err.code,dir);}
 }}

// Scale presentation only for fixed logical 960x540 scenes with a compatible 2D transform contract.
function displayStage(source){
 const stage=/<canvas id="stage" width="960" height="540" style="[^"]*width:100%[^"]*height:100vh[^"]*"><\/canvas>/;
 if(!stage.test(source)||!source.includes("cv.getContext('2d')")||
 !source.includes('const W=960,H=540')||!source.includes('function screen(){g.setTransform(1,0,0,1,0,0);}')||
 /cv\.(width|height)|g\.(getImageData|putImageData|resetTransform|getTransform|reset)\(/.test(source))return source;
 return source.replace(stage,tag=>tag+`<script>(()=>{
 const canvas=document.getElementById('stage'),context=canvas.getContext('2d');
 const nativeSet=context.setTransform.bind(context);
 let scale=1;
 context.setTransform=function(...v){
  if(v.length===6)return nativeSet(...v.map(n=>n*scale));
  nativeSet(...v);const m=context.getTransform();
  nativeSet(m.a*scale,m.b*scale,m.c*scale,m.d*scale,m.e*scale,m.f*scale);
 };
 function resize(){
  const wanted=Math.min(innerWidth/960,innerHeight/540)*devicePixelRatio;
  const next=Math.min(2,Math.max(1,Math.ceil(wanted*4)/4));
  if(next===scale)return;
  const old=document.createElement('canvas');old.width=canvas.width;old.height=canvas.height;
  old.getContext('2d').drawImage(canvas,0,0);
  scale=next;canvas.width=960*scale;canvas.height=540*scale;
  context.scale(scale,scale);context.drawImage(old,0,0,960,540);
 }
 resize();window.addEventListener('resize',resize);
})();</script>`);
}
