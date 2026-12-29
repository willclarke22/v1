import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MIN_DISTANCE,MINILM_MODEL,FIXTURE_MODEL,embeddingText,normalizeEmbedding,cosine,nearestNeighbors,placeTopic,placeFresh,projectRootEdges,demoTopics,demoRoots,clickAction} from '../../../lib/learning-space-v2/space-core.mjs';
import {createEmbeddingPreviewHandler} from '../../../lib/learning-space-v2/embedding-preview.mjs';
const group=(name,fn)=>{fn();console.log('PASS '+name);};
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const normalized=(v)=>normalizeEmbedding(FIXTURE_MODEL,v);
const row=(id,embedding=null,source='demo')=>({id,title:id,semanticDescription:'Description of '+id,position:[0,0,0],embedding,activeExperienceId:null,source});
function nonoverlap(rows){for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++)assert.ok(dist(rows[i].position,rows[j].position)>=MIN_DISTANCE-1e-7,`${rows[i].id} overlaps ${rows[j].id}`);}
group('embedding text and model/dimension/norm checks',()=>{
  assert.equal(embeddingText({title:'  Facial nerve  ',semanticDescription:' Corticobulbar pathways '}),'Facial nerve\nCorticobulbar pathways');
  const a=normalized([3,4]);assert.ok(Math.abs(Math.hypot(...a.values)-1)<1e-12);assert.ok(Math.abs(cosine(a,a)-1)<1e-12);
  assert.equal(cosine(a,normalizeEmbedding('different',[3,4])),null);assert.equal(cosine(a,normalized([3,4,0])),null);assert.equal(cosine(a,null),null);
  for(const bad of [[],[0,0],[NaN],[Infinity],['1']])assert.throws(()=>normalized(bad));assert.throws(()=>normalizeEmbedding(MINILM_MODEL,[1,0]));
  assert.equal(normalizeEmbedding(MINILM_MODEL,Array.from({length:384},(_,i)=>i===0?1:0)).values.length,384);
});
group('stable deterministic layout and synthetic neighbor recovery',()=>{
  const t=demoTopics();assert.deepEqual(t,demoTopics());assert.deepEqual(placeFresh(t).map(x=>x.position),t.map(x=>x.position));nonoverlap(t);
  const by=id=>t.find(x=>x.id===id);for(const [a,b,c] of [['demo-current','demo-induction','demo-spanish'],['demo-facial','demo-motor','demo-current'],['demo-calculus','demo-functions','demo-facial']]){
    assert.equal(nearestNeighbors(by(a),t,1)[0].id,b);assert.ok(dist(by(a).position,by(b).position)<dist(by(a).position,by(c).position));
  }
  assert.deepEqual(placeFresh([...t].reverse()).sort((a,b)=>a.id.localeCompare(b.id)),[...t].sort((a,b)=>a.id.localeCompare(b.id)));
});
group('incremental insertion preserves existing coordinates and avoids collisions',()=>{
  const t=demoTopics(),before=JSON.stringify(t);const similar=row('demo-ion-channels',normalized([.98,.08,.02,0]));const position=placeTopic(similar,t);assert.deepEqual(position,placeTopic(similar,t));assert.equal(JSON.stringify(t),before);
  const by=id=>t.find(x=>x.id===id);assert.ok(dist(position,by('demo-facial').position)<dist(position,by('demo-spanish').position));
  const unclassified=row('demo-new-unclassified');const p=placeTopic(unclassified,t);nonoverlap([...t,{...similar,position}]);nonoverlap([...t,{...unclassified,position:p}]);
  assert.throws(()=>placeTopic(t[0],t));assert.throws(()=>placeTopic(similar,[{...t[0],position:[NaN,0,0]}]));
  let dense=[];for(let i=0;i<70;i++){const n=row('n'+i,normalized([1,0]));dense.push({...n,position:placeTopic(n,dense)});}nonoverlap(dense);
});
group('shared-root projection is separate from semantic proximity and source-isolated',()=>{
  const t=demoTopics(),r=demoRoots();assert.deepEqual(projectRootEdges(t,[],'demo'),[]);assert.deepEqual(projectRootEdges(t,r,'learner'),[]);
  const edges=projectRootEdges(t,r,'demo');assert.equal(edges.length,2);assert.ok(edges.every(e=>e.rootId===r[0].rootId&&e.status==='provisional'));
  assert.deepEqual(projectRootEdges(t,[{...r[0],evidenceIds:[]}],'demo'),[]);
  assert.deepEqual(projectRootEdges(t,[{...r[0],status:'contradicted'}],'demo'),[]);
  assert.deepEqual(projectRootEdges(t,[{...r[0],topicIds:['missing',t[0].id]}],'demo'),[]);
  assert.equal(projectRootEdges(t,[...r,...r],'demo').length,2);
  const learner=t.map(x=>({...x,source:'learner'}));assert.deepEqual(projectRootEdges(learner,r,'demo'),[]);
  assert.equal(projectRootEdges(learner,[{...r[0],source:'learner',status:'supported',evidenceIds:['verified-example-id']}],'learner').length,2);
});
group('click arbitration, empty catalog-driven startup and no legacy imports in new route',()=>{
  assert.deepEqual([1,2,3,4].map(clickAction),['select','focus','enter','enter']);
  const page=readFileSync(new URL('../../../app/learning-space/page.tsx',import.meta.url),'utf8');assert.ok(page.includes('learning-space-v2'));assert.ok(!page.includes('supabase'));
  const ui=readFileSync(new URL('../../../ui/learning-space-v2/learning-space.tsx',import.meta.url),'utf8');assert.ok(ui.includes("useState<DataSource>('learner')"));
  // Live and replay both start empty until the authoritative server catalog arrives.
  assert.ok(ui.includes('const defaultCatalog:CatalogItem[]=[];'));
  assert.ok(ui.includes('useState<CatalogItem[]>(defaultCatalog)'));
  assert.ok(ui.includes('useState<LearningTopic[]>([])'));
  assert.ok(!ui.includes('useState<LearningTopic[]>(()=>[savedTopic()])'));
  assert.ok(ui.includes("fetch('http://127.0.0.1:8880/catalog'"));
  assert.ok(ui.includes('applyCatalog(items)'));assert.ok(ui.includes('updateReadyChapters(previous,items,old)'));
  // B.13.5 uses the durable live projection, preserving previous fallback positions.
  assert.ok(ui.includes("const next=catalogTopics(catalog,old,spatial?.topics,saved10)"));
  assert.ok(ui.includes("position:real?.position??pin??old?.position??[0,0,0]"));
  assert.ok(ui.includes("liveBase+'spatial'"));
  assert.ok(ui.includes('const locked=busy||entry!==null;'));
  // B.12.2: old full-viewport composer width, same form path for Enter and Send.
  const css=readFileSync(new URL('../../../ui/learning-space-v2/space.module.css',import.meta.url),'utf8');
  assert.match(css,/\.bottomComposer\{position:absolute;bottom:16px;left:calc\(var\(--left-offset\) \+ 24px\);right:calc\(var\(--right-offset\) \+ 24px\);z-index:12;max-width:56rem;/);
  assert.ok(ui.includes('onSubmit={sendLearning}')&&ui.includes("type='submit' disabled={!canSendLearning}"));
  const keyboard=ui.match(/onKeyDown=\{(e=>\{if\(e\.key!==\'Enter\'.*?requestSubmit\(\);\})\}/)?.[1];
  assert.ok(keyboard,'Missing composer key handler');
  for(const [key,shiftKey,isComposing,keyCode,repeat,canSend,prevented,submitted] of [
    ['Enter',false,false,13,false,true,1,1],['Enter',true,false,13,false,true,0,0],
    ['Enter',false,true,13,false,true,0,0],['Enter',false,false,229,false,true,0,0],
    ['Enter',false,false,13,true,true,1,0],['Enter',false,false,13,false,false,1,0],
    ['a',false,false,65,false,true,0,0]]){
    let p=0,q=0;const event={key,shiftKey,repeat,nativeEvent:{isComposing,keyCode},preventDefault:()=>p++,currentTarget:{form:{requestSubmit:()=>q++}}};
    // Evaluate only this repository's literal, fixed handler in the offline test.
    const handler=new Function('canSendLearning','return '+keyboard)(canSend);handler(event);
    assert.deepEqual([p,q],[prevented,submitted]);
  }
  // B.12.3: one shared composer surface, with the accessible submit control inside it.
  assert.match(css,/\.space \.bottomComposer form\{[^}]*border-radius:32px;[^}]*background:/);
  assert.match(css,/\.space \.bottomComposer textarea\{[^}]*border:0;[^}]*background:transparent;/);
  assert.match(css,/\.space \.bottomComposer button\[type=submit\]\{[^}]*width:42px;height:42px;border-radius:50%/);
  assert.match(ui,/<div ref=\{composerRef\} className=\{styles.bottomComposer\}><form onSubmit=\{sendLearning\}><textarea[^]*?<button type='submit' disabled=\{!canSendLearning\} aria-label=\{liveBusy\?'Preparing message':'Send message'\}[^]*?<\/button><\/form>/);
  // The historical replay identifier remains available for explicit read-only replay.
  assert.ok(ui.includes("id:'local-learning01-replay'"));assert.ok(ui.includes('embedding:null,activeExperienceId:SAVED_REPLAY_ID'));assert.ok(ui.includes('SavedExperience experienceId={replayTopic.activeExperienceId!}')&&ui.includes('onExit={exit}'));assert.ok(ui.includes('paused={immersive}'));assert.ok(!ui.includes('Explore demo space'));assert.ok(!ui.includes('/api/message'));assert.ok(!ui.includes('/api/bootstrap'));assert.ok(!ui.includes('localStorage'));
});
group('B.12.4 distance-preserving selection and original light-blue readiness accents',()=>{
 const scene=readFileSync(new URL('../../../ui/learning-space-v2/space-scene.tsx',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../../../ui/learning-space-v2/learning-space.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../../../ui/learning-space-v2/space.module.css',import.meta.url),'utf8');
 const body=scene.match(/function followPivot\([^\n]+\)\{\n([^]*?)\n\}/)?.[1];assert.ok(body);
 const follow=new Function('position','target','next','alpha','before','delta',body);
 class V{constructor(x=0,y=0,z=0){this.a=[x,y,z]}copy(v){this.a=[...v.a];return this}sub(v){this.a=this.a.map((x,i)=>x-v.a[i]);return this}add(v){this.a=this.a.map((x,i)=>x+v.a[i]);return this}lerp(v,t){this.a=this.a.map((x,i)=>x+(v.a[i]-x)*t);return this}}
 const position=new V(2,3,8),target=new V(0,0,0),before=new V(),delta=new V();
 for(const next of [new V(10,-3,9),new V(-4,20,5),new V(0,0,0)]){
  const offset=position.a.map((x,i)=>x-target.a[i]);
  for(const alpha of [.1,.25,.75,1]){follow(position,target,next,alpha,before,delta);assert.ok(dist(offset,position.a.map((x,i)=>x-target.a[i]))<1e-9)}
  assert.ok(dist(target.a,next.a)<1e-9);position.a=position.a.map((x,i)=>target.a[i]+(x-target.a[i])*.5);
 }
 assert.ok(scene.includes('if(selection)followPivot(camera.position,controls.target,m.to.target,targetAlpha'));
 assert.ok(scene.includes('if(selection)followPivot(camera.position,controls.target,m.to.target,1'));
 assert.ok(scene.includes('followPivot(camera.position,controls.target,ride.goal'));
 assert.ok(ui.includes("if(kind==='select'){if(focused&&focused!==id)setFocused(id);issue('select',id);}"));
 assert.ok(ui.includes("issue('select',id,true)"));
 assert.ok(css.includes('#7bafd499')&&!css.includes('#9ed9bd99')&&!css.includes('#a9e2c3'));
});
// Mock only: no actual local or paid service calls.
let calls=[];let allow=false;let model=MINILM_MODEL;let length=384;let block=null;
const fetchImpl=async(url,options)=>{calls.push(url);assert.ok(url.startsWith('http://127.0.0.1:8001/'));assert.equal(options.redirect,'error');if(block)await block;if(url.endsWith('/health'))return Response.json({model});const {texts}=JSON.parse(options.body);return Response.json({vectors:texts.map(()=>Array.from({length},(_,i)=>i===0?1:0))});};
const handle=createEmbeddingPreviewHandler({allowed:()=>allow,fetchImpl});
const request=(body={texts:['topic description']},overrides={})=>new Request('http://127.0.0.1:3001/api/learning-space-v2/embeddings',{method:'POST',headers:{host:'127.0.0.1:3001',origin:'http://127.0.0.1:3001','content-type':'application/json',...overrides},body:JSON.stringify(body)});
assert.equal((await handle(request())).status,403);allow=true;
assert.equal((await handle(request(undefined,{origin:'https://other.example'}))).status,403);assert.equal((await handle(request(undefined,{host:'example.com',origin:'http://example.com'}))).status,403);
assert.equal((await handle(request({texts:[]}))).status,400);assert.equal((await handle(request({texts:['x'.repeat(1300)]}))).status,400);assert.equal((await handle(request({texts:Array(17).fill('a')}))).status,400);assert.equal((await handle(request({texts:['x'.repeat(25000)]}))).status,413);assert.equal(calls.length,0);
console.log('PASS embedding endpoint disabled by default, host/origin and size validation before provider');
let response=await handle(request({texts:['first','second']}));assert.equal(response.status,200);let data=await response.json();assert.equal(data.embeddings.length,2);assert.equal(data.embeddings[0].values.length,384);assert.equal(calls.length,2);
model='wrong-model';assert.equal((await handle(request())).status,503);assert.equal(calls.length,3);model=MINILM_MODEL;length=3;assert.equal((await handle(request())).status,503);length=384;
let release;block=new Promise(r=>release=r);const running=handle(request());assert.equal((await handle(request())).status,429);release();await running;block=null;assert.equal((await handle(request())).status,200);
console.log('PASS mock MiniLM transport, health model check, vector validation and concurrent request refusal');
console.log('R6.9.1 OFFLINE SELFTEST PASS (8 groups; no model calls, cloud writes or learner persistence)');
