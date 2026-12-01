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
