import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {once} from 'node:events';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const file=path.join(path.dirname(fileURLToPath(import.meta.url)),'service.mjs');
const url='http://127.0.0.1:3006';
const log=msg=>console.log(new Date().toISOString(),msg);
async function probe(){
 try{
  const r=await fetch(url+'/health',{signal:AbortSignal.timeout(2000),redirect:'error'});
  if(!r.ok||(await r.json()).release!=='635.3.2')return 'occupied';
  const c=await fetch(url+'/cf/init',{headers:{Origin:'http://127.0.0.1:3001'},signal:AbortSignal.timeout(8000),redirect:'error'});
  const data=await c.json();
  return c.ok&&data.release==='635.3.2'&&data.token&&data.voices?.off?'ready':'occupied';
 }catch(e){return e.cause?.code==='ECONNREFUSED'?'free':'occupied'}
}
let child,stopping=false;
function stop(){stopping=true;if(child&&child.exitCode===null)child.kill()}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
async function supervise(){
 // The launcher writes this signal only after assigning the supervisor to its Windows job.
 const marker=process.argv[2];
 if(!/^[a-f0-9]{32}$/.test(marker))throw Error('Use the Learning Space launcher.');
 const signal=path.resolve('.myway-patch-backups/conversation-r698c63533',marker+'.start');
 for(let i=0;i<150&&!fs.existsSync(signal);i++)await wait(100);
 if(!fs.existsSync(signal)||stopping)return;
 fs.unlinkSync(signal);
 let failures=0;
 while(!stopping){
  const state=await probe();
  if(stopping)return;
  if(state==='occupied')throw Error('Unrecognized or unresponsive listener on 3006. Left untouched.');
  if(state==='ready'){log('Reusing existing service.');do{await wait(5000)}while(!stopping&&await probe()==='ready');continue}
  if(!fs.lstatSync(file).isFile()||createHash('sha256').update(fs.readFileSync(file)).digest('hex')!=='8bcde4a4c9f4e66530ca8c1160cd2799c499a922d66043611617366ec96cb744')throw Error('Service differs from 635.3.2.');
  const start=Date.now();
  child=spawn(process.execPath,[file,'serve'],{windowsHide:true,stdio:['ignore','inherit','inherit']});
  log('Started local voice and Conversation First service PID '+child.pid);
  const [code,sig]=await once(child,'exit');child=null;
  if(stopping)return;
  if(Date.now()-start>60000)failures=0;
  log('Service ended '+(sig??code)+'. No generation will be resubmitted.');
  if(++failures>3)throw Error('Repeated startup failures. Inspect the service error log.');
  await wait(1000*2**(failures-1));
 }
}
supervise().catch(e=>{console.error(e.message);process.exitCode=1});
