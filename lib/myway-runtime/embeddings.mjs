import {embeddingEndpoint,MINILM_MODEL,MINILM_DIMENSION,EMBEDDING_TIMEOUT_MS} from './config.mjs';
export function validMiniLMVector(v){return Array.isArray(v)&&v.length===MINILM_DIMENSION&&v.every(Number.isFinite)&&Number.isFinite(Math.hypot(...v))&&Math.hypot(...v)>1e-12;}
// Shared live transport. No hidden fallback, retry, URL discovery or remote credentials.
// The raw floats are retained for retrieval; geometry callers normalize as before.
export async function requestMiniLM(texts,{url,transport=globalThis.fetch}={}){
 const endpoint=embeddingEndpoint(url);
 if(!Array.isArray(texts)||!texts.length||!texts.every(t=>typeof t==='string'&&t.trim()))throw Error('Invalid MiniLM input');
 const signal=AbortSignal.timeout(EMBEDDING_TIMEOUT_MS),options={signal,cache:'no-store',redirect:'error'};
 const health=await transport(endpoint.replace(/\/embed$/,'/health'),options);
 if(!health.ok||(await health.json())?.model!==MINILM_MODEL)throw Error('MiniLM model mismatch or unavailable');
 const response=await transport(endpoint,{...options,method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texts})});
 if(!response.ok)throw Error('Local embedding service returned HTTP '+response.status);
 const body=await response.json(),vectors=body?.vectors;
 if(!Array.isArray(vectors)||vectors.length!==texts.length||!vectors.every(validMiniLMVector))throw Error('Local embedding vector shape invalid');
 return vectors;
}
