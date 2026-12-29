import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {world1052,seed1052,capture1052} from './world1052.mjs';
import {pins10} from './spatial-store.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'mw-world-')),dir=path.join(root,'conversation-r698c6353');
const put=(name,v)=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.isBuffer(v)?v:JSON.stringify(v))};
const sha=b=>createHash('sha256').update(b).digest('hex');
try{
 const key='live-'+sha(JSON.stringify(['space-live','t1'])).slice(0,32);
 const chapter='film-'+'a'.repeat(32),hash=sha('art'),id=chapter+'-'+hash.slice(0,16),data=Buffer.from([255,216,255,217]),source=Buffer.from('test');
 const layout={schema:'myway-spatial-layout-v1',topics:{['local-'+key]:{position:[1,2,3]}}};
 const state={learner:'space-live',topics:[{id:'t1'}],turns:[{id:'turn',topic_id:'t1',artistic_production:{status:'ready',project_id:chapter,manifest:{learning_topic_id:'t1',learning_turn_id:'turn',project_id:chapter,artifact_sha256:hash}}}]};
 const art='sphere-artwork-v1/',base='artwork/'+id+'/';
 put(art+base+'source.js',source);put(art+base+'texture-256.jpg',data);
 put(art+'manifest.json',{schema:'myway-private-artwork-library-v1',entries:[{kind:'model-b',id,name:'Test design',source_path:base+'source.js',source_sha256:sha(source),source_chapter_id:chapter,source_topic_id:'t1',source_chapter_sha256:hash,progressive:true,textures:[{width:256,height:128,bytes:data.length,path:base+'texture-256.jpg',sha256:sha(data)}]}]});
 put('r693a-live/real/space-live/state.json',state);put('r693a-live/real/space-live/spatial-layout-v1.json',layout);
 put('conversation-r698c6353/journeys/12345678-1234-4567-8901-123456789012.json',{phase:'saved',topic:key});
 seed1052(dir);
 fs.renameSync(path.join(root,'r693a-live'),path.join(root,'offline'));
 const w=world1052(dir);assert.equal(w.catalog().artwork[key].id,id);assert.deepEqual(w.texture(id,256),data);
 assert.deepEqual(w.positions[key],[1,2,3]);
 const x={id:key,expected:[1,2,3],position:[2.5,2,3]},items=[{id:key}];
 assert.throws(()=>w.move(x,[]));w.move(x,items);assert.throws(()=>w.move(x,items));
 assert.deepEqual(world1052(dir).positions[key],x.position);
 const cf='cf-12345678-1234-4567-8901-123456789012',file=path.join(dir,'positions-6355.json');
 const db=pins10(file);db.pins[cf]=[7,2,3];db.save(true);
 assert.throws(()=>w.move({id:cf,expected:[7,2,3],position:[5.5,2,3]},[{id:cf}]),/overlap/);
 w.move({id:cf,expected:[7,2,3],position:[8.5,2,3]},[{id:cf}]);assert.deepEqual(pins10(file).pins[cf],[8.5,2,3]);
 put(art+base+'texture-256.jpg',Buffer.from([255,216,0,217]));assert.throws(()=>w.texture(id,256));
 console.log('PASS 6351052 offline artwork and positions, restart, stale moves, overlap and damaged JPEG refusal')
}finally{fs.rmSync(root,{recursive:true,force:true})}
