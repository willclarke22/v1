import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const valid=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const read=f=>{const s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>2*1024*1024)throw Error('Invalid operation receipt');return JSON.parse(fs.readFileSync(f,'utf8'));};
export function createDeliveryOperations({dir,recover,isBusy=()=>false,isRunning=async()=>false}){
 const running=new Set();
 const file=id=>{if(!valid(id))throw Error('Invalid operation ID');return path.join(dir,'browser-operation-'+id+'.json');};
 const load=id=>{const f=file(id);if(!fs.existsSync(f))return null;const v=read(f);if(v.schema!=='myway-browser-operation-v1'||v.request_id!==id)throw Error('Invalid operation receipt identity');return v;};
 function write(v,initial=false){fs.mkdirSync(dir,{recursive:true});const f=file(v.request_id);if(initial){fs.writeFileSync(f,JSON.stringify(v),{flag:'wx',mode:0o600});return;}const tmp=f+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(v),{flag:'wx',mode:0o600});fs.renameSync(tmp,f);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}}
 const publicView=v=>v?{request_id:v.request_id,status:v.status,kind:v.kind,experience_id:v.experience_id,started_at:v.started_at,result:v.result??null,error:v.error??null}:null;
 function start(kind,scope,p,work){const id=p.request_id,old=load(id),digest=hash([kind,scope,p]);if(old){if(old.request_sha256!==digest)throw Error('Operation ID already used for a different request');return publicView(old);}if(running.size||isBusy())throw Error('Learning operation already in progress');const v={schema:'myway-browser-operation-v1',request_id:id,request_sha256:digest,kind,experience_id:scope,started_at:new Date().toISOString(),status:'running'};write(v,true);running.add(id);void(async()=>{try{const result=await work();write({...v,status:'complete',result,completed_at:new Date().toISOString()});}catch(e){try{write({...v,status:'uncertain',error:String(e.message).slice(0,400)});}catch(err){console.error('Operation receipt write failed:',err.message);}}finally{running.delete(id);}})();return publicView(v);}
 async function status(id,scope){let v=load(id);if(!v)return null;if(scope!==undefined&&v.experience_id!==scope)throw Error('Operation belongs to another experience');if(v.status==='complete'||running.has(id))return publicView(v);if(await isRunning(id))return publicView({...v,status:'running',error:null});const recovered=await recover(v);if(recovered){v={...v,status:'complete',result:recovered,error:null};write(v);}else if(v.status==='running'){v={...v,status:'uncertain',error:'Operation interrupted; inspect saved state. No automatic retry.'};write(v);}return publicView(v);}
 // Diagnostics only; a reconstructed receipt must never invent completion timing.
 function completedTiming(id,artifactId){try{const v=load(id);if(v?.status!=='complete'||v.result?.recovered===true||v.result?.delivered!==true||v.result?.artifactId!==artifactId||typeof v.completed_at!=='string')return null;const elapsed=Date.parse(v.completed_at)-Date.parse(v.started_at);return Number.isFinite(elapsed)&&elapsed>=0?{started_at:v.started_at,completed_at:v.completed_at,elapsed_ms:elapsed,boundary:'bridge_result_before_receipt_write'}:null;}catch{return null;}}
 return {start,status,completedTiming};
}
