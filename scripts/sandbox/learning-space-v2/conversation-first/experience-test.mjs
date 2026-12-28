import {revise97} from './revise-experience.mjs';
import assert from 'node:assert/strict';
const clip=n=>({duration:n,url:'/clips/'+n});
const film={voice:'local',experiment:{renderer:'canvas'},source:'ctx.fillRect(0,0,20,30)',lines:['Look here','A wheel turns'],spoken:['Look here','A wheel turns'],speech:{clips:[clip(1),clip(2)]}};
let calls=0;
const run=(data,f=film)=>revise97(f,JSON.stringify(data),t=>t.replace('2','two'),async words=>{
 calls++;assert.deepEqual(words,['two wheels turn']);return {clips:[clip(4)],ms:30}
});
const changes=[{find:'20',replace:'40'}],narration=[{index:1,text:'2 wheels turn'}];
const v=await run({changes});assert.equal(calls,0);assert.equal(v.experience.speech,film.speech);
const both=await run({changes,narration});assert.equal(calls,1);assert.equal(both.experience.lines[1],'2 wheels turn');assert(both.source.includes('40'));assert.equal(both.experience.speech.clips[0],film.speech.clips[0]);assert.equal(both.experience.speech.clips[1].duration,4);
const child=await run({changes:[{find:'40',replace:'60'}]},{...film,...both.experience,source:both.source});
assert.equal(child.experience.explanation97,'Look here 2 wheels turn');assert.equal(child.experience.speech,both.experience.speech);
const silent=await run({narration},{...film,voice:'off'});assert.equal(silent.source,film.source);assert.equal(silent.experience.speech,null);assert.equal(calls,1);
await assert.rejects(run({narration:[{index:3,text:'missing'}]}));
await assert.rejects(run({narration:[...narration,...narration]}));
await assert.rejects(revise97(film,JSON.stringify({narration}),x=>x,async()=>null));
assert.equal(film.lines[1],'A wheel turns');assert.equal(film.speech.clips[1].duration,2);
console.log('PASS visual, spoken, caption-only and combined edits, clip reuse, inheritance, invalid cues and audio failure');
