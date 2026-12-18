// Private local artwork job metadata and single-flight scheduler. No provider work.
import fs from 'node:fs';import path from 'node:path';import {randomUUID,createHash} from 'node:crypto';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
import {artworkRead,openArtworkLibrary,artworkManifest,ARTWORK_WIDTHS} from './artwork-library.mjs';
import {renameWithRetry} from '../../creative-studio/artistic-project-files.mjs';
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const requestIdOk=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
export const chapterOk=a=>a&&typeof a.topic_id==='string'&&a.topic_id.length>0&&a.topic_id.length<=240&&/^(?:t[0-9]+-bx|film-[a-f0-9]{32})$/.test(a.id??'')&&/^[a-f0-9]{64}$/.test(a.content_sha256??'');
export const versionFor=a=>a.id+'-'+a.content_sha256.slice(0,16);
export const validJpeg=b=>Buffer.isBuffer(b)&&b.length>4&&b.length<=24*1024*1024&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
const statusFolder='publication-status';
export function ensureArtworkDir(dir,rel=''){
 const base=path.resolve(dir),p=path.resolve(base,rel),fsroot=path.parse(base).root;
 assertDirectoryChain(base,p);assertDirectoryChain(fsroot,p);fs.mkdirSync(p,{recursive:true});
 if(!assertDirectoryChain(fsroot,p)||!assertDirectoryChain(base,p))throw Error('Invalid artwork directory');return p;
}
export function atomicArtwork(p,data){
 try{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink())throw Error('Invalid artwork destination');}catch(e){if(e.code!=='ENOENT')throw e;}
 const tmp=p+'.'+randomUUID()+'.tmp';fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600});try{renameWithRetry(tmp,p);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
// Only bootstrap a genuinely new, empty directory. Never initialize over a
// missing manifest with orphaned artwork, or repair/replace invalid metadata.
export function initializeArtworkLibrary(dir,{log=console.warn}={}){
 const base=ensureArtworkDir(dir),file=path.join(base,'manifest.json');
 try{fs.lstatSync(file);}catch(e){if(e.code!=='ENOENT')throw e;if(fs.readdirSync(base).length!==0)throw Error('Artwork manifest missing in non-empty library; retained for inspection');try{fs.writeFileSync(file,JSON.stringify({schema:'myway-private-artwork-library-v1',entries:[]},null,2)+'\n',{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}}
 const lib=openArtworkLibrary(base,{log});if(!lib)throw Error('Artwork manifest invalid; retained for inspection');return lib;
}
export function readPublication(dir,id){
 if(!requestIdOk(id))throw Error('Invalid artwork publication identity');
 const r=JSON.parse(artworkRead(dir,`${statusFolder}/${id}.json`,32000));
 if(r.schema!=='myway-sphere-publication-v1'||r.request_id!==id||!Array.isArray(r.events)||r.events.length>32||!Array.isArray(r.widths)||r.widths.some(w=>!ARTWORK_WIDTHS.includes(w))||typeof r.status!=='string')throw Error('Invalid sphere publication receipt');
 if(r.chapter!==null&&(!chapterOk(r.chapter)||r.chapter.topic_id!==r.topic_id))throw Error('Invalid sphere receipt chapter');
 if(r.source_sha256!==null&&!/^[a-f0-9]{64}$/.test(r.source_sha256))throw Error('Invalid sphere receipt source');
 if(r.version_id!==null&&(!r.chapter||r.version_id!==versionFor(r.chapter)))throw Error('Invalid sphere receipt version');
 return r;
}
export function writePublication(dir,record,{initial=false}={}){
 if(!requestIdOk(record.request_id))throw Error('Invalid sphere receipt identity');
 const dest=ensureArtworkDir(dir,statusFolder),file=path.join(dest,record.request_id+'.json');
 if(initial){if(fs.readdirSync(dest).length>=2000)throw Error('Artwork publication receipt limit');fs.writeFileSync(file,JSON.stringify(record,null,2),{flag:'wx',mode:0o600});}
 else atomicArtwork(file,JSON.stringify(record,null,2));
}
export function listPublications(dir){
 try{const p=path.join(dir,statusFolder);if(!assertDirectoryChain(path.parse(path.resolve(dir)).root,p)||!assertDirectoryChain(dir,p))return [];return fs.readdirSync(p,{withFileTypes:true}).filter(e=>e.isFile()&&e.name.endsWith('.json')&&requestIdOk(e.name.slice(0,-5))).slice(0,2000).flatMap(e=>{try{return [readPublication(dir,e.name.slice(0,-5))];}catch{return [];}});}catch{return [];}
}
const stores=new Map();
export function artworkQueue(dir){
 const key=path.resolve(dir);if(stores.has(key))return stores.get(key);
 const queued=[],requests=new Set();let running=false;
 const pump=()=>{if(running||!queued.length)return;running=true;const i=queued.findIndex(x=>x.priority==='preview'),q=queued.splice(i<0?0:i,1)[0];Promise.resolve().then(q.run).then(q.resolve,q.reject).finally(()=>{running=false;pump();});};
 const scheduler={requests,submit(priority,run){if(queued.length>=12)return Promise.reject(Error('Artwork background queue full'));return new Promise((resolve,reject)=>{queued.push({priority,run,resolve,reject});pump();});},stats:()=>({active:running?1:0,queued:queued.length})};stores.set(key,scheduler);return scheduler;
}
export function publishTextures(dir,chapter,art,textures,{log=console.warn}={}){
 if(!chapterOk(chapter))throw Error('Artwork chapter identity mismatch');
 const id=versionFor(chapter),m=artworkManifest(dir),library=openArtworkLibrary(dir,{log});if(!library)throw Error('Artwork manifest unavailable');
 const matches=m.entries.filter(e=>e?.id===id);if(matches.length>1||matches.length&&!library.version(id))throw Error('Existing artwork version invalid; retained');
 const prior=matches[0],src=Buffer.from(art.code),source_sha256=sha(src),source_topic_id=chapter.id.startsWith('film-')?chapter.topic_id:undefined;
 if(prior&&(prior.source_sha256!==source_sha256||prior.source_topic_id!==source_topic_id||prior.source_chapter_sha256!==chapter.content_sha256||prior.name!==art.name||prior.description!==art.description))throw Error('Conflicting artwork version');
 if(!prior&&m.entries.length>=1000)throw Error('Artwork library version limit');
 const levels=new Map((prior?.textures??[]).map(t=>[t.width,t])),pending=[];
 for(const [w,b] of textures){
  if(!ARTWORK_WIDTHS.includes(w)||!validJpeg(b))throw Error('Invalid texture');
  const t={width:w,height:w/2,path:`artwork/${id}/texture-${w}.jpg`,bytes:b.length,sha256:sha(b)};
  if(levels.has(w)){if(levels.get(w).sha256!==t.sha256)throw Error('Conflicting texture version');continue;}
  pending.push([w,b]);levels.set(w,t);
 }
 if(!levels.has(256))throw Error('Missing base preview');
 if(prior&&!pending.length)return {id,widths:[...levels.keys()].sort((a,b)=>a-b)};
 const dst=ensureArtworkDir(dir,'artwork/'+id);
 // A crash before manifest publication may leave an orphan directory. Never
 // overwrite conflicting orphan bytes; exact prior bytes may be reused.
 const put=(name,b)=>{const f=path.join(dst,name);try{const st=fs.lstatSync(f);if(!st.isFile()||st.isSymbolicLink()||st.size!==b.length||sha(fs.readFileSync(f))!==sha(b))throw Error('Conflicting retained artwork file '+name);}catch(e){if(e.code!=='ENOENT')throw e;atomicArtwork(f,b);}};
 if(!prior)put('source.js',src);
 for(const [w,b] of pending)put('texture-'+w+'.jpg',b);
 const entry={id,kind:'model-b',progressive:true,name:art.name,description:art.description,source_chapter_id:chapter.id,source_chapter_sha256:chapter.content_sha256,...(source_topic_id?{source_topic_id}:{}),source_path:`artwork/${id}/source.js`,source_sha256,textures:[...levels.values()].sort((a,b)=>a.width-b.width)};
 m.entries=[...m.entries.filter(e=>e?.id!==id),entry];atomicArtwork(path.join(dir,'manifest.json'),JSON.stringify(m,null,2)+'\n');return {id,widths:entry.textures.map(t=>t.width)};
}
