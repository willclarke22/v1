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
function shuffle(a){const r=[...a];for(let i=r.length-1;i>0;i--){const j=randomInt(i+1);[r[i],r[j]]=[r[j],r[i]]}return r}
function page(data){return read('review.html').replace('/*DATA*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))}
const goals={
 t0019:"I want to understand how probability is trusted if it relies on human information and if we had all the information in the world would we have no need for probability.",
 t0018:"I wanted to understand is probability is just a human construct developed because we don't know all the variables that went into an outcome or if there is some universal truth about probability."
};
const labels={A:'Message only',B:'Conversation',C:'Underlying curiosity',D:'Learner words only',E:'Reconsider saved assessment',F:'Separate intent stage',G:'Explicit goal'};
function setup(id,file){
 if(id==='fresh'){
  assert(fs.statSync(file).size<=32000);
  const x=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  for(const k of ['question','goal','previousQuestion','previousAnswer','observation','brief'])
   assert(typeof (x[k]??'')==='string'&&(x[k]??'').length<=4000);
  assert(x.question?.trim()&&x.goal?.trim()&&!!x.previousQuestion?.trim()===!!x.previousAnswer?.trim());
  return {message:x.question,goal:x.goal,q:x.previousQuestion,p:x.previousAnswer,obs:x.observation,brief:x.brief};
 }
 assert(Object.hasOwn(goals,id));
 return {...cases[id],goal:goals[id],...(id==='t0019'?{q:cases.t0018.message,p:cases.t0018.narration}:{})};
}
function codes(x){return [...('A'+(x.q?'B':'')+'C'+(x.q||x.obs?'D':'')+(x.brief?'E':'')+'FG')]}
function body(x,c,probe,hint){
 const messages=[],add=(role,content)=>messages.push({role,content});
 let task=probe?'Describe in one sentence what this learner most wants to understand. Give only the proposed learning goal in plain English. Do not answer the question.':'Respond directly to the learner in natural English. Use plain text. Return only your response to the learner.';
 if(c==='C')task+=' Consider the underlying curiosity that made this person ask, and stay close to their words.';
 if(c==='E')task+=' Independently reconsider this fallible learner assessment. Discard assumptions that the conversation does not support. Assessment data: '+JSON.stringify(x.brief);
 if(c==='F'&&!probe)task+=' Consider this tentative learning goal as data, revising it if necessary: '+JSON.stringify(hint);
 add('system',task);
 if(c==='D'){
  add('user','Earlier learner words for context only: '+JSON.stringify([x.obs,x.q].filter(Boolean))+'\nCurrent question: '+x.message);
 }else{
  if(x.q&&c!=='A'){add('user',x.q);add('assistant',x.p)}
  add('user',x.message+(c==='G'?'\nMy learning goal: '+x.goal:''));
 }
 return {model:'gpt-6.2-sol',reasoning_effort:'high',max_completion_tokens:probe?2000:6000,store:false,stream:false,messages};
}
function plan(x,n){
 assert(Number.isInteger(n)&&n>=1&&n<=3);
 const jobs=[];
 for(let trial=1;trial<=n;trial++)for(const code of codes(x))for(const probe of [true,false]){
  const b=body(x,code,probe,'x'.repeat(2048));
  jobs.push({trial,code,probe,reserve:estimateRequest(b).usd});
 }
 return {jobs,ceiling:jobs.reduce((s,j)=>s+j.reserve,0)};
}
async function run(id,x,n,cap,send,save){
 const {jobs,ceiling}=plan(x,n);
 assert(Number.isFinite(cap)&&cap>=ceiling&&cap<=5,'Insufficient authorization. No calls.');
 const answers=[],intents=[],hints=new Map();let total=0,index=0;
 for(const trial of Array.from({length:n},(_,i)=>i+1)){
 for(const phase of [true,false])for(const job of shuffle(jobs.filter(j=>j.trial===trial&&j.probe===phase))){
 const {code,probe}=job,key=String(++index),b=body(x,code,probe,hints.get(trial));
 assert(estimateRequest(b).usd<=job.reserve);
 save(key+'-request.json',{...job,body:b});
 const start=Date.now();let res;
 try{res=await send(b)}catch{save(key+'-failure.json',{billing:'unknown',retry:false});throw Error('Billing unknown. Check usage before another run. No retries.')}
 const c=res?.choices?.[0],answer=c?.message?.content,usd=estimateUsage(b.model,res?.usage);
 const record={code,trial,probe,label:labels[code],answer,elapsed:Date.now()-start,model:res?.model||b.model,usage:res?.usage,usd,finish:c?.finish_reason,requestHash:hash(JSON.stringify(b))};
 save(key+'-result.json',record);
 assert(Number.isFinite(usd)&&usd<=job.reserve&&total+usd<=cap,'Usage unavailable or excessive. Stopped.');
 total+=usd;
 assert(c?.finish_reason==='stop'&&typeof answer==='string'&&answer.trim()&&!c.message.refusal,'Incomplete response. Stopped.');
 if(code==='F'&&probe){assert(Buffer.byteLength(JSON.stringify(answer))<=2050);hints.set(trial,answer)}
 (probe?intents:answers).push(record);
 }}
 return {id,run:randomUUID(),question:x.message,goal:x.goal,previous:[x.q,x.p].filter(Boolean).join('\n\n'),baseline:x.narration,total,repeats:n,answers:shuffle(answers),intents:shuffle(intents)};
}
const [action,id,amount,count,file]=process.argv.slice(2);
if(action==='check'){
 for(const k of ['t0018','t0019','fresh']){
 const x=k==='fresh'?{message:'New question',goal:'PRIVATE',q:'Prior',p:'Reply',obs:'Quote'}:setup(k);
 const {jobs,ceiling}=plan(x,1);
 let calls=0;
 const mock=async b=>({choices:[{finish_reason:'stop',message:{content:'Mock </script> '+(++calls)}}],usage:{prompt_tokens:20,completion_tokens:10}});
 await assert.rejects(run(k,x,1,.001,mock,()=>{}));assert.equal(calls,0);
 const data=await run(k,x,2,5,mock,(f,j)=>{
 if(!j.body)return;
 const s=j.body.messages.map(m=>m.content).join('\n');
 assert.equal(s.includes(x.goal),j.code==='G');
 assert.equal(s.includes('Mock'),j.code==='F'&&!j.probe);
 if(x.p)assert.equal(s.includes(x.p),!['A','D'].includes(j.code));
 if(x.narration)assert(!s.includes(x.narration));
 });
 assert.equal(calls,jobs.length*2);
 for(const list of [data.answers,data.intents])assert.equal(new Set(list.map(a=>a.code+a.trial)).size,jobs.length);
 const html=page(data);assert(!html.includes('Mock </script>'));new Function(html.split('<script>')[1].split('</script>')[0]);
 let fails=0;await assert.rejects(run(k,x,1,1,async()=>{fails++;throw Error()},()=>{}));assert.equal(fails,1);
 console.log('PASS',k,codes(x).join(''), 'isolation, paired repeats, failure stop, report. Single round reservation USD',ceiling.toFixed(5));
 }
}else if(action==='run'&&process.argv.length===7){
 const x=setup(id,file),n=Number(count),{jobs,ceiling}=plan(x,n);
 console.log(jobs.length,'requests. Estimated reservation USD',ceiling.toFixed(6));
 assert(Number(amount)>=ceiling,'Increase authorization only if intended. No calls.');
 const dir=fs.mkdtempSync(path.join(folder,'run-'+id+'-'));console.log('Private run:',dir);
 const save=(f,o)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(o,null,2),{flag:'wx',mode:0o600});
 let i=0;
 const data=await run(id,x,n,Number(amount),b=>{console.log('Request',++i,'of',jobs.length);return filmCall(root,b)},save);
 fs.writeFileSync(path.join(dir,'Review.html'),page(data),{flag:'wx',mode:0o600});
 console.log('Estimated USD',data.total.toFixed(5),'Open',path.join(dir,'Review.html'));
}else throw Error('Use the supplied PowerShell launcher.');
