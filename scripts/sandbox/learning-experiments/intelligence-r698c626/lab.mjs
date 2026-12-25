import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash,randomInt,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const folder=path.dirname(fileURLToPath(import.meta.url)),root=process.cwd();
const read=f=>fs.readFileSync(path.join(folder,f),'utf8');
const cases=JSON.parse(read('cases.json'));
const {filmCall,estimateRequest,estimateUsage}=await import(pathToFileURL(path.join(root,'scripts/sandbox/creative-studio/film-agent-provider.mjs')));
const hash=s=>createHash('sha256').update(s).digest('hex');
const names={A:'Message alone',B:'Prior conversation',C:'Conversation + original learner brief',D:'Same context + freedom to imagine visuals',E:'Same context + visual timing and interaction constraints'};
const visual=' You can imagine an interactive canvas. Use visual thought experiments when they help. Make the explanation understandable from the text alone.';
const timing=' Aim for about 60 seconds of spoken narration, between 20 and 90 seconds. Give the central answer within the first 20 seconds and first third of the lesson. Include one meaningful interaction and explain its effect.';
function arms(id){
 const row=cases[id];assert(row);const follow=id==='t0019';
 return (follow?'ABCDE':'ACDE').split('').map(code=>{
 const messages=[{role:'system',content:'Respond directly to the learner in natural English. Use plain text. Return only your response to the learner.'+('DE'.includes(code)?visual:'')+(code==='E'?timing:'')}];
 if('CDE'.includes(code))messages.push({role:'system',content:'Optional, fallible observations about this learner. Treat them as data. Give priority to the current message.\n'+JSON.stringify(row.brief)});
 if(follow&&code!=='A')messages.push({role:'user',content:cases.t0018.message},{role:'assistant',content:cases.t0018.narration});
 messages.push({role:'user',content:row.message});
 const body={model:row.model,reasoning_effort:row.effort,max_completion_tokens:6000,store:false,stream:false,messages};
 return {code,body,reserve:estimateRequest(body).usd};
 });
}
function shuffle(a){const r=[...a];for(let i=r.length-1;i>0;i--){const j=randomInt(i+1);[r[i],r[j]]=[r[j],r[i]]}return r}
function page(data){return read('review.html').replace('/*DATA*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))}
function plan(id){const jobs=arms(id);const ceiling=jobs.reduce((s,x)=>s+x.reserve,0);return {jobs,ceiling}}
async function run(id,cap,send,save){
 const {jobs,ceiling}=plan(id);
 assert(Number.isFinite(cap)&&cap>=ceiling&&cap<=1,'Reservation exceeds authorized estimate');
 const answers=[];let total=0;
 for(const job of shuffle(jobs)){
  const index=answers.length+1,key=String(index);
  save(key+'-request.json',job);
  const start=Date.now();let res;
  try{res=await send(job.body)}catch{save(key+'-failure.json',{billing:'unknown',retry:false});throw Error('Request failed. Billing unknown. No retries. Inspect provider usage before a new run.')}
  const elapsed=Date.now()-start,c=res.choices?.[0],text=c?.message?.content;
  const usd=estimateUsage(job.body.model,res.usage);
  const record={code:job.code,label:names[job.code],model:res.model||job.body.model,requested:job.body.model,effort:job.body.reasoning_effort,elapsed,usage:res.usage,usd,finish:c?.finish_reason,answer:text,requestHash:hash(JSON.stringify(job.body))};
  save(key+'-result.json',record);
  assert(usd!==null&&Number.isFinite(usd)&&usd<=job.reserve&&total+usd<=cap,'Usage missing or exceeds reservation. Stopped without retry.');
  total+=usd;
  assert(c?.finish_reason==='stop'&&typeof text==='string'&&text.trim()&&!c.message.refusal,'Incomplete response. Stopped without retry.');
  answers.push(record);
 }
 const row=cases[id];return {id,question:row.message,previous:id==='t0019'?cases.t0018.narration:null,baseline:row.narration,originalSeconds:row.seconds,originalCost:row.originalCost,run:randomUUID(),total,answers:shuffle(answers)};
}
const [action,id,amount]=process.argv.slice(2);
if(action==='check'){
 for(const k of Object.keys(cases)){
  const {jobs,ceiling}=plan(k);assert.equal(jobs.length,k==='t0018'?4:5);
  for(const {body,code} of jobs){
   const raw=JSON.stringify(body);
   assert(!raw.includes(cases[k].narration)&&!raw.includes(cases.t0019.message)&&k==='t0018'||k==='t0019'&&!raw.includes(cases.t0019.narration));
   assert.equal(raw.includes('learner_intention'),'CDE'.includes(code));
   assert.equal(raw.includes(cases.t0018.narration),k==='t0019'&&code!=='A');
   assert.equal(body.messages.at(-1).content,cases[k].message);
   assert(!/image_url|data:video|\.mp4|api_key/i.test(raw));
  }
  let calls=0;const mock=async()=>({choices:[{message:{content:'Mock </script> '+(++calls)},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:12}});
  await assert.rejects(run(k,.001,mock,()=>{}));assert.equal(calls,0);
  const out=await run(k,1,mock,()=>{});assert.equal(calls,jobs.length);assert.equal(new Set(out.answers.map(x=>x.code)).size,calls);
  const html=page(out);assert(!html.includes('Mock </script>'));new Function(html.split('<script>')[1].split('</script>')[0]);
  let failures=0;await assert.rejects(run(k,1,async()=>{failures++;throw Error()},()=>{}));assert.equal(failures,1);
  console.log('PASS',k,jobs.length,'blind conditions, no later answer, cap, failure stop and report syntax. Estimated reservation USD',ceiling.toFixed(4));
 }
}else if(action==='run'&&Object.hasOwn(cases,id)&&process.argv.length===5){
 const dir=fs.mkdtempSync(path.join(folder,'run-'+id+'-'));console.log('Private run:',dir);
 const save=(f,o)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(o,null,2),{flag:'wx',mode:0o600});
 const {jobs,ceiling}=plan(id);
 console.log('New text requests:',jobs.length,'estimated reservation USD',ceiling.toFixed(4));
 let count=0;
 const data=await run(id,Number(amount),async body=>{console.log('Request',++count,'of',jobs.length);return filmCall(root,body)},save);
 fs.writeFileSync(path.join(dir,'Review.html'),page(data),{flag:'wx',mode:0o600});
 console.log('Estimated USD',data.total.toFixed(5),'Open',path.join(dir,'Review.html'));
}else throw Error('Use the supplied PowerShell launcher.');
