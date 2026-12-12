import {Script} from 'node:vm';
import {sha} from './context.mjs';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x);
const number=(n,lo,hi)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
const int=(n,lo,hi)=>Number.isInteger(n)&&number(n,lo,hi);
const keys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' ','Escape','Home','End','PageUp','PageDown','+','-']);
export function validateExecutableScene(scene){
 if(scene==null)return null;
 if(!exact(scene,['description','source'])||typeof scene.description!=='string'||!scene.description.trim()||scene.description.length>500||typeof scene.source!=='string'||!scene.source.trim()||scene.source.length>10000||Buffer.byteLength(scene.source)>24000)throw Error('Invalid executable discovery scene');
 const source=scene.source;
 // Defense in depth; not an adversarial code verifier. Code executes ONLY in an opaque-origin dedicated browser worker.
 if(!/\bfunction\s+createDiscoveryScene\s*\(/.test(source)||/\b(?:fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|RTCPeerConnection|importScripts|Worker|SharedWorker|BroadcastChannel|indexedDB|localStorage|sessionStorage|caches|postMessage|onmessage|addEventListener|removeEventListener|eval|Function|SharedArrayBuffer|Atomics|globalThis|self|navigator|location|document|window|constructor)\b|\bimport\s*\(|\bimport\s+[^;(]|\\[ux][0-9a-f]|<\/?script/.test(source))throw Error('Executable discovery scene uses unsupported APIs');
 // Syntax only. Never invoke the compiled program on the server.
 new Script('(function(){\n'+source+'\n;return createDiscoveryScene;})');
 return {...scene,sha256:sha({description:scene.description,source})};
}
export function sceneDescriptor(scene){return scene?{description:scene.description,sha256:scene.sha256}:null;}
export function validateDiscoveryInteraction(q,interaction){
 if(interaction===undefined)return null;
 if(!q.executable_scene||!exact(interaction,['scene_sha256','runs'])||interaction.scene_sha256!==q.executable_scene.sha256||!Array.isArray(interaction.runs)||interaction.runs.length<1||interaction.runs.length>3||Buffer.byteLength(JSON.stringify(interaction))>22000)throw Error('Invalid or stale executable discovery receipt');
 const ids=new Set(),runs=interaction.runs.map(run=>{
  if(!exact(run,['run_id','status','events','omitted_events','generated_state'])||!uuid(run.run_id)||ids.has(run.run_id)||!['loading','ready','error'].includes(run.status)||!int(run.omitted_events,0,100000)||!Array.isArray(run.events)||run.events.length>40||!(run.generated_state===null||typeof run.generated_state==='string'&&run.generated_state.length<=500))throw Error('Invalid executable discovery run');
  ids.add(run.run_id);let last=0;
  const events=run.events.map(e=>{if(!exact(e,['seq','type','x','y','buttons','pointer_id','key','processed'])||!int(e.seq,1,100000)||e.seq<=last||typeof e.processed!=='boolean')throw Error('Invalid discovery event sequence');last=e.seq;
   if(e.type==='keydown'){if(!keys.has(e.key)||e.x!==null||e.y!==null||e.buttons!==0||e.pointer_id!==null)throw Error('Invalid discovery key event');}
   else if(!['pointerdown','pointermove','pointerup','pointercancel'].includes(e.type)||!number(e.x,0,640)||!number(e.y,0,360)||!int(e.buttons,0,31)||!int(e.pointer_id,0,100000)||e.key!==null)throw Error('Invalid discovery pointer event');return {...e};});
  if(run.status==='loading'&&(events.length||run.generated_state!==null))throw Error('Unready scene cannot provide input');
  if(last!==events.length+run.omitted_events&&events.length)throw Error('Inconsistent sampled discovery receipt');
  return {...run,events};
 });
 return {scene_sha256:interaction.scene_sha256,runs,source:'browser_host_sampled_input_client_reported',generated_state_not_ground_truth:true,not_independently_scored:true,presentation_is_not_attention:true};
}
