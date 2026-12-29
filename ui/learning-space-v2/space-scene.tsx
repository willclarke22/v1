'use client';
import {reveal104,type Generation104} from './reveal104.mjs';
import {view10,write10,type View10} from './spatial-view.mjs';
import {lightingFor} from './artwork-budget.mjs';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, TrackballControls, Stars } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type ElementRef, type RefObject, type ReactNode } from 'react';
import * as THREE from 'three';
import {ArtworkTextures,type ArtworkCatalog,type ArtworkMaterials} from './artwork-textures';
import { type LearningTopic, type RootEdge } from '@/lib/learning-space-v2/space-core.mjs';

export type CameraCommand={seq:number;kind:'overview'|'select'|'focus'|'unfocus'|'enter'|'exit'|'hold';topicId?:string};
export type SceneQuality='battery'|'balanced'|'original';
const QUALITY={battery:{dpr:1,stars:2000,segments:24},balanced:{dpr:1.25,stars:4400,segments:48},original:{dpr:1.5,stars:7600,segments:72}} as const;
type Controls=ElementRef<typeof TrackballControls>;
type View={position:THREE.Vector3;target:THREE.Vector3;quaternion:THREE.Quaternion;up:THREE.Vector3;zoom:number};
type Motion={command:CameraCommand;elapsed:number;to:View;center:THREE.Vector3|null};
type Body={position:THREE.Vector3;radius:number;active?:boolean};
type Bodies=Map<string,Body>;
type Scan={dragging:boolean;until:number;labelIds?:Set<string>};
const vector=(topic:LearningTopic)=>new THREE.Vector3(...topic.position);
const radiusFor=(selected:boolean,focused:boolean,anyFocus:boolean)=>1.05*(focused?1.28:anyFocus?(selected?.68:.5):selected?.94:.74);
// Original per-frame camera alphas, converted to elapsed time for 30/60/120 Hz displays.
const cameraAlpha=(dt:number,alpha:number)=>1-Math.pow(1-alpha,60*Math.min(.1,Math.max(0,dt)));
const focusDistance=()=>Math.max(4.2,1.05*1.28*3.35);
// Stop just outside the opaque focused sphere, rather than crossing its front face.
// At this distance the sphere fills the view; the replay reveal takes over.
const entryDistance=()=>radiusFor(true,true,true)*1.08;
const motionRates=(kind:CameraCommand['kind'])=>kind==='enter'?[.14,.14]:kind==='exit'?[.068,.074]:[.095,.1];
// Bounded ease-out for ordinary focus toggles; interruption starts from the current view.
const focusDuration=(kind:CameraCommand['kind'])=>kind==='enter'?.84:kind==='focus'?.66:kind==='unfocus'||kind==='exit'?.72:0;
const focusStep=(before:number,after:number,duration:number)=>{const remaining=(t:number)=>Math.pow(Math.max(0,1-t/duration),3);const old=remaining(before);return old<=1e-9?1:1-remaining(after)/old;};
const damp=(dt:number,rate:number)=>1-Math.exp(-rate*Math.min(.1,dt));
// Preserve the live camera offset even if the learner zooms or orbits mid-transfer.
function followPivot(position:THREE.Vector3,target:THREE.Vector3,next:THREE.Vector3,alpha:number,before:THREE.Vector3,delta:THREE.Vector3){
 before.copy(target);target.lerp(next,alpha);position.add(delta.copy(target).sub(before));
}
function readView(camera:THREE.Camera,controls:Controls):View{
 return {position:camera.position.clone(),target:controls.target.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),zoom:(camera as THREE.PerspectiveCamera).zoom};
}
function bounds(topics:LearningTopic[]){
 const box=new THREE.Box3();for(const t of topics)box.expandByPoint(vector(t));
 const center=topics.length?box.getCenter(new THREE.Vector3()):new THREE.Vector3();
 const radius=Math.max(5,...topics.map(t=>vector(t).distanceTo(center)+2.5));return {center,radius};
}
// Original Trackball damping, without a permanently running render loop. Input wakes the
// canvas; change events and finite easing keep it awake until the camera settles.
function WakeOnInput({paused,ambient,controlsRef,scan}:{paused:boolean;ambient:boolean;controlsRef:RefObject<Controls|null>;scan:RefObject<Scan>}){
 const {gl,invalidate}=useThree();
 useEffect(()=>{
  if(paused)return;
  const el=gl.domElement;let timer:ReturnType<typeof setTimeout>|undefined;
  const wake=()=>{if(!document.hidden)invalidate();};
  // Original canvas uses actual 8 px drag distance, not Trackball start events.
  // A click or wheel zoom must not hide labels or start a relationship scan.
  let downAt:{id:number;x:number;y:number}|null=null;
  const finishScan=()=>{downAt=null;if(!scan.current.dragging)return;scan.current.dragging=false;scan.current.until=performance.now()+3000;if(timer)clearTimeout(timer);timer=setTimeout(wake,3050);wake();};
  const down=(e:PointerEvent)=>{if(controlsRef.current?.enabled===false)return;downAt={id:e.pointerId,x:e.clientX,y:e.clientY};wake();};
  const move=(e:PointerEvent)=>{if(downAt?.id===e.pointerId){if(!scan.current.dragging&&Math.hypot(e.clientX-downAt.x,e.clientY-downAt.y)>=8){scan.current.dragging=true;scan.current.until=0;if(timer)clearTimeout(timer);}wake();}else if(e.target===el)wake();};
  const up=(e:PointerEvent)=>{if(downAt?.id===e.pointerId){finishScan();wake();}};
  const visible=()=>{if(document.hidden){downAt=null;scan.current.dragging=false;scan.current.until=0;if(timer)clearTimeout(timer);}else wake();};
  const blur=()=>{finishScan();};
  el.addEventListener('pointerdown',down);el.addEventListener('wheel',wake,{passive:true});
  window.addEventListener('pointermove',move,{passive:true});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',visible);
  const c=controlsRef.current;
  c?.addEventListener('change',wake);
  const interval=ambient?setInterval(wake,50):undefined;wake();
  return()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('wheel',wake);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);document.removeEventListener('visibilitychange',visible);window.removeEventListener('blur',blur);c?.removeEventListener('change',wake);if(timer)clearTimeout(timer);if(interval)clearInterval(interval);scan.current.dragging=false;};
 },[gl,invalidate,paused,ambient,controlsRef,scan]);
 return null;
}
// Camera behavior: distance-preserving selection,
// close focus, outward unfocus, exact entry snapshot, and a soft moving-topic tether.
// Unlike the legacy controller, this uses displayed body coordinates and invalidates
// only while a transition/tether is active. No legacy Topic/Probe types are imported.
function CameraMotion({persist10,topics,command,controlsRef,onDone,paused,bodies,selectedId,focusedId}:{persist10:boolean;topics:LearningTopic[];command:CameraCommand;controlsRef:RefObject<Controls|null>;onDone:(command:CameraCommand)=>void;paused:boolean;bodies:Bodies;selectedId:string|null;focusedId:string|null}){
 const {camera,size,invalidate}=useThree();
 const saved=useRef<View|null>(null),motion=useRef<Motion|null>(null),handled=useRef(-1);
 const last10=useRef<View10|null>(null),pending10=useRef(false),timer10=useRef(0);
 const initial10=useRef<View10|null>(null);
 const flush10=()=>{
  window.clearTimeout(timer10.current);timer10.current=0;
  if(pending10.current&&last10.current){write10('camera',last10.current);pending10.current=false}
 };
 useEffect(()=>{
  if(!persist10)return;
  const hide=()=>{if(document.hidden)flush10()};
  window.addEventListener('pagehide',flush10);document.addEventListener('visibilitychange',hide);
  return ()=>{window.removeEventListener('pagehide',flush10);document.removeEventListener('visibilitychange',hide);flush10()}
 },[persist10]);
 const preFocus=useRef<{distance:number;zoom:number}|null>(null);
 const tether=useRef<{id:string;last:THREE.Vector3;goal:THREE.Vector3}|null>(null);
 const scratch=useMemo(()=>({step:new THREE.Vector3(),before:new THREE.Vector3(),delta:new THREE.Vector3()}),[]);
 const displayed=(id:string|undefined|null)=>{if(!id)return null;return bodies.get(id)?.position??(topics.find(t=>t.id===id)?vector(topics.find(t=>t.id===id)!):null);};
 useEffect(()=>{if(!paused)invalidate();},[command,paused,topics,selectedId,focusedId,invalidate]);
 useFrame((_,dt)=>{
  const controls=controlsRef.current;if(!controls||paused||document.hidden)return;
  const perspective=camera as THREE.PerspectiveCamera;
  const activeId=focusedId??selectedId;
  // A new navigation command supersedes exit from the current visible view.
  // Never jump to the saved destination first.
  if(saved.current&&command.kind!=='enter'&&command.kind!=='exit')saved.current=null;
  if(command.seq!==handled.current){
   if(persist10&&command.seq===0){
    const v=view10();
    if(v){
     initial10.current=v;last10.current=v;handled.current=0;
     controls.target.fromArray(v.target);camera.position.fromArray(v.eye);camera.up.fromArray(v.up).normalize();
     perspective.zoom=v.zoom;perspective.updateProjectionMatrix();camera.lookAt(controls.target);camera.updateMatrixWorld();
     preFocus.current=v.prior;controls.enabled=true;invalidate();return;
    }
    if(!topics.length)return;
   }
   handled.current=command.seq;
   // Manual interruption of discovery leaves the camera at its actual current view.
   if(command.kind==='hold'){motion.current=null;tether.current=null;preFocus.current=null;controls.staticMoving=false;controls.enabled=true;onDone(command);invalidate();return;}
   // Snapshot the actual current view (including roll, zoom, target), not a planned destination.
   const from=readView(camera,controls);let to:View={...from,position:from.position.clone(),target:from.target.clone(),quaternion:from.quaternion.clone(),up:from.up.clone()};
   let center:THREE.Vector3|null=null;
   if(command.kind==='exit'){const view=saved.current;saved.current=null;if(!view){motion.current=null;controls.staticMoving=false;controls.enabled=true;onDone(command);invalidate();return;}to=view;}
   else if(command.kind==='overview'){
    preFocus.current=null;
    const {center:mapCenter,radius}=bounds(topics);const vfov=THREE.MathUtils.degToRad(perspective.fov)/2;
    const usableWidth=size.width>780?Math.max(size.width-(size.width>=1100?610:470),size.width*.38):size.width;
    const half=Math.min(vfov,Math.atan(Math.tan(vfov)*Math.max(.15,usableWidth/Math.max(1,size.height))));
    to.target=mapCenter;const dir=persist10?new THREE.Vector3(0,18,72):from.position.clone().sub(from.target);if(persist10)to.up.set(0,1,0);if(dir.lengthSq()<.001)dir.set(.27,.2,1);
    to.position=mapCenter.clone().add(dir.normalize().multiplyScalar(Math.min(510,radius/Math.sin(half)*1.12)));to.zoom=1;
   }else if(command.kind==='select'||command.kind==='focus'||command.kind==='unfocus'||command.kind==='enter'){
    center=displayed(command.topicId)?.clone()??null;
    if(!center){controls.enabled=true;controls.staticMoving=false;motion.current=null;tether.current=null;onDone(command);return;}
    if(command.kind==='enter')saved.current=from;
    if(command.kind==='select'&&!focusedId)preFocus.current=null;
    // Capture the current orbit distance before the first explicit close focus.
    // Switching focused topics preserves the original overview distance; entry/exit does not alter it.
    if(command.kind==='focus'&&!preFocus.current)preFocus.current={distance:from.position.distanceTo(from.target),zoom:from.zoom};
    to.target.copy(center);
    if(command.kind!=='select'){
     const dir=from.position.clone().sub(from.target);if(dir.lengthSq()<.001)dir.set(0,0,1);dir.normalize();
     const restore=command.kind==='unfocus'?preFocus.current:null;
     const distance=command.kind==='enter'?entryDistance():command.kind==='focus'?focusDistance():restore?.distance??from.position.distanceTo(center);
     to.position.copy(center).addScaledVector(dir,Math.max(.06,distance));to.zoom=restore?.zoom??(command.kind==='unfocus'?from.zoom:1);
     // Retain the original distance until unfocus actually completes, including a mid-flight reversal.
    }
   }
   // Selection translates camera and target together. Manual orbit and zoom remain enabled.
   controls.enabled=command.kind==='select';controls.staticMoving=command.kind!=='select';
   tether.current=null;motion.current={command,elapsed:0,to,center};
  }
  const m=motion.current;
  if(m){
   const kind=m.command.kind,selection=kind==='select';
   if(m.center){const center=displayed(m.command.topicId);if(center){scratch.delta.copy(center).sub(m.center);m.center.copy(center);m.to.target.copy(center);if(!selection)m.to.position.add(scratch.delta);}}
   const previousElapsed=m.elapsed;m.elapsed+=Math.min(.1,Math.max(0,dt));const [positionRate,targetRate]=motionRates(kind);
   const duration=focusDuration(kind);const step=duration?focusStep(previousElapsed,m.elapsed,duration):null;
   const positionAlpha=step??cameraAlpha(dt,positionRate),targetAlpha=step??cameraAlpha(dt,targetRate);
   // The same target/position lerp split as the original camera controller.
   if(selection)followPivot(camera.position,controls.target,m.to.target,targetAlpha,scratch.before,scratch.step);
   else controls.target.lerp(m.to.target,targetAlpha);
   if(!selection){camera.position.lerp(m.to.position,positionAlpha);camera.up.lerp(m.to.up,positionAlpha).normalize();perspective.zoom=THREE.MathUtils.lerp(perspective.zoom,m.to.zoom,positionAlpha);perspective.updateProjectionMatrix();}
   camera.lookAt(controls.target);camera.updateMatrixWorld();
   const targetDone=controls.target.distanceTo(m.to.target)<.01;
   const cameraDone=selection||(camera.position.distanceTo(m.to.position)<.01&&camera.up.distanceTo(m.to.up)<.001&&Math.abs(perspective.zoom-m.to.zoom)<.001);
   // Finite settling even with ambient bob. Paused/hidden frames do not consume time.
   if((targetDone&&cameraDone)||m.elapsed>=(duration||2.2)){
    if(!selection){controls.update();camera.position.copy(m.to.position);camera.up.copy(m.to.up);perspective.zoom=m.to.zoom;perspective.updateProjectionMatrix();}
    if(selection)followPivot(camera.position,controls.target,m.to.target,1,scratch.before,scratch.step);else controls.target.copy(m.to.target);camera.lookAt(controls.target);
    if(kind==='exit')camera.quaternion.copy(m.to.quaternion);
    camera.updateMatrixWorld();controls.staticMoving=false;controls.enabled=kind!=='enter';motion.current=null;
    const center=displayed(activeId);if(activeId&&center)tether.current={id:activeId,last:center.clone(),goal:controls.target.clone()};
    if(kind==='unfocus')preFocus.current=null;
    onDone(m.command);
   }
   invalidate();return;
  }
  // Ride the actual displayed sphere, not the final semantic coordinate. A focused
  // or selected camera translates with the pivot (preserves manual orbit angle and zoom).
  // No movement => no new frames.
  const center=displayed(activeId);
  if(activeId&&center){
   let ride=tether.current;
   if(!ride||ride.id!==activeId){ride={id:activeId,last:center.clone(),goal:controls.target.clone()};tether.current=ride;}
   if(center.distanceToSquared(ride.last)>1e-10){ride.last.copy(center);ride.goal.copy(center);}
   if(controls.target.distanceToSquared(ride.goal)>1e-8){
    followPivot(camera.position,controls.target,ride.goal,cameraAlpha(dt,focusedId?.055:.045),scratch.before,scratch.step);
    if(controls.target.distanceToSquared(ride.goal)<1e-6)followPivot(camera.position,controls.target,ride.goal,1,scratch.before,scratch.step);
    camera.lookAt(controls.target);invalidate();
   }
  }else tether.current=null;
  if(persist10&&topics.length&&!saved.current&&command.kind!=='enter'){
   const old=last10.current;
   const initial=initial10.current;
   const waiting=command.seq===0&&initial?.id&&!selectedId&&
    camera.position.distanceToSquared(scratch.before.fromArray(initial.eye))<1e-8&&
    camera.up.distanceToSquared(scratch.before.fromArray(initial.up))<1e-8;
   if(!waiting&&(!old||old.id!==activeId||old.focus!==!!focusedId||old.zoom!==perspective.zoom||
    camera.position.distanceToSquared(scratch.before.fromArray(old.eye))>1e-9||
    camera.up.distanceToSquared(scratch.before.fromArray(old.up))>1e-9||
    controls.target.distanceToSquared(scratch.before.fromArray(old.target))>1e-9)){
    const snapshot=view10({eye:camera.position.toArray(),target:controls.target.toArray(),up:camera.up.toArray(),zoom:perspective.zoom,id:activeId,focus:!!focusedId,prior:preFocus.current});
    if(snapshot){
     last10.current=snapshot;pending10.current=true;
     if(!timer10.current)timer10.current=window.setTimeout(flush10,350)
    }
   }
  }
  camera.updateMatrixWorld();
 },-.9);return null;
}
function Sphere({generation104,context103,artworkMaterials,hasArtwork,artworkKnown,topic,selected,focused,anyFocus,fadeBackground,fillLight,rimLight,backgroundOpacity,quality,ambient,bodies,scan,related,paused,locked,entering,onClickTopic,discoveryOverlay,ready,onReady}:{generation104?:Generation104;context103?:(id:string,x:number,y:number)=>void;artworkMaterials:ArtworkMaterials;hasArtwork:boolean;artworkKnown:boolean;topic:LearningTopic;selected:boolean;focused:boolean;anyFocus:boolean;fadeBackground:boolean;fillLight:number;rimLight:number;backgroundOpacity:number;quality:SceneQuality;ambient:boolean;bodies:Bodies;scan:RefObject<Scan>;related:boolean;paused:boolean;locked:boolean;entering:boolean;discoveryOverlay?:ReactNode;ready:boolean;onReady:()=>void;onClickTopic:(id:string,x:number,y:number)=>void}){
 const group=useRef<THREE.Group>(null),mesh=useRef<THREE.Mesh>(null),material=useRef<THREE.MeshStandardMaterial>(null),label=useRef<HTMLDivElement>(null);
 const {gl,camera,size,invalidate}=useThree();
 useEffect(()=>{const m=material.current;if(!m)return;artworkMaterials.set(topic.id,m);invalidate();return()=>{artworkMaterials.delete(topic.id);};},[artworkMaterials,topic.id,invalidate]);
 // Per-material uniforms keep the standard Three.js shader and its original colour map.
 const clock104=useRef({id:'',phase:'',since:0});
 useEffect(()=>{
  const clock=clock104.current;
  if(clock.id!==(generation104?.id??'')||clock.phase!==(generation104?.phase??'')){
   clock.id=generation104?.id??'';clock.phase=generation104?.phase??'';clock.since=performance.now()
  }
  invalidate();
  if(!generation104||generation104.phase!=='painting'||paused)return;
  const timer=window.setInterval(()=>{if(!document.hidden)invalidate()},125);
  return ()=>window.clearInterval(timer)
 },[generation104?.id,generation104?.phase,invalidate,paused]);
 const surfaceLight=useMemo(()=>({reveal:{value:1},fill:{value:0},rim:{value:0},blend:{value:1},fromMap:{value:null as THREE.Texture|null},fromColor:{value:new THREE.Color()},hasFromMap:{value:0}}),[]);
 useEffect(()=>{const m=material.current;if(!m)return;const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey;
  m.onBeforeCompile=shader=>{shader.uniforms.mywayReveal=surfaceLight.reveal;shader.uniforms.mywayFill=surfaceLight.fill;shader.uniforms.mywayRim=surfaceLight.rim;shader.uniforms.mywayBlend=surfaceLight.blend;shader.uniforms.mywayFromMap=surfaceLight.fromMap;shader.uniforms.mywayFromColor=surfaceLight.fromColor;shader.uniforms.mywayHasFromMap=surfaceLight.hasFromMap;shader.fragmentShader='uniform float mywayReveal;\nuniform float mywayFill;\nuniform float mywayRim;\nuniform float mywayBlend;\nuniform sampler2D mywayFromMap;\nuniform vec3 mywayFromColor;\nuniform float mywayHasFromMap;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_MAP\nvec3 mywayPrior = mywayHasFromMap > 0.5 ? texture2D(mywayFromMap,vMapUv).rgb : mywayFromColor;\ndiffuseColor.rgb = mix(mywayPrior,diffuseColor.rgb,mywayBlend);\n#endif');shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * mywayFill;\nfloat mywayEdge = pow(1.0 - clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0),3.0);\noutgoingLight += vec3(mywayEdge * mywayRim);\nif(mywayReveal<1.0){\nfloat edge104 = mix(-1.14,1.14,mywayReveal);\nfloat amount104 = 1.0-smoothstep(edge104-0.13,edge104+0.13,normal.y);\nvec3 violet104 = mix(vec3(0.12,0.055,0.32),vec3(0.53,0.38,0.94),clamp(0.48+normal.y*0.31-normal.x*0.21+normal.z*0.20,0.0,1.0));\noutgoingLight = mix(violet104,outgoingLight,amount104);\n}\n#include <opaque_fragment>');};
  m.customProgramCacheKey=()=> 'myway-surface-light-v3';m.needsUpdate=true;invalidate();return()=>{m.onBeforeCompile=previous;m.customProgramCacheKey=previousKey;m.needsUpdate=true;};},[surfaceLight,invalidate]);
 const initial=useRef<LearningTopic['position']>([...topic.position]);
 const target=useMemo(()=>vector(topic),[topic.position]);
 const current=useRef(vector(topic));const shown=useRef(vector(topic));
 const baseRadius=radiusFor(selected,focused,anyFocus);const bodyRadius=useRef(baseRadius*.58);
 const opacity=useRef(1),labelOpacity=useRef(0);
 // Original subtle white semantic-migration trail, with a single reusable two-point
 // GPU buffer per sphere. Hidden when idle; never recreate geometry on a frame.
 const trail=useMemo(()=>{const geometry=new THREE.BufferGeometry();const positions=new THREE.BufferAttribute(new Float32Array(6),3).setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('position',positions);const material=new THREE.LineBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,depthTest:false});const line=new THREE.Line(geometry,material);line.visible=false;line.frustumCulled=false;return {geometry,positions,material,line};},[]);
 const trailGoal=useRef(vector(topic)),trailOpacity=useRef(0);
 const phase=useMemo(()=>[...topic.id].reduce((s,c)=>s+c.charCodeAt(0),0)%31,[topic.id]);
 const scratch=useMemo(()=>({p:new THREE.Vector3(),other:new THREE.Vector3(),ray:new THREE.Vector3(),toOther:new THREE.Vector3(),closest:new THREE.Vector3()}),[]);
 useEffect(()=>{bodies.set(topic.id,{position:shown.current,radius:bodyRadius.current});invalidate();return()=>{bodies.delete(topic.id);};},[bodies,topic.id,invalidate]);
 useEffect(()=>{invalidate();},[target,baseRadius,fadeBackground,selected,focused,related,ambient,fillLight,rimLight,backgroundOpacity,artworkKnown,hasArtwork,invalidate]);
 useEffect(()=>()=>{gl.domElement.style.cursor='default';},[gl]);
 useEffect(()=>()=>{trail.geometry.dispose();trail.material.dispose();},[trail]);
 useEffect(()=>{
  if(trailGoal.current.distanceToSquared(target)<1e-10)return;
  trailGoal.current.copy(target);const from=current.current;
  if(from.distanceTo(target)<.14){trailOpacity.current=0;trail.line.visible=false;return;}
  trail.positions.setXYZ(0,from.x,from.y,from.z);trail.positions.setXYZ(1,target.x,target.y,target.z);trail.positions.needsUpdate=true;
  trailOpacity.current=focused?.62:anyFocus?.42:.72;trail.material.opacity=trailOpacity.current;trail.line.visible=true;invalidate();
 },[target,trail,focused,anyFocus,invalidate]);
 useFrame((_,dt)=>{
  if(paused||document.hidden||!group.current||!mesh.current||!material.current)return;
  let anim=false;
  const pos=current.current;pos.lerp(target,cameraAlpha(dt,.009));if(pos.distanceToSquared(target)<.0001)pos.copy(target);else anim=true;
  if(trailOpacity.current>0){trailOpacity.current*=Math.pow(pos.distanceTo(target)<.04?.982:.985,60*Math.min(.1,dt));if(trailOpacity.current<.012)trailOpacity.current=0;trail.material.opacity=trailOpacity.current;trail.line.visible=trailOpacity.current>0;if(trail.line.visible)anim=true;}
  shown.current.copy(pos);
  if(ambient){const angle=performance.now()*.00062+phase;shown.current.x+=Math.sin(angle*.71)*.012;shown.current.y+=Math.sin(angle)*.045;shown.current.z+=Math.cos(angle*.53)*.012;}
  group.current.position.copy(shown.current);
  bodyRadius.current+=(baseRadius-bodyRadius.current)*cameraAlpha(dt,.075);if(Math.abs(baseRadius-bodyRadius.current)<.001)bodyRadius.current=baseRadius;else anim=true;
  mesh.current.scale.setScalar(bodyRadius.current);const body=bodies.get(topic.id);if(body){body.radius=bodyRadius.current;body.active=selected||focused;}
  const desiredOpacity=fadeBackground&&anyFocus&&!focused?backgroundOpacity/100:1;
  opacity.current+=(desiredOpacity-opacity.current)*damp(dt,8);if(Math.abs(desiredOpacity-opacity.current)<.003)opacity.current=desiredOpacity;else anim=true;
  const mat=material.current;mat.opacity=opacity.current;mat.color.set(mat.map?'#ffffff':selected?'#ddd6fe':'#b7a8ee');mat.emissive.set(mat.map?'#000000':focused?'#a78bfa':selected?'#8b5cf6':'#4c3f73');mat.emissiveIntensity=mat.map?0:focused?.42:selected?.28:.12;const transition=mat.userData.artworkTransition;const amount=transition?THREE.MathUtils.clamp((performance.now()-transition.started)/900,0,1):1;surfaceLight.blend.value=amount*amount*(3-2*amount);surfaceLight.fromMap.value=transition?.from??mat.map;surfaceLight.hasFromMap.value=transition?.from?1:0;if(transition)surfaceLight.fromColor.value.copy(transition.color);if(amount<1)anim=true;const light=lightingFor(mat.map?.userData.artworkLuminance??.25,fillLight,rimLight);surfaceLight.fill.value=mat.map?light.fill:0;surfaceLight.rim.value=mat.map?light.rim:0;const transparent=opacity.current<.999;
  const reduced104=(!!generation104||surfaceLight.reveal.value<1)&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const progress104=generation104?(mat.map?reveal104(generation104.phase,generation104.started104?Date.now()-generation104.started104:performance.now()-clock104.current.since,generation104.expected104):0):1;
  const reveal=surfaceLight.reveal;
  if(generation104)reveal.value=reduced104?(progress104>0?.5:0):progress104;
  else if(reveal.value<1){
   reveal.value=reduced104?1:Math.min(1,reveal.value+Math.min(.1,dt)*1.8);
   if(reveal.value<1)anim=true
  }
  if(mat.transparent!==transparent){mat.transparent=transparent;mat.needsUpdate=true;}
  if(anim)invalidate();
 },-2);
 useFrame((_,dt)=>{
  if(paused||document.hidden||!group.current)return;
  let anim=false;
  // Labels are anchored in screen space, as in the original space, not at a fixed world-space height.
  const el=label.current;
  if(el){
   const distance=camera.position.distanceTo(shown.current),perspective=camera as THREE.PerspectiveCamera;
   const pixels=size.height*.5/Math.tan(THREE.MathUtils.degToRad(perspective.fov)*.5)*perspective.zoom;
   const screenRadius=pixels*bodyRadius.current/Math.max(.01,distance);
   if(readyMarker.current){readyMarker.current.style.transform=`translate3d(${Math.min(115,Math.max(20,screenRadius*.72))}px,${-Math.min(115,Math.max(20,screenRadius*.72))}px,0)`;}
   const prominent=selected||focused,offset=Math.min(112,Math.max(34,screenRadius*.86+22))+(prominent?18:0);
   const projected=scratch.p.copy(shown.current).project(camera);
   // Direct adaptation of original TopicLabel: view drag, screen/ray occlusion,
   // distance-relative fade, active close-up redundancy and eased opacity.
   const force=!!scan.current.labelIds?.has(topic.id)&&(scan.current.dragging||performance.now()<scan.current.until);
   const show=projected.z>-1&&projected.z<1&&!entering&&(!!generation104||!(prominent&&screenRadius>=44))&&(!scan.current.dragging||force);
   let occlusion=0;
   if(show&&distance>.001){const x=projected.x*size.width/2,y=projected.y*size.height/2+offset;
    const ray=scratch.ray.copy(shown.current).sub(camera.position).multiplyScalar(1/distance);
    for(const [id,other] of bodies){if(id===topic.id)continue;
     const toOther=scratch.toOther.copy(other.position).sub(camera.position),d=toOther.length(),along=toOther.dot(ray);
     const between=along>.08&&along<distance-.08&&d<distance-.08;
     const nearActive=other.active&&d<=other.radius*2.2&&distance>d+.08;
     if(between||nearActive){const p=scratch.other.copy(other.position).project(camera);
      if(p.z>-1&&p.z<1){const r=pixels*other.radius*1.12/Math.max(.01,d)+(other.active?18*1.9:18);
       const separation=Math.hypot(x-p.x*size.width/2,y-p.y*size.height/2);
       if(separation<=r){occlusion=1;break;}
       occlusion=Math.max(occlusion,THREE.MathUtils.clamp((r+44-separation)/44,0,1));
      }
     }
     if(between){const closest=scratch.closest.copy(camera.position).addScaledVector(ray,along),perp=other.position.distanceTo(closest),r=other.radius*1.14;
      if(perp<r+.48){const radial=THREE.MathUtils.clamp((r+.48-perp)/.48,0,1),depth=THREE.MathUtils.clamp((distance-along)/Math.max(1,distance*.35),.35,1);occlusion=Math.max(occlusion,radial*depth);}
     }
     if(occlusion>=.995){occlusion=1;break;}
    }
   }
   const distanceFade=1-THREE.MathUtils.clamp((distance-bodyRadius.current*4.2)/Math.max(1,bodyRadius.current*(18-4.2)),0,1);
   const depthFade=THREE.MathUtils.lerp(prominent?.84:.68,1,distanceFade);
   const base=force?(prominent?.98:.88):selected?.96:focused?.9:.78;
   const occ=occlusion>=.995?0:1-occlusion*(1-.34);
   // Preserve the original active-label minimum except when geometrically hidden.
   const desired=show&&occ>0?Math.max(prominent?.78:0,base*depthFade*occ):0;
   labelOpacity.current+=(desired-labelOpacity.current)*cameraAlpha(dt,desired>labelOpacity.current?.18:.24);if(Math.abs(desired-labelOpacity.current)<.005)labelOpacity.current=desired;else anim=true;
   el.style.opacity=String(labelOpacity.current);el.style.transform=`translate3d(0,${-(show?offset:offset-2)}px,0) scale(${show&&prominent?1.04:.98})`;
  }
  if(anim)invalidate();
 },-.5);
 const readyMarker=useRef<HTMLButtonElement>(null);
 const click=(e:ThreeEvent<MouseEvent>)=>{if(e.nativeEvent.button!==0)return;e.stopPropagation();if(!locked&&e.delta<=8)onClickTopic(topic.id,e.nativeEvent.clientX,e.nativeEvent.clientY);};
 return <><primitive object={trail.line}/><group ref={group} position={initial.current}>
  <mesh ref={mesh} renderOrder={10} scale={baseRadius*.58} onContextMenu={e=>{if(!context103)return;e.stopPropagation();e.nativeEvent.preventDefault();context103(topic.id,e.nativeEvent.clientX,e.nativeEvent.clientY)}} onClick={click} onPointerOver={e=>{e.stopPropagation();gl.domElement.style.cursor='pointer';}} onPointerOut={()=>{gl.domElement.style.cursor='default';}}>
   <sphereGeometry args={[1,QUALITY[quality].segments,QUALITY[quality].segments]}/><meshStandardMaterial ref={material} color={selected?'#ddd6fe':'#b7a8ee'} emissive={focused?'#a78bfa':selected?'#8b5cf6':'#4c3f73'} emissiveIntensity={focused?.42:selected?.28:.12} roughness={.88} metalness={0} opacity={1} depthWrite depthTest/>
   {(selected||focused)&&<mesh scale={1.025} renderOrder={9} raycast={()=>null}><sphereGeometry args={[1,32,32]}/><meshBasicMaterial color='#b9d9f4' side={THREE.BackSide} transparent opacity={.34} depthWrite={false}/></mesh>}
  </mesh>
  <Html center position={[0,0,0]} style={{pointerEvents:'none'}} zIndexRange={[20,0]}><div ref={label} style={{opacity:0}} className={`mw2-sphere-label${selected||focused?' mw2-sphere-label-selected':''}`}>{topic.title}</div></Html>
  {ready&&!entering&&<Html center position={[0,0,0]} zIndexRange={[24,21]} style={{pointerEvents:'none'}}><button ref={readyMarker} type="button" className="mw2-ready-marker" aria-label={`${topic.title}: new chapter ready`} title="New chapter ready" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(!locked)onReady();}}>✦</button></Html>}
  {discoveryOverlay&&<Html center position={[0,0,0]} zIndexRange={[8,7]} style={{pointerEvents:"none"}}>{discoveryOverlay}</Html>}
 </group></>;
}
// Fixed topology, mutable position buffers. No TubeGeometry/material allocation
// inside useFrame; radius and color changes use existing meshes and buffers.
const SIDES=8,STEPS=48;
function makeTube(){
 const g=new THREE.BufferGeometry();const positions=new Float32Array((STEPS+1)*(SIDES+1)*3),indices:number[]=[];
 for(let i=0;i<STEPS;i++){
  for(let j=0;j<SIDES;j++){const a=i*(SIDES+1)+j,b=a+SIDES+1;indices.push(a,a+1,b,b,a+1,b+1);}
 }
 g.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));g.setIndex(indices);return g;
}
function updateTube(g:THREE.BufferGeometry,start:THREE.Vector3,end:THREE.Vector3,control:THREE.Vector3,radius:number){
 const attr=g.getAttribute('position'),p=new THREE.Vector3(),tangent=new THREE.Vector3(),normal=new THREE.Vector3(),binormal=new THREE.Vector3(),d1=control.clone().sub(start),d2=end.clone().sub(control);
 // Quadratic curves are planar. Use a constant plane normal so the tube never twists
 // abruptly when a tangent crosses a vertical-axis threshold.
 normal.crossVectors(d1,d2);if(normal.lengthSq()<1e-10){tangent.copy(end).sub(start).normalize();normal.set(0,1,0);if(Math.abs(tangent.y)>.93)normal.set(1,0,0);normal.addScaledVector(tangent,-normal.dot(tangent));}normal.normalize();
 for(let i=0;i<=STEPS;i++){const t=i/STEPS,q=1-t;p.copy(start).multiplyScalar(q*q).addScaledVector(control,2*q*t).addScaledVector(end,t*t);tangent.copy(d1).multiplyScalar(q).addScaledVector(d2,t).normalize();binormal.crossVectors(tangent,normal).normalize();
  for(let j=0;j<=SIDES;j++){const a=j/SIDES*Math.PI*2,c=Math.cos(a)*radius,s=Math.sin(a)*radius;attr.setXYZ(i*(SIDES+1)+j,p.x+normal.x*c+binormal.x*s,p.y+normal.y*c+binormal.y*s,p.z+normal.z*c+binormal.z*s);}
 }attr.needsUpdate=true;g.computeBoundingSphere();
}
// Original endpoint stencil masking, with one independent bit per visible arc.
// Masks write only their own bit; tubes TEST that bit but never change stencil.
// This avoids cross-arc mask collisions when several connections share a sphere.
const endpointMaskScale=1.012;
function endpointOccludes(origin:THREE.Vector3,point:THREE.Vector3,center:THREE.Vector3,radius:number){
 const ray=point.clone().sub(origin),offset=center.clone().sub(origin),rr=radius*radius,ss=ray.lengthSq();
 if(ss<1e-12)return false;
 const end=point.clone().sub(center);if(end.lengthSq()<rr)return true;
 if(offset.lengthSq()<=rr)return false;
 const t=offset.dot(ray)/ss;if(t<=0||t>=1)return false;
 return offset.addScaledVector(ray,-t).lengthSq()<rr;
}
const endpointBlendFraction=.18;
function endpointColor(isActive:boolean,anyFocus:boolean){return isActive?'#ead7ff':anyFocus?'#a1a1aa':'#d4d4d8';}
function applyArcColors(g:THREE.BufferGeometry,start:string,middle:string,end:string){
 let attr=g.getAttribute('color');
 if(!attr){attr=new THREE.BufferAttribute(new Float32Array((STEPS+1)*(SIDES+1)*3),3).setUsage(THREE.DynamicDrawUsage);g.setAttribute('color',attr);}
 const a=new THREE.Color(start),b=new THREE.Color(middle),c=new THREE.Color(end),v=new THREE.Color();
 for(let i=0;i<=STEPS;i++){const u=i/STEPS;v.copy(b);if(u<endpointBlendFraction)v.copy(a).lerp(b,u/endpointBlendFraction);else if(u>1-endpointBlendFraction)v.lerp(c,(u-(1-endpointBlendFraction))/endpointBlendFraction);for(let j=0;j<=SIDES;j++)attr.setXYZ(i*(SIDES+1)+j,v.r,v.g,v.b);}
 attr.needsUpdate=true;
}
type ArcVariant='default'|'scanner'|'settled_scan';
// Shared roots have no calibrated legacy strength. Use one neutral visual weight,
// never infer relationship certainty from thickness, opacity or embedding score.
const arcStrength=.5;
function arcWidth(variant:ArcVariant){const s=Math.pow(arcStrength,.52);const [lo,hi]=variant==='scanner'?[.038,.135]:variant==='settled_scan'?[.034,.112]:[.014,.058];return lo+(hi-lo)*s;}
function arcOpacity(variant:ArcVariant,focused:boolean,legibility:number,visible:boolean){if(!visible)return 0;const boost=variant==='scanner'?.18:variant==='settled_scan'?.1:0;return Math.min(.45,.18+boost+arcStrength*.32+(focused?.12:0))*Math.max(variant==='default'?0:.42,legibility);}
function RootArc({edge,from,to,bodies,active,anyFocus,variant,stencilBit,paused,locked,onChoose}:{edge:RootEdge;from:LearningTopic;to:LearningTopic;bodies:Bodies;active:string|null;anyFocus:boolean;variant:ArcVariant;stencilBit:number;paused:boolean;locked:boolean;onChoose:(id:string)=>void}){
 const group=useRef<THREE.Group>(null),material=useRef<THREE.MeshBasicMaterial>(null),alpha=useRef(0);const {camera,size,invalidate,gl}=useThree();
 const maskA=useRef<THREE.Mesh>(null),maskB=useRef<THREE.Mesh>(null);
 const geometry=useMemo(()=>{const g=makeTube();applyArcColors(g,'#ead7ff','#7BAFD4','#d4d4d8');return g;},[]);const hit=useMemo(()=>makeTube(),[]);
 const maskGeometry=useMemo(()=>new THREE.SphereGeometry(1,32,32),[]);
 const maskProps={colorWrite:false,depthWrite:false,depthTest:true,stencilWrite:true,stencilRef:stencilBit,stencilWriteMask:stencilBit,stencilFuncMask:stencilBit,stencilFunc:THREE.AlwaysStencilFunc,stencilFail:THREE.KeepStencilOp,stencilZFail:THREE.KeepStencilOp,stencilZPass:THREE.ReplaceStencilOp} as const;
 const masked=(e:ThreeEvent<MouseEvent|PointerEvent>)=>{const a=bodies.get(from.id),b=bodies.get(to.id);return !a||!b||endpointOccludes(e.ray.origin,e.point,a.position,a.radius*endpointMaskScale)||endpointOccludes(e.ray.origin,e.point,b.position,b.radius*endpointMaskScale);};
 const state=useMemo(()=>({a:new THREE.Vector3(Infinity,0,0),b:new THREE.Vector3(Infinity,0,0),width:-1,p:new THREE.Vector3(),q:new THREE.Vector3(),control:new THREE.Vector3()}),[]);
 useEffect(()=>()=>{geometry.dispose();hit.dispose();maskGeometry.dispose();},[geometry,hit,maskGeometry]);
 // Original center-to-center vertex-color gradient; no per-fragment silhouette shader.
 useEffect(()=>{applyArcColors(geometry,endpointColor(active===from.id,anyFocus),'#7BAFD4',endpointColor(active===to.id,anyFocus));invalidate();},[geometry,active,anyFocus,from.id,to.id,invalidate]);
 useFrame((_,dt)=>{
  if(paused||document.hidden||!group.current||!material.current||!maskA.current||!maskB.current)return;
  const a=bodies.get(from.id),b=bodies.get(to.id);if(!a||!b){group.current.visible=false;return;}
  const distance=a.position.distanceTo(b.position);if(distance<=a.radius+b.radius+.02){group.current.visible=false;return;}
  maskA.current.position.copy(a.position);maskA.current.scale.setScalar(a.radius*endpointMaskScale);
  maskB.current.position.copy(b.position);maskB.current.scale.setScalar(b.radius*endpointMaskScale);
  const width=arcWidth(variant);
  if(state.a.distanceToSquared(a.position)>1e-8||state.b.distanceToSquared(b.position)>1e-8||state.width!==width){
   state.a.copy(a.position);state.b.copy(b.position);state.width=width;
   const lift=THREE.MathUtils.clamp(distance*.18,.9,4.8)*(.82+arcStrength*.18);state.control.copy(a.position).lerp(b.position,.5);state.control.y+=lift;
   updateTube(geometry,a.position,b.position,state.control,width);updateTube(hit,a.position,b.position,state.control,Math.max(.13,width));
  }
  const p=state.p.copy(a.position).project(camera),q=state.q.copy(b.position).project(camera);const px=Math.hypot((p.x-q.x)*size.width/2,(p.y-q.y)*size.height/2),screenMax=Math.max(size.width,size.height);
  const visible=p.z>-1&&p.z<1&&q.z>-1&&q.z<1;
  const legibility=visible?THREE.MathUtils.clamp((px-54)/54,0,1)*THREE.MathUtils.clamp((screenMax*.82-px)/Math.max(1,screenMax*.22),.18,1):0;
  const desired=arcOpacity(variant,anyFocus,legibility,visible);
  alpha.current+=(desired-alpha.current)*cameraAlpha(dt,desired>alpha.current?.085:.16);if(Math.abs(desired-alpha.current)<.002)alpha.current=desired;else invalidate();
  group.current.visible=alpha.current>.002;material.current.opacity=alpha.current;
 });
 return <group ref={group} visible={false}>
  <mesh ref={maskA} geometry={maskGeometry} renderOrder={18}><meshBasicMaterial {...maskProps}/></mesh>
  <mesh ref={maskB} geometry={maskGeometry} renderOrder={18}><meshBasicMaterial {...maskProps}/></mesh>
  <mesh geometry={geometry} renderOrder={20}><meshBasicMaterial ref={material} color='#ffffff' vertexColors transparent opacity={0} depthTest depthWrite={false} side={THREE.FrontSide} stencilWrite stencilWriteMask={0} stencilFuncMask={stencilBit} stencilRef={stencilBit} stencilFunc={THREE.NotEqualStencilFunc} stencilFail={THREE.KeepStencilOp} stencilZFail={THREE.KeepStencilOp} stencilZPass={THREE.KeepStencilOp}/></mesh>
  <mesh geometry={hit} onClick={e=>{if(alpha.current<.08||locked||masked(e))return;e.stopPropagation();if(e.delta<=6)onChoose(edge.rootId);}} onPointerOver={e=>{if(alpha.current>.08&&!locked&&!masked(e))gl.domElement.style.cursor='pointer';}} onPointerOut={()=>{gl.domElement.style.cursor='default';}}><meshBasicMaterial colorWrite={false} depthWrite={false} transparent opacity={0} side={THREE.DoubleSide}/></mesh>
 </group>;
}
// Original viewpoint scanner: only edges touching the active sphere, projected into
// screen pixels; keep the last scan set on release rather than recomputing during damping.
// Status is a presentation/priority distinction only; it is not a calibrated confidence.
function scannerScore(edge:RootEdge,active:string|null,p:THREE.Vector3,q:THREE.Vector3,width:number,height:number){
 if(!active||(edge.from!==active&&edge.to!==active)||p.z<=-1||p.z>=1||q.z<=-1||q.z>=1)return null;
 const distance=Math.hypot((p.x-q.x)*width/2,(p.y-q.y)*height/2),screenMax=Math.max(width,height);
 const far=Math.max(280,screenMax*.74);if(distance>far)return null;
 const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
 const corridor=clamp((far-distance)/Math.max(1,far-82)),bonus=distance<=82?.2:0;
 const legibility=clamp((distance-54)/54)*clamp((screenMax*.82-distance)/Math.max(1,screenMax*.22),.18,1);
 const priority=edge.status==='supported'?1:.75;
 const score=(priority*.55+corridor*.45+bonus)*Math.max(.22,legibility);
 return score>=(distance>280?.11:.18)?score:null;
}
function RelationshipLayer({edges,topics,bodies,scan,active,anyFocus,selectedRootId,paused,locked,onChoose}:{edges:RootEdge[];topics:LearningTopic[];bodies:Bodies;scan:RefObject<Scan>;active:string|null;anyFocus:boolean;selectedRootId:string|null;paused:boolean;locked:boolean;onChoose:(id:string)=>void}){
 const {camera,size,invalidate}=useThree();const byId=useMemo(()=>new Map(topics.map(t=>[t.id,t])),[topics]);
 const [view,setView]=useState<{ids:string[];scanning:boolean;variant:ArcVariant}>({ids:[],scanning:false,variant:'default'});const last=useRef('');
 const finalScan=useRef<string[]>([]),scanOwner=useRef<string|null>(null),wasDragging=useRef(false);
 const tmp=useMemo(()=>[new THREE.Vector3(),new THREE.Vector3()],[]);
 const byEdge=useMemo(()=>new Map(edges.map(e=>[e.id,e])),[edges]);
 const incident=useMemo(()=>edges.filter(e=>active&&(e.from===active||e.to===active)),[edges,active]);
 useEffect(()=>{invalidate();},[edges,topics,active,selectedRootId,invalidate]);
 useFrame(()=>{
  if(paused||document.hidden)return;
  const dragging=scan.current.dragging,settled=!dragging&&performance.now()<scan.current.until;
  if(scanOwner.current!==active||dragging&&!wasDragging.current){finalScan.current=[];scanOwner.current=active;}
  wasDragging.current=dragging;
  let ids:string[]=[];let scanning=false;
  if(dragging){
   const ranked=incident.flatMap(e=>{const a=bodies.get(e.from),b=bodies.get(e.to);if(!a||!b)return [];
    const p=tmp[0].copy(a.position).project(camera),q=tmp[1].copy(b.position).project(camera);
    const score=scannerScore(e,active,p,q,size.width,size.height);return score===null?[]:[{id:e.id,score}];});
   ranked.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));ids=ranked.slice(0,3).map(r=>r.id);finalScan.current=ids;scanning=true;
  }else if(settled&&finalScan.current.length){
   ids=finalScan.current.filter(id=>incident.some(e=>e.id===id));scanning=ids.length>0;
  }else{
   // Normal view uses active-sphere edges only; explicit root inspection may show its edges.
   const candidates=edges.filter(e=>e.rootId===selectedRootId||incident.includes(e));
   ids=candidates.sort((a,b)=>Number(b.rootId===selectedRootId)-Number(a.rootId===selectedRootId)||Number(b.status==='supported')-Number(a.status==='supported')||a.id.localeCompare(b.id)).slice(0,3).map(e=>e.id);
  }
  const variant:ArcVariant=dragging?'scanner':settled&&scanning?'settled_scan':'default';const key=JSON.stringify([variant,ids,active]);if(key!==last.current){last.current=key;
   const labels=new Set<string>();if(active)labels.add(active);for(const id of ids){const e=byEdge.get(id);if(e){labels.add(e.from);labels.add(e.to);}}
   scan.current.labelIds=labels;setView({ids,scanning,variant});invalidate();}
 });
 const visible=new Set(view.ids);
 return <>{edges.filter(e=>visible.has(e.id)).map((edge,index)=>{const a=byId.get(edge.from),b=byId.get(edge.to);return a&&b?<RootArc key={edge.id} edge={edge} from={a} to={b} bodies={bodies} active={active} anyFocus={anyFocus} variant={view.variant} stencilBit={1<<index} paused={paused} locked={locked} onChoose={onChoose}/>:null;})}</>;
}
// Select immediately; a second left click enters the original sphere even
// when the first click has already started moving the camera. No delayed action.
type ClickSequence={id:string;x:number;y:number;timer:ReturnType<typeof setTimeout>};
const clickWindow=450,anchorRadius=14;
function clearClickSequence(pending:RefObject<ClickSequence|null>){if(pending.current)clearTimeout(pending.current.timer);pending.current=null;}
function atClickAnchor(sequence:ClickSequence|null,x:number,y:number){return !!sequence&&Math.hypot(x-sequence.x,y-sequence.y)<=anchorRadius;}
function handleTopicClick(pending:RefObject<ClickSequence|null>,id:string,x:number,y:number,action:(id:string,kind:'select'|'enter')=>void){
 const previous=pending.current?.id===id&&atClickAnchor(pending.current,x,y)?pending.current:null;
 clearClickSequence(pending);
 if(previous){action(id,'enter');return;}
 pending.current={id,x,y,timer:setTimeout(()=>clearClickSequence(pending),clickWindow)};
 action(id,'select');
}
// Capture the second stationary left click before scene hit-testing: the sphere
// may have moved after selection. Drag, wheel, other buttons and blur cancel.
// Right clicks are left entirely to the normal browser/TrackballControls behavior.
function ClickSequenceInput({pending,onFollowup,locked}:{pending:RefObject<ClickSequence|null>;onFollowup:(id:string,x:number,y:number)=>void;locked:boolean}){
 const {gl,events}=useThree();const callback=useRef(onFollowup);callback.current=onFollowup;
 useEffect(()=>{
  if(locked)return;
  const canvas=gl.domElement;const surface=events.connected instanceof HTMLElement?events.connected:canvas;
  const onSurface=(target:EventTarget|null)=>target===canvas||target===surface||target===canvas.parentElement;
  let down:{id:number;x:number;y:number}|null=null,completed=false;
  const cancel=()=>{down=null;completed=false;clearClickSequence(pending);};
  const pointerDown=(e:PointerEvent)=>{completed=false;if(!onSurface(e.target)||!e.isPrimary||e.button!==0){cancel();return;}if(pending.current&&!atClickAnchor(pending.current,e.clientX,e.clientY))clearClickSequence(pending);down={id:e.pointerId,x:e.clientX,y:e.clientY};};
  const move=(e:PointerEvent)=>{if(down?.id===e.pointerId&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)cancel();};
  const up=(e:PointerEvent)=>{if(down?.id!==e.pointerId)return;completed=e.button===0&&onSurface(e.target)&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<=8;down=null;if(!completed)clearClickSequence(pending);};
  const click=(e:MouseEvent)=>{const valid=completed;completed=false;const prior=pending.current;if(!valid||e.button!==0||!prior||!atClickAnchor(prior,e.clientX,e.clientY))return;e.stopImmediatePropagation();callback.current(prior.id,e.clientX,e.clientY);};
  window.addEventListener('pointerdown',pointerDown,true);window.addEventListener('pointermove',move,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',cancel,true);window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',cancel);surface.addEventListener('wheel',cancel,true);surface.addEventListener('click',click,true);
  return()=>{window.removeEventListener('pointerdown',pointerDown,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',cancel,true);window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',cancel);surface.removeEventListener('wheel',cancel,true);surface.removeEventListener('click',click,true);cancel();};
 },[gl,events.connected,locked,pending]);return null;
}
export function SpaceScene({generation104,context103,persist10=false,artworkKnown,artwork,artworkToken,topics,edges,selectedId,focusedId,selectedRootId,command,locked,paused,quality,ambient,fadeBackground,fillLight,rimLight,backgroundOpacity,onAction,onChooseRoot,onDone,discoveryOverlay,readyTopicIds,onReadyTopic}:{generation104?:Generation104;context103?:(id:string,x:number,y:number)=>void;persist10?:boolean;artworkKnown:boolean;artwork:ArtworkCatalog;artworkToken?:string;topics:LearningTopic[];edges:RootEdge[];selectedId:string|null;focusedId:string|null;selectedRootId:string|null;command:CameraCommand;locked:boolean;paused:boolean;quality:SceneQuality;ambient:boolean;fadeBackground:boolean;fillLight:number;rimLight:number;backgroundOpacity:number;onAction:(id:string,action:'select'|'focus'|'enter')=>void;onChooseRoot:(id:string)=>void;onDone:(command:CameraCommand)=>void;discoveryOverlay?:{topicId:string;node:ReactNode};readyTopicIds:string[];onReadyTopic:(id:string)=>void}){
 const artworkMaterials=useRef<ArtworkMaterials>(new Map());
 const controlsRef=useRef<Controls|null>(null),bodies=useRef<Bodies>(new Map()),scan=useRef<Scan>({dragging:false,until:0});
 const pending=useRef<ClickSequence|null>(null);const actionRef=useRef(onAction);actionRef.current=onAction;
 const lockedRef=useRef(locked);lockedRef.current=locked;
 useEffect(()=>()=>clearClickSequence(pending),[]);
 useEffect(()=>{if(locked)clearClickSequence(pending);},[locked]);
 const topicIdentity=JSON.stringify(topics.map(t=>t.id));
 useEffect(()=>{clearClickSequence(pending);},[topicIdentity]);
 // The initial selection command is expected; unrelated navigation cancels the gesture.
 useEffect(()=>{const p=pending.current;if(p&&(command.topicId!==p.id||(command.kind!=='select'&&command.kind!=='focus')))clearClickSequence(pending);},[command]);
 function onClickTopic(id:string,x:number,y:number){if(lockedRef.current)return;handleTopicClick(pending,id,x,y,(topic,action)=>{if(!lockedRef.current)actionRef.current(topic,action);});}
 const related=useMemo(()=>new Set(edges.filter(e=>e.rootId===selectedRootId||e.from===(focusedId??selectedId)||e.to===(focusedId??selectedId)).flatMap(e=>[e.from,e.to])),[edges,selectedRootId,focusedId,selectedId]);
 return <Canvas onPointerMissed={()=>clearClickSequence(pending)} camera={{position:[0,18,72],fov:50,near:.06,far:2000}} frameloop={paused?'never':'demand'} dpr={[1,QUALITY[quality].dpr]} gl={{antialias:true,stencil:true,powerPreference:'default'}} fallback={<div className='mw2-webgl-fallback'>WebGL is unavailable. You can still select and enter topics using the list.</div>}>
  <color attach='background' args={['#000000']}/><ambientLight intensity={1.1}/><directionalLight position={[5,5,5]} intensity={1.4}/><pointLight position={[-4,-2,4]} intensity={1.2}/>
  <Stars radius={920} depth={520} count={QUALITY[quality].stars} factor={3.15} saturation={0} fade speed={ambient?.24:0}/>
  <TrackballControls ref={controlsRef} makeDefault noPan minDistance={.06} maxDistance={520} rotateSpeed={3.2} zoomSpeed={1.2} dynamicDampingFactor={.11} staticMoving={false}/>
  <ClickSequenceInput pending={pending} onFollowup={onClickTopic} locked={locked}/>
  <WakeOnInput paused={paused} ambient={ambient} controlsRef={controlsRef} scan={scan}/>
  <CameraMotion persist10={persist10} topics={topics} command={command} controlsRef={controlsRef} onDone={onDone} paused={paused} bodies={bodies.current} selectedId={selectedId} focusedId={focusedId}/>
  {topics.map(topic=><Sphere generation104={generation104&&(topic.activeExperienceId===generation104.topic||topic.id==='local-'+generation104.topic)?generation104:undefined} context103={context103} key={topic.id} artworkKnown={artworkKnown} hasArtwork={!!(topic.activeExperienceId&&artwork[topic.activeExperienceId])} artworkMaterials={artworkMaterials.current} topic={topic} selected={selectedId===topic.id} focused={focusedId===topic.id} anyFocus={focusedId!==null} fadeBackground={fadeBackground} fillLight={fillLight} rimLight={rimLight} backgroundOpacity={backgroundOpacity} quality={quality} ambient={ambient} bodies={bodies.current} scan={scan} related={related.has(topic.id)} paused={paused} locked={locked} entering={locked&&command.kind==='enter'} onClickTopic={onClickTopic} ready={readyTopicIds.includes(topic.id)} onReady={()=>onReadyTopic(topic.id)} discoveryOverlay={discoveryOverlay?.topicId===topic.id?discoveryOverlay.node:undefined}/>)}
  <ArtworkTextures topics={topics} catalog={artwork} token={artworkToken} materials={artworkMaterials.current} bodies={bodies.current} quality={quality} selectedId={selectedId} focusedId={focusedId} paused={paused}/>
  <RelationshipLayer edges={edges} topics={topics} bodies={bodies.current} scan={scan} active={focusedId??selectedId} anyFocus={focusedId!==null} selectedRootId={selectedRootId} paused={paused} locked={locked} onChoose={id=>{clearClickSequence(pending);onChooseRoot(id);}}/>
 </Canvas>;
}

