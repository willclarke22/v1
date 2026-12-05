import {randomBytes} from 'node:crypto';
import {digest,identity} from '../r62b3/render-review.mjs';
import {localThree} from './render-capabilities.mjs';
import {nativeSourceLimit} from './freedom.mjs';
// This is a local experimental opaque-origin iframe, NOT an OS sandbox. Screen plus CSP
// and host token/origin checks are defense in depth, not proof of absence of exfiltration or denial of service.
export function nativeParts(a){const scripts=[];const markup=(a.html_fragment??'').replace(/<script\s*>([\s\S]*?)<\/script\s*>/gi,(_,s)=>{scripts.push(s);return '';});if(!scripts.length||/<\s*\/?\s*script\b/i.test(markup))throw Error('Only self-contained inline classic scripts are supported');return {markup,scripts};}
// Keep the broad attribute screen, except for ordinary action declarations in
// supported inline scripts. Static markup and apparent tags inside scripts are
// still screened independently, including quoted attributes containing >.
// This remains a heuristic; CSP and the opaque origin are separate defenses.
function hasNavigationAttribute(h){
 const markup=h.replace(/<script\s*>[\s\S]*?<\/script\s*>/gi,'');
 const attr=/\s(?:target|action)\s*=/i;
 if(attr.test(markup))return true;
 const tags=h.match(/<[A-Za-z][A-Za-z0-9:_-]*(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/g)??[];
 if(tags.some(t=>attr.test(t)))return true;
 // Retain the conservative action= check for string fragments and non-declaration
 // uses. Only ignore the declaration's identifier, not its initializer or body.
 const declaration=/\b(?:const|let|var)[ \t]+action[ \t]*(?==)/g;
 const scripts=h.replace(/<script\s*>([\s\S]*?)<\/script\s*>/gi,(_,body)=>'<script>'+body.replace(declaration,'const mywayLocalAction')+'</script>');
 return /\saction\s*=/i.test(scripts);
}
export function nativeScreen(a){const h=a.html_fragment??'',issues=[];for(const [name,re] of [
 ['active embedded document or link',/<\s*(?:iframe|frame|object|embed|base|link|meta|form|a|video|audio|source|portal|fencedframe)\b/i],
 ['navigation or active markup',/\s(?:on[a-z]+|srcdoc|srcset|ping|formaction|http-equiv)\s*=|javascript\s*:/i],
 ['network, storage or worker API',/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|WebTransport|RTCPeerConnection|webkitRTCPeerConnection|sendBeacon|localStorage|sessionStorage|indexedDB|caches|serviceWorker|Worker|SharedWorker|BroadcastChannel|importScripts|showOpenFilePicker|showSaveFilePicker)\b/],
 ['navigation or dynamic execution',/\b(?:eval|Function)\b|\bimport\s*\(|\b(?:window\s*\.\s*open|document\s*\.\s*(?:cookie|domain|write|writeln))\b|\b(?:location|history)\s*(?:\.\s*[A-Za-z_$]|\[|=(?!=)|\?\.\s*[A-Za-z_$])|(?:\.\s*|\[\s*['"])(?:location|history)\b/],
 ['external resources',/\b(?:src|href|poster)\s*=\s*["']?\s*(?:https?:|\/\/|file:|javascript:)|url\s*\(\s*["']?\s*(?:https?:|\/\/|file:|javascript:)|@import\b/i],
 ['direct parent-frame access',/\b(?:window\s*\.\s*)?(?:parent|top|opener)\s*\.\s*(?:postMessage|document|location|frames|open|eval)\b/i],
 ['obfuscated escapes',/\\u[0-9a-f]{4}|\\x[0-9a-f]{2}|\b(?:atob|fromCharCode)\s*\(/i]])if(re.test(h))issues.push(name);
 if(hasNavigationAttribute(h)&&!issues.includes('navigation or active markup'))issues.push('navigation or active markup');
 if(a.delivery!=='visual'||!h||h.length>nativeSourceLimit||!h.includes('mywayRender'))issues.push('missing or oversized visual contract');if(a.resource_manifest?.length||a.resource_manifest_error)issues.push('native pilot does not load library assets');
 try{nativeParts(a);}catch(e){issues.push(e.message);}const three=/\b(?:window\s*\.\s*THREE|THREE\s*\.|data-myway-renderer\s*=\s*["']three)/.test(h);if(three&&!localThree().available)issues.push('installed Three.js core unavailable');return {identity:identity(a),code_sha256:digest(h),issues,screen_pass:issues.length===0,renderer_requirements:{three,canvas:/<canvas\b/i.test(h)},limitation:'Experimental opaque-origin native browser; heuristic screening is not a security guarantee.'};}
const safe=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
function bridge(channel){let seq=0;const send=(kind,details={})=>parent.postMessage({channel,kind,details,seq:++seq},'*');let last=0,count=0;const bound=()=>{const t=performance.now();if(t-last>=1000){last=t;count=0;}return ++count<=100;};const error=e=>send('error',{message:String(e?.message??e).slice(0,300)});window.mywayCanvas=id=>{const c=document.getElementById(id);if(!(c instanceof HTMLCanvasElement))throw Error('Canvas not found: '+id);return c;};window.mywayRecord=(type,details={})=>{const map={prediction_submit:'probe_submit',exploration:'scene_action',probe_skip:'scene_action'};const original=type;type=map[type]??type;if(!['scene_action','probe_submit','hint','reveal','probe_start'].includes(type)||!bound())return;try{const d=JSON.parse(JSON.stringify(details));if(JSON.stringify(d).length>16000)return;send('action',{type,details:original===type?d:{...d,original_event_type:original}});}catch{}};const guard=()=>{const cs=[...document.querySelectorAll('canvas')];if(cs.length>8||cs.some(c=>c.width>4096||c.height>4096)||cs.reduce((n,c)=>n+c.width*c.height,0)>16000000)throw Error('Native canvas research budget exceeded');};
 window.addEventListener('message',e=>{if(e.source!==parent||e.data?.channel!==channel)return;const m=e.data;try{if(m.kind==='render'){if(typeof window.mywayRender!=='function')throw Error('No render handler');guard();window.mywayRender(m.details);guard();send('render_ack',{cueId:m.details.cueId,time:m.details.time,progress:m.details.progress});}else if(m.kind==='snapshot'){let state=null;try{const value=typeof window.mywaySnapshot==='function'?window.mywaySnapshot():null;const serialized=JSON.stringify(value);if(serialized&&serialized.length<=16000)state=JSON.parse(serialized);}catch{}send('snapshot',{request:m.details.request,state});}}catch(err){error(err);}});window.addEventListener('error',e=>error(e.message));window.addEventListener('unhandledrejection',()=>error('Unhandled generated promise rejection'));document.addEventListener('dblclick',e=>{if(e.isTrusted&&!e.target.closest?.('button,input,select,textarea,a,[role="button"]')){e.preventDefault();send('mark_gesture',{kind:'scene_double_click'});}},true);window.addEventListener('DOMContentLoaded',()=>{try{guard();send('ready',{});}catch(e){error(e);}});}
export function nativeFrame(a,channel){const screen=nativeScreen(a);if(!screen.screen_pass)throw Error(screen.issues.join(', '));const {markup,scripts}=nativeParts(a),nonce=randomBytes(18).toString('base64');const csp=`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; media-src 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; sandbox allow-scripts`;const script=s=>`<script nonce="${nonce}">${s.replace(/<\/script/gi,'<\\/script')}</script>`;const three=screen.renderer_requirements.three?script('(()=>{const module={exports:{}};const exports=module.exports;'+localThree().text+'\n;window.THREE=module.exports;})();'):'';return {csp,html:`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp.replace('; sandbox allow-scripts','')}"><style>html,body{margin:0;min-height:100%;overflow:auto}*{box-sizing:border-box}</style>${script('('+bridge.toString()+')('+safe(channel)+');')}${three}</head><body>${markup}${scripts.map(script).join('')}</body></html>`};}
