import {investigator} from './investigation.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'a2-'));
try{
 let turn='a',locked=false,calls=0;
 const manager={timeline:id=>[{id:turn,question:id+' magnet'}],profile:()=>({active:[{last:turn,history:[{quote:'magnet'}],claim:'tentative'}]}),status:()=>({})};
 let q={question:'What changes if current reverses?',reason:'Test direction',uncertainty:'direction vs magnitude',turnId:turn};
 const config={dir,manager,payload:(model,messages)=>({model,messages}),estimate:()=>.01,locked:()=>locked,run:async()=>{calls++;return {text:JSON.stringify(q),metrics:{usd:.001,ms:40}}}};
 const go=investigator(config),x={topic:'focus',related:'other'},preview=()=>go({...x,action:'preview'}),ask=fingerprint=>go({...x,action:'ask',fingerprint});
 const p=await preview();assert.equal(p.evidence.focus.notes.length,1);assert.equal(p.evidence.related.topic,'other');assert.equal(calls,0);
 locked=true;await assert.rejects(preview);locked=false;await assert.rejects(ask('stale'));
 const pending=ask(p.fingerprint);await assert.rejects(ask(p.fingerprint));
 locked=false;const r=(await pending).rows[0];assert.equal(r.state,'open');assert.equal(calls,1);
 const change=(action,state)=>go({...x,id:r.id,action,state,answer:'Field reverses'});
 await change('later','open');await change('resume','later');await change('answer','open');
 await assert.rejects(change('skip','open'));await assert.rejects(preview);
 assert.equal((await investigator(config)({...x,action:'list'})).rows[0].answer,'Field reverses');
 assert.equal((await go({topic:'other',action:'list'})).rows.length,0);
 turn='b';q.turnId=turn;assert.equal((await ask((await preview()).fingerprint)).rows[0].state,'failed');
 q.turnId='fabricated';q.question='Why now?';assert.equal((await ask((await preview()).fingerprint)).rows[0].state,'failed');
 q.question='';assert.equal((await ask((await preview()).fingerprint)).rows[0].state,'abstained');
 turn='c';q.turnId=turn;q.question='What happens next?';const next=(await ask((await preview()).fingerprint)).rows[0];
 await go({...x,id:next.id,state:'open',action:'skip'});await assert.rejects(preview);
 await assert.rejects(investigator({...config,estimate:()=>1})({...x,action:'preview'}));
 console.log('PASS A2 preview, evidence, scope, locks, request replay, persistence, answer, defer, skip, duplicate, invented ID, abstention, budget');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
