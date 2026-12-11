// Storage-independent, read-only learner-memory view. The state remains authoritative.
// No second durable memory or learner inference is created here.
const copy=x=>structuredClone(x);
export const memoryText=x=>String(x.compact_index_text??x.text??(x.claim?`${x.type}: ${x.claim}`:x.title??'')).slice(0,3000);
export const evidenceRoles=['supports_current','challenges_current','historical_context','context'];
export class MemoryStore {
 #rows=new Map(); #types=new Map();
 constructor(state){for(const [kind,values] of [['topic',state.topics],['observation',state.observations],['record',state.records]]){const rows=new Map();this.#types.set(kind,rows);for(const value of values){if(typeof value.id!=='string'||!value.id||rows.has(value.id))throw Error('Invalid or duplicate '+kind+' identity');const row={kind,id:value.id,value};rows.set(value.id,row);const list=this.#rows.get(value.id)??[];list.push(row);this.#rows.set(value.id,list);}}}
 get(id,kind){const r=kind?this.#types.get(kind)?.get(id):this.#rows.get(id)?.length===1?this.#rows.get(id)[0]:null;return r?copy(r):null;}
 list(kind){return Array.from(this.#types.get(kind)?.values()??[],copy);}
 trace(id){const row=this.get(id,'record');if(!row)return null;const r=row.value;return {id,record_type:r.type,status:r.status,evidence_version:r.evidence_version??null,links:evidenceRoles.flatMap(role=>(r.evidence?.[role]??[]).map(id=>({id,role,exists:!!this.#types.get('observation')?.has(id)}))),instances:r.possible_instances??[],dependencies:r.root_dependencies??[],revisions:r.revisions??[],interpretation_not_evidence:true};}
 history(topic){return [...this.list('observation').filter(x=>x.value.topic_id===topic),...this.list('record').filter(x=>x.value.topics?.includes(topic))];}
}
