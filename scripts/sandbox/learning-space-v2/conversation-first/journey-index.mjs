import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {visualIndex} from './visual-memory.mjs';

const digest=data=>createHash('sha256').update(data).digest('hex');
const pack=entry=>{
 const json=JSON.stringify(entry);
 return digest(json)+' '+json+'\n'
};
function stamp(file){
 const s=fs.lstatSync(file,{bigint:true});
 assert(s.isFile(),'Expected a regular journey file');
 return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':')
}
function small(r){
 const {id,order,phase,at,topic,title,linked,question,input,format,voice,parent,observe,environment,environmentLabel,error,elapsedMs,failure,continuity}=r;
 const a=r.answer,m=r.memory,f=r.film;
 return {id,order,phase,at,topic,title,linked,question,input,format,voice,parent,observe,environment,environmentLabel,error,elapsedMs,failure,continuity,
  route:r.route?{ms:r.route.ms}:undefined,
  answer:a?{kind:a.kind,text:a.text,metrics:a.metrics}:undefined,
  memory:m?{mode:m.mode,selectionMs:m.selectionMs,previewMs:m.previewMs,localReadMs:m.localReadMs,reservationDeltaUSD:m.reservationDeltaUSD}:undefined,
  film:f?{metrics:f.metrics,speech:f.speech?{ms:f.speech.ms}:null}:undefined,
  base99:visualIndex(r)?.version}
}
export function journeyIndex99(dir,valid){
 const folder=path.join(dir,'journeys'),index=path.join(dir,'journey-index-6359.jsonl');
 const records=new Map(),entries=new Map(),hot=new Map(),known=new Map();
 const stats={hits:0,rebuilds:0,loads:0,writeFailed:false};
 let dirty=false,ordered=null,topics=null;
 const file=id=>path.join(folder,id+'.json');
 fs.mkdirSync(folder,{recursive:true});assert(fs.lstatSync(folder).isDirectory());
 function read(id){
  const r=JSON.parse(fs.readFileSync(file(id),'utf8'));
  assert(r.id===id&&r.schema==='cf6353','Invalid journey record');
  if(['teacher','painting'].includes(r.phase)){r.phase='failed';r.error='Service interrupted. Check usage before submitting again.'}
  return r
 }
 try{
  stamp(index);
  for(const line of fs.readFileSync(index,'utf8').split('\n')){
   if(!line)continue;
   const json=line.slice(65);
   if(line[64]!==' '||digest(json)!==line.slice(0,64)){dirty=true;continue}
   const entry=JSON.parse(json);
   if(entry.v!==1||!valid(entry.row?.id)){dirty=true;continue}
   if(entries.has(entry.row.id))dirty=true;
   entries.set(entry.row.id,entry)
  }
 }catch{dirty=true;entries.clear()}
 for(const name of fs.readdirSync(folder)){
  if(!name.endsWith('.json')||!valid(name.slice(0,-5)))continue;
  const id=name.slice(0,-5),signature=stamp(file(id));
  let entry=entries.get(id);
  if(entry?.signature===signature)stats.hits++;
  else{
   const row=small(read(id));
   assert(stamp(file(id))===signature,'Journey changed during startup. Restart the service.');
   entry={v:1,signature,row};dirty=true;stats.rebuilds++
  }
  records.set(id,entry.row);known.set(id,signature)
 }
 if(dirty||entries.size!==records.size){
  const tmp=index+'.'+randomUUID()+'.tmp';
  try{
   if(fs.existsSync(index))stamp(index);
   const data=Array.from(records,([id,row])=>pack({v:1,signature:known.get(id),row})).join('');
   fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600});fs.renameSync(tmp,index)
  }catch{stats.writeFailed=true;try{fs.unlinkSync(tmp)}catch{}}
 }
 entries.clear();
 function all(){return ordered??=Array.from(records.values()).sort((a,b)=>a.order-b.order)}
 function topic(id){
  if(!topics){
   topics=new Map();
   for(const r of all()){
    if(!topics.has(r.topic))topics.set(r.topic,[]);
    topics.get(r.topic).push(r)
   }
  }
  return topics.get(id)||[]
 }
 function remember(r){
  hot.delete(r.id);hot.set(r.id,r);
  if(hot.size>4)hot.delete(hot.keys().next().value)
 }
 function full(row){
  if(!row||!known.has(row.id))return row;
  const id=row.id;
  assert(stamp(file(id))===known.get(id),'Journey changed on disk. Restart to refresh the index.');
  let r=hot.get(id);
  if(!r){r=read(id);stats.loads++}
  remember(r);return r
 }
 function saved(r){
  ordered=topics=null;hot.delete(r.id);known.delete(r.id);records.set(r.id,r);
  if(!['saved','failed','clarify'].includes(r.phase))return;
  try{
   const signature=stamp(file(r.id)),row=small(r);
   records.set(r.id,row);known.set(r.id,signature);remember(r);
   if(stats.writeFailed)return;
   stamp(index);
   fs.appendFileSync(index,pack({v:1,signature,row}),{mode:0o600})
  }catch{stats.writeFailed=true}
 }
 function explanation(row,active){
  if(row.phase==='saved'&&row.base99&&fs.existsSync(path.join(dir,'revision-state-63595',row.id+'-'+row.base99+'.json'))){
   return active(dir,full(row))?.film?.explanation97||row.answer?.text
  }
  return row.answer?.text
 }
 return {records,folder,all,topic,full,saved,explanation,stats}
}
