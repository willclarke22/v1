// Infrastructure-only scheduling. No creation decisions, model calls or qualification exemptions.
const name=t=>t?.function?.name;
export function canOverlapLocalTools(actions,index,{production,interactive,voice,hasImage,disabled=false}={}){
 if(disabled||!production||!interactive||voice==='captions'||hasImage)return false;
 // Both tools read the same already committed timeline/source. Narration writes only
 // verified audio; inspection writes only visual/interaction evidence. Nothing else is concurrent.
 const pair=[name(actions[index]),name(actions[index+1])];
 return pair.includes('generate_narration')&&pair.includes('inspect_delivery');
}
export async function overlapLocalTools(pair,invoke,{clock=Date.now}={}){
 const start=clock(),intervals=[];
 const results=await Promise.allSettled(pair.map(async (action,i)=>{
  const began=clock();
  try{return await invoke(action);}finally{intervals[i]={began,ended:clock()};}
 }));
 const ended=clock();
 // Calculate actual overlapping wall intervals, never label them as savings against an unobserved counterfactual.
 const overlap_ms=Math.max(0,Math.min(...intervals.map(x=>x.ended))-Math.max(...intervals.map(x=>x.began)));
 // All launched tasks have settled before any dependent operation or error is returned.
 for(const r of results)if(r.status==='rejected')throw r.reason;
 return {results:results.map(r=>r.value),wall_ms:Math.max(0,ended-start),overlap_ms};
}
// A request-local, host-minted, consumable preflight ticket. Failure is retained,
// not silently repeated. A successful but expired ticket may be requalified.
export function createEarlyPreflight({clock=Date.now,ttl=600000,run,getIdentity}){
 const tickets=new WeakMap();
 function prepare(){
  const ticket={},identity=JSON.stringify(getIdentity()),began=clock();
  const task={identity,began,settled:null};
  task.promise=Promise.resolve().then(run).then(
   value=>task.settled={ok:true,value,ended:clock()},
   error=>task.settled={ok:false,error,ended:clock()}
  );
  tickets.set(ticket,task);return ticket;
 }
 async function consume(ticket){
  const wait=clock(),t=ticket&&tickets.get(ticket);
  if(ticket&&!t)throw Error('Invalid or already consumed browser preflight');
  if(t){
   tickets.delete(ticket);
   const r=await t.promise;
   if(!r.ok)throw r.error;
   if(t.identity===JSON.stringify(getIdentity())&&clock()>=r.ended&&clock()-r.ended<ttl){
    return {...r.value,warmed:true,total_ms:Math.max(0,r.ended-t.began),overlap_ms:Math.max(0,Math.min(wait,r.ended)-t.began),wait_ms:Math.max(0,clock()-wait)};
   }
  }
  const began=clock(),r=await run(),total_ms=Math.max(0,clock()-began);
  return {...r,warmed:false,total_ms,overlap_ms:0,wait_ms:Math.max(0,clock()-wait)};
 }
 return {prepare,consume};
}
