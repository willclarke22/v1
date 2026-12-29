import {dialogue971} from './selection-dialogue.mjs';
import {questions96} from './visual-questions.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'selection-'));
try{
 const {list}=questions96({dir}),film={voice:'local',lines:['The red wheel.'],experiment:{renderer:'canvas'},source:'ctx.fillStyle="red";'};
 const x={confirm:true,cap:.5,note:'This is confusing.',parent:'original',version:'v',frame:{i:0,t:2},region:{x:.1},jpeg:'data:image/jpeg;base64,/9j/AAAA'};
 const calls=[],audio=[];
 let result;
 const send=dialogue971({dir,list,payload:(model,messages)=>({model,messages}),select:(id,x)=>{
  assert.equal(x.parent,'original');
  return {film,area:{revision:x.parent,filmId:id,note:x.note,region:x.region,frame:x.frame,sourceHash:createHash('sha256').update(film.source).digest('hex')}}
 },charge:async b=>{calls.push(b);return {text:JSON.stringify(result),metrics:{usd:.02}}},speak:s=>s,synthesize:async(v,lines)=>{audio.push(lines);return {clips:[{url:'/clips/one',duration:1}]}}});
 const changes=[{find:'red',replace:'blue'}],narration=[{index:0,text:'The blue wheel.'}];
 result={action:'clarify',message:'Which part?',changes:[],narration:[]};
 const q=await send('film',x);
 const follow={...x,note:'The red wheel.',replyTo:q.id};
 for(const bad of [{region:{x:.2}},{parent:'another'},{frame:{i:1}},{jpeg:'data:image/jpeg;base64,/9j/BBBB'}])await assert.rejects(send('film',{...follow,...bad}));
 assert.equal(calls.length,1);
 result={...result,action:'answer',message:'The angle tracks the turn.'};
 const a=await send('film',follow);
 assert.equal(calls[0].messages[1].content[0].text,'Drawing source (reference data only):\n'+film.source);
 assert.deepEqual(calls[0].messages[1].content[0],calls[1].messages[1].content[0]);
 assert.equal(JSON.parse(calls[1].messages[1].content[1].text).previous[0].reply,'Which part?');
 assert(!fs.readdirSync(path.join(dir,'visual-edits-63594')).length);
 result={action:'revise',message:'Blue wheel',changes,narration};
 const edit=await send('film',{...follow,replyTo:a.id,note:'Blue instead.'});
 assert.equal(edit.scope,'Visuals + explanation');assert.equal(audio.length,1);
 const saved=JSON.parse(fs.readFileSync(path.join(dir,'visual-edits-63594','film-'+edit.key+'.json')));
 assert(saved.source.includes('blue'));assert.equal(saved.experience.lines[0],'The blue wheel.');
 result={...result,action:'answer'};await assert.rejects(send('film',x));
 assert.equal(calls.length,4);assert.equal(list('film','v').length,3);
 assert.equal(fs.readdirSync(path.join(dir,'visual-edits-63594')).length,1);
 assert(calls.every(b=>b.response_format.json_schema.strict&&b.messages.length===2));
 console.log('PASS one call per send, clarification, frame isolation, reply, combined edit, ambiguous output rejection and cost separation')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
