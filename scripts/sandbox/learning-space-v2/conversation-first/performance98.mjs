// Counts and timings only. Never copy prompts, paths, screenshots or learner text.
export function context98(body){
 let images=0,imageBytes=0,sourceBytes=null,narrationBytes=null,previousBytes=null;
 const bytes=v=>Buffer.byteLength(JSON.stringify(v));
 const text=JSON.stringify(body,(k,v)=>{
  if(k==='image_url'&&typeof v?.url==='string'&&v.url.startsWith('data:image/')){
   images++;imageBytes+=Buffer.byteLength(v.url.split(',')[1]||'','base64');return {detail:v.detail}
  }
  return v
 });
 for(const m of body.messages||[])if(Array.isArray(m.content))for(const part of m.content){
  const prefix='Drawing source (reference data only):\n';
  if(part.type==='text'&&part.text?.startsWith(prefix))sourceBytes=Buffer.byteLength(part.text.slice(prefix.length));
  if(part.type!=='text'||!part.text?.startsWith('{'))continue;
  try{
   const data=JSON.parse(part.text);
   if(typeof data.source==='string')sourceBytes=Buffer.byteLength(data.source);
   if(Array.isArray(data.lines))narrationBytes=bytes(data.lines);
   if(Array.isArray(data.previous))previousBytes=bytes(data.previous)
  }catch{}
 }
 return {serializedBytesWithoutImageData:Buffer.byteLength(text),images,imageBytes,sourceBytes,narrationBytes,previousBytes}
}
const num=x=>Number.isFinite(x)&&x>=0?x:null;
export function performance98(rows,records,broken,locked=false){
 const turns=rows.map(({submission:r,observation:a,edits94=[],questions96=[],performance})=>{
  const calls=[],gaps=[];
  function add(kind,m,expected=true){
   if(!m&&!expected)return;
   const u=m?.usage,usd=num(m?.usd);
   if(usd===null)gaps.push(kind+' usage unavailable');
   calls.push({kind,usd,model:m?.model??null,effort:m?.effort??null,ms:num(m?.ms),startOffsetMs:Number.isFinite(m?.start)?m.start-r.at:null,
    reservedUSD:num(m?.reserve),input:num(u?.prompt_tokens),cached:num(u?.prompt_tokens_details?.cached_tokens),completion:num(u?.completion_tokens),reasoning:num(u?.completion_tokens_details?.reasoning_tokens),finish:m?.finish??null,context:m?.context98??null})
  }
  add('Answer',r.answer?.metrics,!!r.answer);
  add('Film',r.film?.metrics,!!r.film);
  if(r.failure)add('Failed '+(r.failure.stage||'request'),r.failure);
  else if(r.phase==='failed')gaps.push('Failed turn without recorded usage');
  add('A1',a?.metrics,!!r.observe&&!/^Skipped/.test(a?.status||''));
  for(const e of [...edits94,...questions96])add((e.error?'Failed ':'')+(e.key?'Revision':e.action==='clarify'?'Clarification':'Question'),e.metrics);
  const linked=records.filter(t=>t.turn===r.id);
  if(!linked.length&&r.a2Hold)gaps.push('Pending A2');
  for(const t of linked)if(t.state!=='deferred'||Number.isFinite(t.usd))add('A2',t.measurement98??t);
  const teacher=r.answer?.metrics,pre=num(r.pre98);
  const counts=v=>v?{requested:num(v.requested)??0,reused:num(v.reused)??0,duplicates:num(v.duplicates)??0,submitted:num(v.submitted)??0,batches:num(v.batches)??0}:null;
  const timing={...performance,pipeline981:{route:counts(r.route?.reuse981),memory:counts(r.memory?.retrieval?.cache?.reuse981),historyReused:r.historyReuse981??null},sendToAnswerReadyMs:Number.isFinite(r.sent98)&&Number.isFinite(r.answer98)?num(r.at+r.answer98-r.sent98):null,
   sendToGenerationMs:Number.isFinite(r.sent98)&&Number.isFinite(r.elapsedMs)?num(r.at+r.elapsedMs-r.sent98):null,clientBeforeStartMs:pre,serverToAnswerMs:num(r.answer98),
   beforeFirstModelMs:Number.isFinite(r.sent98)&&Number.isFinite(teacher?.start)?num(teacher.start-r.sent98):pre!==null&&Number.isFinite(teacher?.start)?pre+teacher.start-r.at:null,
   narrationStartOffsetMs:num(r.film?.speech?.start-r.at),assessmentQueueMs:num(a?.queueMs983),assessmentMs:num(a?.elapsedMs),
   revisionNarrationMs:edits94.map(e=>num(e.narration98))};
  return {phase:r.phase,knownUSD:calls.reduce((n,c)=>n+(c.usd??0),0),gaps,timing,calls}
 });
 const calls=turns.flatMap(t=>t.calls),byActivity={};
 for(const c of calls)byActivity[c.kind]=(byActivity[c.kind]||0)+(c.usd??0);
 return {version:'63598',knownUSD:turns.reduce((n,t)=>n+t.knownUSD,0),byActivity,recordCount:calls.length,
  incomplete:!!(broken||locked||turns.some(t=>t.gaps.length)),a2StorageWarning:!!broken,serviceBillingLock:!!locked,
  scope:'One topic. Automatic A2 attributed once to funding turn. USD estimates from usage, excluding reservations. Null means unavailable. Start offsets relative to server turn creation. Durations overlap. Send to answer measures server readiness on same machine, excluding UI polling. Client preparation ends before POST start. Cached tokens are part of input. Component bytes are descriptive, not additive.',turns}
}
