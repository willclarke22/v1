import {history95} from './revision-history.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'versions-')),id=randomUUID(),v='1'.repeat(64);
try{
 const entries=['a','b','c'].map(key=>({key,version:v,source:'code',parent:key==='a'?undefined:'a'}));
 entries.push({key:'bad',version:v,error:'failed'});
 const read=()=>history95(dir,id,v,entries);
 assert.equal(read().view().rows.length,4);
 assert.equal(read().view('a').undo,'original');
 read().choose('original','a');read().choose('a','b');
 assert.equal(read().choose('b','a').redo,'b');
 read().choose('a','c');assert.equal(read().view().undo,'a');
 assert.equal(read().choose('c','a').redo,'c');
 assert.throws(()=>read().choose('c','original'));
 assert.throws(()=>read().choose('a','bad'));
 assert.equal(read().view('b').key,'b');
 assert.equal(read().view().current,'a');
 assert.equal(history95(dir,id,'2'.repeat(64),entries).view().rows.length,1);
 console.log('PASS legacy edits, persistence, branches, redo, failed edit, stale player and film isolation');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
