// This source is trusted host code. Generated source is sent only to the
// opaque-origin iframe's dedicated Worker, not executed in the app or iframe DOM.
const json=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
function workerHost(){
 'use strict';
 let scene,canvas;
 const report=(kind,seq)=>{let state=null;try{const s=JSON.stringify(scene.snapshot());if(typeof s==='string'&&s.length<=500)state=s;}catch{};postMessage({kind,seq,state});};
 self.onmessage=e=>{try{const m=e.data;if(m.kind==='init'){if(scene)throw Error('Already initialized');canvas=m.canvas;scene=createDiscoveryScene(canvas);if(!scene||typeof scene.input!=='function'||typeof scene.snapshot!=='function')throw Error('Invalid discovery scene contract');report('ready',0);}else if(m.kind==='input'&&scene){scene.input(m.event);if(canvas.width!==640||canvas.height!==360)throw Error('Scene resized its canvas');report('processed',m.event.seq);}else throw Error('Unexpected discovery worker request');}catch{postMessage({kind:'error'});}};
}
function frameHost(spec){
 'use strict';
 const c=document.getElementById('scene'),notice=document.getElementById('status');
 let w=null,timer=null,alive=true,ready=false,pending=null,queue=[],seq=0,lastMove=0,activePointer=null;
 const run={run_id:spec.runId,status:'loading',events:[],omitted_events:0,generated_state:null};
 const emit=()=>parent.postMessage({kind:'myway-discovery-receipt',channel:spec.channel,run},'*');
 const fail=()=>{if(!alive)return;alive=false;clearTimeout(timer);w?.terminate();run.status='error';notice.textContent='Visual unavailable. You can respond in words or skip.';notice.hidden=false;emit();};
 const arm=()=>{clearTimeout(timer);timer=setTimeout(fail,2500);};
 const pump=()=>{if(!alive||!ready||pending||!queue.length)return;pending=queue.shift();arm();try{w.postMessage({kind:'input',event:{...pending}});}catch{fail();}};
 const record=e=>{if(!ready||!alive||seq>=100000)return;e.seq=++seq;e.processed=false;run.events.push(e);if(run.events.length>40){run.events.splice(8,1);run.omitted_events++;}if(queue.length<12){queue.push(e);pump();}emit();};
 const pointer=e=>{if(!e.isTrusted||!ready||!alive)return;const type=e.type;if(type==='pointerdown'){if(activePointer!==null)return;activePointer=e.pointerId;c.focus({preventScroll:true});try{c.setPointerCapture(e.pointerId);}catch{}}else if(activePointer!==e.pointerId)return;if(type==='pointermove'){const t=performance.now();if(t-lastMove<100)return;lastMove=t;}if(type==='pointerup'||type==='pointercancel')activePointer=null;
  const b=c.getBoundingClientRect(),x=Math.round(Math.max(0,Math.min(640,(e.clientX-b.left)/Math.max(1,b.width)*640))),y=Math.round(Math.max(0,Math.min(360,(e.clientY-b.top)/Math.max(1,b.height)*360)));record({type,x,y,buttons:e.buttons&31,pointer_id:e.pointerId,key:null});};
 const keydown=e=>{if(!e.isTrusted||e.repeat||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' ','Escape','Home','End','PageUp','PageDown','+','-'].includes(e.key))return;e.preventDefault();record({type:'keydown',x:null,y:null,buttons:0,pointer_id:null,key:e.key});};
 emit();
 try{if(typeof Worker!=='function'||typeof c.transferControlToOffscreen!=='function')throw Error('Unsupported canvas worker');const url=URL.createObjectURL(new Blob([spec.program],{type:'text/javascript'}));try{w=new Worker(url);}finally{URL.revokeObjectURL(url);}
  w.onerror=fail;w.onmessageerror=fail;w.onmessage=e=>{if(!alive)return;const m=e.data;if(!m||typeof m!=='object'||!['ready','processed','error'].includes(m.kind))return fail();if(m.kind==='error')return fail();if(!(m.state===null||typeof m.state==='string'&&m.state.length<=500))return fail();if(m.kind==='ready'){if(ready||m.seq!==0)return fail();ready=true;run.status='ready';notice.hidden=true;}else{if(!pending||m.seq!==pending.seq)return fail();pending.processed=true;pending=null;}clearTimeout(timer);run.generated_state=m.state;emit();pump();};
  for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])c.addEventListener(t,pointer);c.addEventListener('keydown',keydown);window.addEventListener('pagehide',()=>{alive=false;clearTimeout(timer);w?.terminate();},{once:true});const off=c.transferControlToOffscreen();arm();w.postMessage({kind:'init',canvas:off},[off]);
 }catch{fail();}
}
export function buildDiscoverySceneFrame(source,channel,runId,nonce){
 if(typeof source!=='string'||source.length>10000||!source.trim()||!(/^[a-f0-9-]{36}$/i.test(channel)&&/^[a-f0-9-]{36}$/i.test(runId)&&/^[a-f0-9-]{36}$/i.test(nonce)))throw Error('Invalid discovery frame');
 // The code is serialized as data in the trusted bootstrap. It cannot close
 // the inline script. Only a dedicated blob worker evaluates generated source.
 const program="'use strict';\n"+source+'\n;('+workerHost.toString()+')();';
 const csp=`default-src 'none'; script-src 'nonce-${nonce}'; worker-src blob:; connect-src 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'`;
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#141525;color:#eee;font:13px system-ui}canvas{width:100%;height:100%;display:block;touch-action:none;outline:none}canvas:focus-visible{outline:2px solid #a78bfa;outline-offset:-2px}#status{position:absolute;inset:0;display:grid;place-items:center;padding:16px;text-align:center;background:#141525}#status[hidden]{display:none}</style></head><body><canvas id="scene" width="640" height="360" tabindex="0" aria-label="Interactive discovery visual"></canvas><div id="status">Preparing discovery visual…</div><script nonce="${nonce}">(${frameHost.toString()})(${json({program,channel,runId})});</script></body></html>`;
}
