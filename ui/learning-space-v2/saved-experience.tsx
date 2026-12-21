'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './space.module.css';
export const SAVED_REPLAY_ID='learning01-saved-replay';
const ORIGIN='http://127.0.0.1:8880';
type ReplayState='loading'|'ready'|'error';
export type FollowupRequest={text:string;request_id:string;anchor:Record<string,unknown>};
// The frame is laid out at its real viewport size but inert and invisible while warming.
// The trusted player runs generated scenes in the unchanged opaque-origin sandbox.
export default function SavedExperience({experienceId,title,active,reviewChapter,onState,onExit,onChapter,onFollowup,onReadyArtifact}:{experienceId:string;title:string;active:boolean;reviewChapter?:string|null;onState:(state:ReplayState)=>void;onReadyArtifact?:(id:string|null,hash:string|null)=>void;onExit:()=>void;onChapter:(title:string)=>void;onFollowup:(experienceId:string,request:FollowupRequest)=>boolean}){
 const frame=useRef<HTMLIFrameElement>(null),[state,setState]=useState<ReplayState>('loading'),[reload,setReload]=useState(0),exitRef=useRef(onExit),followupRef=useRef(onFollowup),activeRef=useRef(active);
 followupRef.current=onFollowup;activeRef.current=active;
 useEffect(()=>{exitRef.current=onExit;},[onExit]);
 useEffect(()=>{const change=(next:ReplayState)=>{setState(next);onState(next);};let pendingReady:{id:string|null;hash:string|null}|null=null;const visibleSize=()=>{const r=frame.current?.getBoundingClientRect();return !!r&&r.width>=64&&r.height>=64;};const completeReady=()=>{if(!pendingReady||!visibleSize())return;clearTimeout(timer);const value=pendingReady;pendingReady=null;onReadyArtifact?.(value.id,value.hash);change('ready');};const observer=new ResizeObserver(completeReady);if(frame.current)observer.observe(frame.current);let timer=window.setTimeout(()=>{pendingReady=null;change('error');},35000);
  const receive=(e:MessageEvent)=>{if(e.origin!==ORIGIN||e.source!==frame.current?.contentWindow||e.data?.release!=='R6.9.2A')return;
   if(e.data.kind==='myway-replay-followup'){const r=e.data.request;const accepted=!reviewChapter&&activeRef.current&&e.data.experienceId===experienceId&&typeof r?.text==='string'&&r.text.trim().length>0&&r.text.length<=4000&&typeof r.request_id==='string'&&/^[a-f0-9-]{36}$/i.test(r.request_id)&&r.anchor&&typeof r.anchor==='object'&&followupRef.current(experienceId,r);frame.current?.contentWindow?.postMessage({kind:'myway-replay-followup-ack',release:'R6.9.2A',request_id:r?.request_id,accepted:!!accepted},ORIGIN);return;}
   if(e.data.kind==='myway-replay-ready'){pendingReady={id:typeof e.data.artifactId==='string'?e.data.artifactId:null,hash:typeof e.data.artifactHash==='string'?e.data.artifactHash:null};completeReady();}else if(e.data.kind==='myway-replay-error'){pendingReady=null;clearTimeout(timer);change('error');}else if(e.data.kind==='myway-replay-exit')exitRef.current();else if(e.data.kind==='myway-replay-chapter'&&typeof e.data.title==='string'&&e.data.title.length<=500)onChapter(e.data.title);};
  window.addEventListener('message',receive);return()=>{clearTimeout(timer);observer.disconnect();window.removeEventListener('message',receive);};
 },[experienceId,reviewChapter,reload,onChapter,onState,onReadyArtifact]);
 useEffect(()=>{if(!active||state!=='ready')return;const target=frame.current?.contentWindow;
  // Let the reveal start before the narration clock moves. Browser autoplay rules still apply.
  let timer:number|undefined,started=false;const activate=()=>{const rect=frame.current?.getBoundingClientRect();if(started||timer!==undefined||!rect||rect.width<64||rect.height<64)return;timer=window.setTimeout(()=>{timer=undefined;const current=frame.current?.getBoundingClientRect();if(!current||current.width<64||current.height<64)return;started=true;target?.postMessage({kind:'myway-replay-activate',release:'R6.9.2A'},ORIGIN);},180);};const observer=new ResizeObserver(activate);if(frame.current)observer.observe(frame.current);activate();
  return()=>{observer.disconnect();if(timer!==undefined)clearTimeout(timer);if(started)target?.postMessage({kind:'myway-replay-deactivate',release:'R6.9.2A'},ORIGIN);};
 },[active,state]);
 return <div className={styles.replayBody}>
  <iframe key={reload} ref={frame} className={styles.replayFrame} title={`${title} interactive saved journey`} src={`${ORIGIN}/experience/${encodeURIComponent(experienceId)}${reviewChapter?'/review':''}/player?warm=1${reviewChapter?'&chapter='+encodeURIComponent(reviewChapter):''}`} allow='autoplay' referrerPolicy='no-referrer' tabIndex={active?0:-1}/>
  {state!=='ready'&&<div className={styles.replayNotice} role='status'>{state==='loading'?'Opening your saved experience…':'Saved replay unavailable. The saved experience has not been regenerated.'}{state==='error'&&<button type='button' onClick={()=>{setState('loading');onState('loading');setReload(n=>n+1);}}>Reload saved experience</button>}</div>}
 </div>;
}
