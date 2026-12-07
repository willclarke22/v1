'use client';
import {useState} from 'react';
import type {DiscoveryVisual} from './discovery-choices';
import styles from './space.module.css';
export type ClarificationQuestion={id:string;sha256:string;prompt:string;topic:{id:string;title:string;has_experience:boolean};focus_topic_ids:string[];options:{id:'a'|'b'|'c';label:string;visual:DiscoveryVisual}[]};
export type ClarificationSelection='a'|'b'|'c'|'other'|'unsure'|'skip';
export default function ClarificationChoices({question,busy,error,onAnswer,previewUrl}:{question:ClarificationQuestion;busy:boolean;error:string;onAnswer:(choice:ClarificationSelection,text?:string)=>void;previewUrl:(v:DiscoveryVisual)=>string|null}){
 const [other,setOther]=useState(!question.options.length),[text,setText]=useState('');
 return <section className={styles.clarificationCard} aria-label="Before we explore" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <div className={styles.clarificationContext}>✦ &nbsp; Before we explore <span>{question.topic.title}</span></div>
  <h2>{question.prompt}</h2>
  {!!question.options.length&&<div className={styles.clarificationOptions}>{question.options.map(o=>{const url=previewUrl(o.visual);return <div key={o.id} className={styles.clarificationOption}>{url?<iframe title={'Saved moment: '+o.label} src={url} referrerPolicy="no-referrer" className={styles.discoveryPreview} tabIndex={-1}/>:null}<button type="button" disabled={busy} onClick={()=>onAnswer(o.id)}><span aria-hidden="true">{o.id==='a'?'◇':o.id==='b'?'○':'△'}</span>{o.label}</button>{!url&&o.visual.kind!=='icon'&&<small>{o.visual.kind==='scene'?'Saved preview unavailable. ':''}{o.visual.description}</small>}</div>;})}</div>}
  {other&&<form onSubmit={e=>{e.preventDefault();if(text.trim())onAnswer('other',text.trim());}}><textarea aria-label="Your response" maxLength={1000} value={text} onChange={e=>setText(e.target.value)} placeholder="Tell MyWay in your own words…" rows={3} disabled={busy} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!busy&&text.trim())onAnswer('other',text.trim());}}}/><button type="submit" disabled={busy||!text.trim()}>Send</button></form>}
  <div className={styles.discoveryFallbacks}>{!!question.options.length&&<button disabled={busy} onClick={()=>setOther(!other)}>Something else</button>}<button disabled={busy} onClick={()=>onAnswer('unsure')}>I'm not sure</button><button disabled={busy} onClick={()=>onAnswer('skip')}>Just begin</button></div>
  <small role="status">{error|| (busy?'Preparing your experience…':'Your question is saved. This helps MyWay choose where to begin.')}</small>
 </section>;
}
