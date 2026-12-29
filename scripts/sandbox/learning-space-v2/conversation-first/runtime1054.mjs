import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
const filename='shared-roots-6351054.json';
function read(f){
 assert(assertDirectoryChain(path.parse(f).root,path.dirname(f)));
 const stat=fs.lstatSync(f);
 assert(stat.isFile()&&!stat.isSymbolicLink()&&stat.size<128*1024*1024,'Unexpected relationship input');
 return JSON.parse(fs.readFileSync(f,'utf8'));
}
export function loadRoots1054(dir){
 const f=path.join(dir,filename);
 if(!fs.existsSync(f))return [];
 const data=read(f);
 assert(data.schema===1054&&Array.isArray(data.roots)&&data.roots.every(r=>r.source==='learner'&&
  typeof r.rootId==='string'&&typeof r.summary==='string'&&Array.isArray(r.evidenceIds)&&
  ['supported','provisional'].includes(r.status)&&Array.isArray(r.topicIds)&&r.topicIds.length>=2&&
  r.topicIds.every(id=>/^local-live-[a-f0-9]{32}$/.test(id))),'Invalid saved relationship snapshot');
 return data.roots;
}
export async function snapshot1054(dir){
 const f=path.join(dir,filename);
 if(fs.existsSync(f))return loadRoots1054(dir);
 const world=read(path.join(dir,'world-6351052.json'));
 assert(world.schema===1052&&Array.isArray(world.entries));
 const ids=new Set();
 const folder=path.join(dir,'journeys');
 assert(assertDirectoryChain(dir,folder));
 for(const name of fs.readdirSync(folder)){
  if(!/^[a-f0-9-]{36}\.json$/i.test(name))continue;
  const r=read(path.join(folder,name));
  if(r.phase==='saved'&&/^live-[a-f0-9]{32}$/.test(r.topic))ids.add(r.topic);
 }
 const rows=world.entries.filter(t=>ids.has(t.id)).map(t=>({id:'local-'+t.id,topicId:t.topicId}));
 let roots=[];
 if(rows.length>=2){
  const state=read(path.resolve(dir,'../r693a-live/real/space-live/state.json'));
  assert(state.learner==='space-live'&&state.mode==='real','Unexpected original learner');
  const {spatialRoots}=await import('../replay/spatial-state.mjs');
  roots=spatialRoots(state,rows).roots;
 }
 const tmp=f+'.'+randomUUID()+'.tmp';
 try{
  fs.writeFileSync(tmp,JSON.stringify({schema:1054,roots}),{mode:0o600,flag:'wx'});
  fs.renameSync(tmp,f);
 }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
 return loadRoots1054(dir);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)&&process.argv[2]==='snapshot'){
 const rows=await snapshot1054(path.resolve('.myway-patch-backups/conversation-r698c6353'));
 console.log('PASS 6351054 local snapshot:',rows.length,'eligible shared relationships');
}
