// Trusted local rendering only. No model-controlled command, arguments or executable.
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {renderDiagnostic} from './film-working-context.mjs';
const files={visual:'film-agent-render.py',interaction:'experience-inspect.py'};
const script=name=>fileURLToPath(new URL('./'+name,import.meta.url));
export function renderEnvironment(){return Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|USERPROFILE|LOCALAPPDATA|APPDATA|HOME|LANG|LC_ALL|PLAYWRIGHT_BROWSERS_PATH|SYSTEMDRIVE)$/i.test(k)));}
// Exported to exercise the protocol without installing a browser in offline installer tests.
export function createRenderWorker(command,args,{env=renderEnvironment(),timeout=90000,idleMs=300000,maxJobs=24,maxQueue=4,onResult=()=>{}}={}){
 const child=spawn(command,args,{env,windowsHide:true,stdio:['pipe','pipe','ignore']});
 let pending=null,dead=false,tail=Promise.resolve(),idle=null,buffer=Buffer.alloc(0),queued=0,completed=0;
 function close(error=Error('Local render worker closed'),graceful=false){
   if(dead)return;dead=true;clearTimeout(idle);
   if(pending){clearTimeout(pending.timer);pending.reject(error);pending=null;}
   if(graceful){child.stdin.end();const t=setTimeout(()=>child.kill(),5000);t.unref();child.once('exit',()=>clearTimeout(t));child.unref();child.stdin.unref?.();child.stdout.unref?.();}
   else{child.stdin.destroy();child.stdout.destroy();child.kill();}
 }
 child.on('error',()=>close(Error('Unable to launch local rendering worker')));
 child.on('exit',()=>close(Error('Local rendering worker exited before completing request')));
 child.stdin.on('error',()=>close(Error('Local rendering worker input failed')));
 child.stdout.on('error',()=>close(Error('Local rendering worker output failed')));
 child.stdout.on('data',chunk=>{
   if(dead)return;
   buffer=Buffer.concat([buffer,chunk]);
   if(buffer.length>16384){close(Error('Local render worker response too large'));return;}
   let pos;while((pos=buffer.indexOf(10))>=0){
     const line=buffer.subarray(0,pos).toString('utf8');buffer=buffer.subarray(pos+1);
     try{
       const r=JSON.parse(line);
       if(!pending||r.id!==pending.id||typeof r.ok!=='boolean')throw Error('Invalid render worker response identity');
       if(!r.ok){close(Error('Local browser inspection failed: '+renderDiagnostic({message:typeof r.error==='string'?r.error:'Unknown inspection error'})),true);return;}
       if(typeof r.cold!=='boolean'||r.cold!==(completed===0)||!Number.isFinite(r.launch_ms)||r.launch_ms<0||!Number.isFinite(r.job_ms)||r.job_ms<0||!Number.isInteger(r.contexts)||r.contexts<1||r.contexts>4)throw Error('Invalid render worker metrics');
       onResult(r);const p=pending;pending=null;clearTimeout(p.timer);completed++;p.resolve(r);
       child.unref();child.stdin.unref?.();child.stdout.unref?.();
       // Retire only after queued work is drained. Each new job remains isolated.
       if(completed>=maxJobs&&queued<=1){close(undefined,true);return;}
       idle=setTimeout(()=>close(undefined,true),idleMs);idle.unref();
     }catch(e){close(e);return;}
   }
 });
 function request(kind,directory){
   if(!Object.hasOwn(files,kind)||typeof directory!=='string')return Promise.reject(Error('Invalid local inspection request'));
   if(dead||queued>=maxQueue)return Promise.reject(Error('Local rendering worker unavailable or queue full'));
   queued++;
   const run=tail.then(()=>{
     if(dead)throw Error('Local rendering worker unavailable');clearTimeout(idle);child.ref();child.stdin.ref?.();child.stdout.ref?.();
     return new Promise((resolve,reject)=>{
       const id=randomUUID(),wire=JSON.stringify({id,kind,directory})+'\n';
       if(Buffer.byteLength(wire)>16384){reject(Error('Local inspection request too large'));return;}
       const timer=setTimeout(()=>close(Error('Local browser inspection timed out')),timeout);pending={id,resolve,reject,timer};child.stdin.write(wire);
     });
   });
   const result=run.finally(()=>queued--);tail=result.catch(()=>{});return result;
 }
 return {request,close,alive:()=>!dead};
}
let worker=null,key=null;
const counters={workerStarts:0,coldLoads:0,jobs:0,contexts:0,launchMs:0,jobMs:0,failures:0,oneShotJobs:0};
export function renderWorkerMetrics(){return {...counters};}
export function closeRenderWorker(){worker?.close(undefined,true);worker=null;key=null;}
export async function runBrowserJob(kind,directory){
 if(!Object.hasOwn(files,kind))throw Error('Unknown inspection kind');
 const env=renderEnvironment(),python=process.env.MYWAY_PYTHON||'python';
 // Explicit diagnostic path; never auto-retry a failed inspection.
 if(process.env.MYWAY_RENDER_ONE_SHOT==='1'){
   await promisify(execFile)(python,['-I',script(files[kind]),directory],{env,cwd:directory,timeout:90000,windowsHide:true,maxBuffer:1024*1024});counters.oneShotJobs++;return;
 }
 const nextKey=JSON.stringify([python,env]);
 if(!worker?.alive()||key!==nextKey){
   closeRenderWorker();key=nextKey;counters.workerStarts++;
   worker=createRenderWorker(python,['-I','-u',script('render-worker.py')],{env,onResult:r=>{counters.jobs++;counters.coldLoads+=Number(r.cold);counters.contexts+=r.contexts;counters.launchMs+=r.launch_ms;counters.jobMs+=r.job_ms;}});
 }
 try{await worker.request(kind,directory);}catch(e){counters.failures++;throw e;}
}
