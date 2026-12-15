import {measureEmbeddingIndex} from './turn-performance.mjs';
import {indexTexts} from '../s62bfix1r3-retrieval.mjs';
import {cosine} from '../s62b-retrieval.mjs';
import {memoryText} from './memory-store.mjs';
const words=s=>new Set(String(s).toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(x=>x.length>1)??[]);
const order=(a,b)=>b.score-a.score||a.id.localeCompare(b.id);
export function indexed(state,texts,embedFn){return measureEmbeddingIndex(()=>indexImpl(state,texts,embedFn));}
async function indexImpl(state,texts,embedFn){
 const items=[...new Set(texts.map(x=>String(x).slice(0,3000)))],stats={requested:0,cache_hits:0,embedded_now:0};let last;
 for(let i=0;i<items.length;i+=64){last=await indexTexts(state,items.slice(i,i+64),{embedFn});for(const k of Object.keys(stats))stats[k]+=last.stats[k];}
 if(!last)throw Error('No retrieval query');
 if(state.mode==='real'&&(last.stats.dimension!==384||!last.stats.real_local_service))throw Error('Real embedding space must be 384-D local MiniLM');
 return {byText:last.byText,stats:{...last.stats,...stats}};
}
// Rank fusion over positive lexical and semantic candidates. No inference of truth.
// Rank each query separately, then use the strongest score; no topic similarity gate.
export async function hybridRank(state,docs,queries,embedFn,{mode='hybrid',text=memoryText}={}){
 if(!['hybrid','semantic','lexical'].includes(mode))throw Error('Invalid retrieval mode');
 queries=[...new Set(queries.map(q=>String(q??'').slice(0,3000)).filter(q=>q.trim()))];if(!queries.length)queries=[' '];
 const entries=docs.map(o=>({o,id:o.id,text:text(o),words:words(text(o))})),df=new Map();for(const e of entries)for(const w of e.words)df.set(w,(df.get(w)??0)+1);
 const v=mode==='lexical'?null:await indexed(state,[...queries,...entries.map(e=>e.text)],embedFn),best=new Map();
 for(const q of queries){const qw=words(q),qv=v?.byText(q);const rows=entries.map(e=>{let lexical=0;for(const w of qw)if(e.words.has(w))lexical+=Math.log(1+entries.length/(1+df.get(w)));return {...e,lexical,semantic:v?cosine(qv,v.byText(e.text)):0};});
 const lr=new Map(rows.filter(x=>x.lexical>0).sort((a,b)=>b.lexical-a.lexical||a.id.localeCompare(b.id)).map((x,i)=>[x.id,i+1]));const sr=new Map(rows.filter(x=>Number.isFinite(x.semantic)&&x.semantic>0).sort((a,b)=>b.semantic-a.semantic||a.id.localeCompare(b.id)).map((x,i)=>[x.id,i+1]));
 for(const x of rows){const score=(mode!=='semantic'&&lr.has(x.id)?1/(20+lr.get(x.id)):0)+(mode!=='lexical'&&sr.has(x.id)?1/(20+sr.get(x.id)):0);if(!best.has(x.id)||best.get(x.id).score<score)best.set(x.id,{o:x.o,id:x.id,score,semantic:x.semantic,lexical:x.lexical,query:q});}}
 return {rows:[...best.values()].sort(order),embedding:v?.stats??null};
}
export async function routeCandidates(state,text,embedFn){if(state.topics.length<=40)return state.topics;const ranked=await hybridRank(state,state.topics,[text],embedFn);const recent=state.turns.slice(-4).map(t=>state.topics.find(x=>x.id===t.topic_id)).filter(Boolean);return [...new Map([...recent,...ranked.rows.slice(0,36).map(x=>x.o)].map(t=>[t.id,t])).values()].slice(0,40);}
