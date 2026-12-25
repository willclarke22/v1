import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runFilm,verifyRun} from './film-pipeline.mjs';
import {registerFilm} from './film-registry.mjs';
const root=fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'));
const git=spawnSync('git',['--no-optional-locks','-C',root,'branch','--show-current'],{encoding:'utf8',windowsHide:true,timeout:10000});
try{
 if(git.status!==0||git.stdout.trim()!=='myway/learning-sandbox-v3_7a')throw Error('Protected research branch required');
 const [cmd,...a]=process.argv.slice(2);
 if(cmd==='qualify'&&a.length===1){const r=runFilm(root,a[0]);console.log('Private qualified film directory: '+r.relative_directory);console.log('Manifest SHA-256: '+r.manifest_sha256);console.log('Technical qualification only, no artistic/legal approval. Paid API calls: 0 | Estimated provider cost: $0.00');}
 else if(cmd==='verify'&&a.length===1){const r=verifyRun(root,a[0]);console.log(JSON.stringify({run_id:r.run_id,manifest_sha256:r.manifest_sha256,technical_pass:true,frame_count:r.receipt.frame_count,public_release_ready:false,private_only:true},null,2));}
 else if(cmd==='register-evidence'&&a.length===3&&a[2]==='--confirm-evidence-only'){console.log(JSON.stringify(registerFilm(root,a[0],a[1]),null,2));}
 else throw Error('Usage: qualify <catalog-slug> | verify <run-id> | register-evidence <run-id> <operator-name> --confirm-evidence-only');
}catch(e){console.error('Original Film Studio stopped: '+e.message);console.error('Paid API calls: 0 | Estimated provider cost: $0.00');process.exitCode=1}
