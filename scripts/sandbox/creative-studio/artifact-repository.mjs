// Bounded process-local cache for settled artifacts. Never persist trust across restart.
// Metadata is a change detector, not a cryptographic proof: verify content on cold/changed
// reads, periodically, and hash the actual returned WAV on every delivery.
import fs from 'node:fs';
import path from 'node:path';
import {performance} from 'node:perf_hooks';

// Each scan validates a directory once, then each dependency. Separate scans never
// reuse directory checks, so a later replaced directory is still detected.
function scanner(root) {
  const dirs=new Set();
  function directory(file){
    if(dirs.has(file))return;
    const st=fs.lstatSync(file,{bigint:true});
    if(st.isSymbolicLink()||!st.isDirectory()||fs.realpathSync(file)!==file)throw Error('Linked artifact dependency refused');
    dirs.add(file);
  }
  directory(root);
  return (relative,kind,max)=>{
    if (!/^[A-Za-z0-9_.\/-]+$/.test(relative) || relative.split('/').some(n=>!n||n==='.'||n==='..')) throw Error('Invalid artifact dependency');
    const parts=relative.split('/');let file=root;
    for (const part of parts.slice(0,-1)){file=path.join(file,part);directory(file);}
    file=path.join(file,parts.at(-1));
    const st=fs.lstatSync(file,{bigint:true});
    if(st.isSymbolicLink()|| (kind==='dir'?!st.isDirectory():!st.isFile()) || (max!==undefined&&st.size>BigInt(max)))throw Error('Invalid artifact dependency: '+relative);
    if(kind==='dir')directory(file);
    return [st.dev,st.ino,st.mode,st.size,st.mtimeNs,st.ctimeNs,st.birthtimeNs,st.nlink].map(String).join(':');
  };
}
export function createArtifactRepository({limit=32,ttlMs=60000,clock=()=>performance.now()}={}) {
  const rows=new Map();
  const metrics={hits:0,misses:0,verified:0,invalidations:0};
  function matches(root,deps){try{const stamp=scanner(root);return [...deps].every(([name,d])=>stamp(name,d.kind,d.max)===d.stamp);}catch{return false;}}
  function invalidate(id){if(rows.delete(id))metrics.invalidations++;}
  function get(id,root,identity,verify){
    const prior=rows.get(id),now=clock();
    if(prior&&prior.root===root&&prior.identity===identity&&now-prior.at<ttlMs&&now>=prior.at&&matches(root,prior.deps)){
      metrics.hits++;rows.delete(id);rows.set(id,prior);return prior.value;
    }
    invalidate(id);metrics.misses++;
    const deps=new Map(),stamp=scanner(root);
    const watch=(name,kind='file',max)=>{if(!deps.has(name))deps.set(name,{kind,max,stamp:stamp(name,kind,max)});};
    const value=verify(watch);
    if(!matches(root,deps))throw Error('Artifact changed during qualification');
    metrics.verified++;
    rows.set(id,{root,identity,at:clock(),deps,value});
    while(rows.size>limit)rows.delete(rows.keys().next().value);
    return value;
  }
  return {get,invalidate,metrics:()=>({...metrics,entries:rows.size})};
}
