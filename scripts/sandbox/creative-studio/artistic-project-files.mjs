import {TEACHING_REVISION,TEACHING_MAX_SECONDS} from './teaching-response.mjs';
// Low-level project file and timeline operations. No model calls or session state.
import fs from 'node:fs';import path from 'node:path';import {randomBytes} from 'node:crypto';
import {safeFile} from './style-lab.mjs';
import {filmArtifact,sha} from './film-agent-render.mjs';
import {validateExplorations} from './experience-contract.mjs';
export const ID=/^film-[a-f0-9]{32}$/, NAME=/^[a-zA-Z][a-zA-Z0-9_-]{0,48}\.(?:html|js|css)$/, SLUG=/^[a-z0-9][a-z0-9-]{0,79}$/;
export const now=()=>new Date().toISOString(),json=x=>Buffer.from(JSON.stringify(x,null,2)),text=(v,n)=>typeof v==='string'&&v.length<=n?v:(()=>{throw Error('Invalid text or length');})();
// Windows may briefly deny replacement while a scanner or another reader has the file open.
// Never unlink the destination or rewrite it in place. Preserve the staged file on exhaustion.
export function renameWithRetry(tmp,p,{rename=fs.renameSync,wait=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms)}={}){const delays=[25,50,100,200,400,800,1000];for(let i=0;;i++){try{rename(tmp,p);return;}catch(e){if(!['EPERM','EBUSY','EACCES'].includes(e.code)||i>=delays.length)throw e;wait(delays[i]);}}}
export const atomic=(p,data)=>{const tmp=p+'.'+randomBytes(8).toString('hex')+'.tmp';fs.writeFileSync(tmp,Buffer.isBuffer(data)?data:json(data),{flag:'wx',mode:0o600});renameWithRetry(tmp,p);};
export function dir(p){fs.mkdirSync(p,{recursive:true});if(fs.lstatSync(p).isSymbolicLink()||fs.realpathSync(p)!==path.resolve(p))throw Error('Linked project directory refused');return p;}
export const read=(d,n,max=10*1024*1024)=>JSON.parse(safeFile(d,n,max).toString('utf8'));
export function timeline(x,m,files){if(!Number.isFinite(x.duration)||x.duration<1||x.duration>(m.teaching_response_revision===TEACHING_REVISION?TEACHING_MAX_SECONDS:m.target+10)||!Array.isArray(x.files)||!x.files.length||x.files.length>20||new Set(x.files).size!==x.files.length||x.files.some(n=>!NAME.test(n)||!files.includes(n))||!Array.isArray(x.narration)||x.narration.length>16)throw Error('Invalid timeline or file inventory');let end=0;const narration=x.narration.map((n,i)=>{if(!Number.isFinite(n.start)||!Number.isFinite(n.end)||n.start<end||n.end<=n.start||n.end>x.duration||!text(n.text,600).trim())throw Error('Narration slots must be ordered, in bounds and nonoverlapping');end=n.end;return {id:'line'+(i+1),start:n.start,end:n.end,text:n.text};});const t={title:text(x.title,160).trim()||'Untitled film',duration:x.duration,files:x.files,narration};if(m.interactive&&x.explorations!==undefined)t.explorations=validateExplorations(x.explorations,t);return t;}
export function fileNames(p){return fs.readdirSync(path.join(p,'source'),{withFileTypes:true}).filter(e=>e.isFile()&&NAME.test(e.name)).map(e=>e.name).sort();}
export function source(p,n){if(!NAME.test(n))throw Error('Invalid project filename');return safeFile(path.join(p,'source'),n,100000).toString('utf8');}
export function write(p,n,s){if(!NAME.test(n)||n.includes('..'))throw Error('Invalid project filename');text(s,85000);if(Buffer.byteLength(s)>100000)throw Error('File too large');const names=fileNames(p);if(!names.includes(n)&&names.length>=20)throw Error('Project file limit');const f=path.join(p,'source',n);if(fs.existsSync(f)&&!fs.lstatSync(f).isFile()||fs.existsSync(f)&&fs.lstatSync(f).isSymbolicLink())throw Error('Linked or invalid file refused');atomic(f,Buffer.from(s));}
export function assemble(p,tl){const parts=tl.files.map(n=>{const s=source(p,n);if(n.endsWith('.js')){if(/<\/script/i.test(s))throw Error('JS contains closing script tag');return '<script>'+s+'</script>';}if(n.endsWith('.css')){if(/<\/style/i.test(s))throw Error('CSS contains closing style tag');return '<style>'+s+'</style>';}return s;});const src=parts.join('\n');filmArtifact(src,tl.duration);return src;}
export function current(p,m){const tl=timeline(read(p,'timeline.json'),m,fileNames(p)),src=assemble(p,tl);return {timeline:tl,source:src,hash:sha(JSON.stringify({tl,src,identity:m.toolkit_identity}))};}
export function getTimeline(p){try{return read(p,'timeline.json');}catch{return null;}}
export function checkpoint(p){try{return read(p,'checkpoint.json');}catch{return null;}}
