import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {privatePath,suspect} from './review1056.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const ui=read('../../../ui/learning-space-v2/learning-space.tsx');
const hook=read('../../../ui/learning-space-v2/unified-first.tsx');
const mode=ui.match(/function legacyRuntime1054\(\)\{[^}]+\}/)[0];
const solo=hook.match(/export const inConversation=([^;]+);/)[1];
for(const origin of ['http://127.0.0.1:3001','https://example.invalid','http://localhost:3001']){
 for(const search of ['','?legacy=1','?cf=1&legacy=1','?legacy=0']){
  const location={origin,search};
  assert.equal(vm.runInNewContext('const inConversation='+solo+';'+mode+';legacyRuntime1054()',{window:{location},location,URLSearchParams}),origin==='http://127.0.0.1:3001'&&search==='?legacy=1');
 }
}
assert(!ui.includes('>Original space<'));
for(const file of ['.env.local','x/credentials.json','.myway-patch-backups/x/a.json','x/t.mp4','world-6351052.json'])assert(privatePath(file));
assert(!privatePath('ui/learning-space-v2/learning-space.tsx'));
assert(suspect('sk-'+'q'.repeat(45)));assert(!suspect('const apiKey=process.env.OPENAI_API_KEY'));
const build=read('Build-MyWay-R698c6351056.ps1');
assert(build.includes('pnpm exec next build')&&build.includes('Get-FileHash')&&build.includes('MYWAY_EXPERIMENTAL_LAUNCH_APPROVAL'));
assert(!build.includes('next dev')&&!build.includes('$env:VERCEL='));
console.log('PASS 6351056 explicit legacy mode, origin isolation, private path filters, credential patterns and build guard wiring');
