import fs from 'node:fs';
import {digest,SHA} from './registry-core.mjs';
import {safePath} from './local-evidence.mjs';
export function verifyBaseline(root,index){
 if(!index||!Array.isArray(index.files)||index.files.length>10000)throw Error('Invalid baseline index');
 const stats={total:index.files.length,exact:0,bom_only:0,unresolved:0},errors=[],seen=new Set();
 for(const row of index.files){
  if(typeof row.path!=='string'||!SHA.test(row.sha256)||seen.has(row.path))throw Error('Invalid baseline row');seen.add(row.path);
  try{const f=safePath(root,row.path),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>32*1024*1024)throw Error('unsafe');
   const text=fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
   if(digest(text)===row.sha256)stats.exact++;
   else if(text.startsWith('\uFEFF')&&digest(text.slice(1))===row.sha256)stats.bom_only++;
   else{stats.unresolved++;errors.push(row.path);}
  }catch{stats.unresolved++;errors.push(row.path);}
 }
 return {...stats,errors};
}
