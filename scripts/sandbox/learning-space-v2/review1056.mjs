import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024});
const files=(...args)=>git(...args).split('\0').filter(Boolean);
export const privatePath=f=>/(^|\/)(\.env(?:\..*)?|\.myway-patch-backups|\.next|node_modules|\.venv|\.ssh|credentials(?:\.json)?|sandbox-destination\.json|topic-seed-report\.json|world-6351052\.json|shared-roots-6351054\.json|pending-billing[^/]*|id_rsa|id_ed25519)(\/|$)|\.(?:pem|key|p12|pfx|sqlite3?|db|log|zip|mp4|wav|mp3|webm|tsbuildinfo)$/i.test(f);
export const suspect=t=>/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bsk-(?:proj-)?[A-Za-z0-9_-]{25,}|\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}|\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{10,}|(?:API_KEY|SERVICE_ROLE_KEY|CLIENT_SECRET|PASSWORD)\s*[:=]\s*["'][A-Za-z0-9/+=_.-]{16,}["']/i.test(t);
const digest=s=>createHash('sha256').update(s.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').trimEnd()).digest('hex');
export function review(){
 if(git('rev-parse','--show-prefix').trim()||git('branch','--show-current').trim()!=='myway/learning-sandbox-v3_7a')throw Error('Use the experiment root and branch');
 const tracked=new Set(files('ls-files','-z'));
 const staged=files('diff','--cached','--name-only','--no-renames','-z','HEAD');
 const untracked=new Set(files('ls-files','--others','--exclude-standard','-z'));
 const changed=new Set([...files('diff','--name-only','--no-renames','-z','HEAD'),...staged,...untracked]);
 const expected=JSON.parse(fs.readFileSync(new URL('./sources1056.json',import.meta.url),'utf8'));
 const candidates=[],issues=[],warnings=[];
 for(const f of tracked)if(f.startsWith('.myway-patch-backups/')||/^\.env(?:\.local|\.production|\.development)?$/.test(f))issues.push(['private path in index',f]);
 for(const f of Object.keys(expected)){
  if(!tracked.has(f)&&!untracked.has(f))issues.push(['missing or ignored source',f]);
 }
 for(const f of ['scripts/sandbox/learning-space-v2/MyWayLocalServerJob.cs','pnpm-lock.yaml','package.json','next.config.ts','scripts/sandbox/start-local.ps1']){
  if(!tracked.has(f))warnings.push(['verify tracking',f]);
 }
 if(staged.length)issues.push(['existing index changes need review',staged.length]);
 for(const f of changed){
  if(privatePath(f)){issues.push(['private or generated path',f]);continue}
  if(!Object.hasOwn(expected,f)){issues.push(['outside patch set',f]);continue}
  const st=fs.lstatSync(f,{throwIfNoEntry:false});
  if(!st?.isFile()||st.size>2*1024*1024){issues.push(['missing, oversized or nonregular file',f]);continue}
  const text=fs.readFileSync(f,'utf8');
  if(suspect(text)||text.includes('\0')){issues.push(['inspect possible secret or binary locally',f]);continue}
  if(expected[f]&&digest(text)!==expected[f]){issues.push(['different from release source',f]);continue}
  candidates.push(f);
 }
 const report={head:git('rev-parse','HEAD').trim(),staged,issues,warnings,candidates:candidates.sort()};
 const folder='.myway-patch-backups/review-6351056';
 if(!fs.lstatSync('.myway-patch-backups').isDirectory())throw Error('Expected private backup folder');
 if(!fs.existsSync(folder))fs.mkdirSync(folder);
 if(!fs.lstatSync(folder).isDirectory())throw Error('Expected review directory');
 const file=folder+'/review-'+Date.now()+'.json';
 fs.writeFileSync(file,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
 console.log('Git review:',candidates.length,'candidate paths,',issues.length,'issues,',warnings.length,'warnings,',staged.length,'already staged.');
 console.log('Private report',file);
 for(const [label,f] of [...issues,...warnings].slice(0,15))console.log(label,typeof f==='string'&&Object.hasOwn(expected,f)||label==='verify tracking'?f:'(see private report)');
 if(issues.length||warnings.length)process.exitCode=2;
 else console.log('PASS source review checks. Inspect the candidate diff before committing. No staging performed.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))review();
