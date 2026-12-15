// Exact source excerpts, lexical cue relevance only (not an execution-to-cue mapping).
const bytes=x=>Buffer.byteLength(JSON.stringify(x,null,2));
const tokens=s=>String(s??'').toLowerCase().match(/[a-z][a-z0-9]{3,}/g)??[];
const common=new Set(['this','that','with','from','what','when','then','there','have','your','about','into','will','please','show','moment','could','would','which','where','because','understand','different','explanation','learner','scene']);
function relevance(text,words){let best={score:0,at:0};const lower=text.toLowerCase();for(const w of words){let i=lower.indexOf(w);let count=0;while(i>=0&&count++<64){const start=Math.max(0,i-600),sample=lower.slice(start,i+600),score=words.reduce((n,k)=>n+(sample.includes(k)?1:0),0);if(score>best.score)best={score,at:i};i=lower.indexOf(w,i+w.length);if(i>=0&&score===words.length)break;}}return best;}
export function selectPriorSource(manifest,read,request){
 const options=typeof request==='number'?{maxBytes:request}:request??{},budget=Math.max(0,Math.min(12000,Math.floor(options.maxBytes)||0));
 const words=[...new Set(tokens([options.cue?.text,options.question,options.feedback?.note].join(' ')).filter(w=>!common.has(w)))].slice(0,32);
 const candidates=manifest.source_files.filter(f=>!manifest.artistic_environment?.engine_files?.includes(f.name)).map((f,i)=>{const text=read(f);return {...f,text,i,...relevance(text,words)};}).sort((a,b)=>b.score-a.score||a.i-b.i);
 const result={project_id:manifest.project_id,artifact_sha256:manifest.artifact_sha256,files:[],omitted:[],source_file_count:candidates.length,reference_only:true,selection:'lexical relevance to cue and learner request; not a verified scene mapping'};
 if(bytes(result)>budget)return null;
 for(const f of candidates){const omitted={name:f.name,sha256:f.sha256,reason:'not included in bounded source reference'};result.omitted.push(omitted);if(bytes(result)>budget){result.omitted.pop();break;}}
 for(const f of candidates){const index=result.omitted.findIndex(o=>o.name===f.name);if(index<0)continue;const full={name:f.name,sha256:f.sha256,text:f.text};const old=result.omitted[index];result.omitted.splice(index,1);result.files.push(full);if(bytes(result)<=budget)continue;result.files.pop();result.omitted.splice(index,0,old);
  // Keep some space for other files; choose a literal window around the best match.
  const remaining=budget-bytes(result);if(remaining<500)continue;let length=Math.min(f.text.length,Math.floor(remaining*.7));while(length>=100){let start=Math.max(0,Math.min(f.text.length-length,f.at-Math.floor(length/3))),end=Math.min(f.text.length,start+length);if(start>0&&/[\uDC00-\uDFFF]/.test(f.text[start]))start--;if(end<f.text.length&&/[\uDC00-\uDFFF]/.test(f.text[end]))end--;const excerpt={name:f.name,sha256:f.sha256,text:f.text.slice(start,end),excerpt:true,complete:false,range_utf16:[start,end]};result.files.push(excerpt);if(bytes(result)<=budget)break;result.files.pop();length=Math.floor(length*.75);}
 }
 return result;
}
