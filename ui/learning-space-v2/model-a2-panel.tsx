'use client';
import {useEffect,useState} from 'react';
import styles from './space.module.css';
type Row=Record<string,any>;
function Field({label,value}:{label:string;value:unknown}){if(value&&typeof value==='object')return <Raw label={label} value={value}/>;return <div className={styles.modelAField}><h4>{label}</h4><p>{typeof value==='string'?value:value==null?'Not recorded':JSON.stringify(value,null,2)}</p></div>}
function Raw({label,value}:{label:string;value:unknown}){return <details className={styles.modelADetail}><summary>{label}</summary><pre>{JSON.stringify(value??null,null,2)}</pre></details>}
export default function ModelA2Panel({enabled,token,base,spheres=[],sphere,sphereTitle}:{sphere?:string;sphereTitle?:string;spheres?:Topic[];enabled:boolean;token?:string;base:string}){
 const [data,setData]=useState<Row|null>(null),[error,setError]=useState('');
 useEffect(()=>{if(!enabled||!token)return;let active=true,busy=false;const ctrl=new AbortController();const refresh=async()=>{if(busy)return;busy=true;try{const r=await fetch(base+'learner-inspector',{headers:{'x-myway-live-token':token},cache:'no-store',signal:ctrl.signal});if(!r.ok)throw Error('Inspector unavailable ('+r.status+')');const j=await r.json();if(j.schema!=='myway-live-learner-observability-v1'||j.session!=='space-live')throw Error('Invalid learner snapshot');if(active){setData({...j.discovery,topics:j.topics});setError('');}}catch(e){if(active)setError(e instanceof Error?e.message:'Inspector unavailable');}finally{busy=false;}};void refresh();const timer=setInterval(refresh,3500);return()=>{active=false;ctrl.abort();clearInterval(timer);};},[enabled,token,base]);
 const [scope,choose]=useState('selected');
 const selected=scope==='selected'?sphere||'all':scope;
 const topics=new Map<string,Topic>(),aliases=new Map<string,string>();
 for(const t of data?.topics||[]){
  const id=t.experienceId||t.id;
  aliases.set(t.id,id);topics.set(id,{id,title:t.title||t.id});
 }
 for(const t of spheres)topics.set(t.id,{id:t.id,title:t.title});
 const ops:Row[]=data?.operations||[],hist:Row[]=data?.history||[];
 const links=new Map<string,string[]>();
 for(const r of [...ops,...hist]){
  const ids:string[]=r.question?.focus_topic_ids||r.focus_topic_ids||(r.topic_id?[r.topic_id]:[]);
  if(ids.length)for(const key of [r.operation_id,r.question_id,r.id,r.question?.id])if(key)links.set(key,ids);
 }
 function related(r:Row){
  const ids=links.get(r.operation_id)||links.get(r.id)||links.get(r.question_id)||links.get(r.question?.id)||[];
  if(!ids.length){topics.set('a2-unassigned',{id:'a2-unassigned',title:'Unassigned investigations'});return selected==='all'||selected==='a2-unassigned'}
  const keys=ids.map(id=>{const key=aliases.get(id)||id;if(!topics.has(key))topics.set(key,{id:key,title:id});return key});return selected==='all'||keys.includes(selected);
 }
 const operations=ops.filter(related),history=hist.filter(related);

 const recent=[...operations,...history].sort((a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0))[0];
 const focus=recent&&(links.get(recent.operation_id)||links.get(recent.id)||links.get(recent.question_id)||links.get(recent.question?.id)||[]);
 return <section className={styles.modelAPanel}>
 <TopicBrowser label="Model A2" topics={Array.from(topics.values())} scope={scope} choose={choose} sphere={sphere} sphereTitle={sphereTitle}/>
 {error&&<p role="status">{error}</p>}
 {!enabled?<p>Launch live learning to inspect discovery.</p>:!data?<p>Loading investigations…</p>:selected?<div key={selected}>
 <div className={styles.modelAMetrics}><span><b>{operations.length}</b> investigations</span><span><b>{history.length}</b> history entries</span></div>
 <div className={styles.modelAOverview} style={{margin:'10px 0'}}><h3>Latest investigation</h3>
 {!recent?<p>No investigations recorded for this view yet.</p>:<>
 <small>{focus.map((id:string)=>topics.get(aliases.get(id)||id)?.title||id).join(', ')||'Unassigned'} · {recent.status||recent.kind}</small>
 <Field label="Question" value={recent.question?.prompt}/>
 <Field label="Investigative intention" value={recent.question?.intention}/>
 {recent.value!=null&&<Field label="Learner response" value={recent.value}/>}
 {recent.interpretation!=null&&<Field label="Provisional interpretation" value={recent.interpretation}/>}
 {recent.uncertainty!=null&&<Field label="Remaining uncertainty" value={recent.uncertainty}/>}
 </>}</div>
 {operations.length>0&&<details className={styles.modelADetail}><summary>Investigation details</summary>
 {operations.map((o:Row)=><details key={o.id} className={styles.modelADetail}><summary >{o.question?.prompt||o.kind||'Discovery'}<small style={{display:'block',opacity:.7}}>{o.status} · {o.created_at?new Date(o.created_at).toLocaleDateString():''}</small></summary><Field label='Investigative intention' value={o.question?.intention}/><Field label='Interpretation' value={o.interpretation}/><details className={styles.modelADetail}><summary>Hypotheses &amp; uncertainty</summary><Field label='Hypotheses' value={o.question?.hypotheses}/><Field label='Uncertainty' value={o.uncertainty}/></details><details className={styles.modelADetail}><summary>Execution &amp; records</summary><Field label='Validation / execution' value={o.error??(o.accepted_question?'Question accepted (not proof of presentation)':'No accepted question')}/><Field label='Model and estimated cost' value={{model:o.model,effort:o.reasoning_effort,latency_ms:o.latency_ms,estimated_usd:o.estimated_usd,unknown_costs:o.unknown_costs,prompt_version:o.prompt_version}}/><Raw label='Choices and scene description' value={o.question}/><Raw label='Actual learner response and interaction receipt' value={o.response}/><Raw label='Memory proposals and reconciliation' value={{memory:o.memory,reconciliation:o.reconciliation}}/></details></details>)}</details>}{history.length>0&&<details className={styles.modelADetail}><summary>Saved discovery history</summary>{history.slice().reverse().map((h:Row,i:number)=><details key={`${h.kind}-${h.operation_id??h.observation_id??i}-${i}`} className={styles.modelADetail}><summary>{h.kind} · {h.question?.prompt??h.value??h.question_id??''}</summary><Field label='Question' value={h.question?.prompt}/><Field label='Response' value={h.value}/><Raw label='Saved context' value={h}/></details>)}</details>}</div>:null}</section>;
}

type Topic={id:string;title:string};

export function TopicBrowser({label,topics,scope,choose,sphere,sphereTitle}:{label:string;topics:Topic[];scope:string;choose:(id:string)=>void;sphere?:string;sphereTitle?:string}){
 const name=topics.find(t=>t.id===sphere)?.title||sphereTitle;
 return <>
 <div className={styles.sectionTitle}><h2>{label}</h2><span>{label==='Model A1'?'Selective context':'Discovery · read-only'}</span></div>
 <label>View<select value={scope} onChange={e=>choose(e.target.value)}>
 <option value="selected">Selected sphere · {sphere?name||'Replay':'All topics'}</option>
 <option value="all">All topics</option>
 {topics.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}
 </select></label></>
}
