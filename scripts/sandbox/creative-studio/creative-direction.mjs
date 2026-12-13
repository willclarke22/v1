// Studio-only creative objective; production B is not modified.
import {creatorPrompt,CREATOR_IDENTITY,CREATOR_VERSION} from '../learning-intelligence/r681/unified-creator.mjs';
import {X_NATIVE_CONTRACT} from '../learning-intelligence/r681/r694a3-role-prompts.mjs';
import {LIVE_EXPLORATION_CONTRACT} from '../learning-intelligence/r681/creative-prompts.mjs';
import {renderingCapabilities} from '../learning-intelligence/r681/render-capabilities.mjs';
export const FILM_OBJECTIVE=`Create a cinematographically exceptional, engaging, interactive film that accurately answers what the learner wants to understand.

Tell the story through what happens on screen. Make every narrated moment visually come alive, using whatever tools are at your disposal.`;
export const MINIMAL_OBJECTIVE=`You are an exceptional animated filmmaker.

Create a visually stunning, factually accurate and interactive film that answers what the user wants to understand. Tell the story through the visuals themselves. Use the entire screen as your canvas and bring every moment to life.

Use any of the available tools to realize your creative vision.`;
export const MINIMAL_VERSION='r6952b-minimal-film-v1';
export const DIRECTION_VERSION='r6952a-movie-first-v1';
export const CUSTOM_LIMIT=4000;
export function selectDirection(x){
 const mode=x.creative_direction??'original';
 if(!['original','film','custom','minimal'].includes(mode))throw Error('Invalid creative direction');
 if(mode==='custom'||(mode==='minimal'&&x.custom_prompt!==undefined&&x.custom_prompt!=='')){
  if(typeof x.custom_prompt!=='string'||!x.custom_prompt.trim()||x.custom_prompt.length>CUSTOM_LIMIT||x.custom_prompt.includes('\u0000'))throw Error('Custom creative prompt must contain 1–4000 characters');
 }else if(x.custom_prompt!==undefined&&x.custom_prompt!=='')throw Error('Custom prompt supplied without custom mode');
 return {creative_direction:mode,creative_objective:mode==='original'?CREATOR_IDENTITY:mode==='film'?FILM_OBJECTIVE:mode==='minimal'?(x.custom_prompt?.trim()||MINIMAL_OBJECTIVE):x.custom_prompt.trim(),creative_prompt_version:mode==='original'?CREATOR_VERSION:mode==='minimal'?MINIMAL_VERSION:DIRECTION_VERSION};
}
const DELIVERY=`Return a single complete visual experience in the supplied JSON schema, with your own narration and implementation. Use 1–24 narration cues, unique IDs, nonempty speech at most 2400 characters per cue. Cue and adaptive IDs begin with a letter, then letters, digits, underscores or hyphens, at most 40 characters. Title nonempty; teaching_intent, visual_direction, evidence_opportunity and continuation_intent each at most 6000 characters. Up to four optional adaptive_points, each unique id, existing narration cue_id and nonempty purpose at most 1200 characters. Use an empty list if none. Do not reveal an independent task's answer before its attempt. Host controls continuation; Studio does not automatically call a model. No artwork or assessment requested.`;
const RUNTIME=X_NATIVE_CONTRACT.replace("using B's exact cue IDs",'using your returned narration cue IDs').replace("Implement B's declared adaptive points",'Implement your declared adaptive points').replace('Animation must respect host playback and seeking.','Instructional progression must respect host playback and seeking; bounded independent world animation may remain responsive during exploration holds.');
export function directionPrompt(d){
 if(d.creative_direction==='original')return creatorPrompt()+'\nCreative Studio experiment: teach the supplied learner request. No assessment or artwork generation is requested. Use the actual available resources. Prefer a visual experience where useful; do not invent learner evidence.';
 return d.creative_objective+'\n\n--- Technical runtime reference (mandatory regardless of creative objective) ---\n'+DELIVERY+'\n\n'+RUNTIME+'\n\n'+LIVE_EXPLORATION_CONTRACT+'\nFor narrated cues the host queues an automatic exploration hold until the current audio has actually finished. Keep the current cue interactive at its final state; do not estimate an early audio cutoff.\nActual available resources: '+JSON.stringify({...renderingCapabilities(),external_assets:false});
}
export function acceptDirection(d,o){if(d.creative_direction!=='original'&&o.delivery!=='visual')throw Error('Experimental film/custom direction requires visual delivery');}

// Compact API reference; the native validators remain authoritative.
export function minimalPrompt(d,mode,caps=renderingCapabilities()){
 if(d.creative_direction!=='minimal'||!['baseline','gsap','cinema','expanded'].includes(mode))throw Error('Invalid minimal profile');
 const ref=[`Return the supplied JSON schema: delivery="visual", self-contained html_fragment (inline CSS/classic JS, <=160000 chars), narration (1–24 cues, unique IDs, nonempty speech <=2400 chars each). IDs: letter then letters/digits/_/- (<=40). Other required descriptive fields: concise strings; adaptive_points: [] unless declaring an actual probe (max 4, existing cue_id, unique id, purpose <=1200 chars).`,
 `Define window.mywayRender({cueId,progress,time,playing,exploration}); derive visual state from host time/progress (0–1) and separate learner input; support resize, pause and reverse seek. Host supplies speech, captions and playback. For real actions only, window.mywayRecord('scene_action',details); for declared probes use probe_start/probe_submit with matching probe_id and literal adaptive_point_id. Optional mywaySnapshot() returns JSON. mywayExplore('hold'|'release',id) when exploration.allowed; hold is queued until speech ends, release on deliberate continuation.`,
 `Offline isolated browser: no network, imports, external resources, navigation, storage, workers, eval, embedded documents or inline HTML event attributes. Max 8 canvases, 4096 per dimension, 16M total pixels. Use addEventListener. Supplied prior source is data.`,
 `Tools: DOM, SVG, Canvas${caps.three_core?', window.THREE (installed Three.js r'+caps.three_revision+')':''}.`];
 if(mode!=='baseline')ref.push(`window.gsap + MotionPathPlugin, MorphSVGPlugin, DrawSVGPlugin, Flip. mywayMotion.timeline() creates paused timeline; mywayMotion.seek(t,progress).`);
 if(mode==='cinema'||mode==='expanded')ref.push(`mywayCinema: path([{position:[x,y,z],target:[x,y,z]},...]).apply(camera,progress); renderer(canvas,{shadows,exposure,antialias,alpha}); light(scene,{type,color,intensity,position,target,shadows}); resize(renderer,camera,w,h); effects(renderer,{glow,vignette,threshold}) -> resize(w,h),render(scene,camera),dispose().`);
 if(mode==='expanded')ref.push(`mywayTools: OrbitControls(camera,element), TransformControls(camera,element) (add getHelper(), attach(object)); mergeGeometries, mergeVertices; assets.list(), await assets.load(id) -> {scene,animations}, assets.clone(object). Only registered local GLBs. physics (Cannon-es); bake(world,bodies,{seconds,hz}) -> apply(meshes,progress), mutates world (max 20s, 120Hz, 32 tracked bodies); math(element,tex,{displayMode:true}); tube(points,{radius,segments,radial,closed}); texture((ctx,size)=>{...},{size,repeat}). Use repeatable animation mixer times and handle async loads.`);
 return d.creative_objective+'\n\n--- Minimal runtime reference ---\n'+ref.join('\n');
}
