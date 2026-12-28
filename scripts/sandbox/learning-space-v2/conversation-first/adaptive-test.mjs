import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {activityFor,responseFor} from './interaction.mjs';
import {automaticA2} from './automatic-a2.mjs';
const ball={shape:'circle',color:'gold',points:[40,80,12],end:[220,80,12],label:''};
const pins=['Left','Right'].map((label,i)=>({shape:'pin',label,points:[45+200*i,90],end:[],color:'mint'}));
const cmd=(medium,experience,scene)=>({medium,experience,activity:activityFor(medium,experience,scene)});
const diagram=cmd('diagram','Two circles',[{...ball,end:[]},{...ball,points:ball.end,end:[]}]);
assert(diagram.activity);assert.throws(()=>responseFor(diagram,{selection:[0]}));
assert.equal(responseFor(diagram,{answer:'same'}).answer,'same');
assert.equal(responseFor(cmd('hotspot','Two objects',pins),{selection:[1]}).answer,'Selected part: Right');
const model=cmd('motion','Start|Finish',[ball]);
assert.match(responseFor(model,{selection:[0]}).answer,/0%/);
assert.throws(()=>responseFor(model,{selection:[101]}));
assert.throws(()=>responseFor(model,{selection:[1.2]}));
for(const bad of [{shape:'script'},{color:'url(x)'},{points:[-5,1,2]},{end:[30,4]},{label:'<b>'},{end:[]},{end:[Infinity,50,2]}])assert(!activityFor('motion','A|B',[{...ball,...bad}]));
assert(!activityFor('hotspot','Demo',[pins[0],pins[0]]));
assert(!activityFor('motion','A|B',Array(19).fill(ball)));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-78-'));
try{
 let calls=0,now=1000000,id='first';
 const opts={dir,latest:()=>id,available:()=>true,now:()=>now,payload:(model,messages)=>({model,messages}),estimate:()=>.01,
 run:async b=>{
  calls++;assert(!JSON.stringify(b).includes('PRIVATE'));
  assert(b.response_format.json_schema.schema.required.includes('scene'));
  const turns=JSON.parse(b.messages[1].content).turns;
  const question=['Where should the ball stop?','Which position represents halfway?','At what point would the switch close?'][calls-1];
  return {metrics:{usd:.001},text:JSON.stringify({decision:'ask',turnId:turns[0].id,question,reason:'Explore motion',uncertainty:'Motion '+calls,medium:'motion',experience:'Start|Finish',scene:[ball]})};
 }};
 const api=automaticA2(opts);
 const t={id:'old',topic:'math',phase:'saved',memory:{mode:'auto'},input:'angle'};
 const send=()=>api.consider({...t,id,topic:'new',input:'PRIVATE',autoA2:true,answer:{metrics:{usd:.01}},film:{metrics:{usd:.01}}},{status:'Skipped'},[t,{...t,id:'target',topic:'wheel'},{...t,id:'3',topic:'third'},{...t,id:'4',topic:'fourth'}],undefined,v=>v.id==='target'?{status:'Complete',notes:[{kind:'uncertainty',quote:'angle',claim:'Rotation'}]}:null);
 await send();assert.equal(api.card().topic,'wheel');assert.equal(api.card().activity.layers.length,1);
 api.respond({...api.card(),action:'skip'});id='second';now+=599999;await send();assert.equal(calls,1);
 now++;await send();assert.equal(calls,2);api.respond({...api.card(),action:'skip'});
 id='third';now+=1799999;await send();assert.equal(calls,2);
 now++;await send();const card=api.card();api.respond({...card,action:'answer',selection:[42],answer:'Near center'});
 const saved=automaticA2(opts).discoveryFor(card.topic,()=>true);
 assert.deepEqual(saved.visual.layers,[ball]);assert.match(saved.answer,/42%/);assert.equal(calls,3);
 console.log('PASS custom diagrams, hotspots, interpolation data, boundary checks, prioritization, two cooldowns, restart and visual evidence');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
