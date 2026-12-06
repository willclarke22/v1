// Read-only reconstructed view. No learner event, playback, audio, or paid route.
const notice=document.getElementById('notice'),stage=document.getElementById('stage');
const query=new URLSearchParams(location.search),prefix=location.pathname.replace(/\/discovery-preview$/,'');
try{
 const r=await fetch(prefix+'/manifest');if(!r.ok)throw Error('Saved moment unavailable');const m=await r.json();
 const c=m.chapters.flatMap(x=>x.cues).find(c=>c.artifact_id===query.get('artifact')&&c.artifact_sha256===query.get('sha')&&c.cue_id===query.get('cue')&&c.delivery==='visual');
 if(!c)throw Error('Exact saved visual is not in the active composition.');
 const channel=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''),frame=document.createElement('iframe');frame.title='Read-only saved scene';frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.tabIndex=-1;
 const timeout=setTimeout(()=>{frame.remove();notice.textContent='Saved visual did not render.';},10000);let rendered=false;
 window.addEventListener('message',e=>{if(e.source!==frame.contentWindow||e.origin!=='null'||e.data?.channel!==channel)return;const msg=e.data;if(msg.kind==='ready')frame.contentWindow.postMessage({channel,kind:'render',details:{cueId:c.cue_id,progress:.5,time:(c.local_start+c.local_end)/2,playing:false}},'*');else if(msg.kind==='render_ack'&&msg.details?.cueId===c.cue_id){clearTimeout(timeout);rendered=true;notice.hidden=true;}else if(msg.kind==='error'&&!rendered){clearTimeout(timeout);frame.remove();notice.textContent='Saved visual unavailable.';}});
 frame.src=prefix+'/scene/'+encodeURIComponent(c.artifact_id)+'?channel='+channel;stage.prepend(frame);
}catch(e){notice.textContent=String(e.message).slice(0,160);}
