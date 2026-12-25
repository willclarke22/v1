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
const variants=['text','frames','guide','tools','sheet'];
const cell=(model,mode)=>({'gpt-6.2-sol':'ACEGI','gpt-6-luna':'BDFHJ','gpt-6.1-terra':'TTTTT'}[model]?.[variants.indexOf(mode)]||'•');
let pinned=null,checking=null,activeTake=null,blocked=true;
const takes=[];
function preview(){
 const slug=$('style').value,pack=cfg.references[slug];
 for(const o of $('mode').options)o.disabled=o.value==='sheet'?slug!=='hd-2d':!pack&&o.value!=='text';
 if(!pack||($('mode').value==='sheet'&&slug!=='hd-2d'))$('mode').value='text';
 const mode=$('mode').value;
 $('stills').replaceChildren();
 if(mode==='sheet'){
 const img=document.createElement('img');img.className='sheet';img.src='/sheet.jpg';img.alt='HD-2D · Nine visual studies';
 $('stills').append(img);
 $('consent').textContent=cell($('artist').value,mode)+' · One image with your visual request after confirmation. '+cfg.instruction;
 return;
 }
 if(pack&&mode!=='text')pack.times.forEach((t,i)=>{
 const img=document.createElement('img');img.width=135;img.alt=slug+' at '+t+'s';img.src='/still/'+slug+'/'+i;
 $('stills').append(img);
 });
 $('consent').textContent=cell($('artist').value,mode)+' · '+(mode==='text'?'No images sent.':"These four stills will accompany the visual request after confirmation. No audio or video is sent.")+(!pack?' Frame sets are available for the four MyWay pilots.':'');
}
$('mode').onchange=$('style').onchange=$('artist').onchange=preview;
preview();
function pin(){
 if(pinned){pinned=null;$('pin').textContent='Lock comparison';$('match').textContent='Unlocked. Choose an answer and settings.'}
 else if(last){
 pinned={id:last.id,style:$('style').value,voice:$('voice').value,...settings('paint')};
 $('pin').textContent='Unlock';$('match').textContent='Fixed · '+pinned.style+' · '+pinned.effort+' · '+pinned.limit+' · '+last.text.slice(0,100)+'…';
 }
 lock(blocked);
}
$('pin').onclick=pin;
const criteria=['Art','Style match','Camera','Depth','Sync','Teaching'];
for(const name of criteria){
 const label=document.createElement('label'),s=document.createElement('select');label.textContent=name;
 for(const k of ['—',1,2,3,4,5])s.add(new Option(k,k));
 s.disabled=true;s.onchange=()=>{if(activeTake)activeTake.ratings[name]=Number(s.value)||null};
 label.append(s);$('ratings').append(label);
}
$('notes').oninput=()=>{if(activeTake)activeTake.notes=$('notes').value};
function choose(row){
 activeTake=row;
 if(row){row.ratings??={};$('takes').value=String(takes.indexOf(row))}
 $('notes').disabled=!row;$('notes').value=row?.notes||'';
 [...$('ratings').querySelectorAll('select')].forEach((s,i)=>{s.disabled=!row;s.value=row?.ratings[criteria[i]]||'—'});
}
function remember(row){
 const k=takes.length;takes.push(row);
 const model=row.metrics?.model||'import',mode=row.experiment?.mode||'text';
 $('takes').add(new Option((k+1)+' · '+cell(model,mode)+' · '+model+' · '+mode+' · '+row.style,k));
 $('takes').value=String(k);
}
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
 const result=await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{checking=null;sendFrame({stop:true});reject(Error('Validation timed out'))},28000);
 checking=data=>{clearTimeout(timer);checking=null;
 if(data?.checked===samples.length)resolve(data);else{data?.close?.();reject(Error(typeof data==='string'?data:'Unexpected worker response'))}};
 sendFrame({samples,source,lines:row.lines});
 });
 Object.assign(report,result);
 $('report').textContent=[...report.repairs,result.checked+' frames checked',result.blank.length?'Uniform samples at phrases '+[...new Set(result.blank)].join(', '):'No blank samples',result.moved?'':'No sampled motion detected'].filter(Boolean).join(' · ');
 return source;
 }catch(e){report.errors.push(e.message);$('report').textContent='Visual stopped · '+e.message+' · Original code retained in export.';return null}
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
$('replay').onclick=async()=>{
 const row=takes[Number($('takes').value)];if(!row)return;
 lock(true);try{await replay(row)}catch(e){info(e.message)}finally{lock(false)}
};
$('import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 if(!confirm('Only open your own trusted MyWay exports. Replay runs isolated drawing code and loads the associated answer for comparison. No model calls.'))return;
 lock(true);
 try{
 if(file.size>12000000)throw Error('Export exceeds 12 MB.');
 const data=JSON.parse(await file.text());
 const movies=data.log.filter(r=>typeof r?.source==='string'&&r.source.trim()&&r.source.length<=250000&&Array.isArray(r.lines)&&r.lines.length>0&&r.lines.length<=180&&r.lines.every(l=>typeof l==='string'&&l.length<=1000));
 if(!movies.length)throw Error('No supported visual source in this file.');
 for(const m of movies){
 const spoken=Array.isArray(m.spoken)&&m.spoken.length===m.lines.length&&m.spoken.every(x=>typeof x==='string')?m.spoken:m.lines.map(l=>l.replace(/\*+/g,''));
 const row={importedFilm:true,ratings:m.ratings||{},notes:m.notes,answerId:m.answerId,source:m.source,lines:m.lines,spoken,style:String(m.style||'Imported'),voice:m.voice,experiment:m.experiment,metrics:m.metrics,recorded:m.recorded||m.speech?.clips?.map(c=>c.duration)};
 remember(row);log.push(row);
 }
 const answer=data.log.find(item=>item?.id&&item.id===movies.at(-1).answerId)?.text;
 if(typeof answer==='string'&&answer.length<=24000){
 $('paste').value=answer;
 const saved=await post('freeze',{text:answer});last=saved;for(const r of log)if(r.importedFilm&&r.answerId===movies.at(-1).answerId)r.answerId=saved.id;log.push(saved);
 $('again').textContent='Visualize imported answer';say('Exact original answer loaded. Lock comparison to reuse it.');
 }
 await replay(takes.at(-1));
 }catch(err){info(err.message)}finally{lock(false)}
};

window.addEventListener('message',e=>{
 if(e.source!==frame.contentWindow)return;
 if(e.data==='ready'){
 sendFrame({source:'ctx.fillStyle="#73d4a4";ctx.fillRect(0,0,1920,1080)',lines:['check'],i:0,u:0,t:0});return
 }
 if(!ready){
 if(e.data instanceof ImageBitmap){ctx.drawImage(e.data,0,0);e.data.close();ready=ctx.getImageData(1,1,1,1).data[1]>100;ctx.clearRect(0,0,1920,1080)}
 if(ready){sendFrame({stop:true});lock(false);if(!cfg.locked)say('Canvas ready · Enter to send · Shift + Enter for a new line')}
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
function lock(on){
 blocked=on;
 $('import').disabled=on||!ready||!!pinned;
 $('replay').disabled=on||!ready||!takes.length;
 $('pin').disabled=on||!last;
 $('mode').disabled=on||!ready;
 on=on||cfg.locked||!ready;
 for(const id of ['send','clear','teacher','artist','style','auto','voice','cap','talkLimit','talkEffort','paintLimit','paintEffort','freeze','paste'])$(id).disabled=on;
 $('again').disabled=on||!last;
 if(pinned)for(const id of ['style','paintLimit','paintEffort','voice','send','freeze','clear'])$(id).disabled=true;
}
async function post(path,data){
 const res=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-MyWay':cfg.token},body:JSON.stringify(data)});
 const r=await res.json();
 if(r.locked)cfg.locked=true;
 if(r.metrics)record(r.metrics,r.error);
 if(!res.ok){
 log.push({failed:true,stage:path,answerId:data.id,model:data.visual||data.model,effort:data.effort,limit:data.limit,style:data.style,mode:data.mode,voice:data.voice,error:r.error,metrics:r.metrics});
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
 dirty=false;waiting=true;sendFrame({t,i,u:Math.min(1,(t-c.start)/c.duration),...initial});
}
function tick(){if(!playing)return;render();if(time()>=duration)pause();else animation=requestAnimationFrame(tick)}
function start(){
 if(!duration||checking||blocked)return;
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
 choose(r);const key=runKey;let warning=r.warning||'';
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
 loaded=ready&&!!source;render({source,lines:r.lines});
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
 const saved=await post('freeze',{text});last=saved;for(const r of log)if(r.importedFilm&&r.answerId===movies.at(-1).answerId)r.answerId=saved.id;log.push(saved);reset();
 $('again').textContent='Visualize pasted answer';say('Pasted answer saved locally. Choose visual settings and click Visualize pasted answer.');
 }catch(e){say(e.message)}finally{lock(false)}
};
async function submit(reuse){
 const text=$('question').value,cap=Number($('cap').value),auto=$('auto').checked;
 if(!reuse&&!text.trim())return;
 if(!cap||cap<0.01||cap>5||Math.abs(Math.round(cap*100)-cap*100)>1e-7)return say('Choose a USD limit above zero and up to $5.');
 const style=$('style').value,voice=$('voice').value,visual=$('artist').value,model=$('teacher').value;
 const mode=$('mode').value,referenceOK=mode==='sheet'?cfg.sheetHash:mode==='text'?undefined:cfg.references[style]?.master;
 const conversation=settings('talk'),picture=settings('paint');
 if(pinned&&(!reuse||pinned.id!==last?.id||pinned.style!==style||pinned.voice!==voice||pinned.effort!==picture.effort||pinned.limit!==picture.limit))return say('Unlock comparison before changing the fixed answer or settings.');
 const summary=(name,m,v)=>name+' · '+m+' · '+v.effort+' · '+v.limit.toLocaleString('en-US')+' max';
 const plans=[!reuse&&summary('Conversation',model,conversation),(reuse||auto)&&summary('Visual',visual,picture)].filter(Boolean);
 if((reuse||auto)&&mode==='sheet'){
 const img=$('stills').querySelector('img.sheet');
 if(!img?.naturalWidth)return say('Wait for the sheet preview or reload if missing.');
 plans.push('Send this one HD-2D style sheet to the visual model provider for private research. No film frames or audio.');
 }else if((reuse||auto)&&mode!=='text')plans.push('I have permission to send the four displayed MyWay '+style+' frames to the model provider for private research ('+mode+').');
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
 const r=await post('paint',{...picture,mode,referenceOK,id:last.id,visual,style,voice,auto:!reuse,cap,confirm:true});
 $('again').textContent='Revisualize same answer';const row={style,voice,answerId:last.id,...r};log.push(row);remember(row);await show(row,style);
 }catch(e){if($('film').textContent.startsWith('Designing')){
 $('again').textContent='Retry visual only';info(e.message+(cfg.locked?'':' · Answer saved. Adjust visual settings to retry.'));
 }else say(e.message)}
 finally{lock(false)}
}
$('send').onclick=()=>submit(false);$('again').onclick=()=>submit(true);
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('send').click()}};
$('clear').onclick=()=>{if(log.length&&!confirm('Clear this tab? Export first to keep your review.'))return;reset();history=[];log=[];takes.length=0;$('takes').replaceChildren();last=null;known=0;$('records').replaceChildren();$('cost').textContent='No requests yet';$('paste').value='';$('again').textContent='Visualize last answer';$('thread').replaceChildren();$('question').value='';lock(false);say('New conversation')};
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({history,log,prompts:[cfg.teacher,cfg.artist]},null,2)],{type:'application/json'}));a.download='MyWay-307-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
};
lock(true);say(cfg.locked?'Billing unresolved. Check README.':'Checking isolated canvas…');
setTimeout(()=>{if(!ready&&!cfg.locked)say('Canvas unavailable. Try current Edge or Chrome. No requests made.')},7500);
