// Local replay and opt-in live learning host. Saved journeys remain read-only.
import {pilotMedia} from './pilot-media.mjs';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {exportDiagnostics} from './export-diagnostics.mjs';
import {createEvidenceStore} from './evidence.mjs';
import {createLiveBridge} from './live.mjs';
import {openArtworkLibrary} from './artwork-library.mjs';
import {readArtworkPreview,resumeArtworkPublications} from './live-artwork.mjs';
import {listPublications} from './artwork-publication.mjs';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {compose,timedPlan} from '../../learning-intelligence/r681/composition.mjs';
import {fitSavedScene,addGenericGesture,fitImmersiveScene,addViewportDiagnostics} from './fit-scene.mjs';
import {isArtistic} from './artistic-chapter.mjs';
import {LEGACY,registeredSessions,buildSession,catalogEntry,checkedPath,frameFor} from './library.mjs';
import {nativeScreen,nativeFrame} from '../../learning-intelligence/r681/native-scene.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../../..');
import {runtimePaths,assertDirectoryChain} from '../../../../lib/myway-runtime/paths.mjs';
import {LOCAL_PORTS,LOCAL_NEXT_ORIGINS} from '../../../../lib/myway-runtime/config.mjs';
const storage=runtimePaths(root),folder=storage.replay;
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
export function createReplayServer({dir=folder,port=LOCAL_PORTS.replay,registry=path.join(folder,'sessions.json'),researchRoot=path.join(storage.research,'r62','real'),live=null,includeSavedReplay=!live,artworkDir=path.join(storage.backup,'sphere-artwork-v1'),sceneFrame=frameFor}={}){
 const entries=new Map();
 let artwork=live?openArtworkLibrary(artworkDir):null,artworkStamp=null,artworkState=artwork?'ready':'not_initialized',publicationStamp=null,publications=[],lastResume=0;
 const refreshArtwork=()=>{try{const stat=fs.statSync(path.join(artworkDir,'manifest.json'),{bigint:true}),stamp=[stat.mtimeNs,stat.ctimeNs,stat.size,stat.ino].join(':');if(stamp===artworkStamp)return;const next=openArtworkLibrary(artworkDir);if(next){artwork=next;artworkStamp=stamp;artworkState=next.issues.length?'ready_with_excluded_entries':'ready';}else artworkState=artwork?'retained_last_verified_catalog':'unavailable';}catch{artworkState=artwork?'retained_last_verified_catalog':fs.existsSync(artworkDir)?'unavailable':'not_initialized';}};
 const publicationSummary=current=>{
  try{const st=fs.statSync(path.join(artworkDir,'publication-status'),{bigint:true}),stamp=[st.mtimeNs,st.ctimeNs,st.ino].join(':');if(stamp!==publicationStamp){publications=listPublications(artworkDir);publicationStamp=stamp;}}catch{publications=[];publicationStamp=null;}
  return Object.fromEntries(current.filter(e=>e.live).flatMap(e=>{
   for(const chapter of [...e.chapters].reverse()){
    const r=publications.filter(r=>r.chapter?.id===chapter.id&&r.chapter.content_sha256===chapter.root_sha256&&r.topic_id===e.topicId).sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)))[0];
    if(r){const expected=r.version_id??(r.status==='retained'?r.previous_version_id:null),status=expected&&!artwork?.version(expected)?'publication_unavailable':r.status;return [[e.id,{request_id:r.request_id,chapter_id:r.chapter.id,status,widths:r.widths,version_id:r.version_id,previous_version_id:r.previous_version_id}]];}
   }
   return [];
  }));
 };
 if(includeSavedReplay){const original=loadReplay(dir);entries.set(LEGACY,{...original,id:LEGACY,title:'Upper and Lower Motor Neurons',description:'Facial motor pathways, bilateral cortical innervation and the distinction between upper and lower motor neuron lesions.',legacyFit:true});
 for(const sid of registeredSessions(registry)){try{for(const e of buildSession(checkedPath(researchRoot,sid),sid))entries.set(e.id,e);}catch(e){console.error('Registered journey unavailable:',sid,e.message);}}}
 const evidence=createEvidenceStore(path.join(dir,'replay-observations'));
 const artisticVisits=new Map();function issueArtisticVisit(entry,chapter){const now=Date.now();for(const [k,v] of artisticVisits)if(v.expires<now)artisticVisits.delete(k);while(artisticVisits.size>=256)artisticVisits.delete(artisticVisits.keys().next().value);const cap=randomBytes(32).toString('hex'),visit_id=randomUUID();artisticVisits.set(cap,{visit_id,entry:entry.id,chapter:chapter.id,hash:chapter.root_sha256,expires:now+12*3600000});return {token:cap,visit_id};}
 let liveVersion=null;const refreshLive=()=>{if(live){const v=live.deliveryVersion();if(v===liveVersion)return;const next=live.entries();for(const [id,e] of entries)if(e.live)entries.delete(id);for(const e of next)entries.set(e.id,e);liveVersion=v;}};refreshLive();
 const catalog=()=>[...entries.values()].map(e=>({...catalogEntry(e),live:!!e.live,topicId:e.live?e.topicId:null,artifactIds:e.live?[...e.scenes.keys()]:[],chapterTitle:e.live?e.chapters.at(-1)?.title??'':e.chapters[0]?.title??'',latestArtifactId:e.chapters.at(-1)?.id??null,artisticVersions:e.live?[...e.chapters,...(e.alternatives??[])].filter(isArtistic).map(c=>({id:c.id,turn_id:c.turn_id,title:c.title,environment:c.environment,alternative_of:c.alternative_of??null})):[]}));const host=`127.0.0.1:${port}`;const ancestors=LOCAL_NEXT_ORIGINS.join(' ');
 const base={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'};
 const policy=`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors ${ancestors}`;
 return http.createServer(async(req,res)=>{
  const send=(status,type,body,headers={})=>{if(res.destroyed||res.writableEnded)return;res.writeHead(status,{...base,'Content-Type':type,...headers});res.end(body);};
  try{
   if(req.headers.host!==host||!['GET','POST','OPTIONS'].includes(req.method))return send(403,'text/plain','Local request only');
   // Reject cross-site fetches; embedding the trusted player from the local Learning Space is allowed.
   const url=new URL(req.url,'http://'+host);let p=url.pathname;const origin=req.headers.origin;
   if(p.startsWith('/live/')){
    const trusted=LOCAL_NEXT_ORIGINS.includes(origin);if(!trusted)return send(403,'text/plain','Origin refused');
    const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type, x-myway-live-token'};
    const reply=(code,j)=>send(code,'application/json',JSON.stringify(j),cors);if(req.method==='OPTIONS')return send(204,'text/plain','',cors);
    if(!live)return reply(200,{enabled:false});const action=p.slice(6);
    try{if(req.method==='GET'&&action==='status')return reply(200,await live.status());
     if(action==='pilot-poster'||action==='pilot-movie'){
      if(req.method!=='GET'||process.env.MYWAY_R698B3_ARTISTIC!=='1'||!live.validToken(req.headers['x-myway-live-token']))return reply(403,{error:'Private preview unavailable'});
      try{
       const data=await pilotMedia(root,url.searchParams.get('slug'),action==='pilot-movie');
       return send(200,action==='pilot-movie'?'video/mp4':'image/jpeg',data,{...cors,'Content-Length':data.length});
      }catch{return reply(404,{error:'Local film unavailable'});}
     }
     if(req.method==='GET'&&['artwork-catalog','artwork-texture'].includes(action)){if(!live.validToken(req.headers['x-myway-live-token']))return reply(403,{error:'Live request refused'});refreshLive();refreshArtwork();const current=[...entries.values()],preview=live.artworkBusy?.()?readArtworkPreview(artworkDir):null;if(action==='artwork-catalog'){
      // Resume interrupted, accepted cinematic publications only when this
      // authenticated live catalog is read and production/export is idle.
      if(!live.artworkBusy?.()&&live.readArtistic&&Date.now()-lastResume>=30000){lastResume=Date.now();resumeArtworkPublications(root,artworkDir,current,(e,c)=>live.readArtistic(e,c,'sphere-artwork'));}
      const catalog=artwork?.catalog(current)??{};if(preview)catalog[preview.experience_id]=preview.descriptor;return reply(200,{artwork:catalog,publication:publicationSummary(current),library_status:artworkState,excluded_entries:artwork?.issues.length??0});}const b=preview&&url.searchParams.get('id')===preview.descriptor.id&&Number(url.searchParams.get('width'))===256?preview.bytes:artwork?.texture(current,url.searchParams.get('id'),Number(url.searchParams.get('width')));return b?send(200,'image/jpeg',b,cors):reply(404,{error:'Artwork unavailable'});}
     if(req.method==='GET'&&action==='journey-history'){if(!live.validToken(req.headers['x-myway-live-token']))return reply(403,{error:'Live request refused'});const id=url.searchParams.get('experience');if(!/^live-[a-f0-9]{32}$/.test(id??''))return reply(400,{error:'Invalid experience'});return reply(200,await live.inspectJourney(id));}
     if(req.method==='GET'&&action==='chapter-thumbnail'){if(!live.validToken(req.headers['x-myway-live-token']))return reply(403,{error:'Live request refused'});const id=url.searchParams.get('experience'),chapter=url.searchParams.get('chapter');if(!/^live-[a-f0-9]{32}$/.test(id??'')||!/^(t[0-9]+-bx|film-[a-f0-9]{32})$/.test(chapter??''))return reply(400,{error:'Invalid chapter'});return reply(200,{thumbnail:await live.inspectThumbnail(id,chapter)});}
     if(req.method==='GET'&&action==='learner-inspector'){if(!live.validToken(req.headers['x-myway-live-token']))return reply(403,{error:'Live request refused'});return reply(200,await live.inspectLearner());}
     if(req.method!=='POST'||!['authorize','turn','artistic-turn','artistic-review-billing','followup','pause','progress','discovery','clarification','spatial','operation-status','journey-export','environments','environment-media','reimagine'].includes(action)||req.headers['content-type']!=='application/json'||!live.validToken(req.headers['x-myway-live-token']))return reply(403,{error:'Live request refused'});
     let n=0,parts=[];for await(const b of req){n+=b.length;if(n>24000)return reply(413,{error:'Request too large'});parts.push(b);}const data=JSON.parse(Buffer.concat(parts).toString('utf8'));
     if(action==='journey-export'){if(data.confirm!==true)return reply(400,{error:'Explicit private session export consent required'});refreshLive();const entry=data.experience_id==null?null:entries.get(data.experience_id);if(data.experience_id!=null&&!entry?.live)return reply(404,{error:'Unknown live experience'});const chapter=entry?.chapters.at(-1)??null;const scope=data.scope??'full';if(!['full','topic-media'].includes(scope)||scope==='topic-media'&&!entry)return reply(400,{error:'Invalid export scope'});const {zip,included,eligible}=await live.exportUnifiedJourney(entry,chapter,null,scope);return send(200,'application/zip',zip,{...cors,'Access-Control-Expose-Headers':'x-myway-replay-count, x-myway-replay-eligible','x-myway-replay-count':String(included),'x-myway-replay-eligible':String(eligible),'Content-Disposition':'attachment; filename="MyWay-Journey-Evidence.zip"'});}if(action==='operation-status'){const receipt=await live.operationStatus(data.request_id);refreshLive();return reply(200,{operation:receipt,experiences:catalog()});}if(['artistic-turn','reimagine'].includes(action)&&data.detached!==true)throw Error('Artistic qualification requires a detached request receipt');if(data.detached===true&&['turn','followup','artistic-turn','reimagine'].includes(action)){const {detached,...payload}=data;const receipt=live.startDelivery(action,action==='followup'?payload.experience_id:null,payload,()=>live.dispatch(action,payload));return reply(202,{operation:receipt});}const result=await live.dispatch(action,data);if(action==='turn'||action==='followup'){refreshLive();result.experiences=catalog();}return reply(200,result);
    }catch(e){return reply(400,{error:String(e.message).slice(0,500)});}
   }
   if(p==='/catalog'){if((origin||req.headers['sec-fetch-site']==='cross-site')&&!LOCAL_NEXT_ORIGINS.includes(origin))return send(403,'text/plain','Origin refused');refreshLive();return send(200,'application/json',JSON.stringify({experiences:catalog()}),origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{});}
   let entry=entries.get(LEGACY);const match=/^\/experience\/([A-Za-z0-9_-]+)(\/.*)$/.exec(p);if(match){refreshLive();entry=entries.get(match[1]);p=match[2];if(!entry)return send(404,'text/plain','Unknown experience');}
   const review=!!match&&p.startsWith('/review/');if(review){p=p.slice(7);if(entry?.alternatives?.length)entry={...entry,chapters:[...entry.alternatives,...entry.chapters]};if(req.method!=='GET')return send(403,'text/plain','Review is read-only');}
   if(req.method==='POST'&&p==='/journey-export'){
    const visit=artisticVisits.get(req.headers['x-myway-artistic-token']);if(!match||!entry?.live||!live?.exportUnifiedJourney||origin!=='http://'+host||['cross-site','same-site'].includes(req.headers['sec-fetch-site'])||req.headers['content-type']!=='application/json'||!visit||visit.expires<Date.now()||visit.entry!==entry.id)return send(403,'text/plain','Cinematic export request refused');
    const chapter=entry.chapters.find(c=>isArtistic(c)&&c.id===visit.chapter&&c.root_sha256===visit.hash);if(!chapter)return send(404,'text/plain','Stale cinematic chapter');let n=0,parts=[];for await(const b of req){n+=b.length;if(n>512*1024)return send(413,'text/plain','Browser trace too large');parts.push(b);}try{const data=JSON.parse(Buffer.concat(parts).toString('utf8'));if(data.confirm!==true||data.visit_id!==visit.visit_id)throw Error('Explicit export consent and matching visit required');const trace=data.trace;if(trace&&(trace.schema!=='myway-unified-browser-trace-v1'||trace.project_id!==chapter.id||trace.artifact_sha256!==chapter.root_sha256||!Array.isArray(trace.events)||trace.events.length>300||!Array.isArray(trace.unconfirmed_observations)||trace.unconfirmed_observations.length>200||!Array.isArray(trace.recovered_unconfirmed_prior_visits)||trace.recovered_unconfirmed_prior_visits.length>200))throw Error('Invalid local trace scope');const {zip,included,eligible}=await live.exportUnifiedJourney(entry,chapter,trace??null);return send(200,'application/zip',zip,{'x-myway-replay-count':String(included),'x-myway-replay-eligible':String(eligible),'Content-Disposition':'attachment; filename="MyWay-Journey-Evidence.zip"'});}catch(e){return send(400,'application/json',JSON.stringify({error:String(e.message).slice(0,500)}));}
   }
   if(req.method==='POST'&&p==='/artistic-evidence'){
    const visit=artisticVisits.get(req.headers['x-myway-artistic-token']);if(!match||!entry?.live||!live?.artisticEvidenceEnabled||origin!=='http://'+host||['cross-site','same-site'].includes(req.headers['sec-fetch-site'])||req.headers['content-type']!=='application/json'||!visit||visit.expires<Date.now()||visit.entry!==entry.id)return send(403,'text/plain','Cinematic evidence request refused');
    const chapter=entry.chapters.find(c=>isArtistic(c)&&c.id===visit.chapter&&c.root_sha256===visit.hash);if(!chapter)return send(404,'text/plain','Stale cinematic chapter');let n=0,parts=[];for await(const b of req){n+=b.length;if(n>20000)return send(413,'text/plain','Cinematic observation too large');parts.push(b);}try{const data=JSON.parse(Buffer.concat(parts).toString('utf8'));if(data.visit_id!==visit.visit_id)throw Error('Wrong cinematic visit');const result=await live.artisticEvent(entry,chapter,data);return send(200,'application/json',JSON.stringify(result));}catch(e){return send(400,'application/json',JSON.stringify({error:String(e.message).slice(0,500)}));}
   }
   if(req.method==='POST'){
    if(!['/evidence','/followup','/continue','/adaptive-status','/export','/revision-status','/revise','/composition','/recover-revision','/repair-narration','/operation-status'].includes(p)||origin!=='http://'+host||req.headers['sec-fetch-site']==='cross-site'||req.headers['sec-fetch-site']==='same-site'||req.headers['content-type']!=='application/json'||!evidence.validToken(req.headers['x-myway-evidence-token']))return send(403,'text/plain','Evidence request refused');
    if(!entry)return send(404,'text/plain','Unknown experience');
    let size=0,parts=[],tooLarge=false;req.on('data',b=>{size+=b.length;if(size>20000){tooLarge=true;parts=[];}else if(!tooLarge)parts.push(b);});req.on('end',async()=>{if(tooLarge)return send(413,'text/plain','Observation too large');try{const data=JSON.parse(Buffer.concat(parts).toString('utf8'));if(p==='/operation-status'){if(!entry.live||!live)return send(403,'application/json',JSON.stringify({error:'Not live'}));return send(200,'application/json',JSON.stringify({operation:await live.operationStatus(data.request_id,entry.id)}));}if(entry.live&&live&&data.detached===true&&['/revise','/continue'].includes(p)){const {detached,...payload}=data;const receipt=live.startDelivery(p.slice(1),entry.id,payload,()=>p==='/revise'?live.revisionAction(entry,payload,'revise'):live.continueEntry(entry,payload));return send(202,'application/json',JSON.stringify({operation:receipt}));}if(['/revision-status','/revise','/composition','/recover-revision','/repair-narration'].includes(p)){if(!entry.live||!live)return send(403,'application/json',JSON.stringify({error:'Saved replay cannot trigger live revision'}));const result=await live.revisionAction(entry,data,p.slice(1));refreshLive();return send(200,'application/json',JSON.stringify(result));}if(p==='/export'){if(!entry.live||!live)return send(403,'application/json',JSON.stringify({error:'Research export is available for live journeys'}));const diagnostics=exportDiagnostics(entry,data);const zip=await live.exportJourney(entry,diagnostics);return send(200,'application/zip',zip,{'Content-Disposition':'attachment; filename="MyWay-Live-Journey.zip"'});}if(p==='/adaptive-status'){if(!entry.live||!live)return send(403,'application/json',JSON.stringify({error:'Not a live experience'}));return send(200,'application/json',JSON.stringify(await live.continuationStatus(entry)));}if(p==='/followup'){if(!entry.live||!live)return send(403,'application/json',JSON.stringify({error:'Follow-up requires a live experience'}));const result=await live.followup(entry,data);refreshLive();return send(200,'application/json',JSON.stringify(result));}if(p==='/continue'){if(!entry.live||!live)return send(403,'application/json',JSON.stringify({error:'Saved replay cannot trigger live continuation'}));const result=await live.continueEntry(entry,data);refreshLive();return send(200,'application/json',JSON.stringify(result));}const result=entry.live?await live.event(entry,data):evidence.write(entry,data);send(200,'application/json',JSON.stringify(result));}catch(e){send(400,'application/json',JSON.stringify({error:String(e.message).slice(0,500)}));}});return;
   }
   if(req.headers['sec-fetch-site']==='cross-site'&&!['/player','/discovery-preview'].includes(p))return send(403,'text/plain','Cross-site request refused');
   if(p==='/health')return send(200,'application/json',JSON.stringify({ready:true,release:'R6.9.2A',chapters:entry?.chapters.length??0}));
   if(p==='/player'){
    const chosen=url.searchParams.get('chapter'),chapter=chosen?entry?.chapters.find(c=>c.id===chosen):entry?.live?entry.chapters.at(-1):null;
    if(chosen&&!chapter)return send(404,'text/plain','Unknown saved chapter');
    if(isArtistic(chapter)){try{live.readArtistic(entry,chapter,'manifest');return send(200,'text/html; charset=utf-8',privateFile(here,'artistic-player.html'),{'Content-Security-Policy':policy});}catch{return send(404,'text/plain','Qualified artistic chapter unavailable');}}
    return send(200,'text/html; charset=utf-8',privateFile(here,'player.html'),{'Content-Security-Policy':policy});}
   if(p==='/artistic-player.css')return send(200,'text/css; charset=utf-8',privateFile(here,'artistic-player.css'));
   if(['/experience-player.js','/pending-evidence-outbox.mjs','/interactive-lab-runtime.mjs','/experience-contract.mjs'].includes(p))return send(200,'text/javascript; charset=utf-8',privateFile(path.resolve(here,'../../creative-studio'),p.slice(1)));
   if(p.startsWith('/artistic/')){
    if(!match||!entry?.live||!live?.readArtistic)return send(404,'text/plain','Unknown artistic experience');
    const m=/^\/artistic\/(film-[a-f0-9]{32})\/(play|frame|audio|export)$/.exec(p),chapter=m&&entry.chapters.find(c=>c.id===m[1]&&isArtistic(c));if(!chapter)return send(404,'text/plain','Unknown artistic chapter');
    try{const kind=m[2],scope='/experience/'+entry.id+(review?'/review':'')+'/artistic/'+chapter.id;
      if(kind==='play'){const data=live.readArtistic(entry,chapter,'play');return send(200,'application/json',JSON.stringify({...data,frame:scope+'/frame?channel='+data.channel,audio_base:scope+'/audio?line=',chapter,experience_id:entry.id,review,eligible_for_learner_evidence:false,...(!review&&live.artisticEvidenceEnabled?{recording:{...issueArtisticVisit(entry,chapter),followup_enabled:live.artisticFollowupEnabled===true},chapter:{...chapter,topic_id:entry.topicId}}:{})}));}
      if(kind==='frame'){const f=live.readArtistic(entry,chapter,'frame',url.searchParams.get('channel'));return send(200,'text/html; charset=utf-8',f.html,{'Content-Security-Policy':f.csp+`; frame-ancestors http://${host} ${ancestors}`});}
      if(kind==='audio'){const b=live.readArtistic(entry,chapter,'audio',url.searchParams.get('line'));const range=req.headers.range;if(range){const r=/^bytes=(\d+)-(\d*)$/.exec(range),a=r?Number(r[1]):-1,z=r?(r[2]?Math.min(b.length-1,Number(r[2])):b.length-1):-1;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(z)||a<0||a>z||a>=b.length)return send(416,'text/plain','Invalid range',{'Content-Range':`bytes */${b.length}`});return send(206,'audio/wav',b.subarray(a,z+1),{'Accept-Ranges':'bytes','Content-Range':`bytes ${a}-${z}/${b.length}`,'Content-Length':z-a+1});}return send(200,'audio/wav',b,{'Accept-Ranges':'bytes','Content-Length':b.length});}
      if(kind==='export'){const b=live.readArtistic(entry,chapter,'export');return send(200,'application/zip',b,{'Content-Disposition':'attachment; filename="MyWay-Artistic-'+chapter.id+'.zip"'});}
    }catch{return send(404,'text/plain','Qualified artistic resource unavailable');}
   }
   if(p==='/artistic-selection'&&entry?.live){const chosen=url.searchParams.get('chapter'),chapter=chosen?entry.chapters.find(c=>c.id===chosen):entry.chapters.at(-1);if(!isArtistic(chapter))return send(404,'text/plain','Unknown artistic chapter');return send(200,'application/json',JSON.stringify({id:chapter.id,chapters:entry.chapters.map(c=>({id:c.id,title:c.title,runtime:c.runtime??'legacy'})),review}));}
   if(p==='/discovery-preview'&&entry?.live)return send(200,'text/html; charset=utf-8',privateFile(here,'discovery-preview.html'),{'Content-Security-Policy':policy});
   if(p==='/discovery-preview.js'||p==='/discovery-preview.css')return send(200,p.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8',privateFile(here,p.slice(1)));
   if(p==='/composition.mjs')return send(200,'text/javascript; charset=utf-8',privateFile(path.resolve(here,'../../learning-intelligence/r681'),'composition.mjs'));
   if(p==='/player.js'||p==='/player.css')return send(200,p.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8',privateFile(here,p.slice(1)));
   if(!entry)return send(404,'text/plain','Unknown experience');
   const {scenes,audio}=entry,chapters=entry.chapters.filter(c=>!isArtistic(c));
   if(p==='/manifest'){const chosen=url.searchParams.get('chapter'),index=chosen?chapters.findIndex(c=>c.id===chosen):-1;if(review&&chosen&&index<0)return send(404,'text/plain','Unknown saved chapter');return send(200,'application/json',JSON.stringify({chapters,experienceId:entry.id,legacy:entry.legacyFit,live:!!entry.live&&!review,review,initialPart:review&&index>=0?index:entry.live?chapters.length-1:0,evidenceToken:review?null:evidence.token}));}
   if(p.startsWith('/audio/')){const b=audio.get(p.slice(7));if(!b)return send(404,'text/plain','Unknown audio');
    // Seeking needs HTTP byte ranges. Only one bounded range; no file path resolution.
    const range=req.headers.range;if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);if(!m)return send(416,'text/plain','Invalid range',{'Content-Range':`bytes */${b.length}`});const a=Number(m[1]),z=m[2]?Math.min(b.length-1,Number(m[2])):b.length-1;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(z)||a>z||a>=b.length)return send(416,'text/plain','Invalid range',{'Content-Range':`bytes */${b.length}`});return send(206,'audio/wav',b.subarray(a,z+1),{'Accept-Ranges':'bytes','Content-Range':`bytes ${a}-${z}/${b.length}`,'Content-Length':z-a+1});}return send(200,'audio/wav',b,{'Accept-Ranges':'bytes','Content-Length':b.length});}
   if(p.startsWith('/scene/')){const a=scenes.get(p.slice(7)),channel=url.searchParams.get('channel');if(!a||!channel||!/^[a-f0-9]{32}$/.test(channel))return send(404,'text/plain','Unknown scene');const f=entry.legacyFit?fitSavedScene(nativeFrame(a,channel),channel):a.policy.allowed&&a.policy.kind!=='text'?addGenericGesture(fitImmersiveScene(sceneFrame(a.artifact,a.policy.kind,channel,entry),a.policy.kind),channel):null;if(!f)return send(404,'text/plain','Scene unavailable');return send(200,'text/html; charset=utf-8',addViewportDiagnostics(f,channel,entry.legacyFit?'legacy':'authored').html,{'Content-Security-Policy':f.csp+`; frame-ancestors http://${host} ${ancestors}`});}
   return send(404,'text/plain','Not found');
  }catch(e){console.error('Replay request failed:',e.message);if(!res.headersSent)send(500,'text/plain','Saved replay unavailable');else res.end();}
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.env.MYWAY_R693A_LIVE==='1')assertDirectoryChain(root,storage.liveSession);
 const live=await createLiveBridge({enabled:process.env.MYWAY_R693A_LIVE==='1',unmetered:true,output:storage.liveOutput});
 const server=createReplayServer({live});server.on('close',()=>live?.close());server.on('error',e=>{console.error('Replay startup:',e.message);process.exitCode=1;});server.listen(LOCAL_PORTS.replay,'127.0.0.1',()=>console.log('MYWAY_R692A_REPLAY_READY '+LOCAL_PORTS.replay));
}
