'use client';
import {useEffect,useRef,useState} from 'react';
import styles from './space.module.css';
import {fetchDiscoveryMedia,observeDiscoveryMedia} from './discovery-media-client.mjs';
import DiscoveryScene,{type DiscoveryExecutableScene,type DiscoverySceneRun,type DiscoveryInteraction} from './discovery-scene';
export type DiscoveryMedia={id:string;kind:string;label:string;sha256:string;bytes:number;mime:'image/jpeg';credit:string};
export type DiscoveryPresentation={option_id:'a'|'b';media_id:string;sha256:string;status:'browser_visible'};
export type DiscoveryVisual={kind:'icon'|'concept'|'scene'|'image';media?:DiscoveryMedia;description:string;icon:string|null;artifact_id:string|null;cue_id:string|null;artifact_sha256:string|null};
export type DiscoveryQuestion={id:string;sha256:string;prompt:string;reply?:string;focus_topic_ids:string[];executable_scene?:DiscoveryExecutableScene|null;options:{id:'a'|'b';label:string;visual:DiscoveryVisual}[]};
export type DiscoveryStatus={enabled:boolean;busy:boolean;question:DiscoveryQuestion|null;reply?:{id:string;text:string}|null;status:string;activity_id?:string|null;automatic_ready?:boolean;activity_handled?:boolean;clarification_pending?:boolean;stale_question?:boolean;deferred:number;spent_usd:number;unknown_costs:number};
export type DiscoverySelection='a'|'b'|'both'|'neither'|'other'|'skip'|'interaction';
// The symbols are local and inert. Unknown model icon hints retain their label
// and description instead of requesting a network image or executing source.
const symbols:Record<string,string>={waves:'≈',orbit:'◎',book:'▤','book-open':'▤',history:'◷',clock:'◷',brain:'◈',sparkles:'✦',star:'✧',globe:'◉',earth:'◉',mountain:'▲',puzzle:'◇',network:'⌘',users:'♧',box:'⬡',cube:'⬡',eye:'◉',music:'♫',palette:'◑',compass:'✥',lightbulb:'☼',infinity:'∞',magnet:'∩',atom:'⚛',heart:'♡',flask:'⚗',cpu:'▦',rocket:'↑',leaf:'❧',sun:'☼',moon:'☾'};
export default function DiscoveryChoices({question,busy,onAnswer,onHide,onFocus,previewUrl,focusLabel,interaction,onRun,onEngage,active=true,mediaToken,onPresentation,focusIndex=0,focusCount=0}:{question:DiscoveryQuestion;busy:boolean;onAnswer:(selection:DiscoverySelection,text?:string)=>void;onHide:()=>void;onFocus?:()=>void;previewUrl:(v:DiscoveryVisual)=>string|null;focusLabel?:string;interaction?:DiscoveryInteraction|null;onRun?:(run:DiscoverySceneRun)=>void;onEngage?:()=>void;active?:boolean;mediaToken?:string;onPresentation?:(receipt:DiscoveryPresentation)=>void;focusIndex?:number;focusCount?:number}){
 const [other,setOther]=useState(question.options.length===0),[text,setText]=useState(''),[canFinish,setCanFinish]=useState(!!interaction?.runs.some(r=>r.events.some(e=>e.processed)));
 const executable=question.executable_scene;
 const [shown,setShown]=useState<Record<string,boolean>>({});
 const mediaReady=question.options.every(o=>!o.visual.media||shown[o.id]);
 return <div className={styles.discoveryChoices} onPointerDown={e=>{onEngage?.();e.stopPropagation();}} onFocusCapture={()=>onEngage?.()} onClick={e=>e.stopPropagation()} aria-label="Discovery choices">
  <div className={styles.discoveryQuestion}><span className={styles.discoveryEyebrow}>✦ &nbsp; {focusLabel?`Discovery · ${focusLabel}`:"Discovery"}</span>{question.reply&&<span className={styles.discoveryReply}>{question.reply}</span>}{question.prompt}</div>
  {executable&&onRun&&<><DiscoveryScene scene={executable} onRun={run=>{onRun(run);if(run.events.length)onEngage?.();if(run.events.some(e=>e.processed))setCanFinish(true);}}/>{canFinish&&<button type="button" className={styles.discoveryDone} disabled={busy} onClick={()=>onAnswer('interaction')}>Done exploring</button>}</>}
  <div className={styles.discoveryPair}>{question.options.map(o=>{const url=previewUrl(o.visual);return <div className={styles.discoveryOption} key={o.id}>
   {o.visual.media?<button type="button" disabled={busy||!mediaReady} className={`${styles.discoveryChoice} ${styles.discoveryImageChoice}`} onClick={()=>onAnswer(o.id)} aria-label={o.label}>
     <DiscoveryImage question={question} option={o} active={active} token={mediaToken} onVisible={r=>{setShown(old=>old[r.option_id]?old:{...old,[r.option_id]:true});onPresentation?.(r);}}/>
     <strong>{o.label}</strong>
    </button>:<>{url?<iframe title={'Saved moment: '+o.label} src={url} referrerPolicy="no-referrer" className={styles.discoveryPreview} tabIndex={-1}/>:null}
     <button type="button" disabled={busy||!mediaReady} className={styles.discoveryChoice} onClick={()=>onAnswer(o.id)} aria-label={o.label}><span aria-hidden="true">{symbols[o.visual.icon??'']??(o.id==='a'?'◇':'○')}</span><strong>{o.label}</strong></button></>}
   {!url&&!o.visual.media&&o.visual.kind!=='icon'&&<small>{o.visual.kind==='scene'?'Saved scene preview unavailable. ':''}{o.visual.description}</small>}
  </div>;})}</div>
  <div className={styles.discoveryFallbacks}>{question.options.length>0&&<><button disabled={busy||!mediaReady} onClick={()=>onAnswer('both')}>Both</button><button disabled={busy||!mediaReady} onClick={()=>onAnswer('neither')}>Neither</button><button disabled={busy} onClick={()=>setOther(!other)}>Other</button></>}<button disabled={busy} onClick={()=>onAnswer('skip')}>Skip</button>{onFocus&&<button onClick={onFocus}>Next topic{focusCount>1?` (${focusIndex+1}/${focusCount})`:""}</button>}<button onClick={onHide}>Minimize</button></div>
  {other&&<form onSubmit={e=>{e.preventDefault();if(text.trim())onAnswer('other',text.trim());}}><input aria-label="Alternative response" maxLength={1000} value={text} onChange={e=>setText(e.target.value)} placeholder={question.options.length?"Something else…":"Your response…"}/><button type="submit" disabled={busy||!text.trim()}>Send</button></form>}
 </div>;
}

// This is a local browser presentation receipt, never an attention or learning score.
function DiscoveryImage({question,option,active,token,onVisible}:{question:DiscoveryQuestion;option:DiscoveryQuestion['options'][number];active:boolean;token?:string;onVisible:(receipt:DiscoveryPresentation)=>void}){
 const media=option.visual.media!,[src,setSrc]=useState(''),[error,setError]=useState(false),[decoded,setDecoded]=useState(false),image=useRef<HTMLImageElement>(null),reported=useRef(false),callback=useRef(onVisible);callback.current=onVisible;
 useEffect(()=>{if(!active||!token||src||error)return;const abort=new AbortController();void fetchDiscoveryMedia('http://127.0.0.1:8880/live/discovery',token,question,option,abort.signal).then(value=>{if(!abort.signal.aborted)setSrc(value);}).catch(()=>{if(!abort.signal.aborted)setError(true);});return()=>abort.abort();},[active,token,question.id,question.sha256,option.id,media.id,media.sha256,media.bytes,src,error]);
 useEffect(()=>{if(!active||!decoded||!image.current||reported.current||error)return;return observeDiscoveryMedia(image.current,()=>{reported.current=true;callback.current({option_id:option.id,media_id:media.id,sha256:media.sha256,status:'browser_visible'});});},[active,decoded,error,option.id,media.id,media.sha256]);
 return <span className={styles.discoveryMedia}>{error?<small>Image unavailable. Choose Other or Skip.</small>:src?<img ref={image} src={src} alt={media.label} onLoad={()=>setDecoded(true)} onError={()=>setError(true)}/>:<small>Preparing saved image…</small>}<small>{media.kind==='cinematic-contact-sheet'?'Saved chapter preview':'Artistic reference'} · {media.label}</small></span>;
}
