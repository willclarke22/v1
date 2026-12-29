import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openArtworkLibrary} from '../replay/artwork-library.mjs';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
import {MIN_DISTANCE} from '../../../../lib/learning-space-v2/space-core.mjs';
import {pins10} from './spatial-store.mjs';

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const point=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6);
const snapshot='world-6351052.json';
function read(f){
 assert(assertDirectoryChain(path.parse(f).root,path.dirname(f))&&fs.lstatSync(f).isFile(),'Unsafe world source');
 return JSON.parse(fs.readFileSync(f,'utf8'))
}
function write(f,value){
 const tmp=f+'.'+randomUUID()+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(value),{flag:'wx',mode:0o600});
 try{fs.renameSync(tmp,f)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
}
export function capture1052(state,layout){
 assert(state.learner==='space-live'&&Array.isArray(state.topics)&&Array.isArray(state.turns),'Unexpected live state');
 assert(layout.schema==='myway-spatial-layout-v1'&&layout.topics,'Missing spatial data');
 const entries=[],positions={};
 for(const topic of state.topics){
  const id='live-'+hash([state.learner,topic.id]).slice(0,32);
  const chapters=[];
  for(const t of state.turns.filter(t=>t.topic_id===topic.id)){
   const a=state.artifacts?.[t.variants?.bx];
   if(a?.variant==='bx'&&!a.parent_id&&a.narration?.length&&a.content_sha256)chapters.push({id:a.id,root_sha256:a.content_sha256});
   const prod=t.artistic_production,m=prod?.manifest;
   if(prod?.status==='ready'&&m&&m.learning_turn_id===t.id&&m.learning_topic_id===topic.id&&m.project_id===prod.project_id&&m.artifact_sha256)chapters.push({id:m.project_id,root_sha256:m.artifact_sha256})
  }
  const pin=layout.topics['local-'+id]?.position;
  if(point(pin))positions[id]=pin;
  entries.push({id,live:true,topicId:topic.id,chapters})
 }
 return {schema:1052,entries,positions}
}
export function seed1052(dir){
 const f=path.join(dir,snapshot),base=path.dirname(dir);
 if(fs.existsSync(f)){assert(read(f).schema===1052);console.log('Existing independent world retained');return}
 const legacy=path.join(base,'r693a-live','real','space-live');
 const data=capture1052(read(path.join(legacy,'state.json')),read(path.join(legacy,'spatial-layout-v1.json')));
 const library=openArtworkLibrary(path.join(base,'sphere-artwork-v1'));
 assert(library,'Artwork library unavailable');
 const catalog=library.catalog(data.entries);
 const linked=new Set();
 const folder=path.join(dir,'journeys');
 for(const n of fs.readdirSync(folder).filter(n=>/^[a-f0-9-]{36}\.json$/.test(n))){
  const r=read(path.join(folder,n));
  if(r.phase==='saved'&&r.topic?.startsWith('live-'))linked.add(r.topic)
 }
 for(const key of linked){
  assert(point(data.positions[key]),'Missing original position for a shared topic. No import performed.');
  assert(data.entries.find(t=>t.id===key)?.chapters.length,'Missing original chapter identity. No import performed.')
 }
 for(const a of Object.values(catalog))for(const w of a.widths)assert(library.texture(data.entries,a.id,w));
 assert(Object.keys(catalog).length||!data.entries.length,'No published artwork matched. Retain original data.');
 assert(assertDirectoryChain(path.parse(dir).root,dir));
 write(f,data);
 console.log('PASS independent world:',Object.keys(catalog).length,'published assignments,',Object.keys(data.positions).length,'positions,',linked.size,'shared topics,',Array.from(linked).filter(k=>catalog[k]).length,'shared with published artwork')
}
export function world1052(dir){
 const f=path.join(dir,snapshot),data=fs.existsSync(f)?read(f):{schema:1052,entries:[],positions:{}};
 assert(data.schema===1052&&Array.isArray(data.entries)&&data.positions);
 const library=openArtworkLibrary(path.join(path.dirname(dir),'sphere-artwork-v1'));
 const catalog=library?.catalog(data.entries)??{};
 return {
  positions:data.positions,
  catalog:()=>({artwork:catalog,library_status:library?(library.issues.length?'ready_with_excluded_entries':'ready'):'unavailable'}),
  texture:(id,width)=>library?.texture(data.entries,id,width),
  move(x,items){
   const {id,expected,position}=x;
   assert(items.some(t=>!t.linked&&t.id===id)&&/^(cf|live)-[a-f0-9-]+$/.test(id),'Unknown topic');
   assert(point(expected)&&point(position)&&Math.abs(Math.hypot(...position.map((v,i)=>v-expected[i]))-1.5)<1e-6,'Invalid step');
   const db=pins10(path.join(dir,'positions-6355.json'));
   const all={...db.pins,...data.positions};
   assert.deepEqual(all[id],expected,'Position changed. Reload the space.');
   for(const [key,v] of Object.entries(all))if(key!==id&&point(v))assert(Math.hypot(...v.map((n,i)=>n-position[i]))>=MIN_DISTANCE-1e-7,'Move would overlap another sphere');
   if(Object.hasOwn(data.positions,id)){
    write(f,{...data,positions:{...data.positions,[id]:position}});data.positions[id]=position
   }else{db.pins[id]=position;db.save(true)}
   return {id,position}
  }
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)&&process.argv[2]==='import')seed1052(path.resolve('.myway-patch-backups/conversation-r698c6353'));
