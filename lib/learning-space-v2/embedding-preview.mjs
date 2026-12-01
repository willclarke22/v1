import { MINILM_MODEL, normalizeEmbedding } from './space-core.mjs';
// This handler is invoked only by the separate local-development route.
// All provider requests target a fixed loopback service, never a caller-controlled URL.
const base='http://127.0.0.1:8001';
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
export function createEmbeddingPreviewHandler({allowed,fetchImpl=fetch}){
  let busy=false;
  return async function handle(request){
    const url=new URL(request.url),host=request.headers.get('host')??'',origin=request.headers.get('origin');
    if(!allowed()||!/^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(host)||origin!==`http://${host}`||url.protocol!=='http:')return json({error:'Local embedding preview disabled.'},403);
    if(busy)return json({error:'Embedding request already running.'},429);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
    const declared=Number(request.headers.get('content-length')??'0');if(declared>24000)return json({error:'Request too large.'},413);
    busy=true;
    try{
      const reader=request.body?.getReader();if(!reader)return json({error:'Missing body.'},400);
      let count=0;const decoder=new TextDecoder();let body='';
      while(true){const chunk=await reader.read();if(chunk.done)break;count+=chunk.value.byteLength;if(count>24000){await reader.cancel();return json({error:'Request too large.'},413);}body+=decoder.decode(chunk.value,{stream:true});}body+=decoder.decode();
      let value;try{value=JSON.parse(body);}catch{return json({error:'Invalid JSON.'},400);}
      const texts=value?.texts;
      if(!Array.isArray(texts)||texts.length<1||texts.length>16||!texts.every(t=>typeof t==='string'&&t.trim()&&t.length<=1200))return json({error:'Expected 1–16 short descriptions.'},400);
      const signal=AbortSignal.timeout(12000);
      const health=await fetchImpl(`${base}/health`,{signal,cache:'no-store',redirect:'error'});
      if(!health.ok||(await health.json()).model!==MINILM_MODEL)throw new Error('Model mismatch');
      const response=await fetchImpl(`${base}/embed`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texts}),signal,cache:'no-store',redirect:'error'});
      if(!response.ok)throw new Error('Embedding service error');
      const result=await response.json();if(!Array.isArray(result.vectors)||result.vectors.length!==texts.length)throw new Error('Wrong vector count');
      return json({model:MINILM_MODEL,embeddings:result.vectors.map(v=>normalizeEmbedding(MINILM_MODEL,v))});
    }catch{return json({error:'Local MiniLM unavailable or returned incompatible vectors. Check port 8001.'},503);}
    finally{busy=false;}
  };
}
