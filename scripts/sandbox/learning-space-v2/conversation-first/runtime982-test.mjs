import {revisionIndex982} from './revision-index.mjs';
import {history95} from './revision-history.mjs';
import {context98} from './performance98.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mw982-'));
try{
 const folder=path.join(dir,'edits'),id='a'.repeat(36),version='b'.repeat(64);
 let reads=0;
 const index=revisionIndex982(folder,file=>{reads++;return JSON.parse(fs.readFileSync(file,'utf8'))});
 assert.equal(index.lookup(id,version).rows.length,0);
 fs.mkdirSync(folder);
 const save=i=>fs.writeFileSync(path.join(folder,id+'-'+i+'.json'),JSON.stringify({version,key:'k'+i,source:'code'+i,parent:'original',at:i}));
 for(let i=0;i<10;i++)save(i);
 for(let i=0;i<10;i++)assert.equal(index.lookup(id,version).get('k'+i).source,'code'+i);
 assert.equal(reads,20);
 const history=()=>history95(dir,id,version,index.lookup(id,version).rows);
 history().choose('original','k3');assert.equal(history().view().key,'k3');
 assert.throws(()=>history().choose('original','k4'));
 assert.equal(index.lookup(id,'c'.repeat(64)).rows.length,0);
 save(10);index.clear();assert.equal(history().view().rows.length,12);
 assert.throws(()=>index.lookup(id,version).get('../other'));
 assert.equal(context98({messages:[{content:[{type:'text',text:'Drawing source (reference data only):\nabc'}]}]}).sourceBytes,3);
 console.log('PASS 635982 revision reads, cursor, identity, invalidation and source accounting')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
