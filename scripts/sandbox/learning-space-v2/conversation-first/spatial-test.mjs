import {pins10,vectorStore10} from './spatial-store.mjs';
import {view10,read10,write10,positions10} from '../../../../ui/learning-space-v2/spatial-view.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mw10-')),f=path.join(dir,'layout.json');
try{
 fs.writeFileSync(f,JSON.stringify({one:[1,2,3],bad:[0,null,0]}));
 const a=pins10(f);assert.deepEqual(a.pins.one,[1,2,3]);assert(!a.pins.bad);
 a.pins.two=[5,6,7];a.save(true);
 fs.writeFileSync(f,'corrupt');const b=pins10(f);assert.deepEqual(b.pins,a.pins);b.save(false);
 assert.deepEqual(JSON.parse(fs.readFileSync(f,'utf8')).two,[5,6,7]);
 const cache=model=>vectorStore10(f+'.vectors',model,(model,values)=>({model,values}));
 cache('a').save(['x'],[{values:[1,0]}]);assert.deepEqual(cache('a').get('x').values,[1,0]);
 assert.equal(cache('b').get('x'),null);assert.equal(cache('a').get('changed'),null);
 const map=new Map();globalThis.localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const v={eye:[5,4,3],target:[1,2,3],up:[0,1,0],zoom:1.4,id:'topic',focus:true,prior:{distance:32,zoom:1}};
 write10('camera',v);assert.deepEqual(view10(),v);
 for(const patch of [{eye:v.target},{up:[0,0,0]},{zoom:0},{target:[Infinity,0,0]}])assert.equal(view10({...v,...patch}),null);
 write10('positions',{a:[1,2,3],b:[2]});assert.deepEqual(positions10(),{a:[1,2,3]});
 delete globalThis.localStorage;assert.equal(read10('camera'),null);write10('camera',v);
 console.log('PASS 63510 saved positions, backup recovery, vector identity, camera, zoom, focus and unavailable storage')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
