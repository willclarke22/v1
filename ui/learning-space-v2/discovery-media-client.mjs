// Browser-only image identity and possible-exposure adapter. The host still
// validates current question identity and re-reads exact resource bytes.
export async function fetchDiscoveryMedia(base,token,question,option,signal){
 const media=option.visual.media;
 if(!media||!token||media.mime!=='image/jpeg'||!Number.isSafeInteger(media.bytes)||media.bytes<4||media.bytes>2*1024*1024)throw Error('Invalid discovery media');
 const response=await fetch(base,{method:'POST',headers:{'content-type':'application/json','x-myway-live-token':token},signal,body:JSON.stringify({kind:'media',question_id:question.id,question_sha256:question.sha256,option_id:option.id})});
 if(!response.ok)throw Error('Image unavailable');const j=await response.json();if(j.media?.id!==media.id||j.media?.sha256!==media.sha256||j.media?.bytes!==media.bytes||j.media?.mime!=='image/jpeg'||typeof j.data!=='string'||j.data.length>2800000)throw Error('Changed media');
 const bytes=Uint8Array.from(atob(j.data),c=>c.charCodeAt(0));const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==media.sha256||bytes.length!==media.bytes)throw Error('Changed media');return 'data:image/jpeg;base64,'+j.data;
}
export function observeDiscoveryMedia(image,onVisible){
 let intersects=false,reported=false;
 const report=()=>{if(!intersects||!image.complete||!image.naturalWidth||document.visibilityState!=='visible'||reported||!image.isConnected||!image.getClientRects().length)return;reported=true;onVisible();};
 const observer=new IntersectionObserver(entries=>{intersects=entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.25);report();},{threshold:[.25]});observer.observe(image);document.addEventListener('visibilitychange',report);image.addEventListener('load',report);
 return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',report);image.removeEventListener('load',report);};
}
