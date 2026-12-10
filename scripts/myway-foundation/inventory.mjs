// Read-only lexical inventory. Never interprets source age as proof of obsolescence.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {suites,windowsSuite} from './suites.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const E='scripts/sandbox/learning-intelligence/r681/',L='scripts/sandbox/learning-space-v2/',R=L+'replay/';
const roots=[L+'Start-MyWay-R692A.ps1','app/learning-space/page.tsx','app/layout.tsx','next.config.ts','package.json',R+'server.mjs','services/embeddings/app.py','app/api/learning-space-v2/embeddings/route.ts',L+'Reset-MyWay-R694A7.ps1',L+'Recover-MyWay-R694B5.ps1','scripts/myway-foundation/regression.mjs'];
const manual={
 [L+'Start-MyWay-R692A.ps1']:[[L+'Start-MyWay-R691.ps1','launch'],[L+'MyWayLocalServerJob.cs','process ownership'],[R+'server.mjs','launch'],[E+'prepare-replay.py','optional preparation'],['services/embeddings/app.py','live embedding launch']],
 [L+'Start-MyWay-R691.ps1']:[[L+'selftest.mjs','startup test'],['scripts/sandbox/start-local.ps1','guarded launch']],
 'scripts/sandbox/start-local.ps1':[['scripts/sandbox/current-local-release.json','release pointer']],
 [L+'Reset-MyWay-R694A7.ps1']:[[L+'reset-live-journey.mjs','explicit maintenance']],
 [L+'Recover-MyWay-R694B5.ps1']:[[L+'recover-narration-lock.mjs','explicit maintenance']],
 [E+'creator-inspection.mjs']:[[E+'creator-preview.py','subprocess']],
 [E+'narration.mjs']:[[E+'realtime-speech.py','subprocess']],
 [E+'replay.mjs']:[[E+'replay.py','subprocess']],
 [R+'server.mjs']:['player.html','player.js','player.css','discovery-preview.html','discovery-preview.js','discovery-preview.css'].map(x=>[R+x,'served browser asset']),
 [E+'server.mjs']:['index.html','player.js','progress.css','learner-inspector.js','trusted-scene.js','scene-worker.js'].map(x=>[E+x,'lab browser asset']),
 'ui/learning-space-v2/learning-space.tsx':[[R+'server.mjs','HTTP boundary'],['app/api/learning-space-v2/embeddings/route.ts','optional preview HTTP boundary']],
 'scripts/myway-foundation/regression.mjs':[...suites,windowsSuite,'scripts/myway-foundation/offline-guard.mjs'].map(x=>[x,'offline test entry']),
};
const names=execFileSync('git',['-C',root,'ls-files','-z','--cached','--others','--exclude-standard'],{encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean);
const allowed=new Set(names.filter(x=>/^(app|lib|ui|hooks|types|sandbox|services|scripts|src|server|db|database|prisma|supabase|public)\//.test(x)||['package.json','next.config.ts','tsconfig.json'].includes(x)));
const read=k=>{if(!allowed.has(k))return null;const p=path.join(root,k);try{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>8*1024*1024)return null;return fs.readFileSync(p,'utf8');}catch{return null;}};
const marker=read('scripts/sandbox/current-local-release.json');if(marker){const v=JSON.parse(marker);manual['scripts/sandbox/current-local-release.json']=Object.entries(v).filter(([k,x])=>['verify','test','marker'].includes(k)&&typeof x==='string').map(([,x])=>[x,'startup guard']);}
const candidates=(base)=>[base,...['.mjs','.js','.ts','.tsx','.json','.css','.cjs','.py'].map(x=>base+x),...['.ts','.tsx','.js','.mjs'].map(x=>base+'/index'+x)];
const patterns=[/\b(?:import|export)\s+(?:type\s+)?(?:[^;\n'"`]*?\s+from\s*)?['"]([^'"\n]+)['"]/g,/\b(?:import|require)(?:\.resolve)?\(\s*['"]([^'"\n]+)['"]\s*\)/g,/new URL\(\s*['"]([^'"\n]+)['"]\s*,\s*import\.meta\.url\s*\)/g];
const seen=new Set(),queue=[...roots],edges=[],unresolved=[],external=new Set(),env={};
const edge=(from,to,kind)=>{edges.push({from,to,kind});queue.push(to);if(!allowed.has(to))unresolved.push({from,reference:to,reason:'not in tracked/eligible source inventory'});};
while(queue.length){const k=queue.shift();if(seen.has(k))continue;const s=read(k);if(s===null)continue;seen.add(k);
 for(const re of patterns)for(const m of s.matchAll(re)){const v=m[1],base=v.startsWith('.')?path.posix.normalize(path.posix.join(path.posix.dirname(k),v)):v.startsWith('@/')?v.slice(2):null;if(base===null){external.add(v);continue;}const to=candidates(base).find(x=>allowed.has(x));if(to)edge(k,to,'literal import/URL');else unresolved.push({from:k,reference:v,reason:'unresolved literal'});}
 for(const [to,kind] of manual[k]??[])edge(k,to,kind);
 for(const m of s.matchAll(/(?:process\.env\.|\$env:|GetEnvironmentVariable\(['"])([A-Za-z_][A-Za-z0-9_]*)/gi))(env[m[1]]??=new Set()).add(k);
}
const report={schema:'myway-active-dependency-inventory-v1',method:'Lexical reachability plus explicit runtime boundaries; conditional imports and test dependencies are candidates, not executed coverage.',roots,reachable_files:[...seen].sort(),edges:[...new Map(edges.map(x=>[JSON.stringify(x),x])).values()].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),unresolved_references:unresolved,external_import_candidates:[...external].sort(),environment_references:Object.fromEntries(Object.entries(env).sort().map(([k,v])=>[k,[...v].sort()])),storage:{live:'.myway-patch-backups/r693a-live/real/space-live',archives:'.myway-patch-backups/r694a7-live-archives',research:'.myway-patch-backups/learning-intelligence-reports',browser:'.myway-patch-backups/r62b4-browser-runtime',rollback:'.myway-patch-backups/<release-specific> (not the whole directory)'},runtime_boundaries:['Next.js/Node/pnpm installed dependencies','original sibling v1 checkout and historical startup guard','local Python/FastAPI/uvicorn/SentenceTransformer weights','private Python/Playwright/Chromium environment','Three.js installed browser runtime','provider credentials/network (values never read)','generated scene/audio/trace/receipt files (not inspected)','computed imports, filesystem references and deployed routes require runtime verification'],classification:{reachable:'active or conditional candidate including offline tests',other:'unreached/unknown, not deletion candidates'},offline_tests:suites,windows_test:windowsSuite};
if(process.argv.includes('--check')){for(const k of [...roots,...suites,'lib/myway-runtime/config.mjs','lib/myway-runtime/paths.mjs','lib/myway-runtime/embeddings.mjs',E+'unified-creator.mjs'])if(!seen.has(k))throw Error('Missing required inventory root/dependency: '+k);console.log(`PASS inventory: ${seen.size} reachable candidates, ${report.edges.length} edges, ${unresolved.length} unresolved literal/runtime references (not deletion candidates)`);}else console.log(JSON.stringify(report,null,2));
