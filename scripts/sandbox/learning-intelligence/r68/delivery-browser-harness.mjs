// Offline only: deterministic model and narration transports. No credentials, external network or real API.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createServer} from './server.mjs';import {fixtureCall} from '../r62b/fixture.mjs';import {generateLocal} from '../r62c/local-speech.mjs';import {pcmWav} from './narration.mjs';
const output=fs.mkdtempSync(path.join(os.tmpdir(),'myway-delivery-browser-'));
const realFetch=globalThis.fetch;globalThis.fetch=(u,o)=>String(u)==='http://127.0.0.1:8001/embed'?Promise.resolve(new Response(JSON.stringify({vectors:JSON.parse(o.body).texts.map(()=>Array.from({length:384},(_,i)=>i===0?1:0))}),{status:200})):realFetch(u,o);
const server=createServer({output,allowReal:true,allowSpeech:false,localAvailable:true,realPreflight:async()=> 'mock',realCall:({onAccounting})=>async p=>{const r=await fixtureCall(p);onAccounting({role:p.role,estimated_usd:.001});return r;},localGenerator:async(d,a)=>{await new Promise(r=>setTimeout(r,7000));return generateLocal(d,a,{synth:async f=>{const j=JSON.parse(fs.readFileSync(f));for(const c of j.cues)fs.writeFileSync(c.file,pcmWav(Buffer.alloc(48000*5)));fs.writeFileSync(j.meta,JSON.stringify('Offline mock'));}});}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));console.log(JSON.stringify({url:'http://127.0.0.1:'+server.address().port,output}));
const stop=()=>{server.closeAllConnections();server.close(()=>{fs.rmSync(output,{recursive:true,force:true});process.exit(0);});};process.on('SIGTERM',stop);process.on('SIGINT',stop);
