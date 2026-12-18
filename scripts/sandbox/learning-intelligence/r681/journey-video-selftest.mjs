// Actual local Chromium + FFmpeg export qualification. No provider or speech synthesis.
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {nativeFrame} from './native-scene.mjs';
import {filmArtifact} from '../../creative-studio/film-agent-render.mjs';
import {pcmWav} from './narration.mjs';
import {renderQualifiedJourneyVideo,prepareJourneyVideos,createJourneyVideoCache,REPLAY_LIMITS} from './journey-video.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const duration=1.2,fps=REPLAY_LIMITS.fps,code='<canvas width="960" height="540" id="canvas"></canvas><script>const c=document.getElementById("canvas").getContext("2d");window.renderExperience=ctx=>{c.fillStyle="#123456";c.fillRect(0,0,960,540);c.fillStyle="#f0a050";c.fillRect(100+ctx.time*300,100,190,170);};</script>';
// Existing saved narration WAV fixture. Generate a short audible tone from PCM, never TTS.
const pcm=Buffer.alloc(24000*2);for(let i=0;i<24000;i++)pcm.writeInt16LE(Math.round(Math.sin(2*Math.PI*330*i/24000)*3500),i*2);
const audio=pcmWav(pcm);
const turn=(n,topic='topic')=>{const id='film-'+String(n).padStart(32,'0'),artifact_sha256=sha(code+id),m={project_id:id,learning_turn_id:'t'+n,learning_topic_id:topic,artifact_sha256,voice:'local',timeline:{duration,narration:[{id:'line1',start:0,end:duration,text:'Fixture narration.'}]},audio:[{id:'line1',duration:1,sha256:sha(audio)}]};return {id:'t'+n,topic_id:topic,artistic_production:{status:'ready',project_id:id,manifest:m}};};
const reader=(t,kind,arg)=>kind==='manifest'?t.artistic_production.manifest:kind==='audio'?audio:nativeFrame(filmArtifact(code,duration,true),arg);
const first=turn(1);const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'myway-auto-replay-'));
try{
 const fixture=process.argv.includes('--fixture');
 // Local fallback for environments without Chromium: validates the mux/decode + evidence
 // contracts with real FFmpeg output, but deliberately does not claim browser rendering.
 let renderer;
 if(fixture){renderer=async ({frame,channel,duration,audio,fps})=>{
  assert(frame.includes(channel)&&frame.includes('renderExperience'));assert.equal(sha(audio[0].bytes),first.artistic_production.manifest.audio[0].sha256);
  const out=path.join(tmp,'fixture.mp4'),wav=path.join(tmp,'fixture.wav');fs.writeFileSync(wav,audio[0].bytes);
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-f','lavfi','-i','testsrc2=size=960x540:rate='+fps,'-i',wav,'-af','apad','-t',String(duration),'-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-c:a','aac',out],{timeout:30000,windowsHide:true});
  const frames=Math.ceil(duration*fps);return {video:fs.readFileSync(out),report:{passed:true,fps,frames,duration:frames/fps,timeline_duration:duration,width:960,height:540,audio:true,network_attempts:[]}};
 };}
 const r=await renderQualifiedJourneyVideo(first,reader,{renderer});const file=path.join(tmp,'replay.mp4');fs.writeFileSync(file,r.video);
 assert.equal(r.receipt.audio,true);assert.equal(r.receipt.frames,Math.ceil(duration*fps));assert.equal(r.receipt.sha256,sha(r.video));assert.equal(r.receipt.actual_visit_recording,false);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-'],{timeout:30000,windowsHide:true});
 const raw=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-i',file,'-map','0:v:0','-vf','scale=96:54','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{timeout:30000,windowsHide:true,maxBuffer:1024*1024});
 const frameBytes=96*54*3;assert.equal(raw.length,frameBytes*r.receipt.frames);assert.notEqual(sha(raw.subarray(0,frameBytes)),sha(raw.subarray(raw.length-frameBytes)));
 await assert.rejects(renderQualifiedJourneyVideo(first,(t,k,a)=>k==='audio'?Buffer.from('tampered'):reader(t,k,a)),/hash mismatch/);
 // Cache validation is independent of Chromium availability after the first verified render.
 const cache=createJourneyVideoCache({maxBytes:r.video.length*2,maxEntries:2});let renders=0;
 const reuseRenderer=async()=>{renders++;return {video:r.video,report:{passed:true,fps,frames:r.receipt.frames,duration:r.receipt.duration,timeline_duration:duration,width:960,height:540,audio:true,network_attempts:[]}};};
 const c1=await renderQualifiedJourneyVideo(first,reader,{renderer:reuseRenderer,cache});assert.equal(c1.receipt.cache_hit,false);
 const c2=await renderQualifiedJourneyVideo(first,reader,{renderer:reuseRenderer,cache});assert.equal(c2.receipt.cache_hit,true);assert.equal(renders,1);assert.deepEqual(c1.video,c2.video);
 c2.video[0]^=1;assert.equal((await renderQualifiedJourneyVideo(first,reader,{renderer:reuseRenderer,cache})).receipt.sha256,c1.receipt.sha256,'Export consumer cannot mutate cached video');
 await assert.rejects(renderQualifiedJourneyVideo(first,(t,k,a)=>k==='audio'?Buffer.from('tampered'):reader(t,k,a),{renderer:reuseRenderer,cache}),/hash mismatch/);assert.equal(renders,1);
 const differentFrame=(t,k,a)=>{const z=reader(t,k,a);return k==='frame'?{...z,html:z.html.replace('</body>','<div>changed</div></body>')}:z;};
 assert.equal((await renderQualifiedJourneyVideo(first,differentFrame,{renderer:reuseRenderer,cache})).receipt.cache_hit,false);assert.equal(renders,2);
 await renderQualifiedJourneyVideo(turn(99),reader,{renderer:reuseRenderer,cache});assert.equal(cache.stats().entries,2);assert(cache.stats().bytes<=r.video.length*2);
 assert.equal((await renderQualifiedJourneyVideo(first,reader,{renderer:reuseRenderer,cache})).receipt.cache_hit,false,'Least recently used replay evicted');
 const selected=turn(2),other=turn(3,'other'),recent=turn(4),old=turn(5,'different');let calls=0;
 const result=await prepareJourneyVideos({turns:[first,selected,other,recent,old]},{root:selected.artistic_production.project_id,topic_id:'topic'},reader,{renderer:async()=>{calls++;if(calls===2)throw Error('fixture rendering failure');return {video:r.video,report:{passed:true,fps,frames:r.receipt.frames,duration:r.receipt.duration,timeline_duration:duration,width:960,height:540,audio:true,network_attempts:[]}};}});
 assert.deepEqual([...result.keys()].slice(0,3),[selected,recent,first].map(t=>t.artistic_production.project_id));assert.equal(calls,3);assert.equal(result.get(recent.artistic_production.project_id).status,'failed');assert.equal(result.get(other.artistic_production.project_id).status,'omitted');
 console.log('PASS local canonical replay: '+(fixture?'FFmpeg synthetic motion (Chromium not exercised)':'actual Chromium motion')+', decoded H.264/AAC MP4 with audio, verified hashes and frame count; chapter priority, failure, limits and tamper refusal. Paid API calls: 0.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
