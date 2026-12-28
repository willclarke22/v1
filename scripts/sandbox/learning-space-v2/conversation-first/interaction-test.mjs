import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {activityFor,responseFor} from './interaction.mjs';
import {automaticA2} from './automatic-a2.mjs';
for(const [medium,experience] of [['words',''],['choice','A|a'],['choice','<b>|B'],['scale','A|B|C'],['order','a|b'],['choice','A|']])assert.equal(activityFor(medium,experience),null);
for(const [medium,experience,selection,expected] of [['trend','',[4],'Falls then rises'],['choice','A|B',[1],'Selected: B'],['scale','Low|High',[2],'3/5'],['order','A|B|C',[2,0,1],'C → A → B']]){
 const activity=activityFor(medium,experience),row={activity,medium,experience};
 const result=responseFor(row,{selection,answer:'Because'});
 assert(result.answer.includes(expected)&&result.answer.includes('Because'));
 assert.equal(responseFor(row,{answer:'Neither'}).answer,'Neither');
 for(const invalid of [[],[0,0,0],[1.2],[7],['0'],null])assert.throws(()=>responseFor(row,{selection:invalid}));
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'a2-77-'));
try{
 let calls=0;
 const config={dir,latest:()=> 'new',available:()=>true,payload:(model,messages)=>({model,messages}),estimate:()=>.01,run:async b=>{
  calls++;assert(!JSON.stringify(b).includes('PRIVATE'));assert(b.response_format.json_schema.schema.properties.medium.enum.includes('order'));
  return {metrics:{usd:.001},text:JSON.stringify({decision:'ask',question:'How would you order these stages of a cycle?',turnId:'old',reason:'Sequence',uncertainty:'Sequence of events',medium:'order',experience:'Cooling|Heating|Boiling'})};
 }};
 const old={phase:'saved',id:'old',topic:'steam',input:'I was looking at a kettle',memory:{mode:'auto'}};
 const api=automaticA2(config);
 await api.consider({...old,id:'new',topic:'other',input:'PRIVATE',autoA2:true,answer:{metrics:{usd:.01}},film:{metrics:{usd:.01}}},{status:'Skipped'},[old]);
 const card=api.card();assert.equal(card.activity.kind,'order');
 assert.throws(()=>api.respond({...card,action:'answer',selection:[0]}));
 api.respond({...card,action:'later'});
 const resumed=automaticA2(config);resumed.respond({...resumed.card(),action:'resume'});
 assert.throws(()=>resumed.respond({...card,action:'answer',selection:[1,2,0]}));
 resumed.respond({...resumed.card(),action:'answer',selection:[1,2,0],answer:'My guess'});
 const saved=automaticA2(config).discoveryFor('steam',id=>id==='old');
 assert.deepEqual(saved.interaction.selection,[1,2,0]);assert(saved.answer.includes('Heating → Boiling → Cooling'));
 assert.equal(calls,1);assert(!resumed.card());
 console.log('PASS interactive formats, fallback, invalid picks, later, restart, stale replies, scoped evidence and one call');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
