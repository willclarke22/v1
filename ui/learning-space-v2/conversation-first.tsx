'use client';
import {useEffect,useRef,useState} from 'react';
import styles from './space.module.css';
const host='http://127.0.0.1:3004';
type Chapter={id:string;question:string;format:string};
type Sphere={id:string;title:string;description:string;chapterTitle:string;chapterCount:number;latestArtifactId:string;chapters:Chapter[]};
type Reply={id:string;topic:string;title:string;text?:string;phase:string;usd:number;error?:string};
type Snapshot={catalog:Sphere[];active:string|null;locked:boolean;latest:Reply|null};
type Config=Snapshot&{token:string;voices:Record<string,string>;coreHash:string|null;master:string};
const empty:Sphere[]=[];
export const inConversation=()=>typeof window!=='undefined'&&location.origin==='http://127.0.0.1:3001'&&new URLSearchParams(location.search).get('cf')==='1';
async function call(path:string,token?:string,body?:object){
 const r=await fetch(host+'/cf/'+path,{cache:'no-store',headers:{...(token?{'X-MyWay':token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Reload to reconnect to the service.');return data;
}
export function ConversationPlayer({id,exit}:{id:string;exit:()=>void}){
 const frame=useRef<HTMLIFrameElement>(null);
 useEffect(()=>{
  function message(e:MessageEvent){if(e.origin===host&&e.source===frame.current?.contentWindow&&e.data?.kind==='cf-exit')exit()}
  window.addEventListener('message',message);return ()=>window.removeEventListener('message',message);
 },[exit]);
 return <div className={styles.replayBody}><iframe ref={frame} className={styles.replayFrame} title="Conversation First playback" allowFullScreen src={host+'/?id='+encodeURIComponent(id)}/></div>
}
export function useConversationFirst(){
 const [enabled,setEnabled]=useState(false),[cfg,setCfg]=useState<Config>(),[state,setState]=useState<Snapshot>();
 const [format,setFormat]=useState('canvas'),[voice,setVoice]=useState('off'),[topic,setTopic]=useState(''),[name,setName]=useState('');
 const [waiting,setWaiting]=useState(false),[error,setError]=useState(''),[tested,setTested]=useState(''),[testing,setTesting]=useState(false);
 const [ignored,setIgnored]=useState(''),[proposal,setProposal]=useState<{text:string;clear:()=>void}|null>(null);
 const dialog=useRef<HTMLDialogElement>(null),checkFrame=useRef<HTMLIFrameElement>(null),sending=useRef(false);
 const latest=state?.latest,clarify=latest?.phase==='clarify'&&latest.id!==ignored?latest:null;
 const items=state?.catalog??empty;
 const busy=!!state?.active||waiting;
 const canSend=!!cfg&&!busy&&!state?.locked&&!testing&&!proposal&&(format==='canvas'||!!tested);
 const phase=error||(state?.locked?'Billing unresolved. Check usage before sending.':waiting?'Submitting…':busy?(latest?.phase==='painting'?'Preparing film and narration…':'Considering your question…'):clarify?'Reply in the message box.':testing?'Checking 3D…':!cfg?'Connecting…':format==='three'&&!tested?'Run the free 3D check.':latest?.phase==='failed'?'Stopped. See MyWay for details.':latest?.phase==='saved'?'Saved · Double-click a sphere to enter.':'Ready · Review before sending');
 useEffect(()=>{
  if(!inConversation())return;
  setEnabled(true);let alive=true;
  call('init').then((c:Config)=>{if(!alive)return;setCfg(c);setState(c);setVoice('kokoro:af_heart' in c.voices?'kokoro:af_heart':'off')}).catch(()=>{if(alive)setError('Start the 635.2 service on port 3004 and reload.')});
  return ()=>{alive=false};
 },[]);
 useEffect(()=>{
  if(!cfg||!state?.active)return;
  let alive=true,timer=0;
  async function poll(){
   try{const next:Snapshot=await call('status',cfg?.token);if(alive){setState(next);setError('');if(!next.active&&next.latest?.phase==='saved')setTopic(next.latest.topic)}}
   catch{if(alive)setError('Connection interrupted. Checking status only. Reload after a service restart.')}
   if(alive)timer=window.setTimeout(poll,1200);
  }
  timer=window.setTimeout(poll,600);return ()=>{alive=false;clearTimeout(timer)};
 },[state?.active,cfg]);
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
 function review(text:string,clear:()=>void){if(text.trim()&&canSend)setProposal({text,clear})}
 async function approve(){
  if(sending.current||!proposal||!cfg||busy)return;
  sending.current=true;setWaiting(true);setError('');dialog.current?.close();setProposal(null);
  const id=crypto.randomUUID();
  try{
   await call('start',cfg.token,{id,text:proposal.text,topic,title:name,parent:clarify?.id,format,voice,cap:.5,confirm:true,tested,referenceOK:format==='canvas'?cfg.master:undefined});
   proposal.clear();setName('');
   setState(old=>old?{...old,latest:null,active:id}:old);
  }catch(e){
   try{
    const next:Snapshot=await call('status',cfg.token);setState(next);
    if(next.latest?.id===id)proposal.clear();else setError(e instanceof Error?e.message:'Stopped. Check usage.');
   }catch{setCfg(undefined);setError('Unknown submission status. Reload to check before retrying.')}
  }finally{sending.current=false;setWaiting(false)}
 }
 const field={width:'100%',padding:8,background:'#19192d',border:'1px solid #565078',borderRadius:7};
 const panel=<section className={styles.conversation}>
  <h2>Conversation First</h2>
  <fieldset disabled={busy||!!proposal||testing} style={{border:0,padding:0,minWidth:0,display:'grid',gap:10}}>
   {!clarify&&<><label>Destination<select style={field} value={topic} onChange={e=>setTopic(e.target.value)}><option value="">New sphere</option>{items.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
   {!topic&&<input style={field} maxLength={70} value={name} placeholder="Sphere title (optional)" aria-label="Sphere title" onChange={e=>setName(e.target.value)}/>}</>}
   <label>Format<select style={field} value={format} onChange={e=>{setFormat(e.target.value);if(cfg)setError('')}}><option value="canvas">HD-2D · Pixel Grove</option><option value="three">Native 3D</option></select></label>
   {format==='three'&&(tested?<small>3D check passed</small>:<button type="button" disabled={!cfg} onClick={()=>{setTesting(true);setError('')}}>Check 3D · free</button>)}
   <label>Voice<select style={field} value={voice} onChange={e=>setVoice(e.target.value)}>{Object.entries(cfg?.voices??{}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
  </fieldset>
  <p role="status">{phase}</p>
  {latest&&latest.id!==ignored&&<><strong>{latest.title}</strong><p style={{whiteSpace:'pre-wrap'}}>{latest.text}</p>{latest.error&&<p role="alert">{latest.error}</p>}<small>Estimated US$ {latest.usd.toFixed(5)}</small></>}
  {clarify&&<button onClick={()=>{setIgnored(clarify.id);setTopic('')}}>Start a different question</button>}
 </section>;
 const approval=<>{testing&&<iframe hidden ref={checkFrame} title="WebGL check" src={host+'/?test=1'}/>}<dialog ref={dialog} onCancel={()=>setProposal(null)} style={{background:'#17172a',color:'#f0efff',border:'1px solid #65588d',borderRadius:16,maxWidth:'min(500px,90vw)',padding:24}}>
  <h2>Review generation</h2>
  <p>{clarify?.title||items.find(t=>t.id===topic)?.title||name||'New sphere'} · GPT-6.2 Sol · Prompt C</p>
  <p style={{maxHeight:100,overflow:'auto',overflowWrap:'anywhere'}}>{proposal?.text}</p>
  <p>Send this message and up to 30 prior exchanges from this sphere to the teacher. A clarification pauses generation. An answer starts a visual call with its spoken phrases.</p>
  {proposal&&format==='canvas'?<><div style={{display:'flex'}}>{[0,1,2,3].map(i=><img key={i} alt={'Pixel Grove '+(i+1)} style={{width:'25%'}} src={host+'/still/hd-2d/'+i}/>)}</div><p>Authorize these four references for private visual generation.</p></>:<p>Native 3D · No images</p>}
  <p>Combined estimated limit US$0.50 for this submission. Voice runs locally.</p>
  <button type="button" onClick={()=>{dialog.current?.close();setProposal(null)}}>Cancel</button>{' '}
  <button type="button" className={styles.primary} onClick={()=>void approve()}>Authorize generation</button>
 </dialog></>;
 return {enabled,panel,review,approval,items,canSend,busy,phase};
}
