import fs from 'node:fs';
import path from 'node:path';
import {visualIndex,visualRecord} from './visual-memory.mjs';

const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/i.test(s);
export function activeVisual(dir,r){
 const base=visualIndex(r);
 if(!base||!uuid(r.id))return null;
 const cursor=path.join(dir,'revision-state-63595',r.id+'-'+base.version+'.json');
 const read=file=>{
  if(!fs.lstatSync(path.dirname(file)).isDirectory()||!fs.lstatSync(file).isFile())throw Error('Invalid revision path');
  return JSON.parse(fs.readFileSync(file,'utf8'))
 };
 try{
  const key=fs.existsSync(cursor)?read(cursor).current:'original';
  if(key==='original')return {...r,revision952:key,base952:base.version};
  const seen=new Set(),changes=[];
  let next=key,film;
  while(next!=='original'&&changes.length<3){
   if(!uuid(next)||seen.has(next))return null;
   seen.add(next);
   const e=read(path.join(dir,'visual-edits-63594',r.id+'-'+next+'.json'));
   if(e.key!==next||e.version!==base.version||e.error||e.area?.filmId!==r.id||typeof e.source!=='string'||!e.source.trim())return null;
   film??={...r.film,...e.experience,source:e.source};
   changes.unshift(String(e.summary||e.area.note||'').replace(/\s+/g,' ').trim().slice(0,140));
   next=e.parent||'original'
  }
  return {...r,film,revision952:key,base952:base.version,changes952:changes.filter(Boolean)}
 }catch{return null}
}
export function activeRecord(r,events){
 if(!r)return null;
 const playback=(events||[]).filter(p=>(p.revision||'original')===r.revision952);
 const v=visualRecord(r,playback);
 return v?{...v,revision:r.revision952,baseVersion:r.base952}:null
}
