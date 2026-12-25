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

const methods=['Minimal','Conversational','Mental model','Discovery'];
const cues=['',' Teach conversationally, as if talking directly with this person.',
 ' Consider how this learner currently thinks the subject works. Help them refine that understanding without assuming more than their words support.',
 ' Help the learner discover the explanation, letting each insight motivate the next.'];
function validate(x){
 for(const k of ['previousQuestion','previousAnswer','question']){
  assert(typeof x[k]==='string'&&x[k].trim()&&x[k].length<=8000,'Expected nonempty text up to 8000 characters for '+k);
 }
 return {previousQuestion:x.previousQuestion,previousAnswer:x.previousAnswer,question:x.question};
}
function plan(x,n){
 assert(Number.isInteger(n)&&n>=1&&n<=3);
 const jobs=[];
 for(let trial=1;trial<=n;trial++)for(let i=0;i<8;i++){
  const code='ABCDEFGH'[i],method=methods[i>>1],history=!!(i%2);
  const messages=[
   {role:'system',content:'Respond directly to the learner in natural English. Use plain text. Return only your response to the learner.'+cues[i>>1]},
   {role:'user',content:x.previousQuestion}];
  if(history)messages.push({role:'assistant',content:x.previousAnswer});
  messages.push({role:'user',content:x.question});
  const body={model:'gpt-6.2-sol',reasoning_effort:'high',max_completion_tokens:6000,store:false,stream:false,messages};
  jobs.push({trial,code,method,history,body,reserve:estimateRequest(body).usd});
 }
 return {jobs,ceiling:jobs.reduce((s,x)=>s+x.reserve,0)};
}
function shuffle(a){const r=[...a];for(let i=r.length-1;i>0;i--){const j=randomInt(i+1);[r[i],r[j]]=[r[j],r[i]]}return r}
function page(data){return read('review.html').replace('/*DATA*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))}
async function run(id,x,n,cap,send,save){
 const {jobs,ceiling}=plan(x,n);
 assert(Number.isFinite(cap)&&cap>=ceiling&&cap<=5,'Reservation exceeds authorized estimate');
 const answers=[];let total=0;
 for(let round=1;round<=n;round++)for(const job of shuffle(jobs.filter(j=>j.trial===round))){
  const index=answers.length+1,key=String(index);
  save(key+'-request.json',job);
  const start=Date.now();let res;
  try{res=await send(job.body)}catch{save(key+'-failure.json',{billing:'unknown',retry:false});throw Error('Request failed. Billing unknown. No retries. Inspect provider usage before a new run.')}
  const elapsed=Date.now()-start,c=res.choices?.[0],text=c?.message?.content;
  const usd=estimateUsage(job.body.model,res.usage);
  const record={code:job.code,trial:job.trial,method:job.method,history:job.history,label:job.method+(job.history?" + reply":" • learner only"),model:res.model||job.body.model,requested:job.body.model,effort:job.body.reasoning_effort,elapsed,usage:res.usage,usd,finish:c?.finish_reason,answer:text,requestHash:hash(JSON.stringify(job.body))};
  save(key+'-result.json',record);
  assert(usd!==null&&Number.isFinite(usd)&&usd<=job.reserve&&total+usd<=cap,'Usage missing or exceeds reservation. Stopped without retry.');
  total+=usd;
  assert(c?.finish_reason==='stop'&&typeof text==='string'&&text.trim()&&!c.message.refusal,'Incomplete response. Stopped without retry.');
  answers.push(record);
 }

 return {id,...x,previous:x.previousQuestion+'\n\n'+x.previousAnswer,baseline:id==='t0019'?cases.baseline:null,run:randomUUID(),repeats:n,total,answers:shuffle(answers)};
}
const [action,id,amount,count,file]=process.argv.slice(2);
if(action==='check'){
 assert.throws(()=>validate({question:'Incomplete'}));
 for(const x of [validate(cases),validate({previousQuestion:'First',previousAnswer:'Earlier reply',question:'Follow up',goal:'PRIVATE'})]){
  const {jobs,ceiling}=plan(x,1);
  assert.equal(jobs.length,8);
  assert.equal(new Set(jobs.map(j=>j.body.messages[0].content)).size,4);
  for(let i=0;i<8;i+=2){
   const left=jobs[i].body,right=structuredClone(jobs[i+1].body);
   assert.deepEqual(right.messages.splice(2,1),[{role:'assistant',content:x.previousAnswer}]);
   assert.deepEqual(left,right);
   assert.deepEqual(left.messages.slice(1).map(m=>m.content),[x.previousQuestion,x.question]);
   assert(!JSON.stringify(left).includes(x.previousAnswer)&&!JSON.stringify(left).includes(cases.baseline)&&!JSON.stringify(left).includes('PRIVATE'));
  }
  let calls=0;
  const mock=async()=>({choices:[{message:{content:'Mock </script> '+(++calls)},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:12}});
  await assert.rejects(run('test',x,1,.001,mock,()=>{}));assert.equal(calls,0);
  const out=await run('test',x,3,5,mock,()=>{});assert.equal(calls,24);
  assert.equal(new Set(out.answers.map(a=>a.trial+a.code)).size,24);
  const html=page(out);assert(!html.includes('Mock </script>'));new Function(html.split('<script>')[1].split('</script>')[0]);
  let failures=0;await assert.rejects(run('test',x,1,1,async()=>{failures++;throw Error()},()=>{}));assert.equal(failures,1);
  await assert.rejects(run('test',x,1,1,async()=>({...await mock(),usage:null}),()=>{}));
  console.log('PASS',x.question===cases.question?'t0019':'fresh fixture','4 matched pairs, 3 rounds, budget, missing usage, failure stop, HTML. One round USD reservation',ceiling.toFixed(6));
 }
}else if(action==='run'&&['t0019','fresh'].includes(id)&&process.argv.length===7){
 if(id==='fresh')assert(fs.lstatSync(file).isFile()&&fs.statSync(file).size<=100000);
 const x=validate(id==='fresh'?JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')):cases);
const n=Number(count),{jobs,ceiling}=plan(x,n);
 console.log(jobs.length,'requests. Estimated reservation USD',ceiling.toFixed(6));
 assert(Number(amount)>=ceiling,'Increase authorization only if intended. No calls.');
 const dir=fs.mkdtempSync(path.join(folder,'run-'+id+'-'));console.log('Private run:',dir);
 const save=(f,o)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(o,null,2),{flag:'wx',mode:0o600});
 let i=0;
 const data=await run(id,x,n,Number(amount),b=>{console.log('Request',++i,'of',jobs.length);return filmCall(root,b)},save);
 fs.writeFileSync(path.join(dir,'Review.html'),page(data),{flag:'wx',mode:0o600});
 console.log('Estimated USD',data.total.toFixed(5),'Open',path.join(dir,'Review.html'));
}else throw Error('Use the supplied PowerShell launcher.');
