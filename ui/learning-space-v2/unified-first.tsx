'use client';
import {shortTopicTitle} from './topic-labels.mjs';
import {useEffect,useRef,useState} from 'react';
import {TopicBrowser} from './model-a2-panel';
import styles from './space.module.css';
const isolated=()=>typeof window!=='undefined'&&new URLSearchParams(location.search).get('cf')==='1';
const host=isolated()?'http://127.0.0.1:3004':'http://127.0.0.1:3006';
type Route={topic:string;title:string;reason:string;routeId:string;rule?:string;signals?:{title:string;anchors:number;similarity:number}[];engine?:string;ms?:number};
type Original={description?:string;chapterTitle?:string;id:string;title:string;live?:boolean};

type Row={source:string;at:number;question:string;answer:string;topic?:string;reason?:string;excerpt?:boolean};
type Preview={priorVisual?:{revision?:string;style:string;renderer:string;phrases:number;status:string;reference?:string;shots:{jpeg:string;i:number;t:number}[];paletteHints:string[]}|null;retrieval?:{engine:string;insights:{id:string;selected?:boolean;semantic:number;overlap:string[];reason:string}[];cache?:{hits:number;misses:number}};personalization?:{shared?:{hint:string}|null;discovery?:{id:string}|null;brief:string|null;picks:{id:string}[]};packet:object;rows:Row[];mode:string;available:number;fingerprint:string;bytes:number;previewMs:number};
type OldTurn={created_at?:string;message?:string;transcript?:{text:string}[]};
type Chapter={id:string;question:string;format:string};
type Sphere={linked?:boolean;id:string;title:string;description:string;chapterTitle:string;chapterCount:number;latestArtifactId:string;chapters:Chapter[]};
type Reply={continuity?:{mode:string;reason:string;reference:string;extraReservationUSD:number};linked?:boolean;id:string;topic:string;title:string;text?:string;phase:string;usd:number;error?:string};
type Observation={topic:string;at:number;pending?:boolean;id:string;title:string;input:string;status:string;elapsedMs?:number;metrics?:{usd:number};notes?:Array<{kind:string;confidence:string;source:string;quote:string;claim:string;proposal:string;next:string}>};
type Snapshot={a2Card?:(import('./a2-sidebar').Probe&{topic?:string})|null;a2Working?:boolean;a1Usage?:{usd:number;calls:number;unknown:number};observing?:string|null;catalog:Sphere[];active:string|null;locked:boolean;latest:Reply|null};
type Config=Snapshot&{environments?:Record<string,string>;token:string;voices:Record<string,string>;coreHash:string|null;master:string};
const empty:Sphere[]=[];
export const inConversation=()=>typeof window!=='undefined'&&location.origin==='http://127.0.0.1:3001'&&new URLSearchParams(location.search).get('cf')==='1';
async function call(path:string,token?:string,body?:object){
 const r=await fetch(host+'/cf/'+path,{cache:'no-store',signal:AbortSignal.timeout(body?30000:10000),headers:{...(token?{'X-MyWay':token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Reload to reconnect to the service.');return data;
}
export function ConversationPlayer({id,exit,active=true,onPrepared}:{id:string;exit:()=>void;active?:boolean;onPrepared?:(id:string)=>void}){
 const frame=useRef<HTMLIFrameElement>(null);
 const [capture91]=useState(()=>{try{return localStorage.getItem('myway-6354-memory')!=='off'}catch{return false}});
 useEffect(()=>{
  const sync=()=>frame.current?.contentWindow?.postMessage({kind:'cf-visible941',active},host);
  function message(e:MessageEvent){
   if(e.origin!==host||e.source!==frame.current?.contentWindow)return;
   if(e.data?.kind==='cf-mounted941')sync();
   if(e.data?.kind==='cf-prepared941')onPrepared?.(id);
   if(active&&e.data?.kind==='cf-exit')exit();
  }
  sync();
  if(active)frame.current?.focus({preventScroll:true});
  window.addEventListener('message',message);return ()=>window.removeEventListener('message',message);
 },[exit,active,id,onPrepared]);
 return <div className={styles.replayBody} style={{position:'fixed',inset:0,zIndex:5000,width:'100vw',height:'100dvh',background:'#000'}}><button type="button" onClick={exit} style={{position:'absolute',top:10,left:10,zIndex:2,padding:'8px 12px',borderRadius:12,background:'#111323cc',color:'#fff',border:'1px solid #ffffff30'}}>‹ Back</button><iframe ref={frame} className={styles.replayFrame} title="Conversation First playback" allowFullScreen src={host+'/?id='+encodeURIComponent(id)+(isolated()?'':'&warm941=1')+(capture91?'&visualMemory=1':'')}/></div>
}
export function useConversationFirst(original:Original[],token?:string){
 const [solo,setSolo]=useState(false);
 const [include,setInclude]=useState(true);
 const [shareFrame,setShareFrame]=useState(false);
 const [earlier,setEarlier]=useState<{id:string;rows:Row[];ms?:number;error?:string}>();
 const [enabled,setEnabled]=useState(false),[cfg,setCfg]=useState<Config>(),[state,setState]=useState<Snapshot>();
 const [environment,setEnvironment]=useState('hd-2d');
 const labels:Record<string,string>={'hd-2d':'Pixel Grove · HD-2D',blueprint:'Blueprint',impasto:'Impasto',newsreel:'Newsreel',native:'Native 3D'};
 const [format,setFormat]=useState('canvas'),[voice,setVoice]=useState('off'),[topic,setTopic]=useState(''),[routing,setRouting]=useState(false);
 const [waiting,setWaiting]=useState(false),[error,setError]=useState(''),[tested,setTested]=useState(''),[testing,setTesting]=useState(false);
 const [ignored,setIgnored]=useState(''),[forceNew,setForceNew]=useState(false);
 const [receipt,setReceipt]=useState<{id:string;route:Route;preview?:Preview}>();
 const checkFrame=useRef<HTMLIFrameElement>(null),sending=useRef(false);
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
  if(!cfg||solo||touched.current||restored||clarify)return;
  let prior:string|null=null;
  try{prior=localStorage.getItem('myway-6354-topic')}catch{}
  if(!prior||destinations.some(t=>t.id===prior)){
   setRestored(true);if(prior)setTopic(prior);
  }
 },[cfg,solo,original,items,clarify,restored]);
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
 const busy=!!state?.active||waiting||routing;
 const canSend=!!cfg&&!busy&&!state?.observing&&!state?.locked&&!testing&&(format==='canvas'||!!tested);
 const [connection,setConnection]=useState(''),[choices,setChoices]=useState<{id:string;topic:string;at:number;title:string;phase:string}[]>([]);
 const phase=connection||error||(routing?'Finding the right topic…':state?.observing?'Film saved · A1 working before next send…':state?.locked?'Billing unresolved. Check usage before sending.':waiting?'Submitting…':busy?(latest?.phase==='painting'?'Preparing film and narration…':'Considering your question…'):clarify?'Reply in the message box.':testing?'Checking 3D…':!cfg?'Connecting…':format==='three'&&!tested?'Run the free 3D check.':latest?.phase==='failed'?'Stopped. See MyWay for details.':latest?.phase==='saved'?'Saved · Double-click a sphere to enter.':'Ready · Send starts generation · US$0.50 estimated limit');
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
    timer=window.setTimeout(refresh,next.active||next.observing||next.a2Working?1200:7000);
   }catch(e){
    if(!alive||sending.current)return;
    setConnection(e instanceof Error&&e.message.startsWith('Stop the old')?e.message:'Reconnecting to '+host+' · No generation will be retried.');
    if(cfg){setCfg(undefined);setTesting(false);setTested('');return}
    timer=window.setTimeout(refresh,3000);
   }
  }
  timer=window.setTimeout(refresh,cfg?(state?.active||state?.observing||state?.a2Working?900:7000):0);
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
  if(!cfg||!id||packing||!window.confirm('Export this entire private topic, including messages, reviewed history, model prompts and outputs, A1, linked A2 usage, replay code, available narration, visual questions and answers, and playback records? Review before sharing.'))return;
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
 const routingRef=useRef(false);
 async function send(text:string,clear:()=>void){
  if(!text.trim()||!canSend||!cfg||routingRef.current||sending.current)return;
  const newTopic=forceNew&&!clarify&&!solo;
  routingRef.current=true;touched.current=true;setRouting(true);setError('');
  try{
   const candidates=destinations.map(t=>({id:t.id,title:t.title,description:t.description?.slice(0,480),chapterTitle:t.chapterTitle?.slice(0,160),recentAt:0}));
   if(!solo&&!clarify&&!newTopic&&token&&/\byesterday\b/i.test(text)&&/\b(?:discussed|talked about|back to|revisit|return to|continue|previous|pick up|covered|learned|left off|discuss|learn|talk about|cover)\b/i.test(text)){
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
    await call('route',cfg.token,{text,newTopic,visualFollow:include,current:topic,parent:clarify?.id,items:candidates});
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
   const packet={text,shareFrame:include&&format==='canvas'&&shareFrame,routeId:route.routeId,topic:route.topic,linked:match?.title,parent:clarify?.id,context,contextConsent:!!context.length,mode:include?'auto':'off',readMs:context.length?performance.now()-read:undefined};
   let preview:Preview|undefined;
   if(!solo){
    const started=performance.now();
    const result=await call('memory',cfg.token,packet);
    if(!result?.fingerprint||result.mode!==packet.mode)throw Error('Memory changed. Message not submitted.');
    preview={...result,packet,previewMs:performance.now()-started};
   }
   const id=crypto.randomUUID();
   sending.current=true;setWaiting(true);setRouting(false);pendingFilm.current=id;
   const accepted=()=>{
    clear();setForceNew(false);setReceipt({id,route,preview});
    if(route.topic)remember(route.topic);
   };
   try{
   await call('start',cfg.token,{id,...packet,observe:!solo,autoA2:!solo&&preview?.mode==='auto',fingerprint:preview?.fingerprint,previewMs:preview?.previewMs,title:route.title,format,voice,cap:.5,confirm:true,tested,environment,referenceOK:format==='canvas'?(cfg.environments?.[environment]??cfg.master):undefined});
    accepted();
    setState(old=>old?{...old,latest:null,active:id}:old);
   }catch(e){
    try{
     const next:Snapshot=await call('status',cfg.token);setState(next);
     if(next.latest?.id===id||next.active===id)accepted();
     else {pendingFilm.current=null;setError(e instanceof Error?e.message:'Stopped. Check usage.')}
    }catch{setCfg(undefined);setError('Unknown submission status. Reload to check before retrying.')}
   }finally{sending.current=false;setWaiting(false)}
  }catch(e){setError(e instanceof Error?e.message:'Unable to prepare message. Draft retained.')}
  finally{routingRef.current=false;setRouting(false)}
 }
 const preview=receipt?.preview;
 const field={width:'100%',padding:8,background:'#19192d',border:'1px solid #565078',borderRadius:7};
 function voicePicker(){
  const available=Object.entries(cfg?.voices??{});
  const status=connection||error?'Service unavailable':'Connecting…';
  const control=<select aria-label={'Narration voice'} disabled={!available.length||busy||testing}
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
  {latest&&latest.id!==ignored?<div style={{marginBottom:12}}><strong>{shortTopicTitle(latest.title||'')}</strong>
   {latest.text&&<p style={{whiteSpace:'pre-wrap',maxHeight:'32vh',overflow:'auto',lineHeight:1.6}}>{latest.text}</p>}
   {latest.error&&<p role="alert">{latest.error}</p>}</div>:<p>Ask a question below. MyWay will find the topic.</p>}
  {(error||connection||busy||clarify||!cfg)&&<p role="status">{phase}</p>}
  {clarify&&<button onClick={()=>{setIgnored(clarify.id);remember('')}}>Start a different question</button>}
  <details style={line}><summary style={label}>Generation settings</summary>
  <fieldset disabled={busy||testing} style={{border:0,padding:'12px 0 0',minWidth:0,display:'grid',gap:12}}>
   {!solo&&!clarify&&<label><input type="checkbox" checked={forceNew} onChange={e=>setForceNew(e.target.checked)}/> Start next message in a new sphere</label>}
   <small>Send starts paid generation with the selected environment and voice. Estimated limit US$0.50, including A1 and eligible A2. Canvas uses four style references. With memory on, A2 may revisit another saved topic.</small>
   <label>Format<select style={field} value={format} onChange={e=>{setFormat(e.target.value);if(cfg)setError('')}}><option value="canvas">{labels[environment]}</option><option value="three">Native 3D</option></select></label>
   {format==='three'&&(tested?<small>3D check passed</small>:<button type="button" disabled={!cfg} onClick={()=>{setTesting(true);setError('')}}>Check 3D · free</button>)}
   {voicePicker()}
   {!solo&&<label><input type="checkbox" checked={include} onChange={e=>{setInclude(e.target.checked);try{localStorage.setItem('myway-6354-memory',e.target.checked?'auto':'off')}catch{}}}/> Use topic memory, local visual snapshots and shared teaching preferences</label>}
   {!solo&&include&&<small>Same-topic follow-ups may send short scene notes, up to three recent edit requests from the active branch and narration excerpts to the teacher and visual model. The visual model may also receive color and camera hints.</small>}
   {!solo&&include&&format==='canvas'&&<label><input type="checkbox" checked={shareFrame} onChange={e=>setShareFrame(e.target.checked)}/> Allow one prior canvas snapshot for visual continuity this session</label>}
  </fieldset></details>
   {receipt&&<details><summary>Last send · {shortTopicTitle((latest?.id===receipt.id&&latest.title)||receipt.route.title||'')}</summary><p>{receipt.route.topic?'Existing sphere':'New sphere'} · {receipt.route.reason}</p>
   <small>{receipt.route.engine||'Local'} · {receipt.route.ms??0} ms</small>
   {!!receipt.route.signals?.length&&<details><summary>Closest topics</summary>{receipt.route.signals.map((s,i)=><p key={i}>{shortTopicTitle(s.title)} · {s.anchors} title matches{receipt.route.engine?.startsWith('MiniLM')?' · similarity '+s.similarity.toFixed(2):''}</p>)}</details>}
   {preview&&<><p>{preview.mode==='auto'?'Topic memory':'Memory off'} · {preview.rows.length} of {preview.available} exchanges · {Math.round(preview.previewMs)} ms</p>
  {latest?.id===receipt.id&&latest.continuity&&<p>Visual · {latest.continuity.mode} · {latest.continuity.reason} · Reference: {latest.continuity.reference}<br/>Extra visual reservation US${latest.continuity.extraReservationUSD.toFixed(5)} (estimate)</p>}
  {preview.priorVisual&&<details style={line}><summary>Previous visual · {preview.priorVisual.style}</summary>
  <p>{preview.priorVisual.status} · {preview.priorVisual.phrases} phrases · {preview.priorVisual.revision&&preview.priorVisual.revision!=='original'?'Active edit':'Original'}</p>
  <div style={{display:'flex',gap:5}}>{preview.priorVisual.shots.map((f,i)=><div key={i} style={{flex:1,minWidth:0}}><img alt={'Previous film at '+f.t.toFixed(1)+' seconds'} width="192" height="108" style={{width:'100%',height:'auto',borderRadius:6}} src={f.jpeg}/><small>{f.t.toFixed(1)} s</small></div>)}</div>
  <p>{preview.priorVisual.reference}</p>
  {!!preview.priorVisual.paletteHints.length&&<div aria-label="Colors found in source" style={{display:'flex',gap:3,flexWrap:'wrap'}}>{preview.priorVisual.paletteHints.map(c=><span key={c} title={c} style={{backgroundColor:c,width:13,height:13,borderRadius:4}}/>)}</div>}
  </details>}
  {preview.retrieval&&preview.mode==='auto'&&preview.available>0&&<details><summary>Retrieval · {preview.retrieval.engine}</summary>
  <small>Local cache · {preview.retrieval.cache?.hits??0} hits · {preview.retrieval.cache?.misses??0} misses</small>
  {preview.retrieval.insights.filter(h=>h.selected).map((h,i)=><p key={h.id}>Insight {i+1} · {h.reason} · similarity {h.semantic.toFixed(2)}{h.overlap.length?' · '+h.overlap.join(', '):''}</p>)}</details>}
  {preview.rows.length>0&&<details><summary>Review the exact history sent to the teacher</summary><div style={{maxHeight:240,overflow:'auto',overflowWrap:'anywhere',whiteSpace:'pre-wrap'}}>{preview.rows.map((r,i)=><section key={i}><small>{r.source} · {r.reason}{r.excerpt?' · excerpt':''}</small><p><strong>{r.question}</strong></p><p>{r.answer}</p></section>)}</div></details>}</>}
  {!solo&&preview&&preview.personalization?.brief&&<details style={line}><summary>Personalization · {preview.personalization.picks.length} A1 {preview.personalization.picks.length===1?'insight':'insights'}{preview.personalization.discovery?' · 1 A2 answer':''}{preview.personalization.shared?' · Learner preference':''}</summary>
  <p>Exact extra context for the teacher. Turn off memory in Generation settings to omit it.</p>
  <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:170,overflow:'auto'}}>{preview.personalization.brief}</pre></details>}
   </details>}
  {!solo&&<details style={line}><summary style={label}>History &amp; export</summary>
   {target&&<details style={{marginTop:10}}><summary style={label}>Recent topic ({combined.length})</summary><div style={{maxHeight:300,overflow:'auto'}}>{combined.map((t,i)=><div key={i}><small>{t.source} {t.at?new Date(t.at).toLocaleString():''}</small><p><strong>{t.question}</strong></p><p style={{whiteSpace:'pre-wrap'}}>{t.answer}</p></div>)}</div>{readError||prepared?.error}</details>}
   {latest&&<p>Answer and film · estimated US$ {latest.usd.toFixed(5)}</p>}
   <select style={field} aria-label="Journey to export" value={choice||choices[0]?.id||''} onChange={e=>setChoice(e.target.value)}>
    {choices.map(t=><option key={t.id} value={t.id}>{new Date(t.at).toLocaleString()} · {shortTopicTitle(t.title||'')}</option>)}</select>
   <button type="button" onClick={()=>void download()} disabled={!cfg||busy||!!state?.observing||packing||!choices.length}>{packing?'Preparing ZIP…':'Export journey ZIP'}</button>
   {exportNote&&<p role="status">{exportNote}</p>}
  </details>}
 </section>;
 const webglCheck=testing?<iframe hidden ref={checkFrame} title="WebGL check" src={host+'/?test=1'}/>:null;
 function chooseEnvironment(v:string){
  if(!Object.prototype.hasOwnProperty.call(labels,v)||busy||testing)return;
  if(v!=='native')setEnvironment(v);
  setFormat(v==='native'?'three':'canvas');setError('');
 }
 const composerEnvironment=enabled&&!solo?<div className={styles.environmentComposer} style={{justifySelf:'end',marginLeft:'auto',padding:0,background:'transparent',border:0,flexDirection:'row-reverse'}}>
 <select aria-label="Environment" title="Choose environment" disabled={busy||testing} style={{display:'block',width:110,maxWidth:'38vw',height:27,fontSize:12,fontWeight:500,color:'#ddd8ee',background:'#211d31',border:'1px solid #443b56',borderRadius:16,padding:'2px 6px',cursor:'pointer',colorScheme:'dark'}} value={format==='three'?'native':environment} onChange={e=>chooseEnvironment(e.target.value)}>
 {Object.entries(labels).map(([id,label])=><option key={id} value={id} disabled={id!=='native'&&id!=='hd-2d'&&!cfg?.environments?.[id]}>{id==='hd-2d'?'Pixel Grove':label}</option>)}</select>
 {format==='three'&&!tested&&<button type="button" disabled={!cfg||testing||busy} onClick={()=>{setTesting(true);setError('')}}>Check 3D</button>}
 </div>:null;
 const observations=(sphere?:string,sphereTitle?:string)=><A1Topics token={cfg?.token} sphere={sphere} sphereTitle={sphereTitle}/>;
 const thought=solo||!enabled?null:routing?'Finding the right topic…':waiting?'Sending your question…':state?.active?(latest?.phase==='painting'?'Creating your visualization…':'Working on your answer…'):null;
 const candidate=state?.a2Card;
 const a2Card=include&&!solo&&(!busy||candidate?.sourceTurn||state?.active&&candidate?.turn===state.active)?candidate:null;
 async function respondA2(action:string,answer?:string,selection?:number[]){
  if(!cfg||!a2Card)throw Error('No active question');
  const {id,revision}=a2Card;
  const result=await call('a2-response',cfg.token,{id,revision,action,answer,selection});
  setState(old=>old&&old.a2Card?.id===id?{...old,a2Card:result.card}:old);
 }
 return {a2Card,respondA2,enabled,solo,thought,completed,runningId:state?.active,a1Usage:state?.a1Usage,observing:state?.observing,chooseEnvironment,currentEnvironment:format==='three'?'native':environment,environmentLocked:busy||testing,composerEnvironment,observations,serviceToken:cfg?.token,panel,send,webglCheck,items,canSend,busy,phase};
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
 type Pattern76={label:string;code:string;state:string;hint:string;support:number;questions:number;challenge:number;sources:{title:string;role?:string;history:{quote:string;at:number;action:string;role?:string}[]}[]};
 const [patterns76,setPatterns76]=useState<Pattern76[]|null>(null);
 const [failed76,setFailed76]=useState(false);
 const revision76=rows.map(t=>t.id+t.status).join('|');
 useEffect(()=>{
  let live=true;
  if(token)void call('learner',token).then(v=>{if(live){setPatterns76(v);setFailed76(false)}}).catch(()=>{if(live)setFailed76(true)});
  return ()=>{live=false};
 },[token,revision76]);
 const active:any[]=profile?.topic===selected?profile.active||[]:[];
 const latest=topicRows.find(t=>t.status==='Complete')||topicRows[0];
 const block={padding:'9px 0',borderBottom:'1px solid #ffffff19'};
 const muted={color:'#bbb6d4',fontSize:11};
 const groups75=[
  {title:'What you’re exploring',kinds:['intent','correction']},
  {title:'What you’ve shown',kinds:['demonstrated understanding']},
  {title:'How you prefer to learn',kinds:['teaching preference']},
  {title:'Still uncertain',kinds:['uncertainty','possible misconception','assumption']}
 ];
 const open=active.filter(h=>h.investigation);
 const suggestion=active.find(h=>!h.investigation&&h.next&&h.confidence!=='low'&&h.history.at(-1)?.action!=='weaken')?.next;
 const events:any[]=profile?.topic===selected?[...(profile.events||[])].reverse():[];
 const changes=events.filter(e=>['strengthen','weaken','revise','retire'].includes(e.action));
 const actionText:Record<string,string>={strengthen:'More support',weaken:'Contrary evidence',revise:'Revised',retire:'Retired',create:'First recorded',record:'Observed'};
 const entry=(h:any)=><div key={h.id} style={block}>
  <p>{h.claim}</p>
  <small>{h.kind} · {h.confidence} confidence</small>
  <details><summary style={muted}>Evidence · {h.history.length}</summary>
   {h.history.slice().reverse().map((e:any,i:number)=><div key={e.turn+'-'+i} style={{paddingTop:6}}>
    <small>{actionText[e.action]||e.action} · {new Date(e.at).toLocaleDateString()}</small>
    <p>“{e.quote}”</p>
    {e.claim!==h.claim&&<small>Earlier view · {e.claim}</small>}
   </div>)}
  </details>
 </div>;
 return <section className={styles.modelAPanel}>
 <div className={styles.modelAOverview}>
  <h3>Learner overview</h3>
  <small>Across topics · Only repeated preferences can guide teaching.</small>
  {failed76?<p>Overview unavailable. Topic notes are still available below.</p>:!patterns76?<p>Loading learner overview…</p>:!patterns76.length?<p>Waiting for new evidence. A preference needs support from two different topics.</p>:patterns76.map(p=>
   <details className={styles.modelADetail} key={p.code}>
    <summary>{p.label} · {p.state}</summary>
    {p.state==='Tentative preference'?<p>{p.hint}</p>:p.state==='Open question'?<p>A similar difficulty appeared in multiple topics. The cause is still unclear.</p>:<p>Withheld from teaching suggestions.</p>}
    <small>Topics with support · {p.support}　Challenges · {p.challenge}　Questions · {p.questions}</small>
    {p.sources.map((s,i)=><div style={block} key={i}><strong>{shortTopicTitle(s.title||'')}</strong>
     {s.history.map((e,j)=><div key={j}><small>{new Date(e.at).toLocaleDateString()} · {e.role||e.action}</small><p>“{e.quote}”</p></div>)}
    </div>)}
   </details>)}
 </div>
 <TopicBrowser label="Model A1" topics={Array.from(groups,([id,t])=>({id,title:t[0].title}))} scope={scope} choose={choose} sphere={sphere} sphereTitle={sphereTitle}/>
 {(!token||error||!ready)&&<p role="status">{error||'Connecting to A1…'}</p>}
 <div className={styles.modelAMetrics}><span><b>{turns.filter(a=>a.status==='Complete').length}</b> assessments</span><span><b>{turns.reduce((n,a)=>n+(a.notes?.length||0),0)}</b> observations</span></div>
 {turns[0]&&turns[0].status!=='Complete'&&<p role="status">{shortTopicTitle(turns[0].title||'')} · {turns[0].status}</p>}
 {!latest&&ready&&<p>No A1 observations for this view yet.</p>}
 {latest&&<div key={view+selected}>
 <div className={styles.modelAOverview}>
 <small>{view==='all'?'Latest topic · ':''}{shortTopicTitle(latest.title||'')} · {new Date(latest.at).toLocaleDateString()}</small>
 <h3>Current picture</h3>
 {profile?.topic!==selected?<p>Loading profile…</p>:profile.error?<p>Profile unavailable. Switch topics to retry.</p>:<>
 {!active.length&&<p>No ongoing conclusions yet. One-time observations are in the assessment details below.</p>}
 {groups75.map(({title,kinds})=>{
  const items=active.filter(h=>!h.investigation&&kinds.includes(h.kind));
  return items.length?<div key={title} className={styles.modelAField}><h4>{title}</h4>
   {items.slice(0,2).map(entry)}
   {items.length>2&&<details><summary>Show {items.length-2} more</summary>{items.slice(2).map(entry)}</details>}
  </div>:null;
 })}
 {!!open.length&&<div className={styles.modelAField}><h4>Open questions · {open.length}</h4>
 {open.map((h)=><div key={h.id} style={{marginTop:7,padding:10,background:'#27263d',border:'1px solid #494463',borderRadius:10}}>
  <small>Possible explanation</small><p>{h.claim}</p>
  <small style={{marginTop:6}}>Another possibility</small><p>{h.investigation.alternative}</p>
  <small style={{color:'#bcbaff',marginTop:8}}>What could tell them apart</small><p>{h.investigation.distinguish}</p>
  <details style={{marginTop:6}}><summary>{h.confidence} confidence · Evidence</summary>
   {h.history.map((e:any,j:number)=><div key={e.turn+'-'+j} style={block}><small>{actionText[e.action]} · {new Date(e.at).toLocaleDateString()}</small><p>“{e.quote}”</p></div>)}
  </details>
 </div>)}</div>}
 {suggestion&&<div className={styles.modelAField}><h4>Teaching suggestion</h4><p>{suggestion}</p></div>}
 {changes.length>0&&<div className={styles.modelAField}><h4>Latest change</h4>
 <small>{actionText[changes[0].action]} · {new Date(changes[0].at).toLocaleDateString()}</small>
 <p>{changes[0].claim}</p></div>}
 </>}</div>
 {!!events.length&&<details className={styles.modelADetail}><summary>Changes over time · {events.length}</summary>
 {events.map((e:any,i:number)=><div style={block} key={e.turn+'-'+i}>
  <small>{new Date(e.at).toLocaleDateString()} · {actionText[e.action]||e.action}</small>
  {e.previousClaim&&e.previousClaim!==e.claim&&<small>Earlier · {e.previousClaim}</small>}
  <p>{e.claim}</p>
  {e.investigation&&<small>Alternative · {e.investigation.alternative}</small>}
  <small>{e.previousConfidence&&e.previousConfidence!==e.confidence?e.previousConfidence+' → ':''}{e.confidence} confidence</small>
  <p>“{e.quote}”</p>
 </div>)}</details>}
 <details className={styles.modelADetail}><summary>Messages &amp; assessment details</summary>
 {turns.map(a=><details key={a.id} style={block}><summary>{view==='all'?a.title+' · ':''}{a.input}</summary><small>{new Date(a.at).toLocaleString()} · {a.status} · {a.elapsedMs??'—'} ms · {a.metrics?'US$'+a.metrics.usd.toFixed(5):'No cost recorded'}</small>
 {a.notes?.map((n,i)=><div style={block} key={i}>{n.kind} · {n.confidence} · {n.proposal}<p>{n.claim}</p><p>“{n.quote}” · {n.source}</p><p>{n.next}</p></div>)}</details>)}</details>
 </div>}</section>
}
