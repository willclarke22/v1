import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planDiscoveryTravel,travelActive,travelDestination,travelEvent} from '../../../../ui/learning-space-v2/discovery-journey.mjs';
const event=(t,kind,seq,questionId=t.questionId)=>travelEvent(t,{kind,seq,questionId});
let t=planDiscoveryTravel('q',['a','b','c','d','e']);
assert.deepEqual(t.route,['a','b','c','d']);assert(travelActive(t));
for(const [i,id] of ['a','b','c','d'].entries()){
 assert.equal(travelDestination(t),id);
 t=event(t,'depart',i+1);assert.equal(t.phase,'moving');
 assert.equal(event(t,'arrive',i),t);assert.equal(event(t,'arrive',i+1,'old-question'),t);
 t=event(t,'arrive',i+1);
 assert.equal(t.phase,i===3?'complete':'dwell');
 if(i!==3){assert.equal(event(t,'arrive',i+1),t);t=event(t,'next');}
}
assert(!travelActive(t));assert.equal(travelDestination(t),null);assert.equal(event(t,'next'),t);
for(const phase of ['ready','moving','dwell']){
 let p=planDiscoveryTravel('q',['a','b']);if(phase!=='ready')p=event(p,'depart',5);if(phase==='dwell')p=event(p,'arrive',5);
 const stopped=event(p,'cancel');assert.equal(stopped.phase,'cancelled');assert.equal(event(stopped,'arrive',5),stopped);assert.equal(event(stopped,'next'),stopped);
}
assert.equal(planDiscoveryTravel('q',[]).phase,'complete');assert.equal(planDiscoveryTravel('q',['a'],false).phase,'complete');assert.deepEqual(planDiscoveryTravel('q',['a','a','b']).route,['a','b']);
assert.equal(event(planDiscoveryTravel('q',['a']),'already_here').phase,'complete');
const ui=readFileSync(new URL('../../../../ui/learning-space-v2/learning-space.tsx',import.meta.url),'utf8'),scene=readFileSync(new URL('../../../../ui/learning-space-v2/space-scene.tsx',import.meta.url),'utf8'),cards=readFileSync(new URL('../../../../ui/learning-space-v2/discovery-choices.tsx',import.meta.url),'utf8');
for(const s of ["issue('select',id,true)","if(t?.phase==='moving'&&t.commandSeq===cmd.seq)","const showDiscovery=canPresentDiscovery&&!discoveryTravelling","style={showDiscovery?undefined:{display:'none'}}","if(travelRef.current?.questionId===dq.id)return","onPointerDownCapture=","onWheelCapture=","Stop travel","prefers-reduced-motion: reduce","view_topic_id:discoveryViewTopic.current","if(!discoveryOwned)cancelTravel()","issue('hold')"])assert(ui.includes(s),s);
assert(scene.includes("if(command.kind==='hold'){motion.current=null;tether.current=null;preFocus.current=null;controls.staticMoving=false;controls.enabled=true;"));
assert(cards.includes('styles.discoveryImageChoice'));assert(cards.includes('disabled={busy||!mediaReady}'));assert(cards.includes('onClick={()=>onAnswer(o.id)}'));assert(cards.includes('observeDiscoveryMedia(image.current'));
console.log('PASS ordered four-stop camera itinerary, exact completion identity, same-topic and no-focus routes, reduced motion, manual cancellation and wired arrival-gated presentation (source + reducer fixture, not live WebGL).');
