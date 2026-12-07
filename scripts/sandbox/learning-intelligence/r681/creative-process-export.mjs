// Read-only projection of saved trace outputs, never a source of learner evidence.
export function creativeProcessEntries(entries,{maxBytes=2000000,maxFiles=500}={}){
 const files=[],index=[];let bytes=0,omitted=0,unreadable=0;
 for(const [name,data] of entries){
  const m=/^session\/(t[0-9]+-trace|rev-[a-f0-9-]{36}-(?:trace|failed-trace)|pending|finished-operation-[a-f0-9-]{36})\.json$/.exec(name);if(!m)continue;
  let trace;try{trace=JSON.parse(String(data));if(trace.schema==='myway-finished-operation-v1')trace=trace.operation;}catch{unreadable++;continue;}
  for(const [i,c] of (trace.calls??[]).entries()){
   if(!['B_SKETCH','B_DESIGN','B_CREATE'].includes(c.role))continue;
   const label=c.role==='B_SKETCH'?'B1-sketch':c.role==='B_CREATE'?'B-unified-creator':'B2-design',raw=typeof c.result?.raw==='string'?c.result.raw:c.result?.output===undefined?null:typeof c.result.output==='string'?c.result.output:JSON.stringify(c.result.output,null,2);
   const filename='creative-process/'+m[1]+'/'+label+'-'+String(i+1).padStart(2,'0')+(c.role==='B_SKETCH'?'.txt':'.json');
   const row={trace:name,call_index:i,role:c.role,status:c.status,prompt_version:c.request?.prompt_version??null,response_sha256:c.response_sha256??null,output:null};
   if(raw!==null&&files.length<maxFiles&&bytes+Buffer.byteLength(raw)<=maxBytes){files.push([filename,raw]);bytes+=Buffer.byteLength(raw);row.output=filename;}else if(raw!==null){omitted++;row.omission='Readable projection exceeds export limit; exact trace retained.';}
   if(index.length<1000)index.push(row);else omitted++;
  }
 }
 return [...files,['creative-process/index.json',JSON.stringify({schema:'myway-creative-process-v1',note:'Raw model outputs from saved traces. Unified creator outputs contain narration and implementation together; earlier turns may have B1 and B2 separately. Revisions may reuse the original sketch. These are not learner evidence.',calls:index,omitted,unreadable},null,2)]];
}
