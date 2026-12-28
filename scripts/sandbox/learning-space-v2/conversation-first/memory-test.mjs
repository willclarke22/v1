import assert from 'node:assert/strict';
import {buildProfile,rank65} from './journeys.mjs';
import {automaticA2} from './automatic-a2.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const first={kind:'uncertainty',source:'current',claim:'Reading angles',confidence:'high',quote:'I lose the angle',proposal:'create',alternative:'Tracking height',distinguish:'Compare static and moving wheels'};
function turn(id,quote,proposal,claim=first.claim){
 return {id,input:quote,status:'Complete',at:Number(id),notes:[{...first,quote,proposal,claim,...(proposal==='create'?{}:{target:'1-0',alternative:'',distinguish:''})}]};
}
const rows=[turn('1',first.quote,'create')];
const current=()=>buildProfile(rows).active[0];
assert.equal(current().confidence,'medium');assert(current().investigation);
const ranked=rank65({items:[{id:'1',question:first.quote,answer:'Angle reading'}],active:[current()],text:'Reading angles',required:new Set(),mode:'auto',title:'Reading angles'});assert.equal(ranked.picks.length,0);assert.match(ranked.diagnostics.insights[0].reason,/Competing/);
rows.push(turn('2',first.quote+'!','strengthen'));
assert.equal(current().history.length,1);
rows.push(turn('3','I can read the angle','weaken'));
assert.equal(current().confidence,'low');assert.equal(current().history.at(-1).role,'challenge');
rows.push(turn('4','It is height I cannot follow','revise','Following height'));
assert(!current().investigation);assert.equal(current().history.at(-1).previousClaim,first.claim);
rows.push(turn('5','The vertical axis disappears','strengthen'));
assert.equal(current().history.at(-1).role,'support');
rows.push(turn('6','It makes sense now','retire'));
assert(!current());assert.equal(buildProfile(rows).events.at(-1).role,'retired');
assert(!buildProfile([{...rows[0],input:'no'}]).active.length);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'a1-75-'));
try{
 let id='trigger',time=1000000,packet,calls=0;
 const api=automaticA2({dir,latest:()=>id,available:()=>true,now:()=>time,payload:(model,messages)=>({model,messages}),estimate:()=>.01,run:async b=>{
  packet=JSON.parse(b.messages[1].content);calls++;
  return {text:JSON.stringify({decision:'ask',turnId:packet.turns[0].id,question:calls===1?'Where does the point go?':'Which view helps?',uncertainty:'Tracking rotations',reason:'Angle test',medium:'words',experience:''}),metrics:{usd:.001}};
 }});
 const source={id:'saved',input:first.quote,topic:'wheel',phase:'saved',memory:{mode:'auto'}};
 const send=async t=>api.consider({...source,id,input:'EXCLUDED',topic:'other',autoA2:true,answer:{metrics:{usd:.01}},film:{metrics:{usd:.01}}},{status:'Skipped'},[t],undefined,()=>rows[0]);
 await send(source);assert.equal(packet.contrast.alternative,first.alternative);assert(!JSON.stringify(packet).includes('EXCLUDED'));
 api.respond({...api.card(),action:'answer',answer:'I can see the point'});
 time+=100000;id='next';await send({...source,id:'saved2'});
 assert(!packet.contrast);assert(!api.card());assert.equal(api.summary()[0].state,'duplicate');assert.equal(calls,2);
 console.log('PASS alternatives, independent quotes, challenges, revisions, retirement, A2 targeting and novelty');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
