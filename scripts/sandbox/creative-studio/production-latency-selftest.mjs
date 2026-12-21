import assert from 'node:assert/strict';
import {canOverlapLocalTools,overlapLocalTools,createEarlyPreflight} from './production-latency.mjs';
import {splitProductionContext,stablePrefixBuffer,commonPrefixBytes,stablePrefixEvidence} from './film-infrastructure.mjs';
const action=name=>({function:{name,arguments:'{}'}}),opts={production:true,interactive:true,voice:'kokoro:af_heart'};
const pair=['generate_narration','inspect_delivery'].map(action);
assert(canOverlapLocalTools(pair,0,opts));assert(canOverlapLocalTools([...pair].reverse(),0,opts));
for(const no of [{disabled:true},{hasImage:true},{production:false},{interactive:false},{voice:'captions'}])assert(!canOverlapLocalTools(pair,0,{...opts,...no}));
assert(!canOverlapLocalTools([pair[0],action('set_timeline'),pair[1]],0,opts));assert(!canOverlapLocalTools([pair[0],action('finish_film')],0,opts));
let time=0,started=[],endA,endB;
const a=new Promise(r=>endA=r),b=new Promise(r=>endB=r);
const running=overlapLocalTools(pair,async t=>{started.push(t.function.name);return t===pair[0]?a:b;},{clock:()=>time});
assert.deepEqual(started,['generate_narration','inspect_delivery']);time=40;endB('visual receipt');await new Promise(r=>setImmediate(r));time=60;endA('audio receipt');
const parallel=await running;assert.deepEqual(parallel.results,['audio receipt','visual receipt']);assert.equal(parallel.overlap_ms,40);assert.equal(parallel.wall_ms,60);
let release,finished=false;const failing=overlapLocalTools(pair,async t=>{if(t===pair[0])throw Error('synthetic audio failure');await new Promise(r=>release=r);finished=true;});const caught=assert.rejects(failing,/synthetic audio failure/);await Promise.resolve();assert(!finished);release();await caught;assert(finished);
let n=0,identity={toolkit:1},gate,clock=0;
const warm=createEarlyPreflight({clock:()=>clock,ttl:10,getIdentity:()=>identity,run:()=>{n++;return new Promise(r=>gate=r);}});
const ticket=warm.prepare();await Promise.resolve();assert.equal(n,1);clock=4;gate({report:{passed:true}});await new Promise(r=>setImmediate(r));clock=7;const ready=await warm.consume(ticket);assert(ready.warmed);assert.equal(ready.overlap_ms,4);assert.equal(ready.wait_ms,0);assert.equal(n,1);await assert.rejects(warm.consume(ticket),/consumed/);
const changed=warm.prepare();await Promise.resolve();clock=8;gate({report:{passed:true}});await new Promise(r=>setImmediate(r));identity={toolkit:2};clock=9;const next=warm.consume(changed);await new Promise(r=>setImmediate(r));assert.equal(n,3);clock=10;gate({report:{passed:true}});assert.equal((await next).warmed,false);
let failures=0;const bad=createEarlyPreflight({getIdentity:()=>identity,run:async()=>{failures++;throw Error('local failure');}});const badTicket=bad.prepare();await assert.rejects(bad.consume(badTicket),/local failure/);assert.equal(failures,1);
// Context layout: immutable learner packet is exactly preserved before changing files.
const lc={notice:'historical evidence not truth',learner_message:'Explain motion',observations:Array.from({length:20},(_,i)=>({id:i,text:'evidence '.repeat(80)}))};
const state=n=>({question:'brief',style_catalog:{count:67},style_study:{choice:'fixed'},environment:{slug:'watercolor'},working_context:{full_sources:n===1?[{name:'engine.js',text:'engine'.repeat(1000)}]:[]},last_results:[n]});
const req=parts=>({model:'fixture',reasoning_effort:'high',response_format:{type:'json_schema'},messages:[{role:'system',content:'same creative instructions'},{role:'user',content:JSON.stringify(parts.stable)},{role:'user',content:JSON.stringify(parts.current)}]});
const old=n=>{const p=splitProductionContext(state(n),['engine.js']);p.stable.learner_context=lc;return req(p);};
const revised=n=>{const p=splitProductionContext(state(n),['engine.js'],lc);assert.deepEqual(p.stable.learner_context,lc);return req(p);};
const oldCommon=commonPrefixBytes(stablePrefixBuffer(old(1)),stablePrefixBuffer(old(2))),newCommon=commonPrefixBytes(stablePrefixBuffer(revised(1)),stablePrefixBuffer(revised(2)));
assert(newCommon>oldCommon+10000);assert.notEqual(stablePrefixEvidence(revised(1)).sha256,stablePrefixEvidence(revised(2)).sha256);
for(const i of [1,2]){assert.deepEqual(JSON.parse(old(i).messages[1].content),JSON.parse(revised(i).messages[1].content));assert.equal(old(i).messages[2].content,revised(i).messages[2].content);}
console.log('PASS independent tool pairing, measured overlap, all tasks settle on failure, consumable early preflight with identity/expiry and no failure retry, exact context values reordered; partial-prefix fixture '+oldCommon+' -> '+newCommon+' bytes (not provider cache). Zero paid calls.');
