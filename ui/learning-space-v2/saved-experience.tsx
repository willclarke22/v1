'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './space.module.css';
export const SAVED_REPLAY_ID='learning01-saved-replay';
const ORIGIN='http://127.0.0.1:8880';
type ReplayState='loading'|'ready'|'error';
// The frame is laid out at its real viewport size but inert and invisible while warming.
// The trusted player runs generated scenes in the unchanged opaque-origin sandbox.
export default function SavedExperience({experienceId,title,active,onState,onExit,onChapter}:{experienceId:string;title:string;active:boolean;onState:(state:ReplayState)=>void;onExit:()=>void;onChapter:(title:string)=>void}){
 const frame=useRef<HTMLIFrameElement>(null),[state,setState]=useState<ReplayState>('loading'),exitRef=useRef(onExit);
 useEffect(()=>{exitRef.current=onExit;},[onExit]);
 useEffect(()=>{const change=(next:ReplayState)=>{setState(next);onState(next);};let timer=window.setTimeout(()=>change('error'),18000);
  const receive=(e:MessageEvent)=>{if(e.origin!==ORIGIN||e.source!==frame.current?.contentWindow||e.data?.release!=='R6.9.2A')return;
   if(e.data.kind==='myway-replay-ready'){clearTimeout(timer);change('ready');}else if(e.data.kind==='myway-replay-error'){clearTimeout(timer);change('error');}else if(e.data.kind==='myway-replay-exit')exitRef.current();else if(e.data.kind==='myway-replay-chapter'&&typeof e.data.title==='string'&&e.data.title.length<=500)onChapter(e.data.title);};
  window.addEventListener('message',receive);return()=>{clearTimeout(timer);window.removeEventListener('message',receive);};
 },[experienceId,onChapter,onState]);
 useEffect(()=>{if(!active||state!=='ready')return;const target=frame.current?.contentWindow;
  // Let the reveal start before the narration clock moves. Browser autoplay rules still apply.
  const timer=window.setTimeout(()=>target?.postMessage({kind:'myway-replay-activate',release:'R6.9.2A'},ORIGIN),180);
  return()=>{clearTimeout(timer);target?.postMessage({kind:'myway-replay-deactivate',release:'R6.9.2A'},ORIGIN);};
 },[active,state]);
 return <div className={styles.replayBody}>
  <iframe ref={frame} className={styles.replayFrame} title={`${title} interactive saved journey`} src={`${ORIGIN}/experience/${encodeURIComponent(experienceId)}/player?warm=1`} allow='autoplay' referrerPolicy='no-referrer' tabIndex={active?0:-1}/>
  {state!=='ready'&&<div className={styles.replayNotice} role='status'>{state==='loading'?'Opening your saved experience…':'Saved replay unavailable. Check that the R6.9.2A launcher is running, then reopen this topic.'}</div>}
 </div>;
}
