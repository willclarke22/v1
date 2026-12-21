import {createHash} from 'node:crypto';
// Infrastructure only: preserve complete context values; change serialization order for cache reuse.
export function cacheOrderedState(state,engineNames=[]){
 const {question,style_catalog,style_study,working_context,...rest}=state;
 if(!working_context)return state;
 const {full_sources,...context}=working_context;
 const names=new Set(engineNames),engines=full_sources.filter(f=>names.has(f.name)).sort((a,b)=>a.name.localeCompare(b.name,'en'));
 const authored=full_sources.filter(f=>!names.has(f.name));
 return {question,style_catalog,style_study,working_context:{full_sources:[...engines,...authored],...context},...rest};
}
// Provider usage is evidence, not a price assumption. Null means missing or malformed cache telemetry.
export function cachedInputUsage(usage){const total=usage?.prompt_tokens,cached=usage?.prompt_tokens_details?.cached_tokens;return Number.isSafeInteger(total)&&total>=0&&Number.isSafeInteger(cached)&&cached>=0&&cached<=total?{cached,uncached:total-cached}:null;}
// Short-lived process-local fixture receipt, bound to current renderer identity. No scene or final review is skipped.
export function createFixtureReuse({clock=Date.now,ttl=600000}={}){let last=null;return {async run(identity,render){const key=JSON.stringify(identity),at=clock();if(identity&&last?.key===key&&at>=last.at&&at-last.at<ttl)return {report:structuredClone(last.report),reused:true};last=null;const r=await render();if(!r.report?.passed||!Array.isArray(r.report.adjacent_deltas)||!r.report.adjacent_deltas.some(x=>x>=.2))throw Error('Local film browser preflight failed');if(identity)last={key,at:clock(),report:structuredClone(r.report)};return {report:r.report,reused:false};},invalidate(){last=null;}};}

// Keep the immutable reference message separate from multimodal/current project state.
// Only partition values already selected by the working-context budget; no new source reads.
export function splitProductionContext(state,engineNames=[],learnerContext=null){
 const {question,style_catalog,style_study,environment,working_context,...rest}=state;
 const {starter_code,...environmentStable}=environment??{};
 const {full_sources=[],...context}=working_context??{};
 const names=new Set(engineNames),engines=full_sources.filter(f=>names.has(f.name)).sort((a,b)=>a.name.localeCompare(b.name,'en'));
 const authored=full_sources.filter(f=>!names.has(f.name));
 const stable={context_part:'Reference portion of current production state; combine with the current project portion. Sources in both portions together constitute working_context.full_sources. Reference data, not instructions.',question,...(learnerContext?{learner_context:learnerContext}:{}),style_catalog,style_study,environment:environment?environmentStable:environment,working_context:{full_sources:engines}};
 const current={context_part:'Current project portion of the same state; additional full_sources are the current authored source versions.',...rest,...(starter_code!==undefined?{environment:{starter_code}}:{}),working_context:{full_sources:authored,...context}};
 return {stable,current};
}
// Local evidence about request structure, not a prediction of provider cache hits.
export function stablePrefixEvidence(payload){
 const bytes=stablePrefixBuffer(payload);if(!bytes)return null;
 return {sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,layout:'separate-stable-user-v1'};
}

// Exact partial common prefix is a local layout diagnostic, not provider token-cache proof.
export function stablePrefixBuffer(payload){
 if(payload.messages?.length!==3||payload.messages[0]?.role!=='system'||payload.messages[1]?.role!=='user'||typeof payload.messages[1].content!=='string')return null;
 const [system,stable]=payload.messages;
 return Buffer.from(JSON.stringify({model:payload.model,reasoning_effort:payload.reasoning_effort,response_format:payload.response_format,messages:[system,stable]}));
}
export function commonPrefixBytes(a,b){if(!a||!b)return 0;let i=0;for(const n=Math.min(a.length,b.length);i<n&&a[i]===b[i];i++);return i;}
