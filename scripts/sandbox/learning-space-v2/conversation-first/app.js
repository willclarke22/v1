const $=id=>document.getElementById(id),say=s=>$('status').textContent=s,info=s=>$('film').textContent=s;
const cfg=await fetch('/config').then(r=>r.json());
for(const [k,v] of Object.entries(cfg.voices))$('voice').add(new Option(v,k));
let history=[],log=[],last,context,clips=[],buffers=[],sources=[],duration=0,offset=0,anchor=0,speed=1,playing=false,animation,loaded=false,waiting=false,ready=false,runKey=0,hasAudio=false;
const frame=$('stage'),ctx=$('picture').getContext('2d');
const sendFrame=data=>frame.contentWindow.postMessage(data,'*');
let core='',tested=false,orbit=null,yaw=0,pitch=0;
const isWorld=r=>r?.experiment?.renderer==='three';
async function getCore(){
 if(core)return;
 const res=await fetch('/three-local');
 if(!res.ok)throw Error('Installed Three.js core unavailable');
 const text=await res.text();
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 if(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')!==cfg.coreHash)throw Error('Three.js identity changed. Reload.');
 core=text;
}
const surface=$('picture');
surface.onpointerdown=e=>{
 if(!isWorld(activeTake)||!loaded)return;
 surface.setPointerCapture(e.pointerId);orbit=[e.clientX,e.clientY,yaw,pitch];studyLog.drags++;
};
surface.onpointermove=e=>{
 if(!orbit)return;
 yaw=orbit[2]-(e.clientX-orbit[0])*.008;pitch=Math.max(-1.38,Math.min(1.38,orbit[3]-(e.clientY-orbit[1])*.006));render();
};
surface.onlostpointercapture=()=>orbit=null;
surface.ondblclick=()=>{if(isWorld(activeTake)){yaw=pitch=0;render()}};
async function qualify(row){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.source));
 const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 let source=row.source;
 const report={hash,checked:0,repairs:[],errors:[]};(row.validation??=[]).push(report);
 if(hash==='12413c7e77cb250ba26274d37c0e2a80b72f4791524ca6c80b7ce3046a1ef03b'){
 source=source.replace('  ][scene];','  ];');report.repairs.push('Known Luna palette lookup fixed locally');
 }
 if(/^\s*function\s+draw\s*\(/.test(source))report.repairs.push('Full draw function recognized');
 const samples=clips.flatMap((c,i)=>[.14,.65].map(u=>({i,u,t:c.start+u*c.duration})));
 samples.unshift({i:0,t:0,u:0});samples.push({i:clips.length-1,u:1,t:duration},{i:0,t:0,u:0});
 $('report').textContent='Checking '+samples.length+' frames…';
 try{
 if(isWorld(row))await getCore();
 const result=await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{checking=null;sendFrame({stop:true});reject(Error('Validation timed out'))},28000);
 checking=data=>{clearTimeout(timer);checking=null;
 if(data?.checked===samples.length)resolve(data);else{data?.close?.();reject(Error(typeof data==='string'?data:'Unexpected worker response'))}};
 sendFrame({samples,source,lines:row.lines,core:isWorld(row)?core:undefined});
 });
 Object.assign(report,result);
 $('report').textContent=[...report.repairs,result.checked+' frames checked',result.blank.length?'Uniform samples at phrases '+[...new Set(result.blank)].join(', '):'No blank samples',result.moved?'':'No sampled motion detected'].filter(Boolean).join(' · ');
 return source;
 }catch(e){report.errors.push(e.message);$('report').textContent='Visual stopped · '+e.message+' · Original code retained locally.';return null}
}
async function replay(row){
 reset();context??=new AudioContext();void context.resume();
 if(row.importedFilm&&!row.audioPrepared){
 const voice=$('voice').value;
 if(voice!=='off'){
 try{row.speech=(await post('recover',{lines:row.spoken,voice})).speech;row.audioPrepared=true;row.replayVoice=voice}
 catch{row.warning='Local speech unavailable. Recorded caption timing.'}
 }
 }
 await show(row,row.style);
}
function time(){return playing?Math.min(duration,offset+(context.currentTime-anchor)*speed):offset}
function stop(){cancelAnimationFrame(animation);for(const s of sources)s.stop();sources=[]}
function pause(){offset=time();playing=false;stop();$('play').textContent='Play'}
function reset(){
 orbit=null;yaw=pitch=0;surface.className="";
 choose(null);dirty=false;$('report').textContent='';
 pause();runKey++;if(ready)sendFrame({stop:true});waiting=loaded=false;duration=offset=0;clips=[];buffers=[];hasAudio=false;
 $('play').disabled=true;$('seek').value=0;$('lines').replaceChildren();$('caption').textContent='';$('clock').textContent='0:00';$('empty').hidden=false;ctx.clearRect(0,0,1920,1080);info('');
}
let dirty=false;
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function render(initial){
 if(!clips.length)return;
 const t=time(),i=Math.max(0,clips.findLastIndex(c=>t>=c.start)),c=clips[i];
 $('caption').textContent=c.text;$('seek').value=t;$('clock').textContent=clock(t)+' / '+clock(duration);
 if(!loaded)return;
 if(waiting){dirty=true;return}
 dirty=false;waiting=true;sendFrame({t,i,yaw,pitch,u:Math.min(1,(t-c.start)/c.duration),...initial});
}
function tick(){if(!playing)return;render();if(time()>=duration)pause();else animation=requestAnimationFrame(tick)}
function start(){
 if(!duration||checking||blocked)return;plays++;changed();
 stop();if(offset>=duration)offset=0;
 context.resume().catch(()=>info('Enable audio in your browser and press Play.'));
 anchor=context.currentTime;playing=true;$('play').textContent='Pause';
 if(hasAudio)clips.forEach((c,i)=>{
 if(c.start+c.duration<=offset)return;
 const s=context.createBufferSource();s.buffer=buffers[i];s.playbackRate.value=speed;s.connect(context.destination);
 s.start(anchor+Math.max(0,c.start-offset)/speed,Math.max(0,offset-c.start));sources.push(s);
 });
 tick();
}
function seek(t){seeks++;changed();const resume=playing;pause();offset=t;render();if(resume&&offset<duration)start()}
$('seek').oninput=e=>seek(+e.target.value);
$('speed').onchange=e=>{const resume=playing;pause();speed=+e.target.value;if(resume)start()};
$('play').onclick=()=>playing?pause():start();
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('screen').parentElement.requestFullscreen();
const stats=m=>m.model+' · '+(m.ms/1000).toFixed(1)+'s · est. $'+m.usd.toFixed(5);
async function show(r,style){
 choose(r);surface.className=isWorld(r)?"orbit":"";const key=runKey;let warning=r.warning||'';
 if(r.speech){
 try{
 const decoded=await Promise.all(r.speech.clips.map(async c=>context.decodeAudioData(await (await fetch(c.url)).arrayBuffer())));
 if(runKey!==key)return;buffers=decoded;hasAudio=true;
 }catch{warning='Audio decode failed. Timed captions only.'}
 }
 clips=r.lines.map((text,i)=>{
 const c={text,start:duration,duration:buffers[i]?.duration||(Number.isFinite(r.recorded?.[i])&&r.recorded[i]>0&&r.recorded[i]<300?r.recorded[i]:0)||Math.max(1.2,text.trim().split(/\s+/).length/2.65)};duration+=c.duration;
 const b=document.createElement('button');b.textContent=clock(c.start)+'   '+text;b.onclick=()=>seek(c.start);$('lines').append(b);return c;
 });
 $('seek').max=duration;
 const source=await qualify(r);$('play').disabled=false;
 info(style+' · '+(r.importedFilm?'Local replay':stats(r.metrics))+(r.speech?' · voice '+(r.speech.ms/1000).toFixed(1)+'s':'')+' '+warning);
 loaded=ready&&!!source;render({source,lines:r.lines,core:isWorld(r)?core:undefined});
 if(!ready)info('Drawing sandbox unavailable. Play narration or captions.');
}
let activeTake=null,checking=null,blocked=true;
const choose=x=>activeTake=x,studyLog={drags:0},events=[],buttons=[];
$('voice').value='off';
function lock(b){blocked=b;for(const btn of buttons)btn.disabled=b;$('voice').disabled=b}
async function request(url,data){
 const resp=await fetch(url,{headers:{'X-MyWay':cfg.token,'Content-Type':'application/json'},...(data?{method:'POST',body:JSON.stringify(data)}:{})});
 if(!resp.ok)throw Error('Local request failed ('+resp.status+')');
 return resp.json()
}
const post=(name,data)=>request('/'+name,data);
const sampleWorld=`
const brass=new THREE.MeshStandardMaterial({color:0xffbc5a,metalness:.42,roughness:.28});
const rim=new THREE.MeshStandardMaterial({color:0x50cbff,emissive:0x124876});
const hoop=new THREE.TorusGeometry(2.1,.044,12,100);
const hoops=[];
for(let n=0;n<3;n++){
 const m=new THREE.Mesh(hoop,n===1?brass:rim);m.scale.setScalar(1-.16*n);scene.add(m);hoops.push(m);
}
const heart=new THREE.Mesh(new THREE.IcosahedronGeometry(.79,0),brass);scene.add(heart);
const bead=new THREE.Mesh(new THREE.SphereGeometry(.16,24,16),brass);scene.add(bead);
return (i,u,t)=>{
 hoops.forEach((m,n)=>m.rotation.set(.4+n*.8,.28*t+n*.61,.3*n));
 heart.rotation.set(.22*t,.42*t,.23);
 bead.position.set(2.1*Math.cos(t),2.1*Math.sin(t),0).applyQuaternion(hoops[0].quaternion);
 camera.position.set(3*Math.sin(.3*t),1.8*Math.cos(.42*t),7.7+.6*Math.sin(.6*t));
};`;
const query=new URLSearchParams(location.search),demo=query.get('test')==='1';
const notify=(kind,data={})=>parent.postMessage({kind,...data},'http://127.0.0.1:3001');
const session=crypto.randomUUID();
let lastReport=null,plays=0,seeks=0,recordTimer;
function record(){
 if(demo||!lastReport)return;
 const r=lastReport;
 void fetch('/observe?id='+encodeURIComponent(query.get('id')),{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-MyWay':cfg.token},
 body:JSON.stringify({session,checked:r.checked,moved:r.moved,blank:r.blank,error:r.errors?.[0],duration,drags:studyLog.drags,seeks,plays})})
 .then(r=>{if(!r.ok)throw Error()}).catch(()=>info('Playback evidence could not be saved locally.'));
}
function changed(){clearTimeout(recordTimer);recordTimer=setTimeout(record,450)}
window.addEventListener('pagehide',record);
surface.addEventListener('pointerup',changed);
const go=async()=>{
 lock(true);
 try{
  const scene=demo?{source:sampleWorld,lines:['Testing depth','Testing movement'],recorded:[3,3],experiment:{renderer:'three'},style:'WebGL2',voice:'off'}:await request('/film?id='+encodeURIComponent(query.get('id')));
  $('voice').value=scene.voice in cfg.voices?scene.voice:'off';
  const row={...scene,importedFilm:true,audioPrepared:!!scene.speech};
  say(demo?'Checking 3D…':'Loading the film…');
  await replay(row);
  const report=row.validation?.at(-1);lastReport=report;record();
  if(!loaded||demo&&(!report?.moved||report.blank.length))throw Error(report?.errors?.[0]||'Scene did not validate');
  if(demo){say('3D check passed');notify('cf-test',{hash:cfg.coreHash});return}
  say(isWorld(row)?'Drag to orbit · Double-click to reset':'');
 }catch(e){say(e.message);$('empty').textContent=e.message;if(demo)notify('cf-test',{error:e.message})}
 finally{lock(false)}
};
window.addEventListener('keydown',e=>{if(e.key==='Escape')notify('cf-exit')});
window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow)return;
 if(e.data==='ready'){
 sendFrame({source:'ctx.fillStyle="#73d4a4";ctx.fillRect(0,0,1920,1080)',lines:['check'],i:0,u:0,t:0});return
 }
 if(!ready){
 if(e.data instanceof ImageBitmap){ctx.drawImage(e.data,0,0);e.data.close();ready=ctx.getImageData(1,1,1,1).data[1]>100;ctx.clearRect(0,0,1920,1080)}
 if(ready){sendFrame({stop:true});void go()}
 else say('Drawing check failed. Try current Edge on localhost. '+String(e.data).slice(0,120));
 return
 }
 if(checking){if(e.data instanceof ImageBitmap){e.data.close();return}checking(e.data);return}
 waiting=false;
 if(e.data instanceof ImageBitmap){
 if(loaded){ctx.drawImage(e.data,0,0);$('empty').hidden=true}
 e.data.close();if(loaded&&!playing&&dirty)render();
 }else if(typeof e.data==='string'){activeTake?.validation?.at(-1)?.errors.push(e.data);loaded=false;pause();info(e.data+' · Answer retained. You can still play the narration.')}
});
frame.src='/stage';

let idle632;
function reveal632(){
 delete document.body.dataset.cinemaIdle;
 clearTimeout(idle632);
 idle632=setTimeout(()=>{if(playing&&!document.querySelector('.row:hover, details:hover'))document.body.dataset.cinemaIdle='true'},2600);
}
for(const type of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(type,reveal632,{passive:true});
new MutationObserver(reveal632).observe($('play'),{childList:true});
