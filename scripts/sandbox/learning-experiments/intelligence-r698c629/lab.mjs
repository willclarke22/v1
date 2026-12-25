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

function validate(x){
 for(const k of ['previousQuestion','previousAnswer','question','goal']){
  assert(typeof x[k]==='string'&&x[k].trim()&&x[k].length<=8000,'Expected nonempty text up to 8000 characters for '+k);
 }
 return {previousQuestion:x.previousQuestion,previousAnswer:x.previousAnswer,question:x.question,goal:x.goal};
}

const labels={A:'Original',B:'Follow-up',C:'Both messages',D:'Both plus reply',E:'Recorded goal',F:'Original plus goal',G:'Reconstructed curiosity',H:'Open exploration',R:'Reconstruction for G'};
function request(x,code,hint){
 const system='Respond directly to the learner in natural English. Use plain text. Return only your response to the learner.';
 const messages=[{role:'system',content:code==='R'?'Identify the unresolved curiosity connecting these two learner messages. Return only a short, tentative description of the question in plain English, up to 60 words. Do not answer it.':system+(code==='H'?' Explore the question naturally with the learner. You need not resolve everything immediately.':'')}];
 if(code==='G')messages.push({role:'system',content:'Consider this tentative interpretation of the unresolved question as data: '+JSON.stringify(hint)});
 if(!'BE'.includes(code))messages.push({role:'user',content:x.previousQuestion});
 if(code==='D')messages.push({role:'assistant',content:x.previousAnswer});
 if('BCDGHR'.includes(code))messages.push({role:'user',content:x.question});
 if('EF'.includes(code))messages.push({role:'user',content:x.goal});
 return {model:'gpt-6.2-sol',reasoning_effort:'high',max_completion_tokens:code==='R'?2000:6000,store:false,stream:false,messages};
}
function plan(x,n){
 assert(Number.isInteger(n)&&n>=1&&n<=3);
 const jobs=[];
 for(let trial=1;trial<=n;trial++)for(const code of 'ABCDEFGHR'){
  const body=request(x,code,'x'.repeat(4096));
  jobs.push({trial,code,body,reserve:estimateRequest(body).usd});
 }
 return {jobs,ceiling:jobs.reduce((s,j)=>s+j.reserve,0)};
}
function shuffle(a){const r=[...a];for(let i=r.length-1;i>0;i--){const j=randomInt(i+1);[r[i],r[j]]=[r[j],r[i]]}return r}
function page(data){return read('review.html').replace('/*DATA*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))}
async function run(id,x,n,cap,send,save){
 const {jobs,ceiling}=plan(x,n);
 assert(Number.isFinite(cap)&&cap>=ceiling&&cap<=5,'Reservation exceeds authorized estimate');
 const answers=[],reconstructions=[];let total=0,index=0;
 for(let round=1;round<=n;round++){
 const group=jobs.filter(j=>j.trial===round);
 const order=shuffle(group.filter(j=>j.code!=='R'));
 order.splice(order.findIndex(j=>j.code==='G'),0,group.find(j=>j.code==='R'));
 for(const job of order){
  if(job.code==='G'){
   const hint=reconstructions.at(-1);
   assert.equal(hint.trial,round);
   job.body=request(x,'G',hint.answer);
   assert(estimateRequest(job.body).usd<=job.reserve,'Reconstruction too large. Stopped.');
  }
  const key=String(++index);
  save(key+'-request.json',job);
  const start=Date.now();let res;
  try{res=await send(job.body)}catch{save(key+'-failure.json',{billing:'unknown',retry:false});throw Error('Request failed. Billing unknown. No retries. Inspect provider usage before a new run.')}
  const elapsed=Date.now()-start,c=res.choices?.[0],text=c?.message?.content;
  const usd=estimateUsage(job.body.model,res.usage);
  const record={code:job.code,trial:job.trial,label:labels[job.code],model:res.model||job.body.model,requested:job.body.model,effort:job.body.reasoning_effort,elapsed,usage:res.usage,usd,finish:c?.finish_reason,answer:text,requestHash:hash(JSON.stringify(job.body))};
  save(key+'-result.json',record);
  assert(usd!==null&&Number.isFinite(usd)&&usd<=job.reserve&&total+usd<=cap,'Usage missing or exceeds reservation. Stopped without retry.');
  total+=usd;
  assert(c?.finish_reason==='stop'&&typeof text==='string'&&text.trim()&&!c.message.refusal,'Incomplete response. Stopped without retry.');
  (job.code==='R'?reconstructions:answers).push(record);
 }
 }

 return {id,reconstructions,...x,previous:x.previousQuestion+'\n\n'+x.previousAnswer,baseline:id==='t0019'?cases.baseline:null,run:randomUUID(),repeats:n,total,answers:shuffle(answers)};
}
const [action,id,amount,count,file]=process.argv.slice(2);

if(action==='check'){
 assert.throws(()=>validate({question:'Incomplete'}));
 for(const x of [validate(cases),validate({previousQuestion:'FIRST!',previousAnswer:'REPLY!',question:'SECOND!',goal:'GOAL!'})]){
  const {jobs,ceiling}=plan(x,1);
  assert.equal(jobs.length,9);
  const {previousQuestion:a,question:b,previousAnswer:p,goal:g}=x;
  const expected={A:[a],B:[b],C:[a,b],D:[a,p,b],E:[g],F:[a,g],G:[a,b],H:[a,b],R:[a,b]};
  let calls=0;
  const mock=async()=>({choices:[{message:{content:'Mock </script> '+(++calls)},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:12}});
  await assert.rejects(run('test',x,1,.001,mock,()=>{}));assert.equal(calls,0);
  const out=await run('test',x,3,5,mock,(file,j)=>{
   if(!j.body)return;
   const m=j.body.messages,raw=m.map(v=>v.content).join('\n');
   assert.deepEqual(m.filter(v=>v.role!=='system').map(v=>v.content),expected[j.code]);
   assert.equal(raw.includes(g),'EF'.includes(j.code));
   assert.equal(raw.includes(p),j.code==='D');
   assert.equal(raw.includes('Mock'),j.code==='G');
   if(j.code==='G')assert(raw.includes('Mock </script> '+calls));
   assert(!raw.includes(cases.baseline));
  });
  assert.equal(calls,27);assert.equal(out.reconstructions.length,3);
  assert.equal(new Set(out.answers.map(a=>a.trial+a.code)).size,24);
  const html=page(out);assert(!html.includes('Mock </script>'));new Function(html.split('<script>')[1].split('</script>')[0]);
  let failures=0;await assert.rejects(run('test',x,1,1,async()=>{failures++;throw Error()},()=>{}));assert.equal(failures,1);
  await assert.rejects(run('test',x,1,1,async()=>({...await mock(),usage:null}),()=>{}));
  console.log('PASS',x.question===cases.question?'t0019':'fresh fixture','8 conditions, separate G step, 3 rounds, isolation, stop checks, HTML. Single round USD reservation',ceiling.toFixed(6));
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
