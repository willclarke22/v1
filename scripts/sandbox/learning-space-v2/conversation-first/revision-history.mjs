import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';

export function history95(dir,id,version,entries){
 assert(/^[0-9a-f-]{36}$/i.test(id)&&/^[a-f0-9]{64}$/.test(version),'Invalid film identity');
 const folder=path.join(dir,'revision-state-63595'),file=path.join(folder,id+'-'+version+'.json');
 const rows=[{key:'original',parent:null,label:'Original'},...entries.filter(e=>e.version===version&&e.source&&!e.error).map(e=>({
  key:e.key,parent:e.parent||'original',scope:e.scope,label:e.summary||e.area?.note||'Visual edit',at:e.at,usd:e.metrics?.usd,ms:e.metrics?.ms
 }))];
 const find=key=>rows.find(r=>r.key===key);
 let current='original',preferred={};
 if(fs.existsSync(file)){
  assert(fs.lstatSync(folder).isDirectory()&&fs.lstatSync(file).isFile());
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  if(find(data.current))current=data.current;
  preferred=data.preferred||{};
 }
 function view(key=current){
  const row=find(key);assert(row,'Revision unavailable');
  const children=rows.filter(r=>r.parent===key);
  const redo=children.find(r=>r.key===preferred[key])??children.at(-1);
  return {current,key,rows,undo:row.parent,redo:redo?.key||null}
 }
 function choose(expected,key){
  assert(expected===current,'Revision changed in another player. Reopen the film.');
  const row=find(key);assert(row,'Revision unavailable');
  if(find(current).parent===key)preferred[key]=current;
  if(row.parent)preferred[row.parent]=key;
  fs.mkdirSync(folder,{recursive:true});assert(fs.lstatSync(folder).isDirectory());
  const tmp=file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify({current:key,preferred}),{flag:'wx',mode:0o600});
  fs.renameSync(tmp,file);current=key;
  return view()
 }
 return {view,choose}
}
