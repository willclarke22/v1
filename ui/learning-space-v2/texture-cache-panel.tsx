'use client';
import {useState,useEffect} from 'react';
import {stats101,enabled101,toggle101} from './texture-cache.mjs';
export function TextureStats101({total,assigned,local}:{total:number;assigned:number;local:number}){
 const [stats,setStats]=useState({...stats101});
 const [enabled,setEnabled]=useState(true),[notice,setNotice]=useState('');
 useEffect(()=>{
  setEnabled(enabled101());setStats({...stats101});
  const id=window.setInterval(()=>setStats({...stats101}),1000);
  return ()=>window.clearInterval(id)
 },[]);
 return <details open><summary>Sphere artwork</summary>
  <p>{assigned} of {total} topics have artwork · {total-assigned} unassigned</p>
  <p>{assigned-local} published · {local} local designs</p>
  <p>{stats.renders} local textures rendered · {Math.round(stats.renderMs)} ms combined</p>
  <p>First texture ready {stats.firstMs===null?'—':Math.round(stats.firstMs)+' ms'} · {stats.hits} cache hits · {stats.fetches} local fetches</p>
  <p>{stats.loaded} textures ready · {stats.failed} failed · {stats.storageErrors} cache errors</p>
  <label><input type="checkbox" checked={enabled} onChange={async e=>{
   const on=e.target.checked;setEnabled(on);setNotice('');
   try{await toggle101(on);setEnabled(enabled101());setNotice(on?'':'Browser artwork cache cleared.')}
   catch{setNotice('Browser storage unavailable. Check site data to clear saved artwork.')}
  }}/> Keep artwork on this browser</label>
  <p>Up to 64 MiB of local JPEGs. Turn off to clear. Counts reset on page reload.</p>
  {notice&&<p role="status">{notice}</p>}
 </details>
}
