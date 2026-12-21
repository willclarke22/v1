import assert from 'node:assert/strict';import fs from 'node:fs';
import {styleDemoEntries} from '../learning-intelligence/r681/discovery-resources.mjs';
const entries=styleDemoEntries(),slugs=new Set(entries.map(x=>x.slug));
const repo='https://github.com/lemomo-ai/lemo-opuscar';
assert.equal(entries.length,67);assert.equal(slugs.size,67);
assert.deepEqual(entries.filter(x=>x.voice_excluded).map(x=>x.slug).sort(),['chalkboard','circuit-board','desktop-flythrough','isometric-picture-book','news-package','printed-long-take']);
for(const x of entries){assert.equal(x.url,'https://lemomo-ai.github.io/lemo-opuscar/styles/'+x.slug+'/');assert.equal(x.repository,repo);assert.equal(x.license,repo+'/blob/main/LICENSE');assert.equal(x.credits,repo+'/blob/main/styles/'+x.slug+'/demo/CREDITS');assert.equal(x.mode,'published-link');assert(x.credit.includes('Lemo-Opuscar by Lemomo (LemoLab)'));assert(!('video' in x));}
assert(entries.find(x=>x.slug==='memphis-diorama').credit.includes('EianLu'));assert(entries.find(x=>x.slug==='crayon-world').credit.includes('2nd1st'));
const src=fs.readFileSync(new URL('../../../ui/learning-space-v2/environment-panel.tsx',import.meta.url),'utf8');
assert(src.includes('onContextMenu=')&&src.includes('e.preventDefault();e.stopPropagation();setDemoSlug(r.slug)'));
assert(src.includes('onClick={()=>onSelect(r.slug)}')&&src.includes('onClick={()=>setDemoSlug(r.slug)}'));
assert(src.includes('aria-haspopup="dialog"')&&src.includes('dialog.showModal()')&&src.includes('onClose={()=>setDemoSlug(null)}'));
assert(src.includes('target="_blank" rel="noopener noreferrer"')&&src.includes('d.voice_excluded')&&src.includes('published-link'));
assert(!/<(?:video|iframe)\b/.test(src)&&!src.includes('fetch(')&&!src.includes('liveCall('));
const server=fs.readFileSync(new URL('../learning-intelligence/r681/server.mjs',import.meta.url),'utf8');assert(server.includes('demo:demos.get(r.slug)??null'));
console.log('PASS 67 pinned publisher demo routes, attribution, six narration exclusions, per-style credits, right-click/keyboard/preview affordances, external-only navigation and no paid call.');
