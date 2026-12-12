'use client';
import {useState} from 'react';
import styles from './space.module.css';
import DiscoveryScene,{type DiscoveryExecutableScene,type DiscoverySceneRun,type DiscoveryInteraction} from './discovery-scene';
export type DiscoveryVisual={kind:'icon'|'concept'|'scene';description:string;icon:string|null;artifact_id:string|null;cue_id:string|null;artifact_sha256:string|null};
export type DiscoveryQuestion={id:string;sha256:string;prompt:string;focus_topic_ids:string[];executable_scene?:DiscoveryExecutableScene|null;options:{id:'a'|'b';label:string;visual:DiscoveryVisual}[]};
export type DiscoveryStatus={enabled:boolean;busy:boolean;question:DiscoveryQuestion|null;status:string;activity_id?:string|null;automatic_ready?:boolean;activity_handled?:boolean;clarification_pending?:boolean;stale_question?:boolean;deferred:number;spent_usd:number;unknown_costs:number};
export type DiscoverySelection='a'|'b'|'both'|'neither'|'other'|'skip'|'interaction';
// The symbols are local and inert. Unknown model icon hints retain their label
// and description instead of requesting a network image or executing source.
const symbols:Record<string,string>={waves:'≈',orbit:'◎',book:'▤','book-open':'▤',history:'◷',clock:'◷',brain:'◈',sparkles:'✦',star:'✧',globe:'◉',earth:'◉',mountain:'▲',puzzle:'◇',network:'⌘',users:'♧',box:'⬡',cube:'⬡',eye:'◉',music:'♫',palette:'◑',compass:'✥',lightbulb:'☼',infinity:'∞',magnet:'∩',atom:'⚛',heart:'♡',flask:'⚗',cpu:'▦',rocket:'↑',leaf:'❧',sun:'☼',moon:'☾'};
export default function DiscoveryChoices({question,busy,onAnswer,onHide,onFocus,previewUrl,focusLabel,interaction,onRun,onEngage}:{question:DiscoveryQuestion;busy:boolean;onAnswer:(selection:DiscoverySelection,text?:string)=>void;onHide:()=>void;onFocus?:()=>void;previewUrl:(v:DiscoveryVisual)=>string|null;focusLabel?:string;interaction?:DiscoveryInteraction|null;onRun?:(run:DiscoverySceneRun)=>void;onEngage?:()=>void}){
 const [other,setOther]=useState(question.options.length===0),[text,setText]=useState(''),[canFinish,setCanFinish]=useState(!!interaction?.runs.some(r=>r.events.some(e=>e.processed)));
 const executable=question.executable_scene;
 return <div className={styles.discoveryChoices} onPointerDown={e=>{onEngage?.();e.stopPropagation();}} onFocusCapture={()=>onEngage?.()} onClick={e=>e.stopPropagation()} aria-label="Discovery choices">
  <div className={styles.discoveryQuestion}><span className={styles.discoveryEyebrow}>✦ &nbsp; {focusLabel?`Discovery · ${focusLabel}`:"Discovery"}</span>{question.prompt}</div>
  {executable&&onRun&&<><DiscoveryScene scene={executable} onRun={run=>{onRun(run);if(run.events.length)onEngage?.();if(run.events.some(e=>e.processed))setCanFinish(true);}}/>{canFinish&&<button type="button" className={styles.discoveryDone} disabled={busy} onClick={()=>onAnswer('interaction')}>Done exploring</button>}</>}
  <div className={styles.discoveryPair}>{question.options.map(o=>{const url=previewUrl(o.visual);return <div className={styles.discoveryOption} key={o.id}>
   {url?<iframe title={'Saved moment: '+o.label} src={url} referrerPolicy="no-referrer" className={styles.discoveryPreview} tabIndex={-1}/>:null}
   <button type="button" disabled={busy} className={styles.discoveryChoice} onClick={()=>onAnswer(o.id)} aria-label={o.label}><span aria-hidden="true">{symbols[o.visual.icon??'']??(o.id==='a'?'◇':'○')}</span><strong>{o.label}</strong></button>
   {!url&&o.visual.kind!=='icon'&&<small>{o.visual.kind==='scene'?'Saved scene preview unavailable. ':''}{o.visual.description}</small>}
  </div>;})}</div>
  <div className={styles.discoveryFallbacks}>{question.options.length>0&&<><button disabled={busy} onClick={()=>onAnswer('both')}>Both</button><button disabled={busy} onClick={()=>onAnswer('neither')}>Neither</button><button disabled={busy} onClick={()=>setOther(!other)}>Other</button></>}<button disabled={busy} onClick={()=>onAnswer('skip')}>Skip</button>{onFocus&&<button onClick={onFocus}>Other topic</button>}<button onClick={onHide}>Minimize</button></div>
  {other&&<form onSubmit={e=>{e.preventDefault();if(text.trim())onAnswer('other',text.trim());}}><input aria-label="Alternative response" maxLength={1000} value={text} onChange={e=>setText(e.target.value)} placeholder={question.options.length?"Something else…":"Your response…"}/><button type="submit" disabled={busy||!text.trim()}>Send</button></form>}
 </div>;
}
