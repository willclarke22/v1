// Private, read-only seed artwork. No execution of stored source and no learner writes.
// A malformed manifest is refused; a bad individual entry is excluded without
// mutating, deleting, moving, or hiding independently valid entries.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export const validArtworkId=s=>typeof s==='string'&&/^(?:(?:t[0-9]+-bx|film-[a-f0-9]{32})-[a-f0-9]{16}|authored-[a-z]+)$/.test(s);
export const ARTWORK_WIDTHS=Object.freeze([256,512,1024,2048,4096]);
export function artworkRead(dir,rel,max=24*1024*1024){
 const f=path.join(dir,rel);if(!assertDirectoryChain(path.parse(path.resolve(dir)).root,path.dirname(f))||!assertDirectoryChain(dir,path.dirname(f)))throw Error('Missing artwork directory');
 const s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error('Invalid private artwork file');return fs.readFileSync(f);
}
export function artworkManifest(dir){
 const m=JSON.parse(artworkRead(dir,'manifest.json'));
 if(m.schema!=='myway-private-artwork-library-v1'||!Array.isArray(m.entries)||m.entries.length>1000)throw Error('Invalid artwork manifest');
 return m;
}
export function openArtworkLibrary(dir,{log=console.warn}={}){
 const read=rel=>artworkRead(dir,rel);let manifest;
 try{if(!fs.existsSync(dir))return null;manifest=artworkManifest(dir);}catch(err){log('MyWay artwork library unavailable: '+err.message);return null;}
 const records=[],issues=[],ids=new Map();
 for(const e of manifest.entries)if(validArtworkId(e?.id))ids.set(e.id,(ids.get(e.id)??0)+1);
 for(const e of manifest.entries)try{
  if(!validArtworkId(e?.id)||ids.get(e.id)!==1||!['model-b','authored'].includes(e.kind)||!Array.isArray(e.textures)||typeof e.name!=='string'||e.name.length>100)throw Error('Invalid or duplicate artwork entry');
  if(e.kind==='model-b'&&(!/^(?:t[0-9]+-bx|film-[a-f0-9]{32})$/.test(e.source_chapter_id)||!/^[a-f0-9]{64}$/.test(e.source_chapter_sha256)||e.id!==e.source_chapter_id+'-'+e.source_chapter_sha256.slice(0,16)||e.source_chapter_id.startsWith('film-')&&(typeof e.source_topic_id!=='string'||!e.source_topic_id||e.source_topic_id.length>240)))throw Error('Invalid chapter provenance');
  if(e.kind==='authored'&&!e.id.startsWith('authored-'))throw Error('Invalid authored identity');
  if(e.source_path!==`artwork/${e.id}/source.js`||hash(read(e.source_path))!==e.source_sha256)throw Error('Artwork source hash mismatch');
  const map=new Map();for(const t of e.textures){
   if(!ARTWORK_WIDTHS.includes(t.width)||t.height!==t.width/2||map.has(t.width)||t.path!==`artwork/${e.id}/texture-${t.width}.jpg`||!Number.isInteger(t.bytes)||t.bytes<=0||t.bytes>24*1024*1024||!/^[a-f0-9]{64}$/.test(t.sha256))throw Error('Invalid texture metadata');
   map.set(t.width,t);
  }
  if(map.size!==ARTWORK_WIDTHS.length&&!(e.kind==='model-b'&&e.progressive===true&&map.has(256)))throw Error('Missing texture levels');
  records.push({...e,map});
 }catch(err){issues.push({id:validArtworkId(e?.id)?e.id:null,reason:String(err.message).slice(0,200)});}
 if(issues.length)log('MyWay artwork library excluded '+issues.length+' invalid entries; originals retained.');
 // Exact chapter provenance is the durable assignment; later matching chapters take precedence.
 function history(entry){if(!entry?.live||typeof entry.topicId!=='string'||!Array.isArray(entry.chapters))return [];return entry.chapters.flatMap(c=>{const matches=records.filter(e=>e.kind==='model-b'&&c.id===e.source_chapter_id&&c.root_sha256===e.source_chapter_sha256&&(!e.source_chapter_id.startsWith('film-')||e.source_topic_id===entry.topicId));return matches.length===1?matches:[];});}
 const match=entry=>history(entry).at(-1)??null,project=e=>({id:e.id,name:e.name,kind:e.kind,widths:[...e.map.keys()].sort((a,b)=>a-b)});
 return {
  issues,
  version(id){const e=records.find(e=>e.id===id);return e?{...project(e),source_sha256:e.source_sha256,source_chapter_id:e.source_chapter_id,source_chapter_sha256:e.source_chapter_sha256,source_topic_id:e.source_topic_id}:null;},
  previous(entry){const e=match(entry);if(!e)return null;const bytes=read(e.source_path);if(hash(bytes)!==e.source_sha256)throw Error('Artwork source changed');return {name:e.name,description:e.description,code:bytes.toString('utf8'),source_sha256:e.source_sha256,version_id:e.id};},
  catalog(entries){return Object.fromEntries(entries.flatMap(entry=>{const e=match(entry);return e?[[entry.id,{...project(e),digests:Object.fromEntries([...e.map].map(([w,t])=>[w,t.sha256])),versions:history(entry).map(project)}]]:[];}));},
  texture(entries,id,width){if(!validArtworkId(id)||!ARTWORK_WIDTHS.includes(width)||!entries.some(entry=>history(entry).some(e=>e.id===id)))return null;const record=records.find(e=>e.id===id),t=record?.map.get(width);if(!t)return null;const b=read(t.path);if(b.length!==t.bytes||hash(b)!==t.sha256||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)throw Error('Artwork texture integrity failure');return b;}
 };
}
