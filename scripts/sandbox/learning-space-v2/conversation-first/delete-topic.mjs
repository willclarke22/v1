import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const journal='.topic-delete-103';
const exists=f=>!!fs.lstatSync(f,{throwIfNoEntry:false});
function file(dir,rel){
 const parts=rel.split('/');
 assert(parts.every(p=>/^[a-zA-Z0-9_.-]+$/.test(p)&&p!=='.'&&p!=='..'));
 let f=dir;
 for(const p of parts){
  assert(fs.lstatSync(f).isDirectory(),'Unsafe topic directory');
  f=path.join(f,p)
 }
 if(exists(f))assert(fs.lstatSync(f).isFile(),'Unsafe topic file');
 return f
}
export function recover103(dir){
 const tmp=path.join(dir,journal);
 if(!exists(tmp))return;
 assert(fs.lstatSync(tmp).isDirectory());
 assert(fs.readdirSync(tmp).every(n=>/^(prepare|done|plan|[0-9]+)$/.test(n)),'Unexpected files in topic transaction');
 if(!exists(file(tmp,'done'))&&exists(file(tmp,'plan'))){
  const plan=read(file(tmp,'plan'));
  for(const [i,rel] of plan.entries()){
   assert(/^(journey-index-6359.jsonl|positions-6355\.json(?:\.bak)?|(?:journeys|observations-63561|playback-63532|selections-63593|revision-state-63595|visual-questions-63596|visual-edits-63594|automatic-a2-63572|investigations-63571)\/[\w.-]+\.json|(?:film|revision-voice|replay)-[\w-]+\/[\w./-]+\.wav)$/i.test(rel));
   const backup=file(tmp,String(i));
   if(exists(backup))fs.renameSync(backup,file(dir,rel))
  }
 }
 for(const n of fs.readdirSync(tmp).filter(n=>n!=='done'))fs.unlinkSync(file(tmp,n));
 if(exists(file(tmp,'done')))fs.unlinkSync(file(tmp,'done'));
 fs.rmdirSync(tmp)
}
export function remove103(dir,x,catalog,rebuild){
 const topic=x.topic;
 assert(typeof topic==='string'&&topic.startsWith('cf-')&&uuid.test(topic.slice(3))&&x.confirm===true,'Confirm a Conversation First topic');
 const item=catalog.find(t=>t.id===topic);
 assert(item&&!item.linked&&item.title===x.title,'Topic changed. Refresh first.');
 assert.deepEqual(x.chapters,item.chapters.map(t=>t.id),'Chapters changed. Refresh first.');
 const changes=new Map(),ids=new Set(),saved=[],clips=new Map(),other=new Set();
 function scan(sub,fn){
  const folder=path.join(dir,sub);
  if(!exists(folder))return;
  assert(fs.lstatSync(folder).isDirectory());
  for(const n of fs.readdirSync(folder))if(n.endsWith('.json')){
   const rel=sub+'/'+n;
   fn(n.slice(0,-5),rel,read(file(dir,rel)))
  }
 }
 function audio(data,owned){
  if(!data||typeof data!=='object')return;
  if(typeof data.saved==='string'&&typeof data.sha==='string'&&data.url?.startsWith?.('/clips/')){
   const rel=data.saved.replaceAll('\\','/');
   if(owned)clips.set(rel,data.sha);else other.add(rel)
  }
  for(const child of Object.values(data))audio(child,owned)
 }
 scan('journeys',(id,rel,r)=>{
  const own=r.topic===topic;
  audio(r.film?.speech,own);
  if(!own)return;
  assert(uuid.test(id)&&id===r.id&&!r.linked);
  if(r.phase==='saved')saved.push(id);
  ids.add(id);changes.set(rel,null)
 });
 assert.deepEqual(saved.sort(),[...x.chapters].sort(),'Topic files changed');
 assert(saved.length);
 for(const sub of ['observations-63561','playback-63532','selections-63593','revision-state-63595','visual-questions-63596','visual-edits-63594']){
  scan(sub,(name,rel,r)=>{
   const own=ids.has(name)||name[36]==='-'&&ids.has(name.slice(0,36));
   if(sub==='visual-edits-63594')audio(r,own);
   if(own)changes.set(rel,null)
  })
 }
 for(const [rel,sha] of clips){
  if(other.has(rel)||!/^(film|revision-voice|replay)-[a-zA-Z0-9_-]+\/[a-zA-Z0-9_./-]+\.wav$/i.test(rel))continue;
  if(!fs.existsSync(path.join(dir,rel)))continue;
  const f=file(dir,rel);
  assert.equal(createHash('sha256').update(fs.readFileSync(f)).digest('hex'),sha,'Narration changed');
  changes.set(rel,null)
 }
 for(const sub of ['automatic-a2-63572','investigations-63571'])scan(sub,(id,rel,r)=>{
  if(r.topic!==topic&&!ids.has(r.sourceTurn))return;
  // Keep only anonymous cost for the hourly spending guard.
  changes.set(rel,sub==='automatic-a2-63572'&&r.state!=='deferred'&&r.at>Date.now()-3600000?
   {id,at:r.at,state:'removed',evidence:{turns:[]},reservation:r.metrics?.usd??r.reservation??.05}:null)
 });
 for(const rel of ['positions-6355.json','positions-6355.json.bak']){
  const f=file(dir,rel);
  if(exists(f)){const data=read(f);if(Object.hasOwn(data,topic)){delete data[topic];changes.set(rel,data)}}
 }
 if(exists(file(dir,'journey-index-6359.jsonl')))changes.set('journey-index-6359.jsonl',null);
 const tmp=path.join(dir,journal);
 fs.mkdirSync(tmp,{mode:0o700});
 let result;
 try{
  fs.writeFileSync(file(tmp,'prepare'),JSON.stringify([...changes.keys()]),{flag:'wx'});
  fs.renameSync(file(tmp,'prepare'),file(tmp,'plan'));
  let i=0;
  for(const [rel,value] of changes){
   const f=file(dir,rel);
   fs.renameSync(f,file(tmp,String(i++)));
   if(value)fs.writeFileSync(f,JSON.stringify(value),{flag:'wx',mode:0o600})
  }
  result=rebuild();
  fs.writeFileSync(file(tmp,'done'),'1',{flag:'wx'})
 }catch(e){recover103(dir);throw e}
 try{recover103(dir)}catch{result.cleanupPending=true}
 return result
}
