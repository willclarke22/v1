// B.14.1 compatibility contract. No credentials, I/O or runtime mutation.
export const LOCAL_PORTS=Object.freeze({next:3001,replay:8880,embedding:8001});
export const LIVE_SESSION='space-live';
export const DATA_NAMES=Object.freeze({backup:'.myway-patch-backups',live:'r693a-live',replay:'r692a-replay',archives:'r694a7-live-archives',research:'learning-intelligence-reports',browser:'r62b4-browser-runtime'});
export const LIVE_MODELS=Object.freeze({ROUTE:'gpt-6-luna',A:'gpt-6.2-sol',B_DESIGN:'gpt-6.1-terra',X_IMPLEMENT:'gpt-6.1-terra',B_CREATE:'gpt-6.2-sol'});
export const LIVE_SETTINGS=Object.freeze({narration:'realtime-mini',creative_effort:'medium',creator_effort:'high',adaptive_auto:true});
export const DISCOVERY_EFFORT='low';
export const CREATOR_OUTPUT_BUDGET=40000;
export const MINILM_MODEL='sentence-transformers/all-MiniLM-L6-v2';
export const MINILM_DIMENSION=384;
export const MINILM_SPACE='minilm-l6-v2-384-normalized-v1';
// Historic persisted provider label is an alias for this exact space, not a URL to fetch.
export const LEGACY_MINILM_SPACE='local_minilm_http_127_0_0_1_8001_embed';
export const DEFAULT_EMBED_URL=`http://127.0.0.1:${LOCAL_PORTS.embedding}/embed`;
export const EMBEDDING_TIMEOUT_MS=12000;
export function embeddingEndpoint(value=process.env.MYWAY_EMBEDDING_URL??DEFAULT_EMBED_URL){
 const u=new URL(value);
 if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash||!u.pathname.endsWith('/embed'))throw Error('MiniLM adapter requires an HTTP localhost URL ending in /embed without credentials, query or fragment');
 return u.href;
}
// The current Windows/browser port contract remains fixed; no public bind change.
export const LOCAL_NEXT_ORIGINS=Object.freeze([`http://127.0.0.1:${LOCAL_PORTS.next}`,`http://localhost:${LOCAL_PORTS.next}`]);
export function generationProfile(env,sketchEnabled){
 const expanded=env.MYWAY_R68_FREEDOM==='1',nativeEnabled=expanded&&env.MYWAY_R68_NATIVE==='1';
 return Object.freeze({expanded,nativeEnabled,profile:nativeEnabled?'native-browser-pilot':'worker',budgets:Object.freeze(expanded?{ROUTE:1200,A:4800,A_FOCUSED:4800,C:4800,...(sketchEnabled?{B_SKETCH:4000}:{}),B_DESIGN:8000,X_IMPLEMENT:24000}:{ROUTE:800,A:2400,A_FOCUSED:2400,C:2400,...(sketchEnabled?{B_SKETCH:2000}:{}),B_DESIGN:4000,X_IMPLEMENT:12000}),inputLimit:expanded?160000:56000,sourceInputLimit:expanded?150000:54000,providerBytes:expanded?190000:98000,providerTokens:expanded?190000:100000,nativeSourceLimit:160000});
}
