import fs from 'node:fs';
import path from 'node:path';
import {DATA_NAMES,LIVE_SESSION} from './config.mjs';
// Fixed compatibility paths; an actual data migration needs a separate stopped-server procedure.
export function pathsFromBackup(backup){
 const base=path.resolve(backup),liveOutput=path.join(base,DATA_NAMES.live),liveReal=path.join(liveOutput,'real');
 return Object.freeze({backup:base,liveOutput,liveReal,liveSession:path.join(liveReal,LIVE_SESSION),archives:path.join(base,DATA_NAMES.archives),replay:path.join(base,DATA_NAMES.replay),research:path.join(base,DATA_NAMES.research),browser:path.join(base,DATA_NAMES.browser)});
}
export function runtimePaths(root){return pathsFromBackup(path.join(path.resolve(root),DATA_NAMES.backup));}
// Read-only validation of existing components. Refuse links, including Windows junctions.
// Missing directories are allowed; callers own creation and their own operation locks.
export function assertDirectoryChain(root,target){
 const base=path.resolve(root),end=path.resolve(target),relative=path.relative(base,end);
 if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw Error('Runtime directory escapes root');
 let p=base;
 for(const part of ['',...relative.split(path.sep).filter(Boolean)]){
  p=path.join(p,part);let s;try{s=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return false;throw e;}
  if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unexpected runtime directory or link: '+p);
 }
 return true;
}
