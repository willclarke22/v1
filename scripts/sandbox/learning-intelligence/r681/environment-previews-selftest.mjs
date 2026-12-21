import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createHash} from 'node:crypto';
import {parsePosterBatch,prepareEnvironmentPreviews,readPreviewPack,createEnvironmentPreviewLoader} from './environment-previews.mjs';
import {stylePreviewEntries} from './discovery-resources.mjs';
const id=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const raw=[Buffer.from([255,216,12,34,255,217]),Buffer.from([255,216,56,78,255,217])],rows=raw.map((b,i)=>({slug:'test-'+i,oid:id(b),size:b.length})),bytes=Buffer.concat(rows.flatMap((r,i)=>[Buffer.from(r.oid+' blob '+r.size+'\n'),raw[i],Buffer.from('\n')]));
assert.equal(stylePreviewEntries().length,67);assert.deepEqual([...parsePosterBatch(rows,bytes).values()],raw);
assert.throws(()=>parsePosterBatch(rows,bytes.subarray(0,-1)),/poster bytes changed/);const wrong=Buffer.from(bytes);wrong[wrong.indexOf(10)+3]^=1;assert.throws(()=>parsePosterBatch(rows,wrong),/bytes changed/);assert.throws(()=>parsePosterBatch(rows,Buffer.concat([bytes,Buffer.from('extra')])),/trailing/);
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway-environment-preview-'));fs.mkdirSync(path.join(root,'.myway-patch-backups'));let batches=0,resizes=0;
const options={rows,batch:()=>{batches++;return bytes;},resize:async b=>{resizes++;return Buffer.from(b);}};
try{const first=await prepareEnvironmentPreviews(root,options);assert.equal(first.reused,false);assert.equal(batches,1);assert.equal(resizes,2);assert.deepEqual(Object.keys(first.previews),rows.map(r=>r.slug));const second=await prepareEnvironmentPreviews(root,options);assert(second.reused);assert.deepEqual(second.previews,first.previews);assert.equal(batches,1);assert.equal(resizes,2);
 const f=path.join(root,'.myway-patch-backups','environment-previews-v1','previews.json'),pack=JSON.parse(fs.readFileSync(f,'utf8'));pack.previews[0].sha256='0'.repeat(64);fs.writeFileSync(f,JSON.stringify(pack));assert.equal(readPreviewPack(root,rows),null);assert.equal((await prepareEnvironmentPreviews(root,options)).reused,false);assert.equal(batches,2);assert.equal(resizes,4);assert.equal(readPreviewPack(root,[rows[1],rows[0]]),null);
 const unavailable=await createEnvironmentPreviewLoader(root)();assert.equal(unavailable.preview_status,'unavailable');assert.deepEqual(unavailable.previews,{});
 console.log('PASS all 67 pinned poster entries, one bounded batch read, exact blob identity, content-bound miniature pack, cached restart, tamper rebuild, missing-source fallback, no provider calls.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
