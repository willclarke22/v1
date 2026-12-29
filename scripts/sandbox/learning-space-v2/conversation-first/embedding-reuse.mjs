import {createHash} from 'node:crypto';

// Only raw local vectors. Ranking, evidence, topic membership and consent remain request-local.
export function reuse981(request,model,{limit=512,ttl=300000,clock=Date.now}={}){
 const cache=new Map();
 const key=text=>createHash('sha256').update(JSON.stringify([model,text])).digest('hex');
 return async function embed(texts,options={},stats={}){
  // Never mix a custom endpoint with the locally configured model.
  if(options.url!==undefined||!texts.length)return request(texts,options);
  const values=new Map(),missing=new Map(),keys=texts.map(key),now=clock();
  const count=(name,n=1)=>{stats[name]=(stats[name]||0)+n};
  count('requested',texts.length);
  keys.forEach((k,i)=>{
   if(values.has(k)||missing.has(k)){count('duplicates');return}
   const hit=cache.get(k);
   if(hit&&now<hit.expires){
    count('reused');values.set(k,hit.vector);
    cache.delete(k);cache.set(k,hit);
   }else{cache.delete(k);missing.set(k,texts[i])}
  });
  if(missing.size){
   count('batches');count('submitted',missing.size);
   // Keep the caller's transport and timeout. Never share pending or failed work.
   const vectors=await request([...missing.values()],options);
   if(!Array.isArray(vectors)||vectors.length!==missing.size||!vectors.every(v=>{
    if(!Array.isArray(v)||v.length!==384||!v.every(Number.isFinite))return false;
    const norm=Math.hypot(...v);return Number.isFinite(norm)&&norm>1e-10
   }))throw Error('Invalid local embedding batch');
   let j=0;
   for(const k of missing.keys()){
    const vector=vectors[j++].slice();
    values.set(k,vector);cache.set(k,{vector,expires:clock()+ttl});
    if(cache.size>limit)cache.delete(cache.keys().next().value)
   }
  }
  return keys.map(k=>values.get(k).slice())
 }
}
