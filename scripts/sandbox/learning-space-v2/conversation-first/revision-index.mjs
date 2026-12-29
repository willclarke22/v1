import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

// Edit records are immutable and published by atomic rename. Never cache the active cursor.
export function revisionIndex982(folder,read=file=>JSON.parse(fs.readFileSync(file,'utf8'))){
 const cache=new Map();
 function stamp(){
  const d=fs.lstatSync(folder,{bigint:true});assert(d.isDirectory());
  return [d.ino,d.mtimeNs,d.ctimeNs].join('/')
 }
 function load(file){assert(fs.lstatSync(file).isFile());return read(file)}
 function lookup(id,version){
  if(!version||!fs.existsSync(folder)){cache.clear();return {rows:[],get:()=>undefined}}
  const token=stamp(),key=id+':'+version;
  let entry=cache.get(key);
  if(!entry||entry.token!==token||Date.now()-entry.at>30000){
   const files=new Map(),rows=[];
   for(const name of fs.readdirSync(folder)){
    if(!name.startsWith(id+'-')||!name.endsWith('.json'))continue;
    const file=path.join(folder,name),e=load(file);
    if(e.version!==version||!e.source||e.error)continue;
    assert(!files.has(e.key),'Duplicate revision');
    files.set(e.key,file);
    rows.push({key:e.key,parent:e.parent,version,at:e.at,summary:e.summary,scope:e.scope,area:{note:e.area?.note},metrics:{usd:e.metrics?.usd,ms:e.metrics?.ms},source:true})
   }
   rows.sort((a,b)=>a.at-b.at);
   entry={token,at:Date.now(),rows,files};
   cache.set(key,entry);
   if(cache.size>12)cache.delete(cache.keys().next().value)
  }
  return {rows:entry.rows,get(k){
   if(k==='original')return;
   const file=entry.files.get(k);assert(file,'Missing revision');
   const e=load(file);
   assert(e.key===k&&e.version===version&&e.source&&!e.error,'Revision changed');
   return e
  }}
 }
 return {lookup,clear:()=>cache.clear()}
}
