import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {journeys} from './journeys.mjs';
import {teacherPlan,makePlan,visualRequest,refersToScene,priorFor,sceneNote} from './visual-continuity.mjs';
import {visualIndex,compact} from './visual-memory.mjs';
const source='// MW_SCENE: A violet wheel at left, gold radius.\nctx.fillStyle="#4389fa"; /* PRIVATE_CODE */';
const prior={id:'a',phase:'saved',topic:'math',memory:{mode:'auto'},environment:'hd-2d',format:'canvas',film:{source,lines:['The wheel turns.','Measure its radius.']}};
const row={...prior,input:'What if we double the radius?',answer:{visualMode:'modify',visualDirection:'Double the radius'}};
assert(refersToScene(row.input,prior.film));assert(!refersToScene('What about DNA?',prior.film));assert(!refersToScene('Double the price',prior.film));
const jpeg='data:image/jpeg;base64,/9j/2Q==';
const ref={...compact({...visualIndex(prior),shots:[],last:null}),shots:[{i:0,t:1,jpeg}]};
const match=priorFor(row,prior,ref);
assert.equal(match.summary.scene,sceneNote(source));
for(const r of [{topic:'elsewhere'},{memory:{mode:'off'}},{format:'three'},{environment:'impasto'},{input:'Start from scratch'}])assert(!priorFor({...row,...r},prior,ref).summary);
assert(!priorFor(row,prior,{...ref,version:'old'}).summary);
assert(!priorFor(row,prior,{...ref,status:'Playback error'}).summary);
const teacher={messages:[{role:'system',content:'teach'},{role:'user',content:row.input}],response_format:{json_schema:{schema:{properties:{discoveryUse:{type:'string'}},required:['discoveryUse']}}}};
const reply=teacherPlan(teacher,match.summary);
assert.deepEqual(reply.response_format.json_schema.schema.required,['discoveryUse','visualMode','visualDirection']);
assert.equal(reply.messages.at(-1).content,row.input);assert(!JSON.stringify(reply).includes('PRIVATE_CODE'));
const canvas={messages:[{role:'system',content:'artist'},{role:'user',content:[{type:'text',text:'{"lines":["New"]}'},...Array(4).fill({type:'image_url',image_url:{url:'style'}})]}]};
const native={messages:[canvas.messages[0],{role:'user',content:'{"lines":["New"]}'}]};
const estimate=b=>b.messages[1].content.length===6?.42:JSON.stringify(b).includes('priorScene')?.38:.35;
const plan=makePlan(row,prior,ref,match,true);
assert.equal(plan.mode,'modify');
const full=visualRequest(canvas,plan,estimate,.5);
assert.equal(full.request.messages[1].content.length,6);
assert.equal(full.audit.frame.seconds,1);
assert.equal(visualRequest(canvas,plan,estimate,.39).audit.reference,'Text only');
assert.equal(visualRequest(canvas,plan,estimate,.36).audit.mode,'create');
assert(!JSON.stringify(visualRequest(native,plan,estimate,.5)).includes('base64'));
assert(!JSON.stringify(visualRequest(canvas,makePlan(row,prior,ref,match,false),estimate,.5)).includes('base64'));
assert.equal(canvas.messages[1].content.length,5);
assert(!JSON.stringify(visualRequest(canvas,{mode:'create'},estimate,.5)).includes('priorScene'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-92-'));
try{
 const requests=[];
 const opts={dir,pending:()=>false,master:{master:'ref'},voices:{off:'Off'},turns:new Map(),audio:new Map(),act:async(k,x)=>{
  if(k==='talk'){
   const b=teacherPlan(teacher,x.sceneSummary);x.capture('teacher',b);requests.push(b);
   return {id:randomUUID(),kind:'answer',text:'Wheel',visualMode:'continue',metrics:{usd:.01}};
  }
  const p=x.plan?visualRequest(canvas,x.plan,estimate,.5):{request:canvas};
  if(p.audit)x.recordPlan(p.audit);x.capture('visual',p.request);requests.push(p.request);
  return {...prior.film,metrics:{usd:.01}};
 }};
 let j=journeys(opts);
 async function send(topic='',mode='auto',text='Continue this scene'){
  const x={id:randomUUID(),topic,mode,text,format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true};
  x.fingerprint=(await j.review(x)).fingerprint;j.start(x);await new Promise(setImmediate);
  const r=j.report(x.id).submission;assert.equal(r.phase,'saved');return r;
 }
 const first=await send();assert.equal(first.continuity.mode,'create');
 j=journeys(opts);
 const follow=await send(first.topic);assert.equal(follow.continuity.mode,'continue');assert(follow.visualReference.sentToModel);
 assert(JSON.stringify(requests.at(-1)).includes('violet wheel'));
 const fresh=await send(first.topic,'auto','Use a fresh scene');assert.equal(fresh.continuity.mode,'create');
 await send(first.topic,'off');assert.deepEqual(requests.at(-1),canvas);
 assert.equal(requests.length,8);assert(!JSON.stringify(requests).includes('PRIVATE_CODE'));
 console.log('PASS create, continue, modify, opt-in frame, memory off, budget fallback, version, renderer, restart and call count');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
