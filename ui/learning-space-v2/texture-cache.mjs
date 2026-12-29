// Authenticated catalog JPEGs and locally synthesized textures. No URLs or tokens.
const limit=64*1024*1024,dbName='myway-sphere-jpeg-635101';
let opening,epoch=0,disabled=false;
export const stats101={renders:0,renderMs:0,hits:0,fetches:0,loaded:0,failed:0,firstMs:null,decodeMs:0,storageErrors:0};
export function enabled101(){
 try{return !disabled&&localStorage.getItem(dbName)!=='off'}catch{return false}
}
function open(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const r=indexedDB.open(dbName,1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('images');r.result.createObjectStore('sizes')};
  r.onerror=r.onblocked=()=>reject(Error('Cache unavailable'));
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)}
 }).catch(e=>{opening=null;throw e});
 return opening
}
async function transaction(mode,fn){
 const db=await open();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['images','sizes'],mode);
  tx.onabort=()=>reject(tx.error);
  const result=fn(tx.objectStore('images'),tx.objectStore('sizes'));
  tx.oncomplete=()=>resolve(result?.result)
 })
}
export function evictions101(rows,cap=limit){
 const remove=[];let bytes=0,n=0;
 for(const r of rows.sort((a,b)=>b.at-a.at)){
  if(bytes+r.size>cap||n>=600)remove.push(r.key);
  else{bytes+=r.size;n++}
 }
 return remove
}
async function put(key,blob,generation){
 if(!enabled101()||epoch!==generation)return;
 await transaction('readwrite',(images,sizes)=>{
  if(!enabled101()||epoch!==generation)return;
  images.put(blob,key);sizes.put({key,at:Date.now(),size:blob.size},key);
  const rows=sizes.getAll();
  rows.onsuccess=()=>{for(const k of evictions101(rows.result)){images.delete(k);sizes.delete(k)}}
 })
}
export async function toggle101(on){
 epoch++;disabled=!on;
 try{localStorage.setItem(dbName,on?'on':'off')}catch{}
 if(!on)await transaction('readwrite',(images,sizes)=>{images.clear();sizes.clear()})
}
async function matches(blob,hash){
 if(!(blob instanceof Blob)||blob.type!=='image/jpeg'||!blob.size||blob.size>24*1024*1024)return false;
 const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')===hash
}
export async function jpeg101(hash,signal,fetchImage){
 const generation=epoch;
 const use=enabled101()&&/^[a-f0-9]{64}$/.test(hash||'')&&!!globalThis.crypto?.subtle;
 if(use){
  try{
   let timer;
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Cache timeout')),1200)});
   const blob=await Promise.race([transaction('readonly',images=>images.get(hash)),timeout]).finally(()=>clearTimeout(timer));
   if(await matches(blob,hash)&&epoch===generation&&!signal.aborted){stats101.hits++;return blob}
  }catch{stats101.storageErrors++}
 }
 signal.throwIfAborted();stats101.fetches++;
 const b=await fetchImage();
 if(use){
  if(!await matches(b,hash))throw Error('Artwork changed. Refresh the catalog.');
  if(!signal.aborted)void put(hash,b,generation).catch(()=>{stats101.storageErrors++})
 }
 return b
}

// Local designs share the eviction budget and browser opt-out. No learner text in keys.
export async function local102(key,signal,render){
 const generation=epoch;
 const use=enabled101()&&!!globalThis.crypto?.subtle;
 if(use){
  let timer;
  try{
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Cache timeout')),1200)});
   const row=await Promise.race([transaction('readonly',images=>images.get(key)),timeout]);
   if(row&&await matches(row.blob,row.hash)&&generation===epoch&&!signal.aborted){
    stats101.hits++;return row.blob
   }
  }catch{stats101.storageErrors++}finally{clearTimeout(timer)}
 }
 signal.throwIfAborted();
 const start=performance.now(),blob=await render();
 signal.throwIfAborted();
 if(!(blob instanceof Blob)||blob.type!=='image/jpeg'||!blob.size||blob.size>24*1024*1024)throw Error('Invalid local artwork');
 stats101.renders++;stats101.renderMs+=performance.now()-start;
 if(use&&generation===epoch){
  try{
   const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
   const hash=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
   if(!signal.aborted)void put(key,{blob,hash,size:blob.size},generation).catch(()=>{stats101.storageErrors++})
  }catch{stats101.storageErrors++}
 }
 return blob
}

export async function forget103(topic,id){
 try{if(localStorage.getItem('myway-6354-topic')===topic)localStorage.removeItem('myway-6354-topic')}catch{}
 if(!id)return;
 epoch++;
 await transaction('readwrite',(images,sizes)=>{
  for(const width of [256,512,1024,2048,4096]){
   const key=id+':'+width;images.delete(key);sizes.delete(key)
  }
 })
}
