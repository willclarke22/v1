import assert from 'node:assert/strict';
import {chooseRoute} from './semantic-route.mjs';
const pi="Why is pi so important and what is it's relationship to sine and cos";
const neuro={id:'n',title:'Apraxia and Ataxia',description:pi},math={id:'m',title:'Sine and Cosine'};
const motor={id:'u',title:'Upper Motor Neurons'},lower={id:'l',title:'Lower Motor Neurons'};
const saved=[neuro,math,motor,lower];
const day=new Date();day.setDate(day.getDate()-1);
let count=0;
async function check(text,want,items=saved,options={},scores=null){
 const x={text,items,current:'n',...options};
 const route=await chooseRoute(x,{dates:stamp=>new Map([['m',stamp(day.getTime())],['n',stamp(Date.now())]]),
 vectors:async words=>{
  assert(!words.slice(1).some(t=>t===pi));
  if(options.fast)throw Error('Unexpected vector lookup');
  return words.map(w=>scores?scores[w]??0:null);
 },cosine:(_,n)=>n});
 assert.equal(route.topic,want,text+' / '+route.reason);
 count++;return route;
}
for(const text of ['Why?','Explain that again','What about the other one?','Go on','How does that work?','Show the previous animation','What if it moves faster?'])await check(text,'n',saved,{fast:true});
for(const text of ['What about DNA?','What about AI?','Why does it snow?','What about the difference between mitosis and meiosis?','How do clouds form?','What about motor oil?','What is photosynthesis?','Why did it rain yesterday?','So how do volcanoes erupt?',pi])await check(text,'',[neuro,motor]);
await check(pi,'m');
await check('What is the relationship between π and sine and cosine?','m');
await check('How does ataxia affect balance?','n');
await check('How are apraxia and ataxia different?','n');
await check('How do motor neurons work?','',saved,{current:'u'});
await check('What do lower motor neurons do?','l');
await check('Sine and cosine','m',saved,{fast:true});
await check('Sine and cosine','',saved,{newTopic:true,fast:true});
await check('Why?','m',[math],{current:'',fast:true});
await check('Go back to yesterday','m',saved,{fast:true});
await check('What did we discuss yesterday?','m',saved,{fast:true});
await check('Go back to yesterday’s discussion of apraxia','');
await check('How do magnets work?','',[{id:'c',title:'Cloud Formation',description:'How do magnets work?'}]);
await check('How does a volcano erupt?','',[{id:'c',title:'Cloud Formation',description:'How does a volcano erupt?'}]);
await check('What happens if I move the magnet faster?','i',[neuro,{id:'i',title:'Induction',description:'Magnet and coil'}]);
await check('Pronunciation','b',[{id:'b',title:'Motor speech'}],{},{'Motor speech':.84});
await check('Pronunciation','',[{id:'b',title:'Motor speech'},{id:'s',title:'Speech sounds'}],{},{'Motor speech':.84,'Speech sounds':.81});
await check('Magnet','c',[{id:'c',title:'Electricity and Magnetism'}]);
await check('What about DNA?','d',[neuro,{id:'d',title:'DNA'}]);
await check('What about photosynthesis?','p',[neuro,{id:'p',title:'Photosynthesis'}]);
console.log('PASS '+count+' routing cases, contaminated history, close matches, explicit returns, topic switches and bypasses');
