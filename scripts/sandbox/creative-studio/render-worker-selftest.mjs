import assert from 'node:assert/strict';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createRenderWorker,renderWorkerMetrics,closeRenderWorker} from './render-worker.mjs';
import {renderSource,filmArtifact,fixture,sha} from './film-agent-render.mjs';
import {inspectExperience} from './experience-inspect.mjs';
import {nativeFrame} from '../learning-intelligence/r681/native-scene.mjs';

// Child protocol fixture, deliberately separate from real browser benchmark.
if(process.argv.includes('--protocol-child')){
 let count=0;
 for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
   const r=JSON.parse(line);
   if(r.directory==='crash')process.exit(7);
   if(r.directory==='hang')continue;
   if(r.directory==='oversize'){process.stdout.write('x'.repeat(20000)+'\n');continue;}
   if(r.directory==='failed'){console.log(JSON.stringify({id:r.id,ok:false,error:'AssertionError: fixture rejection'}));continue;}
   if(r.directory==='wrong-id'){console.log(JSON.stringify({id:'wrong',ok:true}));continue;}
   console.log(JSON.stringify({id:r.id,ok:true,cold:count++===0,launch_ms:0,job_ms:1,contexts:r.kind==='visual'?1:2}));
 }
 process.exit(0);
}
const children=[];
function worker(opts={}){const w=createRenderWorker(process.execPath,[fileURLToPath(import.meta.url),'--protocol-child'],{timeout:2000,idleMs:2000,...opts});children.push(w);return w;}
try{
 const w=worker();const results=await Promise.all([w.request('visual','a'),w.request('interaction','b'),w.request('visual','c')]);assert.deepEqual(results.map(x=>x.cold),[true,false,false]);assert.deepEqual(results.map(x=>x.contexts),[1,2,1]);assert(w.alive());
 await assert.rejects(w.request('arbitrary','a'),/Invalid/);assert(w.alive());
 for(const [mode,regex] of [['crash',/exited/],['wrong-id',/identity/],['oversize',/too large/],['failed',/fixture rejection/]]){
   const x=worker();await assert.rejects(x.request('visual',mode),regex);assert(!x.alive());await assert.rejects(x.request('visual','a'),/unavailable/);
 }
 const slow=worker({timeout:250});await assert.rejects(slow.request('visual','hang'),/timed out/);assert(!slow.alive());
 const queue=worker({maxQueue:1});const first=queue.request('visual','a');await assert.rejects(queue.request('interaction','b'),/queue full/);await first;
 const recycle=worker({maxJobs:2});await recycle.request('visual','a');await recycle.request('interaction','b');assert(!recycle.alive());
 const idle=worker({idleMs:25});await idle.request('visual','a');await new Promise(r=>setTimeout(r,80));assert(!idle.alive());
 console.log('PASS persistent render worker protocol: ordered jobs, cold/warm identity, queue bound, malformed/oversize response, rejected job, crash, timeout, retirement and idle shutdown; no automatic retry.');
}finally{for(const w of children)w.close();}

if(process.argv.includes('--browser')){
 const renderer={frame:(source,duration,channel,interactive)=>nativeFrame(filmArtifact(source,duration,interactive),channel)};
 const source='<div id="world" style="position:fixed;inset:0;background:#294c60"><div id="thing" style="position:absolute;top:40%;height:20%;width:20%;background:#efb565;touch-action:none"></div></div><script>'+`let ctx=null,pos=.2,epoch=-1;const el=document.getElementById('thing');window.renderExperience=c=>{ctx=c;if(epoch!==c.exploration.epoch){epoch=c.exploration.epoch;pos=.2;}el.style.left=(pos*100)+'%';};window.mywaySnapshot=()=>({pos});el.addEventListener('pointerdown',e=>{if(ctx?.exploration.holding)el.setPointerCapture(e.pointerId);});el.addEventListener('pointerup',e=>{if(!ctx?.exploration.holding)return;pos=e.clientX/innerWidth;window.mywayRecord('scene_action',{kind:'moved',interactionId:'move',cueId:ctx.cueId,epoch:ctx.exploration.epoch,value:{pos}});});`+'</script>';
 const timeline={duration:35,narration:[{id:'line1',start:0,end:15,text:'Explore.'},{id:'line2',start:15,end:35,text:'Continue.'}],explorations:[{id:'move',cue:1,prompt:'Move the object',event:'moved',gesture:'drag',x:.3,y:.5,to_x:.6,to_y:.5,key:''}]};
 const visual=()=>renderSource(renderer,fixture,2,[0,1,2]);
 const interaction=()=>inspectExperience({renderer,source,timeline});
 const prior=process.env.MYWAY_RENDER_ONE_SHOT;
 async function timed(fn){const start=performance.now();const result=await fn();return {result,ms:Math.round(performance.now()-start)};}
 try{
   process.env.MYWAY_RENDER_ONE_SHOT='1';const coldV=await timed(visual),coldI=await timed(interaction);
   delete process.env.MYWAY_RENDER_ONE_SHOT;
   const warmV=await timed(visual),warmI=await timed(interaction),againI=await timed(interaction),againV=await timed(visual);
   for(const [a,b] of [[coldV,warmV],[coldI,warmI],[coldI,againI],[coldV,againV]]){
     assert.deepEqual(a.result.report,b.result.report);assert.equal(sha(a.result.image),sha(b.result.image));
   }
   assert.deepEqual(warmI.result.report.tests[0].before,againI.result.report.tests[0].before);
   const metrics=renderWorkerMetrics();assert.equal(metrics.workerStarts,1);assert.equal(metrics.coldLoads,1);assert.equal(metrics.jobs,4);assert.equal(metrics.contexts,4);assert.equal(metrics.oneShotJobs,2);
   console.log('RENDER WORKER BENCHMARK '+JSON.stringify({oneShotVisualMs:coldV.ms,oneShotInteractionMs:coldI.ms,warmFirstVisualMs:warmV.ms,warmInteractionMs:warmI.ms,warmRepeatInteractionMs:againI.ms,warmRepeatVisualMs:againV.ms,...metrics}));
   // Generated error must fail, then a new explicit inspection starts a clean browser.
   await assert.rejects(()=>renderSource(renderer,'<script>window.renderFilm=()=>{throw Error("fixture failure")}</script>',2,[0]));
   const recovered=await visual();assert.equal(sha(recovered.image),sha(coldV.result.image));assert.equal(renderWorkerMetrics().workerStarts,2);assert.equal(renderWorkerMetrics().coldLoads,2);
   console.log('PASS real Chromium: matched cold/warm reports and JPEG hashes, independent gesture state, failed scene refusal, next explicit request recovers in a new process.');
 }finally{closeRenderWorker();if(prior===undefined)delete process.env.MYWAY_RENDER_ONE_SHOT;else process.env.MYWAY_RENDER_ONE_SHOT=prior;}
}
