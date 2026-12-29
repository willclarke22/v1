import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {snapshot1054,loadRoots1054} from './runtime1054.mjs';
import {pilotMedia} from '../replay/pilot-media.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const ui=f=>read('../../../../ui/learning-space-v2/'+f+'.tsx');
const space=ui('learning-space'),hook=ui('unified-first'),service=read('./service.mjs');
const decision=space.match(/function legacyRuntime1054\(\)\{[^}]+\}/)[0];
const solo=hook.match(/export const inConversation=([^;]+);/)[1];
for(const [search,expected] of [['',false],['?cf=1',false],['?legacy=1',true],['?cf=1&legacy=1',false],['?view=3d',false]]){
 const location={origin:'http://127.0.0.1:3001',search};
 assert.equal(vm.runInNewContext('const inConversation='+solo+';'+decision+';legacyRuntime1054()',{window:{location},location,URLSearchParams}),expected);
}
assert.equal(space.split('if(!legacyRuntime1054())return;const ctrl=').length,3);
assert(space.includes('if(independent1052||!live?.enabled||!live.token)return;'));
assert(space.includes('cf.enabled?source')&&space.includes('&&cf.canSend:'));
assert(space.includes('independent={independent1052}')&&ui('model-a2-panel').includes('if(independent||!enabled||!token)return;'));
assert(space.includes('/cf/history?topic=')&&space.includes('cf1054:'));
assert(ui('pilot-film').includes('3006/cf/pilot-'));
assert(!service.includes(':8880')&&!hook.includes(':8880'));
const media=service.slice(service.indexOf("  if(req.method==='GET'&&(p==='/cf/pilot-poster'"),service.indexOf("  if(req.method==='GET'&&p==='/cf/artwork-texture'"));
assert(media.length>100&&service.indexOf("if(req.headers['x-myway']!==token)")>0&&service.indexOf(media)>service.indexOf("if(req.headers['x-myway']!==token)"));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway54-'));
try{
 const dir=path.join(root,'cf'),folder=path.join(dir,'journeys'),legacy=path.join(root,'r693a-live/real/space-live');
 fs.mkdirSync(folder,{recursive:true});fs.mkdirSync(legacy,{recursive:true});
 const put=(file,x)=>fs.writeFileSync(file,JSON.stringify(x));
 const entries=['a','b','c'].map(topicId=>({topicId,id:'live-'+topicId.repeat(32)}));
 put(path.join(dir,'world-6351052.json'),{schema:1052,entries});
 for(const t of entries.slice(0,2))put(path.join(folder,t.topicId.repeat(36)+'.json'),{phase:'saved',topic:t.id});
 const file=path.join(legacy,'state.json');
 put(file,{learner:'space-live',mode:'real',records:[],observations:[]});
 const before=fs.readFileSync(file);
 assert.deepEqual(await snapshot1054(dir),[]);assert.deepEqual(before,fs.readFileSync(file));
 fs.rmSync(legacy,{recursive:true});assert.deepEqual(await snapshot1054(dir),[]);
 const shared={rootId:'r',source:'learner',status:'supported',summary:'Shared',topicIds:entries.slice(0,2).map(t=>'local-'+t.id),evidenceIds:['e']};
 put(path.join(dir,'shared-roots-6351054.json'),{schema:1054,roots:[shared]});
 assert.deepEqual(loadRoots1054(dir),[shared]);
 put(path.join(dir,'shared-roots-6351054.json'),{schema:1054,roots:[{...shared,topicIds:['wrong']}]});
 assert.throws(()=>loadRoots1054(dir));
 const run=async(kind,slug,reader)=>vm.runInNewContext('(async()=>{'+media+'})()',{
  req:{method:'GET'},p:'/cf/pilot-'+kind,u:{searchParams:new URLSearchParams({slug})},root,
  pilotMedia:reader,environments:{blueprint:true},send:(code,type)=>code+' '+type,reply:code=>code});
 assert.equal(await run('poster','blueprint',async()=>Buffer.from('x')),'200 image/jpeg');
 assert.equal(await run('movie','blueprint',async()=>Buffer.from('x')),'200 video/mp4');
 assert.equal(await run('movie','other',async()=>Buffer.from('x')),404);
 assert.equal(await run('poster','blueprint',pilotMedia),404);
}finally{fs.rmSync(root,{recursive:true,force:true})}
console.log('PASS 6351054 startup modes, panel wiring, local relationship snapshot, preview routing and missing media refusal');
