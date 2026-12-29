'use client';
import {useEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {paint102} from './topic-art.mjs';
import {jpeg101,local102,stats101} from './texture-cache.mjs';
import * as THREE from 'three';
import {ArtworkPool,planContinuity,budgetFor,type ArtworkRequest} from './artwork-budget.mjs';
import type {LearningTopic} from '@/lib/learning-space-v2/space-core.mjs';
export type ArtworkDescriptor={id:string;name:string;kind:'model-b'|'authored'|'local102';widths:number[];digests?:Record<number,string>;versions?:Omit<ArtworkDescriptor,'versions'>[]};
export type ArtworkCatalog=Record<string,ArtworkDescriptor>;
export type ArtworkMaterials=Map<string,THREE.MeshStandardMaterial>;
const base='http://127.0.0.1:8880/live/';
async function loadTexture(x:ArtworkRequest,token:string,signal:AbortSignal,hash?:string){
 const b=x.id.startsWith('surface102-')
  ?await local102(x.key,signal,()=>paint102(x.id,x.width,signal))
  :await jpeg101(hash,signal,async()=>{
 const viaCF=token.startsWith('cf1052:');
 const headers:Record<string,string>=viaCF?{'X-MyWay':token.slice(7)}:{'x-myway-live-token':token};
 const r=await fetch((viaCF?'http://127.0.0.1:3006/cf/':base)+'artwork-texture?id='+encodeURIComponent(x.id)+'&width='+x.width,{signal,headers,cache:'no-store'});if(!r.ok||r.headers.get('content-type')!=='image/jpeg')throw Error('Artwork unavailable');const b=await r.blob();if(b.size>24*1024*1024)throw Error('Oversize texture');return b});signal.throwIfAborted();const decodeStart=performance.now();const url=URL.createObjectURL(b);try{const image=new Image();image.src=url;await image.decode();if(signal.aborted||image.naturalWidth!==x.width||image.naturalHeight!==x.width/2)throw Error('Stale or invalid texture');const t=new THREE.Texture(image);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;try{const c=document.createElement('canvas');c.width=32;c.height=16;const ctx=c.getContext('2d');if(ctx){ctx.drawImage(image,0,0,32,16);const d=ctx.getImageData(0,0,32,16).data;const lin=(v:number)=>{const x=v/255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);};let total=0;for(let i=0;i<d.length;i+=4)total+=.2126*lin(d[i])+.7152*lin(d[i+1])+.0722*lin(d[i+2]);t.userData.artworkLuminance=total/(d.length/4);}}catch{/* Lighting uses a safe default if sampling is unavailable. */}stats101.decodeMs+=performance.now()-decodeStart;stats101.loaded++;return t;}finally{URL.revokeObjectURL(url);}
}
const setMap=(m:THREE.MeshStandardMaterial,t:THREE.Texture|null)=>{if(m.map!==t){m.map=t;m.needsUpdate=true;}if(t){m.color.set('#ffffff');m.emissive.set('#000000');m.emissiveIntensity=0;}};
export function ArtworkTextures({topics,catalog,token,materials,bodies,quality,selectedId,focusedId,paused}:{topics:LearningTopic[];catalog:ArtworkCatalog;token?:string;materials:ArtworkMaterials;bodies:Map<string,{position:THREE.Vector3;radius:number}>;quality:string;selectedId:string|null;focusedId:string|null;paused:boolean}){
 const hashes=useRef(new Map<string,string>()),visible101=useRef(new Set<string>()),started=useRef<number|null>(null);
 const {gl,camera,size,invalidate}=useThree();const pool=useRef<ArtworkPool<THREE.Texture>|null>(null),last=useRef(0),current=useRef(new Map<string,ArtworkRequest>()),fallback=useRef(new Map<string,ArtworkRequest>()),displayed=useRef(new Map<string,ArtworkRequest>()),scratch=useRef(new THREE.Vector3()),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{
  const next=new Map<string,string>();
  for(const a of Object.values(catalog))for(const w of a.widths){
   const hash=a.digests?.[w];if(hash)next.set(a.id+':'+w,hash)
  }
  // A republished width may keep its artwork ID. Release the old maps before reuse.
  if([...next].some(([key,hash])=>hashes.current.has(key)&&hashes.current.get(key)!==hash)){
   pool.current?.update(new Map<string,ArtworkRequest>());
   for(const m of materials.values()){delete m.userData.artworkTransition;setMap(m,null)}
   displayed.current.clear();last.current=0;invalidate()
  }
  hashes.current=next;
 },[catalog,materials,invalidate]);

 useEffect(()=>()=>{if(timer.current!==null)clearTimeout(timer.current);},[]);
 useEffect(()=>{if(!token)return;const p=new ArtworkPool<THREE.Texture>(async(x,s)=>{
  const start=performance.now();started.current??=start;
  try{
   const t=await loadTexture(x,token,s,hashes.current.get(x.key));
   stats101.firstMs??=performance.now()-(started.current??start);
   return t
  }catch(e){if(!s.aborted)stats101.failed++;throw e}
 },t=>t.dispose(),invalidate);pool.current=p;last.current=0;invalidate();return()=>{for(const m of materials.values()){delete m.userData.artworkTransition;setMap(m,null);}p.close();pool.current=null;current.current.clear();fallback.current.clear();displayed.current.clear();};},[token,materials,invalidate]);
 useEffect(()=>{last.current=0;invalidate();},[catalog,topics,quality,selectedId,focusedId,paused,invalidate]);
 useFrame(()=>{const p=pool.current;if(!p||paused||document.hidden)return;const now=performance.now();if(now-last.current>=100||last.current===0){if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}last.current=now;const perspective=camera as THREE.PerspectiveCamera;const factor=size.height*gl.getPixelRatio()*.5/Math.tan(THREE.MathUtils.degToRad(perspective.fov)*.5)*perspective.zoom;
 const items=topics.flatMap(t=>{const b=bodies.get(t.id),a=t.source==='learner'?catalog[t.activeExperienceId??t.id.replace(/^local-/,'')]:null;if(!a||!b||!materials.has(t.id))return [];const distance=camera.position.distanceTo(b.position),r=factor*b.radius/Math.max(.01,distance);const projected=scratch.current.copy(b.position).project(camera);const marginX=2*r/(size.width*gl.getPixelRatio()),marginY=2*r/(size.height*gl.getPixelRatio());return [{topicId:t.id,artworkId:a.id,widths:a.widths,pixels:r*2,visible:projected.z>-1&&projected.z<1&&Math.abs(projected.x)<=1+marginX&&Math.abs(projected.y)<=1+marginY,selected:t.id===(focusedId??selectedId)}];});
 visible101.current=new Set(items.filter(x=>x.selected||x.visible).map(x=>x.topicId));
 const next=planContinuity(items,quality,gl.capabilities.maxTextureSize,budgetFor(quality),current.current);current.current=next.detail;fallback.current=next.base;
 }else if(timer.current===null){timer.current=setTimeout(()=>{timer.current=null;if(!document.hidden)invalidate();},Math.max(1,100-(now-last.current)));}
 // Visible previews, visible detail, then offscreen previews.
 const active=current.current,bases=fallback.current,combined=new Map<string,ArtworkRequest>();
 for(const [id,x] of bases)if(visible101.current.has(id))combined.set('base:'+id,x);
 for(const [id,x] of active)combined.set('detail:'+id,x);
 for(const [id,x] of bases)if(!visible101.current.has(id))combined.set('base:'+id,x);
 const unique=new Map([...combined.values()].map(x=>[x.key,x.bytes]));let bytes=[...unique.values()].reduce((a,b)=>a+b,0);
 // A transition holds the previous map only within the same shared budget.
 const retain=(id:string,x:ArtworkRequest)=>{const extra=unique.has(x.key)?0:x.bytes;if(bytes+extra>budgetFor(quality)||x.width>gl.capabilities.maxTextureSize)return false;combined.set(id,x);if(extra){unique.set(x.key,extra);bytes+=extra;}return true;};
 for(const [id,m] of materials){const wanted=active.get(id),base=bases.get(id),prev=displayed.current.get(id),loaded=wanted?p.get(wanted.key):null,low=base?p.get(base.key):null;
  const transition=m.userData.artworkTransition;if(transition){if(now-transition.started>=900|| (transition.request&&!retain('fade:'+id,transition.request))){delete m.userData.artworkTransition;}else invalidate();}
  const old=prev?p.get(prev.key):null,next=loaded&&wanted?wanted:low&&base?base:null,nextMap=loaded??low;
  // Keep prior artwork while its replacement loads; detail swaps within one design are not art changes.
  if(prev&&old&&((!next&&!!base)||(wanted&&!loaded&&prev.id===wanted.id&&prev.width>=(base?.width??0)))&&retain('retain:'+id,prev)){setMap(m,old);continue;}
  if(next&&nextMap){if(!prev||prev.id!==next.id){delete m.userData.artworkTransition;const keep=prev&&old&&retain('fade:'+id,prev);if(!prev||keep){m.userData.artworkTransition={started:now,from:keep?old:null,request:keep?prev:null,color:m.color.clone()};invalidate();}}setMap(m,nextMap);displayed.current.set(id,next);continue;}
  setMap(m,null);delete m.userData.artworkTransition;displayed.current.delete(id);
 }
 p.update(combined);
 for(const id of displayed.current.keys())if(!materials.has(id))displayed.current.delete(id);
 },-1.6);
 return null;
}
