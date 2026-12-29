'use client';
import {shortTopicTitle} from './topic-labels.mjs';
import {useEffect,useState} from 'react';
import styles from './space.module.css';
type Row=Record<string,any>;
function Field({label,value}:{label:string;value:unknown}){if(value&&typeof value==='object')return <Raw label={label} value={value}/>;return <div className={styles.modelAField}><h4>{label}</h4><p>{typeof value==='string'?value:value==null?'Not recorded':JSON.stringify(value,null,2)}</p></div>}
function Raw({label,value}:{label:string;value:unknown}){return <details className={styles.modelADetail}><summary>{label}</summary><pre>{JSON.stringify(value??null,null,2)}</pre></details>}
function Audit({id}:{id:string}){
 const [audit,set]=useState<Row|null>(null),[error,fail]=useState('');
 async function load(){
  try{
   fail('');const base='http://127.0.0.1:3006/cf/';
   const init=await (await fetch(base+'init',{cache:'no-store'})).json();
   const response=await fetch(base+'a2-audit?id='+encodeURIComponent(id),{cache:'no-store',headers:{'X-MyWay':init.token}});
   if(!response.ok)throw Error();
   set(await response.json());
  }catch{fail('Record unavailable. Check the local service.')}
 }
 return <details className={styles.modelADetail} onToggle={e=>{if(e.currentTarget.open)void load()}}>
 <summary>A2 input and estimated cost</summary>
 {error?<p>{error}</p>:!audit?<p>Loading local record…</p>:<>
 {audit.sourceTurn&&<Field label="Saved topic explored" value={audit.investigatedTopic}/>}
 <p>{audit.model} · {audit.stage}</p>
 <Field label="Estimated A2 cost (USD)" value={audit.metrics?.usd==null?'Usage unavailable':Number(audit.metrics.usd).toFixed(6)}/>
 <Field label="Input / completion tokens" value={audit.metrics?.usage?String(audit.metrics.usage.prompt_tokens)+' / '+String(audit.metrics.usage.completion_tokens):'Unavailable'}/>
 {audit.linked?<><Field label={audit.sourceTurn?"Separate message that funded this call":"Original learner message"} value={audit.linked.message}/>
 <Field label="Known estimates for this turn (USD)" value={Number(audit.linked.knownEstimatedUSD).toFixed(6)}/>
 <Raw label="Costs by role · null means unknown" value={audit.linked.costs}/>
 <Raw label="Routing decision" value={audit.linked.route}/></>:<p>Turn totals unavailable during generation. Reopen after completion.</p>}
 {audit.request?<Raw label="A2 request before provider processing" value={audit.request}/>:<>
 <p>Earlier version · original request body unavailable.</p>
 <Raw label="Saved evidence" value={audit.legacyEvidence}/><Field label="Original version’s instruction" value={audit.legacyInstruction}/></>}
 <Raw label="A2 usage and latency" value={audit.metrics}/>
 </>}</details>
}
export default function ModelA2Panel({independent=false,enabled,token,base,spheres=[],sphere,sphereTitle}:{sphere?:string;sphereTitle?:string;spheres?:Topic[];independent?:boolean;enabled:boolean;token?:string;base:string}){
 const [data,setData]=useState<Row|null>(null),[error,setError]=useState('');
 useEffect(()=>{if(independent||!enabled||!token)return;let active=true,busy=false;const ctrl=new AbortController();const refresh=async()=>{if(busy)return;busy=true;try{const r=await fetch(base+'learner-inspector',{headers:{'x-myway-live-token':token},cache:'no-store',signal:ctrl.signal});if(!r.ok)throw Error('Inspector unavailable ('+r.status+')');const j=await r.json();if(j.schema!=='myway-live-learner-observability-v1'||j.session!=='space-live')throw Error('Invalid learner snapshot');if(active){setData({...j.discovery,topics:j.topics});setError('');}}catch(e){if(active)setError(e instanceof Error?e.message:'Inspector unavailable');}finally{busy=false;}};void refresh();const timer=setInterval(refresh,3500);return()=>{active=false;ctrl.abort();clearInterval(timer);};},[enabled,token,base,independent]);
 const [saved,setSaved]=useState<Row[]>([]),[notice,setNotice]=useState('');
 const local=enabled&&(independent||spheres.length>0);
 const [loaded,setLoaded]=useState(false);
 useEffect(()=>{
  if(!local)return;
  const host='http://127.0.0.1:3006/cf/',ctrl=new AbortController();
  let pending=false,key='';
  async function refresh(){
   if(pending)return;
   pending=true;
   try{
    const options={cache:'no-store' as const,signal:ctrl.signal};
    if(!key)key=(await (await fetch(host+'init',options)).json()).token;
    if(!key)throw Error();
    const r=await fetch(host+'a2-summary',{...options,headers:{'X-MyWay':key}});
    if(!r.ok)throw Error();
    const result=await r.json();
    if(!ctrl.signal.aborted){setSaved(result.rows);setLoaded(true);setNotice(result.unreadable?'Some A2 records could not be read.':'')}
   }catch{key='';if(!ctrl.signal.aborted)setNotice('Local A2 history unavailable. Showing any previously loaded records.')}
   finally{pending=false}
  }
  void refresh();const timer=setInterval(refresh,8000);
  return ()=>{ctrl.abort();clearInterval(timer)};
 },[local]);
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
 const records=new Map<string,Row>();
 for(const r of [...ops.filter(related),...hist.filter(related)].sort((a,b)=>(Date.parse(a.created_at)||0)-(Date.parse(b.created_at)||0))){
  const id=r.operation_id||r.question_id||r.question?.id||r.id||'row-'+records.size;
  const key='discovery:'+id,old=records.get(key);
  const ids=links.get(id)||r.question?.focus_topic_ids||r.focus_topic_ids||[r.topic_id];
  records.set(key,{key,at:Date.parse(r.created_at)||old?.at||0,
   title:ids.map((v:string)=>topics.get(aliases.get(v)||v)?.title).filter(Boolean).join(', ')||old?.title||'Unassigned',
   question:r.question?.prompt||old?.question,reason:r.question?.intention||old?.reason,
   answer:r.value??old?.answer,interpretation:r.interpretation??old?.interpretation,
   uncertainty:r.uncertainty??old?.uncertainty,state:r.status||r.kind||old?.state,
   details:[...(old?.details||[]),r]});
 }
 if(local)for(const r of saved){
  if(independent&&r.topic&&!topics.has(r.topic))continue;
  if(selected!=='all'&&r.topic!==selected)continue;
  const key='cf:'+r.id;
  records.set(key,{...r,key,title:topics.get(r.topic)?.title||'Conversation First',at:r.updated||r.at,details:r});
 }
 const rows=Array.from(records.values()).sort((a,b)=>b.at-a.at);
 const latest=rows[0];
 return <section className={styles.modelAPanel}>
 <TopicBrowser label="Model A2" topics={Array.from(topics.values())} scope={scope} choose={choose} sphere={sphere} sphereTitle={sphereTitle}/>
 {!enabled?<p>Launch live learning to inspect discovery.</p>:<>
 {error&&<p role="status">{error}</p>}
 {local&&notice&&<p role="status">{notice}</p>}
 <div className={styles.modelAMetrics}><span><b>{rows.filter(r=>r.question).length}</b> questions</span><span><b>{rows.filter(r=>r.answer!=null).length}</b> responses</span></div>
 {!latest?<p>{data||error||loaded||notice?'No A2 investigations recorded for this view yet.':'Loading investigations…'}</p>:<div key={'summary:'+selected}>
 <div className={styles.modelAOverview}><h3>Latest A2 activity</h3>
 <small>{shortTopicTitle(latest.title||'')}{latest.at?' · '+new Date(latest.at).toLocaleDateString():''} · {latest.state}</small>
 {latest.question&&<Field label="Question" value={latest.question}/>}
 {latest.reason&&<Field label={latest.question?"Why A2 asked":"Decision"} value={latest.reason}/>}
 {latest.adaptive&&<Field label="Why this topic" value={latest.adaptive.reason}/>}
 {latest.activity?<Field label="Discovery format" value={({diagram:'Custom diagram',motion:'Interactive model',hotspot:'Selectable diagram',choice:'Choose an option',order:'Arrange the steps',trend:'Predict a curve',scale:'Five-point scale'} as Record<string,string>)[latest.activity.kind]||'Written reply'}/>:latest.experience&&<Field label="Suggested experience" value={latest.experience}/>}
 {latest.usd!=null&&<small>{latest.model} · estimated US${Number(latest.usd).toFixed(6)} · {latest.ms} ms</small>}
 {latest.turn&&latest.key.startsWith("cf:")&&<Audit key={latest.id} id={latest.id}/>}
 {latest.answer!=null&&<Field label="Learner response" value={latest.answer}/>}
 {latest.interpretation!=null&&<Field label="Provisional interpretation" value={latest.interpretation}/>}
 {latest.uncertainty!=null&&<Field label={latest.key.startsWith('cf:')?'Uncertainty when asked':'Remaining uncertainty'} value={latest.uncertainty}/>}
 </div>
 <details className={styles.modelADetail}><summary>Investigation history ({rows.length})</summary>
 {rows.map(r=><details key={r.key} className={styles.modelADetail}><summary>{r.question||r.state||'Discovery'}</summary>
 <small>{shortTopicTitle(r.title||'')} · {r.state}</small>
 {r.answer!=null&&<Field label="Response" value={r.answer}/>}
 {r.turn&&r.key.startsWith("cf:")&&<Audit id={r.id}/>}
 <Raw label="Record details" value={r.details}/></details>)}</details>
 </div>}
 </>}</section>;
}

type Topic={id:string;title:string};

export function TopicBrowser({label,topics,scope,choose,sphere,sphereTitle}:{label:string;topics:Topic[];scope:string;choose:(id:string)=>void;sphere?:string;sphereTitle?:string}){
 const name=topics.find(t=>t.id===sphere)?.title||sphereTitle;
 return <>
 <div className={styles.sectionTitle}><h2>{label}</h2><span>{label==='Model A1'?'Selective context':'Discovery · read-only'}</span></div>
 <label>View<select value={scope} onChange={e=>choose(e.target.value)}>
 <option value="selected">Selected sphere · {sphere?shortTopicTitle(name||'Replay'):'All topics'}</option>
 <option value="all">All topics</option>
 {topics.map(t=><option key={t.id} value={t.id}>{shortTopicTitle(t.title||'')}</option>)}
 </select></label></>
}
