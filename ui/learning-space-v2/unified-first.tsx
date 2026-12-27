'use client';
import {useEffect,useRef,useState} from 'react';
import {TopicBrowser} from './model-a2-panel';
import styles from './space.module.css';
const isolated=()=>typeof window!=='undefined'&&new URLSearchParams(location.search).get('cf')==='1';
const host=isolated()?'http://127.0.0.1:3004':'http://127.0.0.1:3006';
type Route={topic:string;title:string;reason:string;routeId:string;engine?:string;ms?:number};
type Original={description?:string;chapterTitle?:string;id:string;title:string;live?:boolean};

type Row={source:string;at:number;question:string;answer:string;topic?:string;reason?:string;excerpt?:boolean};
type Preview={retrieval?:{engine:string;insights:{id:string;selected?:boolean;semantic:number;overlap:string[];reason:string}[];cache?:{hits:number;misses:number}};personalization?:{brief:string|null;picks:{id:string}[]};packet:object;rows:Row[];mode:string;available:number;fingerprint:string;bytes:number;previewMs:number};
type OldTurn={created_at?:string;message?:string;transcript?:{text:string}[]};
type Chapter={id:string;question:string;format:string};
type Sphere={linked?:boolean;id:string;title:string;description:string;chapterTitle:string;chapterCount:number;latestArtifactId:string;chapters:Chapter[]};
type Reply={linked?:boolean;id:string;topic:string;title:string;text?:string;phase:string;usd:number;error?:string};
type Observation={topic:string;at:number;pending?:boolean;id:string;title:string;input:string;status:string;elapsedMs?:number;metrics?:{usd:number};notes?:Array<{kind:string;confidence:string;source:string;quote:string;claim:string;proposal:string;next:string}>};
type Snapshot={a1Usage?:{usd:number;calls:number;unknown:number};observing?:string|null;catalog:Sphere[];active:string|null;locked:boolean;latest:Reply|null};
type Config=Snapshot&{environments?:Record<string,string>;token:string;voices:Record<string,string>;coreHash:string|null;master:string};
const empty:Sphere[]=[];
export const inConversation=()=>typeof window!=='undefined'&&location.origin==='http://127.0.0.1:3001'&&new URLSearchParams(location.search).get('cf')==='1';
async function call(path:string,token?:string,body?:object){
 const r=await fetch(host+'/cf/'+path,{cache:'no-store',signal:AbortSignal.timeout(body?30000:10000),headers:{...(token?{'X-MyWay':token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Reload to reconnect to the service.');return data;
}
export function ConversationPlayer({id,exit}:{id:string;exit:()=>void}){
 const frame=useRef<HTMLIFrameElement>(null);
 useEffect(()=>{
  function message(e:MessageEvent){if(e.origin===host&&e.source===frame.current?.contentWindow&&e.data?.kind==='cf-exit')exit()}
  window.addEventListener('message',message);return ()=>window.removeEventListener('message',message);
 },[exit]);
 return <div className={styles.replayBody} style={{position:'fixed',inset:0,zIndex:5000,width:'100vw',height:'100dvh',background:'#000'}}><button autoFocus type="button" onClick={exit} style={{position:'absolute',top:10,left:10,zIndex:2,padding:'8px 12px',borderRadius:12,background:'#111323cc',color:'#fff',border:'1px solid #ffffff30'}}>‹ Back</button><iframe ref={frame} className={styles.replayFrame} title="Conversation First playback" allowFullScreen src={host+'/?id='+encodeURIComponent(id)}/></div>
}
export function useConversationFirst(original:Original[],token?:string){
 const [solo,setSolo]=useState(false);
 const [include,setInclude]=useState(true);
 const [earlier,setEarlier]=useState<{id:string;rows:Row[];ms?:number;error?:string}>();
 const [enabled,setEnabled]=useState(false),[cfg,setCfg]=useState<Config>(),[state,setState]=useState<Snapshot>();
 const [environment,setEnvironment]=useState('hd-2d');
 const labels:Record<string,string>={'hd-2d':'Pixel Grove · HD-2D',blueprint:'Blueprint',impasto:'Impasto',newsreel:'Newsreel',native:'Native 3D'};
 const [format,setFormat]=useState('canvas'),[voice,setVoice]=useState('off'),[topic,setTopic]=useState(''),[routing,setRouting]=useState(false);
 const [waiting,setWaiting]=useState(false),[error,setError]=useState(''),[tested,setTested]=useState(''),[testing,setTesting]=useState(false);
 const [ignored,setIgnored]=useState(''),[proposal,setProposal]=useState<{text:string;clear:()=>void;packet:object;route:Route}|null>(null);
 const dialog=useRef<HTMLDialogElement>(null),checkFrame=useRef<HTMLIFrameElement>(null),sending=useRef(false);
 const pendingFilm=useRef<string|null>(null);
 const [completed,setCompleted]=useState<Reply|null>(null);
 useEffect(()=>{
  if(solo||!state)return;
  if(state.active){pendingFilm.current=state.active;setCompleted(null);return}
  const r=state.latest;
  if(!r||pendingFilm.current!==r.id)return;
  if(r.phase==='saved'){setCompleted(r);pendingFilm.current=null}
  if(r.phase==='failed'||r.phase==='clarify')pendingFilm.current=null;
 },[solo,state]);
 const latest=state?.latest,clarify=latest?.phase==='clarify'&&latest.id!==ignored?latest:null;
 const items=state?.catalog??empty;
 const target=clarify?.topic??topic;
 const link=solo?undefined:original.find(t=>t.id===target);
 const destinations=solo?items:[...original,...items.filter(t=>!t.linked&&!original.some(o=>o.id===t.id))];
 const [timeline,setTimeline]=useState<Row[]>([]);
 const [readError,setReadError]=useState('');
 const [restored,setRestored]=useState(false);
 const touched=useRef(false);
 const prepared=earlier?.id===target?earlier:undefined;
 const shared=!solo&&include&&!!link?.live;
 useEffect(()=>{
  if(!cfg||solo||touched.current||restored||proposal||clarify)return;
  let prior:string|null=null;
  try{prior=localStorage.getItem('myway-6354-topic')}catch{}
  if(!prior||destinations.some(t=>t.id===prior)){
   setRestored(true);if(prior)setTopic(prior);
  }
 },[cfg,solo,original,items,proposal,clarify,restored]);
 function remember(id:string){
  touched.current=true;setRestored(true);setTopic(id);
  if(!solo)try{localStorage.setItem('myway-6354-topic',id)}catch{}
 }
 useEffect(()=>{
  setEarlier(undefined);setTimeline([]);setReadError('');
  if(!cfg||solo||!target)return;
  let alive=true;
  const start=performance.now(),ctrl=new AbortController(),limit=setTimeout(()=>ctrl.abort(),12000);
  call('history?topic='+encodeURIComponent(target),cfg.token).then(rows=>{if(alive)setTimeline(rows)}).catch(()=>{if(alive)setReadError('Conversation timeline unavailable.')});
  if(shared&&token){
   fetch('http://127.0.0.1:8880/live/journey-history?experience='+encodeURIComponent(target),{headers:{'x-myway-live-token':token},signal:ctrl.signal})
    .then(async res=>{
     const data=await res.json();if(!res.ok||data.experience_id!==target)throw Error();
     const rows:Row[]=(data.turns as OldTurn[]).map(t=>({topic:target,source:'Learning Space',at:Date.parse(t.created_at||'')||0,question:t.message?.trim()??'',answer:t.transcript?.map(c=>c.text).join(' ').trim()??''})).filter(t=>t.question||t.answer);
     if(alive)setEarlier({id:target,rows,ms:performance.now()-start});
    }).catch(()=>{if(alive)setEarlier({id:target,rows:[],error:'Original history unavailable. Try again or switch memory off.'})});
  }
  return ()=>{alive=false;clearTimeout(limit);ctrl.abort()};
 },[shared,token,target,cfg,solo,latest?.id,latest?.phase]);
 const combined=[...(shared?prepared?.rows??[]:[]),...timeline].sort((a,b)=>a.at-b.at);
 const [preview,setPreview]=useState<Preview>();
 const [previewError,setPreviewError]=useState('');
 useEffect(()=>{
  setPreview(undefined);setPreviewError('');
  if(!proposal||!cfg||solo)return;
  let alive=true;
  const start=performance.now();
  call('memory',cfg.token,proposal.packet).then(data=>{
   if(alive)setPreview({...data,previewMs:performance.now()-start,packet:proposal.packet});
  }).catch(e=>{if(alive)setPreviewError(e.message||'Could not prepare memory.')});
  return ()=>{alive=false};
 },[proposal,cfg,solo]);
 const busy=!!state?.active||waiting||routing;
 const canSend=!!cfg&&!busy&&!state?.observing&&!state?.locked&&!testing&&!proposal&&(format==='canvas'||!!tested);
 const [connection,setConnection]=useState(''),[choices,setChoices]=useState<{id:string;topic:string;at:number;title:string;phase:string}[]>([]);
 const phase=connection||error||(routing?'Finding the right topic…':state?.observing?'Film saved · A1 working before next send…':state?.locked?'Billing unresolved. Check usage before sending.':waiting?'Submitting…':busy?(latest?.phase==='painting'?'Preparing film and narration…':'Considering your question…'):clarify?'Reply in the message box.':testing?'Checking 3D…':!cfg?'Connecting…':format==='three'&&!tested?'Run the free 3D check.':latest?.phase==='failed'?'Stopped. See MyWay for details.':latest?.phase==='saved'?'Saved · Double-click a sphere to enter.':'Ready · Review before sending');
 useEffect(()=>{
  if(location.origin!=='http://127.0.0.1:3001'||new URLSearchParams(location.search).get('legacy')==='1'&&!isolated())return;
  setSolo(isolated());
  if(!isolated())try{setInclude(localStorage.getItem('myway-6354-memory')!=='off')}catch{}
  setEnabled(true);
 },[]);
 const chosen=useRef<string|null>(null);


 const [packing,setPacking]=useState(false);
 const [choice,setChoice]=useState(''),[exportNote,setExportNote]=useState('');
 useEffect(()=>{
  if(!enabled||waiting)return;
  let alive=true,timer=0;
  async function refresh(){
   try{
    if(!cfg){
     const c:Config&{release?:string}=await call('init');
     if(!alive||sending.current)return;
     if(!solo&&c.release!=='635.3.2')throw Error('Stop the old 3006 service and launch 635.3.2.');
     setVoice(chosen.current&&Object.prototype.hasOwnProperty.call(c.voices,chosen.current)?chosen.current:'kokoro:af_heart' in c.voices?'kokoro:af_heart':'off');
     setCfg(c);setState(c);setConnection('');
     setError(old=>old.startsWith('Unknown submission')?'Reconnected. Check the latest submission before sending again.':old);
     return;
    }
    const next:Snapshot=await call('status',cfg.token);
    if(!alive||sending.current)return;
    setState(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
    if(state?.active&&!next.active&&next.latest?.phase==='saved')remember(next.latest.topic);
    timer=window.setTimeout(refresh,next.active||next.observing?1200:7000);
   }catch(e){
    if(!alive||sending.current)return;
    setConnection(e instanceof Error&&e.message.startsWith('Stop the old')?e.message:'Reconnecting to '+host+' · No generation will be retried.');
    if(cfg){setCfg(undefined);setProposal(null);dialog.current?.close();setTesting(false);setTested('');return}
    timer=window.setTimeout(refresh,3000);
   }
  }
  timer=window.setTimeout(refresh,cfg?(state?.active?500:7000):0);
  return ()=>{alive=false;clearTimeout(timer)};
 },[enabled,solo,cfg,waiting,state?.active]);
 useEffect(()=>{
  if(!cfg||solo||state?.active)return;
  let alive=true;
  call('choices',cfg.token).then(rows=>{if(alive){setChoices(rows.filter((r:any,i:number)=>rows.findIndex((x:any)=>x.topic===r.topic)===i));setChoice('')}}).catch(()=>{if(alive)setExportNote('Could not load export list. Reconnect to 635.3.2.')});
  return ()=>{alive=false};
 },[cfg,solo,state?.active,latest?.id]);
 async function download(){
  const id=choice||choices[0]?.id;
  if(!cfg||!id||packing||!window.confirm('Export this entire private topic, including messages, reviewed history, model prompts and outputs, A1, replay code, available narration and playback records? Review before sharing.'))return;
  setPacking(true);setExportNote('Preparing journey…');
  try{
   const res=await fetch(host+'/cf/export',{method:'POST',headers:{'Content-Type':'application/json','X-MyWay':cfg.token},body:JSON.stringify({id,journey:true,confirm:true})});
   if(!res.ok||!res.headers.get('content-type')?.includes('application/zip'))throw Error();
   const url=URL.createObjectURL(await res.blob());
   const a=document.createElement('a');a.href=url;a.download='MyWay-Journey-'+id+'.zip';document.body.append(a);a.click();a.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),60000);setExportNote('Download requested. Review the file before sharing.');
  }catch{setExportNote('Export failed. Wait until A1 finishes and check the service.')}finally{setPacking(false)}
 }
 useEffect(()=>{
  if(!testing)return;
  function message(e:MessageEvent){
   if(e.origin!==host||e.source!==checkFrame.current?.contentWindow||e.data?.kind!=='cf-test')return;
   setTesting(false);
   if(cfg?.coreHash&&e.data.hash===cfg.coreHash){setTested(cfg.coreHash);setError('')}
   else setError(e.data.error||'3D unavailable');
  }
  window.addEventListener('message',message);
  const timer=setTimeout(()=>{setTesting(false);setError('3D check timed out. No generation requested.')},40000);
  return ()=>{clearTimeout(timer);window.removeEventListener('message',message)};
 },[testing,cfg]);
 useEffect(()=>{if(proposal&&!dialog.current?.open)dialog.current?.showModal()},[proposal]);
 const routingRef=useRef(false);
 async function review(text:string,clear:()=>void){
  if(!text.trim()||!canSend||!cfg||routingRef.current)return;
  routingRef.current=true;touched.current=true;setRouting(true);setError('');
  try{
   const candidates=destinations.map(t=>({id:t.id,title:t.title,description:t.description?.slice(0,480),chapterTitle:t.chapterTitle?.slice(0,160),recentAt:0}));
   if(!solo&&!clarify&&token&&/\byesterday\b/i.test(text)){
    const day=new Date();day.setDate(day.getDate()-1);
    const liveIds=new Set(original.filter(t=>t.live).map(t=>t.id));
    const queue=candidates.filter(t=>liveIds.has(t.id));
    const signal=AbortSignal.timeout(3500);
    await Promise.all(Array.from({length:3},async()=>{
     while(queue.length&&!signal.aborted){
      const row=queue.shift();if(!row)return;
      try{
       const response=await fetch('http://127.0.0.1:8880/live/journey-history?experience='+encodeURIComponent(row.id),{headers:{'x-myway-live-token':token},signal});
       const result=await response.json();
       if(response.ok&&result.experience_id===row.id)for(const t of result.turns as OldTurn[]){
        const at=Date.parse(t.created_at||'');
        if(Number.isFinite(at)&&new Date(at).toDateString()===day.toDateString())row.recentAt=Math.max(row.recentAt,at);
       }
      }catch{}
     }
    }));
   }
   const route:Route=solo?{topic:clarify?.topic||topic,title:clarify?.title||'Isolated lab',reason:'Conversation',routeId:''}:
    await call('route',cfg.token,{text,current:topic,parent:clarify?.id,items:candidates});
   const match=solo?undefined:original.find(t=>t.id===route.topic);
   if(clarify?.linked&&!match)throw Error('Waiting for the original sphere. Try again after the catalog connects.');
   const read=performance.now();
   let context:Row[]=[];
   if(include&&match?.live){
    if(!token)throw Error('Waiting for Learning Space history. Try again or turn off memory in Generation settings.');
    const res=await fetch('http://127.0.0.1:8880/live/journey-history?experience='+encodeURIComponent(route.topic),{headers:{'x-myway-live-token':token},signal:AbortSignal.timeout(12000)});
    const data=await res.json();
    if(!res.ok||data.experience_id!==route.topic)throw Error('History unavailable. Try again or turn off memory in Generation settings.');
    context=(data.turns as OldTurn[]).map(t=>({topic:route.topic,source:'Learning Space',at:Date.parse(t.created_at||'')||0,question:t.message?.trim().slice(0,1200)||'',answer:t.transcript?.map(c=>c.text).join(' ').trim().slice(0,3000)||''})).filter(t=>t.question&&t.answer);
   }
   setProposal({text,clear,route,packet:{text,routeId:route.routeId,topic:route.topic,linked:match?.title,parent:clarify?.id,context,contextConsent:!!context.length,mode:include?'auto':'off',readMs:context.length?performance.now()-read:undefined}});
  }catch(e){setError(e instanceof Error?e.message:'Unable to route. Draft retained.')}
  finally{routingRef.current=false;setRouting(false)}
 }
 async function approve(){
  if(sending.current||!proposal||!cfg||busy)return;
  if(!solo&&preview?.packet!==proposal.packet){setError('Topic changed. Cancel and review again.');return}
  sending.current=true;setWaiting(true);setError('');dialog.current?.close();setProposal(null);
  const id=crypto.randomUUID();pendingFilm.current=id;
  try{
   await call('start',cfg.token,{id,...proposal.packet,observe:!solo,fingerprint:preview?.fingerprint,previewMs:preview?.previewMs,title:proposal.route.title,format,voice,cap:.5,confirm:true,tested,environment,referenceOK:format==='canvas'?(cfg.environments?.[environment]??cfg.master):undefined});
   proposal.clear();if(proposal.route.topic)remember(proposal.route.topic);
   setState(old=>old?{...old,latest:null,active:id}:old);
  }catch(e){
   try{
    const next:Snapshot=await call('status',cfg.token);setState(next);
    if(next.latest?.id===id)proposal.clear();else setError(e instanceof Error?e.message:'Stopped. Check usage.');
   }catch{setCfg(undefined);setError('Unknown submission status. Reload to check before retrying.')}
  }finally{sending.current=false;setWaiting(false)}
 }
 const field={width:'100%',padding:8,background:'#19192d',border:'1px solid #565078',borderRadius:7};
 function voicePicker(){
  const available=Object.entries(cfg?.voices??{});
  const status=connection||error?'Service unavailable':'Connecting…';
  const control=<select aria-label={'Narration voice'} disabled={!available.length||busy||!!proposal||testing}
    style={{...field,display:'block',visibility:'visible',opacity:1,color:'#f3f0ff',colorScheme:'dark',minWidth:0,width:'100%',maxWidth:'100%',padding:8,appearance:'auto',pointerEvents:'auto'}}
    value={available.length?voice:''} onChange={e=>{chosen.current=e.target.value;setVoice(e.target.value)}}>
    {available.length?available.map(([id,label])=><option key={id} value={id}>{label}</option>):<option value="">{status}</option>}
  </select>;
  return <label style={{display:'grid',gap:5}}>Voice{control}{cfg&& !('kokoro:af_heart' in cfg.voices)&&voice==='off'&&<small>Heart unavailable · captions only</small>}</label>;
 }
 const line={borderTop:'1px solid #39344e',padding:'12px 0',fontSize:14};
 const label={cursor:'pointer',color:'#ded6ff',fontWeight:500};
 const panel=<section className={styles.conversation} style={{gap:0}}>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12}}><h2 style={{margin:0}}>MyWay</h2><small style={{color:'#b2d9ff'}}>{format==='three'?'Native 3D':labels[environment]}</small></div>
  {latest&&latest.id!==ignored?<div style={{marginBottom:12}}><strong>{latest.title}</strong>
   {latest.text&&<p style={{whiteSpace:'pre-wrap',maxHeight:'32vh',overflow:'auto',lineHeight:1.6}}>{latest.text}</p>}
   {latest.error&&<p role="alert">{latest.error}</p>}</div>:<p>Ask a question below. MyWay will find the topic.</p>}
  {(error||connection||busy||clarify||!cfg)&&<p role="status">{phase}</p>}
  {clarify&&<button onClick={()=>{setIgnored(clarify.id);remember('')}}>Start a different question</button>}
  <details style={line}><summary style={label}>Generation settings</summary>
  <fieldset disabled={busy||!!proposal||testing} style={{border:0,padding:'12px 0 0',minWidth:0,display:'grid',gap:12}}>
   <label>Format<select style={field} value={format} onChange={e=>{setFormat(e.target.value);if(cfg)setError('')}}><option value="canvas">{labels[environment]}</option><option value="three">Native 3D</option></select></label>
   {format==='three'&&(tested?<small>3D check passed</small>:<button type="button" disabled={!cfg} onClick={()=>{setTesting(true);setError('')}}>Check 3D · free</button>)}
   {voicePicker()}
   {!solo&&<label><input type="checkbox" checked={include} onChange={e=>{setInclude(e.target.checked);try{localStorage.setItem('myway-6354-memory',e.target.checked?'auto':'off')}catch{}}}/> Use topic memory</label>}
  </fieldset></details>
  {!solo&&<details style={line}><summary style={label}>History &amp; export</summary>
   {target&&<details style={{marginTop:10}}><summary style={label}>Recent topic ({combined.length})</summary><div style={{maxHeight:300,overflow:'auto'}}>{combined.map((t,i)=><div key={i}><small>{t.source} {t.at?new Date(t.at).toLocaleString():''}</small><p><strong>{t.question}</strong></p><p style={{whiteSpace:'pre-wrap'}}>{t.answer}</p></div>)}</div>{readError||prepared?.error}</details>}
   {latest&&<p>Answer and film · estimated US$ {latest.usd.toFixed(5)}</p>}
   <select style={field} aria-label="Journey to export" value={choice||choices[0]?.id||''} onChange={e=>setChoice(e.target.value)}>
    {choices.map(t=><option key={t.id} value={t.id}>{new Date(t.at).toLocaleString()} · {t.title}</option>)}</select>
   <button type="button" onClick={()=>void download()} disabled={!cfg||busy||!!state?.observing||packing||!choices.length}>{packing?'Preparing ZIP…':'Export journey ZIP'}</button>
   {exportNote&&<p role="status">{exportNote}</p>}
  </details>}
 </section>;
 const approval=<>{testing&&<iframe hidden ref={checkFrame} title="WebGL check" src={host+'/?test=1'}/>}<dialog ref={dialog} onCancel={()=>setProposal(null)} style={{background:'#17172a',color:'#f0efff',border:'1px solid #65588d',borderRadius:16,maxWidth:'min(500px,90vw)',maxHeight:'90dvh',overflowY:'auto',padding:24}}>
  <h2>Review generation</h2>
  {proposal&&<><strong>{proposal.route.topic?'Continue':'New sphere'} · {proposal.route.title}</strong><p>{proposal.route.reason}{proposal.route.engine?' · '+proposal.route.engine:''}</p></>}
  <p style={{maxHeight:100,overflow:'auto',overflowWrap:'anywhere'}}>{proposal?.text}</p>
  {solo?<p>Isolated lab · up to 30 earlier exchanges</p>:preview?.packet===proposal?.packet&&preview?<><p>{preview.mode==='auto'?'Selected sphere memory':'Memory off'} · {preview.rows.length} of {preview.available} exchanges · {Math.round(preview.previewMs)} ms local preview</p>
  {preview.retrieval&&preview.mode==='auto'&&preview.available>0&&<details><summary>Retrieval · {preview.retrieval.engine}</summary>
  <small>Local cache · {preview.retrieval.cache?.hits??0} hits · {preview.retrieval.cache?.misses??0} misses</small>
  {preview.retrieval.insights.filter(h=>h.selected).map((h,i)=><p key={h.id}>Insight {i+1} · {h.reason} · similarity {h.semantic.toFixed(2)}{h.overlap.length?' · '+h.overlap.join(', '):''}</p>)}</details>}
  {preview.rows.length>0&&<details><summary>Review the exact history sent to the teacher</summary><div style={{maxHeight:240,overflow:'auto',overflowWrap:'anywhere',whiteSpace:'pre-wrap'}}>{preview.rows.map((r,i)=><section key={i}><small>{r.source} · {r.reason}{r.excerpt?' · excerpt':''}</small><p><strong>{r.question}</strong></p><p>{r.answer}</p></section>)}</div></details>}</>:<p role="status">{previewError||'Preparing local memory preview…'}</p>}
  {!solo&&preview&&preview.packet===proposal?.packet&&preview.personalization?.brief&&<details style={line}><summary>Personalization · {preview.personalization.picks.length} A1 {preview.personalization.picks.length===1?'insight':'insights'}</summary>
  <p>Exact extra context for the teacher. Turn off memory in Generation settings to omit it.</p>
  <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:170,overflow:'auto'}}>{preview.personalization.brief}</pre></details>}
  <p>Send this message and the reviewed history to the teacher. A clarification pauses generation. An answer starts a visual call with its spoken phrases.</p>
  {proposal&&format==='canvas'?<><div style={{display:'flex'}}>{[0,1,2,3].map(i=><img key={i} alt={labels[environment]+' '+(i+1)} style={{width:'25%'}} src={host+'/still/'+environment+'/'+i}/>)}</div><p>Authorize these four {labels[environment]} references for private visual generation.</p></>:<p>Native 3D · No images</p>}
  {!solo&&<p><strong>Automatic A1 observation</strong> · After a saved film, one additional call uses your message, reviewed learner excerpts and, with memory on, related tentative A1 findings from this topic. Up to US$0.08 within the combined limit. Relevant findings may inform future answers after review. Clarification pauses A1 until you approve a reply.</p>}
  <p>Combined estimated limit US$0.50 for this submission. Narration · {cfg?.voices[voice]??'Unavailable'}</p>
  <button type="button" onClick={()=>{dialog.current?.close();setProposal(null)}}>Cancel</button>{' '}
  <button type="button" className={styles.primary} disabled={!solo&&(!preview||preview.packet!==proposal?.packet)} onClick={()=>void approve()}>{solo?'Authorize generation':'Authorize generation + A1'}</button>
 </dialog></>;
 function chooseEnvironment(v:string){
  if(!Object.prototype.hasOwnProperty.call(labels,v)||busy||proposal||testing)return;
  if(v!=='native')setEnvironment(v);
  setFormat(v==='native'?'three':'canvas');setError('');
 }
 const composerEnvironment=enabled&&!solo?<div className={styles.environmentComposer} style={{justifySelf:'end',marginLeft:'auto',padding:0,background:'transparent',border:0,flexDirection:'row-reverse'}}>
 <select aria-label="Environment" title="Choose environment" disabled={busy||!!proposal||testing} style={{display:'block',width:110,maxWidth:'38vw',height:27,fontSize:12,fontWeight:500,color:'#ddd8ee',background:'#211d31',border:'1px solid #443b56',borderRadius:16,padding:'2px 6px',cursor:'pointer',colorScheme:'dark'}} value={format==='three'?'native':environment} onChange={e=>chooseEnvironment(e.target.value)}>
 {Object.entries(labels).map(([id,label])=><option key={id} value={id} disabled={id!=='native'&&id!=='hd-2d'&&!cfg?.environments?.[id]}>{id==='hd-2d'?'Pixel Grove':label}</option>)}</select>
 {format==='three'&&!tested&&<button type="button" disabled={!cfg||testing||busy||!!proposal} onClick={()=>{setTesting(true);setError('')}}>Check 3D</button>}
 </div>:null;
 const observations=(sphere?:string,sphereTitle?:string)=><A1Topics token={cfg?.token} sphere={sphere} sphereTitle={sphereTitle}/>;
 const thought=solo||!enabled?null:routing?'Finding the right topic…':waiting?'Sending your question…':state?.active?(latest?.phase==='painting'?'Creating your visualization…':'Working on your answer…'):null;
 return {enabled,solo,thought,completed,runningId:state?.active,a1Usage:state?.a1Usage,observing:state?.observing,chooseEnvironment,currentEnvironment:format==='three'?'native':environment,environmentLocked:busy||!!proposal||testing,composerEnvironment,observations,serviceToken:cfg?.token,panel,review,approval,items,canSend,busy,phase};
}

function A1Topics({token,sphere,sphereTitle}:{token?:string;sphere?:string;sphereTitle?:string}){
 const [rows,setRows]=useState<Observation[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false);
 useEffect(()=>{
  if(!token)return;
  let live=true,timer=0;
  async function refresh(){
   let fast=false;
   try{
    const data:Observation[]=await call('observations',token);
    if(!live)return;
    fast=data.some(a=>a.pending);
    setRows(data);setReady(true);setError('');
   }catch{if(live)setError('Cannot refresh A1. Retrying automatically.')}
   if(live)timer=window.setTimeout(refresh,fast?1200:4500);
  }
  void refresh();
  return ()=>{live=false;window.clearTimeout(timer)};
 },[token]);
 const [scope,choose]=useState('selected');
 const [profile,setProfile]=useState<any>(null);
 const groups=new Map<string,Observation[]>();
 for(const a of rows){
  if(!groups.has(a.topic))groups.set(a.topic,[]);
  groups.get(a.topic)!.push(a);
 }
 const view=scope==='selected'?sphere||'all':scope;
 const turns=view==='all'?rows:groups.get(view)||[];
 const selected=view==='all'?(turns.find(a=>a.status==='Complete')||turns[0])?.topic||'':view;
 const topicRows=groups.get(selected)||[];
 const version=turns.map(t=>t.id+t.status).join('|');
 useEffect(()=>{
  let live=true;
  setProfile(null);
  if(selected&&token)void call('profile?topic='+encodeURIComponent(selected),token).then(p=>{if(live)setProfile({...p,topic:selected})}).catch(()=>{if(live)setProfile({topic:selected,error:true})});
  return ()=>{live=false};
 },[selected,token,version]);
 const active:any[]=profile?.topic===selected?profile.active||[]:[];
 const latest=topicRows.find(t=>t.status==='Complete')||topicRows[0];
 const suggestion=topicRows.flatMap(a=>a.notes||[]).find(n=>n.next)?.next;
 const block={padding:'9px 0',borderBottom:'1px solid #ffffff19'};
 const sections=[['Learner intention (provisional)','intent'],['Current understanding','demonstrated understanding'],['Remaining uncertainty','uncertainty'],['Possible misconceptions','possible misconception'],['Assumptions','assumption'],['Corrections','correction'],['Teaching preferences','teaching preference']];
 return <section className={styles.modelAPanel}>
 <TopicBrowser label="Model A1" topics={Array.from(groups,([id,t])=>({id,title:t[0].title}))} scope={scope} choose={choose} sphere={sphere} sphereTitle={sphereTitle}/>
 {(!token||error||!ready)&&<p role="status">{error||'Connecting to A1…'}</p>}
 <div className={styles.modelAMetrics}><span><b>{turns.filter(a=>a.status==='Complete').length}</b> assessments</span><span><b>{turns.reduce((n,a)=>n+(a.notes?.length||0),0)}</b> observations</span></div>
 {turns[0]&&turns[0].status!=='Complete'&&<p role="status">{turns[0].title} · {turns[0].status}</p>}
 {!latest&&ready&&<p>No A1 observations for this view yet.</p>}
 {latest&&<div key={view+selected}>
 <div className={styles.modelAOverview}><h3>Latest provisional understanding</h3>
 <small>{latest.title} · {new Date(latest.at).toLocaleDateString()}</small>
 {profile?.topic!==selected?<p>Loading profile…</p>:profile.error?<p>Profile unavailable. Switch topics to retry.</p>:<>
 {sections.map(([label,kind],i)=>{
 const entries=active.filter(h=>h.kind===kind);
 const fallback=latest.notes?.filter(n=>n.kind===kind&&n.proposal==='none'&&n.source==='current')||[];
 if(!entries.length&&!fallback.length&&i>2)return null;
 return <div className={styles.modelAField} key={kind}><h4>{label}</h4>
 {entries.length?entries.slice(0,2).map(h=><p key={h.id}>{h.claim}</p>):<p>{fallback[0]?.claim||'Not recorded'}</p>}
 {entries.length>2&&<details><summary>Show {entries.length-2} more</summary>{entries.slice(2).map(h=><p key={h.id}>{h.claim}</p>)}</details>}</div>
 })}
 {suggestion&&<div className={styles.modelAField}><h4>Teaching suggestion</h4><p>{suggestion}</p></div>}
 </>}</div>
 {!!active.length&&<details className={styles.modelADetail}><summary>Supporting evidence</summary>
 {active.map(h=><div key={h.id} style={block}><strong>{h.claim}</strong>{h.history.map((e:any,i:number)=><p key={i}>“{e.quote}”<small>{new Date(e.at).toLocaleDateString()} · {e.action} · {e.confidence} confidence</small></p>)}</div>)}</details>}
 <details className={styles.modelADetail}><summary>Changes over time · {latest.title}</summary>
 {profile?.topic===selected&&profile.events?.slice().reverse().map((e:any,i:number)=><div style={block} key={i}><small>{new Date(e.at).toLocaleDateString()} · {e.action} · {e.kind}</small><p>{e.claim}</p><small>“{e.quote}”</small></div>)}</details>
 <details className={styles.modelADetail}><summary>Messages &amp; assessment details</summary>
 {turns.map(a=><details key={a.id} style={block}><summary>{view==='all'?a.title+' · ':''}{a.input}</summary><small>{new Date(a.at).toLocaleString()} · {a.status} · {a.elapsedMs??'—'} ms · {a.metrics?'US$'+a.metrics.usd.toFixed(5):'No cost recorded'}</small>
 {a.notes?.map((n,i)=><div style={block} key={i}>{n.kind} · {n.confidence} · {n.proposal}<p>{n.claim}</p><p>“{n.quote}” · {n.source}</p><p>{n.next}</p></div>)}</details>)}</details>
 </div>}</section>
}
