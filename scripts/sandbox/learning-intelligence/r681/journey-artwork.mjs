// Read only chapter-associated published artwork; never export the global artwork catalog or drafts.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {artworkManifest,ARTWORK_WIDTHS,validArtworkId} from '../../learning-space-v2/replay/artwork-library.mjs';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
const requestIdOk=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const sha=b=>createHash('sha256').update(b).digest('hex');
export function snapshotJourneyArtwork({dir,state,readQualified,selected,topicOnly=false,add,read,omissions}){
 const rows=[],refs=new Map(),requests=new Map();
 const note=(reason,extra={})=>omissions.push({component:'sphere_artwork',reason,...extra});
 for(const t of state.turns){if(topicOnly&&t.topic_id!==selected?.topic_id)continue;
  const p=t.artistic_production;const request=p?.sphere_artwork?.publication_request_id;if(requestIdOk(request)&&p.turn_id===t.id&&p.topic_id===t.topic_id)requests.set(request,{topic:t.topic_id,project:p.project_id,turn:t.id});
  if(p?.status==='ready'&&p.turn_id===t.id&&p.topic_id===t.topic_id&&/^film-[a-f0-9]{32}$/.test(p.project_id??''))try{const m=readQualified(t,'manifest');if(m.project_id===p.project_id&&m.learning_topic_id===t.topic_id&&m.learning_turn_id===t.id&&m.artifact_sha256===p.manifest?.artifact_sha256&&/^[a-f0-9]{64}$/.test(m.artifact_sha256))refs.set(p.project_id,{topic:t.topic_id,hash:m.artifact_sha256,turn:t.id});}catch{note('Cinematic chapter not reverified for artwork',{project_id:p.project_id});}
  const a=state.artifacts?.[t.variants?.bx];if(a&&/^t[0-9]+-bx$/.test(a.id)&&a.id===t.variants.bx&&/^[a-f0-9]{64}$/.test(a.content_sha256??''))refs.set(a.id,{topic:t.topic_id,hash:a.content_sha256,turn:t.id});
 }
 if(!dir)return {status:'not_configured',versions:rows,publication_receipts:0};
 let manifest;try{manifest=artworkManifest(dir);}catch{note('Artwork catalog absent or invalid');return {status:'unavailable',versions:rows,publication_receipts:0};}
 const match=(id,hash,topic)=>{const ref=refs.get(id);return ref&&ref.hash===hash&&(id.startsWith('film-')?ref.topic===topic:topic==null||ref.topic===topic)?ref:null;};
 const seen=new Set();let receipts=0;
 const scoped=manifest.entries.filter(x=>x?.kind==='model-b'&&refs.has(x.source_chapter_id));scoped.sort((a,b)=>Number(b.source_chapter_id===selected?.root)-Number(a.source_chapter_id===selected?.root)||Number(refs.get(b.source_chapter_id).topic===selected?.topic_id)-Number(refs.get(a.source_chapter_id).topic===selected?.topic_id));
 for(const x of scoped){const ref=match(x.source_chapter_id,x.source_chapter_sha256,x.source_topic_id);if(!ref||!validArtworkId(x.id)||x.id!==x.source_chapter_id+'-'+ref.hash.slice(0,16)||scoped.filter(y=>y.id===x.id).length!==1){note('Invalid or duplicate artwork provenance',{chapter_id:x.source_chapter_id});continue;}
  const prefix='artwork/'+x.id+'/',row={version_id:x.id,chapter_id:x.source_chapter_id,turn_id:ref.turn,topic_id:ref.topic,source_chapter_sha256:ref.hash,source_included:false,textures:[],status:'published_metadata'};rows.push(row);seen.add(x.id);
  const sourcePath=prefix+'source.js';let source;try{if(x.source_path!==sourcePath)throw Error();source=read(dir,sourcePath,512*1024);if(sha(source)!==x.source_sha256)throw Error();}catch{row.status='invalid_source';note('Published artwork source failed verification',{path:sourcePath});continue;}
  if(!topicOnly)row.source_included=add(sourcePath,source);
  if(!Array.isArray(x.textures)||x.textures.length>ARTWORK_WIDTHS.length){note('Invalid texture inventory',{version_id:x.id});continue;}
  // Preview then medium then detailed textures; malformed individual levels cannot hide the rest.
  for(const w of ARTWORK_WIDTHS){const level=x.textures.filter(t=>t?.width===w),p=prefix+'texture-'+w+'.jpg';if(level.length!==1){note(level.length?'Duplicate texture level':'Texture level not published',{path:p});continue;}const t=level[0];try{if(t.path!==p||t.height!==w/2)throw Error();const b=read(dir,p,24*1024*1024);if(b.length!==t.bytes||sha(b)!==t.sha256||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)throw Error();if(add(p,b))row.textures.push({width:w,height:w/2,path:p,sha256:t.sha256});}catch{note('Published texture missing, linked, oversized, or hash mismatch',{path:p});}}
  row.status=row.textures.length===ARTWORK_WIDTHS.length?'complete':row.textures.length?'partial':'no_verified_textures';
 }
 // Full research export only: exact accepted chapter receipts, including detail failures and interrupted jobs.
 // Never include raw draft files or receipts without a verified saved chapter association.
 if(!topicOnly){try{const p=path.join(dir,'publication-status');if(assertDirectoryChain(path.parse(path.resolve(dir)).root,p)&&assertDirectoryChain(dir,p))for(const name of fs.readdirSync(p).sort().slice(0,2000)){if(!name.endsWith('.json')||!requestIdOk(name.slice(0,-5)))continue;try{const q=JSON.parse(read(dir,'publication-status/'+name,32000));if(q.schema!=='myway-sphere-publication-v1'||q.request_id!==name.slice(0,-5)||!Array.isArray(q.events)||q.events.length>32||!Array.isArray(q.widths)||q.widths.some(w=>!ARTWORK_WIDTHS.includes(w))||typeof q.status!=='string'||q.version_id!==null&&q.version_id!==q.chapter?.id+'-'+q.chapter?.content_sha256?.slice(0,16))throw Error('Invalid publication receipt');const savedRequest=requests.get(q.request_id);const accepted=q.chapter&&match(q.chapter.id,q.chapter.content_sha256,q.chapter.topic_id)&&q.topic_id===q.chapter.topic_id;const unaccepted=q.chapter===null&&savedRequest&&(q.topic_id===null||q.topic_id===savedRequest.topic);if(accepted||unaccepted){if(add('artwork/publication-status/'+name,Buffer.from(JSON.stringify(q,null,2))))receipts++;if(q.version_id&&!seen.has(q.version_id))note('Receipt refers to artwork not in current published catalog',{chapter_id:q.chapter?.id??savedRequest?.project??null,version_id:q.version_id});}}catch{note('One publication receipt unreadable; identity not established');}}}catch{note('Publication receipt directory unavailable');}}
 for(const [id,ref] of refs)if(!rows.some(row=>row.chapter_id===id))note('No chapter-associated published artwork (may have retained earlier artwork)',{chapter_id:id,turn_id:ref.turn});
 return {status:'available',versions:rows,publication_receipts:receipts,limitations:['Only exact saved chapter or saved publication-request associations; unrelated and raw draft files excluded.','Published artwork snapshot is not an exact recording of the sphere viewed.']};
}
