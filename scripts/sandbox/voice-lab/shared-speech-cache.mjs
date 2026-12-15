import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';
const MAX_ENTRY=15*1024*1024,MAX_BYTES=512*1024*1024,MAX_ENTRIES=2048;
export function speechCache(root){
 const folder=path.join(root,'.myway-patch-backups','voice-lab-v1','shared-audio-v1');
 // No linked cache ancestors; preserve private project copies independently.
 function ready(){let p=path.resolve(root);for(const part of ['.myway-patch-backups','voice-lab-v1','shared-audio-v1']){p=path.join(p,part);try{fs.mkdirSync(p,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}const s=fs.lstatSync(p);if(s.isSymbolicLink()||!s.isDirectory())throw Error('Linked speech cache refused');}return folder;}
 function get(key){try{const f=path.join(ready(),key+'.json'),s=fs.lstatSync(f);if(s.isSymbolicLink()||!s.isFile()||s.size>MAX_ENTRY)return null;const row=JSON.parse(fs.readFileSync(f,'utf8'));if(typeof row.wav!=='string')return null;return {meta:row.meta,bytes:Buffer.from(row.wav,'base64')};}catch{return null;}}
 function put(key,meta,bytes){let temp;try{const dir=ready(),f=path.join(dir,key+'.json');const data=JSON.stringify({meta,wav:bytes.toString('base64')});if(Buffer.byteLength(data)>MAX_ENTRY)return;temp=path.join(dir,key+'.'+randomUUID()+'.tmp');fs.writeFileSync(temp,data,{flag:'wx',mode:0o600});fs.renameSync(temp,f);const rows=fs.readdirSync(dir).filter(n=>/^[a-f0-9]{64}\.json$/.test(n)).flatMap(n=>{try{const s=fs.lstatSync(path.join(dir,n));return s.isFile()&&!s.isSymbolicLink()?[{n,size:s.size,time:s.mtimeMs}]:[];}catch{return [];}}).sort((a,b)=>a.time-b.time);let size=rows.reduce((n,r)=>n+r.size,0);while(rows.length>MAX_ENTRIES||size>MAX_BYTES){const r=rows.shift();try{fs.unlinkSync(path.join(dir,r.n));}catch{}size-=r.size;}}catch{/* Shared cache is optional; never block valid project audio. */}finally{if(temp)try{fs.unlinkSync(temp);}catch{}}}
 return {get,put};
}
