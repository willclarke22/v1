import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const ui=read('../../../../ui/learning-space-v2/learning-space.tsx');
const hook=read('../../../../ui/learning-space-v2/unified-first.tsx');
const service=read('./service.mjs');
const shared=['a','b'].map(c=>'live-'+c.repeat(32));
const legacyCatalog=[...shared,'old-only'].map(id=>({id,title:'Original',chapterCount:99,live:true}));
const saved=[...shared,'cf-1'].map((id,i)=>({id,title:'Independent '+i,linked:false,chapterCount:i?1:3,chapters:Array.from({length:i?1:3},(_,j)=>({id:id+'-'+j}))}));
const rows=[...saved,{...saved[0],id:'linked',linked:true},{...saved[1],id:'empty',chapters:[]}];
const source=JSON.stringify([rows,legacyCatalog]);
function catalog(enabled,state){
 const items=vm.runInNewContext(hook.match(/const items=(useMemo\(.*\));/)[1],{state,solo:false,empty:[],useMemo:fn=>fn()});
 return vm.runInNewContext(ui.match(/const catalog:CatalogItem\[\]=([^;]+);/)[1],{cf:{enabled,items},legacyCatalog});
}
assert.deepEqual([...catalog(true,undefined)],[]);
assert.deepEqual([...catalog(true,{catalog:rows})],saved);
assert.equal(catalog(false,{catalog:rows}),legacyCatalog);
assert.equal(JSON.stringify([rows,legacyCatalog]),source);
const guard=vm.runInNewContext(service.slice(service.indexOf('function retirement1053'),service.indexOf('async function route55'))+'\nretirement1053',{assert,check:assert});
for(const p of ['/cf/route','/cf/layout']){
 const x={items:saved,current:'old-only'};
 guard(p,x,rows);assert.equal(x.current,'');
 for(const t of [legacyCatalog[2],rows[3],rows[4]])assert.throws(()=>guard(p,{items:[t]},rows),/Topic list changed/);
 guard(p,{items:[]},[]);
}
for(const p of ['/cf/memory','/cf/start']){
 for(const topic of [...shared,'cf-1',''])guard(p,{topic,context:[],contextConsent:false},rows);
 for(const x of [{topic:'old-only'},{topic:shared[0],linked:'Original'},{topic:shared[1],context:[{}]}])assert.throws(()=>guard(p,x,rows),/Topic list changed/);
}
assert(!hook.includes('8880/live/journey-history'));
assert(hook.includes('const destinations=items;')&&hook.includes('const candidates=destinations.map'));
assert(!ui.includes('Open previous Learning Space experience'));
assert(ui.includes('!cf.enabled&&!!replayTopic.activeExperienceId?<SavedExperience'));
assert(ui.includes('spheres={cf.enabled&&!cf.solo?cf.items:[]}'));
assert(service.includes('retirement1053(p,x,manager.status().catalog)'));
console.log('PASS 6351053 independent chapters, shared IDs, empty startup, legacy exclusion, stale requests and context refusal');
