// Private picker display only. This reader is intentionally never passed to Discovery or Model B.
import fs from 'node:fs';
import path from 'node:path';
import {inflateRawSync} from 'node:zlib';
import {artisticRightsRegistry,rightsDecision} from '../../creative-studio/artistic-rights.mjs';
import {sha,oid,jpegDimensions} from '../../creative-studio/poster-rights-evidence.mjs';
import {gitBatch,checkRepo} from '../../creative-studio/production-inventory.mjs';
import {assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
const max=2*1024*1024,thumbMax=32768,repoUrl='https://github.com/lemomo-ai/lemo-opuscar';
const jpeg=b=>Buffer.isBuffer(b)&&b.length>=4&&b.length<=max&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
const isCurrent=row=>row.poster_visual_review?.display_source==='current-comparison-archive';
const archiveKey=row=>row.poster_visual_review?.comparison_archive_key??'comparison_archive';
function archiveFor(rows){
 const key=archiveKey(rows[0]??{});
 if(!rows.length||!['comparison_archive','remaining_comparison_archive'].includes(key)||rows.some(r=>!isCurrent(r)||archiveKey(r)!==key))throw Error('Invalid current poster inventory');
 return artisticRightsRegistry().registry.poster_visual_review[key];
}
export function verifiedPoster(row,b){
 const v=row.poster_visual_review,p=row.historical_poster,current=isCurrent(row);
 if(v?.status!=='local-display-eligible'||!jpeg(b)||b.length!==v.current_size||oid(b)!==v.current_oid||
    (current?(v.comparison!=='changed-git-blob'||v.current_oid===p.oid||sha(b)!==v.current_sha256):
    (v.comparison!=='same-git-blob'||v.current_oid!==p.oid||v.current_size!==p.size||sha(b)!==v.historical_sha256)))throw Error('Reviewed poster identity mismatch: '+row.slug);
 const {width,height}=jpegDimensions(b);if(width!==v.width||height!==v.height||width!==1920||height!==1080)throw Error('Reviewed poster dimensions mismatch');
 return b;
}
function readBatch(root,rows){
 const repo=path.join(root,'.myway-patch-backups','cinematic-foundation-v1','historical.git');
 if(!assertDirectoryChain(root,repo)||fs.realpathSync(repo)!==repo)throw Error('Pinned poster archive unavailable');
 checkRepo(repo);return gitBatch(repo,rows.map(r=>r.historical_poster));
}
// Read only the byte-exact comparison ZIP already collected by the user; never extract,
// fetch, or expose historical copies of changed posters. ZIP hash pins the complete archive.
export function readCurrentComparison(bytes,rows){
 const a=archiveFor(rows);
 if(!Buffer.isBuffer(bytes)||bytes.length!==a.size||sha(bytes)!==a.sha256)throw Error('Comparison archive identity mismatch');
 const wanted=new Map(rows.map(r=>['current/'+r.slug+'.jpg',r]));
 if(wanted.size!==rows.length||rows.some(r=>!isCurrent(r)))throw Error('Invalid current poster inventory');
 const found=new Map();let at=0;
 while(at+30<=bytes.length&&bytes.readUInt32LE(at)===0x04034b50){
  const flags=bytes.readUInt16LE(at+6),method=bytes.readUInt16LE(at+8),packed=bytes.readUInt32LE(at+18),size=bytes.readUInt32LE(at+22),nameLen=bytes.readUInt16LE(at+26),extra=bytes.readUInt16LE(at+28);
  const nameStart=at+30,start=nameStart+nameLen+extra,end=start+packed;
  if(flags!==0x800||method!==8||end>bytes.length||packed===0||size>max)throw Error('Invalid comparison ZIP entry');
  const name=bytes.toString('utf8',nameStart,nameStart+nameLen),row=wanted.get(name);
  if(row){
   if(found.has(name)||size!==row.poster_visual_review.current_size)throw Error('Unexpected current poster entry');
   const b=inflateRawSync(bytes.subarray(start,end),{maxOutputLength:size});
   found.set(name,verifiedPoster(row,b));
  }
  at=end;
 }
 if(found.size!==wanted.size)throw Error('Current poster entry missing');
 return rows.map(r=>found.get('current/'+r.slug+'.jpg'));
}
function readCurrent(root,rows){
 const dir=path.join(root,'.myway-patch-backups','artistic-rights-v1'),a=archiveFor(rows);
 if(!assertDirectoryChain(root,dir))throw Error('Comparison archive unavailable');
 const file=path.join(dir,a.filename),st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size!==a.size)throw Error('Comparison archive unavailable or changed');
 return readCurrentComparison(fs.readFileSync(file),rows);
}
export async function makeReviewedThumbnail(bytes){
 const {default:sharp}=await import('sharp');
 // High-density list image; no cropping at encoding, no image generator or network.
 const opts={limitInputPixels:32_000_000,failOn:'error'};
 for(const q of [86,78,70,62,54,46]){
  const out=await sharp(bytes,opts).resize({width:384,height:216,fit:'inside',withoutEnlargement:true}).jpeg({quality:q,mozjpeg:true}).toBuffer();
  if(jpeg(out)&&out.length<=thumbMax)return out;
 }
 throw Error('Thumbnail exceeds picker byte limit');
}
export function posterAttribution(row,commit){
 const v=row.poster_visual_review;
 return {credit:v.attribution,title:v.title,copyright:'© 2026 '+(row.slug==='memphis-diorama'?'EianLu and Lemomo (LemoLab)':row.slug==='crayon-world'?'2nd1st (LEOYUN) and Lemomo (LemoLab)':'Lemomo (LemoLab)'),source:repoUrl+'/blob/'+commit+'/'+row.historical_poster.path,repository:repoUrl,license:v.license,credits:repoUrl+'/blob/'+commit+'/'+row.historical_credits.path,changes:'Original full JPEG unmodified; list preview resized, display may be cropped.',third_party:(v.third_party??[]).map(x=>({...x})),notice:'Private display review only; no model-input permission or public release clearance.'};
}
export function createReviewedPosterAccess(root,{read=readBatch,readUpdated=readCurrent,thumbnail=makeReviewedThumbnail}={}){
 const cache=new Map();let pending=null,done=false;
 const allowed=slug=>rightsDecision(slug,'original_poster_display',{privateResearch:true}).allowed;
 const pack=()=>({previews:Object.fromEntries([...cache].map(([s,x])=>[s,x.preview])),attributions:Object.fromEntries([...cache].map(([s,x])=>[s,structuredClone(x.attribution)])),count:cache.size});
 async function prepare(){
  if(done)return pack();if(pending)return pending;
  pending=(async()=>{
   try{
    const access=artisticRightsRegistry(),commit=access.registry.poster_visual_review.publisher_commit,rows=access.rows().filter(r=>allowed(r.slug));
    const historical=rows.filter(r=>!isCurrent(r)),current=rows.filter(isCurrent);
    const groups=[[historical,read,6],...['comparison_archive','remaining_comparison_archive'].map(key=>{const group=current.filter(r=>archiveKey(r)===key);return [group,readUpdated,Math.max(1,group.length)];})];
    for(const [group,reader,batchSize] of groups)for(let i=0;i<group.length;i+=batchSize){
     const subset=group.slice(i,i+batchSize);let bytes;
     try{bytes=await reader(root,subset);if(!Array.isArray(bytes)||bytes.length!==subset.length)continue;}catch{continue;}
     await Promise.all(subset.map(async(row,j)=>{try{
      const full=Buffer.from(verifiedPoster(row,bytes[j]));const mini=await thumbnail(full);
      if(!jpeg(mini)||mini.length>thumbMax)return;
      cache.set(row.slug,{full,preview:'data:image/jpeg;base64,'+mini.toString('base64'),attribution:posterAttribution(row,commit)});
     }catch{/* fail closed per poster */}}));
    }
   }catch{/* calibration fallback, no upload, no external source request */}
   done=true;return pack();
  })();
  try{return await pending;}finally{pending=null;}
 }
 function get(slug){if(!allowed(slug))return null;const x=cache.get(slug);return x?{bytes:Buffer.from(x.full),attribution:structuredClone(x.attribution)}:null;}
 return {prepare,get};
}
