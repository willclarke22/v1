import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadRegistry,summarize,exportReview,checkRegistryScope,applyRestriction,registerEvidence} from './registry-store.mjs';
const root=fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'));
const [cmd,...a]=process.argv.slice(2);
const print=x=>console.log(JSON.stringify(x,null,2));
try{
 if(cmd==='status'&&a.length===0)print(summarize(loadRegistry(root)));
 else if(cmd==='export-review'&&a.length===0)print(exportReview(root));
 else if(cmd==='check'&&a.length===5)print(checkRegistryScope(root,{asset_id:a[0],sha256:a[1],scope:a[2],territory:a[3],purpose:a[4]}));
 else if((cmd==='suspend'||cmd==='revoke')&&a.length===6&&a[5]==='--confirm-restriction')print(applyRestriction(root,{action:cmd,asset_id:a[0],sha256:a[1],scope:a[2],reviewer:a[3],reason:a[4]}));
 else if(cmd==='register-evidence'&&a.length===4&&a[3]==='--confirm-evidence-only'){
  const f=path.resolve(a[0]),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>1024*1024)throw Error('Invalid proposed record file');print(registerEvidence(root,JSON.parse(fs.readFileSync(f,'utf8')),a[1],a[2]));
 }else throw Error('Usage: status | export-review | check <asset_id> <sha256> <scope> <territory> <purpose> | suspend/revoke <asset_id> <sha256> <scope-or-*> <reviewer> <reason> --confirm-restriction | register-evidence <record.json> <reviewer> <reason> --confirm-evidence-only');
}catch(e){console.error('Rights registry stopped: '+e.message);process.exitCode=1;}
