import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {remove103,recover103} from './delete-topic.mjs';
import {automaticA2} from './automatic-a2.mjs';
const d=fs.mkdtempSync(path.join(os.tmpdir(),'topic-delete-')),f=n=>path.join(d,n);
function put(n,x){fs.mkdirSync(path.dirname(f(n)),{recursive:true});fs.writeFileSync(f(n),JSON.stringify(x))}
try{
 const a=randomUUID(),b=randomUUID(),c=randomUUID(),topic='cf-'+a,title='Physics',chapters=[a,b],x={topic,title,chapters,confirm:true},cat=[{id:topic,title,chapters:chapters.map(id=>({id}))}];
 const saved='film-abc/test.wav';put(saved,42);
 const sha=createHash('sha256').update('42').digest('hex');
 for(const id of [a,b,c]){
  put('journeys/'+id+'.json',{id,topic:id===c?'cf-'+c:topic,phase:'saved',film:id===a?{speech:{clips:[{saved,sha,url:'/clips/a'}]}}:{}});
  put('visual-edits-63594/'+id+'-edit.json',{id});
  put('observations-63561/'+id+'.json',{id})
 }
 put('automatic-a2-63572/'+a+'.json',{id:a,at:Date.now(),topic,question:'private',metrics:{usd:.03}});
 put('positions-6355.json',{[topic]:[0,0,0],other:[1,2,3]});
 put('journey-index-6359.jsonl','private');
 for(const bad of [{confirm:false},{chapters:[a]},{topic:'../bad'},{title:'different'}])assert.throws(()=>remove103(d,{...x,...bad},cat,()=>({})));
 assert.throws(()=>remove103(d,x,[{...cat[0],linked:true}],()=>({})));
 assert.throws(()=>remove103(d,x,cat,()=>{throw Error('forced')}),/forced/);
 assert(fs.existsSync(f(saved))&&fs.existsSync(f('journeys/'+a+'.json')));
 remove103(d,x,cat,()=>({}));
 recover103(d);
 assert(!fs.existsSync(f(saved))&&!fs.existsSync(f('journey-index-6359.jsonl')));
 for(const id of [a,b,c])for(const n of ['journeys/'+id+'.json','observations-63561/'+id+'.json','visual-edits-63594/'+id+'-edit.json'])assert.equal(fs.existsSync(f(n)),id===c);
 assert.deepEqual(JSON.parse(fs.readFileSync(f('positions-6355.json'))),{other:[1,2,3]});
 const auto=automaticA2({dir:d});assert(!auto.broken);assert(!JSON.stringify(auto.summary()).includes('private'));
 put('.topic-delete-103/plan',['journeys/'+c+'.json']);
 fs.renameSync(f('journeys/'+c+'.json'),f('.topic-delete-103/0'));
 recover103(d);assert(fs.existsSync(f('journeys/'+c+'.json')));
 console.log('PASS 635103 confirmation, stale and linked refusal, rollback, chapter isolation, edits, audio, A2 and pins')
}finally{fs.rmSync(d,{recursive:true,force:true})}
