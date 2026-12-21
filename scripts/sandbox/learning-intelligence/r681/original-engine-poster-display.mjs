// Explicitly local picker display. Kept separate from Discovery resources and publisher poster access.
import path from 'node:path';
import {loadProductionLibrary} from '../../creative-studio/production-library.mjs';
import {readLocal} from '../../creative-studio/production-environments.mjs';
import {POSTER_DIR,eligible,posterRecipe,validEntry,readThumbnail,readFull,slugs} from '../../creative-studio/original-engine-posters.mjs';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
export function createOriginalEnginePosterAccess(root,{loader=loadProductionLibrary,recipe=posterRecipe,read=readLocal,directory=POSTER_DIR,credit='MyWay-authored environment study, rendered with the reviewed local engine; private research only.'}={}){
 const dir=path.join(root,directory),cache=new Map();let done=false;
 const summary=()=>({previews:Object.fromEntries([...cache].map(([s,r])=>[s,r.preview])),count:cache.size});
 async function prepare(){
  if(done)return summary();done=true;
  try{
   if(!assertDirectoryChain(root,dir))return summary();
   const raw=read(dir,'posters.json',2*1024*1024);if(!raw)return summary();
   const p=JSON.parse(raw);if(p.schema!=='myway-original-engine-posters-v1'||!Array.isArray(p.entries)||p.entries.length!==slugs.length||new Set(p.entries.map(r=>r?.slug)).size!==slugs.length||!p.entries.every(r=>slugs.includes(r.slug)))return summary();
   const {lib}=loader();
   for(const r of p.entries){try{
    if(!eligible(r.slug)||!validEntry(r,r.slug,recipe(r.slug,lib)))continue;
    const thumb=readThumbnail(r);if(!thumb)continue;
    cache.set(r.slug,{row:r,preview:'data:image/jpeg;base64,'+thumb.toString('base64')});
   }catch{/* preserve old calibration fallback */}}
  }catch{/* no network or repair on startup */}
  return summary();
 }
 function get(slug){if(!eligible(slug))return null;const r=cache.get(slug);if(!r)return null;try{const bytes=readFull(dir,r.row,read);return bytes?{bytes,credit}:null;}catch{return null;}}
 return {prepare,get};
}
