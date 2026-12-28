'use client';
import {useState,useEffect} from 'react';
type Topic={id:string;title:string};
type Row=Record<string,any>;
const host='http://127.0.0.1:3006/cf/';
const money=(v:number)=>'$'+v.toFixed(6);
export default function Investigation({topic,topics}:{topic:string;topics:Topic[]}){
 const [rows,set]=useState<Row[]>([]),[busy,wait]=useState(false),[error,fail]=useState(''),[preview,show]=useState<Row|null>(null),[answer,write]=useState(''),[related,link]=useState('');
 const latest=rows[0],open=latest?.state==='open',later=latest?.state==='later';
 async function send(action:string){
  wait(true);fail('');
  try{
   const init=await fetch(host+'init',{cache:'no-store'});
   if(!init.ok)throw Error('Conversation First unavailable.');
   const {token}=await init.json();
   const r=await fetch(host+'investigate',{method:'POST',headers:{'Content-Type':'application/json','X-MyWay':token},body:JSON.stringify({action,topic,related,id:latest?.id,state:latest?.state,answer:action==='answer'?answer:undefined,fingerprint:preview?.fingerprint})});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Restart Learning Space with the updated launcher.');
   if(action==='preview')show(data);
   else {show(null);set(data.rows);write('')}
  }catch(e){show(null);fail(e instanceof Error?e.message:'Refresh before retrying.')}
  finally{wait(false)}
 }
 useEffect(()=>{void send('list')},[topic]);
 return <div style={{background:'linear-gradient(125deg,#edf6ff,#f3efff)',color:'#25264b',borderRadius:14,padding:12,overflowWrap:'anywhere',margin:'12px 0'}}>
 <strong>Explore your understanding</strong>
 <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0,margin:0}}>
 {latest&&<><p>{latest.question||latest.reason||'Waiting for A2'}</p>
 {latest.answer&&<p>Your response · {latest.answer}</p>}
 <small>{latest.state} · {latest.model} · {latest.metrics?money(latest.metrics.usd)+' estimated · '+latest.metrics.ms+' ms':'usage unconfirmed'}</small>
 <details><summary>Why this question?</summary>{latest.reason}<p>{latest.uncertainty}</p><small>Uncertainty at generation, before any response.</small></details></>}
 {open?<><textarea aria-label="Your reasoning" style={{width:'100%',boxSizing:'border-box'}} rows={3} placeholder="What do you predict, and why?" maxLength={1200} value={answer} onChange={e=>write(e.target.value)}/>
 <button disabled={!answer.trim()} onClick={()=>send('answer')}>Save response</button> <button onClick={()=>send('later')}>Later</button> <button onClick={()=>send('skip')}>Skip</button>
 <p>Saved locally for future A2 questions. No automatic grading.</p></>:later?<button onClick={()=>send('resume')}>Resume question</button>:latest?.state==='running'?null:preview?<div>
 <p>Review what {preview.model} will receive. One request, estimated reservation US{money(preview.usd)}.</p>
 <pre style={{whiteSpace:'pre-wrap',maxHeight:210,overflow:'auto'}}>{JSON.stringify(preview.evidence,null,2)}</pre>
 <button onClick={()=>send('ask')}>Ask A2 once</button> <button onClick={()=>show(null)}>Cancel</button></div>:<>
 <p>Use up to four recent messages per topic, relevant A1 notes and prior A2 responses.</p>
 <select aria-label="Related topic" style={{maxWidth:'100%'}} value={related} onChange={e=>link(e.target.value)}>
 <option value="">This topic only</option>{topics.filter(t=>t.id!==topic).map(t=><option key={t.id} value={t.id}>Also use {t.title}</option>)}</select>
 <button onClick={()=>send('preview')}>Preview evidence · free</button></>}
 {rows.length>0&&<details><summary>A2 history · {rows.length} · known estimates US{money(rows.reduce((s,r)=>s+(r.metrics?.usd??0),0))}</summary>
 {rows.map(r=><details key={r.id}><summary>{new Date(r.at).toLocaleString()} · {r.state}</summary><pre style={{whiteSpace:'pre-wrap',maxHeight:300,overflow:'auto'}}>{JSON.stringify(r,null,2)}</pre></details>)}</details>}
 <button onClick={()=>send('list')}>Refresh A2</button>
 </fieldset>
 <div role="status">{busy?'Working…':error}</div></div>
}
