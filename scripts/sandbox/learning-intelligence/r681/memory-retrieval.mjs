import {indexTexts} from '../s62bfix1r3-retrieval.mjs';
import {cosine} from '../s62b-retrieval.mjs';
import {dependencyState,recordVersion} from './learner-memory.mjs';
const text=o=>String(o.compact_index_text??o.text??'').slice(0,3000);
const claim=r=>`${r.type}: ${r.claim}`.slice(0,3000);
// One embedding space and content-addressed cache; batches bound individual service requests.
async function indexed(state,texts,embedFn){
 const items=[...new Set(texts)],stats={requested:0,cache_hits:0,embedded_now:0};let last;
 for(let i=0;i<items.length;i+=64){last=await indexTexts(state,items.slice(i,i+64),{embedFn});for(const k of Object.keys(stats))stats[k]+=last.stats[k];}
 if(!last)throw Error('No retrieval query');
 if(state.mode==='real'&&(last.stats.dimension!==384||!last.stats.real_local_service))throw Error('Real embedding space must be 384-D local MiniLM');
 return {byText:last.byText,stats:{...last.stats,...stats}};
}
export async function rankMemory(state,current,embedFn,cap){
 const candidates=state.records.filter(r=>r.status!=='historical');if(!candidates.length)return [];
 const q=text(current),v=await indexed(state,[q,...candidates.map(claim)],embedFn),qv=v.byText(q);
 const ranked=candidates.map(r=>({r,score:cosine(qv,v.byText(claim(r))),same_topic:r.topics.includes(current.topic_id),dependency:dependencyState(r,state.records)})).sort((a,b)=>b.score-a.score||((recordVersion(b.r)??0)-(recordVersion(a.r)??0))||a.r.id.localeCompare(b.r.id));
 const out=[],ids=new Set(),add=(row,reason)=>{if(row&&!ids.has(row.r.id)&&out.length<cap){out.push({...row,reason});ids.add(row.r.id);}};
 // Reserve modest lanes, then fill by relevance. Dependencies are included where practical.
 for(const row of ranked.filter(x=>x.same_topic&&x.dependency?.reconsideration_needed).slice(0,Math.min(3,cap)))add(row,'changed_same_topic_dependency');
 for(const row of ranked.filter(x=>x.same_topic).slice(0,Math.ceil(cap/3)))add(row,'same_topic_relevance');
 for(const row of ranked.filter(x=>!x.same_topic).slice(0,Math.ceil(cap/3)))add(row,'cross_topic_relevance_not_proof');
 for(const row of [...out])if(row.r.type==='shared_root')for(const id of row.r.possible_instances??[]){const root=state.records.find(x=>x.id===id);add(ranked.find(x=>x.r.id===id)??(root?{r:root,score:null,same_topic:root.topics.includes(current.topic_id),dependency:null}:null),'shared_root_instance_for_review');}
 for(const row of ranked.filter(x=>x.dependency?.reconsideration_needed).slice(0,2))add(row,'dependency_reconsideration');
 for(const row of ranked)add(row,'semantic_relevance_not_proof');return out;
}
export async function focusedRank(state,observations,query,excluded,embedFn){
 const docs=observations.filter(o=>!excluded.has(o.id)&&text(o).trim());if(!docs.length)return [];
 const q=String(query).slice(0,3000),v=await indexed(state,[q,...docs.map(text)],embedFn),qv=v.byText(q);
 return docs.map(o=>({o,score:cosine(qv,v.byText(text(o)))})).filter(x=>Number.isFinite(x.score)&&x.score>0).sort((a,b)=>b.score-a.score||a.o.id.localeCompare(b.o.id));
}
