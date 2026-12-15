import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline';

// One outstanding request at a time, no retries, no arbitrary command execution.
export function createSpeechWorker(command,args,{timeout=240000,idleMs=300000,env=process.env}={}){
 const child=spawn(command,args,{windowsHide:true,stdio:['pipe','pipe','ignore'],env});
 const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
 let pending=null,dead=false,tail=Promise.resolve(),idle=null,requests=0,coldLoads=0;
 function close(error=Error('Kokoro worker closed')){if(dead)return;dead=true;clearTimeout(idle);if(pending){clearTimeout(pending.timer);pending.reject(error);pending=null;}lines.close();child.stdin.destroy();child.stdout.destroy();child.kill();}
 child.on('error',()=>close(Error('Unable to launch local Kokoro worker')));child.on('exit',()=>close(Error('Kokoro worker exited before completing request')));child.stdin.on('error',()=>close(Error('Kokoro worker input failed')));child.stdout.on('error',()=>close(Error('Kokoro worker output failed')));
 // Bound output before readline can accumulate a malformed frame.
 let partial=0;child.stdout.prependListener('data',b=>{for(const x of b){partial=x===10?0:partial+1;if(partial>65536){close(Error('Kokoro worker response too large'));break;}}});
 lines.on('line',line=>{try{const r=JSON.parse(line);if(!pending||r.id!==pending.id||typeof r.ok!=='boolean')throw Error('Invalid Kokoro worker response');if(!r.ok)throw Error('Local Kokoro synthesis or verification failed; run Voice Lab -Smoke');const p=pending;pending=null;clearTimeout(p.timer);requests++;if(r.cold===true)coldLoads++;p.resolve(r);child.unref();child.stdin.unref?.();child.stdout.unref?.();idle=setTimeout(()=>close(),idleMs);idle.unref?.();}catch(e){close(e);}});
 function request(body){const run=tail.then(()=>{if(dead)throw Error('Kokoro worker unavailable');clearTimeout(idle);child.ref();child.stdin.ref?.();child.stdout.ref?.();return new Promise((resolve,reject)=>{const id=randomUUID(),wire=JSON.stringify({...body,id})+'\n';if(Buffer.byteLength(wire)>65536){reject(Error('Kokoro worker request too large'));return;}const timer=setTimeout(()=>close(Error('Kokoro worker timed out')),timeout);pending={id,resolve,reject,timer};child.stdin.write(wire);});});tail=run.catch(()=>{});return run;}
 return {request,close,alive:()=>!dead,metrics:()=>({requests,coldLoads})};
}
