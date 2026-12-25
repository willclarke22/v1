const $=id=>document.getElementById(id),say=s=>$('status').textContent=s,info=s=>$('film').textContent=s;
const cfg=await fetch('/config').then(r=>r.json());
for(const model of cfg.models)for(const field of ['teacher','artist'])$(field).add(new Option(model,model));
for(const s of cfg.styles)$('style').add(new Option((s.art?'MyWay · ':'')+(s.slug==='hd-2d'?'Pixel Grove / HD-2D':s.name),s.slug));
const selected=new URLSearchParams(location.search).get('style');
$('style').value=cfg.styles.some(s=>s.slug===selected)?selected:'hd-2d';
for(const [k,v] of Object.entries(cfg.voices))$('voice').add(new Option(v,k));
$('prompts').textContent=cfg.teacher+'\n\n'+cfg.artist;
let history=[],log=[],last,context,clips=[],buffers=[],sources=[],duration=0,offset=0,anchor=0,speed=1,playing=false,animation,loaded=false,waiting=false,ready=false,runKey=0,hasAudio=false;
const frame=$('stage'),ctx=$('picture').getContext('2d');
const sendFrame=data=>frame.contentWindow.postMessage(data,'*');
window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow)return;
 if(e.data==='ready'){
 sendFrame({source:'ctx.fillStyle="#73d4a4";ctx.fillRect(0,0,1920,1080)',lines:['check'],i:0,u:0,t:0});return
 }
 if(!ready){
 if(e.data instanceof ImageBitmap){ctx.drawImage(e.data,0,0);e.data.close();ready=ctx.getImageData(1,1,1,1).data[1]>100;ctx.clearRect(0,0,1920,1080)}
 if(ready){sendFrame({stop:true});if(!cfg.locked){lock(false);say('Canvas ready · Enter to send · Shift + Enter for a new line')}}
 else say('Drawing check failed. Try current Edge on localhost. '+String(e.data).slice(0,120));
 return
 }
 waiting=false;
 if(e.data instanceof ImageBitmap){
 if(loaded){ctx.drawImage(e.data,0,0);$('empty').hidden=true}
 e.data.close();if(loaded&&!playing&&dirty)render();
 }else if(typeof e.data==='string'){loaded=false;pause();info(e.data+' · Answer retained. You can still play the narration.')}
});
frame.src='/stage';
function lock(on){
 on=on||cfg.locked||!ready;
 for(const id of ['send','clear','teacher','artist','style','auto','voice','cap','talkLimit','talkEffort','paintLimit','paintEffort','freeze','paste'])$(id).disabled=on;
 $('again').disabled=on||!last;
}
async function post(path,data){
 const res=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-MyWay':cfg.token},body:JSON.stringify(data)});
 const r=await res.json();
 if(r.locked)cfg.locked=true;
 if(r.metrics)record(r.metrics,r.error);
 if(!res.ok){
 log.push({failed:true,stage:path,answerId:data.id,model:data.visual||data.model,effort:data.effort,limit:data.limit,style:data.style,voice:data.voice,error:r.error,metrics:r.metrics});
 throw Error(r.error||'Request refused');
 }
 return r;
}
function append(role,content,parts){
 if(!history.length)$('thread').replaceChildren();
 history.push({role,content});const a=document.createElement('article');a.className=role;if(!parts?.length)a.textContent=content;
 else for(const part of parts){
 const tag=({strong:'strong',em:'em',code:'code',both:'strong'})[part.kind];
 if(!tag){a.append(part.text);continue}
 const node=document.createElement(tag);
 if(part.kind==='both'){const italic=document.createElement('em');italic.textContent=part.text;node.append(italic)}
 else node.textContent=part.text;
 a.append(node);
 }
 $('thread').append(a);$('thread').scrollTop=$('thread').scrollHeight;
}
function time(){return playing?Math.min(duration,offset+(context.currentTime-anchor)*speed):offset}
function stop(){cancelAnimationFrame(animation);for(const s of sources)s.stop();sources=[]}
function pause(){offset=time();playing=false;stop();$('play').textContent='Play'}
function reset(){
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
 dirty=false;waiting=true;sendFrame({t,i,u:Math.min(1,(t-c.start)/c.duration),...initial});
}
function tick(){if(!playing)return;render();if(time()>=duration)pause();else animation=requestAnimationFrame(tick)}
function start(){
 if(!duration)return;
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
function seek(t){const resume=playing;pause();offset=t;render();if(resume&&offset<duration)start()}
$('seek').oninput=e=>seek(+e.target.value);
$('speed').onchange=e=>{const resume=playing;pause();speed=+e.target.value;if(resume)start()};
$('play').onclick=()=>playing?pause():start();
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('screen').parentElement.requestFullscreen();
const stats=m=>m.model+' · '+(m.ms/1000).toFixed(1)+'s · est. $'+m.usd.toFixed(5);
async function show(r,style){
 const key=runKey;let warning=r.warning;
 if(r.speech){
 try{
 const decoded=await Promise.all(r.speech.clips.map(async c=>context.decodeAudioData(await (await fetch(c.url)).arrayBuffer())));
 if(runKey!==key)return;buffers=decoded;hasAudio=true;
 }catch{warning='Audio decode failed. Timed captions only.'}
 }
 clips=r.lines.map((text,i)=>{
 const c={text,start:duration,duration:buffers[i]?.duration||Math.max(1.2,text.trim().split(/\s+/).length/2.65)};duration+=c.duration;
 const b=document.createElement('button');b.textContent=clock(c.start)+'   '+text;b.onclick=()=>seek(c.start);$('lines').append(b);return c;
 });
 $('seek').max=duration;$('play').disabled=false;
 info(style+' · '+stats(r.metrics)+(r.speech?' · voice '+(r.speech.ms/1000).toFixed(1)+'s':'')+' '+warning);
 loaded=ready;render({source:r.source,lines:r.lines});
 if(!ready)info('Drawing sandbox unavailable. Play narration or captions.');
}
let known=0;
function record(m,error){
 known+=m.usd;
 $('cost').textContent='Known estimated usage this chat · $'+known.toFixed(6);
 const node=document.createElement('article'),title=document.createElement('b');
 title.textContent=(m.stage==='visual'?'Visual':'Conversation')+' · '+(m.returned||m.model)+' · '+(m.finish||'unknown');
 const details=document.createElement('p');
 const n=v=>v==null?'unknown':v.toLocaleString('en-US');
 details.textContent=(m.returned&&m.returned!==m.model?'Requested '+m.model+' · ':'')+
 (m.effort||'')+' effort · '+(m.ms/1000).toFixed(1)+'s · est. $'+m.usd.toFixed(6)+'\n'+
 n(m.usage?.prompt_tokens)+' input · '+n(m.reasoning)+' reasoning · '+n(m.output)+' non-reasoning output\n'+
 n(m.usage?.completion_tokens)+' / '+n(m.limit)+' completion tokens · '+(m.percent??0).toFixed(1)+'%'+(error?'\n'+error:'');
 node.append(title,details);$('records').prepend(node);
}
function settings(k){return {effort:$(k+'Effort').value,limit:Number($(k+'Limit').value)}}
$('freeze').onclick=async()=>{
 const text=$('paste').value;
 if(!text.trim())return say('Paste a previous answer first.');
 lock(true);
 try{
 const saved=await post('freeze',{text});last=saved;log.push(saved);reset();
 $('again').textContent='Visualize pasted answer';say('Pasted answer saved locally. Choose visual settings and click Visualize pasted answer.');
 }catch(e){say(e.message)}finally{lock(false)}
};
async function submit(reuse){
 const text=$('question').value,cap=Number($('cap').value),auto=$('auto').checked;
 if(!reuse&&!text.trim())return;
 if(!cap||cap<0.01||cap>5||Math.abs(Math.round(cap*100)-cap*100)>1e-7)return say('Choose a USD limit above zero and up to $5.');
 const style=$('style').value,voice=$('voice').value,visual=$('artist').value,model=$('teacher').value;
 const conversation=settings('talk'),picture=settings('paint');
 const summary=(name,m,v)=>name+' · '+m+' · '+v.effort+' · '+v.limit.toLocaleString('en-US')+' max';
 const plans=[!reuse&&summary('Conversation',model,conversation),(reuse||auto)&&summary('Visual',visual,picture)].filter(Boolean);
 if(!confirm(plans.join('\n')+'\n\nAuthorize up to $'+cap.toFixed(2)+' estimated usage for this action?'))return;
 lock(true);pause();
 try{
 context??=new AudioContext();void context.resume();
 if(!reuse){
 say('Considering your question · '+model+'…');
 const r=await post('talk',{...conversation,text,history,model,confirm:true,cap});
 append('user',text);append('assistant',r.text,r.parts);if($('question').value===text)$('question').value='';
 log.push(r);$('again').textContent='Visualize last answer';last=r.kind==='answer'?r:null;
 say(stats(r.metrics)+(last?'':' · Waiting for your clarification. No visual call.'));
 if(!last||!auto){reset();return}
 }
 reset();info('Designing the scene · '+visual+(voice==='off'?'…':' and preparing local narration in parallel…'));
 const r=await post('paint',{...picture,id:last.id,visual,style,voice,auto:!reuse,cap,confirm:true});
 $('again').textContent='Revisualize same answer';log.push({style,voice,answerId:last.id,...r});await show(r,style);
 }catch(e){if($('film').textContent.startsWith('Designing')){
 $('again').textContent='Retry visual only';info(e.message+(cfg.locked?'':' · Answer saved. Adjust visual settings to retry.'));
 }else say(e.message)}
 finally{lock(false)}
}
$('send').onclick=()=>submit(false);$('again').onclick=()=>submit(true);
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('send').click()}};
$('clear').onclick=()=>{if(history.length&&!confirm('Clear this tab? Export first to keep your review.'))return;reset();history=[];log=[];last=null;known=0;$('records').replaceChildren();$('cost').textContent='No requests yet';$('paste').value='';$('again').textContent='Visualize last answer';$('thread').replaceChildren();$('question').value='';lock(false);say('New conversation')};
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({history,log,prompts:[cfg.teacher,cfg.artist]},null,2)],{type:'application/json'}));a.download='MyWay-303-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
};
lock(true);say(cfg.locked?'Billing unresolved. Check README.':'Checking isolated canvas…');
setTimeout(()=>{if(!ready&&!cfg.locked)say('Canvas unavailable. Try current Edge or Chrome. No requests made.')},7500);
