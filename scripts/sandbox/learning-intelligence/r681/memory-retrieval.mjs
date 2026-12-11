import {hybridRank} from './hybrid-search.mjs';
import {dependencyState} from './learner-memory.mjs';
import {memoryText as text} from './memory-store.mjs';
const claim=r=>`${r.type}: ${r.claim}`.slice(0,3000);
export async function rankMemory(state,current,embedFn,cap){
 const candidates=state.records.filter(r=>r.status!=='historical');if(!candidates.length)return [];
 const {rows}=await hybridRank(state,candidates,[text(current)],embedFn,{text:claim});
 const ranked=rows.map(x=>({r:x.o,score:x.score,semantic:x.semantic,lexical:x.lexical,same_topic:x.o.topics.includes(current.topic_id),dependency:dependencyState(x.o,state.records)}));
 const out=[],ids=new Set(),add=(row,reason)=>{if(row&&!ids.has(row.r.id)&&out.length<cap){out.push({...row,reason});ids.add(row.r.id);}};
 // Reserve modest lanes, then fill by relevance. Dependencies are included where practical.
 for(const row of ranked.filter(x=>x.same_topic&&x.dependency?.reconsideration_needed).slice(0,Math.min(3,cap)))add(row,'changed_same_topic_dependency');
 for(const row of ranked.filter(x=>x.same_topic).slice(0,Math.ceil(cap/3)))add(row,'same_topic_relevance');
 for(const row of ranked.filter(x=>!x.same_topic).slice(0,Math.ceil(cap/3)))add(row,'cross_topic_relevance_not_proof');
 for(const row of [...out])if(row.r.type==='shared_root')for(const id of row.r.possible_instances??[]){const root=state.records.find(x=>x.id===id);add(ranked.find(x=>x.r.id===id)??(root?{r:root,score:null,same_topic:root.topics.includes(current.topic_id),dependency:null}:null),'shared_root_instance_for_review');}
 for(const row of ranked.filter(x=>x.dependency?.reconsideration_needed).slice(0,2))add(row,'dependency_reconsideration');
 for(const row of ranked)add(row,'hybrid_relevance_not_proof');return out;
}
export async function focusedRank(state,observations,query,excluded,embedFn){
 const docs=observations.filter(o=>!excluded.has(o.id)&&text(o).trim());if(!docs.length)return [];
 const {rows}=await hybridRank(state,docs,[query],embedFn);return rows.filter(x=>x.score>0).map(x=>({o:x.o,score:x.score}));
}
