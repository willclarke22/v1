'use client';
import {useEffect,useRef,useState} from 'react';
import {buildDiscoverySceneFrame} from './discovery-scene-runtime.mjs';
import styles from './space.module.css';
export type DiscoveryExecutableScene={description:string;source:string;sha256:string};
export type DiscoverySceneEvent={seq:number;type:string;x:number|null;y:number|null;buttons:number;pointer_id:number|null;key:string|null;processed:boolean};
export type DiscoverySceneRun={run_id:string;status:'loading'|'ready'|'error';events:DiscoverySceneEvent[];omitted_events:number;generated_state:string|null};
export type DiscoveryInteraction={scene_sha256:string;runs:DiscoverySceneRun[]};
export default function DiscoveryScene({scene,onRun}:{scene:DiscoveryExecutableScene;onRun:(run:DiscoverySceneRun)=>void}){
 const frame=useRef<HTMLIFrameElement>(null),callback=useRef(onRun);callback.current=onRun;
 const [document,setDocument]=useState<string|null>(null),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{const channel=crypto.randomUUID(),runId=crypto.randomUUID(),nonce=crypto.randomUUID();let seen=false;setStatus('loading');
  const timeout=setTimeout(()=>{if(!seen)setStatus('error');},5000);
  const receive=(e:MessageEvent)=>{if(e.origin!=='null'||e.source!==frame.current?.contentWindow||e.data?.kind!=='myway-discovery-receipt'||e.data?.channel!==channel)return;const run=e.data.run as DiscoverySceneRun;if(!run||run.run_id!==runId||!['loading','ready','error'].includes(run.status)||!Array.isArray(run.events)||run.events.length>40)return;try{if(JSON.stringify(run).length>8000)return;}catch{return;}seen=true;clearTimeout(timeout);setStatus(run.status);callback.current(run);};
  window.addEventListener('message',receive);try{setDocument(buildDiscoverySceneFrame(scene.source,channel,runId,nonce));}catch{setStatus('error');}
  return()=>{clearTimeout(timeout);window.removeEventListener('message',receive);};
 },[scene.sha256,scene.source]);
 return <div className={styles.discoveryExecutable}><iframe ref={frame} title={scene.description} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={document??undefined} className={styles.discoveryExecutableFrame}/>{status==='error'&&<small>Visual unavailable. Respond in words or skip.</small>}<small>{scene.description}</small></div>;
}
