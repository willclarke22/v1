const $=id=>document.getElementById(id),say=s=>$('status').textContent=s,info=s=>$('film').textContent=s;
const cfg=await fetch('/config').then(r=>r.json());
for(const [k,v] of Object.entries(cfg.voices))$('voice').add(new Option(v,k));
let history=[],log=[],last,context,clips=[],buffers=[],sources=[],duration=0,offset=0,anchor=0,speed=1,playing=false,animation,loaded=false,waiting=false,ready=false,runKey=0,hasAudio=false;
let frame=$('stage'),switching951=false,comparison=false;const ctx=$('picture').getContext('2d');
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
surface.ondblclick=e=>{
 if($('select93')){e.preventDefault();$('select93').click()}
 else if(isWorld(activeTake)){yaw=pitch=0;render()}
};
function timeline97(row,decoded=[]){
 let total=0;
 const cues=row.lines.map((text,i)=>{
  const d=row.recorded?.[i];
  const duration=decoded[i]?.duration||(Number.isFinite(d)&&d>0&&d<300?d:0)||Math.max(1.2,text.trim().split(/\s+/).length/2.65);
  const cue={text,start:total,duration};total+=duration;return cue
 });
 return {cues,total,decoded}
}
function point97(old,timing){
 const cue=timing.cues[old.i];
 if(!cue)throw Error('Revision has no matching phrase');
 return {...old,t:cue.start+old.u*cue.duration}
}
async function prepare97(row){
 let decoded=[];
 if(row.speech){
  if(row.speech.clips.length!==row.lines.length)throw Error('Incomplete narration');
  decoded=await Promise.all(row.speech.clips.map(async(c,i)=>{
   const old=activeTake.speech?.clips?.[i];
   if(buffers[i]&&old&&(old.url===c.url||c.sha&&old.sha===c.sha))return buffers[i];
   const res=await fetch(c.url);
   if(!res.ok)throw Error('Local speech unavailable');
   return context.decodeAudioData(await res.arrayBuffer())
  }))
 }else if(row.voice!=='off'&&row.spoken?.length){
  row.speech=(await post('recover',{lines:row.spoken,voice:row.voice})).speech;
  if(!row.speech)throw Error('Could not restore local speech');
  return prepare97(row)
 }
 return timeline97(row,decoded)
}
function install97(timing,point){
 buffers=timing.decoded;clips=timing.cues;duration=timing.total;hasAudio=!!buffers.length;offset=point.t;
 $('seek').max=duration;$('seek').value=offset;$('caption').textContent=clips[point.i].text;
 $('clock').textContent=clock(offset)+' / '+clock(duration);
 $('lines').replaceChildren();
 for(const c of clips){
  const b=document.createElement('button');b.textContent=clock(c.start)+'   '+c.text;
  b.onclick=()=>seek(c.start);$('lines').append(b)
 }
}

async function qualify(row,send=sendFrame,receive=null,timing=null){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.source));
 const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 let source=row.source;
 const report={hash,checked:0,repairs:[],errors:[]};(row.validation??=[]).push(report);
 if(hash==='12413c7e77cb250ba26274d37c0e2a80b72f4791524ca6c80b7ce3046a1ef03b'){
 source=source.replace('  ][scene];','  ];');report.repairs.push('Known Luna palette lookup fixed locally');
 }
 if(/^\s*function\s+draw\s*\(/.test(source))report.repairs.push('Full draw function recognized');
 const cues=timing?.cues??clips;const samples=cues.flatMap((c,i)=>[.14,.65].map(u=>({i,u,t:c.start+u*c.duration})));
 samples.unshift({i:0,t:0,u:0});samples.push({i:cues.length-1,u:1,t:timing?.total??duration},{i:0,t:0,u:0});
 $('report').textContent='Checking '+samples.length+' frames…';
 try{
 if(isWorld(row))await getCore();
 const result=receive?await receive(()=>send({samples,source,lines:row.lines,core:isWorld(row)?core:undefined}),28000):await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{checking=null;sendFrame({stop:true});reject(Error('Validation timed out'))},28000);
 checking=data=>{clearTimeout(timer);checking=null;
 if(data?.checked===samples.length)resolve(data);else{data?.close?.();reject(Error(typeof data==='string'?data:'Unexpected worker response'))}};
 sendFrame({samples,source,lines:row.lines,core:isWorld(row)?core:undefined});
 });
 if(result?.checked!==samples.length||!Array.isArray(result.blank))throw Error('Invalid frame check');
 Object.assign(report,result);
 $('report').textContent=[...report.repairs,result.checked+' frames checked',result.blank.length?'Uniform samples at phrases '+[...new Set(result.blank)].join(', '):'No blank samples',result.moved?'':'No sampled motion detected'].filter(Boolean).join(' · ');
 return source;
 }catch(e){report.errors.push(e.message);$('report').textContent='Visual stopped · '+e.message+' · Original code retained locally.';return null}
}
async function replay(row){
 reset();context??=new AudioContext();if(visible941)void context.resume();
 if(row.importedFilm&&!row.audioPrepared){
 const voice=$('voice').value;
 if(voice!=='off'){
 if(!visible941)await firstOpen941;
 try{row.speech=(await post('recover',{lines:row.spoken,voice})).speech;row.audioPrepared=true;row.replayVoice=voice}
 catch{row.warning='Local speech unavailable. Recorded caption timing.'}
 }
 }
 await show(row,row.style);
}
function time(){return playing?Math.min(duration,offset+(context.currentTime-anchor)*speed):offset}
function stop(){cancelAnimationFrame(animation);for(const s of sources)s.stop();sources=[]}
function pause(){if(playing)changed();offset=time();playing=false;stop();$('play').textContent='Play'}
function reset(){
 orbit=null;yaw=pitch=0;surface.className="";
 choose(null);dirty=false;$('report').textContent='';
 pause();runKey++;if(ready)sendFrame({stop:true});waiting=loaded=false;duration=offset=0;clips=[];buffers=[];hasAudio=false;
 $('play').disabled=true;$('seek').value=0;$('lines').replaceChildren();$('caption').textContent='';$('clock').textContent='0:00';$('empty').hidden=false;ctx.clearRect(0,0,1920,1080);info('');
}
let frame91=null,last91=null;
const shots91=[],marks91=[.07,.50,.90];
function presented91(){
 if(!visible941||query.get('visualMemory')!=='1'||!activeTake?.visualVersion||!frame91||!duration||demo)return;
 last91=frame91;
 const ratio=frame91.t/duration;
 const slot=marks91.findIndex((p,i)=>ratio>=p&&ratio<(marks91[i+1]??1.01));
 if(slot<0||shots91[slot])return;
 try{
  const mini=document.createElement('canvas');mini.width=192;mini.height=108;
  mini.getContext('2d').drawImage(surface,0,0,192,108);
  const jpeg=mini.toDataURL('image/jpeg',.56);
  shots91[slot]={...frame91,jpeg:jpeg.length<=11000?jpeg:''};
  changed();
 }catch{shots91[slot]={...frame91,jpeg:''}}
}
let dirty=false;
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function render(initial){
 if(!clips.length)return;
 const t=time(),i=Math.max(0,clips.findLastIndex(c=>t>=c.start)),c=clips[i];
 $('caption').textContent=c.text;$('seek').value=t;$('clock').textContent=clock(t)+' / '+clock(duration);
 if(!loaded)return;
 if(waiting){dirty=true;return}
 dirty=false;waiting=true;frame91={t,i,yaw,pitch,u:Math.min(1,(t-c.start)/c.duration)};sendFrame({...frame91,...initial});
}
function tick(){if(!playing)return;render();if(time()>=duration)pause();else animation=requestAnimationFrame(tick)}
function start(){
 if(comparison||switching951||!visible941||!duration||checking||blocked)return;plays++;changed();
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
 if(r.preview94){
  const f=r.preview94.frame;
  offset=point97(f,{cues:clips}).t;yaw=f.yaw;pitch=f.pitch
 }
 loaded=ready&&!!source;render({source,lines:r.lines,core:isWorld(r)?core:undefined});
 if(!ready)info('Drawing sandbox unavailable. Play narration or captions.');
}
let activeTake=null,checking=null,blocked=true;
const choose=x=>activeTake=x,studyLog={drags:0},events=[],buttons=[];
$('voice').value='off';
function lock(b){blocked=b;for(const btn of buttons)btn.disabled=b;$('voice').disabled=b}
async function request(url,data){
 if(url.startsWith('/film?')&&!url.includes('&edit94=')&&query.has('edit94'))url+='&edit94='+encodeURIComponent(query.get('edit94'));
 const resp=await fetch(url,{headers:{'X-MyWay':cfg.token,'Content-Type':'application/json'},...(data?{method:'POST',body:JSON.stringify(data)}:{})});
 if(!resp.ok&&url.startsWith('/send971'))throw Error((await resp.json()).error||'Request failed');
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
let prepared941=false;
let visible941=query.get('warm941')!=='1';
let release941;
const firstOpen941=new Promise(resolve=>{release941=resolve});
if(!visible941){
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!=='http://127.0.0.1:3001'||e.data?.kind!=='cf-visible941')return;
  const next=e.data.active===true;
  if(next===visible941)return;
  if(!next){pause();record();visible941=false;return}
  visible941=true;release941();void commit95();
  if(lastReport){if(loaded&&!waiting)render();record()}
 });
 notify('cf-mounted941');
}
const session=crypto.randomUUID();
let lastReport=null,plays=0,seeks=0,recordTimer;
function record(){
 if(!visible941||demo||pending95||!lastReport)return;
 const r=lastReport;
 void fetch('/observe?id='+encodeURIComponent(query.get('id')),{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-MyWay':cfg.token},
 body:JSON.stringify({revision:activeTake?.revision?.key||"original",visual:activeTake?.visualVersion&&last91?{version:activeTake.visualVersion,sourceHash:r.hash,last:last91,shots:shots91.filter(Boolean)}:undefined,session,checked:r.checked,moved:r.moved,blank:r.blank,error:r.errors?.[0],duration,drags:studyLog.drags,seeks,plays})})
 .then(r=>{if(!r.ok)throw Error()}).catch(()=>info('Playback evidence could not be saved locally.'));
}
function changed(){clearTimeout(recordTimer);recordTimer=setTimeout(record,450)}
window.addEventListener('pagehide',record);
surface.addEventListener('pointerup',changed);
const go=async()=>{
 lock(true);
 try{
  const scene=demo?{source:sampleWorld,lines:['Testing depth','Testing movement'],recorded:[3,3],experiment:{renderer:'three'},style:'WebGL2',voice:'off'}:await request('/film?id='+encodeURIComponent(query.get('id')));
  configure94(scene);
  $('voice').value=scene.voice in cfg.voices?scene.voice:'off';
  const row={...scene,importedFilm:true,audioPrepared:!!scene.speech};
  say(demo?'Checking 3D…':'Loading the film…');
  await replay(row);
  const report=row.validation?.at(-1);lastReport=report;record();
  if(!loaded||demo&&(!report?.moved||report.blank.length))throw Error(report?.errors?.[0]||'Scene did not validate');
  if(demo){say('3D check passed');notify('cf-test',{hash:cfg.coreHash});return}
  say(isWorld(row)?'Drag to orbit · Double-click to select':'');
 }catch(e){say(e.message);$('empty').textContent=e.message;if(demo)notify('cf-test',{error:e.message})}
 finally{lock(false)}
};
window.addEventListener('keydown',e=>{if(!selecting93&&e.key==='Escape')notify('cf-exit')});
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
 if(loaded&&!selecting93&&!switching951&&!comparison){ctx.drawImage(e.data,0,0);displayed93=frame91;void commit95();if($('select93'))$('select93').disabled=false;presented91();$('empty').hidden=true;if(!prepared941&&query.has('warm941')){prepared941=true;notify('cf-prepared941')}}
 e.data.close();if(loaded&&!playing&&dirty)render();
 }else if(typeof e.data==='string'){activeTake?.validation?.at(-1)?.errors.push(e.data);loaded=false;pause();info(e.data+' · Answer retained. You can still play the narration.')}
});
function rect93(a,b,square){
 let dx=b.x-a.x,dy=b.y-a.y;
 if(square){
  const side=Math.min(Math.abs(dx),Math.abs(dy));
  dx=Math.sign(dx)*side;dy=Math.sign(dy)*side;
 }
 return {x:Math.min(a.x,a.x+dx)/1920,y:Math.min(a.y,a.y+dy)/1080,w:Math.abs(dx)/1920,h:Math.abs(dy)/1080};
}
let pending95=false,commit95=()=>{};
let configure94=()=>{};
let displayed93=null,selecting93=false;
function setup93(){
 if(demo||!cfg.token||!query.get('id'))return;
 const screen=$('screen'),root=screen.parentElement;
 function add(parent,tag,id,text){
  const el=document.createElement(tag);el.id=id;if(text)el.textContent=text;parent.append(el);return el
 }
 const launch=add($('play').parentElement,'button','select93','Select area');
 $('full').before(launch);launch.title='Select area (S)';launch.disabled=true;
 const layer=add(screen,'div','area93'),box=add(layer,'div','box93'),bar=add(root,'div','bar93');
 const hint=add(bar,'span','hint93'),note=add(bar,'input','note93');
 note.maxLength=360;note.placeholder='Ask a question or describe an edit';note.setAttribute('aria-label','Question or editing instruction');
 const save=add(bar,'button','save93','Save area'),cancel=add(bar,'button','cancel93','Cancel');
 const toast=add(root,'div','toast93');toast.setAttribute('role','status');

 const disclosure=add(bar,'small','cost94','');
 const strip=add(root,'div','strip95'),back=add(strip,'button','undo95','↶ Undo'),forward=add(strip,'button','redo95','Redo ↷'),open=add(strip,'button','history95','History');
 const list=add(root,'div','versions95');
 $('full').before(strip);
 const tools=document.createElement('div');tools.id='tools961';tools.append(back,forward);
 open.setAttribute('aria-controls','versions95');open.title='Revision history · Undo / Redo';
 window.addEventListener('keydown',e=>{
  if(!visible941||strip.hidden||selecting93||comparison||switching951||blocked||pending95||e.repeat||e.altKey||!(e.ctrlKey||e.metaKey)||e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
  const key=e.key.toLowerCase();
  if(key!=='z'&&key!=='y')return;
  e.preventDefault();(key==='y'||e.shiftKey?forward:back).click()
 });
 strip.hidden=list.hidden=true;
 let generation=0,restorePlay=false;
 const filmId=encodeURIComponent(query.get('id'));
 const panel=add(root,'div','split951'),canvas=add(panel,'canvas','image951');
 canvas.width=1920;canvas.height=1080;
 const handle=add(panel,'input','drag951'),line=add(panel,'span','line951');
 handle.type='range';handle.min='0';handle.max='100';handle.setAttribute('aria-label','Revision comparison divider');
 const label=add(panel,'span','label951'),done=add(panel,'button','done951','Close comparison');
 panel.hidden=true;
 function divide(){
  line.style.left=handle.value+'%';
  canvas.style.clipPath='inset(0 '+(100-Number(handle.value))+'% 0 0)'
 }
 handle.oninput=divide;
 function endComparison(){
  if(!comparison)return;
  comparison=false;panel.hidden=true;root.classList.remove('compare951');
  if(restorePlay&&offset<duration)start()
 }
 done.onclick=endComparison;
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(comparison||!list.hidden||switching951)){
   e.stopImmediatePropagation();e.preventDefault();list.hidden=true;stop982();generation++;endComparison()
  }
 },true);
 async function candidate(key){
  const row=await request('/film?id='+filmId+'&edit94='+encodeURIComponent(key));
  if(row.visualVersion!==activeTake.visualVersion||row.revision?.key!==key||row.revision.current!==activeTake.revision.key)throw Error('Film changed. Reopen it.');
  return row
 }
 async function stage951(row,point,validate,timing=timeline97(row)){
  point=point97(point,timing);
  const stage=document.createElement('iframe');
  stage.hidden=true;stage.setAttribute('sandbox','allow-scripts');stage.title='Isolated revision renderer';
  function receive(send,ms){
   return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(null),ms);
    function listen(e){if(e.source===stage.contentWindow)finish(e.data)}
    function finish(data){
     clearTimeout(timer);window.removeEventListener('message',listen);
     if(data===null||typeof data==='string'&&data!=='ready')reject(Error('Revision rendering failed'));
     else resolve(data)
    }
    window.addEventListener('message',listen);send()
   })
  }
  try{
   const signal=await receive(()=>{stage.src='/stage';document.body.append(stage)},8000);
   if(signal!=='ready')throw Error('Renderer unavailable');
   if(isWorld(row))await getCore();
   const send=d=>stage.contentWindow.postMessage(d,'*');
   const source=validate?await qualify(row,send,receive,timing):row.source;
   if(!source)throw Error('Revision failed validation');
   const picture=await receive(()=>send({...point,source,lines:row.lines,core:isWorld(row)?core:undefined}),6000);
   if(!(picture instanceof ImageBitmap))throw Error('No frame');
   return {stage,picture}
  }catch(e){stage.remove();throw e}
 }
 function freeze(){
  const point={...displayed93};
  restorePlay=playing;pause();dirty=false;orbit=null;
  offset=point.t;yaw=point.yaw;pitch=point.pitch;
  $('caption').textContent=clips[point.i].text;$('seek').value=offset;$('clock').textContent=clock(offset)+' / '+clock(duration);
  list.hidden=true;stop982();generation++;switching951=true;root.classList.add('loading951');
  return point
 }
 function thaw(){
  switching951=false;root.classList.remove('loading951');
  if(!comparison&&restorePlay&&offset<duration)start()
 }
 async function view951(key,title,first97){
  if(!displayed93||pending95||switching951||comparison||selecting93||blocked)return;
  const point=freeze();let result;
  try{
   const row=await candidate(key);
   const timing=title?timeline97(row):await prepare97(row);
   const from=Number.isInteger(first97)?{...point,i:first97,u:0}:point;const destination=point97(from,timing);
   result=await stage951(row,from,!title,timing);
   const {picture,stage}=result;
   if(title){
    const g=canvas.getContext('2d');g.fillStyle='#030309';g.fillRect(0,0,1920,1080);g.drawImage(picture,0,0);
    label.textContent=title+' · '+clock(point.t);handle.value='50';divide();
    comparison=true;panel.hidden=false;root.classList.add('compare951');handle.focus();return
   }
   if(!visible941)throw Error('Player closed');
   row.revision=await request('/activate95?id='+filmId,{version:row.visualVersion,key,expected:activeTake.revision.key});
   const previous=frame;frame=stage;previous.remove();stage.id='stage';result.stage=null;
   waiting=dirty=false;loaded=true;frame91=displayed93=destination;install97(timing,destination);
   ctx.clearRect(0,0,1920,1080);ctx.drawImage(picture,0,0);
   lastReport=row.validation.at(-1);last91=null;shots91.length=0;
   choose(row);configure94(row);presented91();record();
   tell((Number.isInteger(first97)?'Revised explanation · Play from ':'Version switched · ')+clock(destination.t))
  }catch(e){tell(e.message+' · Reopen the film to refresh History.')}
  finally{result?.picture.close();result?.stage?.remove();thaw()}
 }
 function switch94(key,first97){if(key)void view951(key,null,first97)}
 const previews982=new Map();
 let stop982=()=>{};
 function thumbnails(){
  stop982();
  const token=++generation,point={...displayed93},current=document.createElement('canvas');
  current.width=160;current.height=90;current.getContext('2d').drawImage(surface,0,0,160,90);
  const thumbs=[...list.querySelectorAll('canvas')],pending=new Set(thumbs);
  for(const thumb of thumbs)thumb.getContext('2d').clearRect(0,0,160,90);
  const valid=()=>token===generation&&!list.hidden&&!switching951&&visible941;
  let running=false;
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(()=>void pump(),{root:list,rootMargin:'80px 0px'}):null;
  stop982=()=>{observer?.disconnect();pending.clear();list.removeEventListener('scroll',pump)};
  function near(thumb){
   const r=thumb.getBoundingClientRect(),box=list.getBoundingClientRect();
   return r.bottom>=box.top-80&&r.top<=box.bottom+80
  }
  async function pump(){
   if(running||!valid())return;
   running=true;
   try{
    while(valid()){
     const thumb=[...pending].find(near);
     if(!thumb)break;
     pending.delete(thumb);observer?.unobserve(thumb);
     const key=thumb.dataset.key;
     const id=JSON.stringify([filmId,activeTake.visualVersion,activeTake.revision.key,key,point.i,point.u,point.t,point.yaw,point.pitch]);
     let result;
     try{
      let image=key===activeTake.revision.key?current:previews982.get(id);
      if(!image){
       const row=await candidate(key);
       if(!valid())return;
       result=await stage951(row,point,false);
       if(!valid())return;
       image=document.createElement('canvas');image.width=160;image.height=90;
       image.getContext('2d').drawImage(result.picture,0,0,160,90);
       previews982.set(id,image);
       if(previews982.size>48)previews982.delete(previews982.keys().next().value)
      }
      thumb.getContext('2d').drawImage(image,0,0)
     }catch{if(valid())thumb.title='Preview unavailable'}
     finally{result?.picture.close();result?.stage?.remove()}
    }
   }finally{running=false}
  }
  for(const thumb of thumbs)observer?.observe(thumb);
  list.addEventListener('scroll',pump,{passive:true});
  void pump()
 }
 open.onclick=()=>{
  if(!displayed93||switching951||pending95||comparison)return;
  list.hidden=!list.hidden;open.setAttribute('aria-expanded',String(!list.hidden));
  if(list.hidden){stop982();generation++}else thumbnails()
 };
 const resetView=add(root,'button','camera94','Reset view');
 resetView.hidden=true;resetView.onclick=()=>{yaw=pitch=0;render()};
 configure94=scene=>{
  resetView.hidden=!isWorld(scene);
  const r=scene.revision;
  if(!r||r.rows.length<2)return;
  strip.hidden=false;
  function draw(v){
   const number=k=>v.rows.findIndex(item=>item.key===k)+1;
   open.textContent='V'+number(v.key);open.setAttribute('aria-label','Revision history, version '+number(v.key));
   back.disabled=!v.undo;forward.disabled=!v.redo;
   back.onclick=()=>switch94(v.undo);forward.onclick=()=>switch94(v.redo);
   list.replaceChildren(tools);
   for(const item of v.rows.slice().reverse()){
    const row=document.createElement('button');
    row.textContent='V'+number(item.key)+' · '+item.label;
    row.disabled=item.key===v.key;
    row.onclick=()=>switch94(item.key);
    if(item.parent){
     const meta=document.createElement('small');
     meta.textContent=(item.scope?item.scope+' · ':'')+'From V'+number(item.parent)+' · '+new Date(item.at).toLocaleString()+(Number.isFinite(item.usd)?' · $'+item.usd.toFixed(5):'')+(Number.isFinite(item.ms)?' · '+(item.ms/1000).toFixed(1)+'s':'');
     row.append(meta)
    }
    const group=document.createElement('div'),thumb=document.createElement('canvas');
    thumb.width=160;thumb.height=90;thumb.dataset.key=item.key;thumb.setAttribute('aria-hidden','true');
    row.prepend(thumb);group.append(row);
    if(item.key!==v.key){
     const compare=document.createElement('button');compare.textContent='Compare';
     compare.onclick=()=>void view951(item.key,'V'+number(item.key)+' left / V'+number(v.key)+' right');
     group.append(compare)
    }
    list.append(group)
   }
  }
  draw(r);
  if(r.current!==r.key){
   pending95=true;
   commit95=async()=>{
    if(!pending95||!visible941||!loaded||!displayed93)return;
    commit95=()=>{};
    try{
     const updated=await request('/activate95?id='+encodeURIComponent(query.get('id')),{version:scene.visualVersion,key:r.key,expected:r.current});
     draw(updated);pending95=false;presented91();record();
     tell('Version saved locally')
    }catch{tell('Version could not be saved. Reopen the film.')}
   }
  }
 };
 const ask=add(bar,'button','ask96','Send');
 note.after(ask);
 const more=add(bar,'button','more961','•••');
 more.title='More actions';more.setAttribute('aria-label','More actions');
 const extras=add(bar,'div','extras961');extras.hidden=true;
 more.onclick=()=>{extras.hidden=!extras.hidden;more.setAttribute('aria-expanded',String(!extras.hidden))};
 const prior=add(bar,'button','prior96','Past Q&A');
 extras.append(prior,save);
 save.title='Save this frame location, rectangle and note to the local journey export';
 save.textContent='Save area for export';
 bar.append(cancel,extras,disclosure);
 const answer=add(bar,'div','answer96');
 answer.setAttribute('role','status');answer.hidden=true;
 function show96(message){
  answer.textContent=message;answer.hidden=false;answer.scrollTop=0;
  bar.scrollTop=0
 }
 function summary96(q){
  const price=Number.isFinite(q.metrics?.usd)?' · estimated $'+q.metrics.usd.toFixed(5):'';
  const time=Number.isFinite(q.metrics?.ms)?' · '+(q.metrics.ms/1000).toFixed(1)+'s':'';
  return clock(q.area.frame.t)+' · '+q.area.note+'\n'+(q.answer||q.error)+price+time
 }
 function lock96(value){
  busy=ask.disabled=save.disabled=more.disabled=cancel.disabled=note.disabled=prior.disabled=value
 }
 prior.onclick=async()=>{
  if(busy)return;
  lock96(true);
  try{
   const items=await request('/questions96?id='+filmId+'&revision='+encodeURIComponent(activeTake.revision.key));
   show96(items.map(summary96).join('\n\n')||'No saved questions on this version.')
  }catch(e){show96(e.message)}
  finally{lock96(false)}
 };
 let reply971=null,last983=null;
 function reset971(){
  reply971=null;
  note.placeholder='Ask a question or describe a change';
  disclosure.textContent='Sol can answer, clarify or revise. Each Send shares this marked frame, selection, drawing code, full narration and up to 3 exchanges here. One request · US$0.50 reservation limit.'
 }
 note.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();ask.click()}
 });
 ask.onclick=async()=>{
  if(!rect||busy)return;
  if(!note.value.trim()){note.focus();hint.textContent='Describe a change or ask a question';return}
  lock96(true);ask.textContent='Sending…';
  show96('Looking at the selection…');
  try{
   const c=document.createElement('canvas');c.width=960;c.height=540;
   const g=c.getContext('2d');g.drawImage(surface,0,0,960,540);
   g.strokeStyle='#00eaff';g.lineWidth=2;g.strokeRect(rect.x*960,rect.y*540,rect.w*960,rect.h*540);
   const packet983={replyTo:reply971,parent:activeTake.revision.key,version:activeTake.visualVersion,region:rect,frame:displayed93,note:note.value,jpeg:c.toDataURL('image/jpeg',.78),confirm:true,cap:.5};
   const bytes983=new TextEncoder().encode(JSON.stringify([filmId,packet983]));
   const tag983='mw983:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes983)),b=>b.toString(16).padStart(2,'0')).join('');
   let request983=last983?.tag===tag983?last983.id:null;
   try{request983=request983||sessionStorage.getItem(tag983)}catch{}
   request983=request983||crypto.randomUUID();
   last983={tag:tag983,id:request983};
   try{sessionStorage.setItem(tag983,request983)}catch{}
   const result=await request('/send971?id='+filmId,{...packet983,request983});
   last983=null;
   try{sessionStorage.removeItem(tag983)}catch{}
   if(result.action==='revise'){
    lock96(false);close();switch94(result.key,result.first97)
   }else{
    reply971=result.id;
    show96(summary96(result));note.value='';cancel.textContent='Done';
    note.placeholder=result.action==='clarify'?'Reply about the same selection…':'Ask a follow-up or describe a change…'
   }
  }catch(e){show96(e.message+' · No automatic retry. Check History and Past Q&A before resending.')}
  finally{lock96(false);ask.textContent='Send';if(selecting93)note.focus()}
 };
 layer.hidden=bar.hidden=toast.hidden=true;
 let rect,drag,busy=false,timer;
 function tell(t){toast.textContent=t;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,3200)}
 function fit(){
  const r=surface.getBoundingClientRect(),p=screen.getBoundingClientRect(),k=Math.min(r.width/1920,r.height/1080);
  Object.assign(layer.style,{width:1920*k+'px',height:1080*k+'px',left:r.left-p.left+(r.width-1920*k)/2+'px',top:r.top-p.top+(r.height-1080*k)/2+'px'})
 }
 new ResizeObserver(fit).observe(surface);
 function paint(){
  if(!rect)extras.hidden=true;
  box.hidden=!rect;ask.hidden=prior.hidden=more.hidden=disclosure.hidden=save.hidden=note.hidden=!rect;
  bar.classList.toggle('below',!!rect&&rect.y+rect.h/2<.5);
  hint.textContent=rect?Math.round(rect.w*1920)+' × '+Math.round(rect.h*1080):'Drag to select · Shift for square';
  if(rect)Object.assign(box.style,{left:rect.x*100+'%',top:rect.y*100+'%',width:rect.w*100+'%',height:rect.h*100+'%'})
 }
 function close(){
  if(busy)return;
  selecting93=false;drag=null;layer.hidden=bar.hidden=true;root.classList.remove('mark93');launch.focus()
 }
 launch.onclick=()=>{
  if(switching951||comparison||!loaded||blocked||!displayed93||selecting93)return;
  if(pending95)return tell("Open a saved version before editing.");
  list.hidden=true;stop982();generation++;
  if(!activeTake.visualVersion||query.get('visualMemory')!=='1')return tell('Saving areas requires visual memory for this film.');
  pause();dirty=false;orbit=null;selecting93=true;
  offset=displayed93.t;yaw=displayed93.yaw;pitch=displayed93.pitch;
  $('seek').value=offset;$('caption').textContent=clips[displayed93.i].text;$('clock').textContent=clock(offset)+' / '+clock(duration);
  rect=null;answer.hidden=true;cancel.textContent='Cancel';note.value='';extras.hidden=true;more.setAttribute('aria-expanded','false');reset971();root.classList.add('mark93');layer.hidden=bar.hidden=false;toast.hidden=true;
  fit();paint();cancel.focus()
 };
 cancel.onclick=close;
 window.addEventListener('keydown',e=>{
  if(selecting93&&e.key==='Escape'){e.preventDefault();close()}
  else if(!selecting93&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.toLowerCase()==='s'&&!e.target.matches('input,textarea,select'))launch.click()
 });
 const clamp=(x,max)=>Math.min(max,Math.max(0,x));
 function point(e){
  const p=layer.getBoundingClientRect();
  return {x:clamp(Math.round((e.clientX-p.left)*1920/p.width),1920),y:clamp(Math.round((e.clientY-p.top)*1080/p.height),1080)}
 }
 layer.onpointerdown=e=>{
  if(drag||busy||e.button!==0)return;
  reset971();answer.hidden=true;cancel.textContent="Cancel";layer.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,a:point(e),old:rect,move:e.target===box};bar.hidden=true
 };
 function update(e){
  const b=point(e),{a,old,move}=drag;
  rect=move?{...old,x:clamp(old.x+(b.x-a.x)/1920,1-old.w),y:clamp(old.y+(b.y-a.y)/1080,1-old.h)}:rect93(a,b,e.shiftKey);
  paint()
 }
 layer.onpointermove=e=>{if(drag?.id===e.pointerId)update(e)};
 layer.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  update(e);if(rect.w*1920<6||rect.h*1080<6)rect=drag.old;
  drag=null;bar.hidden=false;paint()
 };
 layer.onlostpointercapture=e=>{if(drag?.id===e.pointerId){rect=drag.old;drag=null;bar.hidden=false;paint()}};
 save.onclick=async()=>{
  if(!rect||busy)return;
  busy=save.disabled=more.disabled=cancel.disabled=note.disabled=true;save.textContent='Saving…';
  try{
   const result=await request('/selection?id='+encodeURIComponent(query.get('id')),{parent:activeTake.revision?.key,version:activeTake.visualVersion,region:rect,frame:displayed93,note:note.value});
   busy=false;close();tell('Area saved locally · '+result.count+' saved for this film')
  }catch{hint.textContent='Save failed · Try again'}
  finally{busy=save.disabled=more.disabled=cancel.disabled=note.disabled=false;save.textContent='Save area for export'}
 };
}
setup93();
function captions952(){
 const button=document.createElement('button'),key='myway-player-captions';
 button.type='button';button.id='cc952';button.textContent='CC';
 button.setAttribute('aria-label','Captions');button.setAttribute('aria-controls','caption');
 function display(on){
  $('caption').hidden=!on;
  button.setAttribute('aria-pressed',String(on));
  button.title=on?'Hide captions':'Show captions'
 }
 let on=true;
 try{on=localStorage.getItem(key)!=='off'}catch{}
 display(on);
 button.onclick=()=>{
  on=!on;display(on);
  try{localStorage.setItem(key,on?'on':'off')}catch{}
 };
 $('full').before(button)
}
captions952();
frame.src='/stage';

let idle632;
function reveal632(){
 delete document.body.dataset.cinemaIdle;
 clearTimeout(idle632);
 idle632=setTimeout(()=>{if(playing&&!document.querySelector('.row:hover, details:hover'))document.body.dataset.cinemaIdle='true'},2600);
}
for(const type of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(type,reveal632,{passive:true});
new MutationObserver(reveal632).observe($('play'),{childList:true});

