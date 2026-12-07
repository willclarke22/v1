// B.13.5: a local presentation sidecar, not a second learner-memory authority.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {checkedPath} from './library.mjs';
import {dependencyState} from '../../learning-intelligence/r681/learner-memory.mjs';
import {MINILM_MODEL,MIN_DISTANCE,normalizeEmbedding,embeddingText,placeTopic} from '../../../../lib/learning-space-v2/space-core.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const arr=x=>Array.isArray(x)?x:[];
const pos=x=>Array.isArray(x)&&x.length===3&&x.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const text=(v,f)=>typeof v==='string'&&v.trim()?v.trim():f;
const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const eid=(sid,id)=>'live-'+hash([sid,id]).slice(0,32);
const topicId=(sid,id)=>'local-'+eid(sid,id);
function readJson(file,limit=64*1024*1024){const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size>limit)throw Error('Invalid local spatial source');return JSON.parse(fs.readFileSync(file,'utf8'));}
function readState(output,sid){const file=path.join(output,'real',sid,'state.json');if(!fs.existsSync(file))return null;const s=readJson(checkedPath(output,'real',sid,'state.json'));if(s.mode!=='real'||s.learner!==sid||!Array.isArray(s.topics)||!Array.isArray(s.turns)||!s.artifacts)throw Error('Wrong learner spatial source');return s;}
export function spatialTopics(state){if(!state)return [];const rows=[];for(const topic of state.topics){const roots=state.turns.filter(t=>t.topic_id===topic.id).map(t=>state.artifacts[t.variants?.bx]).filter(a=>a&&a.variant==='bx'&&!a.parent_id&&a.topic_id===topic.id&&a.narration?.length&&validHash(a.content_sha256));if(!roots.length)continue;const first=roots[0],last=roots.at(-1);rows.push({id:topicId(state.learner,topic.id),topicId:topic.id,activeExperienceId:eid(state.learner,topic.id),title:text(topic.title,'Learning topic'),semanticDescription:text(topic.semantic_description??topic.description??first.teaching_intent,'Saved learning experience'),identity:hash([topic.id,first.id,first.content_sha256,first.created_at]),latestArtifactId:last.id,latestArtifactHash:last.content_sha256,source:'learner'});}return rows;}
// No semantic similarity, inferred edges, or legacy unversioned evidence may create a line.
export function spatialRoots(state,rows){if(!state)return {roots:[],withheld:0};const records=arr(state.records),byId=new Map(records.map(r=>[r.id,r])),obs=new Map(arr(state.observations).map(o=>[o.id,o])),topics=new Map(rows.map(t=>[t.topicId,t.id]));const roots=[];let withheld=0;
 const support=r=>arr(r.evidence?.supports_current).filter(id=>obs.has(id));
 for(const r of records){if(r.type!=='shared_root'||r.status==='historical')continue;
  const ids=[...new Set(arr(r.topics))],instances=arr(r.possible_instances).map(id=>byId.get(id)),evidenceIds=support(r),covered=new Set(evidenceIds.map(id=>obs.get(id).topic_id));
  const instanceTopics=new Set(instances.flatMap(x=>arr(x?.topics)));
  if(!['provisional','supported'].includes(r.status)||!r.evidence_version||!text(r.claim,'')||ids.length<2||ids.some(id=>!topics.has(id)||!covered.has(id))||instanceTopics.size!==ids.length||ids.some(id=>!instanceTopics.has(id))||instances.some(x=>!x||x.type!=='root'||!['provisional','supported'].includes(x.status)||!x.evidence_version||arr(x.topics).length!==1||!support(x).some(id=>obs.get(id).topic_id===x.topics[0]))||dependencyState(r,records)?.reconsideration_needed){withheld++;continue;}
  roots.push({rootId:r.id,topicIds:ids.map(id=>topics.get(id)),summary:r.claim,evidenceIds,status:r.status,uncertainty:r.uncertainty??'unknown',source:'learner'});
 }return {roots,withheld};}
function viewed(state,row){return arr(state.events).some(e=>e.type==='cue_presented'&&e.source==='host'&&(e.details?.composition_root===row.latestArtifactId||e.artifact_id===row.latestArtifactId||state.artifacts[e.artifact_id]?.parent_id===row.latestArtifactId)&&validHash(e.artifact_sha256)&&state.artifacts[e.artifact_id]?.content_sha256===e.artifact_sha256);}
async function embed(texts,fetchImpl){const signal=AbortSignal.timeout(12000),base='http://127.0.0.1:8001';const health=await fetchImpl(base+'/health',{signal,redirect:'error'});if(!health.ok||(await health.json()).model!==MINILM_MODEL)throw Error('MiniLM model mismatch');const response=await fetchImpl(base+'/embed',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texts}),signal,redirect:'error'});if(!response.ok)throw Error('MiniLM unavailable');const body=await response.json();if(!Array.isArray(body.vectors)||body.vectors.length!==texts.length)throw Error('Invalid MiniLM result');return body.vectors.map(v=>normalizeEmbedding(MINILM_MODEL,v));}
export function createSpatialStore({output,sid='space-live',fetchImpl=globalThis.fetch,now=()=>Date.now()}={}){
 let queue=Promise.resolve(),retryAfter=0;
 const transact=async p=>{
  if(!['status','move','ack'].includes(p?.kind))throw Error('Unknown spatial action');
  const state=readState(output,sid),rows=spatialTopics(state);if(!rows.length){if(p.kind!=='status')throw Error('No active spatial topic');return {topics:[],roots:[],withheld:0,ready:{},embeddingStatus:'empty'};}
  const dir=checkedPath(output,'real',sid),file=path.join(dir,'spatial-layout-v1.json');let saved={schema:'myway-spatial-layout-v1',topics:{}};
  if(fs.existsSync(file)){saved=readJson(file,16*1024*1024);if(saved.schema!=='myway-spatial-layout-v1'||!saved.topics||typeof saved.topics!=='object'||Array.isArray(saved.topics))throw Error('Invalid spatial layout; retained for inspection');}
  const previous=JSON.stringify(saved),next={schema:saved.schema,topics:{}};
  for(const r of rows){const old=Object.hasOwn(saved.topics,r.id)?saved.topics[r.id]:null;const retained=old?.identity===r.identity&&pos(old.position)?old:null;const key=hash(embeddingText(r).slice(0,1200));let embedding=null;if(retained?.embeddingKey===key&&retained.embedding?.model===MINILM_MODEL){try{const normalized=normalizeEmbedding(MINILM_MODEL,retained.embedding.values);embedding=Math.abs(Math.hypot(...retained.embedding.values)-1)<1e-9?retained.embedding:normalized;}catch{}}
   next.topics[r.id]={identity:r.identity,position:retained?.position??null,manual:retained?.manual===true,classified:retained?.classified===true,embeddingKey:key,embedding,seen:validHash(retained?.seen)?retained.seen:null};
  }
  let awaitedEmbedding=false;
  if(p.kind==='status'&&now()>=retryAfter){const missing=rows.filter(r=>!next.topics[r.id].embedding).slice(0,16);if(missing.length){awaitedEmbedding=true;try{const vs=await embed(missing.map(r=>embeddingText(r).slice(0,1200)),fetchImpl);missing.forEach((r,i)=>next.topics[r.id].embedding=vs[i]);retryAfter=0;}catch{retryAfter=now()+30000;}}}
  // Keep all previously placed/manual topics fixed. A topic initially placed without a
  // compatible vector gets one semantic placement once a vector arrives, unless manually moved.
  const pending=rows.filter(r=>{const t=next.topics[r.id];return !t.position||(!t.manual&&!t.classified&&t.embedding);});
  const pendingIds=new Set(pending.map(r=>r.id));const toTopic=r=>{const t=next.topics[r.id];return {id:r.id,title:r.title,semanticDescription:r.semanticDescription,source:r.source,activeExperienceId:r.activeExperienceId,position:t.position,embedding:t.embedding};};
  const established=rows.filter(r=>!pendingIds.has(r.id)).map(toTopic);
  // First install: place embedded rows before unclassified rows, retaining topic order within each group.
  pending.sort((a,b)=>Number(!!next.topics[b.id].embedding)-Number(!!next.topics[a.id].embedding));
  for(const r of pending){const t=next.topics[r.id];t.position=placeTopic(toTopic(r),established);t.classified=!!t.embedding;established.push(toTopic(r));}
  if(p.kind!=='status'){const r=rows.find(x=>x.id===p.topicId);if(!r||p.identity!==r.identity)throw Error('Stale spatial topic');const t=next.topics[r.id];
   if(p.kind==='move'){if(!pos(p.position)||!same(p.expectedPosition,t.position))throw Error('Position changed; refresh before moving');if(rows.some(x=>x.id!==r.id&&dist(p.position,next.topics[x.id].position)<MIN_DISTANCE-1e-8))throw Error('Move would overlap another sphere');t.position=[...p.position];t.manual=true;}
   else{if(p.artifactId!==r.latestArtifactId||p.artifactHash!==r.latestArtifactHash)throw Error('A newer chapter is available');t.seen=r.latestArtifactHash;}
  }
  // Re-read after asynchronous work. A new artifact or reset invalidates the snapshot.
  const currentState=awaitedEmbedding?readState(output,sid):state,current=spatialTopics(currentState);if(!same(rows.map(r=>[r.identity,r.latestArtifactHash]),current.map(r=>[r.identity,r.latestArtifactHash])))throw Error('Learning Space changed; refresh spatial state');
  const ready={};for(const r of rows){const t=next.topics[r.id];if(viewed(currentState,r))t.seen=r.latestArtifactHash;if(t.seen!==r.latestArtifactHash)ready[r.activeExperienceId]=r.latestArtifactId;}
  if(JSON.stringify(next)!==previous){if(fs.existsSync(file)&&fs.lstatSync(file).isSymbolicLink())throw Error('Spatial sidecar symlink refused');const tmp=path.join(dir,'.spatial-'+randomUUID()+'.tmp');try{fs.writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx'});fs.renameSync(tmp,file);}finally{fs.rmSync(tmp,{force:true});}}
  return {topics:rows.map(r=>({...toTopic(r),identity:r.identity,latestArtifactId:r.latestArtifactId,latestArtifactHash:r.latestArtifactHash,manual:next.topics[r.id].manual})),...spatialRoots(currentState,rows),ready,embeddingStatus:rows.every(r=>next.topics[r.id].embedding)?'ready':'partial'};
 };
 return p=>{const task=queue.then(()=>transact(p));queue=task.catch(()=>{});return task;};
}
