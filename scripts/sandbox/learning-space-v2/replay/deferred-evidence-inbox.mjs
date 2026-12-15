// Single bridge owner. Each newly accepted observation gets its own durable receipt.
// Existing array inboxes remain readable and drain before newer receipts.
import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';import {isDeepStrictEqual} from 'node:util';
const LIMIT=2500, MAX=32*1024*1024, NAME=/^([0-9]{12})\.json$/;
function checked(file,kind){const s=fs.lstatSync(file);if(s.isSymbolicLink()||fs.realpathSync(file)!==file||!(kind==='dir'?s.isDirectory():s.isFile()))throw Error('Invalid deferred evidence path');return s;}
function read(file){const s=checked(file,'file');if(s.size>MAX)throw Error('Invalid deferred evidence size');return {row:JSON.parse(fs.readFileSync(file,'utf8')),size:s.size};}
function write(file,value){const temp=file+'.'+randomUUID()+'.tmp';const b=Buffer.from(JSON.stringify(value));let fd;try{fd=fs.openSync(temp,'wx',0o600);fs.writeFileSync(fd,b);fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(temp,file);}finally{if(fd!==undefined)fs.closeSync(fd);if(fs.existsSync(temp))fs.unlinkSync(temp);}return b.length;}
export function createDeferredEvidenceInbox(sessionDir){
 const legacy=path.join(sessionDir,'deferred-evidence.json'),spool=path.join(sessionDir,'deferred-evidence-v2');let loaded=false,rows=[],index=new Map(),next=1,total=0;
 function add(row,file,size){if(!row||typeof row.client_event_id!=='string'||index.has(row.client_event_id))throw Error('Invalid or duplicate deferred evidence identity');const entry={row,file,size};rows.push(entry);index.set(row.client_event_id,entry);total+=size;}
 function load(){if(loaded)return;rows=[];index=new Map();total=0;next=1;if(fs.existsSync(sessionDir))checked(sessionDir,'dir');if(fs.existsSync(legacy)){const {row}=read(legacy);if(!Array.isArray(row)||row.length>LIMIT)throw Error('Invalid legacy deferred evidence inbox');for(const r of row)add(r,legacy,Buffer.byteLength(JSON.stringify(r)));}
  if(fs.existsSync(spool)){checked(spool,'dir');for(const n of fs.readdirSync(spool).sort()){if(!NAME.test(n)){if(/^\d{12}\.json\.[a-f0-9-]{36}\.tmp$/.test(n)){checked(path.join(spool,n),'file');continue;}throw Error('Unexpected deferred evidence receipt');}const seq=Number(NAME.exec(n)[1]);next=Math.max(next,seq+1);const file=path.join(spool,n),{row,size}=read(file);add(row,file,size);}}
  if(rows.length>LIMIT||total>MAX)throw Error('Deferred evidence inbox exceeds limits');loaded=true;
 }
 function append(v){load();const prior=index.get(v.client_event_id);if(prior){const {deferred_at,...existing}=prior.row;if(!isDeepStrictEqual(existing,v))throw Error('Conflicting deferred evidence identity');return false;}
  const row={...v,deferred_at:new Date().toISOString()},size=Buffer.byteLength(JSON.stringify(row));if(rows.length>=LIMIT||total+size>MAX||next>999999999999)throw Error('Deferred evidence inbox full');if(fs.existsSync(sessionDir))checked(sessionDir,'dir');if(fs.existsSync(spool))checked(spool,'dir');else fs.mkdirSync(spool,{recursive:true});checked(sessionDir,'dir');checked(spool,'dir');const file=path.join(spool,String(next).padStart(12,'0')+'.json');if(fs.existsSync(file))throw Error('Deferred evidence sequence conflict');write(file,row);next++;add(row,file,size);return true;
 }
 function peek(){load();return rows[0]?structuredClone(rows[0].row):null;}
 function acknowledge(id){load();const first=rows[0];if(!first||first.row.client_event_id!==id)throw Error('Deferred evidence order changed');if(first.file===legacy){const current=read(legacy).row;if(!Array.isArray(current)||!isDeepStrictEqual(current,rows.filter(x=>x.file===legacy).map(x=>x.row)))throw Error('Legacy deferred evidence changed');if(current.length>1)write(legacy,current.slice(1));else fs.unlinkSync(legacy);}else{const actual=read(first.file);if(!isDeepStrictEqual(actual.row,first.row))throw Error('Deferred evidence receipt changed');fs.unlinkSync(first.file);}
  rows.shift();index.delete(id);total-=first.size;
 }
 function artisticBatch(){load();const batch=[];for(const entry of rows){if(entry.row.schema!=='myway-artistic-observation-v1'||batch.length>=16)break;const {deferred_at,...event}=entry.row;batch.push(structuredClone(event));}return batch;}
 return {append,peek,acknowledge,artisticBatch,count:()=>{load();return rows.length;}};
}
