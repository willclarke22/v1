// Local, read-only saved experience player. Never starts the live research engine.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {compose,timedPlan} from '../../learning-intelligence/r681/composition.mjs';
import {fitSavedScene} from './fit-scene.mjs';
import {nativeScreen,nativeFrame} from '../../learning-intelligence/r681/native-scene.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../../..');
const folder=path.join(root,'.myway-patch-backups','r692a-replay');
const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=m=>{throw Error(m);};
const privateFile=(dir,name)=>{const p=path.join(dir,name);const st=fs.lstatSync(p);if(!st.isFile()||st.isSymbolicLink())fail('Invalid saved replay file');return fs.readFileSync(p);};
export function loadReplay(dir=folder){
 const j=JSON.parse(privateFile(dir,'journey.json'));
 if(j.schema!=='r692a-saved-replay-v1'||j.journey_id!=='learning01'||j.roots.length!==2)fail('Unexpected saved journey');
 const audio=new Map(),scenes=new Map();
 const chapters=j.roots.map((id,i)=>{
  const a=j.state.artifacts[id];const plan=timedPlan(compose(j.state,a),j.state,j.resources);
  const cues=plan.cues.map(c=>{const source=j.state.artifacts[c.artifact_id];if(source.runtime_profile!=='native-browser-pilot'||source.delivery!=='visual')fail('Unsupported saved runtime');
   if(!scenes.has(source.id)){const s=nativeScreen(source);if(!s.screen_pass)fail('Saved scene failed screen: '+s.issues.join(', '));scenes.set(source.id,source);}
   const n=source.narration.find(n=>n.id===c.cue_id),r=j.resources[source.id][c.cue_id];if(!/^[a-f0-9]{64}\.wav$/.test(r.file)||r.file!==r.sha256+'.wav')fail('Invalid audio name');
   if(!audio.has(r.file)){const b=privateFile(path.join(dir,'audio'),r.file);if(sha(b)!==r.sha256||b.subarray(0,4).toString()!=='RIFF')fail('Saved audio integrity failure');audio.set(r.file,b);}
   return {...c,text:n.text,audio:'/audio/'+r.file};});
  return {id,title:i===0?'Why the whole face is affected':'Where the signal stops',total:plan.total,cues,revision_ids:plan.revision_ids};});
 return {chapters,scenes,audio};
}
export function createReplayServer({dir=folder,port=8880}={}){
 const {chapters,scenes,audio}=loadReplay(dir);const host=`127.0.0.1:${port}`;const ancestors='http://127.0.0.1:3001 http://localhost:3001';
 const base={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'};
 const policy=`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors ${ancestors}`;
 return http.createServer((req,res)=>{
  const send=(status,type,body,headers={})=>{res.writeHead(status,{...base,'Content-Type':type,...headers});res.end(body);};
  try{
   if(req.headers.host!==host||req.method!=='GET')return send(403,'text/plain','Local GET only');
   // Reject cross-site fetches; embedding the trusted player from the local Learning Space is allowed.
   const url=new URL(req.url,'http://'+host),p=url.pathname;
   if(req.headers['sec-fetch-site']==='cross-site'&&p!=='/player')return send(403,'text/plain','Cross-site request refused');
   if(p==='/health')return send(200,'application/json',JSON.stringify({ready:true,release:'R6.9.2A',chapters:chapters.length}));
   if(p==='/player')return send(200,'text/html; charset=utf-8',privateFile(here,'player.html'),{'Content-Security-Policy':policy});
   if(p==='/player.js'||p==='/player.css')return send(200,p.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8',privateFile(here,p.slice(1)));
   if(p==='/manifest')return send(200,'application/json',JSON.stringify({chapters}));
   if(p.startsWith('/audio/')){const b=audio.get(p.slice(7));if(!b)return send(404,'text/plain','Unknown audio');
    // Seeking needs HTTP byte ranges. Only one bounded range; no file path resolution.
    const range=req.headers.range;if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);if(!m)return send(416,'text/plain','Invalid range',{'Content-Range':`bytes */${b.length}`});const a=Number(m[1]),z=m[2]?Math.min(b.length-1,Number(m[2])):b.length-1;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(z)||a>z||a>=b.length)return send(416,'text/plain','Invalid range',{'Content-Range':`bytes */${b.length}`});return send(206,'audio/wav',b.subarray(a,z+1),{'Accept-Ranges':'bytes','Content-Range':`bytes ${a}-${z}/${b.length}`,'Content-Length':z-a+1});}return send(200,'audio/wav',b,{'Accept-Ranges':'bytes','Content-Length':b.length});}
   if(p.startsWith('/scene/')){const a=scenes.get(p.slice(7)),channel=url.searchParams.get('channel');if(!a||!channel||!/^[a-f0-9]{32}$/.test(channel))return send(404,'text/plain','Unknown scene');const f=fitSavedScene(nativeFrame(a,channel),channel);return send(200,'text/html; charset=utf-8',f.html,{'Content-Security-Policy':f.csp+`; frame-ancestors http://${host} ${ancestors}`});}
   return send(404,'text/plain','Not found');
  }catch(e){console.error('Replay request failed:',e.message);if(!res.headersSent)send(500,'text/plain','Saved replay unavailable');else res.end();}
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const server=createReplayServer();server.on('error',e=>{console.error('Replay startup:',e.message);process.exitCode=1;});server.listen(8880,'127.0.0.1',()=>console.log('MYWAY_R692A_REPLAY_READY 8880'));
}
