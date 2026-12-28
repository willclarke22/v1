import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {journeys,buildProfile} from './journeys.mjs';
import {chooseRoute} from './semantic-route.mjs';
const text='So with the sine and cosine how do complex equations that use them work and what practical use would they have? I mean like stuff with exponents and numerators and denominators.';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'myway-63581-'));
try{
 const id=randomUUID(),topic='cf-'+id,title='Sine and Cosine',input='How are sine and cosine related?';
 const route=await chooseRoute({text,current:topic,items:[{id:topic,title},{id:'other',title:'Apraxia and Ataxia'}]},{vectors:async words=>words.map(()=>null),cosine:()=>null});
 assert.equal(route.topic,topic);
 const note={kind:'intent',target:'',source:'current',quote:'sine and cosine',claim:'Explore sine and cosine',confidence:'medium',proposal:'create',next:''};
 const row={id,topic,title,input,at:1,order:1,phase:'saved',schema:'cf6353',question:input,answer:{kind:'answer',text:'A rotation connects them.'},observe:true,memory:{mode:'auto'}};
 const obs={id,input,status:'Complete',notes:[note],at:1};
 for(const [folder,data] of [['journeys',row],['observations-63561',obs]]){
  fs.mkdirSync(path.join(dir,folder));fs.writeFileSync(path.join(dir,folder,id+'.json'),JSON.stringify(data));
 }
 const calls=[];
 const options={dir,pending:()=>false,master:{master:'ref'},voices:{off:'Off'},turns:new Map(),audio:new Map(),act:async(kind,x)=>{
  calls.push(kind);
  if(kind==='talk'){assert.equal(x.text,text);return {id:randomUUID(),kind:'answer',text:'Test answer',metrics:{usd:.01}}}
  return {source:'test',experiment:{},metrics:{usd:.01}};
 }};
 const j=journeys(options),x={id:randomUUID(),text,topic,mode:'auto',format:'canvas',voice:'off',referenceOK:'ref',confirm:true,cap:.5};
 const preview=await j.review(x);
 assert.deepEqual(calls,[]);assert.equal(j.profile(topic).active[0].claim,note.claim);
 x.fingerprint=preview.fingerprint;j.start(x);await new Promise(setImmediate);
 assert.equal(j.report(x.id).submission.phase,'saved');assert.deepEqual(calls,['talk','paint']);
 assert.deepEqual(journeys(options).profile(topic),j.profile(topic));
 for(const target of ['',undefined,null]){
  const p=buildProfile([{...obs,notes:[{...note,target,proposal:'none'}]}]);
  assert.equal(p.active.length,1);
 }
 assert.equal(buildProfile([{...obs,notes:[{...note,target:'missing',proposal:'strengthen'}]}]).active.length,0);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'observations-63561',id+'.json'),'utf8')),obs);
 console.log('PASS empty A1 target, saved-topic review, trigonometry follow-up, mock send, restart and original note unchanged');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
