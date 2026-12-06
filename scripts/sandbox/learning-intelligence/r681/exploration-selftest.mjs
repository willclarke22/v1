import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {createExplorationController} from './composition.mjs';
import {nativeFrame,nativeScreen} from './native-scene.mjs';
const c=createExplorationController();const ctx={cueId:'one',canHold:true,canRelease:true};
const request=(command,id='try',extra={},flags={})=>c.request({command,id,cueId:'one',epoch:c.epoch,...extra},{...ctx,...flags});
assert.equal(request('hold','try',{}, {canHold:false}),null);assert.equal(request('hold','try',{cueId:'other'}),null);assert.equal(request('hold','try',{epoch:c.epoch-1}),null);assert.equal(request('hold','bad id'),null);
assert.equal(request('hold'),'hold');assert.equal(c.held,'try');assert.equal(request('hold','second'),null);assert.equal(request('release','other'),null);assert.equal(request('release','try',{}, {canRelease:false}),null);assert.equal(request('release'),'release');assert.equal(c.held,null);assert.equal(request('hold'),null);
assert.equal(request('hold','second'),'hold');c.dismiss();assert.equal(c.held,null);assert.equal(request('release','second'),null);assert.equal(request('hold','second'),null);const old=c.epoch;c.reset();assert.equal(request('hold','try',{epoch:old}),null);assert.equal(request('hold'),'hold');c.dismiss();for(let i=1;i<8;i++){assert.equal(request('hold','x'+i),'hold');c.dismiss();}assert.equal(request('hold','ninth'),null);c.reset();assert.equal(request('hold','ninth'),'hold');
console.log('PASS bounded hold, matching release, manual dismissal, stale cue/epoch refusal, revisit after seek');
const a={id:'test',delivery:'visual',html_fragment:`<svg><circle id="dot" cx="20" cy="20" r="10"/></svg><script>window.mywayRender=p=>{if(p.exploration?.allowed)window.mywayExplore('hold','try');};</script>`};
assert(nativeScreen(a).screen_pass);const f=nativeFrame(a,'a'.repeat(32));assert(f.csp.includes("connect-src 'none'"));assert(f.csp.includes('sandbox allow-scripts'));assert(!f.csp.includes('allow-same-origin'));assert(f.html.includes('exploration_control'));for(const m of f.html.matchAll(/<script nonce="[^"]+">([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);assert(!nativeScreen({...a,html_fragment:a.html_fragment+'<form action="https://example.com"></form>'}).screen_pass);
console.log('PASS native bridge syntax, hold transport, existing security restrictions');
const code=`import {B_PROMPT,X_PROMPT,liveExplorationEnabled} from './creative-prompts.mjs';import {renderingCapabilities} from './render-capabilities.mjs';console.log(JSON.stringify({enabled:liveExplorationEnabled,contract:X_PROMPT.includes('exploration-hold-v1'),design:B_PROMPT.includes('optional learner-directed exploration holds'),caps:renderingCapabilities().exploration_hold??null}));`;
for(const [live,native,want] of [['0','1',false],['1','0',false],['1','1',true]]){const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:fileURLToPath(new URL('.',import.meta.url)),encoding:'utf8',env:{...process.env,MYWAY_R693A_LIVE:live,MYWAY_R68_FREEDOM:'1',MYWAY_R68_NATIVE:native}});assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),{enabled:want,contract:want,design:want,caps:want?'exploration-hold-v1':null});}
console.log('PASS new technical contract only in live native generation; worker and visual lab prompts unchanged');
