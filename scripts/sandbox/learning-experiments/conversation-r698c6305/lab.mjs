import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import http from 'node:http';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=path.dirname(fileURLToPath(import.meta.url)),studio=path.resolve('scripts/sandbox/creative-studio');
const mod=f=>import(pathToFileURL(path.join(studio,f+'.mjs')).href);
const {MODELS}=await mod('../learning-intelligence/r681/provider');
const {estimateRequest,estimateUsage,filmCall}=await mod('film-agent-provider');
const {direction}=await mod('myway-direction');
const {createProductionLibrary,loadProductionLibrary}=await mod('production-library');
const {generateLocal}=await mod('../learning-intelligence/r62c/local-speech');
const K=await mod('../voice-lab/kokoro-speech');
const models=Object.keys(MODELS).filter(x=>/^gpt-6(?:[.-]|$)/.test(x));
const catalog=fs.readFileSync(path.join(studio,'production-library.json'),'utf8').replace(/\r\n/g,'\n');
assert.equal(createHash('sha256').update(catalog).digest('hex'),'45bc924a3af9662f983824774fa776c20db383472a0431d52d8023daa2eb147d');
const styles=JSON.parse(catalog).styles.map(({slug,name})=>({slug,name,art:direction(slug)?.guide.split('\n\n')[2]||''})).sort((a,b)=>Number(!!b.art)-Number(!!a.art));
let fullLibrary=true;
try{loadProductionLibrary()}catch{fullLibrary=false}
const voices={...(K.kokoroPrepared(root)?Object.fromEntries(Object.entries(K.kokoroVoiceLabels).map(([k,v])=>['kokoro:'+k,v])):{}),local:'Windows local',off:'Captions only'};
const teacher='Answer the learner naturally in plain language, asking one short clarification question instead when it would help you understand what they are truly getting at.';
const artist='Direct a beautiful original animated short film in the selected style with multiple distinct scenes, matching each spoken phrase to visible action and using motivated camera moves, wide shots, close-ups and cinematic transitions to guide attention while preserving continuity. Return only the JavaScript body of draw(ctx,i,u,t,lines), using a 1920×1080 OffscreenCanvas 2D context, zero-based phrase index i, phrase progress u from 0 to 1, elapsed seconds t and the supplied phrase strings lines, redrawing a complete seekable frame without external resources or subtitles.';
const schema={type:'json_schema',json_schema:{name:'reply',strict:true,schema:{type:'object',properties:{kind:{type:'string',enum:['clarify','answer']},text:{type:'string'}},additionalProperties:false,required:['kind','text']}}};
function payload(model,messages,tokens,effort){
 check(models.includes(model),'Unrecognized model');
 check(['low','medium','high'].includes(effort),'Choose low, medium or high reasoning.');
 check([4000,6000,8000,12000,16000,24000,32000].includes(tokens),'Unsupported token limit.');
 return {model,messages,reasoning_effort:effort,max_completion_tokens:tokens,store:false,stream:false}}
function talk(x){
 assert(Array.isArray(x.history)&&x.history.length%2===0&&x.history.length<=60);
 const messages=x.history.map(({role,content},i)=>{assert(role===(i%2?'assistant':'user')&&typeof content==='string');return {role,content}});
 assert(typeof x.text==='string'&&x.text.trim()&&x.text.length<=8000);
 return {...payload(x.model,[{role:'system',content:teacher},...messages,{role:'user',content:x.text}],x.limit??8000,x.effort??'high'),response_format:schema};
}
function phrases(text){
 const lines=[];
 for(const {segment} of new Intl.Segmenter('en',{granularity:'sentence'}).segment(text)){
  let s=segment;
  while(s.length>150){
   const m=[...s.slice(0,150).matchAll(/[,;:—]\s+/gu)].at(-1);
   let n=m&&m.index>48?m.index+1:s.lastIndexOf(' ',150);
   if(n<32)n=150;
   lines.push(s.slice(0,n));s=s.slice(n);
  }
  if(s.trim())lines.push(s);else if(lines.length)lines[lines.length-1]+=s;
 }
 if(lines.join('')!==text)return [text];
 return lines;
}
// Presentation is derived once from the complete answer, before segmentation.
function presentation(raw){
 const parts=[];
 function add(text,kind='plain'){if(text)parts.push({text,kind})}
 let fence=false;
 for(const [i,row] of raw.replace(/\r\n?/g,'\n').split('\n').entries()){
  if(/^\s*```/.test(row)){fence=!fence;continue}
  if(i&&parts.length)add('\n');
  if(fence){add(row,'code');continue}
  if(/^\s*(?:\*\s*){3,}$|^\s*(?:-{3,}|_{3,})\s*$/.test(row))continue;
  const title=/^\s*#{1,6}\s+/.test(row);
  const s=row.replace(/^\s*(?:#{1,6}|>)\s+/,'').replace(/^\s*[-+*]\s+/,'• ').replace(/!?\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1');
  const re=/`([^`]+)`|(?<![\p{L}\p{N}_*])(\*\*\*|\*\*|__|\*|_)(?=\S)(.+?)(?<!\s)\2(?![\p{L}\p{N}_*])/gu;
  let at=0;
  for(const m of s.matchAll(re)){
   add(s.slice(at,m.index),title?'strong':'plain');
   if(m[1])add(m[1],'code');else add(m[3],['','em','strong','both'][m[2].length]);
   at=m.index+m[0].length;
  }
  add(s.slice(at),title?'strong':'plain');
 }
 return parts;
}
function spokenLine(line){
 const names={'≤':'less than or equal to','≥':'greater than or equal to','≠':'does not equal','≈':'approximately','×':'times','÷':'divided by','±':'plus or minus','→':'leads to','∞':'infinity','²':'squared','³':'cubed','=':'equals','<':'less than','>':'greater than','*':'times','+':'plus'};
 return line.replace(/^\s*•\s*/gm,'').replace(/(\d)\s*%/g,'$1 percent')
 .replace(/(?<=[\p{L}\p{N})])\s*\*\s*(?=[\p{L}\p{N}(])/gu,' times ')
 .replace(/[≤≥≠≈×÷±→∞²³=<>+]/g,ch=>' '+names[ch]+' ').replace(/\s+/g,' ').trim();
}
function prepare(text){
 const parts=presentation(text),clean=parts.map(p=>p.text).join('');
 const lines=phrases(clean).filter(s=>/[\p{L}\p{N}∞]/u.test(s));
 check(lines.length,'No speakable phrases found.');
 const emphasis=parts.filter(p=>['strong','em','both'].includes(p.kind)).map(p=>p.text);
 return {lines,spoken:lines.map(spokenLine),emphasis};
}

const refs=JSON.parse(fs.readFileSync(path.join(dir,'frames.json'),'utf8'));
const digest=data=>createHash('sha256').update(data).digest('hex');
const sheet=fs.readFileSync(path.join(dir,'sheet.jpg'));
const sheetHash=digest(sheet);
assert.equal(sheetHash,'407bd8eb58c962c26edf74ccfb704905edcd323833e9371ff9e6f31c3eb241bc');
const instruction='Use the sheet for pixel texture, lighting, depth and varied framing only. Invent your own subjects and settings to show the narration in action.';
const options=['text','frames','guide','tools'];
const master=slug=>Object.hasOwn(refs,slug)?refs[slug]:null;
for(const [slug,item] of Object.entries(refs)){
 assert(direction(slug)&&item.frames.length===4);
 for(const f of item.frames)assert.equal(digest(Buffer.from(f.jpeg,'base64')),f.sha256);
}
function paint(x,lines,emphasis=[]){
 const style=styles.find(s=>s.slug===x.style);assert(style);
 const mode=x.mode??'text',pack=master(style.slug);
 check(mode==='sheet'||options.includes(mode),'Unknown reference mode');
 const data={style:style.name,medium:style.art||undefined,lines,emphasis};
 let content=JSON.stringify(data);
 if(mode==='sheet'){
 check(style.slug==='hd-2d'&&x.referenceOK===sheetHash,'Review and authorize the HD-2D sheet first.');
 data.reference=instruction;
 content=[{type:'text',text:JSON.stringify(data)},{type:'image_url',image_url:{url:'data:image/jpeg;base64,'+sheet.toString('base64'),detail:'high'}}];
 }else if(mode!=='text'){
  check(pack&&x.referenceOK===pack.master,'Review and authorize this exact reference set first.');
  data.reference='Use these four stills in time order as visual direction for texture, lighting, depth and composition. Invent original content that explains the supplied phrases.';
  if(mode==='guide')data.medium=direction(style.slug).guide;
  if(mode==='tools')data.available='Optional preinstalled sixth argument mw: mw.camera(x,y,zoom,draw) centers world point x,y and calls draw() at this zoom; mw.layer(depth,pan,draw) uses depth 0 near to 1 far for parallax; mw.glow(x,y,radius,color) paints radial light; mw.pixels(width,draw) calls draw(g,w,h) on a low-resolution 16:9 layer and composites it with crisp nearest-neighbor scaling; mw.ease(u) returns smooth progress.';
  content=[{type:'text',text:JSON.stringify(data)},...pack.frames.map(f=>({type:'image_url',image_url:{url:'data:image/jpeg;base64,'+f.jpeg,detail:'high'}}))];
 }
 return payload(x.visual,[{role:'system',content:mode==='tools'?artist.replace('draw(ctx,i,u,t,lines)','draw(ctx,i,u,t,lines,mw)'):artist},{role:'user',content}],x.limit??32000,x.effort??'medium');
}
const host='127.0.0.1:3003',token=randomBytes(32).toString('hex'),lock=path.join(dir,'pending-billing.json');
const library=createProductionLibrary({repo:path.resolve('.myway-patch-backups/cinematic-foundation-v1/historical.git')});
const turns=new Map(),audio=new Map();
let busy=false;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
function budget(b,cap){
 const usd=estimateRequest(b).usd;
 check(Number.isFinite(cap)&&cap<=5&&cap>=usd,'Requires an estimated $'+usd.toFixed(4)+' reservation. No request made for this step.');
 return usd;
}
function measure(b,res,usd,ms,stage){
 const c=res.choices?.[0],u=res.usage,total=u.completion_tokens,limit=b.max_completion_tokens;
 const n=u.completion_tokens_details?.reasoning_tokens;
 const reasoning=Number.isInteger(n)&&n>=0&&n<=total?n:null;
 const output=reasoning===null?null:total-reasoning;
 const finish=c?.finish_reason??'missing';
 const issue=finish==='length'?(reasoning===total&&total>0?'All '+total+' completion tokens went to reasoning. No usable output.':'Completion limit reached. Partial output discarded.'):
 c?.message?.refusal?'Model declined this request.':finish!=='stop'?'Incomplete response ('+finish+').':
 typeof c.message?.content!=='string'||!c.message.content.trim()?'Empty response.':null;
 return {stage,model:b.model,returned:res.model||null,effort:b.reasoning_effort,limit,usd,ms,usage:u,reasoning,output,percent:100*total/limit,finish,issue};
}
function failure(metrics,message){
 return Object.assign(Error(message+' Estimated $'+metrics.usd.toFixed(6)+'. No automatic retry.'),{metrics});
}
async function paid(b,cap,run,stage){
 const reserve=budget(b,cap),start=Date.now();
 fs.writeFileSync(lock,JSON.stringify({run:path.basename(run),stage,start,reserve}),{flag:'wx'});
 let res;
 try{res=await filmCall(root,b)}catch(e){
  const diag=e.diagnostic;
  if(diag?.kind==='http_error'&&[400,422].includes(diag.http_status)&&diag.type==='invalid_request_error'&&['unsupported_parameter','unsupported_value','invalid_value','integer_above_max_value'].includes(diag.code)){
   fs.writeFileSync(path.join(run,stage+'.json'),JSON.stringify({model:b.model,effort:b.reasoning_effort,limit:b.max_completion_tokens,finish:'parameter_rejected',diagnostic:diag}),{flag:'wx'});
   fs.unlinkSync(lock);
   throw Error('Provider rejected '+(diag.param||'settings')+' on '+b.model+'. '+e.message.slice(0,90));
  }
  throw e;
 }
 const usd=estimateUsage(b.model,res.usage);
 check(Number.isFinite(usd)&&usd>=0&&usd<=reserve,'Unverified usage');
 const c=res.choices?.[0],metrics=measure(b,res,usd,Date.now()-start,stage);
 fs.writeFileSync(path.join(run,stage+'.json'),JSON.stringify(metrics),{flag:'wx'});
 fs.unlinkSync(lock);
 if(metrics.issue)throw failure(metrics,metrics.issue);
 return {text:c.message.content,metrics};
}
function unpack(raw){
 const p=JSON.parse(raw);check(['answer','clarify'].includes(p.kind)&&typeof p.text==='string'&&p.text.trim(),'Invalid response format');return p;
}
async function narrate(voice,lines,run){
 if(voice==='off')return null;
 const start=Date.now(),id=voice==='local'?null:K.kokoroIdentity(root,voice),clips=[];
 for(let i=0;i<lines.length;i+=16){
  const a={narration:lines.slice(i,i+16).map((text,j)=>({id:'n'+(i+j),text:text.trim()}))};
  const rows=id?await K.generateKokoro(root,run,a,id):await generateLocal(run,a);
  for(const n of a.narration){
   const row=rows[n.id],key=randomUUID();
   check(row?.duration>0,'Audio missing');audio.set(key,row.file);clips.push({duration:row.duration,url:'/clips/'+key});
  }
 }
 return {clips,ms:Date.now()-start};
}
async function act(kind,x){
 check(!busy,'Another request is running.');
 
 if(kind==='recover'){
  check(Array.isArray(x.lines)&&x.lines.length>0&&x.lines.length<=180&&x.lines.every(l=>typeof l==='string'&&l.trim()&&l.length<=1000)&&Object.hasOwn(voices,x.voice),'Unsupported local narration');
  busy=true;
  try{return {speech:await narrate(x.voice,x.lines,fs.mkdtempSync(path.join(dir,'replay-')))}}finally{busy=false}
 }
 if(kind==='freeze'){
  check(typeof x.text==='string'&&x.text.trim()&&x.text.length<=24000,'Paste up to 24,000 characters.');
  prepare(x.text);
  const id=randomUUID(),p={kind:'answer',text:x.text};
  turns.set(id,{...p,spent:0});
  return {id,...p,imported:true};
 }
 check(!fs.existsSync(lock)&&!fs.existsSync(path.join(dir,'../conversation-r698c6304/pending-billing.json'))&&!fs.existsSync(path.join(dir,'../conversation-r698c630/pending-billing.json')),'Billing unresolved. Check usage before another call.');
 check(x.confirm===true&&Number.isFinite(x.cap)&&x.cap>0&&x.cap<=5,'Confirm a USD limit first.');
 busy=true;
 try{
 if(kind==='talk'){
  const b=talk(x);budget(b,x.cap);
  const run=fs.mkdtempSync(path.join(dir,'turn-')),r=await paid(b,x.cap,run,'answer');let p;try{p=unpack(r.text)}catch{throw failure(r.metrics,'Invalid conversation response format.')}const id=randomUUID();
  turns.set(id,{...p,spent:r.metrics.usd});
  return {id,...p,parts:presentation(p.text),metrics:r.metrics};
 }
 const turn=turns.get(x.id);
 check(turn?.kind==='answer'&&Object.hasOwn(voices,x.voice),'Select a completed answer and local voice.');
 const {lines,spoken,emphasis}=prepare(turn.text),b=paint(x,lines,emphasis),cap=x.cap-(x.auto?turn.spent:0);
 budget(b,cap);
 const run=fs.mkdtempSync(path.join(dir,'film-'));
 const [visual,speech]=await Promise.allSettled([paid(b,cap,run,'visual'),narrate(x.voice,spoken,run)]);
 if(visual.status==='rejected')throw visual.reason;
 const {metrics,text}=visual.value;
 const source=text.trim().replace(/^\x60{3}(?:javascript|js)?\s*/i,'').replace(/\x60{3}\s*$/,'');
 if(!source.trim())throw failure(metrics,'Empty drawing body.');
 const mode=x.mode??'text',pack=['sheet','text'].includes(mode)?null:master(x.style);
 const experiment={mode,...(mode==='sheet'?{sheetHash,instruction}:{}),answerHash:digest(turn.text),requestHash:digest(JSON.stringify(b)),master:pack?.master,frames:pack?.frames.map(({t,sha256})=>({t,sha256})),settings:{visual:x.visual,voice:x.voice,style:x.style,effort:b.reasoning_effort,limit:b.max_completion_tokens}};
 return {experiment,lines,spoken,emphasis,source,metrics,speech:speech.value||null,warning:speech.status==='rejected'?'Local speech failed. Using timed captions.':''};
 }finally{busy=false}
}
const policy="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const server=http.createServer(async(req,res)=>{
 const send=(code,type,data,extra={})=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':policy,...extra});res.end(data)};
 const reply=(n,d)=>send(n,'application/json',JSON.stringify(d));
 try{
 if(req.headers.host!==host||['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return reply(403,{});
 const u=new URL(req.url,'http://'+host),p=u.pathname;
 if(req.method==='GET'){
 if(p==='/'||p==='/conversation')return send(200,'text/html; charset=utf-8',fs.readFileSync(path.join(dir,'index.html')));
 if(p==='/stage')return send(200,'text/html; charset=utf-8',fs.readFileSync(path.join(dir,'stage.html')),{'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'; frame-ancestors 'self'; sandbox allow-scripts"});
 if(p.startsWith('/still/')){
 const [,,slug,n]=p.split('/'),f=master(slug)?.frames[Number(n)];
 if(!f?.jpeg)return reply(404,{});
 return send(200,'image/jpeg',Buffer.from(f.jpeg,'base64'));
 }
 if(p==='/sheet.jpg')return send(200,'image/jpeg',sheet);
 if(p==='/config')return reply(200,{sheetHash,instruction,references:Object.fromEntries(Object.entries(refs).map(([slug,q])=>[slug,{master:q.master,times:q.frames.map(f=>f.t)}])),models,styles,voices,token,teacher,artist,locked:fs.existsSync(lock)});
 if(p==='/app.js'||p==='/app.css')return send(200,p.endsWith('js')?'text/javascript':'text/css',fs.readFileSync(path.join(dir,p.slice(1))));
 if(p==='/production-library'&&!fullLibrary)return send(200,'text/html; charset=utf-8','<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/app.css"><header><strong>Artistic Production Library</strong><a href="/conversation">Conversation first</a></header><main><section><h1>Style index</h1><p>Historical library unavailable. Choose a style to open a new conversation.</p></section><section>'+styles.map(s=>'<p><a href="/conversation?style='+encodeURIComponent(s.slug)+'">'+s.name+'</a></p>').join('')+'</section></main>');
 if(p==='/production-library')return send(200,'text/html; charset=utf-8',fs.readFileSync(path.join(studio,'production-library.html'),'utf8').replace(/<nav[^>]*>.*?<\/nav>/s,'<nav><a aria-current="page" href="/production-library">Artistic Production Library</a><a href="/conversation">Conversation first</a></nav>'));
 if(['/production-library.css','/production-library.js'].includes(p))return send(200,p.endsWith('js')?'text/javascript':'text/css',fs.readFileSync(path.join(studio,p.slice(1))));
 if(await library.handle(req,u,send,reply))return;
 if(p.startsWith('/clips/')&&audio.has(p.slice(7)))return send(200,'audio/wav',fs.readFileSync(audio.get(p.slice(7))));
 }
 if(req.method==='POST'&&['/talk','/paint','/freeze','/recover'].includes(p)){
 if(req.headers.origin!=='http://'+host||req.headers['x-myway']!==token||req.headers['content-type']!=='application/json')return reply(403,{});
 let n=0,chunks=[];for await(const c of req){if((n+=c.length)>150000)return reply(413,{error:'Start a new conversation.'});chunks.push(c)}
 return reply(200,await act(p.slice(1),JSON.parse(Buffer.concat(chunks).toString())));
 }
 reply(404,{});
 }catch(e){reply(400,{metrics:e.metrics,locked:fs.existsSync(lock)&&!busy,error:fs.existsSync(lock)&&!busy?'Billing unresolved. See README. '+String(e.message).slice(0,160):String(e.message).slice(0,200)})}
});
if(process.argv[2]==='check'){
 const probe={model:'gpt-6.2-sol',visual:'gpt-6.2-sol',history:[],text:'Question',style:'blueprint'};
 const art=paint(probe,['Example']);
 assert.equal(art.max_completion_tokens,32000);assert.equal(art.reasoning_effort,'medium');
 assert.equal(talk(probe).max_completion_tokens,8000);assert.equal(talk(probe).reasoning_effort,'high');
 assert.throws(()=>talk({...probe,effort:'invalid'}));assert.throws(()=>paint({...probe,limit:999999},['X']));
 const old=paint({...probe,effort:'high',limit:16000},['Test']);
 const usage={prompt_tokens:525,completion_tokens:16000,completion_tokens_details:{reasoning_tokens:16000}};
 const m=measure(old,{choices:[{finish_reason:'length'}],usage},estimateUsage(old.model,usage),187446,'visual');
 assert.equal(m.percent,100);assert.equal(m.output,0);assert.equal(m.usd,0.16105);assert(m.issue.includes('reasoning'));
 console.log('PASS limits, effort and 16,000 reasoning / zero output regression');
 for(const [style,pack] of Object.entries(refs)){
 const req={...probe,style,mode:'frames'};
 assert.throws(()=>paint(req,['Test']));
 for(const mode of options){
 const b=paint({...req,mode,referenceOK:pack.master},['Test']);
 const c=b.messages[1].content;
 if(mode==='text')assert.equal(typeof c,'string');else{
 assert.equal(c.length,5);assert.equal(c.filter(i=>i.type==='image_url').length,4);
 const data=JSON.parse(c[0].text);assert.deepEqual(data.lines,['Test']);assert.equal(!!data.available,mode==='tools');
 assert.equal(data.medium===direction(style).guide,mode==='guide');
 assert(estimateRequest(b).usd<.5);
 }
 }
 }
 const job={...probe,mode:'sheet',style:'hd-2d',referenceOK:sheetHash};
 for(const bad of [{style:'blueprint'},{referenceOK:null},{referenceOK:refs['hd-2d'].master}])assert.throws(()=>paint({...job,...bad},['One']));
 const reqSheet=paint(job,['One','Two']),parts=reqSheet.messages[1].content;
 assert.equal(parts.length,2);assert.deepEqual(JSON.parse(parts[0].text).lines,['One','Two']);
 assert.equal(parts[1].image_url.url,'data:image/jpeg;base64,'+sheet.toString('base64'));
 assert.equal(reqSheet.messages[0].content,artist);assert(estimateRequest(reqSheet).usd<0.5);
 console.log('PASS HD-2D sheet, exact image, isolation, opt-in and reservation');
 console.log('PASS 16 pinned frames, explicit opt-in and 4 legacy conditions');
 const sample=prepare('**Outcome** and *chance*. **Already fixed.**');
 assert.deepEqual(sample.spoken,['Outcome and chance.','Already fixed.']);
 assert.deepEqual(sample.emphasis,['Outcome','chance','Already fixed.']);
 assert.deepEqual(prepare('## Odds\n* 2 * 3 = 6\n- 50%').spoken,['Odds','2 times 3 equals 6','50 percent']);
 assert.equal(prepare('x*y ≤ 4').spoken[0],'x times y less than or equal to 4');
 console.log('PASS emphasis, final punctuation, headings, bullets, arithmetic and percentages');
 assert.equal(styles.length,67);assert.equal(styles.filter(s=>s.art).length,4);
 for(const model of models){
 const x={model,visual:model,style:'hd-2d',history:[],text:'Why?'};
 const b=talk(x);assert.equal(b.messages.length,2);assert(!JSON.stringify(b).includes('hd-2d'));
 assert.equal(unpack('{"kind":"clarify","text":"Which?"}').kind,'clarify');
 const text='One. Two?\n\n'+'More words, '.repeat(100);
 const lines=phrases(text);assert.equal(lines.join(''),text);
 for(const s of styles){x.style=s.slug;const art=paint(x,lines);assert.deepEqual(JSON.parse(art.messages[1].content).lines,lines);assert(budget(b,1)+budget(art,1)<1)}
 assert.throws(()=>budget(b,0));
 }
 assert.throws(()=>payload('unknown',[],1));assert(models.length>=3);
 console.log('PASS prompts, exact phrase reconstruction, 67 styles, 4 guides, budgets, models:',models.join(', '));
}else if(process.argv[2]==='serve'){
 server.listen(3003,'127.0.0.1',()=>console.log('MyWay • http://'+host+'/conversation'));
}else throw Error('Use launcher');
