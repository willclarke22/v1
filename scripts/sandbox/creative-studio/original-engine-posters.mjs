// Poster-only rendering of exact existing MyWay-authored studies. No publisher media or model input.
import path from 'node:path';
import {environment,sourceFor,digest,readLocal} from './production-environments.mjs';
import {artisticRightsRegistry,rightsDecision} from './artistic-rights.mjs';
import {jpegDimensions} from './poster-rights-evidence.mjs';
export const POSTER_DIR='.myway-patch-backups/original-environment-posters-v1';
export const MAX_FULL=2*1024*1024,MAX_THUMB=32768;
export const plan=Object.freeze({'brick-toy':1.6,'briefing-board':2.0,'caption-news':1.8,'city-symphony':1.6,'countdown':1.2,'data-physical':1.8,'desktop-flythrough':1.6,'game-show':1.8,'glass-product':1.6,'hologram-hud':1.6,'kino-montage':1.8,'microscope':1.6,'news-package':1.8,'newsreel':1.6,'scifi-toon':1.6,'telestrator':1.8,'visual-investigation':1.8});
export const slugs=Object.freeze(Object.keys(plan));
export function eligible(slug){return Object.hasOwn(plan,slug)&&artisticRightsRegistry().get(slug)?.poster_visual_review?.status==='visual-hold'&&rightsDecision(slug,'local_calibration_review',{privateResearch:true}).allowed;}
const three=new Set(['brick-toy','data-physical','desktop-flythrough','glass-product']);
const fixed=new Set(['hologram-hud','kino-montage','microscope','countdown','newsreel','telestrator','visual-investigation']);
const native=new Set(['caption-news','news-package','scifi-toon','game-show']);
function once(s,a,b){if(s.split(a).length!==2)throw Error('HD poster adapter anchor mismatch');return s.replace(a,b);}
const scaleScript=`<script>(()=>{const c=document.getElementById('stage'),g=c.getContext('2d');const base=g.setTransform.bind(g);base(2,0,0,2,0,0);g.setTransform=function(...v){if(v.length===6)return base(...v.map(n=>n*2));if(v.length===0)return base(2,0,0,2,0,0);const m=v[0];return base(2*(m.a??m.m11??1),2*(m.b??m.m12??0),2*(m.c??m.m21??0),2*(m.d??m.m22??1),2*(m.e??m.m41??0),2*(m.f??m.m42??0));};g.resetTransform=()=>base(2,0,0,2,0,0);})();</script>`;
export function posterRecipe(slug,lib){
 if(!eligible(slug))throw Error('Not an eligible withheld original: '+slug);
 const b=environment(slug,lib);if(!b||!b.files['stage.html']||!b.files['original-film.js'])throw Error('No exact reviewed poster study');
 const files={...b.files},hd=()=>files['stage.html']=once(files['stage.html'],'width="960" height="540"','width="1920" height="1080"');
 if(three.has(slug))files['original-film.js']=once(files['original-film.js'],'r.setPixelRatio(1)','r.setPixelRatio(2)');
 else if(fixed.has(slug)){hd();files['stage.html']+=scaleScript;}
 else if(slug==='briefing-board')hd();
 else if(slug==='city-symphony'){
  hd();let s=files['original-film.js'];s=once(s,"src.width=960;src.height=540;const c=src.getContext('2d');","src.width=1920;src.height=1080;const c=src.getContext('2d');c.scale(2,2);g.scale(2,2);");
  s=once(s,'c.getImageData(0,0,960,540)','c.getImageData(0,0,1920,1080)');s=once(s,'x=(i/4)%960,y=Math.floor(i/3840)','x=((i/4)%1920)/2,y=Math.floor(i/7680)/2');files['original-film.js']=s;
 }else if(!native.has(slug))throw Error('Missing HD render strategy');
 const source=sourceFor({...b,files});return {b,source,source_sha256:digest(source),time:plan[slug]};
}
export function validJpeg(bytes,w,h,max){try{if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes.length>max||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return false;const d=jpegDimensions(bytes);return d.width===w&&d.height===h;}catch{return false;}}
export function validProof(p){return p?.passed===true&&p.width===1920&&p.height===1080&&p.device_pixel_ratio===2&&['canvas','svg'].includes(p.stage_kind)&&Number.isFinite(p.reverse_delta)&&p.reverse_delta>=0&&p.reverse_delta<3&&Number.isFinite(p.contrast)&&p.contrast>2&&Number.isFinite(p.motion_delta)&&p.motion_delta>.2&&Array.isArray(p.network_attempts)&&p.network_attempts.length===0;}
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
export function validEntry(r,slug,recipe){return r?.slug===slug&&r.identity===recipe.b.identity&&r.source_sha256===recipe.source_sha256&&r.frame_time===recipe.time&&hash(r.sheet_sha256)&&hash(r.full_sha256)&&hash(r.thumb_sha256)&&typeof r.renderer_identity==='string'&&r.renderer_identity.length>0&&validProof(r.render)&&(recipe.duration===undefined||(r.duration===recipe.duration&&r.title===recipe.title&&r.render.duration===recipe.duration&&Number.isFinite(r.render.end_motion_delta)&&r.render.end_motion_delta>.2));}
export const fullName=r=>r.slug+'-'+r.full_sha256+'.jpg';
export function readThumbnail(r){if(typeof r.thumb!=='string'||r.thumb.length>4*Math.ceil(MAX_THUMB/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(r.thumb))return null;const b=Buffer.from(r.thumb,'base64');return b.toString('base64')===r.thumb&&digest(b)===r.thumb_sha256&&validJpeg(b,384,216,MAX_THUMB)?b:null;}
export function readFull(dir,r,read=readLocal){const b=read(dir,fullName(r),MAX_FULL);return validJpeg(b,1920,1080,MAX_FULL)&&digest(b)===r.full_sha256?b:null;}
