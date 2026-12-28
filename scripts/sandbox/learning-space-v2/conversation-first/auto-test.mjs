import {automaticA2} from './automatic-a2.mjs';
import {journeys} from './journeys.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'63572-'));
try{
 let time=1e6,id='x',calls=0,decision='ask',estimate=.01,hold,ready=true,data;
 const config={dir,payload:(model,messages)=>({model,messages}),estimate:()=>estimate,available:()=>ready,latest:()=>id,now:()=>time,
 run:async b=>{
  calls++;data=JSON.parse(b.messages[1].content);const turnId=data.turns[0].id;
  if(hold)await new Promise(ok=>hold=ok);
  return {text:JSON.stringify({decision,turnId,question:'What changes when you reverse the current?',reason:'Direction',uncertainty:'Direction vs magnitude',medium:'visual',experience:'Move magnet'}),metrics:{usd:.002,ms:20}};
 }};
 const a={notes:[{quote:'magnet',claim:'test'}],status:'Complete',metrics:{usd:.01}};
 const record=()=>({autoA2:true,id,topic:'t',title:'magnet',phase:'saved',input:'magnet direction',memory:{mode:'auto'},answer:{text:'answer',metrics:{usd:.02}},film:{metrics:{usd:.1}}});
 const related={...record(),id:'prior',topic:'other'};const past=()=>({...related,id:'past-'+id});
 let api=automaticA2(config);
 await api.consider(record(),a,[record(),{...related,memory:{mode:'off'}},{...record(),id:'sameSphere'}]);
 assert.equal(calls,0);
 const rotation=automaticA2({...config,dir:path.join(dir,'rotation')});
 decision='silent';
 const pool=[{...related,at:1},{...related,id:'next',topic:'second',at:2}];
 await rotation.consider(record(),a,pool);
 assert.equal(data.turns[0].id,'prior');
 id='next-trigger';await rotation.consider(record(),a,pool);
 assert.equal(data.turns[0].id,'next');
 id='third-trigger';await rotation.consider(record(),a,pool);
 assert.equal(calls,2);calls=0;decision='ask';id='x';
 console.log('PASS no eligible history, memory off, sphere isolation, rotation and exhaustion');
 const turn=(x={})=>api.consider({...record(),...x},a,[related,past()],undefined,t=>t.id==='prior'?a:null);
 await turn({autoA2:false});await turn({memory:{mode:'off'}});await turn({phase:'clarify'});await turn({input:'thanks'});ready=false;await turn();ready=true;assert.equal(calls,0);
 await turn();assert.equal(data.turns.length,2);assert.equal(data.tentativeA1.length,1);assert.equal(calls,1);
 await turn();assert.equal(calls,1);
 const first=api.card();assert(first);api.respond({...first,action:'later'});
 assert.throws(()=>api.respond({...first,action:'skip'}));
 api=automaticA2(config);assert.equal(api.card().state,'later');
 api.respond({...api.card(),action:'resume'});api.respond({...api.card(),action:'answer',answer:'reversal'});
 assert.equal(api.card(),null);assert.equal(api.summary()[0].answer,'reversal');
 id='b';await turn();assert.equal(calls,1);time+=100000;await turn();assert.equal(api.summary()[0].state,'duplicate');assert.equal(data.prior[0].answer,'reversal');
 id='c';decision='silent';await turn();assert.equal(api.summary()[0].state,'silent');assert.equal(api.card(),null);
 id='d';estimate=.06;await turn();assert.equal(calls,3);
 id='e';estimate=.01;hold=true;const p=turn();assert(api.running);id='f';hold();await p;assert.equal(api.summary()[0].state,'superseded');
 console.log('PASS approval, memory off, lock, evidence, responses, restart, deduplication, cooldown, silence, cap and stale result');
 time+=4000000;hold=false;decision='defer';id='g';await turn();assert.equal(api.summary()[0].state,'defer');
 const bounded=automaticA2({...config,dir:path.join(dir,'bounded'),estimate:()=>.049,run:async()=>({text:JSON.stringify({decision:'silent',reason:'enough',question:'',uncertainty:'',turnId:id,medium:'',experience:''}),metrics:{usd:.049}})});
 for(let k=0;k<5;k++){id='budget'+k;await bounded.consider(record(),a,[past()])}
 assert.equal(bounded.summary().filter(x=>x.state==='silent').length,4);
 assert.equal(bounded.summary()[0].state,'deferred');
 const skip=automaticA2({...config,dir:path.join(dir,'skip')});decision='ask';id='skip';await skip.consider(record(),a,[past()]);
 skip.respond({...skip.card(),action:'skip'});assert.equal(skip.card(),null);assert.equal(skip.summary()[0].state,'skipped');
 const fail=automaticA2({...config,dir:path.join(dir,'fail'),run:async()=>{throw Error('offline')}});id='error';
 await fail.consider(record(),a,[past()]);await fail.consider(record(),a,[past()]);assert.equal(fail.summary().length,1);assert.equal(fail.summary()[0].state,'failed');
 console.log('PASS hourly estimate ceiling, defer, skip, provider failure and no retry');
 let release,started=0;
 const j=journeys({dir,voices:{off:'Off'},master:{master:'ref'},coreHash:'test',pending:()=>false,turns:new Map(),audio:new Map(),act:async k=>k==='talk'?{id:randomUUID(),kind:'answer',text:'ok',metrics:{usd:.01}}:{source:'test',metrics:{usd:.01}},
 observeA1:async()=>a,afterA1:async(r,notes)=>{started++;assert.equal(notes.status,'Complete');if(started===1)await new Promise(ok=>release=ok)}});
 async function submit(autoA2){
 const x={mode:'auto',autoA2,observe:true,id:randomUUID(),text:'An actual question',format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true};
 x.fingerprint=j.preview(x).fingerprint;j.start(x);
 for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.equal(j.status().latest.phase,'saved');
 }
 await submit(true);assert.equal(started,1);await submit(false);assert.equal(started,1);release();
 console.log('PASS post-A1 hook, second turn during pending A2, no hook on older client');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
