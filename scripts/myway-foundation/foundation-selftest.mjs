import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {generationProfile,LOCAL_PORTS,LIVE_MODELS,LIVE_SETTINGS,MINILM_MODEL,MINILM_SPACE,LEGACY_MINILM_SPACE,embeddingEndpoint,DEFAULT_EMBED_URL} from '../../lib/myway-runtime/config.mjs';
import {runtimePaths,assertDirectoryChain} from '../../lib/myway-runtime/paths.mjs';
import {requestMiniLM} from '../../lib/myway-runtime/embeddings.mjs';
import {indexTexts} from '../sandbox/learning-intelligence/s62bfix1r3-retrieval.mjs';
const native=generationProfile({MYWAY_R68_FREEDOM:'1',MYWAY_R68_NATIVE:'1'},false);assert.equal(native.profile,'native-browser-pilot');assert.equal(native.budgets.X_IMPLEMENT,24000);assert.equal(native.providerBytes,190000);assert.equal(generationProfile({},true).budgets.B_SKETCH,2000);assert.deepEqual(LOCAL_PORTS,{next:3001,replay:8880,embedding:8001});
assert.equal(LIVE_MODELS.A,'gpt-6.2-sol');assert.equal(LIVE_MODELS.B_CREATE,'gpt-6.2-sol');assert.equal(LIVE_SETTINGS.creator_effort,'high');
assert.equal(embeddingEndpoint(DEFAULT_EMBED_URL),DEFAULT_EMBED_URL);
for(const u of ['https://127.0.0.1/embed','http://example.org/embed','http://a:b@localhost/embed','http://localhost/embed?x=1','http://localhost/embed#x','http://localhost/foo'])assert.throws(()=>embeddingEndpoint(u));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'myway-foundation-'));
try{
 const p=runtimePaths(root);assert.equal(p.liveSession,path.join(root,'.myway-patch-backups','r693a-live','real','space-live'));
 assert.equal(assertDirectoryChain(root,p.liveSession),false);assert.equal(fs.existsSync(p.backup),false);
 fs.mkdirSync(p.liveSession,{recursive:true});const state=path.join(p.liveSession,'state.json');fs.writeFileSync(state,'sentinel');assert.equal(assertDirectoryChain(root,p.liveSession),true);assert.equal(fs.readFileSync(state,'utf8'),'sentinel');assert.throws(()=>assertDirectoryChain(root,path.resolve(root,'..')),/escapes/);
 fs.symlinkSync(p.liveSession,path.join(root,'link'),process.platform==='win32'?'junction':'dir');assert.throws(()=>assertDirectoryChain(root,path.join(root,'link')),/link/);
}finally{fs.rmSync(root,{recursive:true,force:true});}
const vector=Array.from({length:384},(_,i)=>i===0?1:0);let calls=[],model=MINILM_MODEL,result=vector,fail=false;
const transport=async(url,o)=>{calls.push(url);assert.equal(o.redirect,'error');assert(o.signal);if(fail)throw Error('transport failed');if(url.endsWith('/health'))return Response.json({model});return Response.json({vectors:JSON.parse(o.body).texts.map(()=>result)});};
assert.deepEqual(await requestMiniLM(['a'],{url:'http://localhost:9001/embed',transport}),[vector]);assert.deepEqual(calls,['http://localhost:9001/health','http://localhost:9001/embed']);
model='other';calls=[];await assert.rejects(()=>requestMiniLM(['a'],{transport}),/mismatch/);assert.equal(calls.length,1);model=MINILM_MODEL;
for(const bad of [[1],Array(384).fill(0),Array(384).fill('1'),Array(384).fill(null)]){result=bad;await assert.rejects(()=>requestMiniLM(['a'],{transport}),/shape/);}result=vector;
fail=true;calls=[];await assert.rejects(()=>requestMiniLM(['a'],{transport}),/transport failed/);assert.equal(calls.length,1);fail=false;
const key=crypto.createHash('sha256').update('cached').digest('hex');const state={mode:'real',semantic_index:{version:'myway_semantic_index_v1',provider:LEGACY_MINILM_SPACE,dimension:384,vectors:{[key]:{text_sha256:key,vector}}}};
const prior=JSON.stringify(state.semantic_index);calls=[];const cached=await indexTexts(state,['cached'],{transport});assert.deepEqual(cached.byText('cached'),vector);assert.equal(calls.length,0);assert.equal(JSON.stringify(state.semantic_index),prior);
const oldEnv=process.env.MYWAY_EMBEDDING_URL;try{process.env.MYWAY_EMBEDDING_URL='http://localhost:9001/embed';await indexTexts(state,['cached','new'],{transport});assert.equal(state.semantic_index.provider,LEGACY_MINILM_SPACE);assert.deepEqual(calls,['http://localhost:9001/health','http://localhost:9001/embed']);assert.deepEqual(state.semantic_index.vectors[key].vector,vector);}finally{if(oldEnv===undefined)delete process.env.MYWAY_EMBEDDING_URL;else process.env.MYWAY_EMBEDDING_URL=oldEnv;}
const fresh={mode:'real'};await indexTexts(fresh,['new'],{transport});assert.equal(fresh.semantic_index.provider,LEGACY_MINILM_SPACE);assert.equal(fresh.semantic_index.space_id,MINILM_SPACE);await assert.rejects(()=>indexTexts({...fresh,semantic_index:{...fresh.semantic_index,space_id:"other"}},["new"],{transport}),/mismatch/);await assert.rejects(()=>indexTexts({...fresh,semantic_index:{...fresh.semantic_index,provider:'other'}},['new'],{transport}),/mismatch/);await assert.rejects(()=>indexTexts({...fresh,semantic_index:{...fresh.semantic_index,dimension:32}},['new'],{transport}),/dimension/);
const injected={mode:'fixture'};await indexTexts(injected,['mock'],{embedFn:async()=>[Array(32).fill(1)]});assert.equal(injected.semantic_index.provider,'injected_test_only');
console.log('PASS runtime defaults, read-only protected paths, link refusal, loopback URL, model/vector validation, no retry, legacy cache compatibility and fixture isolation');
