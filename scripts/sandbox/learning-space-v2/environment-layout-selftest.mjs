import assert from 'node:assert/strict';import fs from 'node:fs';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const ui=n=>fs.readFileSync(new URL('../../../ui/learning-space-v2/'+n,import.meta.url),'utf8');
const space=ui('learning-space.tsx'),css=ui('space.module.css'),panel=ui('environment-panel.tsx'),player=ui('saved-experience.tsx');
assert(space.includes("setEnvironmentMode('manual');setLeftOpen(true);setLeftTab('environments')"));
assert(space.includes("aria-label='Artistic environment'")&&space.includes('>Choose{environmentMode'));
const composer=space.slice(space.indexOf('<div ref={composerRef}'),space.indexOf("<p role='status' aria-live='polite'",space.indexOf('<div ref={composerRef}')));
assert(composer.indexOf('<textarea')<composer.indexOf('styles.environmentComposer'));assert(composer.indexOf('styles.environmentComposer')<composer.indexOf("type='submit'"));assert(composer.indexOf("type='submit'")<composer.indexOf('</form>'));
assert(!space.includes('styles.environmentReplayLayout'));assert(space.includes('data-environments={reimagineOpen&&cinematicEnvironments}'));assert(css.includes('.immersive>.replayBody>.replayFrame'));assert(css.includes('.immersive[data-environments=true]>.replayBody'));assert(css.includes('.space .bottomComposer button[type=submit]'));
assert(!panel.includes('IntersectionObserver')&&!panel.includes('environment-media'));assert(panel.includes('row.preview'));assert(player.includes('new ResizeObserver(completeReady)')&&player.includes('rect.width<64||rect.height<64'));
console.log('PASS environment Choose control inside composer, existing tab opens, no per-row thumbnail requests, original direct player layout, explicit two-column mode and nonzero frame activation gate.');
if(process.argv.includes('--browser')){
 const python=process.env.MYWAY_PYTHON;if(!python)throw Error('MYWAY_PYTHON required for browser qualification');const r=spawnSync(python,[fileURLToPath(new URL('./environment-layout-browser-check.py',import.meta.url))],{stdio:'inherit',timeout:90000,windowsHide:true});if(r.error||r.status!==0)throw Error('Environment player geometry qualification failed: '+(r.error?.message??r.status??r.signal));
}
