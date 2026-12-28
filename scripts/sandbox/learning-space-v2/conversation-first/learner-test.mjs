import assert from 'node:assert/strict';
import {learnerIndex} from './learner.mjs';
import {journeys} from './journeys.mjs';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const index=learnerIndex(),query='Explain the water cycle';
function signal(id,topic,input,pattern='support:motion',props={},mode='auto'){
 const n={kind:pattern.startsWith('question')?'uncertainty':'teaching preference',quote:input,source:'current',proposal:'create',confidence:'medium',pattern,...props};
 index.add({phase:'saved',memory:{mode},id,topic,title:topic,input},{status:'Complete',id,notes:[n]});
}
signal('1','a','Motion helps me');
signal('2','b','Motion helps me!');
signal('3','a','I like moving diagrams');
signal('4','c','I like motion','support:motion',{},'off');
signal('5','d','Rotating is helpful','support:motion',{alternative:'Maybe'});
assert(!index.suggestion(query));
signal('6','e','Watching movement helps');
assert.equal(index.suggestion(query).support,2);
assert(!index.suggestion('Just give a formula'));assert(!index.probe('a','e'));
signal('7','f','Movement distracts me','challenge:motion');
assert(!index.suggestion(query));
signal('8','f','Changed my mind','none',{proposal:'retire',target:'7-0'});
assert(index.suggestion(query));
signal('9','e','I take it back','none',{proposal:'weaken',target:'6-0'});
assert(!index.suggestion(query));
signal('10','g','I lose track of signs','question:notation');
signal('11','h','Symbols confuse me','question:notation');
assert.equal(index.probe('g','a').code,'notation');assert(!index.suggestion(query));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'learner-76-'));
try{
 let calls=0,assessed=0,brief;
 const opts={dir,master:{master:'ref'},pending:()=>false,voices:{off:'Off'},turns:new Map(),audio:new Map(),
 act:async(k,x)=>{
  calls++;if(k==='talk'){brief=x.brief;return {id:randomUUID(),kind:'answer',topicLabel:assessed?'Neurons':'Wheels',text:'Answer',metrics:{usd:.01}}}
  return {source:'test',experiment:{},metrics:{usd:.01}};
 },
 observeA1:async sources=>{
  assessed++;return {status:'Complete',notes:[{kind:'teaching preference',source:'current',proposal:'create',quote:sources.at(-1).text,confidence:'medium',claim:'PRIVATE',pattern:'support:motion'}]};
 }};
 let j=journeys(opts);
 const input=text=>({id:randomUUID(),mode:'auto',text,format:'canvas',referenceOK:'ref',voice:'off',cap:.5,confirm:true,observe:true});
 const send=async text=>{const x=input(text);x.fingerprint=(await j.review(x)).fingerprint;j.start(x);await new Promise(setImmediate)};
 await send('PRIVATE wheels in motion help me');
 const stale=input(query);stale.fingerprint=(await j.review(stale)).fingerprint;
 await send('PRIVATE moving signals help me');assert(!brief);
 assert.throws(()=>j.start(stale),/History changed/);
 j=journeys(opts);
 assert.equal(j.learnerOverview()[0].support,2);
 assert(!j.preview({...input(query),mode:'off'}).personalization.brief);
 await send(query);assert(brief.includes('changes over time'));assert(!/PRIVATE|Wheels|Neurons/.test(brief));
 assert.equal(assessed,3);assert.equal(calls,6);
 console.log('PASS independent topics, conflict, retirement, memory off, open questions, restart, new sphere, stale preview, privacy and call counts');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
signal('12','biology','Seeing the parts helps','support:diagram');
signal('13','physics','A map makes this clear','support:diagram');
signal('14','math','Worked examples help','support:example');
signal('15','chemistry','I benefit from an example','support:example');
assert.equal(index.suggestion('Give an example of evaporation').code,'example');
assert.equal(index.suggestion('Where is the nucleus located?').code,'diagram');
assert(!index.suggestion('Thank you for that'));
