// Presentation-only adapter for the two known R692A saved DOM/SVG scenes.
// It never rewrites the artifact, generated scripts, bridge or isolation policy.
export function fitScale(w,h,sceneWidth,sceneHeight){
 if(![w,h,sceneWidth,sceneHeight].every(n=>Number.isFinite(n)&&n>0))return 0;
 return Math.max(0,Math.min((w-2)/sceneWidth,(h-2)/sceneHeight));
}
// Trusted host gesture bridge, independent of the generated scene's event sequence.
// The saved scenes use data-mode on clickable SVG pathways, as well as HTML controls.
function installPlaybackGesture(channel){
 if(!/^[a-f0-9]{32}$/.test(channel))return;
 const interactive='button,input,textarea,select,option,label,a,summary,details,[data-mode],[role="button"],[role="slider"],[role="checkbox"],[role="radio"],[role="link"],[contenteditable]:not([contenteditable="false"]),[tabindex],canvas';
 let down=null;
 document.addEventListener('pointerdown',e=>{down=e.isTrusted&&e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY,interactive:!!e.target.closest?.(interactive)}:null;},true);
 document.addEventListener('pointercancel',()=>{down=null;},true);
 document.addEventListener('click',e=>{const d=down;down=null;if(!e.isTrusted||e.button!==0||e.detail===0||!d||d.interactive||e.target.closest?.(interactive)||Math.hypot(e.clientX-d.x,e.clientY-d.y)>8||window.getSelection()?.toString())return;parent.postMessage({channel,kind:'replay_toggle'},'*');},true);
}
function fitViewport(){
 const box=document.getElementById('mw-saved-viewport-fit');
 let raf=0;
 const fit=()=>{raf=0;const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
  const s=scale(w,h,box.offsetWidth,box.offsetHeight);if(!s)return;
  box.style.transform=`translate(-50%, -50%) scale(${s})`;box.style.visibility='visible';};
 const queue=()=>{if(!raf)raf=requestAnimationFrame(fit);};
 const scale=FIT_SCALE;
 // A probe, feedback, or expanded answer can change the natural scene height.
 // Observe the untransformed layout box, not the scaled bounding rectangle.
 const observer=new ResizeObserver(queue);observer.observe(box);
 window.addEventListener('resize',queue);window.addEventListener('pagehide',()=>{observer.disconnect();window.removeEventListener('resize',queue);if(raf)cancelAnimationFrame(raf);},{once:true});
 fit();
}
export function fitSavedScene(frame,channel=null){
 if(channel!==null&&(typeof channel!=='string'||! /^[a-f0-9]{32}$/.test(channel)))throw Error('Invalid replay gesture channel');
 const nonce=/script-src 'nonce-([A-Za-z0-9+/=]+)'/.exec(frame.csp)?.[1];
 if(!nonce||!frame.html.includes('</head><body>')||!frame.html.endsWith('</body></html>')||frame.html.includes('mw-saved-viewport-fit'))throw Error('Unexpected native replay envelope');
 const css='<style>html,body{width:100%;height:100%;min-height:0;overflow:hidden;overscroll-behavior:none}body{position:relative;background:#000}#mw-saved-viewport-fit{position:absolute;top:50%;left:50%;width:1050px;display:flow-root;transform-origin:center;visibility:hidden}</style>';
 const script='('+fitViewport.toString().replace('FIT_SCALE', '('+fitScale.toString()+')')+')();'+(channel?'('+installPlaybackGesture.toString()+')('+JSON.stringify(channel)+');':'');
 const html=frame.html.replace('</head><body>',css+'</head><body><div id="mw-saved-viewport-fit">').replace(/<\/body><\/html>$/,`</div><script nonce="${nonce}">${script}</script></body></html>`);
 return {...frame,html};
}

// Arbitrary generated layouts keep their own viewport and input semantics. Only a
// truly empty body/background or an explicit opt-in surface toggles playback.
function genericGesture(channel){let down=null;const passive=t=>t===document.body||t===document.documentElement||t?.hasAttribute?.('data-myway-playback-surface');document.addEventListener('pointerdown',e=>{down=e.isTrusted&&e.isPrimary&&e.button===0&&passive(e.target)?{x:e.clientX,y:e.clientY}:null;},true);document.addEventListener('pointercancel',()=>{down=null;},true);document.addEventListener('click',e=>{const d=down;down=null;if(d&&e.isTrusted&&e.detail>0&&passive(e.target)&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<=8&&!window.getSelection()?.toString())parent.postMessage({channel,kind:'replay_toggle'},'*');},true);}
export function addGenericGesture(frame,channel){const nonce=/script-src 'nonce-([A-Za-z0-9+/=]+)'/.exec(frame.csp)?.[1];if(!nonce||! /^[a-f0-9]{32}$/.test(channel)||!frame.html.endsWith('</body></html>'))throw Error('Unexpected scene envelope');return {...frame,html:frame.html.replace(/<\/body><\/html>$/,`<script nonce="${nonce}">(${genericGesture.toString()})(${JSON.stringify(channel)});</script></body></html>`)};}

// R693B13: best-effort presentation fit for ordinary, single-root documents.
// Preserve authored responsive scenes, fixed/absolute viewport worlds and nested
// scroll surfaces. Never change SVG viewBoxes, canvas backing stores, source code,
// event handlers, or the isolation policy. Small screens may need scrolling.
export function viewportPlan(w,h,sw,sh){
 if(![w,h,sw,sh].every(n=>Number.isFinite(n)&&n>0))return null;
 const scale=Math.min((w-4)/sw,(h-4)/sh);
 if(scale<.65||scale>4)return null;
 return {scale,x:(w-sw*scale)/2,y:(h-sh*scale)/2};
}
function installImmersiveFit(kind){
 const plan=VIEWPORT_PLAN;
 let root=null,watch=null,mutation=null,raf=0,stopped=false,applied=false,saved=null,hostTransform=null;
 const html=document.documentElement,body=document.body;
 const originalOverflow=[html.style.overflow,body.style.overflow];
 const restore=()=>{if(!applied||!root||!saved)return;if(root.style.transform===hostTransform){for(const [k,v] of Object.entries(saved))root.style[k]=v;}html.style.overflow=originalOverflow[0];body.style.overflow=originalOverflow[1];applied=false;};
 const pick=()=>{const host=kind==='worker'?document.getElementById('trusted-scene'):body;if(!host)return null;
  const content=[...host.children].filter(e=>!['SCRIPT','STYLE','TEMPLATE','LINK','META'].includes(e.tagName)&&getComputedStyle(e).display!=='none');
  // Multiple independently positioned roots are authored composition, not a card.
  return content.length===1&&content[0] instanceof HTMLElement?content[0]:null;};
 const queue=()=>{if(!stopped&&!raf)raf=requestAnimationFrame(fit);};
 function fit(){raf=0;if(stopped)return;
  restore();const next=pick();if(next!==root){watch?.disconnect();root=next;saved=null;if(root){watch=new ResizeObserver(queue);watch.observe(root);}}
  if(!root)return;
  // Canvas renderers own backing resolution and input mapping; do not CSS-scale them.
  if(root.querySelector('canvas')||root instanceof HTMLCanvasElement)return;
  const st=getComputedStyle(root),r=root.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
  if(!['static','relative'].includes(st.position)||st.transform!=='none'||(st.translate&&st.translate!=='none')||(st.scale&&st.scale!=='none')||(st.rotate&&st.rotate!=='none')||root.getAttribute('data-myway-viewport')==='native')return;
  // Only adapt a bounded card or an ordinary overflowing flow layout. A world
  // already using the viewport must not be shrunk/centered by the host.
  const capped=Number.isFinite(parseFloat(st.maxWidth))&&st.maxWidth.endsWith('px');
  if(!capped&&r.width>=w*.96&&r.height<=h+2)return;
  if(root.scrollWidth>root.clientWidth+3||root.scrollHeight>root.clientHeight+3)return;
  // CSS transforms create a containing block for fixed children; leave those
  // compositions alone. Limit traversal and preserve unusual worlds unchanged.
  const nodes=root.querySelectorAll('*');if(nodes.length>3000)return;
  for(const el of nodes)if(el instanceof HTMLElement&&getComputedStyle(el).position==='fixed')return;
  const p=plan(w,h,r.width,r.height);if(!p)return;
  saved={transform:root.style.transform,transformOrigin:root.style.transformOrigin};
  // Only host presentation changes. Browser hit-testing continues to map events
  // into the transformed elements; worker canvas input uses its bounding rect.
  html.style.overflow='hidden';body.style.overflow='hidden';
  const full=root.getBoundingClientRect(),adjusted=plan(w,h,full.width,full.height);
  if(!adjusted){html.style.overflow=originalOverflow[0];body.style.overflow=originalOverflow[1];return;}
  const dx=adjusted.x-(full.left+window.scrollX),dy=adjusted.y-(full.top+window.scrollY);
  root.style.transformOrigin='0 0';root.style.transform=`translate(${dx}px, ${dy}px) scale(${adjusted.scale})`;hostTransform=root.style.transform;applied=true;
  if(window.scrollX||window.scrollY)window.scrollTo(0,0);
 }
 // ResizeObserver tracks probe/feedback expansion without polling each render.
 // Only child-list mutations are relevant to root replacement or new controls.
 mutation=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1)))queue();});mutation.observe(kind==='worker'?(document.getElementById('trusted-scene')??body):body,{childList:true});
 window.addEventListener('resize',queue);window.addEventListener('pagehide',()=>{stopped=true;watch?.disconnect();mutation.disconnect();window.removeEventListener('resize',queue);if(raf)cancelAnimationFrame(raf);},{once:true});
 queue();
}
export function fitImmersiveScene(frame,kind){
 if(!['native','worker'].includes(kind))return frame;
 const nonce=/script-src 'nonce-([A-Za-z0-9+/=]+)'/.exec(frame.csp)?.[1];
 if(!nonce||!frame.html.endsWith('</body></html>'))throw Error('Unexpected immersive scene envelope');
 const script='('+installImmersiveFit.toString().replace('VIEWPORT_PLAN','('+viewportPlan.toString()+')')+')('+JSON.stringify(kind)+');';
 const base='<style>html,body{width:100%;height:100%;min-height:0}'+(kind==='worker'?'#trusted-scene{width:100%;height:100%;min-width:0;min-height:0}':'')+'</style>';
 return {...frame,html:frame.html.replace('</head>',base+'</head>').replace(/<\/body><\/html>$/,`<script nonce="${nonce}">${script}</script></body></html>`)};
}

// The opaque child already has the real viewport. Report measurements without
// rewriting the authored layout, exposing host credentials, or inspecting text.
function viewportDiagnostics(channel,defaultMode){
 let timer=0,observer=null,mutations=null,last='';const html=document.documentElement,body=document.body;
 const rect=e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,left:Math.max(0,r.left),top:Math.max(0,r.top),scrollWidth:e.scrollWidth??0,scrollHeight:e.scrollHeight??0};};
 const roots=()=>[...(document.getElementById('trusted-scene')??body).children].filter(e=>!['SCRIPT','STYLE','TEMPLATE','LINK','META'].includes(e.tagName)&&getComputedStyle(e).display!=='none');
 function sample(){timer=0;const content=roots(),r=content.length===1?content[0]:body;const canvases=[...body.querySelectorAll('canvas')].slice(0,8);const viewport={width:innerWidth,height:innerHeight,scrollWidth:Math.max(html.scrollWidth,body.scrollWidth),scrollHeight:Math.max(html.scrollHeight,body.scrollHeight),dpr:devicePixelRatio};const mode=defaultMode==='legacy'?'legacy':canvases.length?'canvas-native':r.style.transform?.includes('scale(')?'fit':viewport.scrollHeight>innerHeight+2||viewport.scrollWidth>innerWidth+2?'overflow':'authored';const d={viewport,content:rect(r),canvases:canvases.map(c=>({...rect(c),backingWidth:c.width,backingHeight:c.height})),mode};const k=JSON.stringify(d);if(k!==last){last=k;parent.postMessage({channel,kind:'viewport_diagnostics',details:d},'*');}}
 const queue=()=>{if(!timer)timer=setTimeout(sample,200);};observer=new ResizeObserver(queue);observer.observe(html);observer.observe(body);for(const r of roots())observer.observe(r);mutations=new MutationObserver(records=>{if(records.some(x=>[...x.addedNodes,...x.removedNodes].some(n=>n.nodeType===1))){queue();}});mutations.observe(body,{childList:true,subtree:true});window.addEventListener('resize',queue);window.addEventListener('pagehide',()=>{observer.disconnect();mutations.disconnect();clearTimeout(timer);window.removeEventListener('resize',queue);},{once:true});queue();
}
export function addViewportDiagnostics(frame,channel,mode){const nonce=/script-src 'nonce-([A-Za-z0-9+/=]+)'/.exec(frame.csp)?.[1];if(!nonce||!/^[a-f0-9]{32}$/.test(channel)||!frame.html.endsWith('</body></html>'))throw Error('Unexpected diagnostic scene envelope');return {...frame,html:frame.html.replace(/<\/body><\/html>$/,`<script nonce="${nonce}">(${viewportDiagnostics.toString()})(${JSON.stringify(channel)},${JSON.stringify(mode)});</script></body></html>`)};}
