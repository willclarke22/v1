import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {suites,windowsSuite} from './suites.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
// Retain OS and tool path, not provider credentials or user-supplied MyWay flags.
const keep=/^(PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|HOMEDRIVE|HOMEPATH|SYSTEMDRIVE|LANG|LC_.*)$/i;
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>keep.test(key)));
const guard=path.join(root,'scripts/myway-foundation/offline-guard.mjs');
env.NODE_OPTIONS='--import='+pathToFileURL(guard).href;
const nativeTests=new Set(['clean-start-selftest.mjs','learner-observability-selftest.mjs','experience-context-selftest.mjs']);
const list=[...suites,...(process.platform==='win32'?[windowsSuite]:[])];let failures=0;
for(const suite of list){
 console.log('\n=== '+suite+' ===');
 const profile=nativeTests.has(path.basename(suite))?{MYWAY_R68_FREEDOM:'1',MYWAY_R68_NATIVE:'1',MYWAY_R65C3_RESOURCE_MODE:'off'}:{};
 const r=spawnSync(process.execPath,[path.join(root,suite)],{cwd:root,env:{...env,...profile},stdio:'inherit',timeout:120000});
 if(r.status!==0){failures++;console.error('FAIL '+suite+(r.error?': '+r.error.message:''));}
}
const inventory=spawnSync(process.execPath,[path.join(root,'scripts/myway-foundation/inventory.mjs'),'--check'],{cwd:root,env,stdio:'inherit',timeout:30000});
if(inventory.status!==0){failures++;console.error('FAIL dependency inventory check');}
if(process.platform!=='win32')console.log('SKIPPED Windows kernel job lifecycle test (Windows only).');
console.log('NOT RUN: actual Chromium rendering/recording, Next.js build, live model and database checks.');
console.log(`B.14.6.2a OFFLINE REGRESSION: ${list.length+1-failures}/${list.length+1} passed; ${failures} failed.`);
process.exitCode=failures?1:0;
