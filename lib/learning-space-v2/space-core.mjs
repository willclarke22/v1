// R6.9.1: pure geometry and projection. No network, persistence, model calls or legacy state.
export const MIN_DISTANCE = 3.1;
import {MINILM_MODEL,MINILM_DIMENSION} from '../myway-runtime/config.mjs';
export {MINILM_MODEL};
export const FIXTURE_MODEL = 'r691-synthetic-geometry-v1';
const add = (a,b) => a.map((x,i)=>x+b[i]);
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const scale = (a,k) => a.map(x=>x*k);
const length = a => Math.hypot(...a);
const distance = (a,b) => length(sub(a,b));
const validPosition = p => Array.isArray(p) && p.length===3 && p.every(Number.isFinite);
function hash(s) { let n=2166136261; for(const c of s) {n^=c.charCodeAt(0); n=Math.imul(n,16777619);} return n>>>0; }
function direction(key) { const a=hash(key)/2**32*2*Math.PI; const z=hash(key+'z')/2**32*2-1; const r=Math.sqrt(1-z*z); return [r*Math.cos(a),z,r*Math.sin(a)]; }
function unit(v,key) {const n=length(v); return n>1e-9?scale(v,1/n):direction(key);}
export function embeddingText(topic) {return `${topic.title.trim()}\n${topic.semanticDescription.trim()}`;}
export function normalizeEmbedding(model, values) {
  if(typeof model!=='string'||!model.trim()||!Array.isArray(values)||!values.length||!values.every(Number.isFinite)) throw new Error('Invalid embedding');
  if(model===MINILM_MODEL&&values.length!==MINILM_DIMENSION) throw new Error('MiniLM requires 384 dimensions');
  const norm=length(values); if(!Number.isFinite(norm)||norm<=1e-12) throw new Error('Invalid embedding norm');
  return {model,values:values.map(x=>x/norm)};
}
export function cosine(a,b) {
  if(!a||!b||a.model!==b.model||a.values.length!==b.values.length) return null;
  const x=normalizeEmbedding(a.model,a.values).values,y=normalizeEmbedding(b.model,b.values).values;
  return Math.max(-1,Math.min(1,x.reduce((sum,v,i)=>sum+v*y[i],0)));
}
export function nearestNeighbors(topic,topics,k=4) {
  if(!Number.isInteger(k)||k<1) throw new Error('Invalid neighbor count');
  return topics.filter(t=>t.id!==topic.id).map(t=>({id:t.id,similarity:cosine(topic.embedding,t.embedding)}))
    .filter(n=>n.similarity!==null).sort((a,b)=>b.similarity-a.similarity||a.id.localeCompare(b.id)).slice(0,k);
}
function validateTopics(topics) {
  const ids=new Set();
  for(const t of topics){if(typeof t.id!=='string'||!t.id||ids.has(t.id)||!validPosition(t.position)) throw new Error('Invalid or duplicate topic');ids.add(t.id);if(t.embedding)normalizeEmbedding(t.embedding.model,t.embedding.values);}
}
// Incremental placement: established positions are immutable. Similarity is a navigation hint, never a root.
// Sample a deterministic set of candidate points around the strongest neighbors, then choose by local stress.
// With no compatible embedding, place in a clearly unclassified region rather than inventing similarity.
export function placeTopic(topic, established) {
  validateTopics(established); if(established.some(t=>t.id===topic.id))throw new Error('Topic already exists');
  if(topic.embedding)normalizeEmbedding(topic.embedding.model,topic.embedding.values);
  if(!established.length)return [0,0,0];
  const neighbors=nearestNeighbors(topic,established,4).filter(n=>n.similarity>=0.30);
  const byId=new Map(established.map(t=>[t.id,t]));
  let center=[0,0,0],weight=0;
  for(const n of neighbors){const w=n.similarity**2;center=add(center,scale(byId.get(n.id).position,w));weight+=w;}
  if(weight>0)center=scale(center,1/weight);
  else {const extent=Math.max(...established.map(t=>length(t.position)));center=scale(direction(topic.id+'isolated'),extent+MIN_DISTANCE*2);}
  const desired=s=>MIN_DISTANCE+3.4*(1-s);
  const score=p=>{
    if(established.some(t=>distance(p,t.position)<MIN_DISTANCE-1e-8))return Infinity;
    return neighbors.reduce((s,n)=>s+n.similarity**2*(distance(p,byId.get(n.id).position)-desired(n.similarity))**2,0)+0.035*distance(p,center)**2;
  };
  let best=null,bestScore=Infinity;
  const candidate=p=>{const s=score(p);if(s<bestScore){bestScore=s;best=p;}};
  candidate(center);
  const offsets=neighbors.length? [MIN_DISTANCE,4.2,5.5,7,9,12]:[MIN_DISTANCE,5,8,12];
  for(const r of offsets)for(let i=0;i<96;i++)candidate(add(center,scale(direction(topic.id+'-'+i),r)));
  if(best)return best;
  // A deterministic far fallback is guaranteed to clear every sphere.
  return scale(direction(topic.id+'fallback'),Math.max(...established.map(t=>length(t.position)))+MIN_DISTANCE*2);
}
export function placeFresh(topics) {
  const ordered=[...topics].sort((a,b)=>a.id.localeCompare(b.id)); const placed=[];
  for(const t of ordered)placed.push({...t,position:placeTopic(t,placed)});
  return topics.map(t=>placed.find(p=>p.id===t.id));
}
// The UI receives shared root records, never manufactures a relationship from similarity.
// One deterministic star per root avoids a quadratic clique for many connected topics.
export function projectRootEdges(topics, roots, source) {
  const ids=new Set(topics.filter(t=>t.source===source).map(t=>t.id));const rootIds=new Set();const edges=[];
  for(const root of roots){
    if(!root||!root.rootId||rootIds.has(root.rootId)||root.source!==source||!['provisional','supported'].includes(root.status)||!root.summary?.trim())continue;
    if(!Array.isArray(root.topicIds)||!Array.isArray(root.evidenceIds)||!root.evidenceIds.some(id=>typeof id==='string'&&id.trim()))continue;
    const members=[...new Set(root.topicIds)].filter(id=>ids.has(id)).sort();if(members.length<2)continue;
    rootIds.add(root.rootId);
    for(const other of members.slice(1))edges.push({id:JSON.stringify([root.rootId,members[0],other]),rootId:root.rootId,from:members[0],to:other,status:root.status});
  }
  return edges;
}
export function demoTopics() {
  // Synthetic vectors are for UI/layout validation only, not real embeddings or learner evidence.
  const rows=[
    ['demo-calculus','Calculus','Derivatives, functions, rates of change and physical motion',[0.1,0.1,0.95,0]],
    ['demo-current','Electricity & magnetism','Electric current, magnetic fields, moving charges, compass and induction',[0.06,0.98,0.15,0]],
    ['demo-facial','Facial nerve','Corticobulbar innervation, facial motor pathways, upper and lower motor neurons',[0.98,0.08,0.02,0]],
    ['demo-induction','Electromagnetic induction','Moving conductors, magnetic fields, induced voltage and current',[0.05,0.97,0.18,0]],
    ['demo-motor','Motor pathways','Neural control, motor neurons, corticobulbar tracts and lesions',[0.96,0.12,0.01,0]],
    ['demo-spanish','Spanish comprehension','Discourse referents, pronouns, sentence comprehension and listening',[0,0,0.05,0.99]],
    ['demo-functions','Functions','Graphs, derivatives, relationships between variables and motion',[0.02,0.12,0.98,0]],
  ];
  return placeFresh(rows.map(([id,title,semanticDescription,v])=>({id,title,semanticDescription,position:[0,0,0],embedding:normalizeEmbedding(FIXTURE_MODEL,v),activeExperienceId:null,source:'demo'})));
}
export function demoRoots() {return [{rootId:'demo-root-1',topicIds:['demo-calculus','demo-current','demo-facial'],summary:'Illustrative connection: linking abstract representations with physical mechanisms.',evidenceIds:['demo-only-not-evidence'],status:'provisional',source:'demo'}];}
// Resolves all click counts only after the click window has elapsed; no double action on triple click.
export function clickAction(count){return count>=3?'enter':count===2?'focus':'select';}
