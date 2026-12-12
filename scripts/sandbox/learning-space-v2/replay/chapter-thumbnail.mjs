// Read-only image from an exact saved creator preview. No scene execution or learner mutation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {checkedPath} from './library.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),cache=new Map(),arr=v=>Array.isArray(v)?v:[];
export function chapterThumbnail(dir,entry,chapterId){
 const c=entry?.chapters?.find(x=>x.id===chapterId),a=c&&entry.scenes?.get(c.id)?.artifact;
 if(!a||a.id!==chapterId||a.delivery!=='visual'||typeof a.html_fragment!=='string'||!/^t[0-9]+$/.test(a.turn_id??''))return null;
 try{const file=checkedPath(dir,a.turn_id+'-trace.json'),st=fs.lstatSync(file,{bigint:true});if(!st.isFile()||st.size>64n*1024n*1024n)return null;
 const h=sha(a.html_fragment),key=JSON.stringify([file,String(st.mtimeNs),String(st.ctimeNs),String(st.size),h,c.root_sha256??a.content_sha256]);
 if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}
 const calls=arr(JSON.parse(fs.readFileSync(file,'utf8')).calls);
 for(let i=calls.length-1;i>=0;i--){const p=calls[i].preview_inspection,r=p?.report;if(r?.status!=='rendered'||r.html_sha256!==h)continue;
 const meta=arr(r.sheets).find(x=>x.file==='sheet-1.jpg'&&/^Chronological cue frames /.test(x.caption??''));if(!meta)continue;
 const img=[...arr(p.images),...arr(calls[i+1]?.request?.inspection?.images)].find(x=>x.file===meta.file&&x.sha256===meta.sha256&&typeof x.data==='string'&&x.data.length<=1000000);if(!img||!/^[A-Za-z0-9+/]+={0,2}$/.test(img.data))continue;
 const b=Buffer.from(img.data,'base64');if(b.length<4||b.length>750000||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217||sha(b)!==meta.sha256)continue;
 const sample=r.samples?.[1];if(!sample||sample.progress!==.5||sample.cue_id!==a.narration?.[0]?.id)continue;
 // Crop the middle sample of the first cue from the existing contact sheet.
 const value={chapter_id:c.id,root_sha256:c.root_sha256??a.content_sha256??null,source:'creator_preview',cue_id:sample.cue_id,progress:sample.progress,html_sha256:h,image_sha256:meta.sha256,data:img.data,crop:{x:333,y:6,width:320,height:180,sheet_width:990}};
 cache.set(key,value);while(cache.size>32)cache.delete(cache.keys().next().value);return value;}
 return null;}catch{return null;}
}
